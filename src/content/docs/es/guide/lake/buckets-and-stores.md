---
title: Buckets y stores
description: Cada bucket del lago, los usuarios que pueden llegar a cada uno, qué buckets guardan versiones y por cuánto tiempo, el bloqueo del bucket de respaldos, y cuánto tiempo se guardan los logs y las métricas.
sidebar:
  label: Buckets y stores
---

**Para** quien revisa qué guarda el lago y quién puede tocarlo. **Al
final** conoces cada bucket, los usuarios del lago que pueden llegar a él y
qué protege sus objetos de ser sobrescritos o borrados.

## El almacén, `qd-lake`

`qd-lake` es el único **almacén** (warehouse) de la instalación: cada tabla
Iceberg de las capas bronze, silver y gold ([Apache Iceberg](../../stack/iceberg/)).
El núcleo pide al adaptador del lago crearlo en cuanto una máquina del lago
responde (y otra vez cada hora, sin cambiar nada si ya está): primero el
bucket, luego su **bucket de tablas**, el catálogo Iceberg REST propio de
RustFS para él.

El catálogo no es un servicio aparte ni una base de datos de la plataforma:
RustFS lo guarda dentro del almacén, en una carpeta oculta (`.rustfs-table/`)
que un listado S3 del bucket no muestra y en la que ningún cliente puede
escribir directamente. Va adonde vaya el disco del bucket: en un lago DRBD
lo tienen las dos máquinas, porque se copia el disco entero
([Las copias del lago](../copies/)).

**Versiones.** `qd-lake` tiene **versionado** en todo lago: un objeto
sobrescrito o borrado conserva sus datos anteriores como **versión no
actual** durante **7 días** (regla de ciclo de vida `qd-noncurrent`), y un
marcador de borrado que no deja ninguna versión detrás se elimina. El
adaptador fija las dos cosas cada vez que se le pide el almacén (cada
hora), en un lago nuevo y en uno hecho antes. Iceberg mismo nunca
sobrescribe un archivo de datos: cada escritura añade archivos y una
instantánea nueva, y las instantáneas viejas se conservan, así un corte
pasado se sigue leyendo tal como fue.

Qué significa:

- **El mantenimiento** (`maintain`) sigue borrando los archivos que ninguna
  instantánea lee; con versionado cada uno pasa a ser un marcador de
  borrado y sus datos una versión no actual, así que **el espacio vuelve 7
  días después**, no de inmediato.
- **El tamaño del lago** en Grafana (Infraestructura, _Lago: espacio de los
  buckets_) y el uso que reporta RustFS cuentan cada versión: la semana
  siguiente a un mantenimiento el lago parece más grande que sus tablas.
- El catálogo (`.rustfs-table/`) es de RustFS y no cambia; una tabla la
  sigue quitando el mantenimiento de la plataforma, nunca `DROP TABLE`
  (RustFS lo rechaza, con o sin versiones).
- En un lago antiguo alimentado por replicación de buckets, esa replicación
  ya fijaba la misma regla ([Lagos antiguos](../older-lakes/)).

### Para recuperar un objeto borrado o sobrescrito

Dentro de los 7 días, como root en la máquina que tiene el lago, con el
cliente de RustFS dentro del contenedor del lago (sus llaves y su
certificado no salen de él; cambiar `lake-1` por el nombre de esa máquina):

```console
$ sudo docker exec -it lake-rustfs-rustfs-1 sh
# T=/run/rustfs-tls; export HOME=/tmp/rc
# rc alias set qd https://lake-1:9000 "$RUSTFS_ACCESS_KEY" "$RUSTFS_SECRET_KEY" \
    --client-cert $T/rustfs_cert.pem --client-key $T/rustfs_key.pem --ca-bundle $T/client_ca.crt -q
# rc bucket version list qd/qd-lake/RUTA/DEL/OBJETO
# rc undo --dry-run qd/qd-lake/RUTA/DEL/OBJETO
# rc undo qd/qd-lake/RUTA/DEL/OBJETO
# rm -rf /tmp/rc; exit
```

`version list` muestra cada versión y marcador de borrado con su hora;
`undo` quita el marcador de borrado de un objeto borrado, o devuelve la
versión anterior sobre uno sobrescrito (`--version-id ID` nombra otra);
`--dry-run` muestra lo que haría. La historia se conserva: la versión
deshecha queda como versión no actual. Recuperar un archivo que quitó el
mantenimiento de Iceberg no devuelve una tabla por sí solo: una tabla
vuelve entera con [un volcado](../backups-and-the-lake/) o la copia aparte
durante una actualización. Preguntar a quien da soporte a la instalación
antes de deshacer más de un objeto.

## Los stores de los módulos, `qd-store-<module>-<store>`

Un módulo que declara que necesita almacenamiento propio recibe un
**store**: un bucket llamado `qd-store-<module>-<store>` y un usuario del
lago limitado a él. El agente de actualización del módulo crea las llaves
del usuario; el núcleo pide al adaptador del lago crear el bucket y el
usuario con ellas. Todo bucket de un store:

- guarda **versiones**, y elimina una versión **1 día** después de que fue
  reemplazada o borrada (regla de ciclo de vida `qd-noncurrent`);
- recibe otra vez su versionado y su ciclo de vida cada vez que se pide el
  store, así una regla que un administrador quitó vuelve;
- solo lo alcanza su propio usuario, cuya política cubre solo los objetos
  de ese bucket: ningún otro bucket, ni el almacén, ni la API de
  administración.

| Bucket del store | Módulo, store | Guarda | Se conserva |
|---|---|---|---|
| `qd-store-observability-logs` | `observability`, `logs` | Los chunks e índice de Loki | 90 días (el compactador de Loki borra lo anterior) |
| `qd-store-observability-metrics` | `observability`, `metrics` | Los bloques de Mimir | 395 días (`MIMIR_RETENTION` en el `.env` del módulo) |
| `qd-store-core-backups` | `core`, `backups` | Los respaldos del master, cifrados | 14 copias y 30 días por defecto ([Respaldos y recuperación](../../backups/)), cada versión bloqueada 30 días |

### El bloqueo del bucket de respaldos

`qd-store-core-backups` está además bajo **S3 Object Lock en modo
COMPLIANCE**: cada versión nueva se conserva `QD_BACKUPS_LOCK_DAYS` días (30
por defecto; 0 quita el bloqueo) desde que se escribe. RustFS se niega, ante
cualquiera, su usuario root y un administrador de la consola incluidos, a
borrar una versión bloqueada, a acortar su retención, a suspender el
versionado del bucket y a borrar el bucket mientras tenga objetos. La
retención propia del agente borra con un marcador de borrado; las versiones
bloqueadas se quedan hasta su fecha, y luego las elimina la expiración de 1
día. El bloqueo se fija otra vez en cada llamada, así un valor que un
administrador quitó vuelve en un día. `qd doctor` lo muestra en su línea
**lake backups**.

La puerta del lago deja pasar el bucket de respaldos sin preguntar al núcleo
(un master nuevo debe leer su copia mientras el núcleo es lo que restaura),
con una revisión propia ([Acceso al lago](../access/#el-camino-de-los-respaldos)).

## Buckets de datos

Un **bucket de datos** es un bucket del lago que guarda los archivos de
datos propios de la entidad, que una fuente de archivos de Calidad puede
leer en su sitio ([Archivos como fuente](../../connect-a-source/#archivos-como-fuente)).
Un administrador los gestiona en Configuración → Lago → **Buckets de
datos**:

- La tarjeta **lista cada bucket del lago** salvo los internos
  (`qd-store-*`, copias de seguridad, registros y métricas), cada uno con su
  estado: sin marcar (las fuentes de archivos no lo ofrecen hasta marcarlo),
  de datos (las fuentes de archivos lo ofrecen; para guardar ahí también las
  tablas de los datasets, marcarlo además para capas) o con capas. `qd-lake`
  aparece como el bucket con capas de la plataforma.
- **Marcar** un bucket existente, o **Crear y marcar** uno nuevo. Los
  buckets internos (`qd-lake`, `qd-store-*`, todo nombre `qd-`) nunca son de
  datos.
- **Desmarcar** un bucket que ninguna fuente lee. Un bucket que lee una
  fuente no se puede desmarcar: cambiar o eliminar esas fuentes primero.
- Un bucket que pide una fuente (guardada, o declarada por un release de
  configuración) y que aún no está marcado aparece **pendiente**, con quién
  lo pide y un botón para marcarlo o crearlo. Solo un administrador marca.

Cada marca, creación y desmarca queda auditada (`lake:data-bucket:marked`,
`…:created`, `…:unmarked`). Calidad lee un bucket de datos con keys que
duran minutos y solo **leen y listan** bajo el prefijo de la fuente; nunca
escribe ahí. La tarjeta muestra la **rotación** de cada bucket de datos
(sus reglas de ciclo de vida) de solo lectura; se editan en la consola del
lago. Así se rotan los archivos de una fuente de archivos: los subidos, que
quedan en `qd-lake`, no rotan, porque el adaptador vuelve a poner las
reglas de `qd-lake` cada hora.

![Configuración, Lago, Buckets de datos: cuatro buckets de datos marcados para capas, cada uno con su rotación, quién lo lee y sus catálogos en Trino, Quitar la marca en los que ninguna fuente lee, qd-lake como bucket de capas interno de la plataforma, y Crear un bucket de datos](../../../../../assets/guide/lake/data-buckets-es.webp)

### Buckets con capas

Un bucket de datos que un administrador marca **para capas** (Configuración →
Lago → Buckets de datos, **Usar para capas**) puede guardar además las tablas
de los conjuntos de datos que se mapeen en él: su bronze, su silver, los
rechazos de los archivos y su gold, como tablas del catálogo de tablas propio
del bucket, junto a los archivos que ya guarda. El bucket se elige al mapear
la tabla ([Dónde quedan sus
capas](../../map-a-table/#dónde-quedan-sus-capas)); `qd-lake`, el de la
plataforma, es el predeterminado y es un bucket con capas como cualquier
otro: sus catálogos llevan su nombre, como los de los demás.

- Cada bucket con capas tiene su **propia clave del motor de consultas**,
  creada al marcarlo y guardada sellada por el núcleo; ninguna clave llega a
  dos buckets. Trino lo lee por sus propios catálogos, `lake_<bucket>`,
  `lake_maint_<bucket>` y `gold_<bucket>` (`-` pasa a `_`). Los de
  `qd-lake` son `lake_qd_lake`, `lake_maint_qd_lake` y `gold_qd_lake`:
  **ningún catálogo queda sin nombre**, y no hay catálogo `lake` ni `gold`.
  Los buckets llamados `maint` o `maint-…` no admiten capas (sus catálogos
  tomarían el nombre de otro).
- **Se listan todos los buckets.** Configuración → Lago muestra cada bucket
  con capas (`qd-lake` incluido) con sus tres catálogos; la consola de
  Calidad lista los catálogos de todos los buckets con capas y, en cada uno,
  los espacios de las capas de los conjuntos de datos que se puede ver y
  `quality_gold`; SQL Lab de Análisis lista el `gold_<bucket>` de cada
  bucket; el tablero de Infraestructura dibuja cada bucket por su nombre.
- **Sus tablas en SQL:** escribir el catálogo del bucket
  (`"lake_datos_b"."clientes_silver"."clientes"`,
  `"lake_qd_lake"."detallado_silver"."detallado"`); la consola completa los
  nombres de las tablas con él. En SQL Lab un nombre sin catálogo lee el
  catálogo elegido sobre el editor (`gold_qd_lake` si no se elige otro); las
  vistas de `quality_gold` son las mismas en el gold de cada bucket (cada una
  lee las filas de todos los buckets), así que una consulta de tablero lee
  lo mismo con cualquiera. Los conjuntos de datos propios de Análisis no
  necesitan nada: los de un release de configuración siguen escribiendo
  nombres neutros (`"clientes_silver"."clientes"`) y Análisis lee las tablas
  de cada conjunto de datos del catálogo donde Calidad dice que están sus
  capas (`gold_<bucket>`, `gold_qd_lake` para `qd-lake`), al importar el
  release y de nuevo antes de un minuto cuando un conjunto de datos recibe
  su bucket. Una consulta que lee conjuntos de datos de varios buckets lee
  cada tabla del suyo; los filtros y máscaras de cada persona siguen
  aplicando, en cada catálogo.
- **Tras actualizar desde 1.4.x**, donde los catálogos de `qd-lake` eran
  `lake`, `lake_maint` y `gold`: la actualización los renombra, ningún dato
  se mueve y los conjuntos de datos de Análisis se reescriben al momento, y
  también lo que las personas guardaron allí a mano: las consultas guardadas
  y las pestañas abiertas de SQL Lab (su SQL y su catálogo), los conjuntos
  de datos que crearon y las expresiones SQL propias de sus gráficos. Cada
  tabla nombrada con `gold.`, `lake.` o `lake_maint.` se lee del catálogo
  del bucket donde está (`"gold_datos_b".clientes_silver.…`,
  `"gold_qd_lake".quality_gold.…`); el texto entre comillas, los
  comentarios y las etiquetas Jinja quedan como están, y hacerlo otra vez no
  cambia nada. El registro del módulo nombra lo cambiado por tipo y número
  (`saved_query 12`, `chart 40`), nunca una sentencia ni un valor. Una
  sentencia guardada fuera de Análisis (un script, un informe propio) se
  cambia a mano al catálogo del bucket (`gold_qd_lake.`, `lake_qd_lake.`
  para `qd-lake`).
- Las **versiones** quedan siempre activadas.
- **Ciclo de vida:** no se marca mientras una regla del bucket venza o mueva
  objetos **actuales** (se nombran las reglas); las reglas sobre versiones
  antiguas se conservan. Una regla sobre objetos actuales añadida después en
  la consola del lago se **quita** en la siguiente revisión de cada hora y
  queda auditada (`lake:data-bucket:lifecycle-stripped`). RustFS no
  aplica el ciclo de vida a las tablas de un bucket de tablas; la regla se
  rechaza para que nadie cuente con ella, y porque borraría los archivos de
  las tablas.
- Un bucket con capas que tiene tablas **no se puede desmarcar**; cuando se
  borran sus conjuntos sí, y su clave se elimina.
- Las instantáneas antiguas y los archivos sin referencia de las tablas los
  limpia el trabajo de mantenimiento de Calidad, como en `qd-lake`; el
  mantenimiento de tablas propio de RustFS no se usa (con 1.0.7 sus trabajos no
  terminan).

Marcar para capas queda auditado (`lake:data-bucket:layers`).

## Los usuarios del lago

| Usuario | Lo crea | Puede llegar a |
|---|---|---|
| El usuario root de RustFS | El núcleo crea sus llaves una vez por lago y las entrega a cada máquina del lago aprobada | Todo. Solo lo usa el adaptador para crear su propio usuario administrador |
| `qd-lake-admin` | El adaptador, desde las llaves root (las mismas en cada reinicio) | Toda acción en `qd-lake` y `qd-store-*`, y la API de administración de RustFS: lo que el núcleo pide a través del adaptador |
| Motor de consultas | El adaptador, con llaves que emitieron los agentes de los módulos de consulta | Objetos y catálogo de `qd-lake` solamente: el coordinador y los workers de Trino |
| Emisor STS | El adaptador, con llaves que emite la plataforma | Objetos y catálogo de `qd-lake`, como techo: el núcleo le pide credenciales que duran minutos, reducidas a lo que un trabajo puede tocar |
| El usuario del motor de un bucket con capas | El adaptador, con la clave que el núcleo creó al marcar el bucket para capas | Objetos y catálogo de tablas de ese único bucket: Trino, por `lake_<bucket>`, `lake_maint_<bucket>`, `gold_<bucket>` |
| El usuario de un store | El adaptador, con llaves que emitió el agente del módulo | Solo el bucket de su store |
| Las personas, en la consola | RustFS, al entrar con el núcleo | Solo nombres de buckets, o todo para quien administra el lago ([Consola y permisos](../console-and-permissions/)) |

Entregar las llaves root a una máquina del lago queda auditado
(`install:lake` o `install:lake-replica` sobre `lake/pool:main`); ninguna
llave se registra ni se muestra nunca. Una réplica de un lago DRBD recibe
las mismas llaves root que la primera máquina: es el mismo lago sobre una
copia del mismo disco.

## Lo que el lago no guarda

Las bases de datos PostgreSQL de la instalación (la del núcleo, la de
Calidad, la del Orquestador, la de Análisis), el catálogo de reglas de Dolt,
el registro de auditoría y la base de datos de Monitorización (Grafana)
están en el master. Llegan al lago solo dentro de los respaldos cifrados del
master ([Respaldos y el lago](../backups-and-the-lake/)).
