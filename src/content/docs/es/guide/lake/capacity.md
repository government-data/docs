---
title: La capacidad del lago
description: Cómo gana espacio el lago en cada diseño (creciendo el disco de datos en línea; pasada una máquina, el traslado a pools de cuatro y añadir pools) y qué hacer cuando saltan las alertas de llenado del lago.
sidebar:
  label: Capacidad
---

**Para** quien planea el espacio del lago. **Al final** se sabe cómo dar más
espacio al lago en su diseño y qué pide la alerta de llenado.

## Dimensionar los discos

:::caution[El disco de datos se formatea]
Unir una máquina del lago formatea el disco de datos de la máquina: todo lo que tenga se
pierde. Solo se toma un disco entero en blanco, nunca el del sistema.
Revisar antes con `lsblk -o NAME,SIZE,TYPE,FSTYPE,PTTYPE,MOUNTPOINT` y, con
más de un disco en blanco, nombrarlo con `--disks DISPOSITIVO`
([Antes de unir](../layouts/#antes-de-unir-el-disco-de-datos-se-borra)).
:::

Cada máquina del lago (el servidor del lago y cada réplica) tiene dos
discos dimensionados juntos ([Los discos de las máquinas del lago](../../install/#los-discos-de-las-máquinas-del-lago)):

| Disco | Guarda | Al menos |
|---|---|---|
| Datos | el lago y 30 días de los respaldos bloqueados del master ([Respaldos y el lago](../backups-and-the-lake/#los-respaldos-del-master-guardados-en-el-lago)) | 1,25 × (el lago + 30 días de copias) |
| Sistema (o el disco que nombra `QD_BACKUP_DIR`) | sin réplica: el volcado del lago antes de cada actualización, y el siguiente al lado ([Espacio para el volcado](../backups-and-the-lake/#espacio-para-el-volcado)) | sin réplica: 10 GB + 2,2 × el disco de datos; con réplica DRBD: lo que necesite el propio sistema |

Las máquinas de desarrollo, por ejemplo, tienen un disco de datos de
**30 GB** y un disco del sistema de **80 GB**.

La regla del disco del sistema es para un lago **sin réplica**. Con una
réplica DRBD, una actualización mantiene aparte la copia al día en vez de
volcar el lago ([Una copia aparte en vez del
volcado](../backups-and-the-lake/#una-copia-aparte-en-vez-del-volcado)), así
que el disco del sistema no necesita espacio para el lago. Una
actualización hecha mientras la réplica está caída o atrasada sí vuelca el
lago, y se niega cuando ese volcado no cabría: conserva la regla si la
réplica puede quedarse caída durante una ventana de actualización, o
devolverla antes.

## Crecer el disco

En el diseño normal (un disco de datos por máquina del lago, bajo DRBD, con
o sin réplica) **el lago crece creciendo su disco**, en línea:

1. Crecer el disco de datos de **cada** máquina del lago (un disco virtual
   más grande, `lvextend`, la consola de la nube). Con réplica, los dos
   discos.
2. En un minuto el `qd-node` de cada máquina reporta el tamaño nuevo de su
   disco. En cuanto cada copia activa reportó, la máquina que tiene el lago
   crece el dispositivo DRBD al **menor** de los discos, y luego el sistema
   de archivos XFS sobre él. RustFS ve el espacio de inmediato. Sin
   detener, sin copiar.

**Se debería ver** el tamaño nuevo bajo **Espacio** en **Configuración**,
**Lago**, **Las copias del lago**. El crecimiento necesita todas las copias
conectadas; una copia caída lo detiene hasta que vuelva. Un disco crecido
en una sola máquina no cambia nada: el lago es tan grande como su copia más
pequeña.

Sin réplica, crece con él el disco del sistema de la máquina del lago (a
10 GB + 2,2 × el disco de datos nuevo): guarda el volcado del lago antes de
cada actualización. Agrandar el disco virtual y luego `growpart` y `resize2fs` (o
la herramienta de su sistema de archivos) en la máquina.

## Más allá de una máquina: pools

Un disco no crece para siempre. Cerca del tamaño que aconseja
**Configuración**, **Lago** (4 TiB por omisión), el lago se traslada, una
vez, a un **pool de cuatro máquinas de un disco cada una**, y desde ahí
crece añadiendo pools de cuatro, los empareja con un rebalanceo y puede
sacar un pool conservando sus datos. El traslado, los pools, el rebalanceo
y la retirada: [Pools del lago](../pools/).

Los pools del diseño antiguo (varios discos en la primera máquina del lago,
pools de cualquier tamaño a su lado) ya no se forman: un pool planeado así
espera (_En espera: el lago no se ha trasladado a pools_). Un lago así
también se traslada a pools de cuatro ([Lagos antiguos](../older-lakes/)).

## Cuando el lago se llena

Dos alertas vigilan el espacio del lago, tal como RustFS lo reporta desde
cada máquina del lago:

| Alerta | Salta cuando | Durante |
|---|---|---|
| `lake_pool_filling` (aviso) | el lago está usado en más del **80 %** **y**, al ritmo de los últimos 30 días, se llenará en 30 días | 1 hora |
| `lake_pool_filling_critical` | lo mismo, por encima del **90 %** | 1 hora |
| `lake_disk_filling` (aviso) | un disco del lago (en un lago de pools, el disco de cada máquina del pool) está usado en más del **80 %** | 30 minutos |
| `lake_disk_filling_critical` | lo mismo, por encima del **85 %** | 30 minutos |

![El tablero Infraestructura de Grafana, fila «Lago: espacio de los buckets»: registros (90 días), métricas (395 días), crecimiento en 24 horas y el tamaño de cada bucket en siete días](../../../../../assets/guide/lake/g-buckets.webp)

Qué hacer depende del diseño:

| Diseño | Hacer |
|---|---|
| Un disco, con o sin réplica | Crecer el disco de datos de cada máquina del lago ([arriba](#crecer-el-disco)). |
| Pools de cuatro | Añadir un pool y luego rebalancear ([Pools del lago](../pools/#para-añadir-un-pool)). |
| Cerca del tamaño aconsejado, en una máquina | Trasladarlo a un pool de cuatro ([Pools del lago](../pools/)). |
| Sin disco de datos (`--disks none`) | El lago vive en el disco del sistema y no crece en su sitio: liberar espacio en ese disco, o pasar a un lago nuevo. |

`qd doctor` avisa antes, en el master: `lake disk` cuando el lago está
lleno al **80 %** (`QD_DOCTOR_LAKE_FULL_PERCENT` fija otro umbral), y `lake
backup room` cuando el lago se volcaría y una máquina del lago tiene menos
espacio libre para el volcado que los datos del lago y una décima (con una
copia al día que mantener aparte, dice que el espacio no hace falta). Las alertas de máquinas de
Grafana avisan con 10 % libre en cualquier disco.

Recordar el espacio que necesita en una máquina del lago sin réplica el
volcado antes de cada actualización ([Respaldos y el
lago](../backups-and-the-lake/#espacio-para-el-volcado)): un lago más lleno
necesita más, y una actualización se niega, antes de detener nada, cuando
la máquina que tiene el lago no tiene espacio para su volcado.

**Las versiones también ocupan.** `qd-lake` guarda 7 días los datos de un
objeto reemplazado o borrado ([Buckets y
stores](../buckets-and-stores/#el-almacén-qd-lake)): el espacio que libera un
mantenimiento vuelve una semana después, y el tamaño del lago en Grafana
cuenta esas versiones.
