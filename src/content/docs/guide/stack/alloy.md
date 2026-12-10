---
title: Alloy
description: The collector on every server of the installation, which sends the services' logs to Loki and the server's and services' metrics to Mimir, with the least access that works.
sidebar:
  label: Alloy
---

**Module:** `observability`. One runs on every server of the installation.

## What it does

Grafana Alloy is an open-source collector of logs and metrics. In
Government Data, each server runs its own Alloy, which:

- reads the logs of every container on that server, and of the
  platform's host services (the agent, `qd-node`) in the system journal,
  and sends them to [Loki](../loki/), with the machine, the module, the
  container, the service and the level as labels;
- reads the server's own metrics, CPU, memory, load, disks, network,
  clock and boot time, and sends them to [Mimir](../mimir/);
- collects the metrics that services publish, such as Traefik's, and sends
  them to Mimir too.

The command that adds a server to the installation also sets up its Alloy,
so a new server shows in [Grafana](../grafana/) once it joins.

## The least access that works

Alloy runs in a read-only container, as an unprivileged user, with no
more access than it needs: Docker's socket, read-only, to find the
containers and read their output; the server's filesystem, read-only, for
the size and free space of each mount and for the system journal's
entries of the platform's services; the server's network counters. It
keeps a short list of metrics and drops the rest, and fails a scrape that
brings too many samples or labels. A service labelled `qd.logs=off`
sends no logs.

## How it talks to the rest

| With                        | How                                                                     |
| --------------------------- | ----------------------------------------------------------------------- |
| Loki, Mimir                 | It pushes over HTTPS with the server's certificate (see [Mutual TLS](../mtls/)) |
| The services' metrics       | It reads them with the server's certificate                             |
| The server's containers     | They push OTLP metrics (the lake's) to a small gate beside Alloy, which requires a certificate of the installation that has not been revoked and passes them to Alloy on the server's loopback |

Alloy's receiver, the services' metrics ports and the gate in front of
Loki and Mimir all refuse a certificate the installation revoked (one
replaced, or a lost master's after a [restore](../../backups/)), from the
list the core hands every server: refused within two minutes of the
revocation.

## Where its data lives

Nowhere of its own beyond a small buffer: what it collects goes to Loki
and Mimir, in the lake.
