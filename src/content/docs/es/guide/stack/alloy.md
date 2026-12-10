---
title: Alloy
description: El recolector en cada servidor de la instalación, que envía los logs de los servicios a Loki y las métricas del servidor y de los servicios a Mimir, con el menor acceso que funciona.
sidebar:
  label: Alloy
---

**Módulo:** `observability`. Corre uno en cada servidor de la instalación.

## Qué hace

Grafana Alloy es un recolector de logs y métricas de código abierto. En
Government Data, cada servidor corre su propio Alloy, que:

- lee los logs de cada contenedor de ese servidor, y de los servicios
  del host de la plataforma (el agente, `qd-node`) en el diario del
  sistema, y los envía a [Loki](../loki/), con la máquina, el módulo, el
  contenedor, el servicio y el nivel como etiquetas;
- lee las métricas del propio servidor, CPU, memoria, carga, discos, red,
  reloj y hora de arranque, y las envía a [Mimir](../mimir/);
- recoge las métricas que publican los servicios, como las de Traefik, y
  también las envía a Mimir.

El comando que añade un servidor a la instalación también configura su
Alloy, así que un servidor nuevo aparece en [Grafana](../grafana/) en
cuanto se une.

## El menor acceso que funciona

Alloy corre en un contenedor de solo lectura, con un usuario sin
privilegios y sin más acceso del que necesita: el socket de Docker, en
solo lectura, para hallar los contenedores y leer su salida; el sistema de
archivos del servidor, en solo lectura, para el tamaño y el espacio libre
de cada montaje y para las entradas del diario del sistema de los
servicios de la plataforma; los contadores de red del servidor. Guarda una
lista corta de métricas y descarta las demás, y rechaza una lectura que
traiga demasiadas muestras o etiquetas. Un servicio con la etiqueta
`qd.logs=off` no envía logs.

## Cómo se comunica con el resto

| Con                                    | Cómo                                                                  |
| -------------------------------------- | --------------------------------------------------------------------- |
| Loki, Mimir                            | Les envía por HTTPS con el certificado del servidor (ver [TLS mutuo](../mtls/)) |
| Las métricas de los servicios          | Las lee con el certificado del servidor                               |
| Los contenedores del servidor          | Envían métricas OTLP (las del lago) a una pequeña puerta junto a Alloy, que exige un certificado de la instalación no revocado y se las pasa a Alloy por el loopback del servidor |

El receptor de Alloy, los puertos de métricas de los servicios y la puerta
delante de Loki y Mimir rechazan un certificado que la instalación revocó
(uno reemplazado, o el de un maestro perdido tras una
[restauración](../../backups/)), según la lista que el núcleo entrega a
cada servidor: rechazado antes de dos minutos desde la revocación.

## Dónde quedan sus datos

En ningún lugar propio, salvo un pequeño búfer: lo que recoge va a Loki y
a Mimir, en el lago.
