---
title: Las copias del lago
description: "Para quien opera la instalación: cómo el lago guarda una copia síncrona de su disco en una réplica (DRBD), cómo añadir y quitar una réplica, qué pasa cuando falla la máquina que tiene el lago, cómo cambiar el lago a mano, cómo crece su disco y qué protege una copia y qué no."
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

## Para quitar una réplica

En **Configuración**, **Lago**, **Las copias del lago**, elige **Quitar
del lago** en la réplica y confirma. Solo se ofrece cuando la réplica no
tiene el lago y la otra copia está al día (si lo tiene, cambia primero el
lago, abajo). En un minuto la réplica sale: las demás máquinas la olvidan,
el lago vuelve a estar en una sola máquina y el disco de la réplica se
borra (sus firmas, y sus bloques donde el disco puede descartarlos). Luego
retira la máquina en **Máquinas**. Una máquina que aún guarda una copia no
se retira: primero se quita del lago.

## Para cambiar el lago a la otra máquina

Para un trabajo planeado en la máquina que tiene el lago (un reinicio, una
actualización del kernel), elige **Cambiar el lago** en ella. Solo se
ofrece cuando la otra copia está al día. En un minuto RustFS se detiene
allí y arranca en la otra máquina; el lago no responde durante cerca de un
minuto y las consultas en curso pueden fallar y reintentarse. La máquina
de la que cambiaste el lago sigue guardando la copia y queda libre para
reiniciar.

Cada cambio (un cambio de máquina, una réplica quitada, la dirección) queda
en el registro de auditoría como `lake:drbd:evict`,
`lake:drbd:replica-removed`, `lake:drbd:address` y
`lake:drbd:address-cleared`.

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

Con una réplica, el lago (y el bucket de los respaldos que hay
en él) sobrevive en el disco de la réplica. Sola, la réplica no tiene
quórum: no ve la otra copia ni el maestro, no distingue si se perdieron o
si se cortó la red, y no toma el lago por su cuenta. Cuando estés seguro de
que ambos se perdieron (apagados, no solo inalcanzables), en la réplica:

```console
$ sudo drbdsetup resource-options qd-lake --quorum=off
```

En unos 20 segundos tiene el lago: el disco montado, RustFS en marcha y la
dirección del lago en ella. Después vuelve a poner el maestro con el kit de
recuperación ([Respaldos y recuperación](../backups/#devolver-la-instalación-a-un-maestro-nuevo)):
el kit nombra la dirección del lago, así que las copias se leen de la
réplica. Cuando el maestro nuevo responde, la instalación aplica otra vez
la disposición del lago en menos de un minuto (el desempate del maestro se
une y el quórum vuelve a ser de mayoría). Una máquina del lago perdida que
vuelve se une como la copia atrasada: se copia otra vez desde la máquina
que tiene el lago (aquí, cerca de un minuto para 10 GB) y queda como su
réplica; cambia el lago a ella cuando quieras.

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
| _no ha dicho cómo está su copia_ | Su agente (`qd-node`) está caído o no llega al núcleo: revisa la máquina. |
| El lago no responde y las dos máquinas del lago están arriba | Una puede tener una copia vieja y espera la más nueva: vuelve a levantar la máquina que tuvo el lago por última vez. |
