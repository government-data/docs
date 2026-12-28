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

## Notifications

The bell at the top right, beside the profile menu, is on every page of
the platform, inside the applications too. Its number is how many
notifications you have not read. Open it to see the panel:

- **In progress**: operations under way, as a platform update, with their
  stage and, when they say it, **Step N of M** and a bar. One that has said
  nothing for 24 hours shows **No news since …** instead of looking alive.
- **Events**: what ended or happened: **Done**, **Failed** or a
  **Notice** (a version offered, a load out of its range).

Click a notification to open it in place, one at a time: the whole detail,
its progress, when it started and last changed, who sent it (the platform
or an application) and its facts (as the versions of an update, or a
cut's dataset and rows). Opening it marks it read. **View**, when the
notification leads to a page, takes you there and closes the panel;
nothing else leaves the page you are on. Each one can be marked read or
**Dismissed** (×), and **Mark all as read** clears the number. A dismissed
notification comes back if its state changes (an update that was running
and ends). Read and dismissed are yours alone, the same in every tab.

The panel updates by itself as things happen, with no reload. Finished
notifications are kept 3 days after their last change; one in progress is
kept until it ends.

**Who sees what** depends on your permissions, checked each time the
panel lists or receives one: losing a permission hides its notifications.
Today:

| Notification | Who sees it |
| ------------ | ----------- |
| A platform update under way, its outcome, and a new version offered (it leads to **Settings**, **Updates**) | Whoever manages updates (`admin:ManageUpdates`): the administrators |
| A Grafana alert firing: **Failed** for a critical one, **Notice** for a warning, with the alert's summary and its facts (machine, container, dataset, cut, measured value, active since). It stays while the alert fires, however long; once it clears it becomes **Done**, titled **Resolved: …**, and goes 3 days later. **View** opens the alert's rule in Grafana | The administrators |
| A source's load out of its expected range (it leads to the source's [Load monitoring](../load-monitoring/)) | Whoever may view that source (`quality:ViewSources`) |
| A cut, from the moment it is opened or its schedule fires: **In progress** with its step (prepare, convert for files, extract, derive, evaluate; **Step N of M**) or what it waits for (today's cut of a dataset its rules read, a new file); then **Done** with its records, rules with findings and findings, or **Failed** with the step, the reason and what the engine said. **View** opens the dataset's runs | Whoever may view that dataset's runs (`quality:ViewPipelines` on it) |
| The newest listing of a files source failed (gone once a listing works) | Whoever may view that source (`quality:ViewSources`) |
| A files set has files whose structure changed, waiting for someone to accept or discard them (gone once decided). **View** opens the source's **Sets** | Whoever manages that source (`quality:ManageSources`) |
| A source being deleted (its lake files being removed), then done, or failed after 3 tries (it keeps trying) | Whoever manages that source (`quality:ManageSources`) |
| A dataset being deleted, until its results are gone | Whoever manages that dataset (`quality:ManageDatasets`) |
| A configuration release waiting for approval, with its conflicts counted (gone once approved or discarded). **View** opens the rules | Whoever approves rules (`quality:ApproveRules`) |
| A campaign's e-mails being sent, then how many were sent, failed or not notified. **View** opens the campaigns | Whoever edits the campaign's rules (`quality:EditRules`) |

Alerts are also mailed to the alert mailboxes (Settings → Mail), so an
administrator may see a failed cut twice: once as Quality's cut, once as
the `cut_failed` alert.

![A Quality cut's notification opened in place: done, with its records, rules with findings and findings, the rows read and loaded, its facts (table, cut, source, source table), sent by quality, and View to open the dataset's runs](../../../assets/guide/platform/notifications-cut-en.webp)

![A Grafana alert's notification opened in place, resolved: the clock of lake-1 was 5 s off the master's; machine, service, measured value, firing since and resolved at, sent by core, and View to open the alert's rule](../../../assets/guide/platform/notifications-alert-en.webp)

![The notifications panel with test notifications: under In progress, a cut being extracted, step 2 of 4 with its bar; under Events, a notice, a failed cut and a finished cut opened in place, with its facts, who sent it and View](../../../assets/guide/platform/notifications-en.webp)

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
