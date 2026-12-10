---
title: Vulnerabilities and security updates
description: For whoever supports an installation or publishes its versions, how the platform keeps its images and its servers patched, the vulnerability scan every version passes before it is published, the servers' automatic security updates, and what qd doctor says when a reboot or an update is pending.
sidebar:
  label: Security updates
---

**For** whoever supports an installation (a shell on its servers) and
whoever publishes its versions. **At the end** you know what is checked
before a version reaches an installation, what the servers patch by
themselves, and what is left for you to do.

## Two layers

- **The images** each module runs (its own, and the third-party ones it
  ships, such as PostgreSQL, Traefik, Trino or Grafana) are checked for
  known vulnerabilities before a version is published, and again in each
  module's CI.
- **The servers' operating system** applies its own security updates every
  day, by itself, without restarting.

## Images: scanned before a version is published

`qsdk publish` reads every image the version names with
[Trivy](https://trivy.dev), pinned by version and digest, before it uploads
or signs anything:

- A vulnerability of severity **CRITICAL** (the threshold;
  `--scan-threshold HIGH` refuses HIGH ones too) refuses the version, naming each image, package, vulnerability and the version
  that fixes it.
- An image that cannot be scanned refuses it too: a version is never
  published unread.
- The result, counts by severity for each image, what blocked and what an
  exception let through, is written into the release beside its packages,
  `reports/<version>/image-scan.json` (and, with `--scan-report FILE`, on
  the publisher's computer, even when refused).
- `qsdk scan IMAGE…` runs the same check on images before a release is
  made.

### Exceptions

A vulnerability that does not reach the platform (the vulnerable function
is never called, the package is not used at run time) or that has no fix
yet can be let through, for a while, by the allowlist: by default
`scan-allowlist.yaml` beside the version's file, or `--scan-allowlist
FILE`. It is Trivy's own format, so each module's CI reads the same file
(`.trivyignore.yaml` in its repository):

```yaml
vulnerabilities:
  - id: CVE-2026-0001
    statement: the web image serves static files; the vulnerable module is not loaded. Fixed by nginx 1.30.7.
    expired_at: 2027-01-31
```

Every entry needs a **statement** (why, and what will fix it) and an
**expiry** (`expired_at`, a date written without quotes). Once the expiry
has passed the entry refuses the version, whether its vulnerability is
still there or not: an exception is looked at again, never forgotten.

### In each module's CI

Each repository that builds an image scans it in CI with the same pinned
Trivy and the same rule (CRITICAL fails, exceptions in `.trivyignore.yaml`
with a statement and an unexpired expiry), every week too: a vulnerability
can be disclosed against an image nobody changed. The job's summary shows
the counts by severity. The dependencies are audited the same way (Rust
with `cargo deny`, npm with `pnpm audit`, Python with `pip-audit`), and
Renovate proposes the updates, grouped once a week, and a security fix at
once; none is merged by itself.

## Servers: automatic security updates

The installer (`install.sh`, on the main server) and the join command (on
every joined machine) set up the operating system's own security updates
on Ubuntu and Debian:

- **Security updates only**, from the distribution's security origin, once
  a day (`unattended-upgrades`). Other updates are yours, in a maintenance
  window.
- **No automatic reboot.** An update that needs one (a new kernel or C
  library) waits for you; `qd doctor` says so.
- **Docker never moves by itself.** Docker's packages (the engine, its
  command line, containerd and the Compose plugin, also the distribution's
  `docker.io`, `containerd` and `runc`) are left out of the automatic
  updates; those the installer installed are held at the versions it pins.
  A restart of Docker would stop every service of the platform.
- The settings are in `/etc/apt/apt.conf.d/52quality-data-security-updates`.

A server patched by the company's own tools keeps them: run the installer
with `--security-updates off`, or the join command with
`QD_JOIN_SECURITY_UPDATES=off` set. On another distribution the
installer says the updates are yours and changes nothing.

## What qd doctor says

`sudo qd doctor` on the main server adds two lines:

- **reboot**: WARN when an update asked for a restart
  (`/var/run/reboot-required`), naming the packages that asked. Restart
  the server in a maintenance window: the platform's services start again
  by themselves.
- **security updates**: WARN when security updates are waiting (counted
  from what apt would install now), or when they are not automatic on this
  server. They apply within a day; to apply them at once:
  `sudo apt-get update && sudo apt-get upgrade`.

A WARN does not make `qd doctor` fail; only a FAIL does.

## Where next

- [Install](../install/): the installer's options.
- [The agent (qd)](../stack/agent/#its-commands): every command.
- [Logs and alerts](../logs-and-alerts/): following what happens once the
  platform runs.
