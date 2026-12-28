---
title: RustFS
description: El almacenamiento de objetos del lago, compatible con S3 e Iceberg REST, detrás de una puerta que exige el certificado de la instalación. La página de la tecnología; el lago mismo se explica en la sección Lago.
sidebar:
  label: RustFS
---

**Módulo:** `lake-rustfs`. Ofrece la capacidad "lago" a los módulos que la
necesitan: el núcleo, Trino y la observabilidad.

**Dónde corre:** en el servidor del lago, una máquina unida con el rol
**lake**, que arranca sus servicios una vez aprobada.

## Qué hace

RustFS es un almacenamiento de objetos de código abierto, escrito en Rust,
que habla el protocolo **S3** y sirve un **catálogo Iceberg REST**. Es el
almacenamiento del lago de la instalación:

- las tablas del lago, en formato [Apache Iceberg](../iceberg/): los datos
  copiados de las fuentes (bronze), los datos ya mapeados (silver) y los
  resultados de calidad (gold), en el almacén `qd-lake`, con el catálogo que
  las lista;
- los logs y las métricas que guardan [Loki](../loki/) y
  [Mimir](../mimir/), cada uno en su propio bucket;
- las copias de los respaldos cifrados del master, bajo un bloqueo de
  objetos.

Las bases de datos de la instalación (PostgreSQL, el catálogo de reglas de
Dolt, el registro de auditoría) no están en el lago: viven en el master y
van en sus respaldos.

## Cómo se organiza

El módulo corre tres servicios en cada máquina del lago: RustFS, una
**puerta** (un Traefik que solo deja entrar clientes con un certificado de
la instalación, ver [TLS mutuo](../mtls/)) y el **adaptador del lago**, por
el que el núcleo crea buckets y usuarios y lee la salud del lago. Una
máquina del lago tiene un disco de datos, bajo DRBD para que una réplica
opcional guarde una copia síncrona y tome el lago si la máquina falla; el
lago crece creciendo ese disco. Los lagos antiguos de varios discos por
máquina crecen en cambio por pools. La consola web propia de RustFS se abre
desde el menú de aplicaciones como **Lago**; las personas entran con el
núcleo.

Todo sobre el lago, sus diseños, buckets, acceso, copias, capacidad,
respaldos y fallas, está en la sección [Lago](../../lake/):

| Para saber | Lee |
|---|---|
| Los tres diseños y cómo una máquina entra en uno | [Diseños](../../lake/layouts/) |
| Cada bucket, sus usuarios, versiones y retención | [Buckets y stores](../../lake/buckets-and-stores/) |
| La puerta, la revisión del lago en el núcleo, los certificados, los proxies del lago de Trino | [Acceso al lago](../../lake/access/) |
| La consola del lago y sus dos políticas | [Consola y permisos](../../lake/console-and-permissions/) |
| La réplica DRBD, el cambio automático, cambiar el lago, quitar una máquina | [Las copias del lago](../../lake/copies/) |
| Crecer el disco, los pools, la alerta de llenado | [Capacidad](../../lake/capacity/) |
| El volcado antes de cada actualización, las copias del master en el lago | [Respaldos y el lago](../../lake/backups-and-the-lake/) |

## Cómo habla con el resto

| Con | Cómo |
|---|---|
| [Trino](../trino/) | S3 para los archivos e Iceberg REST para las tablas, por su proxy del lago y la puerta |
| Loki y Mimir | S3, cada uno en su propio bucket |
| El agente de actualización del master | S3, el bucket de respaldos, por el camino de los respaldos de la puerta |
| El núcleo | El adaptador del lago, con TLS mutuo en ambos sentidos; la puerta pregunta a la revisión del lago del núcleo antes de cada petición |
| Credenciales de corta vida | El servicio de tokens de seguridad de S3: credenciales que duran minutos, reducidas a lo que necesita una tarea |
| Las personas | La consola de RustFS, abierta desde el menú de aplicaciones como **Lago**, con inicio de sesión en el núcleo |

## Dónde viven sus datos

En el disco de datos de la máquina del lago (y en el de la réplica, si la
hay). Los datos son críticos. Una réplica es una copia, no un respaldo (un
borrado le llega de inmediato): el lago se vuelca en su máquina antes de
cada actualización ([Respaldos y el lago](../../lake/backups-and-the-lake/)).
Quitar el módulo conserva sus datos; solo una purga los borra, tras un
respaldo.
