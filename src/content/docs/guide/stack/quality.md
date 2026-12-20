---
title: Quality
description: The data quality module, written in Rust with a SolidJS web app, that owns the quality objects, compiles every quality job and keeps the rules catalog.
sidebar:
  label: Quality
---

**Module:** `quality`. It requires the [core](../core/), a SQL query
engine ([Trino](../trino/)) and the [orchestrator](../orchestrator/).

## What it does

Quality owns the business objects of data quality: sources, datasets
and their mappings, the rules and their history, schedules, cuts, the
remediation queues, the owners of records and their campaigns. It shows in the apps menu
to whoever may view its rules, at `/quality/`.

![The Campaigns dialog: the campaign «Campaña inicial» as a draft, its dates and its goal](../../../../assets/guide/quality/q-campaigns-en.webp)

![The Campaigns dialog, Advisors tab: people and their advisor code, with Link, and the delegations form (code, delegate, until, reason)](../../../../assets/guide/quality/q-advisors-en.webp)

## Owners of records

An **owner** is whoever answers for a record's data: an advisor for their
clients, a loan officer for their loans. Owners are read from one dataset
per installation, the **owners' directory**, whose mapping gives the roles
`owner_email` (the owner's e-mail, which links a person to their code),
`owner_group` (their group: an office, a branch) and `display_name`.
A person is linked by their e-mail as soon as their account is created
(or its e-mail changes), without waiting for the directory's next cut,
and again after each cut.
A dataset whose records have owners is linked to the owners' dashboard
in its global rules (`reglas_globales.yaml`): `owners_dashboard` names one
of its `references`, the directory read whole by its key, and the field of
the table holding the owner's code (text; it is grouped as a dimension):

```yaml
references:
  asesores: { dataset: asesores, key: CodigoEscalaAsesor }
owners_dashboard:
  reference: asesores
  field: CodAsesor
```

Each owner then sees their records with errors, gets the campaigns and is
in the owners' dashboard. The table's properties in the **Explorer** show
the link under **Owners dashboard** (the entity's word for owners): linked
or not, the field and the directory's key, and the share of the newest
cut's records whose owner the directory knows. Whoever may edit the
table's rules changes it there (**Save**, **Unlink**): the change is a
draft of the global rules, approved at once when that person may approve
rules; **Open dashboard** opens the owners' dashboard. With no directory
declared, the section says so and cannot be changed. Mappings that still
mark the code with the old role `owner` are read as the same link for one
version (a warning); the role and `owners_dashboard` together are refused.
One level of supervision: an owner, the supervisor of a group, a supervisor
of everyone.

The directory's mapping may name the entity's words for owners, groups
and records in each language, which replace the defaults (responsable /
grupo / registro, owner / group / record) in Quality's web, the
campaign e-mails, the owners' dashboard and the permissions' texts in
**Settings**:

```yaml
owners:
  labels:
    es: { owner: asesor, owners: asesores, group: oficina, groups: oficinas, record: cliente, records: clientes }
    en: { owner: advisor, owners: advisors, group: office, groups: offices, record: client, records: clients }
```

A campaign names its owners as `owners: { kind: all }`, `{ kind: group,
group: … }` or `{ kind: list, codes: [...] }`. The roles `advisor`,
`advisor_office`, `advisor_email` and a campaign's `advisors:` are still
read in this version, with a warning; the next one refuses them.

It **writes every SQL statement** a quality job runs. When a cut is due,
it compiles the rules on the catalog's main line into statements for
Trino, signs the bundle with a key of its own and records it. It never runs
a job itself: the orchestrator schedules jobs, and its job runners check
the signature and send the statements to Trino.

## How it is built

- The **server** is written in Rust, with the module's web, a SolidJS
  single-page application, in the same image.
- People reach it through the core's sign-in: Traefik asks the core whether
  the session is valid and passes who it is; the module asks the core what
  that person holds, and records what they do in the core's audit trail.
- Its own permissions and ready-made policies (`quality:Steward`,
  `quality:Analyst`, …) are in its manifest; see
  [Permissions](../../permissions/).

## How it talks to the rest

| With                    | How                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------- |
| People                  | HTTPS through [Traefik](../traefik/), after the core's sign-in                          |
| The core                | Its internal API, with the module's machine client and the machine's certificate        |
| The orchestrator        | Its internal API: the module's flow, and each job's chain of steps                     |
| [PostgreSQL](../postgresql/) | SQL over TLS, in a database of its own                                             |
| [Dolt](../dolt/)        | Dolt's MySQL-compatible protocol over TLS, with a client certificate                    |

## Where its data lives

- **PostgreSQL**: every business object but the rules, and the job index.
- **Dolt**: the rules and the mappings, with their history.
- **Its secrets**: the key that seals the sources' credentials, the key
  that signs the bundles, and Dolt's passwords, as files beside the module.

All three are backed up, and the backup checked, before every update.

## Install this module

A new installation has it already. To add it again:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add quality
$ sudo systemctl start government-data-agent
```

- **Requires:** the core, `sql-query` (from `engine-trino`, Trino) and
  `orchestration` (from `orchestrator`); through `engine-trino`, the lake
  and an approved lake machine. Campaigns also need mail set in
  **Settings**, **Mail** (Quality sends through the core: no manifest
  setting, no SMTP secret of its own).
- **Runs on:** the master only (its server and Dolt).
- **Provides:** `quality-results`: the tables it writes to the lake and
  its actions (`quality:ViewResults` and the owners' ones).
- **Required by:** Analytics (`bi-superset`), through `quality-results`:
  it is installed after Quality, `qd module add bi-superset` is refused
  without it, and Quality cannot be removed while Analytics is installed.

Order, refusals and removal: [Modules](../../modules/).
