---
title: "Modules: install, remove and dependencies"
description: For whoever runs the installation's server, every module of the platform, what each one requires and which machines it runs on, the order to add them in, and the agent's commands to add, remove, rotate and purge one.
sidebar:
  label: Modules
---

**For** whoever runs the installation's server: you have a shell on the
core's server (the master) and `sudo`. **At the end** you know which
module is behind each application, what it needs to work, which machines
to join for it, and the commands to add or take it out.

## On a new installation

The [installer](../install/) installs **every module of the version** it
installs: today's versions carry the nine in the table below, so a new
installation has them all. The agent starts them in an order where each
module comes after those whose capabilities it requires. Two of them,
`engine-trino` and `observability`, need an approved lake machine: the
install waits for one (see [The lake machine comes
first](#the-lake-machine-comes-first)).

`qd module add` is for an installation that lacks a module: one removed
or purged earlier, or one you are putting together from the core alone.
`sudo qd status` lists the modules installed and their versions:

```console
$ sudo qd status
version:  1.4.18
…
modules:
  core 1.4.5
  docs 0.8.4
  lake-rustfs 0.8.1
  observability 0.1.2
  orchestrator 0.2.0
  engine-trino 0.1.4
  bi-superset 0.2.0
  quality 1.4.0
  query-trino 0.2.2
```

## Every module

Each module declares in its manifest (`module.yaml`) what it requires: a
version of the core (every module asks for 1.4.0 or later) and the
**capabilities** other modules provide. The agent checks them when a
module is added or removed.

| Application | Module | Requires | Required by | Runs on |
| ----------- | ------ | -------- | ----------- | ------- |
| Platform (**Settings**) | `core` | — | every module | The master. Put there by the installer, never added nor removed. |
| User guide | `docs` | core | — | The master |
| Lake (**Lake console**) | `lake-rustfs` | core | `engine-trino`, `observability` (capability `lake`) | Nothing on the master: a machine joined with the role `lake` (one data disk); optionally a second one with the role `lake-replica` |
| Monitoring | `observability` | core, `lake` (two stores of its own: logs and metrics) | — | The master (Grafana, Loki, Mimir, their gate), plus Alloy and its gate on **every** machine of the installation |
| Orchestrator | `orchestrator` | core | `engine-trino`, `quality` (capability `orchestration`) | The master |
| Orchestrator, Trino | `engine-trino` | core, `lake`, `orchestration` | `quality`, `bi-superset` (capability `sql-query`); `query-trino` (capability `trino-cluster`) | The master: Trino's coordinator, its lake proxy, the rules service and the job runner |
| Orchestrator, Trino | `query-trino` | core, `trino-cluster` at Trino 484 exactly | — | Nothing on the master: each machine joined with the role `trino-worker` (Trino worker and its lake proxy) |
| Quality | `quality` | core, `sql-query`, `orchestration` | `bi-superset` (capability `quality-results`) | The master |
| Analytics | `bi-superset` | core, `sql-query`, `quality-results` | — | The master |

The same as a graph, by capability (provider, then who requires it):

- **core** (`core`) → every other module.
- **`lake`** (`lake-rustfs`) → `engine-trino`, `observability`.
- **`orchestration`** (`orchestrator`) → `engine-trino`, `quality`.
- **`sql-query`** (`engine-trino`) → `quality`, `bi-superset`.
- **`quality-results`** (`quality`) → `bi-superset`: the tables Quality
  writes to the lake, which the dashboards read, and the Quality actions
  (`quality:ViewResults` and the owners' ones) that decide who may open
  Analytics. Analytics' manifest also names, in `menu.landing`, the page
  a person lands on after signing in when every action they hold is one
  of the owners' (their dashboard, not the platform's home).
- **`trino-cluster`** at 484 (`engine-trino`) → `query-trino`: the
  workers run the same Trino release as the coordinator. A release where
  the two differ is refused when it is published and before the agent
  applies it.
- **`metrics`** (`observability`) → no module requires it.

So Quality needs, besides the core, `orchestrator` and `engine-trino`, and
through `engine-trino` the lake. Analytics needs `quality` and
`engine-trino` (and so the lake and the orchestrator).

### What no manifest says

- **A capability is not a machine.** `lake-rustfs` installed meets the
  requirement `lake`, but its services run only on a lake machine: until
  one is joined and approved, adding `engine-trino` or `observability`
  waits for it (next section).
- **Trino's workers are optional.** With no approved `trino-worker`
  machine the coordinator runs the queries itself; once one is approved
  it only plans and the workers run them. See [Trino](../stack/trino/#sizing).
- **Quality's campaigns need mail.** Approving a campaign is refused until
  mail is set in **Settings**, **Mail**. Quality sends through the core,
  so its manifest asks for no mail setting: the agent hands it no SMTP
  server nor password.

## The lake machine comes first

`engine-trino` and `observability` get the lake's address and their own
buckets from the core once a lake machine is approved. Without one, their
`add` (or the installer) waits, asking every 20 seconds for up to 10
minutes, and logs:

```text
waiting for a lake machine to be approved (up to 10 minutes): join a lake machine in Settings → Machines and approve it; this goes on by itself
```

In **Settings**, **Machines**, join the machine with the role `lake` and
approve it ([Joining a machine](../install/#joining-a-machine), [To add a
machine](../administer-the-installation/#to-add-a-machine)); the `add`
goes on by itself. If the 10 minutes pass first, it stops:

```text
error: engine-trino requires the lake, and no lake machine is approved yet: join a lake machine in Settings → Machines, approve it, then run the command again (engine-trino stopped at lake: qd module add engine-trino resumes it)
```

Run the same command again once the machine is approved; it resumes where
it stopped. On a new installation, running the installer again does the
same.

## Add a module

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

- **Stop the agent's service first** and start it after: the command
  needs the agent's lock. With the service running it changes nothing and
  says `error: another agent runs on this installation
  (/var/lib/government-data/updater/agent.lock is locked): stop the service
  first (systemctl stop government-data-agent)`. It is also refused while an
  update is under way.
- **There is no version option.** A module is added at the version the
  installed platform version carries, downloaded from the release origin
  in use; a module that version does not carry is refused (`the platform
  version 1.4.18 has no module NAME`). To change versions, update the
  platform.
- **Its requirements first.** When an installed module does not provide
  what it requires, nothing is added:

  ```text
  error: not added: bi-superset requires quality-results 1 (NoProvider)
  ```

  `NoProvider`: no installed module provides it; `OtherVersions([…])`:
  only at other versions; `MissingProtocols([…])`: at that version,
  without those protocols. A core older than the module asks for gives
  `bi-superset requires the core >=1.4.0: 1.3.0 is installed`.
- It prints what the module gets (names only, never a value) and then
  its route, its entry in the apps menu and its health checks are in
  place. An `add` cut halfway resumes when run again.

### From the core alone

Add them in this order, each after what it requires, with the service
stopped for each `add`:

1. `docs`
2. `lake-rustfs`; then start the service, join a lake machine (role
   `lake`) and approve it, and stop the service again.
3. `observability`
4. `orchestrator`
5. `engine-trino`
6. `quality`
7. `bi-superset`
8. `query-trino`; then start the service and join the Trino workers
   (role `trino-worker`) you want, and approve them.

The roles a machine can join with are those the installed modules
declare: without `lake-rustfs` the role `lake` is not offered, without
`query-trino` the role `trino-worker` is not.

## Remove a module

```console
$ sudo qd module remove bi-superset
remove bi-superset: done
```

It keeps the module's data, secrets, databases and role (the role cannot
sign in until the module is added again). With the service stopped, as
`add`. It is refused:

- for the core: `core is the core: it cannot be removed`;
- while another module requires a capability only this one provides,
  naming each one:

  ```text
  error: not removed: engine-trino requires lake 1 from lake-rustfs; observability requires lake 1 from lake-rustfs
  ```

  or, for Quality while Analytics is installed, `not removed:
  bi-superset requires quality-results 1 from quality`;

- while an approved machine holds one of its roles (`lake-rustfs`,
  `query-trino`): `not removed: query-trino runs on the approved machines
  trino-worker-1 (trino-worker): retire them first`. Retire the machine
  in **Settings**, **Machines**, then remove the module;
- when a module that checks removals refuses: the orchestrator refuses
  removing an engine module while a flow is pinned to it or one of its runs
  is queued or running, and its own removal while an engine module is
  registered with it, with counts (`not removed: engine-trino:
  orchestrator refuses: …`).

To take out a module others require, remove those first: for Quality,
`bi-superset`; for the lake, `bi-superset` and `quality` (they require
`sql-query`), `query-trino`,
`engine-trino` and `observability`, then `lake-rustfs`.

## Rotate a module's secrets

```console
$ sudo qd module rotate bi-superset
rotate bi-superset: done
```

New values for the secrets the agent issues for the module (its sign-in
clients' and its database role's); the previous sign-in secret is still
accepted for at most an hour, and the module is recreated with them. The
files the module generates itself are not rotated. With the service
stopped; a rotation cut halfway resumes.

## Purge a module

```console
$ sudo qd module purge bi-superset
purge deletes bi-superset and its data after a backup; type bi-superset to go on: bi-superset
purge bi-superset: done
```

Deletes the module **and its data**: it is removed first if installed
(refused as `remove` is), backed up under
`/var/lib/government-data/backups/purge/` (kept until a person deletes it),
then its clients, permissions, databases, role, volumes and folder go. It
asks for the module's name; `--confirm NAME` gives it in a script
(`sudo qd module purge bi-superset --confirm bi-superset`), and another
name refuses it (`not purged: confirm with the module's name
(bi-superset), which deletes its data`). The core cannot be purged. A
purge cut halfway resumes.

A module added again after a purge starts empty; Superset's dashboards of
the organisation's configuration release are imported again by `add` from
the release kept on the master. Every command, with more examples:
[The agent (qd)](../stack/agent/#modules).
