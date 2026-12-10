---
title: RustFS
description: El almacenamiento de objetos del lago de datos, compatible con S3, detrás de una puerta que exige el certificado de la instalación, en un disco de datos por máquina del lago que una réplica opcional copia de forma síncrona.
sidebar:
  label: RustFS
---

**Módulo:** `lake-rustfs`. Ofrece la capacidad "lago" a los módulos que la
necesitan: el núcleo, Trino y la observabilidad.

**Dónde corre:** en el servidor del lago, una máquina unida con el rol
**lake**, que arranca sus servicios una vez aprobada.

## Qué hace

RustFS es un almacenamiento de objetos de código abierto, escrito en Rust,
que habla el protocolo **S3**. Es el almacenamiento del lago de datos de la
instalación:

- las tablas del lago, en formato [Apache Iceberg](../iceberg/): los datos
  copiados de las fuentes (bronze), los datos ya mapeados (silver) y los
  resultados de calidad (gold), con el **catálogo REST de Iceberg** que las
  lista;
- los logs técnicos y las métricas que guardan [Loki](../loki/) y
  [Mimir](../mimir/);
- el archivo del log de auditoría y los respaldos del catálogo de reglas.

## Cómo se organiza

- **El lago principal** guarda sus datos en los discos de sus servidores,
  formateados cuando cada servidor se une. Su primer servidor es el pool
  **main**; crece por **pools** de servidores nuevos añadidos a su lado, y
  un pool distinto del principal se puede sacar, después de que el lago
  mueva sus datos a los otros
  ([Para añadir un pool al lago](../../administer-the-installation/#para-añadir-un-pool-al-lago)).
  Dentro de un pool los discos comparten los datos, así que sigue
  funcionando cuando falla un disco.
- **La réplica** es un servidor aparte, opcional, con su propio disco de
  datos: una copia síncrona del disco de la máquina del lago (DRBD), que
  toma el lago en cerca de un minuto si falla la máquina que lo tiene, sin
  perder escrituras. RustFS solo corre en la máquina que tiene el lago; los
  clientes llegan por el nombre propio del lago, `qd-lake`
  ([Las copias del lago](../../lake-copies/)). Un lago cuyas máquinas no se
  unieron con DRBD (instalaciones anteriores) conserva la réplica anterior:
  un lago propio en el que el lago principal copia el almacén de la
  instalación, cada objeto guardado 30 días. El lago principal guarda las
  versiones viejas de los objetos 7 días.
- **La puerta** es un pequeño proxy delante de RustFS que solo deja pasar
  conexiones con un certificado de la instalación (ver [TLS
  mutuo](../mtls/)).
- **El servicio de administración del lago** del módulo solo le responde
  al núcleo: la salud del lago, sus pools, sus almacenes y su replicación. A partir
  de las claves raíz del lago crea y conserva un usuario administrador
  propio para ese trabajo. El núcleo no tiene código propio de RustFS;
  otro módulo de lago podría servir el mismo protocolo.
- **Los almacenes de un módulo.** Un módulo que necesita almacenamiento
  propio recibe un bucket en el lago, con versiones, y un usuario que solo
  llega a ese bucket, creados al añadir el módulo.
- **La consola.** La consola web propia de RustFS se alcanza a través de
  la puerta del lago, en `/rustfs/console/`, y se abre desde el menú de
  aplicaciones como **Consola del lago**. Las personas entran a través del
  núcleo: `lake-rustfs:UseConsole` ve sus buckets pero no sus datos (los datos se
  leen por Trino, filtrados por dataset y persona), y `lake-rustfs:Administer`
  administra su almacenamiento
  ([Permisos](../../permissions/#las-aplicaciones-y-el-menú-de-aplicaciones)).

Los pasos para configurarlo están en [Correo, inicio de sesión y
actualizaciones](../../administer-the-installation/#para-guardar-las-claves-del-administrador-del-lago-principal).

## Cómo se comunica con el resto

| Con                          | Cómo                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| [Trino](../trino/)           | S3 para los archivos e Iceberg REST para las tablas, a través de la puerta           |
| Loki y Mimir                 | S3, cada uno en su propio bucket                                                     |
| El núcleo                    | El protocolo de administración del lago, con TLS mutuo en ambos sentidos             |
| Credenciales de corta duración | El servicio de tokens de seguridad de S3: credenciales que duran minutos, limitadas a lo que necesita una tarea |
| Las personas                 | La consola de RustFS, abierta desde el menú de aplicaciones como **Consola del lago**, con sesión en el núcleo |

## Dónde quedan sus datos

En los discos de los servidores del lago. Los datos son críticos. Una
réplica sobre DRBD es una copia, no un respaldo (un borrado le llega al
instante): el lago se vuelca con una copia verificada antes de cada
actualización. Con la réplica anterior, una actualización del lago solo
sigue cuando la réplica está al día y cada servidor está sano. Quitar el módulo conserva
sus datos; solo una purga los borra, después de un respaldo.
