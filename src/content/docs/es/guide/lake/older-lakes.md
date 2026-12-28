---
title: Lagos antiguos
description: "La réplica de un lago sin DRBD: un segundo lago alimentado por replicación de buckets, con sus objetos bloqueados 30 días, cómo se manejan sus llaves, qué muestra Configuración de ella y qué no hace."
sidebar:
  label: Lagos antiguos
---

**Para** quien opera una instalación cuyas máquinas del lago se unieron
**sin DRBD**: en el diseño antiguo de varios discos (pedido al unirse con
`QD_JOIN_LAKE_DRIVES=xfs`), con `--disks none`, o antes de que existiera
DRBD. Un lago sobre DRBD no tiene nada de esto: su
réplica es una copia de su disco ([Las copias del lago](../copies/)).

## La réplica antigua

En un lago así, una máquina de rol **lake-replica** es **un lago propio**:
su propio RustFS, sus propias llaves root, sus propios datos. El lago
principal copia en ella, objeto por objeto, el almacén de la instalación
`qd-lake`. Solo se puede aprobar una réplica; con más, **Configuración**,
**Lago** dice _Hay más de una réplica aprobada_ y no se replica nada.

El núcleo la configura a través del adaptador del lago principal, cuando se
aprueba la réplica y luego cada hora, sin cambiar nada cuando todo está en
su sitio:

1. en la réplica, el bucket `qd-lake` con **S3 Object Lock** y una
   retención por defecto de **30 días en modo COMPLIANCE**: nadie, ni un
   administrador, puede borrar un objeto replicado ni acortar eso;
2. en el lago principal, **versionado** en `qd-lake`, y una regla de ciclo
   de vida (`qd-noncurrent`) que elimina las versiones viejas **7 días**
   después de ser reemplazadas;
3. en el lago principal, un destino remoto que apunta a la réplica a través
   de un proxy de replicación en el loopback de la máquina del lago
   principal (puerto 9100), y una regla de replicación (`qd-replica`) que
   copia cada objeto nuevo, **sin marcadores de borrado**: un borrado en el
   lago principal no se copia.

Antes de una actualización, el agente de actualización pregunta si esta
réplica está **al día**: una réplica aprobada y respondiendo, ambos lagos
sin discos fuera de línea, y la replicación de cada almacén configurada sin
nada pendiente ni fallido en la última hora. Al día, el lago no se vuelca
(la réplica es su respaldo); no al día, o desconocido, la actualización se
rechaza hasta que lo esté ([Respaldos y el lago](../backups-and-the-lake/)).

## Lo que no hace

- **Sin cambio automático.** Cada cliente sigue nombrando la primera
  máquina del lago; una persona no puede cambiar el lago a la réplica desde
  la plataforma.
- **Solo el almacén.** Los stores de los módulos (logs, métricas, el bucket
  de respaldos) no se replican.
- **No el catálogo.** RustFS guarda el catálogo Iceberg en una carpeta
  oculta que la replicación de buckets no copia: la réplica tiene los
  archivos y metadatos de las tablas, pero su catálogo no los lista.
  Leerlas allí significa registrar cada tabla de nuevo, a mano.
- **Sin retiro.** No hay un flujo para quitar la réplica.

## Sus llaves

**No hay llaves que pegar.** El núcleo crea una vez las llaves root de cada
lago (las del lago principal y las de la réplica), las entrega a la máquina
aprobada con los valores de su rol (auditado `install:lake` sobre
`lake/pool:main`, `install:lake-replica` sobre `lake/replica`, nunca las
llaves), y el adaptador de cada lago crea su propio usuario administrador,
`qd-lake-admin`, desde sus llaves root. Para replicar, el núcleo manda al
adaptador del lago principal las llaves root de la réplica, de las que
deriva el usuario administrador de la réplica solo para esa llamada. Ninguna
llave se escribe en una página ni en un log.

## Lo que muestra Configuración

En un lago sin DRBD, **Configuración**, **Lago** muestra, debajo de **El
lago principal** y **Traslado a pools**:

- **La réplica**: si la réplica responde, a través de su puerta, y sus
  discos en línea y fuera de línea; _Sin réplica_ cuando no hay ninguna
  aprobada, o cuál espera aprobación. **Consultar de nuevo** la lee ahora.
- **La replicación**: si está lista, y cada almacén con _Configurado desde
  el_ y una fecha, _Creado en el lago principal; su replicación espera a la
  réplica_, o el paso que falló. Cada configuración se audita como
  `lake:replication:configured` o `lake:replication:failed:<step>` sobre
  `lake/replica/<almacén>`.

:::note[Captura pendiente]
No incluida en este prototipo: **Configuración**, **Lago** en un lago
antiguo, con **La réplica** y **La replicación**, como administrador.
:::

## Cómo crece un lago antiguo

Los pools de varios discos por máquina de un lago antiguo ya no se forman:
un pool planeado así espera (_En espera: el lago no se ha trasladado a
pools_). Un lago antiguo crece igual que un lago en DRBD: se traslada, una
vez, a un pool de cuatro máquinas de un disco cada una ([Pools del
lago](../pools/)); el traslado copia sus buckets con la replicación de sitio
de RustFS sean cuales sean sus discos. Su réplica por buckets ya no tiene a
dónde replicar: retirarla con la máquina antigua del lago. El traslado de un
lago antiguo aún no se ha probado.
