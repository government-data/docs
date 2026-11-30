---
title: Grafana
description: The monitoring application of the platform, being built, with the technical logs, the metrics of every machine and alerts.
sidebar:
  label: Grafana
---

**Module:** `observability`, with [Loki](../loki/), [Mimir](../mimir/) and
[Alloy](../alloy/). It needs the capability "lake".

## What it does

**Being built:** the observability module is not in an installation yet.
This page describes it as designed.

Grafana is an open-source application for dashboards and alerts. In
Government Data it is for **operations**, not for the quality indicators,
which [Superset](../superset/) draws:

- **technical logs** of every service, read from Loki, including every
  line of one run across all servers;
- **metrics** of every server and service, read from Mimir: CPU, memory,
  disks, network, the clock, the queue and the job runners;
- **alerts** when a server or a service needs attention, sent by mail.

Grafana **does not read the core's database**: it never sees the rules,
the results or the audit log. The quality charts are Superset's.

The dashboards come with the installation and are updated with it.

## Who gets in

Grafana is a client of the core's sign-in: people open it from the apps
menu, as **Monitoring**, and enter with their own account. The entry shows
to whoever holds `observability:View` (see
[Permissions](../../permissions/#the-applications-and-the-apps-menu)).
Anyone else is refused.

## How it talks to the rest

| With                       | How                                                                     |
| -------------------------- | ----------------------------------------------------------------------- |
| People                     | Its screens through [Traefik](../traefik/); sign-in at the core over OpenID Connect |
| Loki, Mimir                | Their query APIs, inside the observability module                       |
| Mail                       | The organisation's mail server, for alerts                              |

## Where its data lives

Grafana keeps its own settings, users and alert state. The logs and
metrics it shows are Loki's and Mimir's, in the lake.
