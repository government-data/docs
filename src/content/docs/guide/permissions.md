---
title: Permissions
description: "Reference for every permission a policy can allow: what it lets someone do, what it can be narrowed to, and which ready-made policy holds it."
sidebar:
  order: 7.5
---

A policy is a set of allowed actions, called permissions here; the policy
editor lists them by name under **Data quality** and **Administration**. An
account with the role **Administrator** can do everything without any
policy. How policies are given, and which to give for each job, is in
[Manage users and access](../manage-access/).

The ready-made policies, marked **built-in** in the product. The core's:
**administrator** `administrator` (everything) and **auditor** `auditor`
(the audit log). Quality's, from its module: **data steward**
`quality:Steward`, **analyst** `quality:Analyst`, **viewer**
`quality:Viewer`, **auditor** `quality:Auditor` (give it with the core's
`auditor` for internal control) and **admin** `quality:Admin` (every
Quality permission), and for the owners of records (an advisor, a loan
officer: whoever answers for a record's data)
`quality:Owner`, `quality:GroupSupervisor` and `quality:Supervisor`.
Their texts name owners, groups and records in the entity's own words
(Confiar: advisor, office, client) when its owners' directory gives them;
otherwise owner, group and record.

## Data quality

A permission marked with a resource can be narrowed, in a policy of your
own, to one source or one dataset: `source/` followed by the source's name,
or `catalog/`, `dataset/` or `pipeline/` followed by the dataset's name,
such as `pipeline/customers`.

| Permission                     | What it lets someone do                                                                                                               | Resource   | Steward | Analyst | Viewer | Auditor | Admin |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ---------- | :-----: | :-----: | :----: | :-----: | :---: |
| **View sources**               | See the sources and their tables, and a table's **Records** (values masked without **View personal data**)                            | `source`   |    ✓    |    ✓    |        |    ✓    |   ✓   |
| **Manage sources**             | Add, change and remove sources, and list the lake's tables again                                                                      | `source`   |    ✓    |         |        |         |   ✓   |
| **View ETL**                   | Nothing in the product uses it yet                                                                                                    | `etl`      |    ✓    |    ✓    |        |    ✓    |   ✓   |
| **Edit ETL**                   | Nothing in the product uses it yet                                                                                                    | `etl`      |    ✓    |         |        |         |   ✓   |
| **View datasets**              | Nothing in the product uses it yet                                                                                                    | `dataset`  |    ✓    |    ✓    |        |    ✓    |   ✓   |
| **Manage datasets**            | Map a table, change a mapping's fields, discard a draft and remove a dataset; with **Approve rules and mappings**, deploy and approve | `dataset`  |    ✓    |         |        |         |   ✓   |
| **View rules**                 | Open, read and test a dataset's rules, their drafts and their history                                                                 | `catalog`  |    ✓    |    ✓    |   ✓    |    ✓    |   ✓   |
| **Edit rules**                 | Save a change to rules as a draft                                                                                                     | `catalog`  |    ✓    |         |        |         |   ✓   |
| **Approve rules and mappings** | With **Manage datasets**: deploy, approve a draft, delete a rule, restore, undo and import rules                                      | `catalog`  |    ✓    |         |        |         |   ✓   |
| **View pipelines**             | See the datasets and their cuts in the Explorer, and the schedules                                                                    | `pipeline` |    ✓    |    ✓    |   ✓    |    ✓    |   ✓   |
| **Edit pipelines**             | Set a dataset's remediation SLAs                                                                                                      | `pipeline` |    ✓    |         |        |         |   ✓   |
| **Run pipelines**              | Run a cut now                                                                                                                         | `pipeline` |    ✓    |    ✓    |        |         |   ✓   |
| **Schedule pipelines**         | Create, change and remove schedules                                                                                                   | `pipeline` |    ✓    |         |        |         |   ✓   |
| **View results**               | Open a dataset's dashboard and its remediation queues                                                                                 | `pipeline` |    ✓    |    ✓    |   ✓    |    ✓    |   ✓   |
| **Export results**             | Nothing in the product uses it yet                                                                                                    | `pipeline` |    ✓    |    ✓    |        |         |   ✓   |
| **View personal data**         | See values from sources whole, in **Test**, **Records** and the console ([Personal data](../personal-data-and-audit/))                | `pipeline` |         |    ✓    |        |         |   ✓   |
| **Query the lake with SQL**    | Open the **Lake SQL console**                                                                                                         |            |    ✓    |         |        |         |   ✓   |
| **Manage notifications**       | Nothing in the product uses it yet                                                                                                    | `pipeline` |    ✓    |         |        |         |   ✓   |

## Administration

These act on the whole installation, so they take no resource, except
**Manage secrets**, which can be narrowed to one secret with `secret/`
followed by its name. Among the ready-made policies only `administrator`
holds them, and `auditor` holds **View audit log**.

| Permission                        | What it lets someone do                                                                                                                                        | Auditor | Admin |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :---: |
| **Configure (mail, LDAP, OAuth)** | Set up outgoing mail, sign-in with the company directory and with an external provider ([directory](../sign-in-with-ldap/), [external provider](../sign-in-with-oidc/)) |         |   ✓   |
| **Manage users**                  | Register, edit and delete accounts, and resend activation links                                                                                                |         |   ✓   |
| **Manage groups and policies**    | Create groups and policies, and attach policies to people and groups                                                                                           |         |   ✓   |
| **Manage secrets**                | Register the connections and keys kept encrypted under **Settings**, **Secrets**                                                                               |         |   ✓   |
| **View audit log**                | Read the audit trail ([Personal data and the audit trail](../personal-data-and-audit/#to-see-who-viewed-what))                                              |    ✓    |   ✓   |
| **Manage updates**                | Install updates and choose when they install                                                                                                                   |         |   ✓   |
| **Manage machines**               | Approve, drain and retire the machines that do the heavy work, under **Settings**, **Machines**                                                                |         |   ✓   |

Some things need no permission: anyone signed in can change their own
profile and linked accounts, and create service accounts for their own
integrations, which can do at most what their owner can.

## The applications and the apps menu

Each application brings permissions of its own, named after its module,
such as `quality:ViewRules` or `orchestrator:ViewFlows`, and given in policies
like any other. An application shows in the apps menu, under
**Applications**, only to whoever holds the permission that opens it; what
they may do inside is what their other permissions allow. Every
application signs people in through the core.

| Menu entry              | Opens                                         | Shown to whoever holds   |
| ----------------------- | --------------------------------------------- | ------------------------ |
| **Quality**             | Quality's web, at `/quality/`            | `quality:ViewRules`      |
| **Orchestrator**        | The orchestrator's web, at `/orchestrator/`   | `orchestrator:ViewFlows` |
| **Analytics**           | Apache Superset, at `/bi/`                    | Any of `quality:ViewResults`, `quality:ViewOwnRecords`, `quality:ViewGroupOwners`, `quality:ViewAllOwners`, `bi-superset:Author`, `bi-superset:Administer` |
| **Lake**                | The lake's console (RustFS), at `/rustfs/console/` | `lake-rustfs:UseConsole` |
| **Monitoring**          | Grafana, at `/grafana/`: the logs and metrics of every machine, and the alerts | `observability:View` |
| **User guide**          | This guide, at `/docs/`                       | Anyone signed in         |

| Permission                     | What it lets someone do                                                              | Ready-made policy                                       |
| ------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| `orchestrator:ViewFlows`       | See flows, folders, runs and their logs                                              |                                                         |
| `orchestrator:RunWorkflow`     | Run a flow now and cancel a run                                                      |                                                         |
| `orchestrator:ManageFlows`     | Edit, pause and resume flows and engines                                             |                                                         |
| `orchestrator:ManageSchedules` | Create, enable, disable and delete a flow's schedules                                |                                                         |
| `orchestrator:ImportFlows`     | Import the flows already on a cluster                                                |                                                         |
| `bi-superset:Author`           | Open Superset and create charts and dashboards                                       | `bi-superset:Authors`, `bi-superset:Administrators`     |
| `bi-superset:Administer`       | Administer Superset                                                                  | `bi-superset:Administrators`                            |
| `lake-rustfs:UseConsole`       | Sign in to the lake's console and see its buckets, not their data (RustFS's `readonly`) | `lake-rustfs:ConsoleUsers`, `lake-rustfs:Administrators` |
| `lake-rustfs:Administer`       | Administer the lake's storage in its console (RustFS's `consoleAdmin` policy)        | `lake-rustfs:Administrators`                            |
| `observability:View`           | Open Monitoring and see its dashboards, alert rules and where alerts are sent        | `observability:Viewers`, `observability:Editors`, `observability:Administrators` |
| `observability:Edit`           | Also search logs and metrics in Explore, and silence alerts                          | `observability:Editors`, `observability:Administrators` |
| `observability:Administer`     | Administer Grafana                                                                   | `observability:Administrators`                          |

In Superset, **View results** makes a person a reader of the dashboards;
`quality:ViewOwnRecords`, `quality:ViewGroupOwners` and
`quality:ViewAllOwners`, a reader of the owners' dashboard alone; a person
who holds only those lands on that dashboard after signing in.
What Grafana shows is in [Grafana](../stack/grafana/) and
[Logs and alerts](../logs-and-alerts/); its logs may quote a value of the
data, so give Monitoring to people who may see the data.

## Two to remember

- **Deploying needs two permissions.** **Approve rules and mappings** and
  **Manage datasets** together; a policy with **Edit rules** alone saves
  drafts that someone else approves ([Take a change to
  main](../rules-to-main/#who-may-do-which)).
- **Values need their own permission.** No ready-made policy but
  `quality:Analyst` and `quality:Admin` shows values from sources; give
  `quality:Steward` and `quality:Analyst` together to a steward who must
  see them.
