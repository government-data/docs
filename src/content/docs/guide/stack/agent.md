---
title: The installation's agent (qd)
description: The program on the installation's server that installs and updates every module from signed versions, backing up first and going back by itself if an update fails.
sidebar:
  label: The agent (qd)
---

**Where it runs:** on the core's server, as a system service, outside the
containers it manages.

## What it does

`qd` is the installation's agent. It installs, configures and updates the
platform and its modules, and nothing else may change them:

- **enrol**: when the installation is set up, it makes the installation's
  own private key, which never leaves the server, and a certificate
  request. Once that request is signed, the certificate is the
  installation's identity towards the versions published in AWS (see
  [Updates from AWS](../aws/)).
- **install** the platform for the first time.
- **check** and **update**: it reads the signed version index, and when a
  new version is due for this installation, it applies it.
- **add** and **remove** modules, from their manifests.

## Its commands

On the core's server, as root, `qd` (the short name of
`government-data-agent`) is the agent's command line. `qd --help` lists every
command. The examples show what each one prints; names, addresses and
identifiers are made up, and `…` stands for what is cut out.

```console
$ sudo qd --version
government-data-agent 0.25.2
```

Run by any other user, a command stops before doing anything and says so,
with exit status 2 (only `qd version`, `qd code show` and `qd --help` run
for anyone):

```console
$ qd status
error: qd runs as root (it reads the installation's keys and certificates and drives Docker): run it as root: sudo qd status
```

`qd version` prints the same line. The agent replaces itself with the one
each platform version carries (see [The agent and `qd-node` update
themselves](#the-agent-and-qd-node-update-themselves)), so its version
follows the platform's.

### See how the installation is

#### `qd status`

What is installed (the platform's version and its modules), the update's
phase and its last outcome, and an install in progress. Exit status 1 when
nothing is installed.

```console
$ sudo qd status
version:  1.4.0
agent:    0.25.2 (replaced itself at 2026-12-09T15:02:11Z, from 0.25.1)
phase:    idle
modules:
  core 1.4.0
  docs 0.7.0
  lake-rustfs 0.8.0
  observability 0.1.0
  orchestrator 0.2.0
  engine-trino 0.1.4
  bi-superset 0.2.0
  quality 1.4.0
  query-trino 0.2.1
```

When the last update did not end **Updated**, `why:` says what failed: the
module and service, and then the last lines of each container that failed
(see [When an update fails](#when-an-update-fails)).

With the lake under DRBD, `lake:` says how the update under way keeps the
lake (`the copy on lake-2 is kept apart (update-1.5.0-…)`, `dumped (…)`),
and after an update that ended **Updated**, how it kept it (see [The
lake's data before each
update](../../lake/backups-and-the-lake/#the-lakes-data-before-each-update)).

`agent:` is the agent's own version, and when it replaced itself, from
which one. Below it, `a release's agent is on trial` while a new agent's
first start is not over, and `the release's agent X did not take over: …`
when one was put back (see [If the new one does not
start](#if-the-new-one-does-not-start)).

When the publisher withdrew the installed version or its support ended,
`support:` says so with the version to update to, and `urgent:` names an
offered version that does not wait for the window (see [Withdrawn,
unsupported and urgent versions](#withdrawn-unsupported-and-urgent-versions)):

```console
support:  WARN 1.4.1 was withdrawn by its publisher: loses rows on a reload; update to 1.4.2 (qd update)
urgent:   1.4.2 does not wait for the window (automatic mode)
```

#### `qd doctor`

Checks what the installation needs: the domain and the machine name
resolve, the web's and the internal certificates, the core answering its
module's installed version (a platform version that changes only other
modules leaves the core's as it was), every module's health, whether
the installed version is still supported, and the server's own patches.
A check that fails says `FAIL` and how to put it right; `support` says
`WARN` when the publisher withdrew the installed version or its support
ended, with the version to update to (as the service read the index at
its last check, at most an hour ago); `docker`, `reboot` and `security
updates` say `WARN`, for the server's IT (its operating system updates are
IT's), when Docker is outside the supported versions, the server needs a
reboot or has security updates waiting (see [Security
updates](../../security-updates/)). `clock` compares each joined
machine's clock with the master's, as the core measured it when the
machine last reported (machines offline or silent for over five minutes
are left out): `WARN` past 2 s, or when a machine's time service (or the
master's own, `timedatectl`) says it is not synchronised, `FAIL` past
30 s; it names each machine off, the worst first, and whether it is
behind or ahead (the lake refuses Iceberg tables written by a clock a
minute off: check that machine's `chrony` or `systemd-timesyncd`). With the lake under DRBD, `lake disk`
says `WARN` when the lake is 80 % full (`QD_DOCTOR_LAKE_FULL_PERCENT` sets
another threshold), `lake rollback point` how the next update keeps the
lake (a copy up to date kept apart, or a dump; `WARN` while a copy is kept
apart), and `lake backup room`, when the lake would be dumped, `WARN` when
a lake machine has less room for the lake's role backup than it needs
(see [The lake machines' disks](../../install/#the-lake-machines-disks)). For the lake's pools
([Lake pools](../../lake/pools/)): `lake move` says `WARN` once the lake
holds more than the size the move into pools is advised at, and where a
move stands while one runs; `lake pool leaving` says `WARN` while a pool
leaves the lake (the lake's writes pause until its tables are registered
again); `lake pools` gives each pool's space once the lake moved, `WARN`
from the same 80 %. For the backups: `lake backups` and `off-host backups`
say how fresh the newest copy at each target is, `recovery kit` whether a
kit was written and still reaches the copies. Changes nothing; exit
status 1 when a check fails (a `WARN` does not).

```console
$ sudo qd doctor
PASS  domain: datos.example.org resolves
PASS  machine name: servidor-1 resolves
PASS  web certificate: the installation's CA: browsers need that CA trusted (ca.crt), the machines and modules trust it already
PASS  internal certificate: in place (qd renew renews it when due)
PASS  enrolment certificate: 364 days left; renewed by the agent at two thirds of its life
PASS  core: answers 1.4.0, the installed version
PASS  modules: every module healthy
PASS  clock: 2 machine(s) within 40 ms of the master
PASS  docker: Docker Engine 29.10.0, Compose 5.8.0
PASS  reboot: none pending
WARN  security updates: 3 OS security update(s) waiting, for IT to apply (managed by your IT's process, not by Government Data)
PASS  support: 1.4.0 is supported until 2027-06-30
```

#### `qd check [--download]`

Checks the way to the published versions end to end: credentials, the
signed index, the image registry and one report. With `--download`, also
downloads each package of the offered version and checks its fingerprint.
Installs nothing; the first step that fails ends it with `check FAIL` and
why.

```console
$ sudo qd check
settings        /etc/government-data/agent.toml
index           index/stable.json, sequence 12, 3 versions, signature verified with the pinned key
offer           none newer than 1.4.0
registry        123456789012.dkr.ecr.us-east-1.amazonaws.com (temporary credential received)
report          reports/qd-01m93q39sv1nbhh1y9ae5gvc05/20261205T150000Z-check-1.4.0.json
check           PASS
```

#### `qd config`

Reads and checks the agent's own settings (`/etc/government-data/agent.toml`).

```console
$ sudo qd config
installation: qd-01m93q39sv1nbhh1y9ae5gvc05
channel:      Stable
region:       us-east-1
bucket:       example-releases
state file:   /var/lib/government-data/updater/state.json
```

#### `qd origin show|check|set|revert`

The release origin, where the installation takes its versions from: the
bucket, region, registry and index key in use, a move the publisher
announced (the service probes it and follows it by itself), one that
failed, and the way back. `set` and `revert` are refused while the
service runs. See [The release origin and moving it](../../release-origin/).

### Give access

#### `qd admin-link EMAIL [--force]`

Prints, in this terminal only, a one-time link to choose a password: for
the first administrator, or for an administrator locked out. `--force`
issues a new link for an account that already chose its password. When
outgoing mail is set up, the link is also sent by e-mail.

```console
$ sudo qd admin-link ana@example.org
administrator created, pending: choose the password at
https://datos.example.org/activate#…

$ sudo qd admin-link ana@example.org
the account already chose its password: --force issues a link to choose another

$ sudo qd admin-link ana@example.org --force
choose the password at
https://datos.example.org/reset-password#…
```

### Update

#### `qd update [--wait]`

Asks for an update now, as **Update now** in the application does: the
service starts it at its next round, whatever the mode and window set in
**Settings**, **Updates**. `--wait` waits and says how it ended:
`updated`, `rolled_back` (it went back to the previous version), or
`nothing newer to install`. Exit status 1 if it did not update.

```console
$ sudo qd update --wait
update requested (8f0c2a1e-…): the agent starts it at its next round
updated 1.5.0 (from 1.4.0)
```

#### `qd restore [BACKUP]`

The way out of a **critical** update. If the new version does not answer,
the agent goes back to the previous one; if that does not answer either,
it restores the backup taken before updating; if even that fails, it
stops every module, the update is `critical` and nothing more happens by
itself. `qd status` then says why and names this command.

Once the cause is fixed (`qd status`'s `why:` and
`journalctl -u government-data-agent` tell it), stop the service, run
`qd restore`, and start the service again. It puts the previous version's
modules back and restores the backup recorded with the update: each
database is dropped and made again from its dump, so nothing the newer
version created in it is left, then the modules' volumes and keys; then
it starts every module and checks them. Before dropping anything it reads
every dump back whole; a backup that does not read back changes nothing.
When a lake copy was kept apart for the update, the lake goes back from
that copy after the databases are restored and before any other module
starts, with the core alone running (see [A copy kept apart instead of the
dump](../../lake/backups-and-the-lake/#a-copy-kept-apart-instead-of-the-dump)).
`BACKUP` restores another backup instead, by its name under
`/var/lib/government-data/backups/`. It refuses unless the update is
critical, and while the service runs. Exit status 1 unless it ended
restored; it can be run again.

```console
$ sudo qd status
version:  1.4.0
phase:    critical (to 1.5.0)
last:     Critical 1.5.0 (from 1.4.0) at 2026-12-09T03:30:12+00:00
why:      the new version did not answer: …; restoring the backup did not work either (…)
backup:   /var/lib/government-data/backups/20261209T032257456Z
action:   every module is stopped and a person is needed. Once the cause (see `last` and the agent's journal) is fixed: systemctl stop government-data-agent && qd restore && systemctl start government-data-agent
          (qd restore BACKUP restores another backup of /var/lib/government-data/backups)
…
$ sudo systemctl stop government-data-agent
$ sudo qd restore
restored: a person retried the restore after it went critical. The backup taken before updating (/var/lib/government-data/backups/20261209T032257456Z) was restored and 1.4.0 is back.
start the service again: systemctl start government-data-agent
$ sudo systemctl start government-data-agent
```

#### `qd postgres [drop-old]`

Which Docker volume holds PostgreSQL's data and, after an update that
moved PostgreSQL to a new major (see [A new PostgreSQL
major](#a-new-postgresql-major)), the old major's volume kept untouched:
how many days it has been kept, and how the last upgrade ended.
`drop-old` removes the kept volumes (and one left by an update that went
back), never the one in use; it refuses while an update is under way,
because going back may need them. Nothing removes them by itself: remove
them once the new major has run long enough for you, and the disk they
take is not needed.

```console
$ sudo qd postgres
in use:   core_pgdata_pg17 (PostgreSQL 17) since 2027-03-02T03:14:09+00:00
kept:     core_pgdata (PostgreSQL 16) for 21 days
last:     Switched at 2027-03-02T03:14:09+00:00: PostgreSQL 16 → 17 by dump and reload in 4 min 12 s: 6 databases, 182 tables, 2104387 rows and 96 sequences checked equal; …
drop:     qd postgres drop-old removes the kept and left volumes
$ sudo qd postgres drop-old
removed core_pgdata (PostgreSQL 16)
```

### Back up

What a backup holds, how to keep every backup off the server and how to
restore on a new server are in [Backups and recovery](../../backups/).

#### `qd backup [now]`, `status`, `list`, `verify NAME|latest`, `check`

A backup now, as the one before an update, then its copies: to the
installation's lake (made by itself once a lake machine is approved) and
to the entity's own target if one is set; while the service runs, the
service takes it at its next round. `status` shows the targets, the key's
id, the recovery kit and which backups are copied where; `list` the copies
at a target; `verify` reads one back and checks it; `check` lists a target and writes,
reads and deletes a probe there. `--from lake|remote` chooses the target.

#### `qd backup kit --out FILE`, `qd backup kit import FILE`

The recovery kit: the backup key, the lake bucket's keys, the lake
machine's name and address, the installation's CA and the agent's
certificate. A new master needs it to reach and read the copies; keep it
off the servers. `qd doctor` warns until one is written and when it is
outdated. `install.sh --restore-from` imports it.

#### `qd backup remote set|check`, `qd backup key show|import`

A target outside the installation the entity adds (an S3-compatible
bucket, its access key's secret read from standard input), and the key the
copies are encrypted with.

#### `qd restore --from-remote NAME|latest`

Puts a copy back on this installed server, the service stopped: the copy
read back and checked, every database, volume, key and installation file
restored, the machine and the agent signed again by the restored CA, the
modules started. A new master is restored by `install.sh --restore-from
KIT` instead (`--stage`, `--databases` and `--finish` are its steps).

### The organisation's configuration

#### `qd config init OWNER/REPO [--replace]`

Names the repository whose configuration releases this installation
takes. Another one only with `--replace`.

```console
$ sudo qd config init example-org/government-data-config-example
repository  example-org/government-data-config-example
```

#### `qd config apply ARCHIVE --sums SHA256SUMS [--dry-run] [--yes]`

Applies a configuration release downloaded from that repository
(`--sha256 HEX` in place of `--sums`): checks its checksum, its repository
and its files, shows the changes and asks to confirm (`--yes` in
scripts). The catalog gets it as a draft a steward approves (straight to
main on an empty catalog; [To approve a configuration
release](../../rules-to-main/#to-approve-a-configuration-release)), and
its dashboards are imported once it is approved. `--dry-run` only checks and shows the changes. Refused while an
update is in progress.

```console
$ sudo qd config apply configuration-0.1.0.tar.gz --sums SHA256SUMS --dry-run
repository  example-org/government-data-config-example
version     0.1.0
tag         v0.1.0
commit      cc07d3b41d3ce8ec811aad1d0dc8952adc8815db
sha256      539f3cd2ce224b1e9978ba83603a3b208a11a58d08a2ea022c38a1754e0a0372
files       135
dry run     checked
changes     clientes_juridicas/CliIdActivo.yaml
campaign    campana-inicial: made as a draft once on main (unless one has its name)
schedule    asesores-semanal: made once on main (unless already made)
schedule    clientes-naturales-semanal: made once on main (unless already made)
```

#### `qd config status [--json]`

The repository and the last configuration release applied: where it is,
its tag and commit, who applied it, `main`'s commit and how many of the
dashboards' objects were imported into which module. `--json` prints the
whole record as JSON (every imported object's UUID included). A release
whose draft waits says `applied, waiting for a steward` until it is
approved; the catalog's releases waiting (`pending`) are listed with
their conflicts and the next command for each (`pending` in `--json`).

```console
$ sudo qd config status
repository  example-org/government-data-config-example
release     0.1.0 done
main        b9699rgbd6f2luamvbrlce2ji8j58f9c
dashboards  26 objects (dashboards, charts and datasets) imported into bi-superset
source      v0.1.0 (commit 73ee62085558), archive sha256 795459eb90cb
applied by  ana
received    1 release(s): 0.1.0
```

#### `qd config approve VERSION [--yes]`

Approves a waiting release's draft onto `main` (platform 1.4.3 or later),
as a steward does through quality's API, with the agent's certificate: no
platform account needed. Shows the release's datasets and conflicts and
asks (`--yes` in scripts); refused while a conflict is open, and when the
catalog refuses it (not waiting, `main` changed meanwhile, the draft no
longer compiles). Audited under the agent's machine with the user who ran
`sudo`. Exits 0 when approved, 1 otherwise. [To approve a configuration
release](../../rules-to-main/#on-the-master-sudo-qd-config-approve).

```console
$ sudo qd config approve 0.1.3 --yes
approved    0.1.3 main nkucanef2ou5k25mathm7mkj3b5p2ikl
next        the agent imports its dashboards at its next round (`qd config status`)
```

#### `qd config resolve VERSION DATASET/FILE --keep release|local`

Chooses one conflict of a waiting release (`DATASET/FILE` as `qd config
status` lists it): the release's file or this installation's (`main`'s).

#### `qd config discard VERSION [--yes]`

Discards a waiting release's draft (asks unless `--yes`). A discarded
version is not taken again; a new version is.

### Seed

A configuration release may carry a seed (the repository's `seed/`
folder): the structure its mappings read (databases, tables, and columns
with the entity's SQL Server types), created in a SQL Server in **steps**,
as migrations. The seed writes no rows: it creates the tables the
configuration expects to map, empty, and registers the release's source
with that server. Each step adds or changes structure (the base tables, a
new column); sowing again applies only the steps that are missing, and the
platform keeps which steps are sown into each source.

On the master, one command sows the seed of the configuration release
applied (`qd config apply`); the agent already knows the platform, its
certificate and the release, so it needs only the SQL Server's address
(`SQLHOST`):

```sh
sudo qd config seed --server SQLHOST
```

A SQL Server on another port than 1433 (`PORT`):

```sh
sudo qd config seed --server SQLHOST --port PORT
```

It asks, without showing them, the password of the SQL login that sows
(`sa` unless `--sql-user`) and the password `qd_reader` gets if it is
made. It checks the kept release against its checksum, creates the
databases the steps name, makes the read-only login `qd_reader` if
missing (it may only read `dbo`), saves the release's source (Confiar's:
`sqlserver`) with that server, its database, `qd_reader` and its
password, and applies the missing steps, each in one transaction,
printing what each one created. A source that read another server is
changed only after you answer yes.

What it needs: the platform at 1.4.2 or later (its agent runs the seed
and its quality module answers it); a release applied that carries a
seed (`sudo qd config status`); a SQL Server login that may create
databases and logins; SQL Server's port (`--port`, else the declared
source's, else 1433) open to the master and the Trino workers: the
command sows through it and saves it in the source, so it must be the
port the installation's machines reach SQL Server at. The agent runs the sdk's config kit in a container (its
image, pinned in the agent, is pulled from the release's registry the
first time), with no account of yours: the platform's calls are the
agent's, recorded in the audit as the agent's, and it may only read and
save the declared sources and their seed history.

Sow into a SQL Server kept for it (a demonstration or a test
installation) or an empty one the entity prepares: the command creates
databases, tables, a schema `qd_seed` and a login there, and refuses a
table that exists already. The rows come from the entity's own loads; on
a dev or demonstration server, the sdk's dev tool `tools/dev/seed-data`
fills the tables with made-up rows.

Once the tables hold rows, run each dataset's cut ([To run a cut
now](../../run-cuts/#to-run-a-cut-now)), or wait for the release's
schedules. A cut of an empty table reads no records. With a later
release, apply it and run the command again: only its new steps are
applied.

| Option | What it does |
| --- | --- |
| `--port N` | SQL Server's port, used to sow and saved in the source (the declared source's, else 1433) |
| `--sql-user LOGIN` | the login that sows (`sa`) |
| `--reader LOGIN` | the read-only login the source reads with (`qd_reader`) |
| `--source-host HOST` | the address the installation's machines reach SQL Server at, when it is not `--server` (`127.0.0.1` is refused) |
| `--until NNNN` | sows up to step `NNNN` |
| `--dry-run` | says which steps it would apply or undo, and changes nothing |
| `--credentials-file FILE` | reads the passwords from a file only root can read (`chmod 600`), lines `sql_password=` and `reader_password=`, for scripts |
| `--yes` | answers yes to changing a source that read another server |
| `--rebuild` | sows again what the platform records as sown but the server lacks, or a step changed since it was sown (below) |

To undo steps, newest first, keeping step `NNNN` and those before it
(`--to 0`: all of them):

```sh
sudo qd config seed --server SQLHOST --undo --to NNNN
```

A table a step created is dropped (with any rows loaded into it since), a
column it added is dropped, a column it changed goes back to its type and
one it dropped is added again, empty. Each undo is recorded too. The
databases, the schema `qd_seed` with its journal and the login
`qd_reader` stay: sowing again uses them.

A step changed in a later release after it was sown is refused;
`--rebuild` undoes the steps from the newest down to it and sows them
again.

The platform's record and the server's journal (`qd_seed`) must agree. If
the source's server was emptied or replaced by hand, the platform still
says its steps are sown and the command stops ("the platform says NNNN
is sown into this source, but this server's journal has no such step"),
changing nothing. Once sure it is the source's server, `--rebuild`
records those steps undone and sows them again (try it first with
`--dry-run`):

```sh
sudo qd config seed --server SQLHOST --rebuild
```

The history is in the platform: in the Explorer, the source's menu,
**Seed** lists each step (applied or undone), its release and when;
**Every event** lists each time a step was applied or undone and by whom
(the agent, or an author's account). Anyone who sees the source sees it;
only the command changes it.

The configuration's authors, testing steps before a release, run the same
seed from their clone or from a release file with the config kit:
[A new entity's configuration](../../new-entity-configuration/#the-seed).
An installation does not need it.

### Modules

These are refused while the agent's service runs: stop it first and
start it again after, as in the first example. What each module requires,
the machines it needs and the order to add them: [Modules](../../modules/).

#### `qd module add NAME`

Adds a module of the installed version, once what it requires is there:
its route, its entry in the apps menu, its health checks. It says what the
module gets: secret files, database, sign-in clients; names only, never a
value.

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add bi-superset
gets secret files: secret-key, valkey-password
gets PostgreSQL role bi_superset with databases: bi_superset
gets an OIDC client people sign in through
gets an OIDC machine client with the audiences: trino
add bi-superset: done
$ sudo systemctl start government-data-agent
```

#### `qd module remove NAME`

Removes a module, keeping its data. Refused while another module requires
something only it provides, and while an approved machine holds one of
its roles (Trino's workers, for `query-trino`): retire that machine first.

```console
$ sudo qd module remove bi-superset
remove bi-superset: done
```

#### `qd module rotate NAME`

New values for the secrets the agent issues for a module (its sign-in
clients' and its database's); the previous sign-in secret is still
accepted for at most an hour, and the module is recreated with them. A
rotation cut halfway resumes.

```console
$ sudo qd module rotate bi-superset
rotate bi-superset: done
```

#### `qd module purge NAME [--confirm NAME]`

Deletes a module **and its data**: removed first if installed, then backed
up under `/var/lib/government-data/backups/purge/` (kept until a person
deletes it), then its clients, permissions, databases, volumes and folder.
Asks for the module's name unless `--confirm` gives it. A purge cut
halfway resumes.

```console
$ sudo qd module purge bi-superset
purge deletes bi-superset and its data after a backup; type bi-superset to go on: bi-superset
purge bi-superset: done
```

A module added again after its purge starts empty. Superset's dashboards
of the entity's configuration release are among what went: `qd module
add` imports them again from the release kept on the master (applying
the same release again would not: a release is done once) and says how
many objects it imported, or why it could not (run `qd module add` again).

### Certificates

#### `qd renew [--timeout MINUTES]`

Renews every certificate of the installation now: the agent's own (the
running service renews it at its next round, within a minute), the
master's machine certificate and every joined machine's (the core asks
each machine's node agent, which renews at its next ask, within a
minute). It prints a line per machine and waits until each renewed
certificate is in use, for at most `--timeout` minutes (15 by default, 20
at most). A machine renewed less than 10 minutes ago is kept as it is:
its previous certificate still passes for those minutes, and a second
renewal would refuse it to the services still presenting it. A machine
that is offline, or whose node agent is older than the core, is not asked.
Exit status 1 when a certificate was not renewed. Refused while an update
is under way.

```console
$ sudo qd renew
agent           asked of the running service (its next round, within a minute)
qd-master       asked: its node renews at its next ask
lake-1          asked: its node renews at its next ask
trino-worker    kept: renewed a moment ago, its certificate before passes until 2026-12-12T02:14:05Z
agent           renewed: certificate 6586be66d1fbdfc95e0029b3e9ba2146 → 62c6e16850004907bf04fbca995978aa
qd-master       renewed: certificate 1f0c… → 7a2d…
lake-1          renewed: certificate 4be9… → 0c51…
```

#### `qd renew --agent-only [--force]`

The agent's internal certificate only, as `qd renew` did before: when
fewer than 30 days are left, or now with `--force`. Refused while the
service runs or an update is under way.

```console
$ sudo qd renew --agent-only
not due: certificate 5f3b24ffd509c8ab3b06db20f9627692 until 2027-12-05 18:24:36 UTC (`qd renew --agent-only --force` renews now)

$ sudo qd renew --agent-only --force
renewed: certificate 0a91c4e7b2d3f6085e1c9a7b4d2e6f13 until 2028-12-05 15:02:11 UTC
```

#### `qd renew --enrolment`

The enrolment certificate (the one the server downloads releases with)
renews itself: at two thirds of its life the service makes a new key and
asks the enrolment service for a certificate of the same installation,
proving who it is with the current certificate and a signature of its
key. The new pair replaces the current one only once the new certificate
checks; until then the current one keeps working, and a failure is tried
again an hour later. This command renews it now (or asks the running
service, at its next round). An installation enrolled offline (a request
signed by hand) is not renewed here: `qd doctor` warns 30 days before the
end, and the publisher signs a new request. The publisher sees each
renewal in `qsdk installations show`; three in 30 days at most.

```console
$ sudo qd renew --enrolment
enrolment  asked: the running service renews it at its next round (its log says when)
```

#### `qd credentials sync`

Copies the server's machine certificate into each module again, and gives
each module's secret files back to the user its containers run as. The
service does it by itself after a renewal; it may run meanwhile.

```console
$ sudo qd credentials sync
bi-superset: machine certificate unchanged, 2 secret files, owner uid 1000
orchestrator: machine certificate copied, 3 secret files, owner uid 65532
quality: machine certificate unchanged, 4 secret files, owner uid 65532
```

### What the installer and the service run

A person does not usually type these: the [installer](../../install/) and
the system service run them.

#### `qd enrol --installation ID`

Makes the server's enrolment key, which never leaves it, and its
certificate request, printed to be signed. Run again, it keeps the key.

```console
$ sudo qd enrol --installation qd-01m93q39sv1nbhh1y9ae5gvc05
key       /etc/government-data/enrolment/private-key.pem (new, 0600; it never leaves this server)
request   /etc/government-data/enrolment/request.csr
Send the request below to the operator for `qsdk sign-enrolment`;
put the certificate they return at /etc/government-data/enrolment/certificate.pem.
-----BEGIN CERTIFICATE REQUEST-----
…
-----END CERTIFICATE REQUEST-----
```

#### `qd code show CODE`

Prints the fields of an installation code, one per line; exit status 2
when it is not a valid code. Reads no file.

```console
$ qd code show CODE
installation=qd-01m93q39sv1nbhh1y9ae5gvc05
region=us-east-1
bucket=example-releases
trust_anchor_arn=arn:aws:rolesanywhere:us-east-1:123456789012:trust-anchor/…
profile_arn=arn:aws:rolesanywhere:us-east-1:123456789012:profile/…
role_arn=arn:aws:iam::123456789012:role/…
channel=stable
domain=datos.example.org
index_key_sha256=…
```

#### `qd install [--version VERSION]`

Lays out the first version of the platform and starts it; `--version`
picks a version of the index.

```console
$ sudo qd install
installed 1.4.0
```

#### `qd run [--every SECS] [--once]`

The agent as a service: rounds of the update engine until stopped, every
60 seconds unless `--every` says otherwise (`--once`: one round). Its
messages go to the service's log: `journalctl -u government-data-agent`.

## How it wires the modules

- **The core first.** When it starts the modules, the core's module starts
  before the others, which depend on it.
- **Each module its own copies.** Each module gets its own copy of the
  server's machine certificate and of its secrets, owned by the user its
  containers run as. `qd credentials sync` copies them again; the agent
  also does it by itself after the certificate is renewed.
- **Providers and consumers.** A module that needs a capability gets its
  provider's endpoint in its settings: [Superset](../superset/), for
  example, reaches Trino with no address typed by hand. Modules and
  machine roles also get the host of the core's sign-in.
- **Routes to other machines.** A module whose screens run on a joined
  machine, such as the [lake's console](../rustfs/), gets its route on
  the main server sent to that machine's gate.
- **Joined machines.** Each joined machine has a small node agent: once
  the machine is approved, it gets its role's files, keeping scripts
  executable, and starts the role's services within about a minute.
  Every minute it asks the core whether its role changed (an update, or
  going back) and, if so, takes it at once; it recreates a module's
  containers only when that module's files changed, and tells the core
  what it runs and whether each service is healthy.

## How an update goes

1. The agent reads the **signed index** and checks its signature with the
   public key it carries. An index that fails the check is ignored.
2. It downloads each module's package and checks its fingerprint against
   the index, and pulls the images by their digest.
3. It asks the core how much work is running or due, and waits for it,
   within the limit set under **Settings**, **Updates**.
4. It **backs up** every critical piece of data, databases, volumes and
   keys, and **checks the backup**. If a critical piece cannot be backed
   up, there is no update. The lake's data is not copied when another lake
   machine holds an up-to-date DRBD copy: that copy is **kept apart** for
   the whole update as its rollback point and catches up when it ends;
   otherwise it is dumped on the lake machine (see [The lake's data before
   each update](../../lake/backups-and-the-lake/#the-lakes-data-before-each-update)).
5. It applies the new version **in steps**. Before each step it writes
   down where it is, so after a power cut it resumes, and every step can
   run twice. Only the modules that **changed** are recreated: those whose
   package, images, settings (`.env`) or secrets differ from what their
   containers were created from. The others keep running untouched; a
   module whose inputs did not change is not restarted because another
   one was (what a module takes from another, an address or a client's
   secret, is written into its own settings, so it counts as its own
   change). An update that changes only the guide restarts only the
   guide. The first update after the agent itself is replaced recreates
   every module once.
6. It checks each module's health. A recreated module that crashes and
   restarts within a few seconds stops the update at once. Then it waits
   for the **joined machines** (a lake, a Trino worker): each one's node
   agent asks the core every minute what its role should run, takes a new
   version within a minute, starts its services waiting for their health
   checks and reports back. The update is **Updated** only when every
   approved machine of a role an installed module declares runs the new
   version with every service healthy. A machine that reports a service
   that is not healthy, that has not called the core for 3 minutes, or
   that does not run the new version within 10 minutes makes it go back.
   A machine being retired (draining) never blocks. A machine whose
   `qd-node` is replacing itself with the core's new one (see below) is
   waited for like the others. A machine whose node agent is older and
   does not report is not waited for: it takes the version at its own
   round, up to 6 hours later, and the outcome says so (replace its
   `qd-node` once by hand, see [Replace an old
   `qd-node`](#replace-an-old-qd-node-once); from then on it replaces
   itself).
7. If the new version does not come up, it **goes back** to the previous
   one by itself, recreating only the modules it had brought up with the
   new version, and waits for the joined machines to follow back (they
   do within a minute; what does not is told in the outcome). If the
   previous one does not come up either, it **restores the backup**: the
   lake first, from the copy kept apart (when there is one), then every
   database exactly as it was backed up. If even that fails, every module
   is left stopped and the update is **critical**: a person fixes the
   cause and runs [`qd restore`](#qd-restore-backup).
8. It writes a short **report**: versions, steps, durations and errors,
   never any data of the organisation.

### The agent and `qd-node` update themselves

Neither the agent nor the joined machines' `qd-node` is replaced by hand:
each platform version carries both, and they take them as part of the
update.

**The agent.** The signed index names, for each platform version, the
agent it carries: its version and, per processor architecture, the
binary's SHA-256. While it prepares the update the agent downloads the
binary for its own architecture and checks it against the index, like the
packages. When the update is due to start, before it drains or backs up
anything, the agent:

1. runs the new binary's `version`, which must answer within 30 seconds;
2. keeps itself as `government-data-agent.prev`, writes down that the new
   one is on trial, and puts the new one in its place
   (`/var/lib/government-data/agent/government-data-agent`);
3. stops, and systemd starts the new one at once.

The new agent resumes the update where the state left it: it reads the
same prepared version, drains, backs up and applies as usual. Its service
counts as started only once it has taken the update's lock and read its
state (`Type=notify`); then the trial is over. The service's log says
both sides:

```console
$ journalctl -u government-data-agent
… the release's agent answers agent=0.25.2 said=government-data-agent 0.25.2
… the agent starts version=0.25.2 sha256=3f1c0a9e2b7d exe=/var/lib/government-data/agent/government-data-agent
… this binary is on trial: it is kept once its start went well
… the agent replaced itself: the new binary runs from=0.25.1 to=0.25.2
```

An agent that is already the one the version carries, or newer, is kept.
A configuration release (`qd config apply`) is never interrupted: the
agent replaces itself only between rounds, when it holds no work.

**`qd-node`.** The core's image carries the `qd-node` of its version, and
the core tells each joined machine, over the same mutual-TLS channel the
machine already trusts, that binary's SHA-256 with the role's state. A
`qd-node` that runs another one downloads it from the core
(`/internal/machines/qd-node`), checks the SHA-256, runs its `version`,
keeps itself as `/var/lib/qd-node/self-update/qd-node.prev`, puts the new
one in place of `/usr/local/bin/qd-node` and stops for systemd to start
it. The new one is kept once it reached the core. It reports its version
to the core with the role's state, so the machines' rollout
(`GET /updater/v1/machines/rollout`) lists each machine's `node`
(version, SHA-256, whether it replaces itself) and the one offered
(`node_offered`). While a machine's `qd-node` is not yet the core's, the
update waits for it (it is **updating**, not left aside).

Its log, on the machine (`journalctl -u qd-node`), says `qd-node
replaced itself: the new binary runs`.

On a machine, `qd-node version` prints the `qd-node` it runs (with
`+BUILD` after the version when the binary was built with a build tag);
it is the same answer a new binary must give, within 30 seconds, before
it is put in place:

```console
$ qd-node version
qd-node 0.1.0
```

#### If the new one does not start

The agent's unit runs a small guard
(`/usr/local/lib/government-data/government-data-agent-guard`) before each start
and after each stop. It counts the new binary's starts; a new agent that
did not say it was ready after **two starts** (it crashed, or did not
finish starting within 5 minutes) is replaced by the previous one at the
third start, and the guard writes down why. The previous agent starts,
logs `the release's agent did not take over, the previous agent runs
again: …`, and ends that update **failed**, with nothing changed:

```console
$ sudo qd status
version:  1.4.0
agent:    0.25.1
          the release's agent 0.25.2 did not take over: it started 2 times without saying it was ready (last start: exit-code, exited 1)
phase:    idle
…
why:      the release's agent 0.25.2 did not take over: it started 2 times without saying it was ready (last start: exit-code, exited 1); the previous agent runs, nothing was changed
```

A new binary that does not answer its `version` is never put in place:
the update fails the same way, with what the binary said. That agent is
not tried again; a later platform version with another agent is.

`qd-node` does the same on each joined machine (its guard is
`/var/lib/qd-node/self-update/guard`, set in its unit by `qd-node` itself
through `/etc/systemd/system/qd-node.service.d/self-update.conf`). The
previous `qd-node` reports the failure to the core, and the update goes
back with the machine named in its outcome: `its qd-node did not take the
core's (…): …; it runs qd-node … again`. That `qd-node` is not tried
again until the core offers another one.

### When an update fails

The outcome names the module and the service that did not come up or is
not healthy, and the cause in the words of the tool that said it
(Docker Compose's error lines, not its progress lines). Then come the
**last lines of each failing container** (up to two per module, the last
50 lines, at most 2 KB each), on the main server or on the joined machine
that reported them: a database refusing its data, a service that crashes
at start. Those lines are read when the failure happens, so even a
container that lived a few seconds says why.

Before they are kept, what looks like a credential or personal data is
masked: a value after a word such as `password`, `secret`, `token`,
`authorization` or `cookie`, a password inside a URL, a bearer or basic
credential, a JWT, a private key's lines, and e-mail addresses. A service
that prints a secret in another shape would still show it: the outcome is
read only by administrators.

The outcome is shown by `qd status` (`why:`), on the **Updates** page
(the cause, and the containers' lines folded below it), in the update's
e-mail report, and in the agent's log, with one line per phase and step
of the update (see [Logs and alerts](../../logs-and-alerts/#an-update-step-by-step)).

### A new PostgreSQL major

The core declares the major of the PostgreSQL it runs. When a version
moves it to a newer major (16 to 17, say), PostgreSQL cannot open the
old data directory, so the agent moves the data itself, after the new
version's packages are put and before anything starts on it:

1. It checks the disk: the data again in the new major plus its dump,
   about **twice the data**, with room to spare. Without it, the update
   is refused and the old version keeps running.
2. It stops **every module**, so nothing writes, and starts the old major
   alone, without a network, on its volume.
3. It counts what that server holds, then dumps everything with
   `pg_dumpall` (roles, passwords, every database, grants, settings) and
   stops it. From here the old volume is never written again.
4. It makes a **new volume** (`core_pgdata_pg17`), creates the new major's
   cluster in it with the old one's encoding and locale and its access
   rules, loads the dump (the first error stops it) and analyzes it.
5. It counts again and compares: each table's rows and a checksum of
   their contents, every sequence, the number of objects of each kind,
   the grants, the roles and the databases. An extension created at
   another version by the new major is only told.
6. Only if everything is equal does it **switch**: the core's settings
   name the new volume and PostgreSQL starts on it. Then the update goes
   on as any other.

The update's outcome says what it moved and how long it took; the
agent's log has one line per step with its duration
(`phase=upgrading_database`). The time is mostly the dump and the load: plan on
minutes per gigabyte of data, during which nothing answers.

If any step fails, the new volume is removed and the data stays where it
was: the update goes back to the previous version as any failed update
does. If the new version fails after the switch, going back points
PostgreSQL at the **old volume** again, exactly as it was before the
update, without restoring anything; what was written on the new major in
those minutes stays only in its volume, which is left aside. The old
volume is kept until a person removes it with
[`qd postgres drop-old`](#qd-postgres-drop-old).

### Withdrawn, unsupported and urgent versions

The publisher may **withdraw** a version ([`qsdk withdraw`](../qsdk/#qsdk-withdraw----reason-text---purge-version)) or set
its **last supported day** ([`qsdk support`](../qsdk/#qsdk-support----until-yyyy-mm-ddnone-version)). The agent reads both in the
signed index at every check (every hour, or at once with `qd update` or
`qd check`):

- A withdrawn version is **never offered** again, nor installed by a first
  install, even when named.
- An installation **running** a withdrawn version is told so: `qd status`
  (`support:`), `qd doctor` (`WARN support`), the **Updates** page and the
  notice above every screen for administrators, with the publisher's
  reason and the newest version it may update to. That version is offered
  even when its rollout has not reached the installation yet.
- A version past its last supported day is **unsupported**: told the same
  way, as a warning. It is still offered as a step to a newer version.
- An **urgent** version (the publisher marks it so), and any update off a
  withdrawn version, does not wait: in **Automatic** mode it starts at
  the next round, outside the window and even when a schedule is due soon.
  It still waits for running work to finish and backs up first. It never
  overrides a person: with **Approval** or **Manual** it waits for them,
  as it does when an administrator paused updates or the version already
  failed here once.

Before draining anything, the agent also checks that every module of the
new version accepts the core that version carries (its manifest's
`requires.core`, as `qd module add` does). When one does not, nothing is
touched and the outcome names the module, the versions of the core it
accepts and the one it would get.

When updates install, with approval, automatically within a window, or by
hand on the server, is chosen in the application, as described in [Mail,
sign-in and updates](../../administer-the-installation/#to-install-updates).

### Replace an old `qd-node` once

A machine joined with a `qd-node` older than the one that replaces itself
keeps it: that node agent takes a new version only at its round of hours,
does not report, and does not replace itself (the outcome of each update
names it, as **legacy**). Replace it once by hand; from then on it follows
the core by itself. On that machine, as root:

```sh
. /etc/qd-node/qd-node.env
curl -sS --cacert /var/lib/qd-node/ca.crt \
  -o /usr/local/bin/qd-node.new "${QD_PUBLIC_URL%/api}/api/install/qd-node"
chmod 755 /usr/local/bin/qd-node.new
mv -f /usr/local/bin/qd-node.new /usr/local/bin/qd-node
systemctl restart qd-node
```

Its first round after that recreates the machine's containers once, and
it adds its fall back to its unit by itself.

An agent older than the one that replaces itself is replaced the same
way once: run the installer of the version installed (`install.sh
--agent`), which puts the agent in `/var/lib/government-data/agent/`, the
guard in `/usr/local/lib/government-data/` and the new unit.

## How it talks to the rest

| With        | How                                                                                     |
| ----------- | --------------------------------------------------------------------------------------- |
| AWS         | Outbound HTTPS only, with short-lived credentials from its certificate; nothing comes in |
| The core    | Traefik's internal entry point, with mutual TLS                                         |
| The modules | Docker Compose, on the same server                                                      |

## `qsdk`, the publisher's tool

`qsdk` is a separate command line, for whoever publishes versions and
manages enrolments. It **never runs on an installation's server**. Every
command, `qsdk withdraw` and `qsdk support` among them, is in [The
publisher's tool (qsdk)](../qsdk/).

## Where its data lives

In its own directory on the server (`/var/lib/government-data`): the
installation's key and certificate, the state of the update in progress,
the packages, the agents downloaded from versions
(`updater/agents/`) and the backups taken before each update. The agent's
own binary and its records live in `agent/`: `government-data-agent` (the
command `qd` and `/usr/local/bin/government-data-agent` point to it),
`government-data-agent.prev` (the one before the last replacement),
`pending` (a trial in progress), `replaced` (the last replacement) and
`rolled-back` (the last agent that did not take over, and why).
