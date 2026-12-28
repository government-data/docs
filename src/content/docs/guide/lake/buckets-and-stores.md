---
title: Buckets and stores
description: Every bucket of the lake, the users that may reach each one, which buckets keep versions and for how long, the lock on the backups bucket, and how long logs and metrics are kept.
sidebar:
  label: Buckets and stores
---

**For** whoever reviews what the lake keeps and who can touch it. **At the
end** you know each bucket, the lake users that may reach it, and what
protects its objects from being overwritten or deleted.

## The warehouse, `qd-lake`

`qd-lake` is the installation's one **warehouse**: every Iceberg table of
the layers bronze, silver and gold ([Apache Iceberg](../../stack/iceberg/)).
The core asks the lake's adapter to make it once a lake machine answers
(and again every hour, changing nothing when it is there): first the bucket,
then its **table bucket**, RustFS's own Iceberg REST catalog for it.

The catalog is not a separate service nor a database of the platform: RustFS
keeps it inside the warehouse, in a hidden folder (`.rustfs-table/`) that an
S3 listing of the bucket does not show and no client may write directly.
It goes wherever the bucket's disk goes: on a DRBD lake both machines hold
it, since the whole disk is copied ([The lake's copies](../copies/)).

**Versions.** `qd-lake` is **versioned** on every lake: an object
overwritten or deleted keeps its earlier data as a **noncurrent version**
for **7 days** (lifecycle rule `qd-noncurrent`), and a delete marker left
with no version behind it is removed. The adapter sets both again each time
it is asked for the warehouse (every hour), on a new lake and on one made
before. Iceberg itself never overwrites a data file: each write adds files
and a new snapshot, and old snapshots are kept, so a past cut is still
readable as it was.

What that means:

- **Maintenance** (`maintain`) still deletes the files no snapshot reads;
  under versioning each becomes a delete marker and its data a noncurrent
  version, so the **space comes back 7 days later**, not at once.
- **The lake's size** in Grafana (Infraestructura, _Lago: espacio de los buckets_) and RustFS's
  usage count every version: during the week after a maintenance the lake
  looks bigger than its tables.
- The catalog (`.rustfs-table/`) is RustFS's own and is not affected; a
  table is still dropped by the platform's maintenance, never by `DROP
  TABLE` (RustFS refuses it, with or without versions).
- On an older lake fed by bucket replication the same rule was already
  set by that replication ([Older lakes](../older-lakes/)).

### To restore an object deleted or overwritten

Within 7 days, as root on the machine holding the lake, with the RustFS
client in the lake's container (its keys and certificate never leave it;
replace `lake-1` by that machine's name):

```console
$ sudo docker exec -it lake-rustfs-rustfs-1 sh
# T=/run/rustfs-tls; export HOME=/tmp/rc
# rc alias set qd https://lake-1:9000 "$RUSTFS_ACCESS_KEY" "$RUSTFS_SECRET_KEY" \
    --client-cert $T/rustfs_cert.pem --client-key $T/rustfs_key.pem --ca-bundle $T/client_ca.crt -q
# rc bucket version list qd/qd-lake/PATH/TO/OBJECT
# rc undo --dry-run qd/qd-lake/PATH/TO/OBJECT
# rc undo qd/qd-lake/PATH/TO/OBJECT
# rm -rf /tmp/rc; exit
```

`version list` shows each version and delete marker with its time; `undo`
removes the delete marker of a deleted object, or puts the previous
version back over an overwritten one (`--version-id ID` names another);
`--dry-run` shows what it would do. The history is kept: the version undone
stays a noncurrent version. Restoring a file Iceberg's maintenance removed
does not bring a table back by itself: a table goes back as a whole with
[a dump](../backups-and-the-lake/) or the copy kept apart during an update.
Ask whoever supports the installation before undoing more than one object.

## Module stores, `qd-store-<module>-<store>`

A module that declares it needs storage of its own gets a **store**: a
bucket named `qd-store-<module>-<store>` and one lake user limited to it.
The module's update agent makes the user's keys; the core asks the lake's
adapter to make the bucket and the user with them. Every store bucket:

- keeps **versions**, and removes a version **1 day** after it was replaced
  or deleted (lifecycle rule `qd-noncurrent`);
- has its versioning and lifecycle set again each time the store is asked
  for, so a rule an administrator took off comes back;
- is reached only by its own user, whose policy covers that bucket's
  objects alone: no other bucket, not the warehouse, no admin API.

| Store bucket | Module, store | Holds | Kept |
|---|---|---|---|
| `qd-store-observability-logs` | `observability`, `logs` | Loki's chunks and index | 90 days (Loki's compactor deletes older) |
| `qd-store-observability-metrics` | `observability`, `metrics` | Mimir's blocks | 395 days (`MIMIR_RETENTION` in the module's `.env`) |
| `qd-store-core-backups` | `core`, `backups` | The master's backups, encrypted | 14 copies and 30 days by default ([Backups and recovery](../../backups/)), each version locked 30 days |

### The backups bucket's lock

`qd-store-core-backups` is also under **S3 Object Lock in COMPLIANCE
mode**: every new version is kept `QD_BACKUPS_LOCK_DAYS` days (30 by
default; 0 turns the lock off) from when it is written. RustFS refuses, to
every principal, its root user and a console administrator included, to
delete a locked version, to shorten its retention, to suspend the bucket's
versioning, and to delete the bucket while it holds objects. The agent's
own retention deletes with a delete marker; the locked versions stay until
their date, then the 1-day expiry removes them. The lock is set again at
every call, so a default an administrator removed comes back within a day.
`qd doctor` shows it on its **lake backups** line.

The lake's gate lets the backups bucket through without asking the core
(a new master must read its copy back while the core is what it restores),
with a check of its own ([Access to the lake](../access/#the-backups-path)).

## Data buckets

A **data bucket** is a bucket of the lake that holds the entity's own data
files, which a files source of Quality may read in place
([Files as a source](../../connect-a-source/#files-as-a-source)). An
administrator manages them in Settings → Lake → **Data buckets**:

- The card **lists every bucket of the lake** but the internal ones
  (`qd-store-*`, backups, logs and metrics), each with its state: not
  marked (files sources do not offer it until it is), data bucket (files
  sources offer it; to keep datasets' tables there too, mark it for layers
  as well), or layers. `qd-lake` shows as the platform's layers bucket.
- **Mark** an existing bucket, or **Create and mark** a new one. Internal
  buckets (`qd-lake`, `qd-store-*`, every `qd-` name) are never data buckets.
- **Unmark** a bucket no source reads. A bucket a source reads cannot be
  unmarked: change or delete those sources first.
- A bucket a source asks for (saved, or declared by a configuration
  release) but not marked yet shows **pending**, naming who asks, with one
  button to mark or create it. Only an administrator marks.

Each mark, creation and unmark is audited (`lake:data-bucket:marked`,
`…:created`, `…:unmarked`). Quality reads a data bucket with keys that last
minutes and only **read and list** under the source's prefix; it never
writes there. The card shows each data bucket's **rotation** (its lifecycle
rules) read-only; edit them in the lake console. This is the way to rotate
a files source's raw files: uploaded files, kept in `qd-lake`, have no
rotation, because the adapter puts `qd-lake`'s rules back every hour.

![Settings, Lake, Data buckets: four data buckets marked for layers, each with its rotation, who reads it and its catalogs in Trino, Remove the mark on those no source reads, qd-lake as the platform's internal layers bucket, and Create a data bucket](../../../../assets/guide/lake/data-buckets-en.webp)

### Layers buckets

A data bucket an administrator marks **for layers** (Settings → Lake → Data
buckets, **Use for layers**) may also hold the tables of the datasets mapped
into it: their bronze, silver, the files' rejects and their gold, as tables
of the bucket's own table catalog, next to the files it holds. The bucket is
chosen when the table is mapped ([Where its layers
live](../../map-a-table/#where-its-layers-live)); `qd-lake`, the
platform's own, is the default, and is a layers bucket like any other: its
catalogs are named after it, as theirs are.

- Each layers bucket has its **own query-engine key**, made when it is
  marked and kept sealed by the core; no key reaches two buckets. Trino
  reads it through its own catalogs, `lake_<bucket>`, `lake_maint_<bucket>`
  and `gold_<bucket>` (`-` becomes `_`). `qd-lake`'s are `lake_qd_lake`,
  `lake_maint_qd_lake` and `gold_qd_lake`: **no catalog is unnamed**, and
  there is no catalog `lake` or `gold`. Buckets named `maint` or `maint-…`
  cannot hold layers (their catalogs would take another's name).
- **Every bucket is listed.** Settings → Lake shows each layers bucket
  (`qd-lake` included) with its three catalogs; the Quality console lists
  the catalogs of every layers bucket and, in each, the layer schemas of
  the datasets you may view and `quality_gold`; Analytics' SQL Lab lists
  every bucket's `gold_<bucket>`; the Infrastructure dashboard draws each
  bucket by name.
- **Naming its tables in SQL:** write the bucket's catalog
  (`"lake_datos_b"."clientes_silver"."clientes"`,
  `"lake_qd_lake"."detallado_silver"."detallado"`); the console completes
  table names with it. In SQL Lab a name without a catalog reads the
  catalog chosen above the editor (`gold_qd_lake` unless you choose
  another); `quality_gold`'s views are the same in every bucket's gold
  (each one reads every bucket's rows), so a dashboard query reads the
  same whichever is chosen. Analytics' own datasets need nothing: a
  configuration release's datasets keep writing neutral names
  (`"clientes_silver"."clientes"`), and Analytics reads each dataset's
  tables from the catalog Quality says its layers are in
  (`gold_<bucket>`, `gold_qd_lake` for `qd-lake`), when the release is
  imported and again within a minute once a dataset gets its bucket. A
  query that reads datasets of several buckets reads each table from its
  own; people's filters and masks apply as before, in every catalog.
- **After an update from 1.4.x**, where `qd-lake`'s catalogs were `lake`,
  `lake_maint` and `gold`: the update renames them, no data moves, and
  Analytics' datasets are rewritten at once, and so is what people saved
  there by hand: SQL Lab's saved queries and open tabs (their SQL and their
  catalog), the datasets they made and their charts' own SQL expressions.
  Each table named with `gold.`, `lake.` or `lake_maint.` is read from the
  catalog of the bucket it lives in (`"gold_datos_b".clientes_silver.…`,
  `"gold_qd_lake".quality_gold.…`); text in quotes, comments and Jinja tags
  is left as written, and doing it again changes nothing. The module's log
  names what changed by kind and number (`saved_query 12`, `chart 40`),
  never a statement or a value. A statement kept outside Analytics (a
  script, a report of your own) is changed by hand to the bucket's catalog
  (`gold_qd_lake.`, `lake_qd_lake.` for `qd-lake`).
- **Versioning** is always on.
- **Lifecycle:** marking is refused while a rule of the bucket expires or
  moves **current** objects (the rules are named); rules on noncurrent
  versions are kept. A rule on current objects added later in the lake
  console is **taken off** at the next hourly round and audited
  (`lake:data-bucket:lifecycle-stripped`). RustFS does not apply
  lifecycle to a table bucket's tables anyway; the rule is refused so that
  nobody counts on it, and because it would delete the tables' files.
- A layers bucket holding tables **cannot be unmarked**; once its datasets
  are deleted it can, and its key is removed.
- The tables' old snapshots and unreferenced files are cleaned by Quality's
  maintenance job, as in `qd-lake`; RustFS's own table maintenance is
  not used (with 1.0.7 its jobs did not complete).

Marking for layers is audited (`lake:data-bucket:layers`).

## The lake's users

| User | Made by | May reach |
|---|---|---|
| RustFS's root user | The core makes its keys once per lake and hands them to each approved lake machine | Everything. Used only by the adapter to make its own admin user |
| `qd-lake-admin` | The adapter, from the root keys (the same on every restart) | Every action in `qd-lake` and `qd-store-*`, and RustFS's admin API: what the core asks through the adapter |
| Query engine | The adapter, with keys the query modules' agents issued | Objects and catalog of `qd-lake` only: Trino's coordinator and workers |
| STS issuer | The adapter, with keys issued by the platform | Objects and catalog of `qd-lake`, as a ceiling: the core asks it for credentials that last minutes and are narrowed to what one job may touch |
| A layers bucket's engine user | The adapter, with the key the core made when the bucket was marked for layers | Objects and table catalog of that one bucket: Trino, through `lake_<bucket>`, `lake_maint_<bucket>`, `gold_<bucket>` |
| A store's user | The adapter, with keys the module's agent issued | Its own store bucket only |
| People, in the console | RustFS, at their sign-in with the core | Bucket names only, or everything for lake administrators ([Console and permissions](../console-and-permissions/)) |

Handing the root keys to a lake machine is audited (`install:lake` or
`install:lake-replica` on `lake/pool:main`); no key is ever logged or shown.
A replica of a DRBD lake gets the same root keys as the first machine: it
is the same lake on a copy of the same disk.

## What the lake does not keep

The installation's PostgreSQL databases (the core's, Quality's, the
Orchestrator's, Analytics'), Dolt's rule catalog, the audit log and
Monitoring's (Grafana's) database are on the master. They reach the lake only inside the
master's encrypted backups ([Backups and the lake](../backups-and-the-lake/)).
