---
title: Government Data
description: The Government Data platform, its applications and modules, how an installation is built and kept up to date, and where each reader goes next.
sidebar:
  label: Government Data
---

**Government Data is a platform for an organisation's data**, installed on
servers the organisation controls. It brings together the applications
that measure, process and show that data, on one sign-in, one set of
permissions, one audit trail and one data lake. This guide covers the
platform and each of its applications.

## Its applications and modules

| Application or module | What it is for                                                                                          | In the apps menu | Guide                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------- | ---------------- | --------------------------------------------- |
| **Quality**           | Data quality: rules written by whoever knows the data, cuts that measure it, indicators and remediation queues | **Quality**      | [Introduction to Quality](../overview/)  |
| **Orchestrator**      | Schedules and tracks the platform's jobs; its job runners send them to Trino. Its own web shows the flows and the runs with their logs | **Orchestrator** | [Orchestrator and job runners](../stack/orchestrator/) |
| **Analytics**         | Dashboards of the indicators, with Apache Superset                                                      | **Analytics**    | [Apache Superset](../stack/superset/)         |
| **Lake**              | Where the platform keeps its copies of the data and its results, as open tables; its console shows the storage | **Lake**         | [RustFS](../stack/rustfs/), [Apache Iceberg](../stack/iceberg/) |
| **Monitoring**        | Logs and metrics of every machine, dashboards and alerts, with Grafana                                  | **Monitoring**   | [Grafana](../stack/grafana/), [Logs and alerts](../logs-and-alerts/) |
| **The user guide**    | These pages, served inside every installation and also published openly                                | **User guide**   | This guide                                    |

![The profile menu open: My account, Settings and, under Applications, Analytics, User guide, Lake console, Monitoring, Orchestrator and Quality](../../../assets/guide/platform/menu-en.webp)

The apps menu, at the top right under **Applications**, shows each person
only the applications their permissions open; which permission opens each
is in [Permissions](../permissions/#the-applications-and-the-apps-menu).
Every application signs people in through the core, with the same account.

Underneath them is the platform's **core**: sign-in for every application,
permissions, the audit trail, settings, the installation's machines and
certificates; **Settings** in the apps menu. Every application is a module
that requires it, Quality included.

## One installation, one organisation

An installation is the set of servers where one organisation runs
Government Data. It serves that organisation alone, and no data leaves it
except what the organisation itself exports. Each application is a
**module**: it can be added, and removed without losing its data.

Installations **pull** their updates: each installation's agent fetches
signed versions, checks the signature, backs up, and applies them. Nothing
reaches into an installation from outside.

## What each module requires

Each module declares in its manifest what it needs: the core (every
module, at version 1.4.0 or later) and the **capabilities** other modules
provide, such as running SQL or keeping the lake. The agent installs them
in that order, refuses to add a module whose requirements are not there
(`qd module add`), and refuses to remove one that another needs
(`qd module remove`); see [The agent (qd)](../stack/agent/#modules).

| Module | Requires | Provides |
| ------ | -------- | -------- |
| `core` | — | Sign-in, permissions, audit, settings, machines; every module requires it |
| `lake-rustfs` | core | `lake`: the data lake (S3 storage and Iceberg tables) |
| `orchestrator` | core | `orchestration`: schedules and runs the jobs; the events of each run |
| `engine-trino` | core, `lake`, `orchestration` | `sql-query`: Trino, the SQL engine; `trino-cluster`, for its workers |
| `query-trino` | core, `trino-cluster` | More Trino workers, on machines of their own |
| `bi-superset` | core, `sql-query`, `quality-results` | Analytics: the dashboards |
| `observability` | core, `lake` (its stores for logs and metrics) | `metrics`: Grafana, logs and metrics |
| `quality` | core, `sql-query`, `orchestration` | `quality-results`: Quality, its results in the lake and its actions; reads the orchestrator's and the core's events |
| `docs` | core | This guide |

So Quality needs, besides the core, the orchestrator and Trino, and
Trino needs the lake: an installation with Quality has
`lake-rustfs`, `orchestrator` and `engine-trino` too. The machines each
module needs, the order to add them and the commands: [Modules](../modules/).

## How it fits together

People enter every application through one door and sign in once, at the
core. The orchestrator schedules the jobs; Trino, the one SQL engine, reads
the organisation's databases and writes the lake; the dashboards read the
lake's results through Trino. The
[architecture figure](../stack/overview/#architecture) draws it on its
machines, the [simulation](../stack/simulation/) tours it one technology at
a time, and each part has a page of its own in the [Technology stack](../stack/overview/).

## Where to go next

- **Using Quality:** start with the [Introduction to
  Quality](../overview/) and its [Concepts](../concepts/).
- **Running an installation:** [Install Government Data](../install/),
  [Getting started: administrator](../start-admin/), then [Mail, sign-in and
  updates](../administer-the-installation/).
- **Reviewing the architecture:** the [Technology stack](../stack/overview/),
  one page per technology.
- **On paper:** [Download PDF](../../print/) gathers the whole guide on one
  page.
