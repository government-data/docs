---
title: Lake reference
description: Settings → Lake field by field, the lake's API, audit actions, alert rules, qd doctor's lake lines, ports, files and systemd units.
sidebar:
  label: Reference
---

**For** looking things up. Each concept is explained on its own page of
[this section](../).

## Settings, Lake

Reading the page and acting on it need `admin:ManageMachines`.

| Card | Shown | What it holds |
|---|---|---|
| **The main lake** | Always | Whether the main lake's adapter answers, and its drives online and offline; **Ask again** |
| **The lake's copies** | Once a lake machine runs DRBD | One row per lake machine: **Machine** (the lake's first machine or a replica), **Role** (_Holds the lake_, _Keeps a copy_, _Not running DRBD_, _Handing the lake over_, _Leaving the lake_, _Out of the lake_, _No word since …_), **Copy** (_Up to date_, _Copying: N %_ on the copy being written only, _Not complete yet_, _Behind_, _Not said_, _Unknown_), **Space**; actions **Switch the lake** and **Remove from the lake** (also on a copy not complete yet, with its own warning); **The lake's address** with **Save the address**; the tiebreaker's line; a line saying a lake on DRBD grows by its disk, then moves into pools; warnings (kernels without DRBD's module, no quorum, silent for more than three minutes, two copies and no tiebreaker, a promotion by hand) |
| **Move into pools** | Before the move, and while a move or a pool leaving is shown | The lake's size against the size the move is advised at (`LAKE_MOVE_ADVISE_BYTES`, 4 TiB by default); **Move into a pool** (**Pool name**, four **Machines**, **Start the move**, then a join command per machine); the move's state, its last step and error; **Join commands** while its machines are awaited; **Give up the move** before the switch; a pool leaving, with writes paused ([Lake pools](../pools/)) |
| **The lake's pools** | Once the lake moved into pools | **Pool**, **Machines**, **Drives each**, **State**, **Space (raw)** (used of total); **Add a pool** (four machines), **Join commands**, **Decommission**, **Cancel decommission**, **Remove from the lake** |
| **Rebalance** | Once the lake moved into pools | How far apart the pools' used shares are against the 10 % threshold, or why a rebalance waits; each pool's status and what moved; **Start a rebalance**, **Stop the rebalance** |
| **The replica**, **The replication** | Older lakes not on DRBD | See [Older lakes](../older-lakes/) |

Each row of **The lake's copies** carries, in the API, `rollback`: the
machine's part in an update's rollback point (`aside` asked apart, `apart`
kept apart, `step_down`, `take`, `rejoin` while the lake is put back from
it; none outside an update).

## API

Under the platform's `/api`, with a session holding `admin:ManageMachines`:

| Call | What it does |
|---|---|
| `GET /lake/main/state` | The main lake's answer |
| `GET /lake/drbd` | The DRBD nodes, their last reports (a report older than three minutes marked `stale`, with `last_drbd_role`, `last_disk_state`, `reported_at`), the address, the tiebreaker |
| `PUT /lake/drbd/address` | Set or clear the lake's own address (422 if not IPv4 with a prefix) |
| `POST /lake/drbd/nodes/{name}/evict` | Switch the lake away from that machine (409 when it does not hold the lake or no other copy is up to date) |
| `POST /lake/drbd/nodes/{name}/remove` | Take any lake machine out of the lake (409 when it holds the lake, is already leaving, no other copy is up to date, or, silent, no other machine holds the lake up to date) |
| `GET /lake/pools` | The pools and what the lake says of them |
| `POST /lake/pools/{name}/decommission`, `/cancel`, `/remove` | A pool's decommission and removal |
| `POST /machines/join-tokens` | With `{role: lake, pool, nodes}`, a pool's join commands |
| `GET /lake/move` | The newest move (aborted or not), the lake's size, the size the move is advised at, a pool leaving |
| `POST /lake/move` | With `{pool, nodes}` (four distinct names), plan the move's pool (409 `moving`, `moved`, `no_lake`) |
| `POST /lake/move/abort` | Give the move up before the switch (409 `not_abortable`) |
| `GET /lake/rebalance`, `POST /lake/rebalance/start`, `/stop` | The rebalance, and why it would wait (`running`, `decommissioning`, `one_pool`, `even`; 409 `not_moved` before the move) |
| `GET /lake/replica/state` | The older replica's answer |

The update agent, with the master's certificate, under `/updater/v1`
(feature `lake-rollback-point`):

| Call | What it does |
|---|---|
| `GET /updater/v1/lake/drbd` | The master's part of the DRBD lake, each lake machine's disks, and `rollback_point`: how an update would keep the lake now (`{path: none}`, `{path: dump, why}`, `{path: replica, machine, state}`) |
| `POST /updater/v1/lake/drbd/rollback` | `{id, action}`, `action` one of `set_aside`, `read`, `release`, `revert`: an update's rollback point ([A copy kept apart](../backups-and-the-lake/#a-copy-kept-apart-instead-of-the-dump)); answers as `rollback_point`, its `state` one of `asked`, `apart`, `lost`, `reverting`, `reverted`, `released` |
| `GET /updater/v1/modules/lake-rustfs/replica` | `in_sync` when a copy up to date can be kept apart (the lake is then not dumped), `no_replica` otherwise |

Refusals worth knowing: `lake_drbd_primary`, `lake_drbd_no_peer_in_sync`,
`lake_drbd_no_peer_holds`, `lake_drbd_not_primary`, `lake_drbd_not_active`,
and on retiring a machine `lake_drbd_in_lake` (still a DRBD node) and
`lake_pool_in_lake` (its pool still in the lake). A pool's decommission
answers `no_room` (the other pools have less than twice its use free),
`last`, `rebalancing`; its removal `not_complete`, `lake_pool_leaving`
(another pool is leaving now). While the lake's writes pause the lake check
answers new writes 503 `lake_paused`.

## Audit actions

| Action | On | When |
|---|---|---|
| `lake:drbd:evict` | `machine/<name>` | A person switched the lake away from that machine |
| `lake:drbd:node-removed`, `lake:drbd:node-removed-silent` | `machine/<name>` | A person took a machine out of the lake (answering, or silent) |
| `lake:drbd:manual-promotion`, `lake:drbd:manual-promotion-forced` | `machine/<name>` | A copy was made the lake by hand with `qd-node lake promote` (`--force`), audited by no one when the core hears of it |
| `lake:drbd:address`, `lake:drbd:address-cleared` | `lake/drbd` | The lake's address set or cleared |
| `lake:drbd:rollback-aside`, `lake:drbd:rollback-released`, `lake:drbd:rollback-revert` | `machine/<name>` | An update kept that machine's copy apart, let it reconnect, or put the lake back from it |
| `lake:pool:decommission`, `lake:pool:decommission-canceled`, `lake:pool:removed` | `lake/pool:<name>` | A pool's decommission started, canceled; the pool removed |
| `lake:move:started`, `lake:move:aborted` | `lake/pool:<name>` | A person asked the move into that pool, or gave it up |
| `lake:rebalance:started`, `lake:rebalance:stopped` | `lake/pools` | A person started or stopped a rebalance |
| `lake:warehouse:made`, `lake:warehouse:failed:<step>` | `lake/pool:main/<warehouse>` | The warehouse made, or a step failed (`source_versioning`, `source_lifecycle` among the steps) |
| `lake:store`, `lake:store-failed` | `lake/<lake>/store/<bucket>` | A module's store made (or not), for its agent |
| `install:lake`, `install:lake-replica` | `lake/pool:main`, `lake/replica` | A lake's root keys handed to a machine (never the keys) |
| `lake:certificate`, `lake:gate`, `lake:unnamed` (event `certificate_refused`) | the machine | The lake check refused a machine, a non-gate asker, or a request naming no machine |
| `lake:replication:configured`, `lake:replication:failed:<step>` | `lake/replica/<warehouse>` | Older lakes: bucket replication set up, or a step failed |

## Alert rules

| Rule | Watches |
|---|---|
| `lake_pool_filling`, `lake_pool_filling_critical` | The lake over 80 % (90 %) used and full within 30 days at the last 30 days' rate, for an hour ([Capacity](../capacity/#when-the-lake-fills)) |
| `lake_disk_filling`, `lake_disk_filling_critical` | One lake disk over 80 % (85 %) used, for 30 minutes; in a lake of pools each pool machine's disk |
| `machine_silent` | A machine that stopped sending metrics, a lake machine included |
| `disk_low`, `disk_critical`, `disk_filling` | Every machine's disks, the lake machine's system disk (where a dump goes) included |
| `cut_failed` | A cut failed, with the engine's message (a lake error among them) |
| `certificate_expiring`, `node_certificate_low` | Machine certificates close to their end |

Every rule's first action: [Logs and alerts](../../logs-and-alerts/).

## `qd doctor`'s lake lines

| Line | Says |
|---|---|
| **lake disk** | How full the lake's file system is (WARN at 80 %, `QD_DOCTOR_LAKE_FULL_PERCENT`) |
| **lake rollback point** | How the next update keeps the lake: a copy kept apart (no dump) or a dump, and why; WARN while a copy is kept apart |
| **lake backup room** | When the lake would be dumped: whether every lake machine has room for the dump (WARN when not); _not needed_ with a copy to keep apart |
| **lake backups** | How many whole copies of the master's backups are in the lake, the newest, the key that opens them, and the bucket's object lock (WARN without it) |
| **recovery kit** | Whether a kit was written, whether it still matches (the lake's address, the agent's certificate) |
| **off-host backups** | Before a lake machine is approved: the backups are on the master only |
| **lake move** | The lake's size against the size the move into pools is advised at (WARN past it), a move under way, or the old lake machines still to retire |
| **lake pool leaving** | A pool leaving the lake: writes paused until its catalog is made again |
| **lake pools** | Each pool's use; WARN at the lake-full threshold (`QD_DOCTOR_LAKE_FULL_PERCENT`, 80 %) |

## Ports

| Port | On | Between |
|---|---|---|
| 443/tcp | Each lake machine (the gate) | Every machine of the installation → the lake; mutual TLS |
| 7789/tcp | Each lake machine and the master | DRBD, every node with every other (a DRBD lake with a replica; the master only then) |
| 9000/tcp | Each lake machine | RustFS: loopback only; between the machines of the pools (the move's replication goes gate to gate on 443) |
| 9100/tcp | The older lake's source machine, loopback | Its bucket replication proxy |
| 9020, 9021, 4318 | Inside the lake module's own Docker network | The adapter, its backups check, RustFS's metrics to the gate; never published |
| 127.0.0.1:9465 | Each joined machine | `qd-node`'s metrics, for the machine's Alloy |
| 127.0.0.1:9000 | Inside Trino's container | Trino → its lake proxy, plain HTTP |

## Files

On a lake machine:

| Path | What |
|---|---|
| `/etc/qd-node/qd-node.env` | `QD_LAKE_DRBD`, `QD_LAKE_DRBD_DISK` (the DRBD disk), `QD_DRIVES`, `QD_DRIVES_DIR`; optional `QD_BACKUP_DIR` |
| `/usr/local/sbin/qd-lake-drbd` | The host tool `qd-node` runs as root (its SHA-256 the core's) |
| `/etc/drbd.d/qd-lake.res` | The resource, written again every minute from the core's layout: do not edit |
| `/etc/drbd-reactor.d/qd-lake.toml` | The promoter's configuration |
| `/etc/modules-load.d/qd-lake.conf` | Loads DRBD at boot |
| `/etc/qd-node/lake-address-hook` | Optional: moves the lake's address on a cloud |
| `/var/lib/qd-lake/drives/1` | The lake's file system, mounted on the machine holding the lake (older layout: `/var/lib/qd-lake/drives/<n>`, one per drive) |
| `/var/lib/qd-node/lake-drbd/` | The tool's state (prepared, the address taken, the size grown for) and `promotions.log`, one JSON line per promotion by hand |
| `/var/lib/qd-node/machine-copies/lake-rustfs/` | The lake module's copy of the machine's certificate, with `revoked-serials` and `revoked-before` |
| `/var/lib/qd-node/backups/lake-rustfs/<backup>/` | The dump before the last update that dumped the lake |

On the master:

| Path | What |
|---|---|
| `/var/lib/government-data/lake-drbd/` | What the agent leaves for the tiebreaker: the tool, the kit, the arguments, the last status |
| `/etc/government-data/offsite/lake.toml` | The backups' target in the lake (0600) |

## Systemd units

| Unit | Where | What |
|---|---|---|
| `qd-node.service` | Each joined machine | The machine's agent: applies the lake's layout every minute and reports |
| `drbd@qd-lake.target` | Lake machines, master | Brings the resource up at boot |
| `drbd-reactor.service` | Lake machines with a disk | The promoter |
| `qd-lake-mount.service`, `qd-lake-rustfs.service`, `qd-lake-address.service` | Lake machines with a disk | Started by the promoter on the machine that holds the lake, in that order |
| `qd-lake-tiebreaker.path`, `.timer`, `.service` | The master | Run the tool for the tiebreaker when the agent's arguments change, and every 10 minutes |
