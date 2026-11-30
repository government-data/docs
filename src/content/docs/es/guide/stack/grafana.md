---
title: Grafana
description: La aplicación de monitorización de la plataforma, en construcción, con los logs técnicos, las métricas de cada máquina y alertas.
sidebar:
  label: Grafana
---

**Módulo:** `observability`, con [Loki](../loki/), [Mimir](../mimir/) y
[Alloy](../alloy/). Necesita la capacidad "lago".

## Qué hace

**En construcción:** el módulo de observabilidad todavía no está en una
instalación. Esta página lo describe tal como está diseñado.

Grafana es una aplicación de código abierto para dashboards y alertas. En
Government Data es para la **operación**, no para los indicadores de
calidad, que dibuja [Superset](../superset/):

- los **logs técnicos** de cada servicio, leídos de Loki, incluida cada
  línea de una ejecución en todos los servidores;
- las **métricas** de cada servidor y servicio, leídas de Mimir: CPU,
  memoria, discos, red, el reloj, la cola y los ejecutores de jobs;
- **alertas** cuando un servidor o un servicio necesita atención, enviadas
  por correo.

Grafana **no lee la base de datos del núcleo**: nunca ve las reglas, los
resultados ni el log de auditoría. Las gráficas de calidad son de
Superset.

Los dashboards vienen con la instalación y se actualizan con ella.

## Quién entra

Grafana es cliente del inicio de sesión del núcleo: las personas lo abren
desde el menú de aplicaciones, como **Monitorización**, y entran con su
propia cuenta. La entrada se muestra a quien tiene `observability:View`
(ver [Permisos](../../permissions/#las-aplicaciones-y-el-menú-de-aplicaciones)).
A nadie más se le deja entrar.

## Cómo se comunica con el resto

| Con                          | Cómo                                                                    |
| ---------------------------- | ----------------------------------------------------------------------- |
| Las personas                 | Sus pantallas a través de [Traefik](../traefik/); inicio de sesión en el núcleo por OpenID Connect |
| Loki, Mimir                  | Sus API de consulta, dentro del módulo de observabilidad                |
| El correo                    | El servidor de correo de la organización, para las alertas              |

## Dónde quedan sus datos

Grafana guarda su propia configuración, usuarios y estado de alertas. Los
logs y las métricas que muestra son los de Loki y Mimir, en el lago.
