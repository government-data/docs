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
`/var/lib/quality-data/backups/`, named by its time
(`20261210T160631637Z`); the newest 10 are kept there. It holds:

- every database of the installation's PostgreSQL (the core's, Quality
  Data's, the orchestrator's, Superset's), each dumped and read back whole,
  and the roles with their passwords (`globals.sql`);
- the volumes each module marks as critical: the core's Settings key,
  Quality Data's catalog (Dolt), Grafana's database, the query engine's
  catalogs;
- the files each module marks as keys, the modules' signing keys among
  them;
- the installation's own files: every module's `.env` and the secrets the
  agent wrote for it, the installation's CA (the joined machines trust it)
  and the web certificate it signed, the configuration repository's
  settings (`qd config init`).

Left out on purpose, each module's manifest says why:

| Left out | Why |
|---|---|
| The web's Let's Encrypt certificates | Traefik issues them again at its first start. |
| Superset's cache and sessions (Valkey) | Rebuilt from Trino; people sign in again. |
| Loki's, Mimir's and Alloy's local data | Write-ahead logs: logs and metrics are in the lake. A lost master loses what was not shipped yet, about two hours at most. |
| PostgreSQL's data folder | Its databases are in the dumps. |
| The lake (RustFS) | It is on its own machine; see [With one lake machine](#with-one-lake-machine). |
| Trino's workers' and the query engine's spill | Working files. |

The lake machines and Trino's workers keep their own pieces: they are not
in the master's backup.

## Where the copies go: the installation's lake

A backup on the master is lost with the master. As soon as a lake machine
is approved, the agent keeps a copy of every backup on it, with nothing for
you to set:

- the core makes, through the lake's adapter, a bucket for it alone,
  `qd-store-core-backups` (versioned; an overwritten or deleted copy's old
  version goes a day later), and a lake user that may use that bucket and
  no other;
- the agent writes that target in `/etc/quality-data/offsite/lake.toml`
  (`0600`) and copies every whole backup within a minute of taking it, the
  one before each update included;
- every copy is encrypted (AES-256-GCM) on the master with the backup key,
  `/etc/quality-data/offsite/backup.key`, before it leaves: the lake holds
  numbered parts with no file name and no clear byte;
- the copies travel over the lake's gate with the agent's machine
  certificate. That bucket's requests are the only ones the gate does not
  check with the core: a master being restored has no core yet.

Nobody else reads that bucket: not the people who may open the lake's
console, not Trino, not the other modules. The lake user that writes it is
not the one that reads the data lake (`qd-lake`), and cannot read it.

It keeps the newest 14 copies and none older than 30 days, never removing
the newest.

```console
$ sudo qd backup status
target:   lake s3://qd-store-core-backups/quality-data at https://lake-1 (keep 14 copies, 30 days; a backup every 24 h)
key:      5f73d37d3e8225e2
kit:      never written (qd backup kit --out FILE; keep it off this server)
backup:   20261210T154903078Z  lake 15:49:59
backup:   20261210T160631637Z  lake 16:08:01
```

`qd backup list` lists the copies, `qd backup verify latest` reads the
newest back into a scratch folder, checking every part and every file's
SHA-256, and removes it. `qd backup` takes one now.

### With one lake machine

An installation starts with one lake machine. Its copies are off the
master, so a lost master is recovered from them (below). A lost lake
machine loses the lake and the copies on it, but not the master's own
backups. If the master and the lake machine are both lost, there is no
copy to restore from: add a target outside the installation (next
section) where that risk matters. A lake replica
([The lake's copies](../lake-copies/)) keeps a synchronous copy of the
lake machine's whole disk, this bucket included: with one, a lost lake
machine loses no copy, and the agent follows the lake by its stable name
`qd-lake`. A kit written before the lake moved to another machine names
the old address: `qd doctor` asks for a new one.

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
in the bucket (default `quality-data`); `--keep`, `--keep-days`,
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
it holds the backup key 5f73d37d3e8225e2, the lake's target s3://qd-store-core-backups/quality-data at https://lake-1 and the agent's certificate (until 2027-12-10): move it off this server now and keep it as a password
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
| `WARN lake backups: the newest copy … is 50 h old` | Copies stopped (the line ends with the last failure). | `qd backup status`, `journalctl -u quality-data-agent`. |
| `WARN lake backups: … does not answer` | The lake's gate or bucket cannot be reached. | The lake machine, its address, the network. |
| `WARN recovery kit: never written` | Nobody holds what a new master needs. | `qd backup kit --out FILE`, keep it. |
| `WARN recovery kit: … no longer reaches the copies` / `… ends …` | The kit kept no longer reaches the copies, or its certificate ends soon. | Write a new one, destroy the old. |
| `FAIL backup key: …` | The key is missing: no copy can be made. | Restore `backup.key` from the kit (`qd backup kit import`). |
| `WARN backups: the newest … is … h old` | No backup here lately. | `qd backup`. |

The age that warns is 36 hours.

## Put the installation back on a new master

When the master is lost and the lake machine is not:

1. Make a new server with the **same address** the old master had (the
   joined machines reach the master by it) and the same operating system
   requirements as in [Install](../install/).
2. Copy the recovery kit to it (`/root/qd-kit.toml`, `0600`).
3. Run `install.sh` as for a first install, with the same installation
   code, **machine name** and **domain**, and `--restore-from` the kit (no
   `--version`: the copy's own is installed):

   ```console
   $ sudo ./install.sh --code qdc1-… --machine-name qd-master \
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

4. Check with `qd doctor`. The joined machines (the lake, Trino's
   workers) keep working without joining again: they trust the same CA,
   and the core knows them. People sign in as before; the browsers that
   trusted the installation's CA keep trusting it.
5. Write a new recovery kit (`qd backup kit --out FILE`): the old one
   still reads the copies, but carries the old server's certificate.
6. Revoke the lost master's enrolment at the release origin, as the
   publisher (`install.sh` prints the old serial):

   ```console
   $ qsdk revoke --ca-cert ~/qd-ca/ca.pem --ca-key ~/qd-ca/ca.key \
       --trust-anchor-arn arn:aws:rolesanywhere:…:trust-anchor/… --serial 6DD667107363537F897324B9D1F2A719
   ```

   The installation keeps its id: the new master enrolled under the same
   installation code with a new certificate.

### If the address must change

The joined machines know the master by its address. A new master on
another address needs `--address NEW` at install, and each joined
machine pointed at it again (rejoin it from **Settings**, **Machines**).
Keeping the old address avoids both.

### If the lake machine is lost too

There is nothing on the lake to restore from. With a target of the
entity (above), restore from it: install the same version, domain and
machine name, then `qd backup remote set` (the same bucket),
`qd backup key import --replace` (the key from the kit) and
`sudo qd restore --from-remote latest --from remote` with the service
stopped. Join new lake machines after.
