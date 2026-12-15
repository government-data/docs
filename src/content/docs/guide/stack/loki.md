---
title: Loki
description: The store of the technical logs of every service and machine of the installation, kept in the lake for 90 days and read in Grafana.
sidebar:
  label: Loki
---

**Module:** `observability`.

## What it does

Grafana Loki is an open-source store for logs. In Government Data it keeps
the **technical logs** of every container on every machine of the
installation, and of the host services (the agent, `government-data-agent`,
and `qd-node` on each joined machine), which [Alloy](../alloy/) collects
and [Grafana](../grafana/) shows. It also keeps the history of the alerts'
states, which Grafana's **Alerting** reads.

Technical logs say what happened inside a process, for whoever runs the
installation. Each line has labels (the machine `vm`, the module
`compose_project`, the `container`, the `service` and the `level`), and
the services write JSON lines that name the work they are about: `run`,
`job`, `chain`, `dataset`, `cut`, `campaign`, `request_id`. So one search
shows every line of one run, or of one request, across all machines.
The labels, the fields and the searches to use are in
[Logs and alerts](../../logs-and-alerts/).

**What the logs carry.** No passwords or tokens. A failed run's line
carries the engine's message (`cause`), which may quote a value of the
data, as when a value cannot be converted: give Grafana's logs to people
who may see the data. Who saw which personal data is not a technical log:
it is the audit log, in [PostgreSQL](../postgresql/).

## How it talks to the rest

| With        | How                                                                                       |
| ----------- | ----------------------------------------------------------------------------------------- |
| Alloy       | Every machine's Alloy pushes its logs to Loki, presenting the machine's certificate (see [Mutual TLS](../mtls/)) |
| Grafana     | Grafana queries Loki, inside the observability module, for Explore, the dashboards and the log alerts |
| The lake    | Loki keeps its data in a bucket of its own, over S3                                       |

## Where its data lives

In the lake ([RustFS](../rustfs/)), in a bucket of its own, for **90
days**; Loki's compactor deletes what is older. When the lake has a
replica on DRBD, it holds a copy, as of everything in the lake
([Buckets and stores](../../lake/buckets-and-stores/)). On its own volume Loki keeps only its
write-ahead log and working files. Each machine keeps only a buffer until
Loki has the lines: Docker's `local` driver at most 2 files of 10 MB per
container, and the system journal at most 200 MB.
