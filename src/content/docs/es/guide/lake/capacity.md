---
title: La capacidad del lago
description: Cómo gana espacio el lago en cada diseño (creciendo el disco de datos en línea; pools de máquinas nuevas en el diseño antiguo, su retirada y sus límites) y qué hacer cuando salta la alerta de llenado del lago.
sidebar:
  label: Capacidad
---

**Para** quien planea el espacio del lago. **Al final** sabes cómo dar más
espacio al lago en su diseño y qué te pide la alerta de llenado.

## Dimensionar los discos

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
devuélvela antes.

## Crecer el disco

En el diseño normal (un disco de datos por máquina del lago, bajo DRBD, con
o sin réplica) **el lago crece creciendo su disco**, en línea:

1. Crece el disco de datos de **cada** máquina del lago (un disco virtual
   más grande, `lvextend`, la consola de la nube). Con réplica, los dos
   discos.
2. En un minuto el `qd-node` de cada máquina reporta el tamaño nuevo de su
   disco. En cuanto cada copia activa reportó, la máquina que tiene el lago
   crece el dispositivo DRBD al **menor** de los discos, y luego el sistema
   de archivos XFS sobre él. RustFS ve el espacio de inmediato. Sin
   detener, sin copiar.

**Deberías ver** el tamaño nuevo bajo **Espacio** en **Configuración**,
**Lago**, **Las copias del lago**. El crecimiento necesita todas las copias
conectadas; una copia caída lo detiene hasta que vuelva. Un disco crecido
en una sola máquina no cambia nada: el lago es tan grande como su copia más
pequeña.

Sin réplica, crece con él el disco del sistema de la máquina del lago (a
10 GB + 2,2 × el disco de datos nuevo): guarda el volcado del lago antes de
cada actualización. Agranda el disco virtual y luego `growpart` y `resize2fs` (o
la herramienta de su sistema de archivos) en la máquina.

## Pools en el diseño antiguo

Un lago del diseño antiguo ([Diseños](../layouts/)) tiene varios discos por
máquina y crece por **pools**.

**Qué es un pool.** RustFS reparte cada objeto entre un conjunto de discos
con códigos de borrado. Un **pool** es uno de esos grupos de discos: la
primera máquina del lago con sus discos es el pool `main`; otro pool es un
conjunto de máquinas del lago nuevas, cada una con el mismo número de
discos. Cada máquina del lago arranca con la misma lista de pools, en
orden; los objetos nuevos caen en cualquier pool, los ya escritos se quedan
donde están.

**Por qué `main` necesita dos discos o más.** RustFS se niega a añadir un
pool junto a un primer pool de una máquina con un disco: ese lago nunca
crece por pools. Por eso un lago sobre DRBD (un disco por máquina) no forma
ningún pool, y por eso el diseño antiguo aconseja cuatro discos.

**Cómo se forma un pool.** Un pool se planea antes de que sus máquinas se
unan, con sus nombres. Se **forma** en cuanto cada una de sus máquinas está
aprobada con el mismo número de discos, solo después de los pools planeados
antes que él, y solo si `main` tiene dos discos o más. Entonces cada
máquina del lago toma la lista nueva en un minuto (cada una reinicia su
RustFS por turno), y el pool queda en la lista para siempre: RustFS se
niega a arrancar sin un pool en el que escribió. Las máquinas de un pool
hablan entre sí directamente por el puerto 9000 de RustFS, cada una
presentando su certificado de máquina.

### Para añadir un pool

1. En **Configuración**, **Lago**, bajo **Los pools del lago**, elige
   **Añadir un pool**.
2. En **Nombre del pool** escribe un nombre (minúsculas, dígitos y guiones;
   no `main`; se conserva para siempre). En **Máquinas** escribe los nombres
   que tendrán los servidores nuevos, separados por comas. Un pool de una
   máquina necesita dos discos o más; varias máquinas llevan un mismo nombre
   con números consecutivos (`lake-3, lake-4`), 16 como máximo.
3. Elige **Obtener los comandos**. **Deberías ver** un comando por máquina,
   cada uno válido una vez hasta la hora que muestra, cada uno corriendo el
   script de unión con `QD_JOIN_LAKE_DRIVES=xfs` (el diseño antiguo, cada
   disco en blanco un disco del lago) y el nombre de la máquina. Corre cada
   uno, como root, en el servidor de ese nombre.
4. Aprueba cada máquina en **Configuración**, **Máquinas**.

Hasta que se forma, la tabla dice por qué espera el pool: a sus máquinas
(**Comandos de unión** da comandos nuevos para las que aún no se unieron), a
un pool anterior, porque los discos de sus máquinas difieren, o porque la
máquina principal del lago tiene menos de dos discos. Una vez en el lago,
**Deberías ver** _En el lago_, sus discos y su espacio bruto.

**Los pools del lago** se muestra en **Configuración**, **Lago** solo en un
lago que no está sobre DRBD. Un lago sobre DRBD no tiene pools: la tarjeta
no se muestra, `GET /lake/pools` no lista para él ningún pool principal, y
**Las copias del lago** dice en una línea que ese lago crece agrandando el
disco de datos de sus máquinas.

### Para sacar un pool

Un pool distinto de `main` puede sacarse conservando sus datos: RustFS
mueve cada objeto del pool a los otros pools mientras sigue sirviendo. Los
otros pools necesitan espacio para ello.

1. Elige **Retirar datos** en la fila del pool y confirma. Mientras corre,
   la fila muestra los objetos y bytes movidos y fallidos, leídos de nuevo
   cada 10 segundos. **Cancelar retirada** la detiene: el pool vuelve a
   servir, y lo movido se queda donde fue. Si falla, iníciala de nuevo o
   cancélala.
2. Cuando la fila dice _Retirada completa_ (con los objetos movidos), elige **Quitar del lago** y
   confirma. No se puede deshacer. En un minuto cada otra máquina del lago
   reinicia sin el pool, y las máquinas del pool detienen su RustFS y
   esperan.
3. Retira las máquinas del pool en **Configuración**, **Máquinas**. Una
   máquina de un pool que sigue en el lago no se retira (409
   `lake_pool_in_lake`).

Se audita como `lake:pool:decommission`, `lake:pool:decommission-canceled`
y `lake:pool:removed` sobre `lake/pool:<nombre>`.

### Límites de los pools

- **El rebalanceo es de RustFS, todavía no de la plataforma.** Al añadir
  un pool, las escrituras nuevas también lo usan, pero los objetos ya
  escritos se quedan en los pools viejos. RustFS puede repartirlos entre los pools por
  su cuenta (su rebalanceo: `rebalance start`, `status` y `stop` en su API
  de administración y su comando `rc admin rebalance`, y una página en su
  consola; mira
  [RustFS: rebalanceo de datos](https://docs.rustfs.com/en/operations/scaling/data-rebalancing)),
  pero la plataforma aún no lo dirige: **Configuración**, **Lago** no
  tiene un botón para ello y el adaptador del lago nunca lo inicia.
- `main` nunca se saca, y un pool planeado que nunca se formó no se puede
  borrar.
- Vaciar una máquina de un pool no está protegido.
- La retirada se verificó contra RustFS en una prueba, aún no en una
  instalación completa.

![Configuración, Lago, Los pools del lago: el pool principal main, en el lago desde el 11/12/2026, con una máquina de un disco, y Añadir un pool](../../../../../assets/guide/lake/lake-pools-es.webp)

:::note[Captura pendiente]
No incluida en este prototipo: **Los pools del lago** con un pool
esperando a sus máquinas, como administrador.
:::

## Cuando el lago se llena

Dos alertas vigilan el espacio del lago, tal como RustFS lo reporta desde
cada máquina del lago:

| Alerta | Salta cuando | Durante |
|---|---|---|
| `lake_pool_filling` (aviso) | el lago está usado en más del **80 %** **y**, al ritmo de los últimos 30 días, se llenará en 30 días | 1 hora |
| `lake_pool_filling_critical` | lo mismo, por encima del **90 %** | 1 hora |

![El tablero Infraestructura de Grafana, fila «Lago: espacio de los buckets»: registros (90 días), métricas (395 días), crecimiento en 24 horas y el tamaño de cada bucket en siete días](../../../../../assets/guide/lake/g-buckets.webp)

Qué hacer depende del diseño:

| Diseño | Haz |
|---|---|
| Un disco, con o sin réplica | Crece el disco de datos de cada máquina del lago ([arriba](#crecer-el-disco)). |
| Varios discos, pools | Añade un pool ([arriba](#para-añadir-un-pool)). |
| Sin disco de datos (`--disks none`) | El lago vive en el disco del sistema y no crece en su sitio: libera espacio en ese disco, o pasa a un lago nuevo. |

`qd doctor` avisa antes, en el master: `lake disk` cuando el lago está
lleno al **80 %** (`QD_DOCTOR_LAKE_FULL_PERCENT` fija otro umbral), y `lake
backup room` cuando el lago se volcaría y una máquina del lago tiene menos
espacio libre para el volcado que los datos del lago y una décima (con una
copia al día que mantener aparte, dice que el espacio no hace falta). Las alertas de máquinas de
Grafana avisan con 10 % libre en cualquier disco.

Recuerda el espacio que necesita en una máquina del lago sin réplica el
volcado antes de cada actualización ([Respaldos y el
lago](../backups-and-the-lake/#espacio-para-el-volcado)): un lago más lleno
necesita más, y una actualización se niega, antes de detener nada, cuando
la máquina que tiene el lago no tiene espacio para su volcado.

**Las versiones también ocupan.** `qd-lake` guarda 7 días los datos de un
objeto reemplazado o borrado ([Buckets y
stores](../buckets-and-stores/#el-almacén-qd-lake)): el espacio que libera un
mantenimiento vuelve una semana después, y el tamaño del lago en Grafana
cuenta esas versiones.
