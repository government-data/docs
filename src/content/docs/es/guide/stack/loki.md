---
title: Loki
description: El almacén de los logs técnicos de cada servicio y máquina de la instalación, guardados en el lago 90 días y leídos en Grafana.
sidebar:
  label: Loki
---

**Módulo:** `observability`.

## Qué hace

Grafana Loki es un almacén de logs de código abierto. En Government Data
guarda los **logs técnicos** de cada contenedor en cada máquina de la
instalación, y de los servicios del host (el agente,
`government-data-agent`, y `qd-node` en cada máquina unida), que recoge
[Alloy](../alloy/) y muestra [Grafana](../grafana/). También guarda el
historial de los estados de las alertas, que lee **Alertas** en Grafana.

Los logs técnicos dicen qué pasó dentro de un proceso, para quien opera la
instalación. Cada línea lleva etiquetas (la máquina `vm`, el módulo
`compose_project`, el `container`, el `service` y el `level`), y los
servicios escriben líneas JSON que nombran el trabajo del que hablan:
`run`, `job`, `chain`, `dataset`, `cut`, `campaign`, `request_id`. Así una
sola búsqueda muestra cada línea de una ejecución, o de una petición, en
todas las máquinas. Las etiquetas, los campos y las búsquedas que conviene
usar están en [Logs y alertas](../../logs-and-alerts/).

**Qué llevan los logs.** Ni contraseñas ni tokens. La línea de una
ejecución fallida lleva el mensaje del motor (`cause`), que puede citar un
valor de los datos, como cuando un valor no se puede convertir: da los
logs de Grafana a personas que puedan ver los datos. Quién vio qué datos
personales no es un log técnico: es el log de auditoría, en
[PostgreSQL](../postgresql/).

## Cómo se comunica con el resto

| Con         | Cómo                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------- |
| Alloy       | El Alloy de cada máquina le envía sus logs, presentando el certificado de la máquina (ver [TLS mutuo](../mtls/)) |
| Grafana     | Grafana consulta a Loki, dentro del módulo de observabilidad, para Explorar, los tableros y las alertas de logs |
| El lago     | Loki guarda sus datos en un bucket propio, por S3                                         |

## Dónde quedan sus datos

En el lago ([RustFS](../rustfs/)), en un bucket propio, durante **90
días**; el compactador de Loki borra lo más antiguo. Cuando el lago tiene una
réplica sobre DRBD, esta guarda una copia, como de todo lo del lago
([Buckets y stores](../../lake/buckets-and-stores/)). En su propio volumen Loki guarda solo su log
de escritura anticipada y archivos de trabajo. Cada máquina guarda solo un
búfer hasta que Loki tiene las líneas: el driver `local` de Docker, a lo
sumo 2 archivos de 10 MB por contenedor, y el diario del sistema, a lo
sumo 200 MB.
