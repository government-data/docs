---
title: The lake's capacity
description: How the lake gets more room in each layout (growing the data disk online; past one machine, the move into pools of four and adding pools) and what to do when the lake-filling alerts fire.
sidebar:
  label: Capacity
---

**For** whoever plans the lake's room. **At the end** you know how to give
the lake more space in its layout and what the filling alert asks of you.

## Size the disks

:::caution[The data disk is formatted]
Joining a lake machine formats the machine's data disk: everything on it is lost.
Only a blank whole disk is taken, never the system disk. Check first with
`lsblk -o NAME,SIZE,TYPE,FSTYPE,PTTYPE,MOUNTPOINT` and, with more than one
blank disk, name it with `--disks DEVICE`
([Before you join](../layouts/#before-you-join-the-data-disk-is-erased)).
:::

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

## Past one machine: pools

A disk cannot grow for ever. Near the size **Settings**, **Lake** advises
(4 TiB by default), the lake moves, once, into a **pool of four machines
of one disk each**, and from then on grows by adding pools of four, evens
them out with a rebalance and can take a pool out with its data kept. The
move, the pools, the rebalance and the decommission: [Lake
pools](../pools/).

The older layout's pools (several drives on the lake's first machine, pools
of any size beside it) are no longer formed: a pool planned that way waits
(_Waiting: the lake has not moved into pools_). Such a lake also moves into
pools of four ([Older lakes](../older-lakes/)).

## When the lake fills

Two alerts watch the lake's space, as RustFS reports it from each lake
machine:

| Alert | Fires when | For |
|---|---|---|
| `lake_pool_filling` (warning) | the lake is more than **80 %** used **and**, at the rate of the last 30 days, will be full within 30 days | 1 hour |
| `lake_pool_filling_critical` | the same, over **90 %** | 1 hour |
| `lake_disk_filling` (warning) | one lake disk (in a lake of pools, each pool machine's disk) is more than **80 %** used | 30 minutes |
| `lake_disk_filling_critical` | the same, over **85 %** | 30 minutes |

![Grafana's Infraestructura dashboard (Spanish only), row «Lago: espacio de los buckets»: logs (90 days), metrics (395 days), growth in 24 hours and each bucket's size over seven days](../../../../assets/guide/lake/g-buckets.webp)

What to do depends on the layout:

| Layout | Do |
|---|---|
| One disk, with or without a replica | Grow the data disk of every lake machine ([above](#grow-the-disk)). |
| Pools of four | Add a pool, then rebalance ([Lake pools](../pools/#to-add-a-pool)). |
| Near the advised size, on one machine | Move into a pool of four ([Lake pools](../pools/)). |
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
