---
title: The lake's capacity
description: How the lake gets more room in each layout (growing the data disk online; pools of new machines in the older layout, their decommission and their limits) and what to do when the lake-filling alert fires.
sidebar:
  label: Capacity
---

**For** whoever plans the lake's room. **At the end** you know how to give
the lake more space in its layout and what the filling alert asks of you.

## Size the disks

Each lake machine (the lake server and every replica) has two disks sized
together ([The lake machines' disks](../../install/#the-lake-machines-disks)):

| Disk | Holds | At least |
|---|---|---|
| Data | the lake and 30 days of the master's locked backups ([Backups and the lake](../backups-and-the-lake/#the-masters-backups-kept-in-the-lake)) | 1.25 × (the lake + 30 days of backups) |
| System (or the disk `QD_BACKUP_DIR` names) | without a replica: the dump of the lake before each update, and the next one beside it ([Room for the dump](../backups-and-the-lake/#room-for-the-dump)) | without a replica: 10 GB + 2.2 × the data disk; with a DRBD replica: the system's own needs |

The development machines, for example, have a **30 GB** data disk and an
**80 GB** system disk.

The system disk's rule is for a lake **without a replica**. With a DRBD
replica an update keeps the copy up to date apart instead of dumping the
lake ([A copy kept apart instead of the
dump](../backups-and-the-lake/#a-copy-kept-apart-instead-of-the-dump)), so
the system disk needs no room for the lake. An update made while the
replica is down or behind still dumps the lake, and is refused when that
dump would not fit: keep the rule if the replica may stay down across an
update window, or bring it back first.

## Grow the disk

In the default layout (one data disk per lake machine, under DRBD, with or
without a replica) **the lake grows by growing its disk**, online:

1. Grow the data disk of **every** lake machine (a bigger virtual disk,
   `lvextend`, the cloud console). With a replica, both disks.
2. Within a minute each machine's `qd-node` reports the new size of its
   disk. Once every active copy has reported, the machine holding the lake
   grows the DRBD device to the **smallest** of the disks, then the XFS file
   system on it. RustFS sees the room at once. No stop, no copy.

**You should see** the new size under **Space** in **Settings**, **Lake**,
**The lake's copies**. The growth needs every copy connected; a copy that
is down holds it until it is back. A disk grown on one machine only changes
nothing: the lake is as big as its smallest copy.

Without a replica, grow the lake machine's system disk with it (to 10 GB +
2.2 × the new data disk): it holds the lake's dump before each update. Grow the virtual disk,
then `growpart` and `resize2fs` (or your file system's tool) on the
machine.

## Pools in the older layout

A lake of the older layout ([Layouts](../layouts/)) has several drives per
machine and grows by **pools**.

**What a pool is.** RustFS spreads each object over a set of drives with
erasure coding. A **pool** is one such group of drives: the lake's first
machine with its drives is the pool `main`; a further pool is a set of new
lake machines, each with the same number of drives. Every lake machine is
started with the same list of pools, in order; new objects land on any
pool, objects already written stay where they are.

**Why `main` needs two drives or more.** RustFS refuses to add a pool beside
a first pool of one machine with one drive: such a lake never grows by
pools. That is why a lake on DRBD (one disk per machine) forms no pool, and
why the older layout advises four drives.

**How a pool forms.** A pool is planned before its machines join, with
their names. It **forms** once every one of its machines is approved with
the same number of drives, only after the pools planned before it, and only
when `main` has two drives or more. Then every lake machine takes the new
list within a minute (each restarts its RustFS in turn), and the pool stays
in the list for good: RustFS refuses to start without a pool it has
written to. The machines of a pool talk to each other directly on RustFS's
port 9000, each presenting its machine certificate.

### To add a pool

1. In **Settings**, **Lake**, under **The lake's pools**, choose **Add a
   pool**.
2. In **Pool name** type a name (lowercase letters, digits and hyphens; not
   `main`; kept for good). In **Machines** type the names the new servers
   will have, separated by commas. A pool of one machine needs two drives
   or more; several machines take one name with consecutive numbers
   (`lake-3, lake-4`), at most 16.
3. Choose **Get the commands**. **You should see** one command per machine,
   each working once until the time it shows, each running the join script
   with `QD_JOIN_LAKE_DRIVES=xfs` (the older layout, every blank disk a
   drive) and the machine's name. Run each, as root, on the server of that
   name.
4. Approve each machine in **Settings**, **Machines**.

Until it forms, the table says why the pool waits: for its machines
(**Join commands** gives new commands for those not joined yet), for an
earlier pool, because its machines' drives differ, or because the main
lake machine has fewer than two drives. Once in the lake, **You should
see** _In the lake_, its drives and its raw space.

**The lake's pools** is shown in **Settings**, **Lake** only on a lake not
on DRBD. A lake on DRBD has no pools: the card is not shown, `GET
/lake/pools` lists no main pool for it, and **The lake's copies** says in
one line that such a lake grows by enlarging its machines' data disk.

### To take a pool out

A pool other than `main` can be taken out with its data kept: RustFS moves
every object of the pool onto the other pools while it keeps serving. The
other pools need room for it.

1. Choose **Decommission** on the pool's row and confirm. While it runs,
   the row shows the objects and bytes moved and failed, read again every
   10 seconds. **Cancel decommission** stops it: the pool serves again, and
   what moved stays where it went. If it fails, start it again or cancel
   it.
2. When the row says _Decommission complete_, choose **Remove from the
   lake** and confirm. This cannot be undone. Within a minute every other
   lake machine restarts without the pool, and the pool's machines stop
   their RustFS and wait.
3. Retire the pool's machines in **Settings**, **Machines**. A machine of a
   pool still in the lake is not retired (409 `lake_pool_in_lake`).

Audited as `lake:pool:decommission`, `lake:pool:decommission-canceled` and
`lake:pool:removed` on `lake/pool:<name>`.

### Limits of pools

- **Rebalance is RustFS's own, not yet the platform's.** Once a pool is
  added, new writes use it too, but the objects already written stay in
  the older pools. RustFS can spread them across the pools itself (its
  rebalance: `rebalance start`, `status` and `stop` in its admin API and
  its `rc admin rebalance` command, and a page in its console; see
  [RustFS: data rebalancing](https://docs.rustfs.com/en/operations/scaling/data-rebalancing)),
  but the platform does not drive it yet: **Settings**, **Lake** has no
  button for it and the lake's adapter never starts one.
- `main` is never taken out, and a planned pool that never formed cannot be
  deleted.
- Draining a pool's machine is not guarded.
- The decommission has been verified against RustFS in a test, not yet on
  a full installation.

![Settings, Lake, The lake's pools: the main pool, in the lake since Dec 11, 2026, with one machine of one drive, and Add a pool](../../../../assets/guide/lake/lake-pools-en.webp)

:::note[Screenshot pending]
Not in this prototype: **The lake's pools** with a pool waiting for its
machines, as an administrator.
:::

## When the lake fills

Two alerts watch the lake's space, as RustFS reports it from each lake
machine:

| Alert | Fires when | For |
|---|---|---|
| `lake_pool_filling` (warning) | the lake is more than **80 %** used **and**, at the rate of the last 30 days, will be full within 30 days | 1 hour |
| `lake_pool_filling_critical` | the same, over **90 %** | 1 hour |

![Grafana's Infraestructura dashboard (Spanish only), row «Lago: espacio de los buckets»: logs (90 days), metrics (395 days), growth in 24 hours and each bucket's size over seven days](../../../../assets/guide/lake/g-buckets.webp)

What to do depends on the layout:

| Layout | Do |
|---|---|
| One disk, with or without a replica | Grow the data disk of every lake machine ([above](#grow-the-disk)). |
| Several drives, pools | Add a pool ([above](#to-add-a-pool)). |
| No data disk (`--disks none`) | The lake lives on the system disk and cannot grow in place: free room on that disk, or move to a new lake. |

`qd doctor` warns earlier, on the master: `lake disk` when the lake is
**80 %** full (`QD_DOCTOR_LAKE_FULL_PERCENT` sets another threshold), and
`lake backup room` when the lake would be dumped and a lake machine has
less free room for the dump than the lake's data and a tenth (with a copy
up to date to keep apart, it says the room is not needed). Grafana's machines alerts warn at 10 % free on
any disk.

Remember the room the dump before each update needs on a lake machine
without a replica ([Backups and the lake](../backups-and-the-lake/#room-for-the-dump)):
a fuller lake needs more of it, and an update is refused, before it stops
anything, when the machine holding the lake has no room for its dump.

**Versions take room too.** `qd-lake` keeps a replaced or deleted object's
data for 7 days ([Buckets and
stores](../buckets-and-stores/#the-warehouse-qd-lake)): the space a
maintenance frees comes back a week later, and the lake's size in Grafana
counts those versions.
