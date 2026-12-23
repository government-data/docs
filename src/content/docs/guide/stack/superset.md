---
title: Apache Superset
description: The analytics application of the platform, which draws the quality indicators from the lake's gold tables through Trino, as the person who is looking.
sidebar:
  label: Apache Superset
---

**Module:** `bi-superset`. It needs the capability "SQL query", which
[Trino](../trino/) provides.

## What it does

Apache Superset is an open-source application for dashboards and data
exploration. In Government Data it draws the **quality indicators**: each
dataset's dashboard, its charts and their evolution from cut to cut.

![Analytics' home: the dashboards Calidad de los datos, Calidad por asesor, Ingresos de clientes and CIIU persona natural, and their charts](../../../../assets/guide/analytics/bi-home-en.webp)

The dashboards themselves, their names and charts, are in Spanish only;
Analytics' menus and pages follow your language.

- The dataset's dashboard appears **inside the application's own page**,
  embedded, so people do not leave Quality to read it.
- People with `bi-superset:Author` can also open Superset itself, from
  the apps menu as **Analytics**, to explore gold's tables read-only and
  build charts and dashboards of their own.
- Superset reaches Trino through one connection, **Quality results**,
  whose own catalog is `qd-lake`'s gold (`gold_qd_lake`); SQL Lab lists
  every layers bucket's gold catalog (`gold_<bucket>`), each read as the
  person. The module makes it at install and sets it again at every
  update from the endpoint the query module declares, so no address is
  typed by hand.
- The dashboards the platform ships are replaced at each update; a
  dashboard that someone builds is theirs and stays.

## Where the numbers come from

Superset **never reads the lake's files, its catalog or PostgreSQL**. It
reads gold's views through Trino, **as the person who is looking**: Trino
applies that person's row filters, so each one sees only the datasets and
groups their policy allows. In the embedded dashboard, the core issues a
short-lived guest token for that person and that dashboard.

Gold holds no record values, only counts, indicators and the values of the
grouping fields (see [Apache Iceberg](../iceberg/)).

## How it talks to the rest

| With                     | How                                                                      |
| ------------------------ | ------------------------------------------------------------------------ |
| People                   | Its screens through [Traefik](../traefik/); sign-in at the core over OpenID Connect |
| The application's pages  | Embedded, with a guest token the core issues                             |
| Trino                    | Trino's client protocol over HTTPS, on behalf of the person              |
| [Valkey](../valkey/)     | Its cache, on the module's own network                                   |

Superset's roles come from the person's permissions in the core, computed
at each sign-in, so a change of policy reaches Superset at the next one.

## Where its data lives

Superset keeps its own metadata in a database of its own in
[PostgreSQL](../postgresql/): its users, roles, charts, dashboards, saved
queries and its action log. **No indicator is stored there**: the numbers
stay in gold. Query results are cached in Valkey for a few minutes.
Removing the module keeps its database; only a purge deletes it, after a
backup.

## Install this module

A new installation has it already. To add it again:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add bi-superset
$ sudo systemctl start government-data-agent
```

- **Requires:** the core; `sql-query`, from `engine-trino` (Trino, and
  through it the lake and the orchestrator); and `quality-results`, from
  `quality`: its dashboards read the tables Quality writes, and who may
  open it is decided by Quality's actions besides its own. Without
  Quality it is refused (`not added: bi-superset requires quality-results
  1 (NoProvider)`). The organisation's dashboards come with its
  configuration release.
- **Runs on:** the master only (Superset and Valkey).
- **Required by:** no module.

Order, refusals and removal: [Modules](../../modules/).
