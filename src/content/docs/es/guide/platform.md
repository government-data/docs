---
title: Government Data
description: La plataforma Government Data, sus aplicaciones y módulos, cómo se arma y se mantiene al día una instalación, y a dónde ir después según quién lee.
sidebar:
  label: Government Data
---

**Government Data es una plataforma para los datos de una organización**,
instalada en servidores que la organización controla. Reúne las
aplicaciones que miden, procesan y muestran esos datos, con un solo inicio
de sesión, un solo conjunto de permisos, un solo rastro de auditoría y un
solo lago de datos. Esta guía cubre la plataforma y cada una de sus
aplicaciones.

## Sus aplicaciones y módulos

| Aplicación o módulo  | Para qué sirve                                                                                                 | En el menú de aplicaciones | Guía                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------- | --------------------------------------------- |
| **Calidad**          | Calidad de datos: reglas que escribe quien conoce los datos, cortes que la miden, indicadores y colas de remediación | **Calidad**                | [Introducción a Calidad](../overview/)   |
| **Orquestador**      | Programa y sigue los trabajos de la plataforma; sus ejecutores de jobs los envían a Trino. Su propia web muestra los flujos y las ejecuciones con sus registros | **Orquestador** | [Orquestador y ejecutores de jobs](../stack/orchestrator/) |
| **Análisis**         | Dashboards de los indicadores, con Apache Superset                                                             | **Análisis**               | [Apache Superset](../stack/superset/)         |
| **Lago**             | Donde la plataforma guarda sus copias de los datos y sus resultados, como tablas abiertas; su consola muestra el almacenamiento | **Lago**             | [RustFS](../stack/rustfs/), [Apache Iceberg](../stack/iceberg/) |
| **Monitorización**   | Registros y métricas de cada máquina, tableros y alertas, con Grafana                                          | **Monitorización**         | [Grafana](../stack/grafana/), [Logs y alertas](../logs-and-alerts/) |
| **La guía de usuario** | Estas páginas, servidas dentro de cada instalación y publicadas también abiertamente                         | **Guía de usuario**        | Esta guía                                     |

![El menú del perfil abierto: Mi cuenta, Configuración y, bajo Aplicaciones, Análisis, Guía de usuario, Consola del lago, Monitorización, Orquestador y Calidad](../../../../assets/guide/platform/menu-es.webp)

El menú de aplicaciones, arriba a la derecha bajo **Aplicaciones**, muestra
a cada persona solo las aplicaciones que sus permisos abren; qué permiso
abre cada una está en
[Permisos](../permissions/#las-aplicaciones-y-el-menú-de-aplicaciones).
Cada aplicación hace entrar a la gente a través del núcleo, con la misma
cuenta.

Debajo de ellas está el **núcleo** de la plataforma: el inicio de sesión
de cada aplicación, los permisos, el rastro de auditoría, la
configuración, las máquinas de la instalación y sus certificados;
**Configuración** en el menú de aplicaciones. Cada aplicación es un módulo
que lo requiere, Calidad incluida.

## Una instalación, una organización

Una instalación es el conjunto de servidores donde una organización corre
Government Data. Sirve solo a esa organización, y ningún dato sale de ella
salvo lo que la propia organización exporte. Cada aplicación es un
**módulo**: se puede añadir, y quitar sin perder sus datos.

Las instalaciones **traen** sus actualizaciones: el agente de cada
instalación busca versiones firmadas, verifica la firma, respalda y las
aplica. Nada entra a una instalación desde fuera.

## Qué requiere cada módulo

Cada módulo declara en su manifiesto lo que necesita: el núcleo (todos, en
la versión 1.4.0 o posterior) y las **capacidades** que dan otros módulos,
como correr SQL o guardar el lago. El agente los instala en ese orden, se
niega a agregar un módulo cuyos requisitos no están (`qd module add`) y a
quitar uno que otro necesita (`qd module remove`); ver [El agente
(qd)](../stack/agent/#módulos).

| Módulo | Requiere | Da |
| ------ | -------- | -- |
| `core` | — | Inicio de sesión, permisos, auditoría, configuración, máquinas; todos los módulos lo requieren |
| `lake-rustfs` | núcleo | `lake`: el lago de datos (almacenamiento S3 y tablas Iceberg) |
| `orchestrator` | núcleo | `orchestration`: programa y corre los trabajos; los eventos de cada ejecución |
| `engine-trino` | núcleo, `lake`, `orchestration` | `sql-query`: Trino, el motor SQL; `trino-cluster`, para sus workers |
| `query-trino` | núcleo, `trino-cluster` | Más workers de Trino, en máquinas propias |
| `bi-superset` | núcleo, `sql-query`, `quality-results` | Análisis: los tableros |
| `observability` | núcleo, `lake` (sus almacenes de logs y métricas) | `metrics`: Grafana, logs y métricas |
| `quality` | núcleo, `sql-query`, `orchestration` | `quality-results`: Calidad, sus resultados en el lago y sus acciones; lee los eventos del orquestador y del núcleo |
| `docs` | núcleo | Esta guía |

Así, Calidad necesita, además del núcleo, el orquestador y Trino, y
Trino necesita el lago: una instalación con Calidad tiene también
`lake-rustfs`, `orchestrator` y `engine-trino`. Las máquinas que necesita
cada módulo, el orden para agregarlos y los comandos: [Módulos](../modules/).

## Cómo encaja todo

Las personas entran a cada aplicación por una sola puerta e inician sesión
una vez, en el núcleo. El orquestador programa los trabajos; Trino, el
único motor SQL, lee las bases de datos de la organización y escribe el
lago; los dashboards leen los resultados del lago a través de Trino. El
[figura de arquitectura](../stack/overview/#arquitectura) lo dibuja en
sus máquinas, la [simulación](../stack/simulation/) lo recorre una
tecnología a la vez, y cada parte tiene su propia página en el [Stack
tecnológico](../stack/overview/).

## A dónde ir después

- **Para usar Calidad:** empieza por la [Introducción a
  Calidad](../overview/) y sus [Conceptos](../concepts/).
- **Para operar una instalación:** [Instalar Government Data](../install/),
  [Primeros pasos: administrador](../start-admin/), y luego [Correo, inicio de sesión y
  actualizaciones](../administer-the-installation/).
- **Para revisar la arquitectura:** el [Stack
  tecnológico](../stack/overview/), una página por tecnología.
- **En papel:** [Descargar PDF](../../print/) reúne toda la guía en una
  sola página.
