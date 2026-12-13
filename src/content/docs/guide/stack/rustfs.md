---
title: RustFS
description: The object storage of the lake, compatible with S3 and Iceberg REST, behind a gate that requires the installation's certificate. The technology page; the lake itself is explained in the Lake section.
sidebar:
  label: RustFS
---

**Module:** `lake-rustfs`. It provides the capability "lake" to the
modules that need it: the core, Trino and observability.

**Where it runs:** on the lake's server, a machine joined with the role
**lake**, which starts its services once approved.

## What it does

RustFS is open-source object storage, written in Rust, that speaks the
**S3** protocol and serves an **Iceberg REST catalog**. It is the storage
of the installation's lake:

- the lake's tables, in [Apache Iceberg](../iceberg/) format: the data
  copied from the sources (bronze), the data as mapped (silver) and the
  quality results (gold), in the warehouse `qd-lake`, with the catalog
  that lists them;
- the logs and metrics that [Loki](../loki/) and [Mimir](../mimir/) keep,
  each in a bucket of its own;
- the copies of the master's encrypted backups, under an object lock.

The databases of the installation (PostgreSQL, Dolt's rule catalog, the
audit log) are not in the lake: they live on the master and go into its
backups.

## How it is set up

The module runs three services on each lake machine: RustFS, a **gate**
(a Traefik that lets in only clients with a certificate of the
installation, see [Mutual TLS](../mtls/)) and the **lake adapter**, through
which the core makes buckets and users and reads the lake's health. A lake
machine has one data disk, kept under DRBD so that an optional replica
holds a synchronous copy and takes the lake if the machine fails; the lake
grows by growing that disk. Older lakes of several drives per machine grow
by pools instead. RustFS's own web console is opened from the apps menu as
**Lake**; people sign in through the core.

Everything about the lake, its layouts, buckets, access, copies, capacity,
backups and failures, is in the [Lake](../../lake/) section:

| To know | Read |
|---|---|
| The three layouts and how a machine joins one | [Layouts](../../lake/layouts/) |
| Each bucket, its users, versions and retention | [Buckets and stores](../../lake/buckets-and-stores/) |
| The gate, the core's lake check, certificates, Trino's lake proxies | [Access to the lake](../../lake/access/) |
| The lake console and its two policies | [Console and permissions](../../lake/console-and-permissions/) |
| The DRBD replica, failover, switching, taking a machine out | [The lake's copies](../../lake/copies/) |
| Growing the disk, pools, the filling alert | [Capacity](../../lake/capacity/) |
| The dump before every update, the master's copies in the lake | [Backups and the lake](../../lake/backups-and-the-lake/) |

## How it talks to the rest

| With                         | How                                                                              |
| ---------------------------- | -------------------------------------------------------------------------------- |
| [Trino](../trino/)           | S3 for the files and Iceberg REST for the tables, through its lake proxy and the gate |
| Loki and Mimir               | S3, each in its own bucket                                                       |
| The master's update agent    | S3, the backups bucket, through the gate's backups path                          |
| The core                     | The lake adapter, with mutual TLS both ways; the gate asks the core's lake check before each request |
| Short-lived credentials      | The S3 security token service: credentials that last minutes, narrowed to what one task needs |
| People                       | RustFS's console, opened from the apps menu as **Lake**, signed in at the core   |

## Where its data lives

On the lake machine's data disk (and the replica's, when there is one). The
data is critical. A replica is a copy, not a backup (a deletion reaches it
at once): the lake is dumped on its machine before every update
([Backups and the lake](../../lake/backups-and-the-lake/)). Removing the
module keeps its data; only a purge deletes it, after a backup.
