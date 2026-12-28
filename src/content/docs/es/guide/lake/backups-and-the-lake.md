---
title: Respaldos y el lago
description: "Las dos formas en que los respaldos se encuentran con el lago: los datos propios del lago antes de cada actualización (una copia DRBD aparte como punto de vuelta atrás, o un volcado en su máquina: cuándo, dónde, cuánto espacio necesita, qué detiene), y los respaldos del master copiados en el lago."
sidebar:
  label: Respaldos y el lago
---

**Para** quien corre las actualizaciones y la recuperación de la
instalación. **Al final** se sabe qué protege los datos del lago durante una
actualización, qué cuesta el volcado antes de una actualización cuando no
hay una copia que mantener aparte, y qué guarda el lago de los respaldos
del master.

El lago se encuentra con los respaldos de dos formas opuestas: los **datos
propios del lago** se guardan (una copia aparte, o un volcado) antes de
cada actualización, y los **respaldos del master** se copian en el lago. La
guía completa de respaldos es [Respaldos y recuperación](../../backups/).

## Los datos del lago antes de cada actualización

Los datos del lago son el volumen `rustfs-data` del módulo `lake-rustfs`,
marcado **crítico**. El respaldo del master no lo guarda: es demasiado
grande y vive en otra máquina. Antes de cada actualización, una vez que no
corre nada, el agente de actualización pregunta al núcleo cómo se guarda el
lago para esa actualización:

| El lago | Antes de una actualización |
|---|---|
| Un disco, solo | Se vuelca en la máquina del lago |
| Un disco con réplica DRBD, otra copia **al día** y conectada | **No se vuelca**: una copia se mantiene aparte (desconectada) durante toda la actualización, como su punto de vuelta atrás, y se pone al día después ([abajo](#una-copia-aparte-en-vez-del-volcado)) |
| Un disco con réplica DRBD, ninguna otra copia al día (caída, copiándose, atrasada) | Se vuelca en **cada** máquina del lago, como con un disco |
| Diseño antiguo, sin réplica | Se vuelca en la máquina del lago |
| Diseño antiguo con una réplica por replicación de buckets al día | No se vuelca: la réplica (cuyos objetos están bloqueados 30 días) es el respaldo |
| Diseño antiguo con una réplica no al día, o desconocida | La actualización se rechaza hasta que lo esté |

Ninguno corre en el respaldo diario, solo antes de una actualización. El
resultado de la actualización termina con una línea que dice qué camino
tomó el lago (_Lago: la copia de lake-2 se mantuvo aparte durante la
actualización y se reconectó después_, o _Lago: se volcó en la máquina que
lo tiene antes de actualizar (por qué)_), que muestran la página
**Actualizaciones**, su correo y `qd status` (`lake:`).

### Una copia aparte en vez del volcado

Con dos máquinas del lago bajo DRBD, la copia que no tiene el lago ya es
una copia entera de él. En vez de detener el lago para volcarlo, la
actualización congela esa copia:

1. **Antes del respaldo**, el núcleo elige la copia: una máquina del lago
   que reportó en los últimos tres minutos, que no tiene el lago, con su
   copia **al día** y conectada a la máquina que lo tiene, también al día
   (la oída más recientemente primero). Queda auditado como
   `lake:drbd:rollback-aside` sobre esa máquina.
2. En menos de un minuto el `qd-node` de esa máquina detiene su promotor
   (`drbd-reactor`) y desconecta su copia. La máquina que tiene el lago
   conserva **dos votos de tres** (ella y el desempate del master), así que
   el lago **sigue respondiendo**: nada se detiene, nada se copia. El
   agente espera a que la copia diga que está aparte (cuatro minutos como
   máximo) y luego toma el respaldo del master.
3. La actualización sigue. Todo lo que se escribe en el lago desde entonces
   (el trabajo de la versión nueva, logs, métricas, el respaldo del master
   copiado al lago) llega solo a la que lo tiene.
4. **Cuando la actualización termina** (actualizada, fallida, o de vuelta a
   la versión anterior sobre la misma base de datos) la copia se reconecta
   (auditado `lake:drbd:rollback-released`) y DRBD copia solo los bloques
   escritos mientras tanto; **Las copias del lago** la muestra
   **Copiándose** un momento y luego **Al día**.
5. **Cuando se restaura el respaldo** (la versión anterior tampoco
   respondió), el lago vuelve con la base de datos. Primero se restauran
   las bases de datos, con todos los módulos detenidos; luego arranca solo
   el núcleo sobre su base restaurada (que registra la copia aparte) y el
   agente le entrega los módulos y el token del registro, para que cada
   máquina del lago vuelva a informar. Cuando la máquina que tiene el lago
   ha informado, se retira, la copia aparte toma el lago (auditado
   `lake:drbd:rollback-revert`) y, en cuanto sirve, la que lo tenía se
   reconecta, descarta lo que escribió desde entonces y se copia desde
   ella. El agente apunta entonces el `qd-lake` de cada módulo a la
   dirección de la copia, y solo entonces arrancan los demás módulos. Todo lo escrito en el
   lago durante la actualización se pierde, como en cualquier restauración.
6. **Cuando la actualización queda crítica**, la copia sigue aparte tal
   como estaba antes de actualizar;
   [`qd restore`](../../stack/agent/#qd-restore-respaldo) restaura las
   bases de datos y devuelve el lago desde ella de la misma forma.

Cuando la copia no queda aparte a tiempo, o el núcleo no encuentra ninguna
copia al día, el agente la suelta y vuelca el lago, después de comprobar el
espacio para ese volcado ([abajo](#espacio-para-el-volcado)).

Mientras la copia está aparte, el lago tiene **una** sola copia conectada:
si la máquina que lo tiene falla durante la actualización, la copia aparte
está atrasada y no se promueve sola; el lago espera ([Escenarios de
falla](../failure-scenarios/)). Perder el master durante la actualización
también detiene el lago (un voto de tres). Una copia aparte que se reinicia
durante la actualización se reconecta sola; desde entonces la actualización
no tiene punto de vuelta atrás para el lago, y una restauración queda
**crítica** con el lago como lo dejó la versión nueva.

### Cómo corre el volcado

Cuando el lago se vuelca, el núcleo entrega la petición a cada máquina
aprobada de los roles **lake** y **lake-replica**; el `qd-node` de cada una pregunta cada minuto
y:

1. mide los archivos del volumen (`/var/lib/qd-lake/drives` de la máquina
   del lago, el sistema de archivos del lago incluido) y revisa que ese
   tamaño **más una décima** esté libre donde van los volcados; si no,
   falla, sin haber detenido nada;
2. **detiene los servicios en marcha del módulo del lago** en esa máquina
   (RustFS, su puerta y su adaptador): **el lago no responde** mientras
   corre el volcado;
3. copia el volumen a
   `/var/lib/qd-node/backups/lake-rustfs/<respaldo>/rustfs-data.tar`, lo lee
   de vuelta hasta el final, y arranca otra vez los servicios;
4. reporta al núcleo; el respaldo del master lista el volcado de cada
   máquina por máquina y SHA-256.

Solo el volcado revisado más nuevo queda en la máquina; el anterior se va en
cuanto el nuevo está revisado. La actualización espera a que cada máquina
reporte, **2 horas** como máximo por defecto: un volcado no revisado para
entonces hace fallar el respaldo, y así la actualización, sin cambiar nada.
En una réplica DRBD no hay nada montado, así que su volcado es una carpeta
vacía.

Para devolver uno, en esa máquina, como root (el nombre del respaldo es la
carpeta bajo `/var/lib/qd-node/backups/lake-rustfs/`):

```console
$ sudo env QD_AGENT_DIR=/var/lib/qd-node qd-node restore lake-rustfs 20261210T160631637Z
lake-rustfs: 1 volume(s) restored from 20261210T160631637Z
```

Una restauración devuelve el lago entero tal como estaba en ese volcado:
todo lo escrito después (cortes, resultados, logs, métricas, las copias
posteriores del master en el bucket de respaldos) se pierde del lago.

### Espacio para el volcado

Solo un lago que se vuelca necesita este espacio: un lago de una máquina, o
uno cuya réplica está caída o atrasada en la actualización. Los volcados
van a `/var/lib/qd-node/backups` en el **disco del sistema** de la máquina
del lago, salvo que al `qd-node` de la máquina se le dé otra carpeta
(`QD_BACKUP_DIR` en `/etc/qd-node/qd-node.env`), cosa que el script de
unión no fija. Ese disco guarda el último volcado comprobado y escribe el
siguiente al lado, así que una máquina del lago sin réplica tiene su disco
del sistema (o el disco que nombra `QD_BACKUP_DIR`) dimensionado al menos
en **10 GB + 2,2 × su disco de datos**
([Capacidad](../capacity/#dimensionar-los-discos)). En cada actualización de
ese tipo necesita espacio libre de **los datos del lago más una décima**, y
el tiempo para copiarlos en dos horas.

Antes de que falle:

- `qd doctor`, en el master, dice cómo guarda el lago la próxima
  actualización (`lake rollback point`), y avisa (`lake backup room`)
  cuando el lago se volcaría y una máquina del lago tiene menos espacio
  libre para el volcado que los datos del lago y una décima; con una copia
  al día dice que el espacio **no hace falta**. `lake disk` avisa cuando el
  lago está lleno al 80 %.
- Una actualización comprueba primero el espacio que reporta la máquina que
  tiene el lago, y se niega **antes de que el master drene o detenga nada**
  cuando el volcado no cabría (`not updated: no room for a role backup:
  lake-1, which holds the lake, has … bytes free …`); queda preparada y
  sigue cuando hay espacio. No se niega por espacio cuando se va a mantener
  aparte una copia al día. Si luego esa copia no queda aparte, el espacio
  se comprueba otra vez antes del volcado, y un volcado que no cabe hace
  fallar la actualización sin cambiar nada.

:::note
El tiempo del volcado no lo limita su espacio: un lago de unos pocos
terabytes solo en una máquina se detiene mientras dure la copia, y pasadas
dos horas toda actualización falla. Una réplica DRBD evita las dos cosas:
la copia aparte no cuesta ni detención ni copia, solo la puesta al día
después de la actualización.
:::

## Los respaldos del master: guardados en el lago

En cuanto se aprueba una máquina del lago, el agente de actualización del
master guarda una copia de cada uno de sus respaldos en el lago, en el store
`qd-store-core-backups`, cifrada en el master antes de salir. Las copias
viajan por el camino de los respaldos de la puerta, que un master nuevo
puede usar antes de que exista su núcleo
([Acceso al lago](../access/#el-camino-de-los-respaldos)), y se guardan bajo
un bloqueo que nadie puede acortar
([Buckets y stores](../buckets-and-stores/#el-bloqueo-del-bucket-de-respaldos)).
Cuántas se guardan, la llave, el kit de recuperación y cómo devolver el
master desde ellas: [Respaldos y recuperación](../../backups/).

Qué significa eso para el diseño del lago:

- **Una máquina del lago.** Un master perdido se devuelve desde las copias
  del lago. Una máquina del lago perdida pierde el lago y esas copias, no
  los respaldos propios del master. Perder **ambos** no deja nada desde
  dónde restaurar, salvo que se haya añadido un destino fuera de la
  instalación
  ([Respaldos y recuperación](../../backups/#un-destino-fuera-de-la-instalación-opcional)).
- **Con una réplica DRBD.** Las copias están en los dos discos: perder a la
  vez el master y la máquina que tiene el lago las deja todavía en la
  réplica ([Escenarios de falla](../failure-scenarios/)).
- **El kit de recuperación nombra la dirección del lago.** Da al lago su
  dirección propia antes de escribir el kit
  ([Las copias del lago](../copies/#para-fijar-la-dirección-del-lago)); sin
  ella el kit nombra la máquina que tenía el lago cuando se escribió, y debe
  escribirse otra vez tras cada cambio (`qd doctor` dice cuándo está
  desactualizado).
