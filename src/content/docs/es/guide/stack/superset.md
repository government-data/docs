---
title: Apache Superset
description: La aplicación de análisis de la plataforma, que dibuja los indicadores de calidad a partir de las tablas gold del lago a través de Trino, como la persona que está mirando.
sidebar:
  label: Apache Superset
---

**Módulo:** `bi-superset`. Necesita la capacidad "consulta SQL", que
ofrece [Trino](../trino/).

## Qué hace

Apache Superset es una aplicación de código abierto para dashboards y
exploración de datos. En Government Data dibuja los **indicadores de
calidad**: el dashboard de cada dataset, sus gráficas y su evolución de un
corte a otro.

![El inicio de Análisis: los paneles de control Calidad de los datos, Calidad por asesor, Ingresos de clientes y CIIU persona natural, y sus gráficos](../../../../../assets/guide/analytics/bi-home-es.webp)

- El dashboard del dataset aparece **dentro de la propia página de la
  aplicación**, incrustado, así que las personas no salen de Calidad
  para leerlo.
- Quien tiene `bi-superset:Author` también puede abrir Superset
  directamente, desde el menú de aplicaciones como **Análisis**, para
  explorar las tablas de gold en solo lectura y construir gráficos y
  paneles propios.
- Superset llega a Trino por una sola conexión, **Quality results**, cuyo
  catálogo propio es el gold de `qd-lake` (`gold_qd_lake`); SQL Lab lista el
  catálogo de gold de cada bucket con capas (`gold_<bucket>`), cada uno leído
  como la persona. El módulo la crea al instalarse y la vuelve a ajustar
  en cada actualización desde el endpoint que declara el módulo de
  consulta, así que no se escribe ninguna dirección a mano.
- Los dashboards que trae la plataforma se reemplazan en cada
  actualización; un dashboard que alguien construye es suyo y se queda.

## De dónde salen los números

Superset **nunca lee los archivos del lago, su catálogo ni PostgreSQL**.
Lee las vistas de gold a través de Trino, **como la persona que está
mirando**: Trino aplica los filtros de filas de esa persona, así que cada
quien ve solo los datasets y grupos que su política permite. En el
dashboard incrustado, el núcleo emite un token de invitado de corta
duración para esa persona y ese dashboard.

Gold no guarda valores de registros, solo conteos, indicadores y los
valores de los campos de agrupación (ver [Apache Iceberg](../iceberg/)).

## Cómo se comunica con el resto

| Con                           | Cómo                                                                    |
| ----------------------------- | ----------------------------------------------------------------------- |
| Las personas                  | Sus pantallas a través de [Traefik](../traefik/); inicio de sesión en el núcleo por OpenID Connect |
| Las páginas de la aplicación  | Incrustado, con un token de invitado que emite el núcleo                |
| Trino                         | El protocolo de cliente de Trino por HTTPS, en nombre de la persona     |
| [Valkey](../valkey/)          | Su caché, en la red propia del módulo                                   |

Los roles de Superset salen de los permisos de la persona en el núcleo,
calculados en cada inicio de sesión, así que un cambio de política llega a
Superset en el siguiente.

## Dónde quedan sus datos

Superset guarda sus propios metadatos en una base de datos propia en
[PostgreSQL](../postgresql/): sus usuarios, roles, gráficas, dashboards,
consultas guardadas y su registro de acciones. **Ningún indicador se
guarda allí**: los números se quedan en gold. Los resultados de las
consultas se guardan en caché en Valkey por unos minutos. Quitar el módulo
conserva su base; solo una purga la borra, después de un respaldo.

## Instalar este módulo

Una instalación nueva ya lo tiene. Para agregarlo de nuevo:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add bi-superset
$ sudo systemctl start government-data-agent
```

- **Requiere:** el núcleo; `sql-query`, de `engine-trino` (Trino, y a
  través de él el lago y el orquestador); y `quality-results`, de
  `quality`: sus tableros leen las tablas que escribe Calidad, y quién
  puede abrirlo lo deciden las acciones de Calidad además de las suyas.
  Sin Calidad se rechaza (`not added: bi-superset requires
  quality-results 1 (NoProvider)`). Los tableros de la organización llegan
  con su versión de configuración.
- **Corre en:** solo el master (Superset y Valkey).
- **Lo requiere:** ningún módulo.

Orden, rechazos y cómo quitarlo: [Módulos](../../modules/).
