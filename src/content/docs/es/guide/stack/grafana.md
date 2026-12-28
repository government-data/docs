---
title: Grafana
description: La aplicación de monitorización de la plataforma, con los logs técnicos y las métricas de cada máquina, sus tableros y las alertas, enviadas a los buzones de alertas de la instalación.
sidebar:
  label: Grafana
---

**Módulo:** `observability`, con [Loki](../loki/), [Mimir](../mimir/) y
[Alloy](../alloy/). Necesita la capacidad "lago".

## Qué hace

Grafana es una aplicación de código abierto para dashboards y alertas. En
Government Data es para la **operación**, no para los indicadores de
calidad, que dibuja [Superset](../superset/):

- los **logs técnicos** de cada servicio y de los servicios del host (el
  agente, `qd-node`) en cada máquina, leídos de Loki;
- las **métricas** de cada máquina y servicio, leídas de Mimir;
- **alertas** cuando una máquina, los ejecutores de jobs, un corte o el
  correo necesitan atención.

Grafana **no lee las bases de datos de la plataforma**: nunca ve las
reglas, los resultados ni el log de auditoría. Las gráficas de calidad son
de Superset.

Cómo buscar en los logs, seguir un corte fallido o una petición, y qué
hacer con cada alerta está en [Logs y alertas](../../logs-and-alerts/).
Esta página dice qué es el módulo.

## Tableros

Vienen con la instalación, en la carpeta **Government Data ·
Monitorización**, y se actualizan con ella; no se pueden cambiar en
Grafana. Están solo en español.

![Los paneles de control de Grafana: las carpetas Government Data · Monitorización y Government Data · Máquinas](../../../../../assets/guide/monitoring/g-dashboards-es.webp)

![El tablero Infraestructura de la máquina lake-2: CPU, memoria, red, discos, desfase del reloj y la tabla de recursos](../../../../../assets/guide/monitoring/g-infra.webp)

| Tablero                | Qué muestra                                                                                                                      |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Infraestructura**    | Una máquina a la vez: CPU, memoria, red, cada disco, el desfase del reloj, sus recursos en una tabla y sus alertas activas          |
| **Orquestador**        | La cola de ejecuciones, las ejecuciones por resultado y su duración, las perdidas, los ejecutores de jobs vivos y sus recursos, el retraso de las programaciones, los disparos perdidos y las retenciones |
| **Operación**          | Los trabajos en la cola por tipo y estado, las ejecuciones terminadas en la última hora, el último mantenimiento hecho o fallido, los certificados de las máquinas |
| **Trino**              | El clúster del motor SQL (consultas, fallos, memoria por grupo de recursos) y una fila por nodo (heap, memoria de consultas, CPU, recolección de basura, tareas) |
| **Cargas**             | Las cargas de las tablas y conjuntos de archivos de las fuentes: alertas `load_anomaly` activas, el registro de cargas fuera de rango y, por tabla, sus filas contra la banda esperada, fuera de rango, filas leídas y rechazadas y la duración de la carga ([Seguimiento de cargas](../../load-monitoring/)) |
| **Logs por ejecución** | Una ejecución de un corte: por qué falló, sus líneas en orden en todos los servicios, sus consultas de Trino; también cada línea de una petición ([cómo usarlo](../../logs-and-alerts/#el-tablero-logs-por-ejecución)) |

Quien puede explorar (ver abajo) también busca cualquier log o métrica en
**Explorar**.

## Alertas

Grafana revisa sus reglas cada minuto. Están en la carpeta **Government
Data · Máquinas · Machines**, en estos grupos (y `heartbeat`, que solo le dice al núcleo que las alertas están vivas):

- **machines**: el disco, el pool del lago, la memoria, los errores de
  red, el reloj (el servicio de hora de cada máquina, y su reloj contra el
  del maestro), los certificados, una máquina que no envía métricas;
- **orchestrator**: ningún ejecutor vivo para ejecuciones en cola, una
  cola atascada, un ejecutor en pausa, disparos programados perdidos;
- **logs**: errores registrados por un contenedor, un corte fallido (con
  la causa del motor), un archivo que cambió de estructura, una carga fuera
  de su rango esperado, correos que no se enviaron;
- **trino**: un nodo de Trino corto de heap u ocupado recolectando basura.

![Las reglas de alerta de Grafana: los grupos heartbeat, logs, machines, orchestrator y trino de la carpeta Government Data · Máquinas](../../../../../assets/guide/monitoring/g-alerts-es.webp)

Cada alerta, cuando se dispara y cuando se resuelve, se **envía por
correo** a los **Buzones de las alertas** de **Configuración**, **Correo
saliente**, de la plataforma, y **llega al núcleo**, que guarda las alertas
activas de cada máquina. Grafana las envía él mismo con el mismo servidor
SMTP, así que llegan aunque la plataforma esté caída; con Microsoft 365
(Graph) o sin buzones, las alertas no se envían por correo y solo se ven en
Grafana, **Alertas**. El agente copia la configuración del correo a Grafana
pocos minutos después de un cambio. Cada regla, qué significa y qué hacer
primero: [Alertas](../../logs-and-alerts/#alertas).

## Zona horaria

Cada hora que Grafana muestra, en los tableros, en Explorar y en los
correos de las alertas, está en la zona horaria de la plataforma
(**Configuración**, **Plataforma**). El agente aplica un cambio en pocos
minutos; mientras no haya una zona, Grafana usa la del navegador.

![Configuración, Plataforma: la zona horaria (UTC) y la duración de las sesiones (8 h sin uso, 12 h como máximo)](../../../../../assets/guide/platform/platform-settings-es.webp)

## Quién entra

Grafana es cliente del inicio de sesión del núcleo: las personas lo abren
desde el menú de aplicaciones, como **Monitorización**, dentro del marco de
la plataforma, y entran con su propia cuenta; sigue el tema y el idioma de
cada persona. Lo que pueden hacer sale de sus permisos:

| Permiso                    | En Grafana                                                                                 | Política lista                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `observability:View`       | Entrar (la entrada del menú), ver los tableros, las reglas de alerta y a dónde llegan       | `observability:Viewers`, `observability:Editors`, `observability:Administrators` |
| `observability:Edit`       | Además **Explorar** (búsquedas propias en logs y métricas) y los silencios                  | `observability:Editors`, `observability:Administrators`                           |
| `observability:Administer` | Administrar Grafana                                                                         | `observability:Administrators`                                                    |

A quien no tiene ninguno no se le deja entrar. La sesión de Grafana
termina con el token de 15 minutos del núcleo y se renueva a través del
núcleo sin volver a iniciar sesión; quien cerró su sesión en el núcleo, o
perdió todos los permisos de Grafana, queda fuera en esos 15 minutos. Ver
[Permisos](../../permissions/#las-aplicaciones-y-el-menú-de-aplicaciones).

## Cómo se comunica con el resto

| Con                          | Cómo                                                                    |
| ---------------------------- | ----------------------------------------------------------------------- |
| Las personas                 | Sus pantallas en `/grafana/` a través de [Traefik](../traefik/); inicio de sesión en el núcleo por OpenID Connect |
| Loki, Mimir                  | Sus API de consulta, dentro del módulo de observabilidad                |
| El núcleo                    | El estado de cada alerta, a la API del núcleo; la configuración del correo y la zona horaria, que el agente lee del núcleo |
| El correo                    | El servidor SMTP del **Correo saliente** de la plataforma, para las alertas |

## Dónde quedan sus datos

Grafana guarda sus preferencias, silencios, anotaciones y el estado de las
alertas en una base de datos en un volumen propio, respaldado antes de cada
actualización. Sus tableros y reglas de alerta vienen de los archivos del
módulo; sus usuarios vuelven al iniciar sesión. El historial de los estados
de las alertas queda en Loki. Los logs y las métricas que muestra son los
de Loki y Mimir, en el lago.

## Instalar este módulo

Una instalación nueva ya lo tiene. Para agregarlo de nuevo:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add observability
$ sudo systemctl start government-data-agent
```

- **Requiere:** el núcleo y `lake`, con dos almacenes propios (logs y
  métricas): `lake-rustfs` y una **máquina del lago aprobada**. Sin ella,
  el `add` la espera hasta 10 minutos y luego se detiene; correrlo otra vez
  cuando la máquina esté aprobada.
- **Corre en:** el master (Grafana, Loki, Mimir y su puerta) y, con
  [Alloy](../alloy/) y su puerta, en **cada** máquina de la instalación:
  una máquina unida después los arranca sola una vez aprobada, sin ningún
  comando.
- **Toma del núcleo:** el correo de **Configuración**, **Correo** (y sus
  buzones de alertas) y la zona horaria de la plataforma, que el agente
  mantiene al día.
- **Lo requiere:** ningún módulo.

Orden, rechazos y cómo quitarlo: [Módulos](../../modules/).
