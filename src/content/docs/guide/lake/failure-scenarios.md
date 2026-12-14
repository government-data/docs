---
title: When the lake fails
description: A runbook for the lake's failures, case by case (a lake machine lost with or without a replica, a network partition, a copy behind, the master lost, the master and the lake's holder lost together, a failure during an update, a full disk, a certificate renewal, a kernel without DRBD, Trino against a dead lake), with what happens, what you see and what to do.
sidebar:
  label: Failure scenarios
---

**For** whoever is on call for the installation. **At the end** you can
tell from what you see which case you are in and what to do.

The concepts behind each case are on their own pages:
[the lake's copies](../copies/), [access](../access/),
[backups and the lake](../backups-and-the-lake/).

## Where to look

- **Settings**, **Lake**: _The main lake_ (whether it answers, drives
  online and offline) and, on a DRBD lake, _The lake's copies_ (each
  machine's role, copy, space, and warnings); once in pools, _The lake's
  pools_ and _Move into pools_ (a pool leaving, writes paused).
- **Settings**, **Machines**: each machine's state and when it was last
  heard from.
- The alerts, in Monitoring and by mail ([Logs and alerts](../../logs-and-alerts/)):
  `machine_silent`, `cut_failed`, `lake_pool_filling`, `lake_disk_filling`,
  `disk_low`.
- The audit log: `certificate_refused` with `lake:certificate` names a
  machine the lake refused.
- On a lake machine, as root: `drbdadm status qd-lake`,
  `journalctl -u qd-node`, `docker ps` for the `lake-rustfs` project.

## Case by case

| Case | What happens | What you see | What to do |
|---|---|---|---|
| **A lake machine is lost, no replica** | RustFS is gone: every query reading or writing the lake fails within about a minute, Analytics' charts fail, Loki and Mimir keep what they cannot upload in their local logs, the master's backups are not copied | `machine_silent`; `cut_failed` for every cut; _The main lake could not be reached_ | Bring the machine back: its disk holds the lake. If its data disk is lost, the lake's data is lost: the dumps before updates are on the same machine. Ask whoever supports the installation; cuts can be run again from the sources, earlier cuts cannot |
| **The machine holding the lake is lost, with a replica** | The replica, up to date and with the master's vote, takes the lake in about a minute, no write lost; queries in flight fail | The replica **Holds the lake**; the lost machine _No word since …_, its copy _Unknown_ | Nothing urgent. Bring the machine back: it rejoins as a copy and catches up. If it is lost for good, take it out of the lake (it is offered once another machine holds the lake) and retire it; then add a new replica ([The lake's copies](../copies/#to-take-a-machine-out-of-the-lake)) |
| **A network partition** | A lake machine that sees neither the other copy nor the master loses quorum and stops writing (its writes fail); the side with two votes keeps or takes the lake | _has no quorum_ on that machine | Fix the network. The cut-off machine rejoins as a copy and catches up; it never wrote anything the others lack |
| **The copy that is left is behind** | The machine holding the lake failed while the other copy was disconnected or still copying: that copy is never promoted; the lake waits | The copy shows **Behind** or **Copying**; nothing **Holds the lake** | Bring back the machine that held the lake last: it has the newest data. Forcing the stale copy to take the lake (`qd-node lake promote --force`) loses what it missed: only if that machine is gone for good |
| **Two copies and no tiebreaker** | The core does not know the master's address: quorum and the promoter are off; a failure is not taken over automatically | _Two copies and no master to break ties_ | Tell whoever supports the installation (`QD_CORE_ADDRESS`). Until then, switch the lake by hand if the holder fails |
| **The master is lost, the lake is intact** | The gate cannot ask the core, so nothing reaches the lake but the backups path; with a replica, the two lake machines still have quorum | The whole platform is down | Put the master back from the recovery kit ([Backups and recovery](../../backups/#put-the-installation-back-on-a-new-master)); the lake machines are left as they are |
| **The master and the machine holding the lake are lost together, with a replica** | The replica sees neither the other copy nor the master: it has one vote of three, cannot tell them lost from cut off, and does not take the lake | The replica is up, nothing holds the lake | Once you are sure both are gone (powered off or destroyed, not only unreachable), on the replica `sudo qd-node lake promote` ([The lake's copies](../copies/#to-promote-a-replica-by-hand)): within about 20 seconds it holds the lake. Then put the master back from the kit; once it answers, the layout is applied again and quorum comes back to a majority |
| **The master and the lake machine are lost together, no replica** | Both the installation and its copies are lost | Nothing answers | Restore from a target outside the installation, if one was added ([Backups and recovery](../../backups/#if-the-lake-machine-is-lost-too)) |
| **An object of the lake deleted or overwritten by mistake** | The copies follow at once (a copy is not a backup); the object's earlier data is kept 7 days as a version | A cut or a chart fails reading a file that is gone | Within 7 days undo it with the RustFS client ([Buckets and stores](../buckets-and-stores/#to-restore-an-object-deleted-or-overwritten)); later, only a dump or the master's backups |
| **The lake's disk is full** | RustFS refuses writes: cuts fail; reads still work | `lake_pool_filling` first, then `cut_failed` | Grow the disk of every lake machine, or add a pool in the older layout ([Capacity](../capacity/)) |
| **The machine holding the lake fails during an update** | A copy is kept apart for the update: it is behind and is not promoted by itself; the lake waits, the update fails and goes back | Nothing **Holds the lake**; the copy kept apart **Behind**; `qd doctor`'s `lake rollback point` WARN | Bring the holder back: the copy reconnects and catches up. If the holder is lost for good, `sudo qd-node lake promote --force` on the copy puts the lake back as it was before the update (what the update wrote is lost) |
| **An update ends critical with a copy kept apart** | The copy stays apart as it was before the update; the lake runs on the holder | `qd status`'s `lake:` and `why:`; the outcome's _Lake: the copy on … is still kept apart_ | Fix the cause, then `qd restore`: the database is restored, then the copy takes the lake back before the other modules start ([Backups and the lake](../backups-and-the-lake/#a-copy-kept-apart-instead-of-the-dump)) |
| **The lake machine's system disk is short for the dump** | Only when the lake is dumped (no copy up to date to keep apart). The update is refused before the master drains or stops anything; nothing changed (a machine short later, at the dump itself, fails it the same way) | `qd doctor`'s `lake backup room` beforehand; the update's outcome: _not updated: no room for a role backup: …_ (or, at the dump, _not enough free space for the dump_) | Free room on, or grow, the lake machine's system disk to 10 GB + 2.2 × its data disk ([Backups and the lake](../backups-and-the-lake/#room-for-the-dump)) |
| **A certificate is renewed** | Normal, every 8 hours: the previous certificate still passes for 10 minutes while the gate and proxies reload the new one | Nothing; if a reload keeps failing, the container restarts itself after 10 tries | If `certificate_refused` with `lake:certificate` keeps coming for one machine, look at its lake proxy's or gate's health and logs ([Access](../access/#certificate-renewals)) |
| **A kernel without DRBD's module** | A lake machine rebooted into it comes up without DRBD: no copy there; if it held the lake, the replica takes it (or, alone, the lake stops) | _has kernels with no DRBD module built_ before the reboot | Install that kernel's headers so DKMS builds the module (`apt install linux-headers-<version>`), then reboot again; switch the lake away before rebooting a holder |
| **Trino against a dead lake** | Its catalog calls fail after 60 seconds without an answer, its file reads after 30 seconds and 3 retries | `cut_failed` with _The engine said:_ a lake error | Fix the lake; run the cut again by hand or wait for its schedule ([Access](../access/#when-the-lake-stops-answering)) |
| **The move into pools fails before the switch** | The lake stays on its machine and serves; writes resume if they were paused (at most 15 minutes) | The move's card: _Its last step failed …_ | Fix the cause (a pool machine down, the network between the gates); the step is taken again. Or **Give up the move**: nothing changed ([Lake pools](../pools/#to-give-the-move-up)) |
| **One or two machines of a pool stop** | One: the pool reads and writes from the other three. Two: it reads, its writes fail | `machine_silent`; with two, `cut_failed` | Bring them back; RustFS heals what they missed ([Lake pools](../pools/#when-a-pool-machine-fails)) |
| **A pool's disks fill** | RustFS writes to the pools with room; a full pool takes no more | `lake_disk_filling`, `qd doctor`'s `lake pools` | Add a pool of four, then rebalance ([Lake pools](../pools/#to-add-a-pool)) |

After a failover the lake console follows the lake: within about a minute
it opens on the machine that holds it now ([Console and
permissions](../console-and-permissions/#where-the-console-is-reached)).
