---
title: RustFS
description: The object storage of the data lake, compatible with S3, behind a gate that requires the installation's certificate, with a replica that keeps every object for 30 days.
sidebar:
  label: RustFS
---

**Module:** `lake-rustfs`. It provides the capability "lake" to the
modules that need it: the core, Trino and observability.

**Where it runs:** on the lake's server, a machine joined with the role
**lake**, which starts its services once approved.

## What it does

RustFS is open-source object storage, written in Rust, that speaks the
**S3** protocol. It is the storage of the installation's data lake:

- the lake's tables, in [Apache Iceberg](../iceberg/) format: the data
  copied from the sources (bronze), the data as mapped (silver) and the
  quality results (gold), with the **Iceberg REST catalog** that lists
  them;
- the technical logs and metrics that [Loki](../loki/) and
  [Mimir](../mimir/) keep;
- the audit log's archive and the rules catalog's backups.

## How it is set up

- **The main lake** keeps its data on its servers' drives, formatted when
  each server joins. Its first server is the **main** pool; it grows by
  **pools** of new servers added beside it, and a pool other than the main
  one can be taken out, the lake moving its data onto the others first
  ([To add a pool to the lake](../../administer-the-installation/#to-add-a-pool-to-the-lake)).
  Within a pool the drives share the data, so it keeps working when a
  drive fails.
- **The replica** is a separate server. The main lake copies the
  installation's warehouse into it, where each object is kept for 30 days
  and nobody, not even an administrator, can delete it or shorten that.
  The main lake keeps old versions of objects for 7 days.
- **The gate** is a small proxy in front of RustFS that lets in only
  connections with a certificate of the installation (see [Mutual
  TLS](../mtls/)).
- **The lake admin service** of the module answers the core alone: the
  lake's health, its pools, its warehouses and their replication. From the lake's
  root keys it makes and keeps an admin user of its own for that work. The
  core holds no code of RustFS's own; another lake module could serve the
  same protocol.
- **A module's stores.** A module that needs storage of its own gets a
  bucket in the lake, kept with versions, and a user that reaches that
  bucket alone, made when the module is added.
- **The console.** RustFS's own web console is reached through the lake's
  gate, at `/rustfs/console/`, and opened from the apps menu as **Lake
  console**. People sign in through the core: `lake-rustfs:UseConsole`
  sees its buckets but not their data (the data is read through Trino,
  filtered per dataset and person), and `lake-rustfs:Administer` administers its storage
  ([Permissions](../../permissions/#the-applications-and-the-apps-menu)).

The steps to set these up are in [Mail, sign-in and
updates](../../administer-the-installation/#to-keep-the-main-lakes-admin-keys).

## How it talks to the rest

| With                         | How                                                                              |
| ---------------------------- | -------------------------------------------------------------------------------- |
| [Trino](../trino/)           | S3 for the files and Iceberg REST for the tables, through the gate               |
| Loki and Mimir               | S3, each in its own bucket                                                       |
| The core                     | The lake admin protocol, with mutual TLS both ways                               |
| Short-lived credentials      | The S3 security token service: credentials that last minutes, narrowed to what one task needs |
| People                       | RustFS's console, opened from the apps menu as **Lake console**, signed in at the core |

## Where its data lives

On the lake servers' drives. The data is critical, and its backup is the
replica: an update of the lake goes ahead only when the replica is in sync
and every server is healthy. Removing the module keeps its data; only a
purge deletes it, after a backup.
