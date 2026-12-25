---
title: Grafana
description: The monitoring application of the platform, with the technical logs and the metrics of every machine, its dashboards and the alerts, mailed to the installation's alert mailboxes.
sidebar:
  label: Grafana
---

**Module:** `observability`, with [Loki](../loki/), [Mimir](../mimir/) and
[Alloy](../alloy/). It needs the capability "lake".

## What it does

Grafana is an open-source application for dashboards and alerts. In
Government Data it is for **operations**, not for the quality indicators,
which [Superset](../superset/) draws:

- **technical logs** of every service and of the host services (the agent,
  `qd-node`) on every machine, read from Loki;
- **metrics** of every machine and service, read from Mimir;
- **alerts** when a machine, the job runners, a cut or the mail needs
  attention.

Grafana **does not read the platform's databases**: it never sees the
rules, the results or the audit log. The quality charts are Superset's.

How to search the logs, follow a failed cut or a request, and what to do
about each alert is in [Logs and alerts](../../logs-and-alerts/). This page
says what the module is.

## Dashboards

They come with the installation, in the folder **Government Data ·
Monitorización**, and are updated with it; they cannot be changed in
Grafana. They are in Spanish only.

![Grafana's dashboards: the folders Government Data · Monitorización and Government Data · Máquinas](../../../../assets/guide/monitoring/g-dashboards-en.webp)

![The Infraestructura dashboard (Spanish only) for machine lake-2: CPU, memory, network, disks, clock offset and the resources table](../../../../assets/guide/monitoring/g-infra.webp)

| Dashboard              | What it shows                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Infraestructura**    | One machine at a time: CPU, memory, network, each disk, the clock's offset, its resources in a table and its active alerts      |
| **Orquestador**        | The queue of runs, runs by result and their duration, lost runs, the live job runners and their resources, the schedules' lag, missed fires and holds |
| **Operación**          | Jobs in the queue by kind and state, runs finished in the last hour, the last maintenance done or failed, the machines' certificates |
| **Trino**              | The SQL engine's cluster (queries, failures, memory per resource group) and a row per node (heap, query memory, CPU, garbage collection, tasks) |
| **Cargas**             | The loads of the sources' tables and files sets: active `load_anomaly` alerts, the log of loads out of range and, per table, its rows against the expected band, out of range, rows read and rejected, and the load's duration ([Load monitoring](../../load-monitoring/)) |
| **Logs por ejecución** | One run of a cut: why it failed, its lines in order across services, its Trino queries; also every line of one request ([how to use it](../../logs-and-alerts/#the-logs-por-ejecución-dashboard)) |

Whoever may explore (see below) can also search any log or metric in
**Explore**.

## Alerts

Grafana checks its rules every minute. They are in the folder
**Government Data · Máquinas · Machines**, in these groups (and `heartbeat`, which only tells the core alerting is alive):

- **machines**: disk, the lake's pool, memory, network errors, the clock
  (each machine's own time service, and its clock against the master's),
  the certificates, a machine that sends no metrics;
- **orchestrator**: no live runner for queued runs, a stuck queue, a
  paused runner, missed scheduled fires;
- **logs**: errors logged by a container, a failed cut (with the engine's
  cause), a file whose structure changed, a load out of its expected range,
  e-mails that were not sent;
- **trino**: a Trino node short of heap or busy collecting garbage.

![Grafana's alert rules: the groups heartbeat, logs, machines, orchestrator and trino in the folder Government Data · Máquinas](../../../../assets/guide/monitoring/g-alerts-en.webp)

Each alert, when it fires and when it is resolved, is **mailed** to the
**Alert mailboxes** set in the platform's **Settings**, **Outgoing mail**,
and **sent to the core**, which keeps the alerts firing per machine.
Grafana mails them itself with the same SMTP server, so they arrive even
when the platform is down; with Microsoft 365 (Graph) or no mailboxes,
alerts are not mailed and show only in Grafana, **Alerting**. The agent
copies the mail settings to Grafana within minutes of a change. Every rule,
what it means and what to do first:
[Alerts](../../logs-and-alerts/#alerts).

## Time zone

Every time Grafana shows, in dashboards, Explore and the alert e-mails, is
in the platform's time zone (**Settings**, **Platform**). The agent applies
a change within minutes; until a zone is set, Grafana uses the browser's.

![Settings, Platform: the time zone (UTC) and how long sessions last (8 h idle, 12 h at most)](../../../../assets/guide/platform/platform-settings-en.webp)

## Who gets in

Grafana is a client of the core's sign-in: people open it from the apps
menu, as **Monitoring**, inside the platform's frame, and enter with their
own account; it follows the person's theme and language. What they may do
comes from their permissions:

| Permission                 | In Grafana                                                                        | Ready-made policy                                                                 |
| -------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `observability:View`       | Sign in (the menu entry), see the dashboards, the alert rules and where they go    | `observability:Viewers`, `observability:Editors`, `observability:Administrators` |
| `observability:Edit`       | Also **Explore** (own searches of logs and metrics) and silences                   | `observability:Editors`, `observability:Administrators`                           |
| `observability:Administer` | Administer Grafana                                                                 | `observability:Administrators`                                                    |

Anyone without one of them is refused. Grafana's session ends with the
core's 15-minute token and is renewed through the core without a new
sign-in; a person whose core session ended, or who lost every Grafana
permission, is out within those 15 minutes. See
[Permissions](../../permissions/#the-applications-and-the-apps-menu).

## How it talks to the rest

| With                       | How                                                                     |
| -------------------------- | ----------------------------------------------------------------------- |
| People                     | Its screens at `/grafana/` through [Traefik](../traefik/); sign-in at the core over OpenID Connect |
| Loki, Mimir                | Their query APIs, inside the observability module                       |
| The core                   | Each alert's state, to the core's API; the mail settings and the time zone, read by the agent from the core |
| Mail                       | The SMTP server of the platform's **Outgoing mail**, for alerts         |

## Where its data lives

Grafana keeps its preferences, silences, annotations and alert state in a
database on a volume of its own, backed up before every update. Its
dashboards and alert rules come from the module's files; its users come
back at sign-in. The history of the alerts' states is kept in Loki. The
logs and metrics it shows are Loki's and Mimir's, in the lake.

## Install this module

A new installation has it already. To add it again:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add observability
$ sudo systemctl start government-data-agent
```

- **Requires:** the core and `lake`, with two stores of its own (logs and
  metrics): `lake-rustfs` and an **approved lake machine**. Without one,
  the `add` waits up to 10 minutes for it, then stops; run it again once
  the machine is approved.
- **Runs on:** the master (Grafana, Loki, Mimir and their gate) and, with
  [Alloy](../alloy/) and its gate, on **every** machine of the
  installation: a machine joined later starts them by itself once
  approved, with no command.
- **Takes from the core:** the mail of **Settings**, **Mail** (and its
  alert mailboxes) and the platform's time zone, kept in step by the agent.
- **Required by:** no module.

Order, refusals and removal: [Modules](../../modules/).
