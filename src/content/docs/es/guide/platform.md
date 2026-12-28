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

## Notificaciones

La campana arriba a la derecha, junto al menú del perfil, está en cada
página de la plataforma, también dentro de las aplicaciones. Su número es
cuántas notificaciones no se han leído. Abrirla para ver el panel:

- **En curso**: operaciones en marcha, como una actualización de la
  plataforma, con su etapa y, cuando lo dicen, **Paso N de M** y una barra.
  Una que no dice nada hace 24 horas muestra **Sin noticias desde …** en
  vez de parecer viva.
- **Eventos**: lo que terminó o pasó: **Terminó**, **Falló** o un
  **Aviso** (una versión ofrecida, una carga fuera de su rango).

Hacer clic en una notificación para abrirla ahí mismo, una a la vez: el
detalle completo, su avance, cuándo empezó y su último cambio, quién la
envió (la plataforma o una aplicación) y sus datos (como las versiones de
una actualización, o el dataset y las filas de un corte). Abrirla la marca
como leída. **Ver**, cuando la notificación lleva a una página, lleva
allí y cierra el panel; nada más saca de la página abierta.
Cada una se puede marcar como leída o **Descartar** (×), y **Marcar todo
como leído** borra el número. Una notificación descartada vuelve si cambia
de estado (una actualización que estaba en curso y termina). Leída y
descartada son solo de quien las marca, iguales en cada pestaña.

El panel se actualiza solo a medida que pasan las cosas, sin recargar. Las
notificaciones terminadas se guardan 3 días desde su último cambio; una en
curso se guarda hasta que termina.

**Quién ve qué** depende de las permisos, revisados cada vez que el panel
lista o recibe una: al perder un permiso se ocultan sus notificaciones.
Hoy:

| Notificación | Quién la ve |
| ------------ | ----------- |
| Una actualización de la plataforma en curso, su resultado y una versión nueva ofrecida (lleva a **Configuración**, **Actualizaciones**) | Quien administra las actualizaciones (`admin:ManageUpdates`): los administradores |
| Una alerta de Grafana activa: **Falló** si es crítica, **Aviso** si es una advertencia, con el resumen de la alerta y sus datos (máquina, contenedor, dataset, corte, valor medido, activa desde). Se queda mientras la alerta siga activa, por largo que sea; cuando se despeja pasa a **Terminó**, con el título **Resuelta: …**, y se va 3 días después. **Ver** abre la regla de la alerta en Grafana | Los administradores |
| Una carga de una fuente fuera de su rango esperado (lleva al [Seguimiento de cargas](../load-monitoring/) de la fuente) | Quien puede ver esa fuente (`quality:ViewSources`) |
| Un corte, desde que se abre o se dispara su programación: **En curso** con su paso (preparar, convertir en archivos, extraer, derivar, evaluar; **Paso N de M**) o lo que espera (el corte de hoy de un dataset que leen sus reglas, un archivo nuevo); luego **Terminó** con sus registros, reglas con hallazgos y hallazgos, o **Falló** con el paso, el motivo y lo que dijo el motor. **Ver** abre las ejecuciones del dataset | Quien puede ver las ejecuciones de ese dataset (`quality:ViewPipelines` sobre él) |
| Falló el último listado de una fuente de archivos (se va cuando un listado funciona) | Quien puede ver esa fuente (`quality:ViewSources`) |
| Un conjunto de archivos tiene archivos cuya estructura cambió, esperando que alguien los acepte o descarte (se va al decidir). **Ver** abre los **Conjuntos** de la fuente | Quien administra esa fuente (`quality:ManageSources`) |
| Una fuente que se elimina (se borran sus archivos del lago), luego terminada, o fallida tras 3 intentos (sigue intentando) | Quien administra esa fuente (`quality:ManageSources`) |
| Un dataset que se elimina, hasta que sus resultados ya no están | Quien administra ese dataset (`quality:ManageDatasets`) |
| Una versión de configuración que espera aprobación, con sus conflictos contados (se va al aprobarla o descartarla). **Ver** abre las reglas | Quien aprueba reglas (`quality:ApproveRules`) |
| El envío de los correos de una campaña, luego cuántos se enviaron, fallaron o no se notificaron. **Ver** abre las campañas | Quien edita las reglas de la campaña (`quality:EditRules`) |

Las alertas también llegan por correo a los buzones de alertas
(Configuración → Correo), así que un administrador puede ver un corte
fallido dos veces: como el corte de Calidad y como la alerta `cut_failed`.

![La notificación de un corte de Calidad abierta ahí mismo: terminó, con sus registros, reglas con hallazgos y hallazgos, las filas leídas y cargadas, sus datos (tabla, corte, fuente, tabla de la fuente), enviada por quality, y Ver para abrir las ejecuciones del dataset](../../../../assets/guide/platform/notifications-cut-es.webp)

![La notificación de una alerta de Grafana abierta ahí mismo, resuelta: el reloj de lake-1 difería 5 s del del maestro; máquina, servicio, valor medido, activa desde y resuelta, enviada por core, y Ver para abrir la regla de la alerta](../../../../assets/guide/platform/notifications-alert-es.webp)

![El panel de notificaciones con notificaciones de prueba: en En curso, un corte que se extrae abierto ahí mismo, con su barra en el paso 2 de 4, sus datos, quién la envió y Ver; en Eventos, un aviso y un corte que falló](../../../../assets/guide/platform/notifications-es.webp)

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

- **Para usar Calidad:** empezar por la [Introducción a
  Calidad](../overview/) y sus [Conceptos](../concepts/).
- **Para operar una instalación:** [Instalar Government Data](../install/),
  [Primeros pasos: administrador](../start-admin/), y luego [Correo, inicio de sesión y
  actualizaciones](../administer-the-installation/).
- **Para revisar la arquitectura:** el [Stack
  tecnológico](../stack/overview/), una página por tecnología.
- **En papel:** [Descargar PDF](../../print/) reúne toda la guía en una
  sola página.
