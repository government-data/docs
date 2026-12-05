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
`quality-data-agent`) is the agent's command line. `qd --help` lists every
command; `qd --version` prints the agent's version.

### See how the installation is

| Command | What it does |
| ------- | ------------ |
| `qd status` | What is installed (the platform's version and its modules), the update's phase and its last outcome, and an install in progress. Exit status 1 when nothing is installed. |
| `qd doctor` | Checks what the installation needs and, for each check that fails, how to put it right: the domain and the machine name resolve, the web's and the internal certificates, the core answering the installed version, every module's health. Changes nothing; exit status 1 when a check fails. |
| `qd check [--download]` | Checks the way to the published versions end to end: credentials, the signed index, the image registry and one report. With `--download`, also downloads each package of the offered version and checks its fingerprint. Installs nothing. |
| `qd config` | Reads and checks the agent's own settings (`/etc/quality-data/agent.toml`). |

### Give access

| Command | What it does |
| ------- | ------------ |
| `qd admin-link EMAIL [--force]` | Prints, in this terminal only, a one-time link to choose a password: for the first administrator, or for an administrator locked out. `--force` issues a new link for an account that already exists. |

### Update

| Command | What it does |
| ------- | ------------ |
| `qd update [--wait]` | Asks for an update now, as **Update now** in the application does: the service starts it at its next round, whatever the mode and window set in **Settings**, **Updates**. `--wait` waits and says how it ended (exit status 1 if it did not update). |

### The organisation's configuration

| Command | What it does |
| ------- | ------------ |
| `qd config init OWNER/REPO [--replace]` | Names the repository whose configuration releases this installation takes. Another one only with `--replace`. |
| `qd config apply ARCHIVE --sums SHA256SUMS [--dry-run] [--yes]` | Applies a configuration release downloaded from that repository (`--sha256 HEX` in place of `--sums`): checks its checksum, its repository and its files, shows the changes and asks to confirm (`--yes` in scripts). The catalog gets it as a draft a steward approves (straight to main on an empty catalog), and its dashboards are imported once it is approved. `--dry-run` only checks and shows the changes. Refused while an update is in progress. |
| `qd config status` | The repository and the last configuration release applied, and where it is. |

### Modules

These are refused while the agent's service runs: stop it first
(`systemctl stop quality-data-agent`) and start it again after.

| Command | What it does |
| ------- | ------------ |
| `qd module add NAME` | Adds a module of the installed version, once what it requires is there: its route, its entry in the apps menu, its health checks. |
| `qd module remove NAME` | Removes a module, keeping its data. Refused while another module requires something only it provides. |
| `qd module rotate NAME` | New values for the secrets the agent issues for a module (its sign-in clients' and its database's); the previous sign-in secret is still accepted for at most an hour, and the module is recreated with them. A rotation cut halfway resumes. |
| `qd module purge NAME [--confirm NAME]` | Deletes a module **and its data**: removed first if installed, then backed up under `/var/lib/quality-data/backups/purge/` (kept until a person deletes it), then its clients, permissions, databases, volumes and folder. Asks for the module's name unless `--confirm` gives it. A purge cut halfway resumes. |

### Certificates

| Command | What it does |
| ------- | ------------ |
| `qd renew [--force]` | Renews the internal certificate when fewer than 30 days are left, or now with `--force`. Refused while the service runs. |
| `qd credentials sync` | Copies the server's machine certificate into each module again, and gives each module's secret files back to the user its containers run as. The service does it by itself after a renewal; it may run meanwhile. |

### What the installer and the service run

A person does not usually type these: the
[installer](../../install/) and the system service run them.

| Command | What it does |
| ------- | ------------ |
| `qd enrol --installation ID` | Makes the server's enrolment key, which never leaves it, and its certificate request, printed to be signed. Run again, it keeps the key. |
| `qd code show CODE` | Prints the fields of an installation code, one per line. Reads no file. |
| `qd install [--version VERSION]` | Lays out the first version of the platform and starts it; `--version` picks a version of the index. |
| `qd run [--every SECS] [--once]` | The agent as a service: rounds of the update engine until stopped (`--once`: one round). |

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

## How an update goes

1. The agent reads the **signed index** and checks its signature with the
   public key it carries. An index that fails the check is ignored.
2. It downloads each module's package and checks its fingerprint against
   the index, and pulls the images by their digest.
3. It asks the core how much work is running or due, and waits for it,
   within the limit set under **Settings**, **Updates**.
4. It **backs up** every critical piece of data, databases, volumes and
   keys, and **checks the backup**. If a critical piece cannot be backed
   up, there is no update.
5. It applies the new version **in steps**. Before each step it writes
   down where it is, so after a power cut it resumes, and every step can
   run twice.
6. It checks each module's health. If the new version does not come up, it
   **goes back** to the previous one by itself.
7. It writes a short **report**: versions, steps, durations and errors,
   never any data of the organisation.

When updates install, with approval, automatically within a window, or by
hand on the server, is chosen in the application, as described in [Mail,
sign-in and updates](../../administer-the-installation/#to-install-updates).

## How it talks to the rest

| With        | How                                                                                     |
| ----------- | --------------------------------------------------------------------------------------- |
| AWS         | Outbound HTTPS only, with short-lived credentials from its certificate; nothing comes in |
| The core    | Traefik's internal entry point, with mutual TLS                                         |
| The modules | Docker Compose, on the same server                                                      |

## `qsdk`, the publisher's tool

`qsdk` is a separate command line, for whoever publishes versions and
manages enrolments: it signs an installation's enrolment request, revokes
an installation, and publishes a module. It **never runs on an
installation's server**.

## Where its data lives

In its own directory on the server: the installation's key and
certificate, the state of the update in progress, the packages and the
backups taken before each update.
