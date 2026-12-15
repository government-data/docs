---
title: Backups and recovery
description: For whoever runs the installation's server, what the agent backs up and where it keeps the copies (the installation's own lake, encrypted), the recovery kit to keep off the servers, and how to put the installation back on a new master from it.
sidebar:
  label: Backups and recovery
---

**For** whoever runs the installation's server: you have a shell on the
core's server (the master) and `sudo`. **At the end** every backup is also
kept on the installation's lake machine, encrypted, you hold the recovery
kit that reads it, and you know how to put the installation back on a new
master if the old one is lost.

## What a backup holds

The [agent](../stack/agent/) takes a backup before every update and one of
its own every day when no update made one. A backup is a folder under
`/var/lib/government-data/backups/`, named by its time
(`20261210T160631637Z`); the newest 10 are kept there. It holds:

- every database of the installation's PostgreSQL (the core's, Quality's,
  the Orchestrator's, Analytics'), each dumped and read back whole,
  and the roles with their passwords (`globals.sql`);
- the volumes each module marks as critical: the core's Settings key,
  Quality's catalog (Dolt), Monitoring's (Grafana's) database, the query engine's
  catalogs;
- the files each module marks as keys, the modules' signing keys among
  them;
- the installation's own files: every module's `.env` and the secrets the
  agent wrote for it, the installation's CA (the joined machines trust it)
  and the web certificate it signed, the configuration repository's
  settings (`qd config init`) and the configuration releases the agent
  applied, with its record of them (`qd config status`).

Left out on purpose, each module's manifest says why:

| Left out | Why |
|---|---|
| The web's Let's Encrypt certificates | Traefik issues them again at its first start. |
| Superset's cache and sessions (Valkey) | Rebuilt from Trino; people sign in again. |
| Loki's, Mimir's and Alloy's local data | Write-ahead logs: logs and metrics are in the lake. A lost master loses what was not shipped yet, about two hours at most. |
| PostgreSQL's data folder | Its databases are in the dumps. |
| The lake (RustFS) | It is on its own machine and dumped there before each update; see [Backups and the lake](../lake/backups-and-the-lake/). |
| Trino's workers' and the query engine's spill | Working files. |

The lake machines and Trino's workers keep their own pieces: they are not
in the master's backup.

### The joined machines' own dumps

A module whose critical volume lives on a joined machine (the lake's
data, `lake-rustfs`, on every lake machine; not when a DRBD replica is up
to date, whose copy is kept apart for the update instead ([Backups and the
lake](../lake/backups-and-the-lake/#a-copy-kept-apart-instead-of-the-dump)),
nor on an [older lake](../lake/older-lakes/) whose bucket-replicated
replica is in sync) is dumped **on that machine**,
never copied to the master. When the master takes a backup, the agent asks
the core, under the backup's name, and each approved machine of the role
does it with its `qd-node`, asking the core every minute what it has to
dump:

1. it checks that the volumes' size plus a tenth is free where the dumps
   go, or it stops nothing;
2. it stops the module's running services on that machine, copies each
   volume to `/var/lib/qd-node/backups/<module>/<backup>/<volume>.tar`,
   reads each one back to its end and starts the services again;
3. it reports to the core; the master's backup lists each machine's dump
   by machine and SHA-256 (`modules.json`).

Only the newest checked dump of each module stays on the machine; a dump
that failed leaves the last checked one as it was. A dump cut halfway (the
machine restarted) is dropped and its services started again at
`qd-node`'s next round, which does it again while the core still asks. These dumps are not in the master's backup nor in the
copies in the lake: they stay on their machine.

So the disk where the dumps go (the system disk unless `QD_BACKUP_DIR`
names another) holds the dump kept from the last backup and room for the
next one beside it: on a lake machine, the lake's whole data, the locked
backups included. Without a replica, size it at least 10 GB plus 2.2 times
the lake's data disk ([The lake machines' disks](../install/#the-lake-machines-disks)).
The agent reads each lake machine's room from the core before an update:
when the machine holding the lake has not enough, the update fails before
anything stops (`not updated: no room for a role backup: lake-1, which
holds the lake, has … bytes free where its role backup goes and the
lake's role backup needs …`) and is tried again at the next start.

To put one back, a person runs, on that machine, as root, the module and
the backup's name (the folder under `/var/lib/qd-node/backups/<module>/`):

```console
$ sudo env QD_AGENT_DIR=/var/lib/qd-node qd-node restore lake-rustfs 20261210T160631637Z
lake-rustfs: 1 volume(s) restored from 20261210T160631637Z
```

It checks every archive's SHA-256 against the dump's list first, so a
damaged dump changes nothing; then it stops the module's running
services, empties each volume, copies its archive in and starts the
services again. `QD_AGENT_DIR` is the service's own (in
`/etc/qd-node/qd-node.env`), given here because the command does not read
that file; when that file also sets `QD_BACKUP_DIR`, the dumps are there
and it is given too. Exit status 1, with `qd-node: …` saying why, when
the dump is not there or not the one checked.

## Where the copies go: the installation's lake

A backup on the master is lost with the master. As soon as a lake machine
is approved, the agent keeps a copy of every backup on it, with nothing for
you to set:

- the core makes, through the lake's adapter, a bucket for it alone,
  `qd-store-core-backups` (versioned; an overwritten or deleted copy's old
  version goes a day later), and a lake user that may use that bucket and
  no other;
- the agent writes that target in `/etc/government-data/offsite/lake.toml`
  (`0600`) and copies every whole backup within a minute of taking it, the
  one before each update included;
- every copy is encrypted (AES-256-GCM) on the master with the backup key,
  `/etc/government-data/offsite/backup.key`, before it leaves: the lake holds
  numbered parts with no file name and no clear byte;
- the copies travel over the lake's gate with the agent's machine
  certificate. That bucket's requests are the only ones the gate does not
  check with the core (a master being restored has no core yet): it
  checks the certificate against the installation's CA and against the
  list of **revoked certificates** the core hands every lake machine
  (re-read within a minute of a change). Without that list the path
  refuses everyone, so a lost master's certificate never slips through.
  The list names serials and also machines the core signed again (a
  restored master's machine and agent): every certificate of such a
  machine that starts before its new one is refused, also one the
  restored core never saw.

The bucket is under **S3 Object Lock, COMPLIANCE mode, 30 days**: every
version of a copy is kept at least 30 days after it was written, and
nobody can delete it or shorten that time sooner, not the lake's
administrators, not the lake's root user, not a request asking to bypass
it. Versioning cannot be suspended and the bucket cannot be deleted while
it holds copies. The agent's retention still works: removing an old copy
writes a delete marker, and the version itself goes once its 30 days
have passed. The lake module sets the lock again at every start
(`QD_BACKUPS_LOCK_DAYS`, 30; keep it at least the retention's days).
`qd doctor` shows it on the lake backups line (`object lock COMPLIANCE
30 days`) and warns when the bucket has none.

Nothing frees that space sooner: the lake's data disk must hold the lake
plus 30 days of copies (one a day and one per update, each about the
size of a backup), with a quarter more to stay under `qd doctor`'s 80 %
warning ([The lake machines' disks](../install/#the-lake-machines-disks)).

Nobody else reads that bucket: not the people who may open the lake's
console, not Trino, not the other modules. The lake user that writes it is
not the one that reads the data lake (`qd-lake`), and cannot read it.

It keeps the newest 14 copies and none older than 30 days, never removing
the newest. A target copies only what its retention keeps: a new target
gets the newest backups up to its count, never one it would delete at
once; `qd backup status` says `removed by retention` for a backup whose
copy went.

```console
$ sudo qd backup status
target:   lake s3://qd-store-core-backups/government-data at https://lake-1 (keep 14 copies, 30 days; a backup every 24 h)
key:      5f73d37d3e8225e2
kit:      never written (qd backup kit --out FILE; keep it off this server)
backup:   20261210T154903078Z  lake 15:49:59
backup:   20261210T160631637Z  lake 16:08:01
```

`qd backup list` lists the copies, `qd backup verify latest` reads the
newest back into a scratch folder, checking every part and every file's
SHA-256, and removes it. `qd backup` takes one now.

A copy sealed before `qd backup key import --replace` does not open with
the new key; `verify` then tries the keys kept beside it
(`backup.key.<id>`) and says, by id, which one opened it: a restore of
that copy needs that key imported again.

```console
$ sudo qd backup verify 20261212T013553381Z
20261212T013553381Z: 220 files, 522011551 bytes, every part opened and every SHA-256 matched (platform 1.4.12, installation qd-…)
opened with the backup key b6a7d488f59fd6c7 kept beside this server's (/etc/government-data/offsite/backup.key.b6a7d488f59fd6c7), not with this server's 2d11e6537c3244c0: a restore of this copy needs that key (qd backup key import --replace)
```

### With one lake machine

An installation starts with one lake machine. Its copies are off the
master, so a lost master is recovered from them (below). A lost lake
machine loses the lake and the copies on it, but not the master's own
backups. If the master and the lake machine are both lost, there is no
copy to restore from: add a target outside the installation (next
section) where that risk matters. A lake replica
([The lake's copies](../lake/copies/)) keeps a synchronous copy of the
lake machine's whole disk, this bucket included: with one, a lost lake
machine loses no copy, and the agent's copies follow the lake by its
stable name `qd-lake` to whichever machine holds it. A kit written before
the lake moved to another machine names the old address (unless the lake
has an address of its own): `qd doctor` asks for a new one. If the master
and the machine holding the lake are lost together, the replica keeps the
copies: [The lake's copies](../lake/copies/#to-promote-a-replica-by-hand)
says how to make it the lake, then restore from it.

### A target outside the installation (optional)

The entity may also give the agent a bucket of an S3-compatible service
of its own (MinIO, Ceph, a provider's object storage) and an access key
that may list, read, write and delete in it. The agent then copies every
backup to both. The access key's secret is read from standard input:

```console
$ sudo qd backup remote set --bucket entity-qd-backups \
    --endpoint https://s3.example.org:9000 --access-key-id QDBACKUP01
secret access key:
```

Without `--endpoint` it is AWS S3 (`--region`). `--prefix` is the folder
in the bucket (default `government-data`); `--keep`, `--keep-days`,
`--every-hours` change the retention and how often. `qd backup remote
check` probes it.

## The recovery kit: keep it off the servers

Without the backup key no copy can be read, by anyone. Without the lake
bucket's keys and a certificate the lake's gate accepts, a new master
cannot even reach the copies. The **recovery kit** carries both, and the
lake's machine name, address and the installation's CA (with its SHA-256,
so an altered kit is refused):

```console
$ sudo qd backup kit --out /root/qd-kit.toml
recovery kit written to /root/qd-kit.toml (0600)
it holds the backup key 5f73d37d3e8225e2, the lake's target s3://qd-store-core-backups/government-data at https://lake-1 and the agent's certificate (until 2027-12-10): move it off this server now and keep it as a password
```

Copy that file off the server, keep it as you keep the installation's
most sensitive secrets, then delete it from the master. It is never
written in a log nor in a backup. `--out -` prints it instead.

Write a new kit when `qd doctor` asks: the agent's certificate in it lasts
a year (the doctor warns 30 days before its end), and a new lake machine,
address or bucket key makes the kept one outdated.

## Watch it

`qd doctor` says whether it is working:

| Line | Meaning | What to do |
|---|---|---|
| `PASS lake backups: 14 whole copies …` | The newest copy is recent. | Nothing. |
| `WARN off-host backups: none: … until a lake machine is approved` | No lake yet and no target of the entity: backups are on this server only. | Join a lake machine. |
| `WARN lake backups: the newest copy … is 50 h old` | Copies stopped (the line ends with the last failure). | `qd backup status`, `journalctl -u government-data-agent`. |
| `WARN lake backups: … does not answer` | The lake's gate or bucket cannot be reached. | The lake machine, its address, the network. |
| `WARN recovery kit: never written` | Nobody holds what a new master needs. | `qd backup kit --out FILE`, keep it. |
| `WARN recovery kit: … no longer reaches the copies` / `… ends …` | The kit kept no longer reaches the copies, or its certificate ends soon. | Write a new one, destroy the old. |
| `WARN recovery kit: … carries the agent certificate …, no longer this server's` | The master was restored (or signed again): the kit's certificate is revoked. | Write a new one, destroy the old. |
| `WARN lake backups: … no object lock on the bucket` | The backups bucket can be emptied by a lake administrator. | Restart the lake module (it sets the lock); see its logs. |
| `FAIL backup key: …` | The key is missing: no copy can be made. | Restore `backup.key` from the kit (`qd backup kit import`). |
| `WARN backups: the newest … is … h old` | No backup here lately. | `qd backup`. |
| `WARN lake disk: 85 % full on lake-1 …` | The lake (with 30 days of locked copies) is at or over 80 % of its data disk (`QD_DOCTOR_LAKE_FULL_PERCENT` sets another threshold). | Grow every lake machine's data disk ([Capacity](../lake/capacity/#grow-the-disk)). |
| `WARN lake backup room: lake-2 has … bytes free where its role backups go …` | That lake machine could not take the lake's dump before an update if it held the lake. | Grow its system disk (or the disk `QD_BACKUP_DIR` names), or free room there. |

The age that warns is 36 hours.

## Put the installation back on a new master

When the master is lost and the lake machine is not:

1. Make a new server, preferably with the **same address** the old master
   had (the joined machines reach the master by it; for another address
   see below), and the same operating system requirements as in
   [Install](../install/).
2. Copy the recovery kit to it (`/root/qd-kit.toml`, `0600`).
3. Run `install.sh` as for a first install, with the same installation
   code, **machine name** and **domain**, and `--restore-from` the kit (no
   `--version`: the copy's own is installed):

   ```console
   $ sudo packaging/install.sh --code qdc1-… --machine-name qd-master \
       --index-key index-key.pem --agent ./government-data-agent \
       --restore-from /root/qd-kit.toml
   ```

   It takes the kit, checks it is this installation's, this machine name's
   and this domain's, reads the newest whole copy back from the lake
   (`--restore-name NAME` for another) checking every part, and puts the
   installation's files in place (the old `.env`, passwords, CA, secrets).
   The new server enrols at the release origin (a new enrolment request,
   as at a first install). It then installs the copy's version, starts
   PostgreSQL, restores the modules' volumes, the roles and every
   database, and only then lets the core start: the core finds its own
   CA, its machines and its people as they were. It asks for no
   administrator's link: the administrators are the copy's.

   A kit of another installation, machine or domain, or a copy sealed
   with another key, is refused before anything is installed.

   The new server gets a new agent certificate and a new machine
   certificate, and **every certificate of the lost master is
   revoked**: the kit's, and also any the lost master got after the
   copy you restored was taken (a renewal between the copy and the
   loss), which the restored core never saw. The core records, for the
   master's machine and its agent, that every certificate signed before
   the new ones is revoked, refuses them from then on and hands that to
   every machine: within two minutes the lake's gate refuses them on the
   backups path, and the observability gates (Loki's and Mimir's pushes
   and reads, Alloy's OTLP receiver) and the services' metrics ports
   refuse them too. The new server's certificates, and their later
   renewals, pass. The backups' lake user keeps its name with a new
   secret. Whoever holds the old kit, or a certificate taken from the
   lost server, can therefore no longer reach the copies nor push to or
   read the installation's logs and metrics.

4. Check with `qd doctor`. The joined machines (the lake, Trino's
   workers) keep working without joining again: they trust the same CA,
   and the core knows them. People sign in as before; the browsers that
   trusted the installation's CA keep trusting it.

   A joined machine renews its certificate every 8 hours, so the copy
   usually records an older one than the machine holds. The core takes
   the machine's renewed certificate back automatically the first time
   the machine presents it (within a minute: its node agent asks the
   core every minute): signed by the installation's CA, for that
   machine's name and role, newer than the one the copy recorded, not
   expired and not revoked. Each such change is in the audit log as
   `certificate_adopted` (the old and the new serial). Nothing is done
   by hand; an older certificate than the recorded one, a retired
   machine's, or one of the lost master's (revoked above) stays refused.
5. Write a new recovery kit (`qd backup kit --out FILE`) and destroy the
   old one: its certificate is revoked and its lake secret replaced, so
   it no longer reaches the copies. `qd doctor` warns until you do.
6. Revoke the lost master's enrolment at the release origin, as the
   publisher (`install.sh` prints the old serial):

   ```console
   $ qsdk revoke --ca-cert ~/qd-ca/ca.pem --ca-key ~/qd-ca/ca.key \
       --trust-anchor-arn arn:aws:rolesanywhere:…:trust-anchor/… --serial 6DD667107363537F897324B9D1F2A719
   ```

   The installation keeps its id: the new master enrolled under the same
   installation code with a new certificate.

### If the address must change

The joined machines reach the master by its names (the internal name,
`lakegate.` and `trino.` of it, the domain), which their `/etc/hosts` or
your DNS resolve to the old address. Install the new master with
`--address NEW`. Once the restored core runs, and before the modules are
set up (the lake's services need to reach it), `install.sh` lists one
command per joined machine and stops:

```console
this master is at 10.80.0.20, the lost one was at 10.80.0.10: point every joined machine at it (its names qd-master, lakegate.qd-master, trino.qd-master in the DNS, or on each machine as below)
  on lake-1 (10.80.0.11): sudo qd-node repoint 10.80.0.20
  on trino-worker (10.80.0.12): sudo qd-node repoint 10.80.0.20
install: run that on each joined machine, then run this install again: it resumes where it stopped
```

Run each on its machine, then run `install.sh` again with the same
options: it resumes where it stopped. No join is needed: `qd-node repoint` first asks
the core at the new address for the machine's role, over HTTPS under the
master's internal name, trusting only the installation's CA and
presenting the machine's own certificate; only a core of this
installation that knows this machine answers. Then it points the
master's names at the new address in `/etc/hosts` (the old file kept as
`/etc/hosts.qd-repoint`) and restarts the node agent, which writes the
new address into its containers. If anything does not answer as it
should, nothing changes. Change your DNS records too, if the names come
from it, and the browsers' (people reach the domain).

### If the lake machine is lost too

With a lake replica, restore from the replica as
[The lake's copies](../lake/copies/#to-promote-a-replica-by-hand)
says. Without one there is nothing on the lake to restore from. With a target of the
entity (above), restore from it: install the same version, domain and
machine name, then `qd backup remote set` (the same bucket),
`qd backup key import --replace` (the key from the kit) and
`sudo qd restore --from-remote latest --from remote` with the service
stopped. Join new lake machines after.

`qd restore --from-remote NAME` downloads the copy into the backups
folder. When a copy of that name is already there (an earlier attempt,
or the master's own backup), it is used once every file matches the
target's manifest (size and SHA-256); a copy that does not match is
refused, never overwritten.
