---
title: Install Government Data
description: The installer that puts Government Data on an organisation's server, what the server needs, and the command that runs it.
sidebar:
  label: Install
---

**For** whoever supports an installation and puts it on the organisation's
server. The installer sets up the platform's core and the agent, which
then installs every module of the version, Quality among them. **At
the end** the platform runs on the server and its first administrator has
a link to choose their password.

## Requirements

### Machines

An installation runs on several Linux machines: the main server, where
the installer runs, and the machines that join it afterwards from
**Settings**, **Machines**. The sizes are proposed starting points for a
first installation, not measurements: size the lake from the data it will
copy from the sources.

| Machine | How many | Disk | CPU | RAM | Reached by people |
| ------- | -------- | ---- | --- | --- | ----------------- |
| Main server | 1 | 500 GB SSD | 8 vCPU | 32 GB | Yes, on 443 (HTTPS) |
| Lake server | 1 | System disk, plus **one** blank data disk for the lake; both sized as in [The lake machines' disks](#the-lake-machines-disks) | 4 vCPU | 16 GB | No |
| Trino worker | 1 to start; more for big data | 100 GB SSD | 8 vCPU | 16 GB | No |
| Lake replica (optional) | 1, close to the lake server (same network segment) | As the lake server, both disks: one data disk at least as big | 2 vCPU | 8 GB | No |
| Lake pool (later, once the lake outgrows one machine) | 4 per pool, none at install ([Lake pools](../lake/pools/)) | Each a system disk and **one** blank data disk, sized as the lake server's | 4 vCPU | 16 GB | No |

What fills each one first: the main server's memory (it holds the most
services at once), the worker's memory (a query runs in it and spills to
its disk past it) and the lake's disk (it grows with every cut).

A lake machine has **one** data disk, kept under DRBD so a replica can be
added later; it grows by growing that disk. The replica keeps a
synchronous copy, so it must be close to the lake server, not at another
site. Without a replica, the lake machine's system disk also holds the
dump of the lake's data before every update; with one, an update keeps the
replica's copy apart instead. See [Layouts](../lake/layouts/), [The lake's copies](../lake/copies/)
and [Backups and the lake](../lake/backups-and-the-lake/).

### The lake machines' disks

Each lake machine (the lake server and every replica) needs two disks
sized together:

:::caution[Joining erases the data disk]
Joining a lake machine formats its data disk: everything on it is lost.
Give it a blank disk; see [Before you join: the data disk is
erased](../lake/layouts/#before-you-join-the-data-disk-is-erased).
:::

- **The data disk** holds the lake and the core's backups. Every cut adds
  to the lake, and every backup (one a day, and one before each update) is
  copied to the lake's backups store, where it stays **locked for 30
  days** ([Backups](../backups/)): nothing removes it sooner. Size it for
  the lake plus 30 days of backups, with a quarter more, so that it stays
  under `qd doctor`'s 80 % warning. Every copy's data disk is at least as
  big: the lake takes the smallest.
- **The system disk** holds the role backup of a lake **without a
  replica**. Before each update, `qd-node` on the machine holding the lake
  dumps the lake's whole data (backups included) to
  `/var/lib/qd-node/backups` and keeps it until the next update's dump is
  read back: the disk holds that dump and the next one beside it.
  `QD_BACKUP_DIR` in `/etc/qd-node/qd-node.env` names another disk for the
  dumps instead. With a DRBD replica up to date, an update keeps the
  replica's copy apart as its rollback point and does not dump the lake
  ([Backups and the lake](../lake/backups-and-the-lake/#a-copy-kept-apart-instead-of-the-dump));
  only an update made while the replica is down or behind dumps it.

The rule:

| Disk | At least |
| ---- | -------- |
| Data | 1.25 × (the lake + 30 days of backups) |
| System (or the dumps' disk), without a replica | 10 GB + 2.2 × the data disk |

For example, the development machines: a lake of 0.6 GB and backups of
about 0.5 GB each, many of them (several updates a day: 12 GB of locked
backups in a week), on a **30 GB** data disk and an **80 GB** system disk.

Before it breaks: `qd doctor` warns (`lake disk`) when the lake is 80 %
full (`QD_DOCTOR_LAKE_FULL_PERCENT` sets another threshold) and (`lake
backup room`) when the lake would be dumped and a lake machine has less
room for the dump than the lake needs (its data and a tenth); Grafana's machines alerts warn at 10 % free
on any disk. An update that would dump the lake refuses before it stops
anything when the machine holding the lake has no room for its dump (`not updated: no room for a
role backup: lake-1, which holds the lake, has … bytes free …`). To grow
the data disk, see [Capacity](../lake/capacity/#grow-the-disk); to grow the
system disk, grow the virtual disk, then `growpart` and `resize2fs` (or
your file system's tool) on the machine.

:::caution[To be confirmed]
The lake machines run the lake's DRBD kit built for Ubuntu 24.04 (amd64).
:::

### Software, on every machine

- **Linux with systemd**: Ubuntu, Debian, Red Hat Enterprise Linux or a
  derivative.
- **Docker Engine 29.4.1 or newer with its Compose plugin 5.1.3 or
  newer.** The installer refuses an older one. On the main server,
  `--install-docker` installs it on Ubuntu 24.04 or 22.04 or Debian 12
  when there is none; elsewhere, install it first.
- **Root access** (`sudo`) for whoever installs.
- `curl`, `sha256sum` and `base64`, present on most systems; a joining
  machine also uses `sed` and `getent`.

### Network and names

- **A private network between the machines.** Only the main server's
  HTTPS port (443) is reached by people; ports 80 and 443 must be free on
  it.
- **The address people type**, such as `datos.example.org`, in your DNS
  pointing to the main server.
- **The main server's machine name**, such as `core` or
  `qd-master.example.org`. No DNS entry is needed: when it does not
  resolve, the installer gives it the server's address in the server's
  own `/etc/hosts`, and the join command Settings shows carries that
  address (`--master-address`), so the joining machine writes it into its
  `/etc/hosts` too. A DNS entry, where you have one, is used as it is.
- **Outbound HTTPS from the main server** to the release origin: by
  default AWS's public endpoints for S3, ECR and IAM Roles Anywhere; or the
  store and registry your publisher names (below). Versions and updates
  come from there. Nothing on the internet connects to the installation.
- **From the Trino workers, the source databases' own ports**, such as
  1433 for SQL Server.
- **Synchronised clocks** on every machine (NTP): the internal
  certificates last about a day.

### Certificate and accounts

- **The web's certificate**, one of three: your organisation's own
  (`--tls-cert` and `--tls-key`); one from Let's Encrypt (`--tls-mode
  acme`, with public DNS for the address and port 80 open); or, by default,
  one the installation's own CA signs, which the computers that open the
  platform must trust.
- **The organisation's mail server** (SMTP or Office 365), to send people
  their activation links.
- **A read-only login on each source database**, for the data to measure.

## Run the installer

The Government Data installer runs on the server, as root. It checks the server, registers it with its certificate
(the only way the server proves who it is when it downloads a version),
downloads the version to install, checks its signature, generates the
installation's passwords, starts the platform and makes it start with the
server. Running it again does only what is missing and keeps the data and
the passwords.

### The command

On the server, one line:

```sh
curl -fsSLO https://github.com/government-data/sdk/releases/latest/download/install-government-data.sh && sudo bash install-government-data.sh
```

The script downloads the installer release, checks it, then asks, one
question at a time (a wrong answer is explained and asked again; the
value in brackets is taken with Enter):

1. **The entity's name**, the organisation installing it.
2. **Contact e-mail**: the publisher's enrolment service sends a 6-digit
   code there, and it is the installation's contact.
3. **The platform's domain**, the address people will type
   (`data.entity.example`).
4. **The first administrator's e-mail** [the contact e-mail].
5. **This server's machine name** [its `hostname -f`]: a name of its own,
   not the domain, that the other machines reach it by. It needs no DNS
   entry (see [Network and names](#network-and-names)).
6. **The platform's time zone** [the server's], an IANA name such as
   `America/Bogota`.
7. **Docker**, only when the server has none: on Ubuntu 24.04 or 22.04 or
   Debian 12 it offers to install it from Docker's own packages; on another
   system it stops and asks you to install Docker Engine 29.4.1 and
   Compose 5.1.3 or later first. A Docker already there is never changed.

It then shows a summary and asks **Continue?**. After that:

- It registers the installation and says where the code went
  (`a 6-digit code was sent to i***@entity.example`). Type the **6-digit
  code** from that e-mail; it is valid 10 minutes and 5 tries. A wrong
  code says how many tries are left and asks again; `r` sends a new one.
  If the service refuses, it says why: the publisher blocks that address
  or this server's IP address (ask the publisher), too many registrations
  today (try tomorrow), the mail could not be sent or the service is busy
  (try again later), the service does not answer (check the server's
  access to it).
- It runs the installer, which gets the server's certificate from the
  service by itself: nothing goes back and forth with the publisher.
- **Progress**: short lines such as `install: images 3/24` and
  `install: lake-rustfs: provisioned and started`; the agent's detailed
  log goes to `/var/lib/government-data/updater/install.log`.
- **The administrator's link** is printed in that terminal only, once,
  as soon as the core runs, with what to do next, in order (only while no
  lake machine is approved yet); at the end the run only
  says it was printed above. Running the command again once installed
  prints no new link (the one handed out stays valid). For an unattended
  run or a lost link, run `sudo qd admin-link ADDRESS` on the server: it
  prints a link while the password is not chosen yet; once it was chosen
  and then lost, with no outgoing mail, add `--force`.
- **The installation's CA**: unless you gave your own certificate, the
  web's certificate is signed by the installation's own CA. The installer
  prints where that CA is, its SHA-256 and how to download it; trust it on
  each computer that opens the platform: see [Trust the installation's
  CA](#trust-the-installations-ca).
- **The lake machine.** The installer then installs the core and **waits
  up to 60 minutes for a lake machine to join and be approved**: the
  modules that keep their data in the lake cannot start without one. It
  says so ("waiting for a lake machine to be approved"), adds a line every
  two minutes, and goes on by itself once one is. Do the join while it
  waits, from a browser and the lake machine: see [While the installer
  waits for the lake](#while-the-installer-waits-for-the-lake). Waiting is
  a step, not a failure: if no lake machine was approved in those 60
  minutes, it **pauses** (exit status 13, `paused: waiting for a lake
  machine (nothing failed)`), lists the steps again and says to run the
  same command once the machine is approved; Ctrl-C while it waits is
  safe too (exit status 130). Either way, running the same command again
  resumes where it stopped.

**Running it again** (`sudo bash install-government-data.sh`) asks
nothing: the answers are kept, root only, in
`/opt/government-data-installer`, with the checked installer it reuses.
It resumes where it stopped. The enrolment token the service gives is
internal: it is never shown, is kept in a root-only file only until the
server holds its certificate, and is never stored with the answers.

The installer does not touch the server's operating system updates: they
are the company's IT's, with its own process; `qd doctor` reports a
pending reboot, waiting security updates and a Docker outside the
supported versions (see [Security updates](../security-updates/)).

#### When the terminal pastes `^[[200~`

Some terminals wrap pasted text in markers (bracketed paste) that a shell
without support for them takes as text: the command then starts with
`^[[200~` and fails. Turn the markers off in that terminal, then paste
again:

```sh
printf '\e[?2004l'
```

or let bash handle them: `export TERM=xterm-256color; bind 'set enable-bracketed-paste on'`.
Typing the short command by hand works too. The script removes such
markers from the answers it reads.

#### Without questions, for automation

With `--yes`, or with no terminal, the script asks nothing and takes
everything from its options; a run that has no 6-digit code yet registers,
stops with exit status 11 and says to run again with
`--verification-code`. A wrong code stops with 11 too and says how many
tries are left; `--verification-code r` sends a new code (the one sent
before no longer serves) and stops with 11:

```sh
sudo bash install-government-data.sh --yes --entity "Example Entity" --email infrastructure@entity.example --domain data.entity.example
```

```sh
sudo bash install-government-data.sh --yes --verification-code 123456
```

| Option | What |
| ------ | ---- |
| `--entity NAME` | The entity's name (2 to 120 characters, no quotes). |
| `--email ADDRESS` | The contact e-mail the 6-digit code goes to. |
| `--domain NAME` | The platform's domain. |
| `--verification-code N` | The 6-digit code that e-mail carried; `r` sends a new one. |
| `--admin-email ADDRESS` | The first administrator (default: `--email`). |
| `--machine-name NAME` | This server's machine name (default: `hostname -f`). |
| `--timezone ZONE` | The platform's time zone (default: the server's). |
| `--install-docker yes\|no` | Install Docker when missing (default `yes`, on the systems above). |
| `--platform-version V` | Install platform version `V` even if its rollout does not reach this installation yet or the publisher paused it (a withdrawn one is refused). Without it the installer takes the newest version that already reaches this installation, and stops with "the index has no version for this installation" when none does: the publisher tells you which version to give. |
| `--installer-version V` | Another installer release than the script's own. |
| `--enrol-url URL` | Another enrolment service than the installer's. |
| `--token-file FILE` | A one-time enrolment token the publisher made (`qsdk new-installation`, or `qsdk token renew` for a new server) instead of registering: the entity, contact and 6-digit code are not asked. |
| `--code-file FILE`, `--code CODE`, `--certificate FILE` | An installation code the publisher made instead of registering (below). |
| `--yes` | Ask nothing. |
| `-- OPTIONS…` | Everything after `--` goes to `install.sh` as is: `-- --address 10.0.0.5`, `-- --tls-mode acme --acme-email infrastructure@entity.example`, `-- --restore-from kit.toml`. See [Every option of the installer](#every-option-of-the-installer). |

Exit status: 0 installed; 1 a step failed (run it again); 2 a refusal
(it says why); 10 waiting for a signed certificate (code path); 11
waiting for the e-mailed code; 12 a restore waiting for its commands; 13
paused, waiting for a lake machine to be joined and approved (run it
again then); 130 interrupted (run it again). `--restore-from KIT` (after `--`) installs a new master
straight into the newest copy of a lost one: see
[Backups and recovery](../backups/#put-the-installation-back-on-a-new-master).

#### With an installation code from the publisher

When the publisher made the installation (`qsdk new-installation`) and
sent its **installation code** (a long line starting with `qdc1-`), or
the installer release has no enrolment service yet, the script asks for
that code instead of the entity, the contact and the domain: paste it, or
give the path of a file holding it (`code.txt`). The code is not a
secret. Then the first run stops with exit code 10 and prints the
server's certificate request (also in
`/etc/government-data/enrolment/request.csr`): send it to the publisher,
who signs it (`qsdk sign-enrolment`) and sends back `certificate.pem`.
Put that file at `/opt/government-data-installer/certificate.pem` (or
give `--certificate FILE`) and run `sudo bash install-government-data.sh`
again. Without a terminal: `--code-file code.txt --admin-email ADDRESS`.

### Check the script, or install without it

The script is itself in its release's signed `SHA256SUMS`
(`install-government-data.sh`), so it can be
checked as the tarball is below before running it.

To do the script's work by hand: the installer is published as a signed
release, for example
[the 1.4.5 installer](https://github.com/government-data/sdk/releases/tag/v1.4.5).
The installer's number is its own, not the platform version it installs.
It carries `government-data-installer-1.4.5.tar.gz` (the
installer, its systemd units, the agent for x86_64 and the index key),
`SHA256SUMS`, its signature `SHA256SUMS.asc` and the public key that
signs it, `release-signing-key.asc`. The tarball is the only way to
install. The loose `government-data-agent-x86_64` and `index-key.pem`
beside it are copies
of the tarball's files for checking their sums only, not a way to
install.

`SHA256SUMS` is signed with the release signing key, an OpenPGP key
named **Government Data release signing**, whose fingerprint is:

```text
1F0A 443D 7616 4E29 30C7  2642 3B90 295C CA40 E3FF
```

The key is also on this site:
[release-signing-key.asc](../../release-signing-key.asc). Whichever copy
you take, check that its fingerprint is this one before you import it.

On the server:

First download the release and show the key's fingerprint, in one line:

```sh
base=https://github.com/government-data/sdk/releases/download/v1.4.5 && curl -fLO "$base/government-data-installer-1.4.5.tar.gz" && curl -fLO "$base/SHA256SUMS" && curl -fLO "$base/SHA256SUMS.asc" && curl -fLO "$base/release-signing-key.asc" && curl -fLO "$base/install-government-data.sh" && gpg --show-keys --with-fingerprint release-signing-key.asc
```

If it is the fingerprint above, import the key, check the signature and the
sums, and unpack the installer, in one line (each step runs only if the one
before it passed):

```sh
gpg --import release-signing-key.asc && gpg --verify SHA256SUMS.asc SHA256SUMS && sha256sum --check --ignore-missing SHA256SUMS && tar xzf government-data-installer-1.4.5.tar.gz && cd government-data-installer-1.4.5
```

- `gpg --show-keys` must show the fingerprint above. `gpg --verify` must
  say **Good signature from "Government Data release signing"** with that
  fingerprint (a warning that the key is not certified with a trusted
  signature is expected);
  `sha256sum` must print `government-data-installer-1.4.5.tar.gz: OK` and
  `install-government-data.sh: OK`. If either fails, do not run anything
  from the download. With both checked you can run the script itself,
  `sudo bash ../install-government-data.sh` from the installer's folder, or
  go on by hand below.
- Use the tarball: `install.sh` reads `docker-apt.sh` and the systemd
  units beside it, so a loose `install.sh` does not install by itself.
- The tarball's `index-key.pem` is the key the version index is checked
  with; the installer refuses it if it is not the one the installation
  code names.

Then, as root in the folder the tarball made, in one line:

```sh
sudo packaging/install.sh --code "$(cat code.txt)" --index-key index-key.pem --agent ./government-data-agent --machine-name qd-master.entity.example --admin-email admin@entity.example --timezone America/Bogota --install-docker
```

- `--index-key` and `--agent` are the tarball's own files; `--agent` is
  needed with `--code` (the agent reads the code) and must be executable
  (the tarball keeps its mode; a copy that lost it is refused with
  `chmod +x` as the fix).
- The stops are the code path's: exit 10 for the certificate (run the
  same command again with `--certificate certificate.pem` added), exit 13
  when no lake machine was approved within 60 minutes (run it again once
  one is). `--version V` is the script's
  `--platform-version`; `--admin-link` asks for a new administrator's
  link once installed; `--security-updates`, from older commands, is
  ignored.

### While the installer waits for the lake

The core already answers at the address people type while the second run
waits, so the lake machine is joined then. Right before it waits, the
installer prints the administrator's link and, while no lake machine is
approved, what to do next, in order:

```text
install: the first administrator, admin@example.org:
    administrator created, pending: choose the password at
    https://data.example.org/activate#…
install: https://data.example.org uses a certificate this installation's own CA signs: trust that CA on each computer that opens it
install:   the CA: /opt/government-data/core/ca/ca.crt on this server, SHA-256 3F:A1:…
install:   …
install: next, in this order:
install:   1. open the link above and choose the password
install:   2. sign in at https://data.example.org and open Settings → Machines
install:   3. add a machine with the role lake: it shows a join command
install:   4. run that join command as root on the lake machine
install:   5. back in Settings → Machines, approve that machine
install: the install waits for it (up to 60 minutes) and then goes on by itself
install: waiting for a lake machine to be approved (up to 60 minutes; Ctrl-C is safe: run the install again to go on)
```

1. In a browser, open the link and choose the password. Without
   `--admin-email`, or if the link was lost, `sudo qd admin-link ADDRESS`
   in another terminal on the server prints one (add `--force` once the
   password was chosen).
2. Sign in, go to **Settings**, **Machines** and copy the join command
   for the lake role.
3. Run it as root on the lake machine (see [Joining a
   machine](#joining-a-machine)), then approve the machine in
   **Settings**, **Machines**.

The waiting installer then goes on by itself and, at its end, says the
link was printed above. The Trino worker and a lake replica can join the
same way, now or later; the installer waits for the lake machine only. If
it paused (no lake machine approved within 60 minutes) or you stopped it,
run the same command again: it resumes and prints a fresh link while the
password is not chosen yet.

### Trust the installation's CA

Unless the installation has your organisation's certificate
(`--tls-cert`) or Let's Encrypt's (`--tls-mode acme`), the web's
certificate is signed by the installation's own CA, made at install time
and new on each reinstall. Browsers warn until the computer trusts that
CA. The installer prints its place on the main server
(`/opt/government-data/core/ca/ca.crt`) and its SHA-256. On each computer
that opens the platform, download it and check that the SHA-256 printed
is the installer's:

```sh
curl -fsSk -o government-data-ca.crt https://data.example.org/api/install/ca.crt && openssl x509 -in government-data-ca.crt -noout -fingerprint -sha256
```

Then trust it, with one of:

| System | Command |
| ------ | ------- |
| Ubuntu or Debian | `sudo cp government-data-ca.crt /usr/local/share/ca-certificates/ && sudo update-ca-certificates` |
| Chrome or Chromium on Linux (its own store) | `certutil -d sql:$HOME/.pki/nssdb -A -t C,, -n government-data -i government-data-ca.crt` |
| Firefox | Settings → Privacy & Security → Certificates → View Certificates → Authorities → Import, then "Trust this CA to identify websites" |
| macOS | `sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain government-data-ca.crt` |
| Windows (as administrator) | `certutil -addstore -f Root government-data-ca.crt` |

Restart the browser afterwards. `certutil` on Linux comes with the NSS
tools (`libnss3-tools`). After a reinstall the CA is a new one: remove the
old one and trust the new.

### From an origin that is not AWS's

When the publisher serves the versions from another place (any
S3-compatible service, an HTTPS server or CDN, another registry; see
[Release origin](../release-origin/)), name it instead of `--code`:

```sh
sudo packaging/install.sh --installation ID --domain data.example.org --origin-url https://releases.example.org/government-data --origin-auth mtls --registry registry.example.org:5000/government-data --registry-auth basic --registry-username puller --registry-password-file registry-password --index-key index-key.pem --machine-name qd-master.example.org --agent ./government-data-agent
```

- `--origin-url` is `s3://BUCKET[/PREFIX]` (with `--origin-auth
  roles-anywhere` and the three ARNs and `--region`, `access-key` with
  `--access-key-file`, or `none`; `--origin-endpoint URL` for an
  S3-compatible service) or `https://HOST[:PORT]/PATH` (`--origin-auth
  mtls`, the server asks for this server's certificate, or `none`).
- `--registry` is any OCI registry; `--registry-auth` is `basic` (with
  `--registry-username` and `--registry-password-file`), `mtls` or `none`
  (the default); left out with `roles-anywhere`, the account's ECR.
- `--origin-ca-file` names a private CA the store and the registry are
  checked with.
- The secrets go from their files only to root-only files under
  `/etc/government-data/origin/`, never in `agent.toml`; the files given can
  be deleted afterwards. The agent reads the `agent.toml` this makes
  before it is kept.

Whatever the origin, the installer and the agent verify the index's
signature with the pinned key, each package's SHA-256 and the images by
digest.

Two names and an address go in the installer, and it checks them:

- **The address people type** (`--domain`), such as `data.example.org`.
- **The server's own machine name** (`--machine-name`), the name the
  installation's other machines reach it by. It must not be the address
  people type: the installer refuses the two being equal. When it (or the
  address people type) does not resolve on the server, the installer adds
  a line to `/etc/hosts` with the server's address, marked
  `# government-data install`.
- **The server's address** on the network the joined machines reach it
  by (`--address`). Left out, the installer keeps the one it had or takes
  the address of the server's default route, and says which.

Running the installer again with a changed setting recreates only the
core's services that read it and restarts the agent, so the change applies
at once.

## Every option of the installer

`sudo packaging/install.sh --help` prints the installer's own notes. Every option
takes a value except `--install-docker` and `--admin-link`; an unknown
option is refused before anything changes.

**The installation and where its versions come from**

| Option | What it does |
| ------ | ------------ |
| `--code CODE` | The installation's code (`qsdk new-installation`): it gives `--installation`, `--region`, `--bucket`, the three ARNs, `--channel` and `--domain`. One of those given as well must equal the code's, and `--index-key` must be the key the code names. The agent reads it, so it needs `--agent` (or an agent already installed). |
| `--installation ID` | The installation's identifier, without `--code`. A server already enrolled for another installation is refused: it is reinstalled, not taken over. |
| `--channel stable\|patch` | The channel it follows; `stable` by default. |
| `--region REGION` | The AWS region of the origin; `us-east-1` by default. |
| `--bucket NAME`, `--trust-anchor-arn ARN`, `--profile-arn ARN`, `--role-arn ARN` | AWS's origin: the release bucket, read with IAM Roles Anywhere, and its account's ECR. Required (all four) without `--origin-url`. |
| `--origin-url`, `--origin-auth`, `--origin-endpoint`, `--origin-ca-file`, `--access-key-file` | Any other origin: see [From an origin that is not AWS's](#from-an-origin-that-is-not-awss). The three ARNs go with `--origin-auth roles-anywhere` only. |
| `--registry`, `--registry-auth`, `--registry-username`, `--registry-password-file` | The registry of such an origin; `--registry` is required unless the origin is read with Roles Anywhere (then the account's ECR). |
| `--signing-helper FILE` | Roles Anywhere's `aws_signing_helper` from this file instead of downloading it; either way it must match its pinned SHA-256, and one already installed is kept. Only for an origin read with Roles Anywhere. |
| `--index-key FILE` | The public key the version index is checked with (the installer tarball's `index-key.pem`). |
| `--token-file FILE`, `--token TOKEN` | The one-time enrolment token (`install-government-data.sh` hands it in a 0600 file): the agent checks its check character, trades it at the enrolment service for the installation's code and then for its certificate, with the key made on the server. No exit 10. Not with `--code`. The code is kept in `/etc/government-data/enrolment/code`, so a run again needs neither. |
| `--enrol-url URL` | The enrolment service, by default the one the installer release names (`GD_ENROL_URL` overrides it). |
| `--certificate FILE` | The enrolment certificate signed by the publisher (`qsdk sign-enrolment`), on the second run. |
| `--agent FILE` | The agent to install, or to replace the installed one with (the running service is restarted into it). Needed the first time. With `--code` it must be executable (`chmod +x FILE`). |
| `--version VERSION` | The version of the index to install; with `--restore-from`, it must be the copy's. |
| `--helper-image REPO@sha256:DIGEST` | The small image the agent runs to empty a volume before a restore and to write the other machines' names into running containers, when the installation's registry does not hold it at its default place. Without it, the one already in `agent.toml` is kept. |

**The server**

| Option | What it does |
| ------ | ------------ |
| `--domain DOMAIN` | The address people type. Given by `--code`. |
| `--machine-name NAME` | This server's own name, by which the other machines reach it; never the same as `--domain`. Required. |
| `--address IP` | This server's address (IPv4 or IPv6) on the network the joined machines reach it by; left out, the one it had, or the default route's. |
| `--updater-name NAME` | The name in the update agent's own certificate from the core; `updater` by default. |
| `--tls-mode file\|acme` | The web's certificate: `file` (the default: `--tls-cert` and `--tls-key`, or one the installation's CA signs) or `acme` (Let's Encrypt). |
| `--tls-cert FILE`, `--tls-key FILE` | The organisation's certificate and its key, together, with `--tls-mode file`. The key must be the certificate's and have no passphrase; a certificate that does not name `--domain` is warned about. |
| `--acme-email ADDRESS` | Let's Encrypt's contact; required with `--tls-mode acme`, refused without it. |
| `--install-docker` | Install Docker on Ubuntu 24.04 or 22.04 or Debian 12 when there is none. No value. |

**After installing**

| Option | What it does |
| ------ | ------------ |
| `--admin-email ADDRESS` | Make the first administrator and print its one-time link in the installer's output, once a run, as soon as the core runs (before the wait for the lake). Otherwise, or later: `sudo qd admin-link ADDRESS [--force]`. |
| `--admin-link` | With `--admin-email`, print a new link even if one was printed before. No value. |
| `--timezone ZONE` | The platform's time zone (an IANA name). |
| `--restore-from KIT`, `--restore-name NAME` | Make this server the installation of a recovery kit, from its newest copy in the lake or the copy NAME (see [Backups and recovery](../backups/#put-the-installation-back-on-a-new-master)). `--restore-name` goes with `--restore-from` only. |
| `--security-updates VALUE` | From older commands: accepted and ignored, with a notice. |
| `--root DIR` | Lays everything out under DIR and calls no `systemctl`: for tests. |

Two environment variables change it, both for tests:
`QD_SIGNING_HELPER_SHA256` replaces the pinned SHA-256 of
`aws_signing_helper`, and `QD_DOCKER_BIN` names the `docker` command it
looks for.

Exit status: **0** installed; **1** a step failed (run it again to
resume); **2** a usage error or a refusal, before anything changes;
**10** waiting for the signed enrolment certificate; **12** a restore on
a new address printed one command per joined machine (run them, then the
installer again); **13** paused, no lake machine approved within 60
minutes (run it again once one is); **130** interrupted (run it again to
resume).

## Joining a machine

The other machines (the lake, Trino's workers, a lake replica) join from
**Settings**, **Machines**, which shows the command that downloads the join
script, checks its SHA-256 and runs it as root. That command carries the
required values (and `--name` for a lake pool's machine); add the others
when needed:

```sh
sh qd-join.sh --url 'https://datos.example.org' --internal-url 'https://qd-master.example.org/api' \
  --role lake --ca-sha256 '…' --token 'qdj_…' [--name NAME] \
  [--master-address IP] [--pin 'sha256//…'] [--disks auto|none|DEVICE[,DEVICE…]]
```

| Option | What it does |
| ------ | ------------ |
| `--url URL` | The address people type, `https://…`: where it joins. Required. |
| `--internal-url URL` | The master's API by its machine name, `https://<master>/api`; that name must resolve on this machine, or `--master-address` be given. Required. |
| `--master-address IP` | The master's address (the command Settings shows carries it): the master's names that do not resolve on this machine (its machine name, `lakegate.` and `trino.` of it, the address people type) are written into `/etc/hosts` at that address, on a line marked `# qd-node repoint`, so no DNS entry is needed. |
| `--role ROLE` | The machine's role, one an installed module declares (`app` and `updater` are the master's own). Required. |
| `--ca-sha256 HEX` | The installation's CA fingerprint: another CA stops it before the token is sent. Required. |
| `--token TOKEN` | The one-time join token; it is never printed. Required. |
| `--name NAME` | The machine's name; by default its host name, in lower case. |
| `--pin sha256//PIN` | Pin the public address's key, instead of trusting the system's roots. |
| `--disks auto\|none\|DEVICE[,DEVICE…]` | For a lake role (`lake`, `lake-replica`) only, the machine's data disk: `auto` (the default for those roles) takes its only blank whole disk (with several blank disks it stops, nothing written, and says how to choose: name one, or ask for the older layout with `QD_JOIN_LAKE_DRIVES=xfs`), `none` takes none, or name it (several only with `QD_JOIN_LAKE_DRIVES=xfs`). A disk that holds anything is never formatted. See [Layouts](../lake/layouts/#how-joining-chooses). |

It installs `qd-node`, the machine's agent, as the `qd-node` service; the
machine then waits for a person to approve it in **Settings**, **Machines**.

On a new installation, the lake machine joins while the installer's second
run waits for it (up to 60 minutes, see [While the installer waits for the
lake](#while-the-installer-waits-for-the-lake)): open the administrator's
link the installer printed before the wait (or `sudo qd admin-link
ADDRESS` on the main server), take the
command from **Settings**, **Machines**, run it on the lake machine and
approve the machine there. Once approved, the installer goes on by
itself; if it had already stopped, run it again and it resumes.
Run again, it writes the same files and keeps the machine's certificate.
Like the installer, it changes nothing in the machine's operating system
updates (`QD_JOIN_SECURITY_UPDATES`, from older commands, is ignored with
a notice). Its other variables are for tests: `QD_JOIN_NO_START=1` stops
before starting the service and skips the checks of systemd and Docker,
`QD_JOIN_ROOT=DIR` writes every file under DIR, `QD_JOIN_DISKS_ONLY=1`
only prepares the disks (with `QD_JOIN_DISK_TYPES` and
`QD_JOIN_DISK_CANDIDATES` to choose which devices `auto` may take), and
`QD_JOIN_LAKE_DRIVES=xfs` asks for the older layout of one XFS drive per
blank disk instead of DRBD (the commands **Add a pool** gives carry it).
A lake machine with several blank disks joins only once one is named or
that layout is asked for.

## Once installed

`sudo qd doctor` checks what the installation needs and says how to put
right whatever fails; `sudo qd status` shows the installed version and its
modules. Every command of the agent is in [The agent
(qd)](../stack/agent/#its-commands).

When the configuration release you apply carries a seed,
`sudo qd config seed --server SQLHOST` on the master creates the tables
its mappings read (empty) in a SQL Server kept for it and saves the
installation's source with that server: [Seed](../stack/agent/#seed).

## What you hand over

The address people type and the first administrator's one-time link to
choose their password, with their e-mail; and, if the browser warns about
the site's certificate, which certificate to trust on the computers that
will open the platform. From there the administrator follows [Getting
started: administrator](../start-admin/).
