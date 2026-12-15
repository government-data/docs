---
title: Quality
description: The data quality module, written in Rust with a SolidJS web app, that owns the quality objects, compiles every quality job and keeps the rules catalog.
sidebar:
  label: Quality
---

**Module:** `quality`. It requires the [core](../core/), a SQL query
engine ([Trino](../trino/)) and the [orchestrator](../orchestrator/).

## What it does

Quality owns the business objects of data quality: sources, datasets
and their mappings, the rules and their history, schedules, cuts, the
remediation queues and the advisors' campaigns. It shows in the apps menu
to whoever may view its rules, at `/quality/`.

![The Campaigns dialog: the campaign «Campaña inicial» as a draft, its dates and its goal](../../../../assets/guide/quality/q-campaigns-en.webp)

![The Campaigns dialog, Advisors tab: people and their advisor code, with Link, and the delegations form (code, delegate, until, reason)](../../../../assets/guide/quality/q-advisors-en.webp)

It **writes every SQL statement** a quality job runs. When a cut is due,
it compiles the rules on the catalog's main line into statements for
Trino, signs the bundle with a key of its own and records it. It never runs
a job itself: the orchestrator schedules jobs, and its job runners check
the signature and send the statements to Trino.

## How it is built

- The **server** is written in Rust, with the module's web, a SolidJS
  single-page application, in the same image.
- People reach it through the core's sign-in: Traefik asks the core whether
  the session is valid and passes who it is; the module asks the core what
  that person holds, and records what they do in the core's audit trail.
- Its own permissions and ready-made policies (`quality:Steward`,
  `quality:Analyst`, …) are in its manifest; see
  [Permissions](../../permissions/).

## How it talks to the rest

| With                    | How                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------- |
| People                  | HTTPS through [Traefik](../traefik/), after the core's sign-in                          |
| The core                | Its internal API, with the module's machine client and the machine's certificate        |
| The orchestrator        | Its internal API: the module's flow, and each job's chain of steps                     |
| [PostgreSQL](../postgresql/) | SQL over TLS, in a database of its own                                             |
| [Dolt](../dolt/)        | Dolt's MySQL-compatible protocol over TLS, with a client certificate                    |

## Where its data lives

- **PostgreSQL**: every business object but the rules, and the job index.
- **Dolt**: the rules and the mappings, with their history.
- **Its secrets**: the key that seals the sources' credentials, the key
  that signs the bundles, and Dolt's passwords, as files beside the module.

All three are backed up, and the backup checked, before every update.

## Install this module

A new installation has it already. To add it again:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add quality
$ sudo systemctl start government-data-agent
```

- **Requires:** the core, `sql-query` (from `engine-trino`, Trino) and
  `orchestration` (from `orchestrator`); through `engine-trino`, the lake
  and an approved lake machine. Campaigns also need mail set in
  **Settings**, **Mail** (Quality sends through the core: no manifest
  setting, no SMTP secret of its own).
- **Runs on:** the master only (its server and Dolt).
- **Provides:** `quality-results`: the tables it writes to the lake and
  its actions (`quality:ViewResults` and the advisors' ones).
- **Required by:** Analytics (`bi-superset`), through `quality-results`:
  it is installed after Quality, `qd module add bi-superset` is refused
  without it, and Quality cannot be removed while Analytics is installed.

Order, refusals and removal: [Modules](../../modules/).
