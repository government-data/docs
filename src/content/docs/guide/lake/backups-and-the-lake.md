---
title: Backups and the lake
description: "The two ways backups meet the lake: the lake's own data dumped on its machine before every update (when, where, how much room it needs, what it stops), and the master's backups copied into the lake."
sidebar:
  label: Backups and the lake
---

**For** whoever runs the installation's updates and recovery. **At the
end** you know what protects the lake's data, what the dump before an
update costs, and what the lake holds of the master's backups.

The lake meets backups in two opposite ways: the **lake's own data** is
dumped on the lake machine before each update, and the **master's
backups** are copied into the lake. The full backup guide is
[Backups and recovery](../../backups/).

## The lake's data: dumped before each update

The lake's data is the module `lake-rustfs`'s volume `rustfs-data`, marked
**critical**. The master's backup does not hold it: it is too big and it
lives on another machine. Before every update, once the master's own backup
is checked, the update agent asks the core whether the lake has a replica
**in sync**:

| The lake | Before an update |
|---|---|
| One disk, alone | Dumped on the lake machine |
| One disk with a DRBD replica | Dumped on **each** lake machine: a DRBD copy is not a backup, since a mistake reaches it at once |
| Older layout, no replica | Dumped on the lake machine |
| Older layout with a bucket-replicated replica in sync | Not dumped: the replica (whose objects are locked 30 days) is the backup |
| Older layout with a replica not in sync, or not known | The update is refused until it is |

The dump runs only before an update, never on the daily backup.

### How the dump runs

The core hands the request to every approved machine of the roles
**lake** and **lake-replica**; each one's `qd-node` asks every minute and:

1. measures the files of the volume (the lake machine's
   `/var/lib/qd-lake/drives`, the lake's file system included) and checks
   that this size **plus a tenth** is free where the dumps go; otherwise it
   fails, having stopped nothing;
2. **stops the lake module's running services** on that machine (RustFS,
   its gate and its adapter): **the lake does not answer** while the dump
   runs;
3. copies the volume to
   `/var/lib/qd-node/backups/lake-rustfs/<backup>/rustfs-data.tar`, reads it
   back to its end, and starts the services again;
4. reports to the core; the master's backup lists each machine's dump by
   machine and SHA-256.

Only the newest checked dump stays on the machine; the older one goes once
the new one is checked. The update waits until every machine reports,
**2 hours** at most by default: a dump not checked by then fails the
backup, and so the update, with nothing changed. On a DRBD replica nothing
is mounted, so its dump is an empty folder.

To put one back, on that machine, as root (the backup's name is the folder
under `/var/lib/qd-node/backups/lake-rustfs/`):

```console
$ sudo env QD_AGENT_DIR=/var/lib/qd-node qd-node restore lake-rustfs 20261210T160631637Z
lake-rustfs: 1 volume(s) restored from 20261210T160631637Z
```

A restore puts the whole lake back as it was at that dump: everything
written since (cuts, results, logs, metrics, the master's later copies in
the backups bucket) is lost from the lake.

### Room for the dump

The dumps go to `/var/lib/qd-node/backups` on the lake machine's **system
disk**, unless the machine's `qd-node` is given another folder
(`QD_BACKUP_DIR` in `/etc/qd-node/qd-node.env`), which the join script does
not set. That disk keeps the last checked dump and writes the next one
beside it, and any copy may come to hold the lake, so every lake machine's
system disk (or the disk `QD_BACKUP_DIR` names) is sized at least
**10 GB + 2.2 × its data disk**
([The lake machines' disks](../../install/#the-lake-machines-disks)).
At every update it needs free room of **the lake's data plus a tenth**,
and the time to copy it within two hours.

Before it breaks:

- `qd doctor`, on the master, warns (`lake backup room`) when a lake
  machine has less free room for the dump than the lake's data and a
  tenth, and (`lake disk`) when the lake is 80 % full.
- An update first checks the room the machine holding the lake reports, and is
  refused **before the master drains or stops anything** when the dump
  would not fit (`not updated: no room for a role backup: lake-1, which
  holds the lake, has … bytes free …`); it stays prepared and goes on once
  there is room.

:::caution[To be confirmed]
How long the dump takes is not bounded by its room: a lake of a few
terabytes stops for as long as the copy takes, and past two hours every
update fails. Whether a large lake should be protected otherwise before an
update (a snapshot, the replica) is not ruled yet.
:::

## The master's backups: kept in the lake

As soon as a lake machine is approved, the master's update agent keeps a
copy of every one of its backups in the lake, in the store
`qd-store-core-backups`, encrypted on the master before it leaves. The
copies travel through the gate's backups path, which a new master can use
before its core exists ([Access to the lake](../access/#the-backups-path)),
and are kept under a lock nobody can shorten
([Buckets and stores](../buckets-and-stores/#the-backups-buckets-lock)).
How many are kept, the key, the recovery kit and how to put the master back
from them: [Backups and recovery](../../backups/).

What that means for the lake's layout:

- **One lake machine.** A lost master is put back from the copies in the
  lake. A lost lake machine loses the lake and those copies, not the
  master's own backups. Losing **both** leaves nothing to restore from,
  unless a target outside the installation was added
  ([Backups and recovery](../../backups/#a-target-outside-the-installation-optional)).
- **With a DRBD replica.** The copies are on both disks: losing the master
  and the machine holding the lake together still leaves them on the
  replica ([Failure scenarios](../failure-scenarios/)).
- **The recovery kit names the lake's address.** Give the lake its own
  address before writing the kit
  ([The lake's copies](../copies/#to-set-the-lakes-address)); without one
  the kit names the machine that held the lake when it was written, and
  must be written again after every switch (`qd doctor` says when it is
  outdated).
