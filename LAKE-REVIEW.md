# Lake section: reviewer's sheet

Not part of the site. One line per concept stated in `guide/lake/` (es and
en say the same), with where it was checked. Paths are relative to the
workspace folder holding every repo; line numbers are those of each repo's
`local-dev` on 2026-12-11 (core 68605e0, sdk, rustfs 69fd6ce, orchestrator,
trino, grafana as checked out then). Confidence: **code** = read in the
code; **inferred** = follows from the code, not run; **lab** = observed in
a test recorded in AGENTS.md, not in our code.

## Layouts (`layouts`)

| Statement | Source | Confidence |
|---|---|---|
| Lake roles default to `--disks auto` | core-local-dev/infra/join/join.sh:43 | code |
| `QD_JOIN_LAKE_DRIVES=xfs` selects the older layout | core-local-dev/infra/join/join.sh:216 | code |
| Existing `qd-drive-<n>` labels are kept, older layout | core-local-dev/infra/join/join.sh:166-172, 229 | code |
| `auto` with several blank disks (or `--disks` naming several) and no `QD_JOIN_LAKE_DRIVES` → refused before anything is written, saying how to choose (`--disks DEVICE` or `QD_JOIN_LAKE_DRIVES=xfs`) (**resolved (a)**, core 2840905, as decision 0109 says) | core-local-dev/infra/join/join.sh `choose_lake_layout`; tools/verify/join_lake_disks.sh case (8) | code + test (loop devices) |
| Blank = whole disk ≥ 1 GiB, writable, no fs/ptable/signatures/holders, unmounted, not swap | core-local-dev/infra/join/join.sh:179-201 | code |
| DRBD disk recorded in `qd-node.env` (`QD_LAKE_DRBD`, `QD_LAKE_DRBD_DISK`, `QD_DRIVES=1`) | core-local-dev/infra/join/join.sh:429, 471 | code |
| A DRBD node is never a pool machine | core-local-dev/crates/auth-gateway/src/domain/lake_drbd.rs:168-170 | code |
| Dev VMs give the lake one 30 GB data disk and an 80 GB root by default (sdk ee34f76; before, four data disks, which hit point (a)) | sdk/infra/dev-vm/variables.tf:49, 62 | code |

## Buckets and stores (`buckets-and-stores`)

| Statement | Source | Confidence |
|---|---|---|
| Catalog kept in hidden `.rustfs-table/` inside `qd-lake`, not listable over S3 | AGENTS.md lake-replication tests (2026-12-09) | lab |
| `qd-lake` versioned on every lake, noncurrent versions 7 days and expired delete markers removed (`qd-noncurrent`), set again at every warehouse call (**resolved (c)**, user's ruling 2026-12-13) | rustfs/crates/lake-rustfs-admin/src/warehouse.rs `versioning_xml`, `lifecycle_xml`; replication.rs `lifecycle_days_xml` | code + local test (`tools/verify/rustfs_lake_versioning.sh`, RustFS 1.0.7, Trino 484) + VM |
| Maintain's deletions become delete markers, their data kept as noncurrent versions (space back after 7 days); DROP TABLE refused with or without versioning (RustFS 406) | rustfs/tools/verify/rustfs_lake_versioning.sh | local test |
| An object restored by copying an old version over it, or by deleting its delete marker | rustfs/tools/verify/rustfs_lake_versioning.sh | local test + VM |
| Stores versioned, noncurrent 1 day, re-applied at every call | rustfs/crates/lake-rustfs-admin/src/store.rs:5-17, 31 | code |
| Backups store under Object Lock COMPLIANCE, `QD_BACKUPS_LOCK_DAYS` (30) | rustfs/crates/lake-rustfs-admin/src/store.rs:10-13, 46, 62 | code |
| Loki 90 days | grafana/config/loki/loki.yml:68 | code |
| Mimir `MIMIR_RETENTION` (395 d) | grafana/config/mimir/mimir.yml:77-79 | code |
| The lake holds no audit archive nor rule-catalog backups (contradicts the old rustfs page and the core string `lake.replica.noMachine`) | core-local-dev/packages/feature-settings/src/locales/en.json:616; no such writer found in core, quality, sdk | inferred (absence) |

## Access (`access`)

| Statement | Source | Confidence |
|---|---|---|
| Roles that may reach the lake: trino-coordinator, trino-worker, lake, lake-replica, app | core-local-dev/crates/application/src/machines/lake.rs:35 | code |
| A pass is kept 5 s | core-local-dev/crates/application/src/machines/lake.rs:29 | code |
| Previous serial accepted 10 min after a renewal | core-local-dev/crates/infrastructure/src/machines/mod.rs:45, 316 | code |
| Gate keep-alive at most 5 min | rustfs/compose/lake-gate.sh:307 | code |
| Gate watcher gives up after 10 failures in a row | rustfs/compose/lake-gate.sh:74, 104 | code |
| Trino catalog socket 60 s; S3 connect 5 s / socket 30 s / 3 retries | orchestrator/modules/engine-trino/trino/etc/catalog/gold.properties:13, 26-28 (same in lake, lake_maint) | code |
| Lake proxy dial 5 s, response header 90 s, idle 30 s | orchestrator/modules/engine-trino/proxy/dynamic.yml:41-43; trino/proxy/dynamic.yml:41 | code |
| Console session checks (people client header, 12 h STS) | AGENTS.md "Lake console roles" (core 0f263f1, rustfs a1f27c4) | inferred from the merged change notes; not re-read line by line |

## Console (`console-and-permissions`)

| Statement | Source | Confidence |
|---|---|---|
| `readonly` ← UseConsole, `consoleAdmin` ← Administer; readonly reads no object | rustfs/module.yaml:53, 65-66 | code |
| Menu label is still "Lake console / Consola del lago" in code; the pages say **Lake / Lago** per the naming ruling | rustfs/module.yaml:93 | code (label to change) |
| Console route follows the main lake: on DRBD `qd-lake` at the lake's address (floating, else the holder), else the main lake machine (first `lake`, or first `lake-replica` with none); rewritten by the agent every minute (**resolved**, core 4d399db) | core-local-dev/crates/api/src/updater_v1_gates.rs `main_lake_gate`; sdk/crates/agent/src/service.rs `sync_gate_routes` | code + VM (see AGENTS.md, 2026-12-13) |

## Copies, DRBD (`copies`)

| Statement | Source | Confidence |
|---|---|---|
| Protocol C, `auto-promote no`, `on-no-quorum io-error`, `rr-conflict retry-connect` | core-local-dev/infra/lake/qd-lake-drbd:199-209 | code |
| Resync 200 MB/s, at least 20 MB/s | core-local-dev/infra/lake/qd-lake-drbd:212-214 | code |
| _Copying: N %_ only on the copy being written (its own peer device in SyncTarget/PausedSyncT/…); the holder stays _Up to date_ (core 4901500) | core-local-dev/crates/api/src/machines/lake_drbd.rs `sync_target_percent`; packages/feature-settings/src/lakeDrbd.ts `copyLine` | code + VM |
| _Remove from the lake_ is offered on a copy not complete yet (the API allows it: no data lost), with its own confirmation (core 4901500) | core-local-dev/packages/feature-settings/src/lakeDrbd.ts `incomplete`, `drbdConfirmBody` | code + VM |
| TCP 7789 | core-local-dev/infra/lake/qd-lake-drbd:81 | code |
| `--max-peers` set at create-md | core-local-dev/infra/lake/qd-lake-drbd:29, 402 | code |
| Node ids: replicas up to 30, tiebreaker 31 | core-local-dev/crates/auth-gateway/src/domain/lake_drbd.rs:24-26, 177 | code |
| Quorum majority only with two disks and the tiebreaker | core-local-dev/crates/auth-gateway/src/domain/lake_drbd.rs:149-156, 186; qd-lake-drbd:25-26 | code |
| Promoter starts mount, rustfs, address; reboot on failed demote | core-local-dev/infra/lake/qd-lake-drbd:258-297 | code |
| XFS label `qd-lake`, marker `.qd-lake-drbd` | core-local-dev/infra/lake/qd-lake-drbd:84, 409 | code |
| Leaving: wipe-md, blkdiscard | core-local-dev/infra/lake/qd-lake-drbd:430-435 | code |
| Online grow (`xfs_growfs`) | core-local-dev/infra/lake/qd-lake-drbd:634 | code |
| Gratuitous ARP ×3, or the hook (**To be confirmed**: hook untested on a cloud) | core-local-dev/infra/lake/qd-lake-drbd:74, 86, 682 | code |
| Tiebreaker address = `QD_CORE_ADDRESS`, else the master's machine address | core-local-dev/crates/api/src/machines/lake_drbd.rs:36 | code |
| Any machine may be taken out (first included); silent ones only while another holds the lake; audits `node-removed[-silent]`; 409 codes | core-local-dev/crates/application/src/machines/lake_drbd.rs:308-350; crates/api/src/machines/lake_drbd.rs:337, 377, 385 | code |
| A report older than 3 min is not believed | core-local-dev/crates/auth-gateway/src/domain/lake_drbd.rs:30, 77-92; application/src/machines/lake_drbd.rs:480-490 | code |
| The lake's name resolves to a fresh primary only | core-local-dev/crates/application/src/machines/lake_drbd.rs:221-249 | code |
| With the first machine retired, the first replica is the main lake machine | core-local-dev/crates/application/src/machines/lake_main.rs (change in 68605e0) | code |
| `qd-node lake promote [--force]`: checks, asks, records, audited `manual-promotion[-forced]` | core-local-dev/infra/lake/qd-lake-drbd:51-60, 478-559; crates/node-agent/src/main.rs:343-354; application/src/machines/lake_drbd.rs:410-417 | code |
| A machine still in the DRBD lake is not retired (`lake_drbd_in_lake`) | core-local-dev/crates/application/src/machines/lake_drbd.rs:357; lifecycle.rs:50 | code |

## Capacity (`capacity`)

| Statement | Source | Confidence |
|---|---|---|
| Alert expressions (used ratio and 30-day `predict_linear`), 80 % / 90 %, 1 h | grafana/config/grafana/provisioning/alerting/rules.yml:123, 157 | code |
| Pool join commands run the script with `QD_JOIN_LAKE_DRIVES=xfs` and `--name` (**resolved**, core 2840905) | core-local-dev/crates/application/src/machines/install_files.rs `join_command` | code + unit test |
| Pools card shown only once the lake moved into pools (superseded the older "only not on DRBD"); older pools wait `not_moved`; the copies card points to the move | core-wt-pools/packages/feature-settings/src/LakePage.tsx; crates/auth-gateway/src/domain/lake_topology.rs | code |
| Two alerts per lake disk, `lake_disk_filling` 80 % / `_critical` 85 %, 30 min, `rustfs_system_drive_*` by vm and drive | grafana-wt-pools/config/grafana/provisioning/alerting/rules.yml:181 | code; expression run against the VMs' Mimir |
| RustFS has its own rebalance (admin `/rustfs/admin/v3/rebalance/{start,status,stop}`, `rc admin rebalance`, console page), present in the 1.0.5 to 1.1.0 binaries; the adapter calls `pools/list`, `pools/decommission`, `pools/cancel`, the rebalance routes and (1.1.0) the pool maintenance routes | https://docs.rustfs.com/en/operations/scaling/data-rebalancing; rustfs/crates/lake-rustfs-admin/src/pools.rs | code + upstream docs |
| Waiting reason "the main lake machine must have joined with two drives or more" | core-local-dev/packages/feature-settings/src/locales/en.json:657 | code |
| Disk rule: data ≥ 1.25 × (lake + 30 days of locked backups); system (or `QD_BACKUP_DIR`'s disk) ≥ 10 GB + 2.2 × data **only without a replica** (with one, a copy is kept apart instead of the dump; user's ruling 2026-12-13); dev 30 GB / 80 GB (user's ruling 2026-12-12, "puedes tomar más espacio") | sdk/infra/dev-vm/variables.tf:38, 62-64; docs 94e5083 (install) | code + ruling |
| `qd doctor` `lake disk` (80 %, `QD_DOCTOR_LAKE_FULL_PERCENT`), `lake rollback point` (copy or dump; WARN while a copy is apart) and `lake backup room` (free < lake used × 1.1; _not needed_ with a copy) | sdk/crates/agent/src/lake_room.rs `doctor`, `rollback_finding` | code + unit tests |
| qd-node reports `backups_bytes` / `backups_free_bytes`; `GET /updater/v1/lake/drbd` answers `disks` | core-local-dev/crates/api/src/updater_v1_lake.rs:104; api/src/machines/lake_drbd.rs:110 | code |

## Pools (`pools`)

Worktrees of 2026-12-13 (branches `lake-pools-move` in core and rustfs,
`lake-pools-proxy` in trino and orchestrator, `lake-pools-pause` in
quality, `lake-pools-agent` in sdk, `lake-pools-alerts` in grafana; after
the merge, the same paths in each `local-dev`).

| Statement | Source | Confidence |
|---|---|---|
| A pool is exactly four distinct machines | core-wt-pools/crates/auth-gateway/src/domain/lake_move.rs:24; lake_topology.rs:101 | code + unit test |
| Advised size `LAKE_MOVE_ADVISE_BYTES`, default 4 TiB | core-wt-pools/crates/api/src/machines/lake_move.rs:35 | code |
| Move steps planned → replicating → frozen → switched → done; writes paused 10 s grace, at most 15 min | core-wt-pools/crates/application/src/machines/lake_move_drive.rs:1-31 | code + VM run |
| Site replication carries buckets, versions, locks, IAM; goes gate to gate on 443 (`peer` entry point 9100 on the module's network) | rustfs-wt-pools/crates/lake-rustfs-admin/src/lake_move.rs:38-40, 168; compose/lake-gate.sh:62-70 | code + lab (`tools/verify/rustfs_move.sh`) |
| Settle: rules re-applied, warehouse table-enabled, tables registered at the source's metadata | rustfs-wt-pools/crates/lake-rustfs-admin/src/lake_move_settle.rs:1-22 | code + lab |
| RustFS 1.0.7's hidden table catalog did not move with a decommission (every object of the table bucket refused until the catalog was made again); RustFS 1.1.0 moves it (the core's settle stays, a no-op then) | rustfs/tools/verify/rustfs_expand.sh (d), rustfs_move.sh (h) | lab (RustFS 1.0.7, 1.1.0) |
| A pool joins and leaves live (RustFS 1.1.0's pool maintenance and hot reload, through the adapter's `POST /pools/reload`): no running node restarts; the pools reach the nodes in the node agent's `lake/pools` file, outside the module's fingerprint; the gate's health check is RustFS's `/health/ready` | rustfs/crates/lake-rustfs-admin/src/pool_reload.rs; core crates/application/src/machines/lake_pool_reload.rs, crates/node-agent/src/role_files.rs | code + unit tests + lab (RustFS 1.1.0) |
| A pool leaving: inventory kept, writes paused, catalog re-registered on the pools left | core-wt-pools/crates/application/src/machines/lake_pool_handover.rs:30-39 | code + lab |
| Decommission needs twice the pool's use free on the others; `last` | core-wt-pools/crates/application/src/machines/lake_pool_out.rs:286-299 | code + unit test |
| Rebalance threshold 10 %; refusals `running`, `decommissioning`, `one_pool`, `even`, `not_moved` | core-wt-pools/crates/application/src/machines/lake_rebalance.rs:18, 46 | code + lab |
| `qd-lake` = first approved node of a pool not leaving; `qd-lake-n1…` per node | core-wt-pools/crates/application/src/machines/lake_move.rs:274; api/src/machines/role_values.rs:119 | code + VM run |
| Lake proxies spread over `qd-lake-n*`, health every 5 s, 3 attempts | trino-wt-pools/proxy/entrypoint.sh:61, 90; proxy/dynamic.yml:30 | code + lab (`tools/verify/lake_proxy_pools.sh`) |
| Quality: cuts and fires wait `lake_moving` while writes pause | quality-wt-pools/crates/quality/src/lake_pause.rs:16-19 | code |
| Agent: backup copy into the lake skipped while writes pause; doctor `lake move`, `lake pool leaving`, `lake pools` | sdk-wt-pools/crates/agent/src/offsite/lake.rs:310; lake_pools.rs:66 | code + unit test |
| Dev VMs: lake-p1…p4 all or none, 1 vCPU, one data disk | sdk-wt-pools/infra/dev-vm/variables.tf:59 | code |
| Role dump before an update on pool machines: each of the four dumps its own drive (~4 GB each on the dev VMs, ~4 min) | sdk updater engine/drain.rs; core node-agent role_backup.rs | VM run 2026-12-14 (throwaway 1.4.11) |
| The move on the dev VMs (one disk + DRBD copy → lake-p1…p4, 1 vCPU each): copied in ~10 min, writes paused 56 s at the switch, table counts equal after, old machines retired by hand | VM run 2026-12-14 | VM |
| Site replication's add answers after its buckets are made (up to minutes): the adapter waits 180 s and, when an add was cut short (sites joined, buckets missing), removes it and lets the core ask again | rustfs-wt-pools/crates/lake-rustfs-admin/src/lake_move.rs `start`, `missing_buckets` | code + unit tests + VM |
| The update's rollout counts a lake machine current on its own revision (role revision with its pools' values), as its role-state answer gives it | core-wt-pools/crates/application/src/updates/role_rollout.rs `rollout`; api/src/updater_v1_rollout.rs `looked_at` | code + unit test + VM |
| Second pool, rebalance, decommission | rustfs/tools/verify/rustfs_expand.sh, rustfs_move.sh (g), (h) | lab only (RustFS 1.1.0, Docker); not run on the VMs |

## Backups and the lake (`backups-and-the-lake`)

| Statement | Source | Confidence |
|---|---|---|
| States `in_sync` / `no_replica` decide the dump; on a DRBD lake the core answers `in_sync` when a copy can be kept apart | sdk/crates/updater/src/engine/replica.rs:29-44; core crates/application/src/machines/lake_sync.rs `replica_sync`, lake_drbd_rollback.rs `lake_rollback_point_now` | code |
| The copy kept apart: fresh, active, Secondary, UpToDate, connected to an UpToDate Primary holder, no part already, not evicted; freshest report then lowest node id | core crates/application/src/machines/lake_drbd_rollback.rs `rollback_candidate` | code + unit tests |
| Parts `aside` → `apart` → (`step_down` → `take` → `rejoin`); audits `lake:drbd:rollback-{aside,released,revert}`; migration 0053 | core lake_drbd_rollback.rs `set_aside`, `revert`, `follow_lake_rollback`; infra/lake/qd-lake-drbd `rollback_*` | code + unit tests + VM |
| The holder keeps quorum (2 of 3 votes) with the copy apart; the lake keeps answering | VM test 2026-12-13 (lake-2 disconnected by hand, lake-1 quorum yes) | VM |
| Agent: apart within 4 min else released and dumped (room checked); released at the end unless critical; revert before `restore_database`, 15 min | sdk/crates/updater/src/engine/lake.rs `keep`, `end`, `revert`; drain.rs, recover.rs | code + unit tests + VM |
| Dump timeout 2 h | sdk/crates/updater/src/policy.rs:82; engine/drain.rs:120 | code |
| Free space = size + 10 %, else "not enough free space for the dump" | core-local-dev/crates/node-agent/src/role_backup.rs:16, 228-232 | code |
| Dumps on the system disk unless `QD_BACKUP_DIR` (point (d): its room is now ruled, system disk ≥ 10 GB + 2.2 × data; still open: the dump's time past 2 h on a large lake) | core-local-dev/crates/node-agent/src/role_backup.rs; join.sh sets no `QD_BACKUP_DIR`; sdk/infra/dev-vm/variables.tf:62 | code + ruling |
| An update is refused before maintenance when the holder's dump would not fit (`not updated: no room for a role backup: …`) | sdk/crates/updater/src/engine/prepare.rs:152 | code; VM run 2026-12-12 (throwaway 1.4.18) |
| A DRBD secondary dumps an empty folder | AGENTS.md DRBD notes ("role backup on the copy holder dumps an empty folder") | inferred |

## Not verified here

- RustFS's own behaviour (hidden catalog, `readonly` reading nothing,
  decommission) comes from the lab tests recorded in AGENTS.md, not from
  our code.
- Failover timings (about a minute, ~20 s for a promotion by hand) come
  from the lab and VM runs recorded in AGENTS.md.
