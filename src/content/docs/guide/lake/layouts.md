---
title: The lake's layouts
description: The ways a lake keeps its data (one disk, one disk with a DRBD replica, pools of four machines after the move, several drives with pools in older lakes), how joining a machine chooses between them, and why the choice is for good.
sidebar:
  label: Layouts
---

**For** whoever prepares the lake's servers. **At the end** you know which
layout a lake machine will get before you run its join command, and what
each layout can and cannot do later.

## The layouts

**One machine, one data disk (the default).** The lake machine has a
single data disk besides its system disk. The disk is put under
[DRBD](../copies/) from the start, even with no replica, so that a replica
can be added later without moving anything. The lake's file system (XFS)
lives on that DRBD device and is mounted at `/var/lib/qd-lake/drives/1`
on the machine that holds the lake. RustFS keeps its data there as a
single drive. Room comes from growing that disk
([Capacity](../capacity/#grow-the-disk)).

**One data disk per machine, with a replica.** The same layout, with a
second lake machine joined with the role **lake-replica** and its own
single data disk, at least as big. Every write reaches both disks before
it is confirmed, and the replica takes the lake if the first machine
fails. The master then becomes the third voter. Everything about it is in
[The lake's copies](../copies/).

**Several drives per machine, grown by pools (older layout).** Each blank
data disk of the machine is formatted XFS with the label `qd-drive-<n>`,
mounted at `/var/lib/qd-lake/drives/<n>` (in `/etc/fstab` by its UUID,
with `nofail`) and given to RustFS as one drive; up to 32 drives per
machine. RustFS spreads each object over the machine's drives with
erasure coding, so a set of drives tolerates losing some of them. The lake
grows by adding **pools** of new machines beside the first
([Capacity](../capacity/#past-one-machine-pools)). This layout takes no
DRBD replica; a replica there is a lake of its own fed by bucket
replication ([Older lakes](../older-lakes/)).

**Pools of four machines (after the move).** Once a lake outgrows one
machine it moves, once, into a **pool** of four new lake machines with one
data disk each (XFS, `qd-drive-1`, as in the older layout), and grows by
adding pools of four. RustFS spreads every object over a pool's four disks
with two parity drives: any one machine of a pool may stop. No DRBD there:
the copies are the parity. Everything about it: [Lake pools](../pools/).

There is also **no data disk at all** (`--disks none`): RustFS keeps its
data in a Docker volume on the machine's system disk. It is meant for
tests; that lake never grows in place and takes no DRBD replica.

| | One disk | One disk + replica | Pools of four (after the move) | Several drives, pools (older) |
|---|---|---|---|---|
| Data disks per lake machine | 1 | 1 on each | 1 on each, 4 machines per pool | 2 to 32 (4 advised) |
| A disk fails | The lake stops; put it back from the last dump | The other machine's copy serves | The pool serves from the other three | RustFS's erasure coding covers some drives of a set |
| A lake machine fails | The lake stops until it is back | The replica takes the lake in about a minute, no write lost | The pool serves from the other three; the lake proxies leave it out in seconds | The lake stops (an older bucket replica keeps a copy, see [Older lakes](../older-lakes/)) |
| Grows by | Growing the disk, online | Growing both disks, online | Adding a pool of four machines | No longer: moves into pools of four |
| Name clients use | `qd-lake` | `qd-lake`, follows the holder | `qd-lake` (a node of the pools), and `qd-lake-n1` … for the lake proxies | The first lake machine's own name |
| Backed up before each update | Dumped on the machine | Dumped on each machine | Each machine's dump, not yet verified with pools | Dumped on the machine, unless an older replica is in sync |

The DRBD layouts and pools **exclude each other**: a pool forms only once
the lake moved off its DRBD machines, and a machine that belongs to a pool
never becomes a DRBD node. The older layout's pools no longer form.

## Before you join: the data disk is erased

:::caution[The data disk is formatted: everything on it is lost]
Joining a machine with the role **lake** or **lake-replica**, or as a
pool's machine, **formats its data disk**. On the DRBD layout (the
default) the machine's agent writes DRBD's metadata on the disk once the
machine is approved, the lake's first machine makes an XFS file system on
it, and a replica's whole disk is overwritten by the copy of the lake. A
pool's machine (and the older layout, `QD_JOIN_LAKE_DRIVES=xfs`) has the
disk formatted XFS by the join script itself, during the join. Whatever
the disk held is gone: give the lake a disk with nothing you want on it.
:::

**Which disk is taken.** Only a **blank** whole disk ([below](#how-joining-chooses)).
The system disk is never taken: it has partitions and mounted file
systems. A disk with a file system, a partition table, a RAID, LVM or DRBD
signature, mounted or used as swap is never formatted: named with
`--disks`, the script stops; found by `auto`, it is left alone. Blank
means _no signature_, not _no data_: a disk whose partition table was
wiped, or raw data with no signature, counts as blank and is erased.

**Check the disks first**, on the machine, as root:

```sh
lsblk -o NAME,SIZE,TYPE,FSTYPE,PTTYPE,MOUNTPOINT
```

The data disk is the row of `TYPE` `disk` with nothing in `FSTYPE`,
`PTTYPE` and `MOUNTPOINT` and no rows under it (for example `sdb` or
`nvme1n1`), of the size you gave it. Then:

- **Exactly one such disk:** run the join command as **Settings**,
  **Machines** gives it; `--disks auto` takes that disk.
- **Several:** a lake machine keeps one data disk. Add `--disks` and the
  disk's path at the end of the same command line, for example
  `--disks /dev/sdb`; the others are left alone. A stable name from
  `ls -l /dev/disk/by-id/` serves as well. On the DRBD layout several
  blank disks without `--disks` are refused; a pool's machine
  (`QD_JOIN_LAKE_DRIVES=xfs`) is not refused and formats **every** blank
  disk, so name the one there too.
- **None:** the join is refused, before anything is written, on the DRBD
  layout and on a pool's machine (`QD_JOIN_LAKE_DRIVES=xfs`) alike. A
  pool's machine says "no blank data disk found", lists the disks it sees
  and exits non-zero: it needs exactly one blank data disk, and the system
  disk is never used. Add the disk (or name it with `--disks DEV`) and run
  the command again.
- **The disk you meant still shows a file system or partitions** (a reused
  disk): it is not taken. Once you are sure nothing on it is needed, clear
  it with `wipefs -a /dev/sdX` (this erases it) and check again.

## How joining chooses

A machine joins with the command **Settings**, **Machines**, **Add a
machine** gives ([Install](../../install/#joining-a-machine)). For the
roles **lake** and **lake-replica** the option `--disks` defaults to
`auto`. In this order:

1. `--disks none`: no data disk; RustFS uses the system disk. Refused on
   a pool's machine (`QD_JOIN_LAKE_DRIVES=xfs`).
2. The variable `QD_JOIN_LAKE_DRIVES=xfs` is set in the command's
   environment (a pool's machine): every blank disk a drive (or the ones
   named in `--disks DEV,DEV…`); no blank disk is a refusal, the system
   disk is never taken.
3. The machine already has drives labelled `qd-drive-<n>` (it joined
   before in the older layout): kept, the older layout.
4. `--disks auto`, the machine has never named a DRBD disk, and it has
   **two or more blank disks**: **refused**, before anything is written.
   The script names the blank disks and says how to choose: run it again
   with `--disks DEVICE` for the DRBD layout (the other disks are left
   alone), or with `QD_JOIN_LAKE_DRIVES=xfs` in the environment for the
   older layout. `--disks` naming several disks without that variable is
   refused the same way. A lake machine keeps **one** data disk; the older
   layout is never taken by surprise.
5. Otherwise the DRBD layout: `--disks auto` takes the **only** blank
   disk (none is a refusal), or `--disks DEVICE` names it.

A disk is **blank** when it is a whole disk of at least 1 GiB, writable,
with no file system, no partition table, no RAID, LVM or DRBD signature,
nothing built on it, not mounted and not used as swap. A disk that holds
anything is never formatted: named, it stops the script; found by `auto`,
it is left alone.

For the DRBD layout the join script also installs DRBD 9 (from the kit the
installation serves, with `dkms`, the running kernel's headers and
`arping` from the machine's own package mirror), but writes nothing on the
disk: once the machine is approved, its agent `qd-node` makes DRBD's
metadata on it and, on the lake's first machine, the file system
([The lake's copies](../copies/#how-a-disk-joins)).

## The choice is for good

- A DRBD machine's disk is recorded in `/etc/qd-node/qd-node.env`
  (`QD_LAKE_DRBD_DISK`); running the join again keeps it.
- An older-layout machine's drives are found again by their labels; RustFS
  refuses to start with one drive more or less, so no disk is added to it
  later.
- Nothing moves a lake from one layout to another. Changing layout means a
  new lake and moving the data, which the platform does not do today.

Choose the layout before the first lake machine joins. For a new
installation, give each lake machine exactly one blank data disk.

## Where next

- [The lake's copies](../copies/), to add a replica.
- [Capacity](../capacity/), to give the lake more room.
