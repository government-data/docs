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
Iceberg de las capas bronce, plata y oro ([Apache Iceberg](../../stack/iceberg/)).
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

**Versiones.** `qd-lake` guarda versiones de objetos solo en un lago antiguo
con una réplica alimentada por replicación de buckets: el paso que configura
esa replicación activa el versionado y elimina las versiones viejas 7 días
después de ser reemplazadas ([Lagos antiguos](../older-lakes/)). En un lago
de un disco, con o sin réplica DRBD, `qd-lake` **no tiene versionado**: un
objeto sobrescrito o borrado desaparece del bucket. Iceberg mismo nunca
sobrescribe un archivo de datos: cada escritura añade archivos y una
instantánea nueva, y las instantáneas viejas se conservan, así un corte
pasado se sigue leyendo tal como fue.

:::caution[Por validar]
Que `qd-lake` no tenga versiones de objetos en un lago de un disco (con o
sin réplica DRBD) es lo que hace hoy el código: solo la replicación antigua
por buckets activa el versionado. No está decidido si el almacén debería
guardar versiones propias en todo lago.
:::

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

## Los usuarios del lago

| Usuario | Lo crea | Puede llegar a |
|---|---|---|
| El usuario root de RustFS | El núcleo crea sus llaves una vez por lago y las entrega a cada máquina del lago aprobada | Todo. Solo lo usa el adaptador para crear su propio usuario administrador |
| `qd-lake-admin` | El adaptador, desde las llaves root (las mismas en cada reinicio) | Toda acción en `qd-lake` y `qd-store-*`, y la API de administración de RustFS: lo que el núcleo pide a través del adaptador |
| Motor de consultas | El adaptador, con llaves que emitieron los agentes de los módulos de consulta | Objetos y catálogo de `qd-lake` solamente: el coordinador y los workers de Trino |
| Emisor STS | El adaptador, con llaves que emite la plataforma | Objetos y catálogo de `qd-lake`, como techo: el núcleo le pide credenciales que duran minutos, reducidas a lo que un trabajo puede tocar |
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
