---
title: Older lakes
description: "The replica of a lake not on DRBD: a second lake fed by bucket replication, with its objects locked 30 days, how its keys are handled, what Settings shows of it, and what it does not do."
sidebar:
  label: Older lakes
---

**For** whoever runs an installation whose lake machines joined **without
DRBD**: in the older layout of several drives (asked at the join with
`QD_JOIN_LAKE_DRIVES=xfs`), with `--disks none`, or before DRBD existed. A lake on DRBD has none of this: its replica is a copy
of its disk ([The lake's copies](../copies/)).

## The older replica

On such a lake a machine of role **lake-replica** is **a lake of its own**:
its own RustFS, its own root keys, its own data. The main lake copies into
it, object by object, the installation's warehouse `qd-lake`. Only one
replica can be approved; with more, **Settings**, **Lake** says _More than
one replica is approved_ and nothing is replicated.

The core sets it up through the main lake's adapter, when the replica is
approved and then every hour, changing nothing when all is in place:

1. on the replica, the bucket `qd-lake` with **S3 Object Lock** and a
   default retention of **30 days in COMPLIANCE mode**: no one, not even an
   administrator, can delete a replicated object or shorten that;
2. on the main lake, **versioning** on `qd-lake`, and a lifecycle rule
   (`qd-noncurrent`) that removes old versions **7 days** after they are
   replaced;
3. on the main lake, a remote target pointing at the replica through a
   replication proxy on the main lake machine's loopback (port 9100), and a
   replication rule (`qd-replica`) that copies every new object, **without
   delete markers**: a deletion on the main lake is not copied.

Before an update, the update agent asks whether this replica is **in sync**:
one replica approved and answering, both lakes with no drive offline, and
every warehouse's replication configured with nothing waiting and nothing
failed in the last hour. In sync, the lake is not dumped (the replica is its
backup); not in sync, or unknown, the update is refused until it is
([Backups and the lake](../backups-and-the-lake/)).

## What it does not do

- **No failover.** Every client keeps naming the first lake machine; a
  person cannot switch the lake to the replica from the platform.
- **Only the warehouse.** Module stores (logs, metrics, the backups bucket)
  are not replicated.
- **Not the catalog.** RustFS keeps the Iceberg catalog in a hidden folder
  that bucket replication does not copy: the replica holds the tables'
  files and metadata, but its catalog does not list them. Reading them there
  means registering each table again, by hand.
- **No removal.** There is no flow to take the replica out.

## Its keys

There are **no keys to paste**. The core makes each lake's root keys once
(the main lake's and the replica's), hands them to the approved machine
with its role's values (audited `install:lake` on `lake/pool:main`,
`install:lake-replica` on `lake/replica`, never the keys), and each lake's
adapter makes its own admin user, `qd-lake-admin`, from its root keys. To
replicate, the core sends the main lake's adapter the replica's root keys,
from which it derives the replica's admin user for that call alone. No key
is written to a page or a log.

## What Settings shows

On a lake not on DRBD, **Settings**, **Lake** shows, below **The main lake**
and **Move into pools**:

- **The replica**: whether the replica answers, through its gate, and its
  drives online and offline; _No replica_ when none is approved, or which
  one waits for approval. **Ask again** reads it now.
- **The replication**: whether it is ready, and each warehouse with
  _Configured since_ and a date, _Made on the main lake; its replication
  waits for the replica_, or the step that failed. Each setup is audited as
  `lake:replication:configured` or `lake:replication:failed:<step>` on
  `lake/replica/<warehouse>`.

:::note[Screenshot pending]
Not in this prototype: **Settings**, **Lake** on an older lake, showing
**The replica** and **The replication**, as an administrator.
:::

## How an older lake grows

An older lake's pools of several drives per machine no longer form: a pool
planned that way waits (_Waiting: the lake has not moved into pools_). An
older lake grows the same way as a lake on DRBD: it moves, once, into a
pool of four machines of one disk each ([Lake pools](../pools/)); the move
copies its buckets with RustFS's site replication whatever its drives. Its
bucket replica then has nothing to replicate to: retire it with the old
lake machine. Moving an older lake has not been tested yet.
