---
title: The lake's copies
description: For whoever runs the installation, how the lake keeps a synchronous copy of its disk on a replica (DRBD), how to add a replica and take any lake machine out (the first one too), what happens when the machine holding the lake fails, how to switch the lake by hand, how to promote a replica by hand when the master is lost too, how its disk grows, and what a copy protects and what it does not.
sidebar:
  label: The lake's copies
---

**For** whoever runs the installation: you have an administrator's account
(`admin:ManageMachines`) and, to add a machine, a shell on a new server.
**At the end** the lake has a second copy of its data on another machine,
you know what happens when one machine fails and what to do, and you know
what a copy does not protect.

## How the lake keeps its data

The lake (RustFS) keeps its data on **one data disk** per lake machine.
The installation starts with **one lake machine** alone: it is enough, and
the lake is dumped with a checked copy before every update
([Backups and recovery](../backups/)).

A **replica** is optional. It is a second lake machine, with its own data
disk of the same size or bigger, that keeps a **synchronous copy** of the
first machine's disk (DRBD, protocol C): every write the lake confirms is
already on both disks. One machine **holds the lake** (RustFS runs there);
the other only keeps the copy. Clients never name a machine: they reach
the lake by its own name, `qd-lake`, which follows the machine holding it.

With two copies the **master breaks ties**: it holds no copy, but it
counts as a vote. Two of the three (two lake machines and the master)
must see each other for the lake to write:

- the machine holding the lake fails: the other one, with the master, has
  the majority and an up-to-date copy; it takes the lake within about a
  minute, with **no write lost**;
- the machine holding the lake is cut off from the others (a network
  fault): it loses the majority and **stops writing at once**, so the two
  sides never write different data; the other takes the lake;
- the failed machine comes back: it joins as the one keeping the copy,
  catches up with what changed while it was away, and stays so (the lake
  does not move back by itself).

A replica whose copy was **behind** (it was disconnected while the lake
wrote) never takes the lake: the lake then waits for the machine that has
the newest data.

## What a copy does not protect

**A copy is not a backup.** A deletion, a table overwritten by mistake or
a corrupted file reaches both copies at once. What protects against those
is the dump before every update and the off-server copies
([Backups and recovery](../backups/)). A replica protects against a lake
machine or its disk failing, and keeps the lake answering while one
machine is down.

Both lake machines and the master should not share one point of failure
(the same physical host, the same power, the same switch): if they do, a
single fault takes the lake.

## To add a replica

1. Prepare a server with **one data disk** that holds nothing (no
   partition, no file system), at least as big as the lake machine's.
2. In **Settings**, **Machines**, choose **Add a machine**, role
   **lake-replica**, and run the command it shows on the new server as
   root. It installs DRBD from the installation (no access to the
   internet is needed, only to the server's own package mirror for
   `dkms` and the kernel headers) and names the blank disk.
3. Approve the machine in **Machines**.

Within a minute the replica starts copying the whole lake. In
**Settings**, **Lake**, **The lake's copies** shows it with
**Copying: N %**; the lake keeps serving meanwhile. **You should see**,
once done, both machines **Up to date**, one **Holds the lake**, and the
line _The master breaks ties between the copies_.

## To take a machine out of the lake

Any lake machine can leave the lake, the first one included, as long as
the data keeps an up-to-date copy on another machine. In **Settings**,
**Lake**, **The lake's copies**, choose **Remove from the lake** on it and
confirm. It is offered:

- on a machine that answers, when it does not hold the lake and another
  copy is up to date (switch the lake first if it holds it, below);
- on a machine that has not answered for more than three minutes (lost,
  or cut off), only while **another machine holds the lake** with its copy
  up to date. Its last word is not believed: a lost machine that last said
  _Holds the lake_ may still hold it somewhere, so it is not taken out
  until another machine does.

Within a minute a machine that answers leaves: the other machines forget
it, and its disk is wiped (its signatures, and its blocks where the disk
can discard them). A silent machine is not there to wipe anything: it is
out of the lake once you retire it, and its disk still holds an old copy.
Do not connect it again as it is; wipe its disk or join it again as a new
machine.

Then retire the machine in **Machines**. A machine that still keeps a copy
is not retired: it is taken out of the lake first. Once the first lake
machine is retired, the replica is the lake's machine for the whole
installation; a machine joined later as `lake` or `lake-replica` is a new
copy of it.

To join a retired machine again, clear what its agent kept first, as root
on it: `systemctl stop qd-node`, then remove `/var/lib/qd-node` and
`/etc/qd-node/token` (and wipe its disk if it left while silent). Its old
certificate is no longer accepted, and the join gives it a new one.

The API is `POST /api/lake/drbd/nodes/{name}/remove` (`admin:ManageMachines`);
it answers 409 with `lake_drbd_primary` (it holds the lake),
`lake_drbd_no_peer_in_sync` (no other copy up to date),
`lake_drbd_no_peer_holds` (silent, and no other machine holds the lake up
to date) or `lake_drbd_not_active` (already leaving).

## A machine that does not answer

Each lake machine says how its copy is every minute. When a machine has
said nothing for more than three minutes, **The lake's copies** shows
_No word since …_ with the time of its last word and what it was then,
and its copy as _Unknown_: the page and the installation never take that
last word for what the machine is now (a lost machine's last word is often
_Holds the lake_). Nothing is switched, grown or taken out on it; the API
says the same (`stale: true`, `last_drbd_role`, `last_disk_state`,
`reported_at`).

## To switch the lake to the other machine

For planned work on the machine holding the lake (a reboot, a kernel
update), choose **Switch the lake** on it. It is offered only when the
other copy is up to date. Within a minute RustFS stops there and starts on
the other machine; the lake does not answer for about a minute and queries
in flight may fail and be retried. The machine you switched away from
keeps the copy and is free to reboot.

Every change is in the audit log: `lake:drbd:evict` (a switch),
`lake:drbd:node-removed` and `lake:drbd:node-removed-silent` (a machine
taken out, answering or silent), `lake:drbd:address` and
`lake:drbd:address-cleared`, and `lake:drbd:manual-promotion` or
`lake:drbd:manual-promotion-forced` (a promotion by hand, below, audited
when the core hears of it again).

## The lake's address

Without anything set, the lake's name `qd-lake` points at the machine
holding the lake and every machine is told again within a minute of a
switch. To make a switch take effect at once, give the lake **an address
of its own** under **The lake's address**: an unused IPv4 address of the
lake machines' network, with its prefix (`10.0.0.50/24`). The machine
holding the lake puts it on its network interface and announces it; the
other one does not answer on it.

That needs the lake machines on one network segment (layer 2), as on a
local network or libvirt. On a cloud network (AWS, Azure, GCP) an address
cannot be announced that way: put on each lake machine an executable
`/etc/qd-node/lake-address-hook`, which is run as `hook take 10.0.0.50/24`
and `hook release 10.0.0.50/24` and moves the address with the cloud's own
API (on AWS, a secondary private address reassigned to the machine's
network interface, or a route in the subnet's table). Without either, leave
the address empty: the name follows the lake within a minute.

## When the disk grows

Grow both lake machines' data disks (the cloud console, `lvextend`, a
bigger virtual disk). Within a minute each machine says its new size; once
every copy's disk is bigger, the lake grows to the smallest of them,
online: no stop, no copy. The space shows under **Space**.

The data disk holds the lake and 30 days of locked backups; each lake
machine's system disk holds the lake's dump before each update, twice
(see [The lake machines' disks](../install/#the-lake-machines-disks)):
grow it too when the data disk grows. `qd doctor` warns when the lake is
80 % full (`lake disk`) and when a lake machine has no room for the dump
(`lake backup room`).

## Kernel updates

DRBD is a kernel module, built on each lake machine and on the master by
DKMS when a new kernel is installed with its headers (the headers' package
is installed with DRBD so the system's updates bring them). If a kernel is
installed without DRBD's module built, **The lake's copies** warns
_has kernels with no DRBD module built_: do not reboot into it until its
headers are installed (`apt install linux-headers-<version>`), since that
machine would come up without its copy. Switch the lake away from a
machine before rebooting it.

## If the master and the lake's machine are lost together

With a replica the lake, and the backups bucket in it, survive on the
replica's disk. Alone, the replica has no quorum: it sees neither the other
copy nor the master, cannot tell them lost from a cut network, and does not
take the lake by itself. That is on purpose: if the machine holding the
lake still ran with the master beside it, both would write (a **split
brain**): the two copies would no longer connect, and one side's writes
would have to be thrown away by hand.

Once you are sure both are gone (powered off or destroyed, not only
unreachable from where you are), on the replica, as root:

```console
$ sudo qd-node lake promote
```

It works without the master. Before doing anything it checks that **no
other machine of the lake answers** (DRBD's connection, its port 7789, a
ping) and that **the copy here is up to date**, and refuses otherwise,
naming what it saw. It then explains the split-brain risk and asks you to
type the machine's name. It turns quorum off on this machine only and lets
the promoter take the lake: within about 20 seconds the disk is mounted,
RustFS started and the lake's address on it. It records what it did in
`/var/lib/qd-node/lake-drbd/promotions.log` (one JSON line: when, forced
or not, the copy's state, what it went past) and in the journal (tag
`qd-lake-drbd`); the core audits it once it hears from the machine again,
and **The lake's copies** shows it.

If it refuses and you are sure (a machine still answers ping but its lake
is gone, or the copy here is not up to date and nothing better is left),
run it with `--force`: it then asks you to type `force <machine>`. A copy
that is not up to date makes the lake go back in time.

Then put the master back from the recovery kit
([Backups and recovery](../backups/#put-the-installation-back-on-a-new-master)):
the kit names the lake's address, so the copies are read from the replica.
Once the new master answers, the installation applies the lake's layout
again within a minute: the master's tiebreaker joins and **quorum is back
to a majority** by itself, with nothing to undo by hand. The lost lake
machine can then be taken out of the lake and retired (above, _a machine
that does not answer_), or, if it comes back, it joins as the copy that is
behind: it is copied again from the machine holding the lake (about a
minute for 10 GB here) and stays its replica; switch the lake back to it
when you want.

Give the lake an address of its own (above) before writing the kit: the
kit names the lake's address, and without one that is the machine holding
the lake when the kit was written. Write the kit again after every switch
(`qd doctor` says when it is outdated).

Without a replica the lake's machine holds the only copy of the lake
bucket: see [Backups and recovery](../backups/#if-the-lake-machine-is-lost-too).

## If something goes wrong

| What you see | What to do |
|---|---|
| A replica stays at **Copying** for long | The whole lake is copied over the network; a big lake takes hours. Leave it. |
| _has no quorum_ on a machine | It sees neither the other copy nor the master: check its network. It does not write until it does. |
| _Two copies and no master to break ties_ | The installation does not know the master's address (`QD_CORE_ADDRESS`): tell whoever supports your installation. Until then no switch is automatic. |
| _has not answered since …_ or _No word since …_ | Its agent (`qd-node`) is down, the machine is off or it cannot reach the core: check the machine. If it is lost for good, take it out of the lake once another machine holds it, then retire it. |
| `qd-node lake promote` refuses: _is reachable_ | Another machine of the lake still answers: it may hold the lake. Power it off or make sure its lake is gone before using `--force`. |
| The lake does not answer and both lake machines are up | One of them may hold an old copy and is waiting for the newest: bring back the machine that held the lake last. |
