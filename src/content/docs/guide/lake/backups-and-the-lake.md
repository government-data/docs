---
title: Backups and the lake
description: "The two ways backups meet the lake: the lake's own data before every update (a DRBD copy kept apart as the rollback point, or a dump on its machine: when, where, how much room it needs, what it stops), and the master's backups copied into the lake."
sidebar:
  label: Backups and the lake
---

**For** whoever runs the installation's updates and recovery. **At the
end** you know what protects the lake's data during an update, what the
dump before an update costs when there is no copy to keep apart, and what
the lake holds of the master's backups.

The lake meets backups in two opposite ways: the **lake's own data** is
kept (a copy set apart, or a dump) before each update, and the
**master's backups** are copied into the lake. The full backup guide is
[Backups and recovery](../../backups/).

## The lake's data before each update

The lake's data is the module `lake-rustfs`'s volume `rustfs-data`, marked
**critical**. The master's backup does not hold it: it is too big and it
lives on another machine. Before every update, once nothing runs, the
update agent asks the core how the lake is kept for that update:

| The lake | Before an update |
|---|---|
| One disk, alone | Dumped on the lake machine |
| One disk with a DRBD replica, another copy **up to date** and connected | **Not dumped**: one copy is kept apart (disconnected) for the whole update, as its rollback point, and catches up after it ([below](#a-copy-kept-apart-instead-of-the-dump)) |
| One disk with a DRBD replica, no other copy up to date (down, copying, behind) | Dumped on **each** lake machine, as with one disk |
| Older layout, no replica | Dumped on the lake machine |
| Older layout with a bucket-replicated replica in sync | Not dumped: the replica (whose objects are locked 30 days) is the backup |
| Older layout with a replica not in sync, or not known | The update is refused until it is |

Neither runs on the daily backup, only before an update. The update's
outcome ends with a line saying which path the lake took (_Lake: the copy
on lake-2 was kept apart during the update and reconnected after it_, or
_Lake: dumped on the machine holding it before the update (why)_), shown on
the **Updates** page, in its e-mail and by `qd status` (`lake:`).

### A copy kept apart instead of the dump

With two lake machines under DRBD, the copy that does not hold the lake is
already a whole copy of it. Instead of stopping the lake to dump it, the
update freezes that copy:

1. **Before the backup**, the core picks the copy: a lake machine that
   reported in the last three minutes, does not hold the lake, has its copy
   **up to date** and is connected to the machine that holds it, up to date
   itself (the most recently heard first). It is audited as
   `lake:drbd:rollback-aside` on that machine.
2. Within a minute that machine's `qd-node` stops its promoter
   (`drbd-reactor`) and disconnects its copy. The machine holding the lake
   keeps **two votes of three** (itself and the master's tiebreaker), so
   the lake **keeps answering**: nothing stops, nothing is copied. The
   agent waits for the copy to say it is apart (four minutes at most), then
   takes the master's backup.
3. The update goes on. Everything written to the lake from then on (the
   new version's work, logs, metrics, the master's backup copied to the
   lake) reaches the holder only.
4. **When the update ends** (updated, failed, or gone back to the previous
   version on the same database) the copy reconnects (audited
   `lake:drbd:rollback-released`) and DRBD copies over only the blocks
   written meanwhile; **The lake's copies** shows it **Copying** for a
   moment, then **Up to date**.
5. **When the backup is restored** (the previous version did not answer
   either), the lake goes back with the database. The databases are
   restored first, with every module stopped; then the core alone starts
   on its restored database (which records the copy kept apart) and the
   agent hands it the modules and the registry token, so every lake
   machine reports again. Once the machine holding the lake has reported,
   it steps down, the copy kept apart takes the lake (audited
   `lake:drbd:rollback-revert`), and once it serves, the old holder
   reconnects, drops what it wrote since and copies back from it. The
   agent then points every module's `qd-lake` at the copy's address, and
   only then do the other modules start. Everything written to the lake during
   the update is lost, as with any restore.
6. **When the update goes critical**, the copy stays apart as it was
   before the update; [`qd restore`](../../stack/agent/#qd-restore-backup)
   restores the databases and puts the lake back from it the same way.

When the copy does not go apart in time, or the core finds no copy up to
date, the agent releases it and dumps the lake instead, after checking the
room for that dump ([below](#room-for-the-dump)).

While the copy is apart the lake has **one** connected copy: if the machine
holding it fails during the update, the copy kept apart is behind and is
not promoted by itself; the lake waits ([Failure
scenarios](../failure-scenarios/)). Losing the master during the update
also stops the lake (one vote of three). A copy kept apart that reboots
during the update reconnects by itself; from then on the update has no
rollback point for the lake, and a restore ends **critical** with the lake
as the new version left it.

### How the dump runs

When the lake is dumped, the core hands the request to every approved
machine of the roles **lake** and **lake-replica**; each one's `qd-node`
asks every minute and:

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

Only a lake that is dumped needs this room: a lake of one machine, or one
whose replica is down or behind at the update. The dumps go to
`/var/lib/qd-node/backups` on the lake machine's **system disk**, unless
the machine's `qd-node` is given another folder (`QD_BACKUP_DIR` in
`/etc/qd-node/qd-node.env`), which the join script does not set. That disk
keeps the last checked dump and writes the next one beside it, so a lake
machine without a replica has its system disk (or the disk
`QD_BACKUP_DIR` names) sized at least **10 GB + 2.2 × its data disk**
([Capacity](../capacity/#size-the-disks)). At every such update it needs
free room of **the lake's data plus a tenth**, and the time to copy it
within two hours.

Before it breaks:

- `qd doctor`, on the master, says how the next update keeps the lake
  (`lake rollback point`), and warns (`lake backup room`) when the lake
  would be dumped and a lake machine has less free room for the dump than
  the lake's data and a tenth; with a copy up to date it says the room is
  **not needed**. `lake disk` warns when the lake is 80 % full.
- An update first checks the room the machine holding the lake reports, and is
  refused **before the master drains or stops anything** when the dump
  would not fit (`not updated: no room for a role backup: lake-1, which
  holds the lake, has … bytes free …`); it stays prepared and goes on once
  there is room. It is not refused for room when a copy up to date is to
  be kept apart instead. If that copy then does not go apart, the room is
  checked again before the dump, and a dump that does not fit fails the
  update with nothing changed.

:::note
How long the dump takes is not bounded by its room: a lake of a few
terabytes alone on one machine stops for as long as the copy takes, and
past two hours every update fails. A DRBD replica avoids both: the copy
kept apart costs no stop and no copy, only the catch-up after the update.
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
