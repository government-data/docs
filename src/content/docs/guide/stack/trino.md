---
title: Trino
description: The one SQL engine of the platform. It reads the organisation's databases, writes the lake's bronze, silver and gold, runs the quality rules, and serves the dashboards' queries.
sidebar:
  label: Trino
---

**Modules:** `engine-trino` (the coordinator, on the master) and
`query-trino` (the workers, on machines of their own). `engine-trino`
provides the capability "SQL query" and needs the capabilities "lake" and
"orchestration".

Trino is administered from the [orchestrator](../orchestrator/): it runs
its coordinator and its configuration, and its web follows the runs that
reach Trino. It has no screen to change Trino's settings, catalogs or
workers.

## What it does

Trino is a distributed SQL query engine. In Government Data it is **the one
engine** that touches data:

- it **reads the sources**, the organisation's databases, read only, and
  writes each cut to the lake's **bronze** layer;
- it derives **silver** by applying the dataset's mapping;
- it **evaluates the quality rules** on silver and writes the results to
  **gold**;
- it answers the **dashboards**: [Superset](../superset/) reads gold through
  it, as the person who is looking.

Being distributed is what fits Trino to large volumes. A coordinator plans
each query and splits it into tasks, and its workers run them in parallel,
each on its own part of the data, so a large source or lake table is read
by several machines at once rather than by one. An installation that needs
more capacity adds workers. The [simulation](../simulation/) shows where
each part runs.

Trino never decides what to run. The [core](../core/) writes every
statement, compiled from the rules, and signs it; the
orchestrator's [job runners](../orchestrator/) send those statements to
Trino. While a rule is
being written, its examples are checked on the spot by the rule editor,
before it ever reaches Trino.

## Isolation

- **A token per job.** Each job reaches Trino with a token that the core
  issues for that job alone, which says which dataset and which kind of
  work it is. Trino's access rules, served by the core, allow that job
  only what it needs: its own dataset's tables, its own source.
- **Source passwords** travel with the job that needs them and are never
  stored by Trino.
- **Only counts come out.** A quality job reports names, counts and
  durations, never a record's values. Samples shown while testing a rule
  go through the application, which checks the person's permission and
  writes the view to the audit log.
- **People read only gold.** For dashboards, Trino offers every layers
  bucket's gold catalog (`gold_<bucket>`, `gold_qd_lake` for `qd-lake`)
  read-only, with each person's row filters applied; bronze and silver are
  for jobs.
- No memory dump is ever written to disk, as it could hold records.

## How it talks to the rest

| With                        | How                                                                       |
| --------------------------- | ------------------------------------------------------------------------- |
| Job runners, Superset       | Trino's client protocol over HTTPS, with a token per job or per person    |
| The organisation's databases | Each engine's own protocol (such as SQL Server, Oracle, PostgreSQL or MySQL), read only |
| The lake                    | S3 and Iceberg REST, through the lake's gate, with mutual TLS             |
| The core                    | It reads its access rules from the core                                   |

## Sizing

The **coordinator** runs on the main server, inside the
[orchestrator](../orchestrator/), which runs and manages it. The
**workers** run on machines of their own: an installation starts with one
and adds more for big data, without moving any data, since workers keep
nothing between queries. A worker needs the most memory; as a starting
point, about 13 GB for Trino on each worker, to be sized from the
installation's own data. Memory is
divided between quality jobs and dashboard queries, so one cannot starve
the other, and a query too big for the memory spills to a disk of its own.
Before Trino restarts for an update, the orchestrator lets the running
jobs finish and holds new ones.

![Grafana's Trino dashboard (Spanish only): queries, failures by cause, cluster and resource-group memory, and per node the JVM heap and query memory](../../../../assets/guide/trino/g-trino.webp)

## Where its data lives

Nowhere of its own: Trino keeps no data between queries. What it writes
goes to the lake; its spill disk holds temporary files only while a query
runs.

## Install these modules

A new installation has both. To add them again, `engine-trino` first:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add engine-trino
$ sudo qd module add query-trino
$ sudo systemctl start government-data-agent
```

- **`engine-trino`**, the coordinator, on the master, with the
  orchestrator's job runners and the rules service. **Requires:** the
  core, `lake` (`lake-rustfs` and an **approved lake machine**: without
  one, the `add` waits up to 10 minutes, then stops; run it again) and
  `orchestration` (`orchestrator`). **Required by:** `quality` and
  `bi-superset` (`sql-query`), `query-trino` (`trino-cluster`).
- **`query-trino`**, the workers. **Requires:** the core and
  `trino-cluster` at the Trino release `engine-trino` ships (484 today),
  exactly. **Runs on:** nothing on the master; each machine joined with
  the role `trino-worker` in **Settings**, **Machines** and approved
  ([Joining a machine](../../install/#joining-a-machine)). The workers are
  **optional**: with none approved, the coordinator runs the queries
  itself. Removing `query-trino` is refused while a worker machine is
  approved: retire it first.

Order, refusals and removal: [Modules](../../modules/).
