---
title: Lake pools
description: When and how the lake moves, once, from its machine (and its DRBD copies) into a pool of four machines; then how it grows by pools of four, evens them out with a rebalance and takes a pool out; what pauses, what is checked, and what each step shows.
sidebar:
  label: Pools
---

**For** whoever runs the lake once it outgrows a single machine. **At the
end** you know when to move the lake into pools, how the move goes, how to
add, even out and take out pools afterwards, and what to expect at each
step.

## Why and when

A lake starts on **one machine with one data disk**, optionally with a
[DRBD replica](../copies/), and grows by growing that disk
([Capacity](../capacity/#grow-the-disk)). A disk cannot grow for ever: past
a few terabytes a single machine is slow to copy, to dump and to replace.
From then on the lake grows by **pools**:

- A **pool** is **four machines with one data disk each**, joined with the
  role **lake**. RustFS spreads every object over the four disks with two
  parity drives (EC:2): any one machine of a pool may stop and the lake
  keeps reading and writing; with two stopped it still reads.
- The lake moves into its first pool **once**, from its machine (and its
  copies). After that it never goes back to DRBD and grows by adding pools
  of four.

**Settings**, **Lake**, **Move into pools** says how much the lake holds
against the size the move is advised at: **4 TiB** by default
(`LAKE_MOVE_ADVISE_BYTES`, in bytes, in the core's environment). Past it,
the card and `qd doctor`'s `lake move` line warn. The advice is only
advice: the move can be made earlier, and a lake may stay on its machine
for as long as its disk can grow.

## Before the move

:::caution[The data disk is formatted]
Joining a pool's machine formats the machine's data disk: everything on it is lost.
Only a blank whole disk is taken, never the system disk. Check first with
`lsblk -o NAME,SIZE,TYPE,FSTYPE,PTTYPE,MOUNTPOINT` and, with more than one
blank disk, name it with `--disks DEVICE`
([Before you join](../layouts/#before-you-join-the-data-disk-is-erased)).
:::

- **Four new servers**, each with a system disk and **one** blank data disk
  at least as large as what the lake holds now (each holds half the data
  with EC:2, but the lake keeps growing there). The system disk's rule is
  the same as any lake machine's ([The lake machines'
  disks](../../install/#the-lake-machines-disks)).
- The four reach each other on RustFS's port **9000** and the master and
  the other machines reach each on **443**; during the move the old lake
  machine and the pool's machines reach each other's gates on **443**
  ([Reference](../reference/#ports)).
- No update under way, no other move, no pool leaving.
- Time: the lake is copied while it serves; count the copy at the network's
  speed between the lake machine and the pool (about an hour per terabyte
  on 1 Gbit/s).

## To move the lake into a pool

1. In **Settings**, **Lake**, under **Move into pools**, choose **Move into
   a pool**.
2. Type the **Pool name** (lowercase letters, digits and hyphens; not
   `main`; kept for good) and the four **Machines**, separated by commas:
   the names the new servers will have (`lake-p1, lake-p2, lake-p3,
   lake-p4`). Choose **Start the move**.
3. **You should see** one join command per machine, each working once until
   the time it shows. Run each, as root, on the server of that name: it
   joins with the role **lake** and its one disk as the pool's drive
   (`QD_JOIN_LAKE_DRIVES=xfs`). The commands are shown once; **Join
   commands** on the card gives new ones for the machines not joined yet.
4. Approve the four machines in **Settings**, **Machines**.

The core then drives the move by itself, a step every few seconds; the card
shows each step, read again every 10 seconds:

| Card says | What happens |
|---|---|
| _Move into … asked …: waiting for its four machines to join and be approved_ | The pool forms beside the lake once all four are approved; nothing is copied yet |
| _Moving into … (since …): copying the lake while it serves_ | RustFS's site replication copies every bucket, every version, every object lock and the buckets' users and policies from the lake onto the pool. The lake serves as before. The core compares both sides' objects and bytes, bucket by bucket |
| _Moving into …: writes paused while the last objects and the tables arrive_ | Once both sides are equal, **writes pause**: the lake check answers new writes 503 `lake_paused`, cuts and scheduled runs wait (425 `lake_moving`), the master's backups skip their copy into the lake. After 10 seconds (writes under way end) both sides are compared again; every table's current metadata file must be on the pool; then the replication is removed, every table is registered in the pool's catalog at its metadata, and the buckets' rules are applied again (the backups' object lock, `qd-noncurrent`, versioning) |
| _The lake is …'s since …_ | `qd-lake` now names the pool: the lake proxies, Loki, Mimir and the backups reach the pool within a minute, and the old lake machines refuse every request. Writes go on |
| _The lake moved into … on …_ | Shown once the old lake machines are retired |

Reads never pause. Writes pause for the last comparison and the catalog,
usually under a minute (56 seconds on test machines of one CPU each); if both sides are not equal within **15
minutes** writes go on, the move goes back to copying and the card shows
why. A failed step is shown under the state (_Its last step failed, tried
again every few seconds: …_) and taken again.

5. When the card says _The lake is …'s since …_, retire the old lake
   machines (the first and its replica) in **Settings**, **Machines**. Their
   data is left on their disks; wipe them when you no longer want it.

**You should see** in `qd doctor` `lake move` PASS (_the lake is in pools
since its move into …_) and `lake pools` with the pool's use; in
**Settings**, **Lake**, the cards **The lake's pools** and **Rebalance**
instead of **The lake's copies**.

### To give the move up

Before the switch, **Give up the move** stops the copy: the replication is
removed, writes resume if they were paused, and the lake stays on its
machine exactly as it was. The pool's machines can then be retired; a new
move starts from the beginning. After the switch there is no way back.

Audited as `lake:move:started` and `lake:move:aborted` on
`lake/pool:<name>`.

## How clients reach a lake of pools

- `qd-lake` names one node of the pools (the first approved node, by name,
  of a pool not leaving). Loki, Mimir and the master's backups use it.
- Every serving node also gets a name of its own, `qd-lake-n1`,
  `qd-lake-n2` …, written into every machine's hosts. Each **lake proxy**
  beside Trino (on the master and on every worker) spreads its requests
  over those names, checks each gate's `/health` every 5 seconds
  (`QD_PROXY_HEALTH_EVERY`) and retries a failed request on another node
  (3 tries): a pool machine that stops costs Trino a few seconds, not its
  queries.
- A node of a pool keeps the same machine certificate and gate as any lake
  machine ([Access](../access/)).

## To add a pool

:::caution[The data disk is formatted]
Joining a pool's machine formats the machine's data disk: everything on it is lost.
Only a blank whole disk is taken, never the system disk. Check first with
`lsblk -o NAME,SIZE,TYPE,FSTYPE,PTTYPE,MOUNTPOINT` and, with more than one
blank disk, name it with `--disks DEVICE`
([Before you join](../layouts/#before-you-join-the-data-disk-is-erased)).
:::

When the pools fill (the `lake pools` doctor line, the
`lake_disk_filling` alert), add a pool:

1. In **Settings**, **Lake**, under **The lake's pools**, choose **Add a
   pool**.
2. Type the **Pool name** and its four **Machines** (`lake-q1, lake-q2,
   lake-q3, lake-q4`); choose **Get the commands**.
3. Run each command as root on its server; approve the four machines in
   **Settings**, **Machines**.

The pool joins the lake once its four machines are approved and every
earlier pool joined: its machines start RustFS with the new list of pools
and wait, and the core asks the lake to take the pool **live** (RustFS's
pool maintenance: every node checks the new list, then all switch to it at
once). No machine of the earlier pools restarts and the lake keeps serving;
requests may wait a few seconds at the switch. **You should see** the
pool _In the lake_ with its space. New objects then land mostly on the
pool with more room; objects already written stay where they are until a
rebalance.

A pool is exactly four machines of one disk each. A machine of a pool never
becomes a DRBD node.

## To rebalance

A new pool starts empty. **Rebalance** in **Settings**, **Lake** shows how
far apart the pools' used shares are. Once they differ by more than
**10 %**, **Start a rebalance** moves objects from the fuller pools until
each holds its share, while the lake serves; the card shows each pool's
status and what moved, read again every 10 seconds. **Stop the
rebalance** stops it; what moved stays where it went.

A rebalance is refused before the lake moved into pools (409
`not_moved`), while a pool decommissions, when the lake has one pool, or
when the pools are within the threshold. Audited as
`lake:rebalance:started` and `lake:rebalance:stopped` on `lake/pools`.

## To take a pool out

A pool can be taken out with its data kept, as long as another pool
stays (409 `last` otherwise):

1. **Decommission** on the pool's row: RustFS moves every object of the
   pool onto the other pools while the lake serves. It is refused unless
   the other pools have **twice** the pool's used space free (409
   `no_room`), and while a rebalance runs. The row shows objects and bytes
   moved and failed; **Cancel decommission** stops it (the pool serves
   again).
2. When the row says _Decommission complete_, **Remove from the lake**.
   This cannot be undone.
3. **Writes pause** while the pool leaves (the card says _The pool … is
   leaving the lake_): the core reads every table's metadata location
   first, asks the lake to take the pool out **live** (no machine
   restarts), then checks every table in the catalog of the pools left
   (registering again any that is missing) and applies the buckets' rules
   again. A minute or two; reads go on, `qd doctor` says `lake pool
   leaving`.
4. Retire the pool's four machines in **Settings**, **Machines**.

Audited as `lake:pool:decommission`, `lake:pool:decommission-canceled` and
`lake:pool:removed` on `lake/pool:<name>`.

## When a pool machine fails

| Case | What happens | Do |
|---|---|---|
| One machine of a pool stops | The pool reads and writes from the other three; the lake proxies leave its node out within seconds | Bring it back; RustFS heals what it missed |
| Two machines of a pool stop | The pool reads, its writes fail (no write quorum): cuts writing there fail | Bring one back first |
| The node `qd-lake` names stops | Trino goes on through its proxies (other nodes); Loki, Mimir and the backups wait until it is back | Bring it back, or retire it once its pool can lose it: the name then moves to the next node |
| A pool machine's disk is lost | As one machine stopped | Replace the disk and let RustFS heal, or decommission the pool |

## Limits

- The move is one way: no move back to DRBD.
- `qd-lake` follows the first approved node, not the healthiest: when that
  node is down, Loki, Mimir and the backups wait for it (the lake proxies
  do not). The DRBD floating address is not used once the lake is in pools.
- A pool is exactly four machines of one disk; other shapes are refused.
- Pools need RustFS 1.1.0 or later (its pool maintenance and live
  reload); every pool has the same width.
- The move, the pool's handover and the rebalance were verified on
  development machines (the move, four pool machines of 1 vCPU) and
  against RustFS 1.1.0 in a test (adding a second pool live, rebalance,
  decommission and removal live, restarting nodes one by one), not yet on
  production hardware.
