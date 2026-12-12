---
title: Respaldos y el lago
description: "Las dos formas en que los respaldos se encuentran con el lago: los datos propios del lago volcados en su máquina antes de cada actualización (cuándo, dónde, cuánto espacio necesita, qué detiene), y los respaldos del master copiados en el lago."
sidebar:
  label: Respaldos y el lago
---

**Para** quien corre las actualizaciones y la recuperación de la
instalación. **Al final** sabes qué protege los datos del lago, qué cuesta
el volcado antes de una actualización y qué guarda el lago de los
respaldos del master.

El lago se encuentra con los respaldos de dos formas opuestas: los **datos
propios del lago** se vuelcan en la máquina del lago antes de cada
actualización, y los **respaldos del master** se copian en el lago. La
guía completa de respaldos es [Respaldos y recuperación](../../backups/).

## Los datos del lago: volcados antes de cada actualización

Los datos del lago son el volumen `rustfs-data` del módulo `lake-rustfs`,
marcado **crítico**. El respaldo del master no lo guarda: es demasiado
grande y vive en otra máquina. Antes de cada actualización, una vez
revisado el respaldo propio del master, el agente de actualización pregunta
al núcleo si el lago tiene una réplica **al día**:

| El lago | Antes de una actualización |
|---|---|
| Un disco, solo | Se vuelca en la máquina del lago |
| Un disco con réplica DRBD | Se vuelca en **cada** máquina del lago: una copia DRBD no es un respaldo, porque un error le llega de inmediato |
| Diseño antiguo, sin réplica | Se vuelca en la máquina del lago |
| Diseño antiguo con una réplica por replicación de buckets al día | No se vuelca: la réplica (cuyos objetos están bloqueados 30 días) es el respaldo |
| Diseño antiguo con una réplica no al día, o desconocida | La actualización se rechaza hasta que lo esté |

El volcado corre solo antes de una actualización, nunca en el respaldo
diario.

### Cómo corre el volcado

El núcleo entrega la petición a cada máquina aprobada de los roles
**lake** y **lake-replica**; el `qd-node` de cada una pregunta cada minuto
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

Los volcados van a `/var/lib/qd-node/backups` en el **disco del sistema**
de la máquina del lago, salvo que al `qd-node` de la máquina se le dé otra
carpeta (`QD_BACKUP_DIR` en `/etc/qd-node/qd-node.env`), cosa que el script
de unión no fija. Ese disco guarda el último volcado comprobado y escribe
el siguiente al lado, y cualquier copia puede pasar a tener el lago, así
que el disco del sistema de cada máquina del lago (o el disco que nombra
`QD_BACKUP_DIR`) se dimensiona al menos en **10 GB + 2,2 × su disco de
datos** ([Los discos de las máquinas del lago](../../install/#los-discos-de-las-máquinas-del-lago)).
En cada actualización necesita espacio libre de **los datos del lago más
una décima**, y el tiempo para copiarlos en dos horas.

Antes de que falle:

- `qd doctor`, en el master, avisa (`lake backup room`) cuando una máquina
  del lago tiene menos espacio libre para el volcado que los datos del
  lago y una décima, y (`lake disk`) cuando el lago está lleno al 80 %.
- Una actualización comprueba primero el espacio que reporta la máquina que tiene
  el lago, y se niega **antes de que el master drene o detenga nada**
  cuando el volcado no cabría (`not updated: no room for a role backup:
  lake-1, which holds the lake, has … bytes free …`); queda preparada y
  sigue cuando hay espacio.

:::caution[Por validar]
El tiempo del volcado no lo limita su espacio: un lago de unos pocos
terabytes se detiene mientras dure la copia, y pasadas dos horas toda
actualización falla. No está decidido si un lago grande debe protegerse de
otra forma antes de una actualización (una instantánea, la réplica).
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
