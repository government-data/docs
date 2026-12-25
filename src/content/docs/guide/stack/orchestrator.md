---
title: The orchestrator and its job runners
description: The operator that fires schedules and tracks every job, and its light job runners, which send the core's signed SQL to Trino and report counts back.
sidebar:
  label: Orchestrator and job runners
---

**Module:** `orchestrator`, which needs only the core and provides the
capability "orchestration". Its job runners are in the module
`engine-trino`, with [Trino](../trino/).

## Who does what

Running a quality cut is split in three roles, each doing one thing:

| Part                       | Does                                                                                     | Never does                                 |
| -------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------ |
| **The core**               | Owns the rules and schedules, compiles and signs every statement, hands out each job's secrets, records the results | Run a job or talk to Trino     |
| **The operator**           | Fires the schedules, keeps each job's state, retries with backoff, makes sure only one job writes a table at a time | Read or change a statement, see a secret |
| **The job runners**        | Take a job, fetch its signed statements, check the signature, send each statement to Trino, report counts | Write SQL, keep state, read values |

The **operator** is the orchestrator's service. The **job runners** are
light processes of the orchestrator, on the main server beside it. They
process no data: they send the signed SQL to Trino and report. Two of them
run jobs in parallel, and since they keep no state, more can be added
without touching the rest.

The orchestrator also runs and manages [Trino](../trino/)'s
**coordinator**, on the main server beside the operator, so it knows when
Trino may restart. Trino's workers, which do the heavy query work, run on
machines of their own.

That is why [Trino](../trino/), the query engine, is administered from the
orchestrator: its module carries the coordinator's configuration (each
query's memory and the resource groups that keep jobs apart from
dashboards) and its web shows the tasks of engine Trino, each run with its
**Log**, which names the query in Trino and, when it failed, what Trino
said.

## Its web

The orchestrator has a web of its own, at `/orchestrator/`, opened from
the apps menu as **Orchestrator** by whoever holds
`orchestrator:ViewFlows`. People sign in through the core, with the same
account, and the web follows the language chosen there. It has three
screens:

- **Flows:** what the orchestrator runs, by folder, with **Run now** and
  **See its runs**.
- **Runs:** every run, newest first, by flow, state and date; a run shows
  its progress, its counts and its **Log**, and can be cancelled.
- **Import:** loads the flows already on a cluster: it shows what a job
  runner found, can ask it for a new scan, and imports the flows picked,
  once what the engine flagged is confirmed.

![The orchestrator's task list: the chains task, engine Trino, with its successful and failed runs](../../../../assets/guide/orchestrator/orch-list-en.webp)

![The chains task's detail: engine, folder, state, time limit, the chart of its last 50 runs and the last run](../../../../assets/guide/orchestrator/orch-flow-en.webp)

### Quality's processes and tasks

Quality keeps its work in the orchestrator as one **process** (a folder)
per source, named «Calidad · <source>», and «Calidad · plataforma» for
what no source owns. Inside each process:

- one **task per mapped table**, named after the table: its cuts (opened
  by hand or by its schedule), its rule tests and its dashboards, each run
  with its own history and log;
- the task «listado de la fuente»: the source's catalog, listings and
  records pages. A files source's conversion is a step of each cut, so it
  shows in the table's task.

«Calidad · plataforma» holds gold's install, maintenance, the campaigns'
progress, the removal of deleted tables' data, the console and any other
job. Quality makes, renames, moves and retires them by itself: a new
source or table gets its task within a minute; a deleted one is disabled
with its history (deleted only when it never ran). These tasks are not run
by hand: quality starts their runs.

Each run carries **labels** (table, cut, source, kind), shown in the runs
list and on the run's page; a label opens the runs that share it (for
instance every run of one cut). A table whose rules read others shows
**Waits for** with those tables' tasks: its cut of the day starts after
theirs. In Loki, the runner's lines carry `flow` (the task's id) besides
`run`; quality's own lines name `dataset` and `cut`.

Who sees the orchestrator sees every process: the orchestrator does not
yet filter by quality's per-source permissions.

What each person may do there comes from their permissions
([Permissions](../../permissions/#the-applications-and-the-apps-menu)).
The servers' resources, memory, disk and processor, are not shown here:
they belong in Monitoring, the installation's [Grafana](../grafana/).

## A cut, step by step

1. The operator fires the cut on its schedule, or when someone starts it.
2. The core compiles the statements from the rules on the catalog's main
   line, signs them, and records the bundle.
3. A job runner takes the job and fetches the bundle and the job's secrets from
   the core. **A statement that is not in a verified bundle is never
   run.**
4. The job runner sends each statement to Trino with the job's token,
   checks that each answer has the expected shape (counts only), and records its progress, so a
   retry resumes where it stopped.
5. The job runner reports names, counts, durations, the lake's snapshot
   identifiers and any stage that failed to the core. The cut runs as three jobs in a chain:
   extraction to bronze, derivation to silver, evaluation into gold.

If a job runner stops, its job's lease runs out and another job runner
takes it;
the old attempt's query is cancelled first, so two attempts never write
the same cut.

## How it talks to the rest

| With        | How                                                                        |
| ----------- | -------------------------------------------------------------------------- |
| The core    | HTTPS on Traefik's internal entry point, with mutual TLS                   |
| People      | Its web and API at `/orchestrator/` through [Traefik](../traefik/); sign-in at the core over OpenID Connect |
| Trino       | Trino's client protocol, with a token valid for one job                    |

Before an update, the core asks the orchestrator how much work is running
and due soon, and the update waits for it. While Trino restarts, the
operator holds the jobs that need it and lets the running ones finish.

## Where its data lives

The operator keeps the jobs' state, leases and attempts. The job runners
keep nothing.

## Install this module

A new installation has it already. To add it again:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add orchestrator
$ sudo systemctl start government-data-agent
```

- **Requires:** the core only.
- **Runs on:** the master only. Its job runners come with
  [Trino](../trino/), in the module `engine-trino`.
- **Required by:** `engine-trino` and `quality` (capability
  `orchestration`). Removing it is refused while they are installed, and
  while an engine module is registered with it.

Order, refusals and removal: [Modules](../../modules/).
