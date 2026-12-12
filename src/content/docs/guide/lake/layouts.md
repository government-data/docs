---
title: The lake's layouts
description: The three ways a lake machine keeps its data (one disk, one disk with a DRBD replica, several drives with pools), how joining a machine chooses between them, and why the choice is for good.
sidebar:
  label: Layouts
---

**For** whoever prepares the lake's servers. **At the end** you know which
layout a lake machine will get before you run its join command, and what
each layout can and cannot do later.

## The three layouts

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
([Capacity](../capacity/#pools-in-the-older-layout)). This layout takes no
DRBD replica; a replica there is a lake of its own fed by bucket
replication ([Older lakes](../older-lakes/)).

There is also **no data disk at all** (`--disks none`): RustFS keeps its
data in a Docker volume on the machine's system disk. It is meant for
tests; that lake never grows in place and takes no DRBD replica.

| | One disk | One disk + replica | Several drives, pools |
|---|---|---|---|
| Data disks per lake machine | 1 | 1 on each | 2 to 32 (4 advised) |
| A disk fails | The lake stops; put it back from the last dump | The other machine's copy serves | RustFS's erasure coding covers some drives of a set |
| The lake machine fails | The lake stops until it is back | The replica takes the lake in about a minute, no write lost | The lake stops (an older bucket replica keeps a copy, see [Older lakes](../older-lakes/)) |
| Grows by | Growing the disk, online | Growing both disks, online | Adding a pool of new machines |
| Name clients use | `qd-lake` | `qd-lake`, follows the holder | The first lake machine's own name |
| Backed up before each update | Dumped on the machine | Dumped on each machine | Dumped on the machine, unless an older replica is in sync |

The DRBD layouts and pools **exclude each other**: a pool forms only when
the lake's first machine has two drives or more, which a DRBD machine
never has, and a machine that belongs to a pool never becomes a DRBD node.

## How joining chooses

A machine joins with the command **Settings**, **Machines**, **Add a
machine** gives ([Install](../../install/#joining-a-machine)). For the
roles **lake** and **lake-replica** the option `--disks` defaults to
`auto`. In this order:

1. `--disks none`: no data disk; RustFS uses the system disk.
2. The variable `QD_JOIN_LAKE_DRIVES=xfs` is set in the command's
   environment: the older layout, every blank disk a drive (or the ones
   named in `--disks DEV,DEV…`).
3. The machine already has drives labelled `qd-drive-<n>` (it joined
   before in the older layout): kept, the older layout.
4. `--disks auto`, the machine has never named a DRBD disk, and it has
   **two or more blank disks**: the older layout, each blank disk a drive,
   with no replica possible. The script says so in one line.
5. Otherwise the DRBD layout: `--disks auto` takes the **only** blank
   disk (none is a refusal), or `--disks DEVICE` names it.

:::caution[To be confirmed]
Step 4 is what the join script does today: with several blank disks and
`auto` it picks the older layout of drives and pools, which can take no
replica, and only prints a line saying so. The lake's DRBD decision says
`auto` should refuse when it finds several blank disks. Until this is
ruled, join a lake machine that has more than one blank disk with
`--disks /dev/<the disk>` to get the DRBD layout.
:::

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
