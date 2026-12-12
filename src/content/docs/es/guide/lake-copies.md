---
title: Las copias del lago
description: "Para quien opera la instalación: cómo el lago guarda una copia síncrona de su disco en una réplica (DRBD), cómo añadir una réplica y quitar del lago cualquier máquina (también la primera), qué pasa cuando falla la máquina que tiene el lago, cómo cambiar el lago a mano, cómo promover a mano una réplica cuando también se pierde el maestro, cómo crece su disco y qué protege una copia y qué no."
sidebar:
  label: Las copias del lago
---

**Para** quien opera la instalación: tienes una cuenta de administrador
(`admin:ManageMachines`) y, para añadir una máquina, una consola en un
servidor nuevo. **Al final** el lago tiene una segunda copia de sus datos
en otra máquina, sabes qué pasa cuando falla una máquina y qué hacer, y
sabes qué no protege una copia.

## Cómo guarda el lago sus datos

El lago (RustFS) guarda sus datos en **un disco de datos** por máquina del
lago. La instalación empieza con **una sola máquina del lago**: basta, y
el lago se vuelca con una copia verificada antes de cada actualización
([Respaldos y recuperación](../backups/)).

Una **réplica** es opcional. Es una segunda máquina del lago, con su propio
disco de datos del mismo tamaño o mayor, que guarda una **copia síncrona**
del disco de la primera (DRBD, protocolo C): cada escritura que el lago
confirma ya está en los dos discos. Una máquina **tiene el lago** (allí
corre RustFS); la otra solo guarda la copia. Los clientes nunca nombran
una máquina: llegan al lago por su propio nombre, `qd-lake`, que sigue a
la máquina que lo tiene.

Con dos copias **el master desempata**: no guarda copia, pero cuenta como
un voto. Dos de los tres (las dos máquinas del lago y el master) deben
verse para que el lago escriba:

- falla la máquina que tiene el lago: la otra, con el master, tiene la
  mayoría y una copia al día; toma el lago en cerca de un minuto, **sin
  perder ninguna escritura**;
- la máquina que tiene el lago queda aislada de las demás (una falla de
  red): pierde la mayoría y **deja de escribir de inmediato**, así los dos
  lados nunca escriben datos distintos; la otra toma el lago;
- la máquina que falló vuelve: entra como la que guarda la copia, se pone
  al día con lo que cambió mientras no estaba y se queda así (el lago no
  vuelve solo).

Una réplica cuya copia estaba **atrasada** (estuvo desconectada mientras
el lago escribía) nunca toma el lago: el lago espera entonces a la máquina
que tiene los datos más nuevos.

## Qué no protege una copia

**Una copia no es un respaldo.** Un borrado, una tabla sobrescrita por
error o un archivo dañado llegan a las dos copias a la vez. Lo que protege
de eso es el volcado antes de cada actualización y las copias fuera del
servidor ([Respaldos y recuperación](../backups/)). Una réplica protege de
que falle una máquina del lago o su disco, y mantiene el lago respondiendo
mientras una máquina está caída.

Las dos máquinas del lago y el master no deberían compartir un punto de
falla (el mismo host físico, la misma energía, el mismo switch): si lo
comparten, una sola falla se lleva el lago.

## Para añadir una réplica

1. Prepara un servidor con **un disco de datos** que no tenga nada (sin
   particiones ni sistema de archivos), al menos tan grande como el de la
   máquina del lago.
2. En **Configuración**, **Máquinas**, elige **Añadir una máquina**, rol
   **lake-replica**, y ejecuta como root en el servidor nuevo el comando
   que muestra. Instala DRBD desde la instalación (no necesita internet,
   solo el espejo de paquetes del propio servidor para `dkms` y los
   headers del kernel) y nombra el disco vacío.
3. Aprueba la máquina en **Máquinas**.

En un minuto la réplica empieza a copiar todo el lago. En
**Configuración**, **Lago**, **Las copias del lago** la muestra con
**Copiando: N %**; mientras tanto el lago sigue sirviendo. **Deberías
ver**, al terminar, las dos máquinas **Al día**, una **Tiene el lago** y la
línea _El master desempata entre las copias_.

## Para quitar una máquina del lago

Cualquier máquina del lago puede salir de él, también la primera, siempre
que los datos sigan con una copia al día en otra máquina. En
**Configuración**, **Lago**, **Las copias del lago**, elige **Quitar del
lago** en ella y confirma. Se ofrece:

- en una máquina que responde, cuando no tiene el lago y otra copia está al
  día (si lo tiene, cambia primero el lago, abajo);
- en una máquina que no responde desde hace más de tres minutos (perdida o
  aislada), solo mientras **otra máquina tiene el lago** con su copia al
  día. Su última palabra no se cree: una máquina perdida que dijo por
  última vez _Tiene el lago_ puede seguir teniéndolo en algún lado, así que
  no se quita hasta que otra lo tenga.

En un minuto una máquina que responde sale: las demás máquinas la olvidan
y su disco se borra (sus firmas, y sus bloques donde el disco puede
descartarlos). Una máquina que no responde no está para borrar nada: queda
fuera del lago cuando la retiras, y su disco aún guarda una copia vieja. No
la vuelvas a conectar como está: borra su disco o únela de nuevo como
máquina nueva.

Luego retira la máquina en **Máquinas**. Una máquina que aún guarda una
copia no se retira: primero se quita del lago. Retirada la primera máquina
del lago, la réplica pasa a ser la máquina del lago para toda la
instalación; una máquina que se una después como `lake` o `lake-replica`
es una copia nueva de ella.

Para unir de nuevo una máquina retirada, borra antes lo que guardó su
agente, como root en ella: `systemctl stop qd-node` y luego borra
`/var/lib/qd-node` y `/etc/qd-node/token` (y borra su disco si salió sin
responder). Su certificado viejo ya no se acepta, y la unión le da uno
nuevo.

La API es `POST /api/lake/drbd/nodes/{name}/remove`
(`admin:ManageMachines`); responde 409 con `lake_drbd_primary` (tiene el
lago), `lake_drbd_no_peer_in_sync` (ninguna otra copia al día),
`lake_drbd_no_peer_holds` (no responde y ninguna otra máquina tiene el
lago al día) o `lake_drbd_not_active` (ya está saliendo).

## Una máquina que no responde

Cada máquina del lago dice cada minuto cómo está su copia. Cuando una
máquina no ha dicho nada en más de tres minutos, **Las copias del lago**
muestra _Sin noticias desde …_ con la hora de su última palabra y lo que
era entonces, y su copia como _Desconocida_: ni la página ni la instalación
toman esa última palabra por lo que la máquina es ahora (la última palabra
de una máquina perdida suele ser _Tiene el lago_). Nada se cambia, se
agranda ni se quita apoyado en ella; la API dice lo mismo (`stale: true`,
`last_drbd_role`, `last_disk_state`, `reported_at`).

## Para cambiar el lago a la otra máquina

Para un trabajo planeado en la máquina que tiene el lago (un reinicio, una
actualización del kernel), elige **Cambiar el lago** en ella. Solo se
ofrece cuando la otra copia está al día. En un minuto RustFS se detiene
allí y arranca en la otra máquina; el lago no responde durante cerca de un
minuto y las consultas en curso pueden fallar y reintentarse. La máquina
de la que cambiaste el lago sigue guardando la copia y queda libre para
reiniciar.

Cada cambio queda en el registro de auditoría: `lake:drbd:evict` (un cambio
de máquina), `lake:drbd:node-removed` y `lake:drbd:node-removed-silent`
(una máquina quitada, que responde o que no), `lake:drbd:address` y
`lake:drbd:address-cleared`, y `lake:drbd:manual-promotion` o
`lake:drbd:manual-promotion-forced` (una promoción a mano, abajo,
auditada cuando el núcleo vuelve a saber de la máquina).

## La dirección del lago

Sin nada configurado, el nombre del lago `qd-lake` apunta a la máquina que
tiene el lago y a cada máquina se le avisa en un minuto tras un cambio.
Para que un cambio sea inmediato, dale al lago **una dirección propia** en
**La dirección del lago**: una dirección IPv4 sin usar de la red de las
máquinas del lago, con su prefijo (`10.0.0.50/24`). La máquina que tiene el
lago la pone en su interfaz de red y la anuncia; la otra no responde en
ella.

Eso requiere las máquinas del lago en un mismo segmento de red (capa 2),
como en una red local o en libvirt. En una red de nube (AWS, Azure, GCP)
una dirección no se puede anunciar así: pon en cada máquina del lago un
ejecutable `/etc/qd-node/lake-address-hook`, que se ejecuta como `hook take
10.0.0.50/24` y `hook release 10.0.0.50/24` y mueve la dirección con la API
de la nube (en AWS, una dirección privada secundaria reasignada a la
interfaz de red de la máquina, o una ruta en la tabla de la subred). Sin
ninguna de las dos, deja la dirección vacía: el nombre sigue al lago en un
minuto.

## Cuando el disco crece

Agranda los discos de datos de las dos máquinas del lago (la consola de la
nube, `lvextend`, un disco virtual más grande). En un minuto cada máquina
dice su tamaño nuevo; cuando el disco de cada copia es mayor, el lago
crece al menor de ellos, en línea: sin detenerse ni copiar. El espacio se
ve en **Espacio**.

El disco de datos guarda el lago y 30 días de copias bloqueadas; el disco
del sistema de cada máquina del lago guarda el volcado del lago antes de
cada actualización, dos veces (ver [Los discos de las máquinas del
lago](../install/#los-discos-de-las-máquinas-del-lago)): agrándalo también
cuando crece el disco de datos. `qd doctor` avisa cuando el lago está
lleno al 80 % (`lake disk`) y cuando una máquina del lago no tiene espacio
para el volcado (`lake backup room`).

## Actualizaciones del kernel

DRBD es un módulo del kernel que DKMS compila en cada máquina del lago y
en el master cuando se instala un kernel nuevo con sus headers (el paquete
de los headers se instala junto con DRBD para que las actualizaciones del
sistema los traigan). Si se instala un kernel sin el módulo de DRBD
compilado, **Las copias del lago** avisa _tiene kernels sin módulo DRBD
compilado_: no reinicies con él hasta instalar sus headers (`apt install
linux-headers-<versión>`), porque esa máquina arrancaría sin su copia.
Cambia el lago a otra máquina antes de reiniciar la que lo tiene.

## Si se pierden a la vez el maestro y la máquina del lago

Con una réplica, el lago (y el bucket de los respaldos que hay en él)
sobrevive en el disco de la réplica. Sola, la réplica no tiene quórum: no
ve la otra copia ni el maestro, no distingue si se perdieron o si se cortó
la red, y no toma el lago por su cuenta. Es a propósito: si la máquina que
tenía el lago siguiera en marcha con el maestro al lado, las dos
escribirían (un **split brain**): las dos copias ya no se conectarían y
habría que tirar a mano lo escrito en un lado.

Cuando estés seguro de que ambos se perdieron (apagados o destruidos, no
solo inalcanzables desde donde estás), en la réplica, como root:

```console
$ sudo qd-node lake promote
```

Funciona sin el maestro. Antes de hacer nada comprueba que **ninguna otra
máquina del lago responde** (la conexión de DRBD, su puerto 7789, un ping)
y que **la copia de aquí está al día**, y si no, se niega y dice lo que
vio. Luego explica el riesgo de split brain y pide escribir el nombre de la
máquina. Apaga el quórum solo en esta máquina y deja que el promotor tome
el lago: en unos 20 segundos el disco está montado, RustFS en marcha y la
dirección del lago en ella. Deja constancia de lo que hizo en
`/var/lib/qd-node/lake-drbd/promotions.log` (una línea JSON: cuándo, si
fue forzada, el estado de la copia, qué pasó por alto) y en el journal
(etiqueta `qd-lake-drbd`); el núcleo lo audita cuando vuelve a saber de la
máquina, y **Las copias del lago** lo muestra.

Si se niega y estás seguro (una máquina aún responde al ping pero su lago
ya no está, o la copia de aquí no está al día y no queda nada mejor),
ejecútalo con `--force`: entonces pide escribir `force <máquina>`. Una
copia que no está al día hace que el lago vuelva atrás en el tiempo.

Después vuelve a poner el maestro con el kit de recuperación
([Respaldos y recuperación](../backups/#devolver-la-instalación-a-un-maestro-nuevo)):
el kit nombra la dirección del lago, así que las copias se leen de la
réplica. Cuando el maestro nuevo responde, la instalación aplica otra vez
la disposición del lago en menos de un minuto: el desempate del maestro se
une y **el quórum vuelve a ser de mayoría** solo, sin nada que deshacer a
mano. La máquina del lago perdida se puede quitar entonces del lago y
retirar (arriba, _una máquina que no responde_), o, si vuelve, se une como
la copia atrasada: se copia otra vez desde la máquina que tiene el lago
(aquí, cerca de un minuto para 10 GB) y queda como su réplica; cambia el
lago a ella cuando quieras.

Dale al lago una dirección propia (arriba) antes de escribir el kit: el kit
nombra la dirección del lago y, sin ella, es la de la máquina que tenía el
lago cuando se escribió. Escribe el kit otra vez después de cada cambio
(`qd doctor` avisa cuando está desactualizado).

Sin réplica, la máquina del lago tiene la única copia del bucket de las
respaldos: mira [Respaldos y recuperación](../backups/#si-también-se-pierde-la-máquina-del-lago).

## Si algo sale mal

| Lo que ves | Qué hacer |
|---|---|
| Una réplica sigue **Copiando** mucho tiempo | Se copia todo el lago por la red; un lago grande tarda horas. Déjala. |
| _no tiene quórum_ en una máquina | No ve ni la otra copia ni el master: revisa su red. No escribe hasta verlos. |
| _Dos copias y ningún master que desempate_ | La instalación no conoce la dirección del master (`QD_CORE_ADDRESS`): avisa a quien da soporte a tu instalación. Hasta entonces ningún cambio es automático. |
| _no responde desde …_ o _Sin noticias desde …_ | Su agente (`qd-node`) está caído, la máquina apagada o no llega al núcleo: revisa la máquina. Si se perdió para siempre, quítala del lago cuando otra máquina lo tenga y luego retírala. |
| `qd-node lake promote` se niega: _is reachable_ | Otra máquina del lago aún responde: puede tener el lago. Apágala o asegúrate de que su lago ya no está antes de usar `--force`. |
| El lago no responde y las dos máquinas del lago están arriba | Una puede tener una copia vieja y espera la más nueva: vuelve a levantar la máquina que tuvo el lago por última vez. |
