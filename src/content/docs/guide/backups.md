---
title: Backups and recovery
description: For whoever runs the installation's server, what the agent backs up and what it leaves out, how to copy every backup off the server to an S3-compatible bucket, encrypted, and how to put the installation back on a new server from such a copy.
sidebar:
  label: Backups and recovery
---

**For** whoever runs the installation's server: you have a shell on the
core's server and `sudo`. **At the end** every backup is also kept off the
server, encrypted, you hold the key that reads it, and you know how to put
the installation back on a new server if the old one is lost.

## What a backup holds

The [agent](../stack/agent/) takes a backup before every update, and,
once a target is set (below), one of its own every day when no update
made one. A backup is a folder under `/var/lib/quality-data/backups/`,
named by its time (`20261209T032257456Z`); the newest 10 are kept there.
It holds:

- every database of the installation's PostgreSQL (the core's, Quality
  Data's, the orchestrator's, Superset's), each dumped and read back whole,
  and the roles with their passwords (`globals.sql`);
- the volumes each module marks as critical: the core's Settings key,
  Quality Data's catalog (Dolt), Grafana's database, the query engine's
  catalogs;
- the files each module marks as keys: the core's `.env` and secrets, the
  installation's CA, the modules' signing keys.

Left out on purpose, each module's manifest says why:

| Left out | Why |
|---|---|
| The web's Let's Encrypt certificates | Traefik issues them again at its first start. |
| Superset's cache and sessions (Valkey) | Rebuilt from Trino; people sign in again. |
| Loki's, Mimir's and Alloy's local data | Write-ahead logs: logs and metrics are in the lake. A lost server loses what was not shipped yet, about two hours at most. |
| PostgreSQL's data folder | Its databases are in the dumps. |
| The lake (RustFS) | Kept by its replica, not by backups. |
| Trino's workers' and the query engine's spill | Working files. |

The lake machines and Trino's workers keep their own pieces: they are not
in the master's backup nor in its off-host copy.

## Keep a copy off the server

A backup on the server is lost with the server. Give the agent a bucket of
an S3-compatible service (AWS S3, MinIO, RustFS, Ceph, a provider's object
storage) and an access key that may list, read, write and delete in it.
Use a bucket for this alone, ideally in another site or account.

1. Set the target. The access key's secret is read from standard input,
   never from the command line:

   ```console
   $ sudo qd backup remote set --bucket entity-qd-backups \
       --endpoint https://s3.example.org:9000 --access-key-id QDBACKUP01
   secret access key:
   target s3://entity-qd-backups/quality-data at https://s3.example.org:9000 written to /etc/quality-data/offsite/target.toml (0600)
   new backup key 6e0e334fa34b67cc: run `qd backup key show` and keep its text off this server; without it no copy can be read on another server
   s3://entity-qd-backups/quality-data at https://s3.example.org:9000 answers: listed (0 copies), a probe written, read back and deleted
   ```

   Without `--endpoint` it is AWS S3 (`--region`, default `us-east-1`).
   `--prefix` is the folder in the bucket (default `quality-data`).

2. **Keep the backup key off the server.** Every copy is encrypted
   (AES-256-GCM) on the server with a key only the server holds; the
   bucket's owner reads nothing. Without that key no copy can be read, by
   anyone. Print it once and keep the line in a password manager or a
   safe:

   ```console
   $ sudo qd backup key show
   the backup key 6e0e334fa34b67cc: keep this line off this server (a password manager, a safe); with the target it reads every copy
   qdbk1:…
   ```

3. Take a backup now and see it copied:

   ```console
   $ sudo qd backup
   the service runs: it takes the backup and copies it at its next round (within a minute); qd backup status says how it went
   $ sudo qd backup status
   target:   s3://entity-qd-backups/quality-data at https://s3.example.org:9000 (keep 14 copies, 30 days; a backup every 24 h)
   key:      6e0e334fa34b67cc
   backup:   20261209T032257456Z  copied 2026-12-09 03:23:10 UTC
   ```

From then on the service copies every whole backup within a minute of
taking it, the one before each update included, and takes one of its own
every 24 hours (`--every-hours`, 0 for never). It keeps the newest 14
copies (`--keep`) and none older than 30 days (`--keep-days`), never
removing the newest; with both at 0 it removes none, and the bucket's own
rules decide (the access key may then lack delete; an object lock or
versioning protects the copies from a server that was broken into).

`qd backup list` lists the copies in the bucket; `qd backup verify NAME`
reads one back into a scratch folder, checking every part and every file's
SHA-256, and removes it.

### Watch it

`qd doctor` says whether it is working:

| Line | Meaning | What to do |
|---|---|---|
| `PASS off-host backups: 14 whole copies …` | The newest copy is recent. | Nothing. |
| `WARN off-host backups: none` | No target: backups are on this server only. | Set one (above). |
| `WARN off-host backups: the newest copy … is 50 h old` | Copies stopped (the line ends with the last failure). | `qd backup status`, `journalctl -u quality-data-agent`. |
| `WARN off-host backups: … does not answer` | The bucket cannot be reached. | The network, the endpoint, the access key. |
| `WARN backup key: key … was never shown` | Nobody has the key. | `qd backup key show`, keep it. |
| `WARN backups: the newest … is … h old` | No backup here lately. | `qd backup`. |

The age that warns is 36 hours (`--warn-after-hours`).

## Put the installation back on a new server

When the master is lost, on a new server:

1. Install the **same version** the copy was taken at, with the **same
   domain and machine name** (the copy's name and version are in `qd
   backup list` and `qd backup verify NAME`): see
   [Install](../install/) (`install.sh --version`). Add or remove modules
   to have the same ones.
2. Stop the agent's service, set the same target, and give it the key:

   ```console
   $ sudo systemctl stop quality-data-agent
   $ sudo qd backup remote set --bucket entity-qd-backups \
       --endpoint https://s3.example.org:9000 --access-key-id QDBACKUP01
   $ sudo qd backup key import --replace
   backup key (qdbk1:…):
   the backup key 6e0e334fa34b67cc imported to /etc/quality-data/offsite/backup.key
   ```

   `remote set` made a new key on this server; `--replace` puts yours in
   its place (the other one is kept beside it).
3. Restore:

   ```console
   $ sudo qd restore --from-remote 20261209T032257456Z
   read back /var/lib/quality-data/backups/20261209T032257456Z (7 files, platform 1.4.0, installation …), every file checked
   databases, volumes and keys restored
   app-machine: …
   updater-certificate: …
   every module started and healthy
   restored: start the service again: systemctl start quality-data-agent
   $ sudo systemctl start quality-data-agent
   ```

   It reads the copy back and checks it before stopping anything; a copy
   of another version or other modules, or one sealed with another key,
   is refused there. Then it stops every module, gives the roles their
   passwords of the copy, makes every database again from its dump, puts
   the volumes and keys back (the old `.env`, the CA), has the restored CA
   sign this server's machine and the agent again, and starts the modules.
   If something fails after it stopped them, they stay stopped and the
   copy stays in `/var/lib/quality-data/backups/`.
4. Check with `qd doctor`. The installation's CA is the old one again:
   browsers and machines that trusted it keep trusting it.

Lake machines and Trino's workers are not in the copy. If they survived,
they keep working with the restored master; if not, join new ones
(**Settings**, **Machines**).
