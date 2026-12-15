---
title: Vulnerabilities and security updates
description: For whoever supports an installation or publishes its versions, how the platform keeps its images patched, the vulnerability scan every version passes before it is published, why the servers' operating system updates belong to IT, what qd doctor reports to IT, and what to watch when IT updates Docker or reboots a server.
sidebar:
  label: Security updates
---

**For** whoever supports an installation (a shell on its servers) and
whoever publishes its versions. **At the end** you know what is checked
before a version reaches an installation, what the platform reports about
its servers, and what is left to the company's IT.

## Two layers

- **The images** each module runs (its own, and the third-party ones it
  ships, such as PostgreSQL, Traefik, Trino or Grafana) are checked for
  known vulnerabilities before a version is published, and again in each
  module's CI.
- **The servers' operating system** (its packages, its kernel, Docker
  itself) is patched by the company's IT, with its own process: the
  platform does not install, configure or apply operating system updates.
  It reports what it sees so IT can act.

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

## Servers: the operating system is IT's

The installer (`install.sh`, on the main server) and the join command (on
every joined machine) do not touch the operating system's updates: no
`unattended-upgrades`, no apt or `needrestart` settings, no package held.
The only thing they install from apt is Docker, and only when asked
(`--install-docker`, on a server without it), at the versions they pin.

Security updates, other updates, reboots and Docker's own upgrades follow
the company's process (its patching tool, its maintenance windows). Older
commands that still carry `--security-updates on|off` (installer) or
`QD_JOIN_SECURITY_UPDATES` (join command) keep working: the option is
ignored, with a one-line notice.

## What qd doctor reports to IT

`sudo qd doctor` on the main server adds three lines for IT. They are
information: they say `WARN` at most, never `FAIL`, and the platform
applies nothing.

- **docker**: WARN when the Docker Engine or its Compose plugin is older
  than the supported one (Engine 29.4.1, Compose 5.1.3) or of another
  major version than the one the platform is verified with (Engine 29.x,
  Compose 5.x), or when Docker does not answer. An operating system
  upgrade that moves Docker out of that range shows here.
- **reboot**: WARN when an update asked for a restart
  (`/var/run/reboot-required`), naming the packages that asked, for IT to
  schedule.
- **security updates**: WARN when security updates are waiting (counted
  from what apt would install now, with the package lists the server has),
  for IT to apply.

On a server without apt, `security updates` says it was not checked.
Joined machines are not reported by `qd doctor` yet: check them with the
same commands on each machine (`docker version`, `ls
/var/run/reboot-required`, `apt list --upgradable`).

## When IT updates Docker or reboots a server

- **Reboot**: the agent (`government-data-agent.service`, main server) and the
  node agent (`qd-node.service`, joined machines) are systemd services
  enabled at boot, started after Docker. The platform's containers have
  `restart: unless-stopped`, so Docker starts them again when it comes
  back. Reboot in a maintenance window, outside the cuts' schedules: while
  the main server is down the web, the APIs and the schedules stop, and
  work under way is interrupted. Reboot joined machines one at a time;
  while the lake's machine is down nothing reads or writes the lake.
- **Docker upgrade**: restarting Docker stops every container of that
  server until it is back (`systemctl restart docker` or a package
  upgrade's restart). Keep Docker's enabled at boot (`systemctl is-enabled
  docker`), stay on the supported major version, and run `sudo qd doctor`
  afterwards: `docker` and `modules` should say `PASS`.
- A container stopped by hand (`docker stop`) stays stopped after a
  restart of Docker: `restart: unless-stopped` honours it.

## Where next

- [Install](../install/): the installer's options.
- [The agent (qd)](../stack/agent/#its-commands): every command.
- [Logs and alerts](../logs-and-alerts/): following what happens once the
  platform runs.
