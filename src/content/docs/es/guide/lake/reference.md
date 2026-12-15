---
title: Referencia del lago
description: Configuración → Lago campo por campo, la API del lago, las acciones de auditoría, las reglas de alerta, las líneas de qd doctor del lago, puertos, archivos y unidades de systemd.
sidebar:
  label: Referencia
---

**Para** consultar. Cada concepto se explica en su propia página de
[esta sección](../).

## Configuración, Lago

Leer la página y actuar en ella requiere `admin:ManageMachines`.

| Tarjeta | Se muestra | Qué tiene |
|---|---|---|
| **El lago principal** | Siempre | Si el adaptador del lago principal responde, y sus discos en línea y fuera de línea; **Consultar de nuevo** |
| **Las copias del lago** | En cuanto una máquina del lago corre DRBD | Una fila por máquina del lago: **Máquina** (la primera máquina del lago o una réplica), **Papel** (_Tiene el lago_, _Guarda una copia_, _Sin DRBD en marcha_, _Entregando el lago_, _Saliendo del lago_, _Fuera del lago_, _Sin noticias desde …_), **Copia** (_Al día_, _Copiando: N %_ solo en la copia que se escribe, _Aún incompleta_, _Atrasada_, _Sin datos_, _Desconocida_), **Espacio**; acciones **Cambiar el lago** y **Quitar del lago** (también en una copia aún incompleta, con su propio aviso); **La dirección del lago** con **Guardar la dirección**; la línea del desempate; una línea que dice que un lago sobre DRBD crece por su disco y luego se traslada a pools; avisos (kernels sin el módulo de DRBD, sin quórum, sin responder más de tres minutos, dos copias y ningún desempate, una promoción a mano) |
| **Traslado a pools** | Antes del traslado, y mientras se muestra un traslado o un pool saliendo | El tamaño del lago frente al tamaño al que se aconseja el traslado (`LAKE_MOVE_ADVISE_BYTES`, 4 TiB por omisión); **Trasladar a un pool** (**Nombre del pool**, cuatro **Máquinas**, **Iniciar el traslado**, luego un comando de unión por máquina); el estado del traslado, su último paso y error; **Comandos de unión** mientras se esperan sus máquinas; **Abandonar el traslado** antes del cambio; un pool saliendo, con las escrituras en pausa ([Pools del lago](../pools/)) |
| **Los pools del lago** | Cuando el lago se trasladó a pools | **Pool**, **Máquinas**, **Discos por máquina**, **Estado**, **Espacio (bruto)** (usado del total); **Añadir un pool** (cuatro máquinas), **Comandos de unión**, **Retirar datos**, **Cancelar retirada**, **Quitar del lago** |
| **Rebalanceo** | Cuando el lago se trasladó a pools | Cuánto se separan las proporciones usadas de los pools frente al umbral del 10 %, o por qué espera un rebalanceo; el estado de cada pool y lo movido; **Iniciar un rebalanceo**, **Detener el rebalanceo** |
| **La réplica**, **La replicación** | Lagos antiguos sin DRBD | Ver [Lagos antiguos](../older-lakes/) |

Cada fila de **Las copias del lago** lleva, en la API, `rollback`: el papel
de la máquina en el punto de vuelta atrás de una actualización (`aside`
pedida aparte, `apart` aparte, `step_down`, `take`, `rejoin` mientras el
lago se devuelve desde ella; nada fuera de una actualización).

## API

Bajo `/api` de la plataforma, con una sesión que tenga `admin:ManageMachines`:

| Llamada | Qué hace |
|---|---|
| `GET /lake/main/state` | La respuesta del lago principal |
| `GET /lake/drbd` | Los nodos DRBD, sus últimos reportes (uno de más de tres minutos marcado `stale`, con `last_drbd_role`, `last_disk_state`, `reported_at`), la dirección, el desempate |
| `PUT /lake/drbd/address` | Fija o quita la dirección propia del lago (422 si no es IPv4 con prefijo) |
| `POST /lake/drbd/nodes/{name}/evict` | Cambia el lago fuera de esa máquina (409 si no tiene el lago o ninguna otra copia está al día) |
| `POST /lake/drbd/nodes/{name}/remove` | Quita cualquier máquina del lago (409 si tiene el lago, ya está saliendo, ninguna otra copia está al día o, sin responder, ninguna otra máquina tiene el lago al día) |
| `GET /lake/pools` | Los pools y lo que el lago dice de ellos |
| `POST /lake/pools/{name}/decommission`, `/cancel`, `/remove` | La retirada y el retiro de un pool |
| `POST /machines/join-tokens` | Con `{role: lake, pool, nodes}`, los comandos de unión de un pool |
| `GET /lake/move` | El traslado más reciente (abandonado o no), el tamaño del lago, el tamaño al que se aconseja el traslado, un pool saliendo |
| `POST /lake/move` | Con `{pool, nodes}` (cuatro nombres distintos), planea el pool del traslado (409 `moving`, `moved`, `no_lake`) |
| `POST /lake/move/abort` | Abandona el traslado antes del cambio (409 `not_abortable`) |
| `GET /lake/rebalance`, `POST /lake/rebalance/start`, `/stop` | El rebalanceo, y por qué esperaría (`running`, `decommissioning`, `one_pool`, `even`; 409 `not_moved` antes del traslado) |
| `GET /lake/replica/state` | La respuesta de la réplica antigua |

El agente de actualización, con el certificado del master, bajo
`/updater/v1` (característica `lake-rollback-point`):

| Llamada | Qué hace |
|---|---|
| `GET /updater/v1/lake/drbd` | La parte del master en el lago DRBD, los discos de cada máquina del lago, y `rollback_point`: cómo guardaría el lago una actualización ahora (`{path: none}`, `{path: dump, why}`, `{path: replica, machine, state}`) |
| `POST /updater/v1/lake/drbd/rollback` | `{id, action}`, `action` una de `set_aside`, `read`, `release`, `revert`: el punto de vuelta atrás de una actualización ([Una copia aparte](../backups-and-the-lake/#una-copia-aparte-en-vez-del-volcado)); responde como `rollback_point`, su `state` uno de `asked`, `apart`, `lost`, `reverting`, `reverted`, `released` |
| `GET /updater/v1/modules/lake-rustfs/replica` | `in_sync` cuando se puede mantener aparte una copia al día (entonces el lago no se vuelca), `no_replica` si no |

Rechazos que conviene conocer: `lake_drbd_primary`,
`lake_drbd_no_peer_in_sync`, `lake_drbd_no_peer_holds`,
`lake_drbd_not_primary`, `lake_drbd_not_active`, y al retirar una máquina
`lake_drbd_in_lake` (sigue siendo un nodo DRBD) y `lake_pool_in_lake` (su
pool sigue en el lago). La retirada de datos de un pool responde `no_room`
(los demás pools tienen libre menos del doble de su uso), `last`,
`rebalancing`; su salida `not_complete`, `lake_pool_leaving` (otro pool
está saliendo ahora). Mientras las escrituras del lago están en pausa, la
revisión del lago responde 503 `lake_paused` a las escrituras nuevas.

## Acciones de auditoría

| Acción | Sobre | Cuándo |
|---|---|---|
| `lake:drbd:evict` | `machine/<nombre>` | Una persona cambió el lago fuera de esa máquina |
| `lake:drbd:node-removed`, `lake:drbd:node-removed-silent` | `machine/<nombre>` | Una persona quitó una máquina del lago (que respondía, o no) |
| `lake:drbd:manual-promotion`, `lake:drbd:manual-promotion-forced` | `machine/<nombre>` | Una copia se hizo el lago a mano con `qd-node lake promote` (`--force`), auditado sin persona cuando el núcleo sabe de ello |
| `lake:drbd:address`, `lake:drbd:address-cleared` | `lake/drbd` | La dirección del lago fijada o quitada |
| `lake:drbd:rollback-aside`, `lake:drbd:rollback-released`, `lake:drbd:rollback-revert` | `machine/<nombre>` | Una actualización mantuvo aparte la copia de esa máquina, la dejó reconectarse, o devolvió el lago desde ella |
| `lake:pool:decommission`, `lake:pool:decommission-canceled`, `lake:pool:removed` | `lake/pool:<nombre>` | La retirada de un pool iniciada, cancelada; el pool quitado |
| `lake:move:started`, `lake:move:aborted` | `lake/pool:<nombre>` | Una persona pidió el traslado a ese pool, o lo abandonó |
| `lake:rebalance:started`, `lake:rebalance:stopped` | `lake/pools` | Una persona inició o detuvo un rebalanceo |
| `lake:warehouse:made`, `lake:warehouse:failed:<step>` | `lake/pool:main/<almacén>` | El almacén creado, o un paso falló (entre los pasos, `source_versioning` y `source_lifecycle`) |
| `lake:store`, `lake:store-failed` | `lake/<lago>/store/<bucket>` | El store de un módulo creado (o no), para su agente |
| `install:lake`, `install:lake-replica` | `lake/pool:main`, `lake/replica` | Las llaves root de un lago entregadas a una máquina (nunca las llaves) |
| `lake:certificate`, `lake:gate`, `lake:unnamed` (evento `certificate_refused`) | la máquina | La revisión del lago rechazó una máquina, a quien pregunta sin ser puerta, o una petición que no nombra máquina |
| `lake:replication:configured`, `lake:replication:failed:<step>` | `lake/replica/<almacén>` | Lagos antiguos: replicación de buckets configurada, o un paso falló |

## Reglas de alerta

| Regla | Vigila |
|---|---|
| `lake_pool_filling`, `lake_pool_filling_critical` | El lago usado en más del 80 % (90 %) y lleno en 30 días al ritmo de los últimos 30 días, durante una hora ([Capacidad](../capacity/#cuando-el-lago-se-llena)) |
| `lake_disk_filling`, `lake_disk_filling_critical` | Un disco del lago usado en más del 80 % (85 %), durante 30 minutos; en un lago de pools, el disco de cada máquina del pool |
| `machine_silent` | Una máquina que dejó de mandar métricas, una del lago incluida |
| `disk_low`, `disk_critical`, `disk_filling` | Los discos de cada máquina, el disco del sistema de la máquina del lago (donde va un volcado) incluido |
| `cut_failed` | Un corte falló, con el mensaje del motor (un error del lago entre ellos) |
| `certificate_expiring`, `node_certificate_low` | Certificados de máquina cerca de su fin |

La primera acción de cada regla: [Logs y alertas](../../logs-and-alerts/).

## Las líneas del lago de `qd doctor`

| Línea | Dice |
|---|---|
| **lake disk** | Qué tan lleno está el sistema de archivos del lago (WARN al 80 %, `QD_DOCTOR_LAKE_FULL_PERCENT`) |
| **lake rollback point** | Cómo guarda el lago la próxima actualización: una copia aparte (sin volcado) o un volcado, y por qué; WARN mientras una copia está aparte |
| **lake backup room** | Cuando el lago se volcaría: si cada máquina del lago tiene espacio para el volcado (WARN si no); _not needed_ con una copia que mantener aparte |
| **lake backups** | Cuántas copias completas de los respaldos del master hay en el lago, la más nueva, la llave que las abre, y el bloqueo de objetos del bucket (WARN sin él) |
| **recovery kit** | Si se escribió un kit, si sigue coincidiendo (la dirección del lago, el certificado del agente) |
| **off-host backups** | Antes de que se apruebe una máquina del lago: los respaldos están solo en el master |
| **lake move** | El tamaño del lago frente al tamaño al que se aconseja el traslado a pools (WARN por encima), un traslado en curso, o las máquinas antiguas del lago aún por retirar |
| **lake pool leaving** | Un pool saliendo del lago: escrituras en pausa hasta que su catálogo se rehaga |
| **lake pools** | El uso de cada pool; WARN en el umbral de lago lleno (`QD_DOCTOR_LAKE_FULL_PERCENT`, 80 %) |

## Puertos

| Puerto | En | Entre |
|---|---|---|
| 443/tcp | Cada máquina del lago (la puerta) | Cada máquina de la instalación → el lago; TLS mutuo |
| 7789/tcp | Cada máquina del lago y el master | DRBD, cada nodo con cada otro (un lago DRBD con réplica; el master solo entonces) |
| 9000/tcp | Cada máquina del lago | RustFS: solo loopback; entre las máquinas de los pools (la replicación del traslado va de puerta a puerta por el 443) |
| 9100/tcp | La máquina de origen del lago antiguo, loopback | Su proxy de replicación de buckets |
| 9020, 9021, 4318 | Dentro de la red Docker propia del módulo del lago | El adaptador, su revisión de respaldos, las métricas de RustFS hacia la puerta; nunca publicados |
| 127.0.0.1:9465 | Cada máquina unida | Las métricas de `qd-node`, para el Alloy de la máquina |
| 127.0.0.1:9000 | Dentro del contenedor de Trino | Trino → su proxy del lago, HTTP sin cifrar |

## Archivos

En una máquina del lago:

| Ruta | Qué |
|---|---|
| `/etc/qd-node/qd-node.env` | `QD_LAKE_DRBD`, `QD_LAKE_DRBD_DISK` (el disco DRBD), `QD_DRIVES`, `QD_DRIVES_DIR`; opcional `QD_BACKUP_DIR` |
| `/usr/local/sbin/qd-lake-drbd` | La herramienta del host que `qd-node` corre como root (su SHA-256, el del núcleo) |
| `/etc/drbd.d/qd-lake.res` | El recurso, escrito otra vez cada minuto desde el diseño del núcleo: no lo edites |
| `/etc/drbd-reactor.d/qd-lake.toml` | La configuración del promotor |
| `/etc/modules-load.d/qd-lake.conf` | Carga DRBD al arrancar |
| `/etc/qd-node/lake-address-hook` | Opcional: mueve la dirección del lago en una nube |
| `/var/lib/qd-lake/drives/1` | El sistema de archivos del lago, montado en la máquina que tiene el lago (diseño antiguo: `/var/lib/qd-lake/drives/<n>`, uno por disco) |
| `/var/lib/qd-node/lake-drbd/` | El estado de la herramienta (preparado, la dirección tomada, el tamaño crecido) y `promotions.log`, una línea JSON por promoción a mano |
| `/var/lib/qd-node/machine-copies/lake-rustfs/` | La copia del certificado de la máquina del módulo del lago, con `revoked-serials` y `revoked-before` |
| `/var/lib/qd-node/backups/lake-rustfs/<respaldo>/` | El volcado antes de la última actualización que volcó el lago |

En el master:

| Ruta | Qué |
|---|---|
| `/var/lib/government-data/lake-drbd/` | Lo que deja el agente para el desempate: la herramienta, el kit, los argumentos, el último estado |
| `/etc/government-data/offsite/lake.toml` | El destino de los respaldos en el lago (0600) |

## Unidades de systemd

| Unidad | Dónde | Qué |
|---|---|---|
| `qd-node.service` | Cada máquina unida | El agente de la máquina: aplica el diseño del lago cada minuto y reporta |
| `drbd@qd-lake.target` | Máquinas del lago, master | Levanta el recurso al arrancar |
| `drbd-reactor.service` | Máquinas del lago con disco | El promotor |
| `qd-lake-mount.service`, `qd-lake-rustfs.service`, `qd-lake-address.service` | Máquinas del lago con disco | Las arranca el promotor en la máquina que tiene el lago, en ese orden |
| `qd-lake-tiebreaker.path`, `.timer`, `.service` | El master | Corren la herramienta para el desempate cuando cambian los argumentos del agente, y cada 10 minutos |
