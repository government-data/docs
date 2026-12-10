---
title: Install Government Data
description: The installer that puts Government Data on an organisation's server, what the server needs, and the command that runs it.
sidebar:
  label: Install
---

**For** whoever supports an installation and puts it on the organisation's
server. The installer sets up the platform's core and the agent, which
then installs every module of the version, Quality Data among them. **At
the end** the platform runs on the server and its first administrator has
a link to choose their password.

## Requirements

### Machines

An installation runs on several Linux machines: the main server, where
the installer runs, and the machines that join it afterwards from
**Settings**, **Execution**. The sizes are proposed starting points for a
first installation, not measurements: size the lake from the data it will
copy from the sources.

| Machine | How many | Disk | CPU | RAM | Reached by people |
| ------- | -------- | ---- | --- | --- | ----------------- |
| Main server | 1 | 500 GB SSD | 8 vCPU | 32 GB | Yes, on 443 (HTTPS) |
| Lake server | 1 | 4 × 4 TB | 4 vCPU | 16 GB | No |
| Trino worker | 1 to start; more for big data | 100 GB SSD | 8 vCPU | 16 GB | No |
| Lake replica (optional) | 1, at another site | As the lake | 2 vCPU | 8 GB | No |

What fills each one first: the main server's memory (it holds the most
services at once), the worker's memory (a query runs in it and spills to
its disk past it) and the lake's disk (it grows with every cut).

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
- **The main server's machine name**, resolvable from the other machines
  (DNS or `/etc/hosts`): a joining machine stops if it does not resolve.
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

The command, run as root in the folder holding the installer, the agent
and the index key that come with the installation:

```sh
sudo ./install.sh --code CODE \
  --index-key index-key.pem \
  --machine-name qd-master.example.org \
  --agent ./quality-data-agent \
  --admin-email admin@example.org \
  --timezone America/Bogota \
  --install-docker
```

- `--code` is the installation's code: it is generated automatically
  when the installation is created and stays tied to it, so there is
  nothing to ask for. It carries the installation's identifier and the address people type (`--domain`). It
  is not a secret.
- `--admin-email` creates the first administrator with that address and
  prints, in that terminal only, its one-time link to choose the password.
  It prints it once: running the command again prints no new link (the one
  handed out stays valid); add `--admin-link`, or run
  `qd admin-link ADDRESS`, to get a new one;
  `--timezone` sets the platform's time zone (an IANA name, such
  as `America/Bogota` or `UTC`); `--install-docker` installs Docker on
  Ubuntu 24.04 or 22.04 or Debian 12 when the server has none. All three
  are optional.
- `--restore-from KIT` installs a new master straight into the newest
  copy of a lost one, from its recovery kit: see
  [Backups and recovery](../backups/#put-the-installation-back-on-a-new-master).
- The installer does not touch the server's operating system updates:
  they are the company's IT's, with its own process; `qd doctor` reports
  a pending reboot, waiting security updates and a Docker outside the
  supported versions (see [Security updates](../security-updates/)).
  `--security-updates`, from older commands, is ignored.
- The first run stops with exit code 10 and prints the server's
  certificate request. You sign it on your
  machine (`qsdk sign-enrolment`) and run the same command again
  with `--certificate certificate.pem` added.

### From an origin that is not AWS's

When the publisher serves the versions from another place (any
S3-compatible service, an HTTPS server or CDN, another registry; see
[Release origin](../release-origin/)), name it instead of `--code`:

```sh
sudo ./install.sh --installation ID --domain data.example.org \
  --origin-url https://releases.example.org/quality-data --origin-auth mtls \
  --registry registry.example.org:5000/quality-data \
  --registry-auth basic --registry-username puller --registry-password-file registry-password \
  [--origin-ca-file ca.pem] \
  --index-key index-key.pem --machine-name qd-master.example.org \
  --agent ./quality-data-agent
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
  `/etc/quality-data/origin/`, never in `agent.toml`; the files given can
  be deleted afterwards. The agent reads the `agent.toml` this makes
  before it is kept.

Whatever the origin, the installer and the agent verify the index's
signature with the pinned key, each package's SHA-256 and the images by
digest.

Two names and an address go in the installer, and it checks them:

- **The address people type** (`--domain`), such as `data.example.org`.
- **The server's own machine name** (`--machine-name`), the name the
  installation's other machines reach it by. It must not be the address
  people type: the installer refuses the two being equal.
- **The server's address** on the network the joined machines reach it
  by (`--address`). Left out, the installer keeps the one it had or takes
  the address of the server's default route, and says which.

Running the installer again with a changed setting recreates only the
core's services that read it and restarts the agent, so the change applies
at once.

## Once installed

`sudo qd doctor` checks what the installation needs and says how to put
right whatever fails; `sudo qd status` shows the installed version and its
modules. Every command of the agent is in [The agent
(qd)](../stack/agent/#its-commands).

## What you hand over

The address people type and the first administrator's one-time link to
choose their password, with their e-mail; and, if the browser warns about
the site's certificate, which certificate to trust on the computers that
will open the platform. From there the administrator follows [Getting
started: administrator](../start-admin/).
