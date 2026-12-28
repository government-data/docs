---
title: Logs and alerts
description: For whoever runs the installation, where every service's logs are and how to search them in Grafana, recipes to follow a failed cut, a run or a request across services, the "Logs por ejecución" dashboard, and the alerts, what each one means and what to do first.
sidebar:
  label: Logs and alerts
---

**For** whoever runs the installation day to day: you have an account on
the platform and Grafana (**Monitoring** in the apps menu), not a shell on
the servers. **At the end** you can find why a cut failed, follow one run
or one request across every service, and know what each alert asks of you.

**Who can do this:** `observability:View` (policy **Monitoring viewers**)
opens dashboards and alerts; **Explore**, where you type your own searches,
needs `observability:Edit` (**Monitoring editors**); silences need it too.
See [Permissions](../permissions/).

## Where the logs are

Every service of every machine writes its logs to one place, Loki, which
Grafana reads. You never need to open a server to read a log.

- **Containers.** Every service of every module runs in a container, and
  its output is collected on its own machine and sent to Loki on the main
  server. A new module's logs come with it, and go when it is removed.
- **Host services.** The agent that installs and updates the platform
  (`government-data-agent`) and the service that keeps each joined machine
  enrolled (`qd-node`) are not containers; their logs are read from the
  machine's system journal and land in Loki as well.
- **How long.** Loki keeps 90 days: that is the logs' history. What a
  machine keeps on its own disk is only a buffer until Loki has the lines:
  Docker's `local` driver at most 2 files of 10 MB per container (about
  20 MB), and the system journal at most 200 MB. Logs never fill a disk;
  look for older lines in Loki, not on the machine.

Every line carries these **labels**, which is how you pick lines in Loki:

| Label             | What it holds                                                                          | Examples                                       |
| ----------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `vm`              | The machine                                                                            | `qd-master`, `lake-1`, `trino-worker`          |
| `compose_project` | The module; `host` for the host services                                               | `core`, `quality`, `orchestrator`, `engine-trino`, `host` |
| `container`       | The container, or the host service's name                                              | `quality-server-1`, `core-api-1`, `qd-node`    |
| `service`         | The service inside its module                                                          | `server`, `api`, `runner`                      |
| `level`           | `trace`, `debug`, `info`, `warn`, `error` or `fatal`                                   | `error`                                        |

What each level means here: **info** is what happened (a cut done, a
setting changed, an e-mail batch sent); **warn** is a failure that will be
retried, or a request refused; **error** is a failure given up. A request
that went well leaves no line at **info**: how many there were and how fast
they were is in the metrics, and who did what is in the audit log.

## The fields of a line

Most services write each line as JSON, with `time`, `level` and `msg` (or
`message`). A line about a piece of work names it with these fields, when
it has them:

| Field        | What it names                                                                                       |
| ------------ | --------------------------------------------------------------------------------------------------- |
| `run`        | One run of a job on an engine (an extract, an evaluation…), the id the orchestrator gives it         |
| `job`        | The quality job a run belongs to                                                                    |
| `chain`      | The chain of jobs of one cut (extract, derive, evaluate…)                                           |
| `kind`       | The kind of job: `extract`, `evaluate`, `derive`, `fingerprint`, `campaign_progress`…               |
| `dataset`    | The dataset, as `asesores`                                                                          |
| `cut`        | The cut's date, as `2026-12-08`                                                                     |
| `campaign`   | A campaign's id                                                                                     |
| `request_id` | The request the line was written for (see [A request by its id](#a-request-by-its-id))              |

A failed piece of work also says what failed and why: `error` (a short
class, such as `statement_failed`), `statement` (the step) and `cause` (the
message of the engine, Trino, on one line). The engine's runner also names
each query it sent to Trino: `trino_query_id`.

Logs carry no passwords or tokens. The engine's message (`cause`) may quote
a value of the data, as when a value cannot be converted: who may read
Grafana's logs should be someone who may see the data.

## Search in Explore

1. In the apps menu, open **Monitoring**.
2. In Grafana's menu, open **Explore**. The data source is **Loki**.
3. Switch the query editor to **Code**, paste a recipe from below, and
   choose a time range at the top (the last 24 hours, for instance).
4. Run it with the blue refresh button at the top (**Run query**), or
   Shift+Enter. The newest lines come first; open one to see its fields.

Grafana shows every time in the platform's time zone, the one set in
**Settings**, **Platform**.

![Explore with Loki: every line with a cause from the engine, of the dataset asesores](../../../assets/guide/logs/explore-en.webp)

A line that carries a `request_id` or a `run` shows a link beside the
field: **Every line of this request** searches that id everywhere;
**Logs por ejecución** opens the run's dashboard (below).

## Recipes

Copy them as they are and change what is in angle brackets. `{vm=~".+"}`
reads every machine and every module.

### The errors of a service

```text
{container="quality-server-1", level=~"error|fatal"}
```

A whole module: `{compose_project="quality", level=~"error|fatal"}`.
Failures that will be retried are `warn`: `level=~"warn|error|fatal"`.

### A failed cut and its cause

Every failure that carries the engine's message, of any service:

```text
{vm=~".+"} | json | cause != ""
```

Only one dataset, and only the cuts that failed:

```text
{compose_project="quality"} |~ `cut failed` | json | dataset="<dataset>"
```

The line names the `run` that failed, its `error`, its `statement` and
the `cause`. Take the `run` to the next recipe, or to **Logs por
ejecución**.

### Every line of a run

```text
{vm=~".+"} |= `"run":"<run id>"`
```

Quality, the orchestrator and the engine's runner all name the run, on
whatever machine it ran.

### A Trino query

The runner names each query it sent (`trino_query_id`, as
`20261208_015725_00303_gc2zu`). Trino's own lines about it:

```text
{compose_project=~"engine-trino|query-trino"} |= "<trino query id>"
```

### A request by its id

Every answer of the platform carries an `X-Request-Id` header, and an
error's body carries the same id as `trace_id`. When someone reports an
error, ask for that id (in the browser: developer tools, **Network**, the
request, its response headers). Then:

```text
{vm=~".+"} |= "<request id>"
```

That finds the core's lines, the module's lines and Traefik's (the
platform's entry point). Traefik's access log names it in its own field;
the exact search is:

```text
{container="core-traefik-1"} | json | downstream_X_Request_Id="<request id>"
```

Traefik logs only requests that failed (status 400 to 599) or were retried.

### The agent and the machines' service

```text
{compose_project="host", container="government-data-agent"}
```

```text
{compose_project="host", container="qd-node", vm="<machine>"}
```

### An update, step by step

The agent writes one line when each phase of an update begins (`phase`:
`draining`, `backing_up`, `applying`, `verifying`, `rolling_back`,
`restoring`), with how long the one before took (`ended`,
`duration_ms`); one line per step, with its `duration_ms`: each package
downloaded and each image pulled, each database dumped and each volume
copied, each module's package put, its containers recreated, kept or
started again, each step of a PostgreSQL major upgrade
(`phase="upgrading_database"`, `step`), the master's health, each joined
machine running the new version (`machine`); and the outcome (`phase="done"`, `kind`). Tens of
lines per update; while it waits (work still running, machines still
starting) at most one line every 30 seconds.

Pick the update's time range (from **Update now** to its outcome) and read
every line of the agent; the phase changes, the steps of applying and the
outcome name the version:

```text
{compose_project="host", container="government-data-agent"}
{compose_project="host", container="government-data-agent"} | json | version="<version>"
```

Only the slow steps, or only what went wrong:

```text
{compose_project="host", container="government-data-agent"} | json | duration_ms > 10000
{compose_project="host", container="government-data-agent", level=~"warn|error"}
```

When a module does not start or is not healthy, the agent reads the last
50 lines of each of its failing containers and logs them at `warn`
(`module`, `container`, `state`, `lines`), even when the container lived
only seconds and never reached Loki itself. The same lines end the
update's outcome (`qd status`, the **Updates** page).

A joined machine's node agent writes one line per round (`phase` =
`role_round`, `revision`, `modules`, `duration_ms`), one per module
brought up or recreated (`step`, `duration_ms`), and, when a module's
services do not come up, the cause and its failing containers' last
lines:

```text
{compose_project="host", container="qd-node", vm="<machine>"} | json | phase="role_round" or module!=""
```

When the agent or a machine's `qd-node` replaces itself with the one a
version carries (see [The agent and `qd-node` update
themselves](../stack/agent/#the-agent-and-qd-node-update-themselves)),
the new binary says so, and the previous one says why when it had to be
put back:

```text
{compose_project="host", container=~"government-data-agent|qd-node"} |~ "replaced itself|did not take over|on trial"
```

### An audit event by its request

The audit log says who did what; its events keep the id of the request
that made them. The audit screen does not show it yet. Signed in as an
administrator, open in the browser
`https://<your installation>/api/audit/events?limit=200` (newest first;
`from` and `to` take Unix seconds to narrow the time) and search the page
for the id: the event with that `request_id` is the one.

## The "Logs por ejecución" dashboard

A dashboard that puts together everything about one run. It is in
Spanish only.

1. In Grafana, open **Dashboards**, folder **Government Data ·
   Monitorización**, **Logs por ejecución**.
2. Choose the time range at the top so it covers the cut (the last 24
   hours, the last 7 days).
3. Narrow the list with **Dataset** and **Corte** (the cut's date, as
   `2026-12-08`), or leave them empty.
4. In **Ejecuciones**, every run of quality in the range, with its
   outcome (**Terminada**, done, or **Falló**, failed), its kind, its
   error and cause. Choose a run's id to
   open it. You can also type the id in **Id de la ejecución**.
5. Read, from the top:
   - **Por qué falló**: the failure's lines of quality, the runner and the
     cut, with the engine's message;
   - **Líneas de la ejecución, en orden**: every line that names the run,
     in quality, the orchestrator and the runner;
   - **Consultas de Trino de la ejecución**: the ids of its Trino queries,
     and which one failed;
   - **Líneas por servicio**: how many lines each service wrote.
6. **Id de la petición** shows, at the bottom, every line of one request
   (`request_id`), in any service.

![The "Logs por ejecución" dashboard on a failed run: the runs, why it failed, and its lines in order](../../../assets/guide/logs/run-logs.webp)

## The "Cargas" dashboard

The loads of the sources' tables and files sets (see [Load
monitoring](../load-monitoring/)), in Spanish only: **Dashboards**, folder
**Government Data · Monitorización**, **Cargas**. Its range is the last 30
days. At the top, the `load_anomaly` alerts firing and the log of loads out
of range (source, table, dataset and cut, rows, expected range, more or
fewer, and "level shift" when three in a row moved the level). Choose the
**source** and the **table** (one row per table chosen) to see, for each:
its rows loaded against the expected minimum and maximum (no range while
the table learns), whether its last load was out of range (1) or not (0),
rows read and rejected (files), and the load's duration (shown, never
alerted on). The decision on a load is made in Quality, not here.

## Alerts

Grafana checks the alert rules every minute. They are in **Alerting**,
**Alert rules**, in the folder **Government Data · Máquinas · Machines**; each
rule's summary is in Spanish and English.

![The alert rules](../../../assets/guide/logs/alert-rules-en.webp)

### What each one means and what to do first

| Rule                                                  | Fires when                                                                                     | What to do first                                                                                                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `disk_low`, `disk_critical`                           | A machine's disk has under 10 % (5 %) free                                                     | Find what grew (the logs of that machine, its dashboard **Infraestructura**); tell whoever supports the installation before it reaches 0.            |
| `disk_filling`                                        | A disk under 40 % free will be full within 24 hours at the last 6 hours' rate | As above, before it is low.                                                                                                                         |
| `lake_pool_filling`, `lake_pool_filling_critical` | The lake is over 80 % (90 %) used and will be full within 30 days | Grow the lake machines' data disk or, in a lake of pools, add a pool ([When the lake fills](../lake/capacity/#when-the-lake-fills)). |
| `lake_disk_filling`, `lake_disk_filling_critical` | A lake disk (each pool machine's, in a lake of pools) is over 80 % (85 %) used for 30 minutes | As above; a fuller pool gets fewer new objects, and none near 90 % ([Lake pools](../lake/pools/)). |
| `memory_low`, `memory_low_critical`                   | A machine has under 10 % (5 %) of its memory available                                         | See which container uses it in **Infraestructura**; a machine that stays there needs more memory.                                                    |
| `network_errors`                                      | A network interface drops or fails packets                                                     | Tell whoever runs the network, with the machine and interface named.                                                                                |
| `clock_offset`, `clock_offset_critical`, `clock_unsynchronised` | The machine's own time service says it is off by over 1 s (30 s), for 5 minutes, or not synchronised | Fix the machine's time synchronisation (NTP): certificates and sign-in fail with a wrong clock.                                                      |
| `clock_skew`                                          | A joined machine's clock is more than 2 s from the master's, for 2 minutes, as the core measured it (`qd_machine_clock_offset_seconds`, by `vm` and `role`); the summary gives the seconds | On that machine, `timedatectl` and its time service (`chrony` or `systemd-timesyncd`); `sudo qd doctor` on the master names every machine off (its `clock` line). The lake refuses Iceberg tables written by a clock a minute off. |
| `clock_skew_critical`                                 | The same, more than 30 s, for 1 minute                                                         | As above, now: past a minute the lake refuses writes and a table may be left unreadable; cuts fail until the clocks agree, then run again. |
| `certificate_expiring`, `node_certificate_low`        | A machine's certificate expires soon                                                           | It is renewed by itself; if this stays, the machine cannot reach the main server: check it is on and approved in **Settings**, **Machines**.                 |
| `machine_silent`                                      | A machine sends no metrics                                                                     | Check that the machine is on and reachable.                                                                                                         |
| `observability_silent`                                | No machine has delivered metrics to Mimir for 3 minutes (fires after 1 more minute, on the master): every machine's metrics and logs reach Loki and Mimir through the master's `observability-gate`, so while it is down no log-based alert (`errors_logged`, `cut_failed`, `mail_failed`…) and no alert on the machines' metrics can fire | `sudo qd doctor` on the master (its `modules` line names `observability/gate`); start it again (`sudo docker start observability-gate-1`) or read its logs (`docker logs observability-gate-1`). The machines keep what they could not send and send it once the gate is back (see Known limits). |
| `runner_silent`                                       | Runs are queued and no runner of that engine is alive                                          | Check the engine's machine (`trino-worker`, the main server) is on; the runner's logs (`engine-trino-runner-1`).                                    |
| `queue_stuck`                                         | The oldest ready run has waited over 15 minutes                                                | As above; a runner may be busy with a long run (dashboard **Orquestador**).                                                                          |
| `runner_paused`                                       | A runner stopped taking new runs to protect its machine                                      | The reason is `low_disk` or `low_memory`: free disk or memory on that machine; it takes runs again by itself.                                                                                              |
| `missed_fires`                                        | Scheduled fires were missed in the last 15 minutes                                             | The orchestrator was down or late: its logs (`orchestrator-server-1`); the next fire runs normally.                                                  |
| `trino_heap_high`                                     | A Trino node's heap stays over 90 % of its maximum after collections for 10 minutes (the coordinator or a worker, with its machine) | Open the **Trino** dashboard: the node's row (heap, its queries' memory against their cap) and, in the cluster's row, which resource group holds memory. A cut stays well below; a node that stays there needs a machine with more memory (its heap follows the machine's). |
| `trino_gc_high`                                       | A Trino node spends over 20 % of its time in garbage collection for 10 minutes                 | Same dashboard, the node's **Tiempo en recolección de basura** and heap: the node is short of heap for its load. Spread the cuts' schedules or give the node's machine more memory. |
| `errors_logged`                                       | A container logged error or fatal lines in 5 minutes, still so after 2 minutes | Search that container's errors (recipe above). Right after an install, update or restart it may fire and clear by itself (see Known limits).          |
| `cut_failed`                                          | A cut failed; names the dataset, the cut, the error and the engine's cause                     | Open **Logs por ejecución** on that dataset and cut. Fix the source (a table renamed, a password changed…) and run the cut again with **Replace it**.  |
| `file_structure_changed`                              | A file of a files source arrived with another structure than its set's format (names the source, the set, the file and what changed) | Open the source's page in Quality, **Sets**: accept the change or discard the file ([A file whose structure changed](../files-source/#a-file-whose-structure-changed)). |
| `load_anomaly`                                        | A source table's (or files set's) load brought a number of rows out of its expected range; names the table, the source, the dataset, the cut, the rows and the range. Only when the source's monitoring tells by e-mail | Open the source's **Load monitoring** in Quality: **Accept** the load if it was right, **Dismiss** it if not (and fix the source, then run the cut again). See [Load monitoring](../load-monitoring/) and the **Cargas** dashboard below. |
| `mail_failed`                                         | E-mails to some recipients were not sent in 15 minutes (a campaign, an invitation, an account e-mail), with the reason | Check **Settings**, **Outgoing mail** (send a test) and the campaign's deliveries.                                                         |
| `alerting_heartbeat`                                  | Always: it tells the core that alerting is alive                                               | Nothing. It is not mailed.                                                                                                                         |

![A rule's detail: cut_failed](../../../assets/guide/logs/alert-rule-en.webp)

**Why two kinds of clock alert.** `clock_offset`, `clock_offset_critical`
and `clock_unsynchronised` read what each machine's own time service
reports (`node_timex_offset_seconds`, `node_timex_sync_status`): the
correction it is still applying, and whether it believes it is in sync. A
clock that drifts while its service keeps reporting a small correction and
"synchronised" (a machine whose kernel clock source went unstable fell ~70 s
behind this way) fires none of them. `clock_skew` and
`clock_skew_critical` do not trust the machine: the core compares each
joined machine's clock with the master's every time the machine reports
(about every minute) and exports the difference as
`qd_machine_clock_offset_seconds{vm, role}` (negative: behind). The master
itself is the reference, so it has no `clock_skew` of its own; its time
service is still watched by the first three.

### Where they are sent

Each alert, when it fires and when it is resolved, goes:

- **by e-mail**, to the **Alert mailboxes** in the platform's
  **Settings**, **Outgoing mail**, under **Alerts**: separated by
  semicolons; better a team's mailbox than a person's. Grafana sends them
  with the same SMTP server, so they arrive even if the platform is down;
  with Office 365 (Microsoft Graph) or the list empty, alerts are not
  mailed. The agent applies a change within minutes. The subject and the
  body are in Spanish and English, with when each alert began and ended.
- **to the platform**, which keeps the alerts that are firing per machine.

![Settings, Outgoing mail: the alert mailboxes](../../../assets/guide/logs/mail-alerts-en.webp)

In Grafana, **Alerting**, **Notification configuration**: the tab
**Contact points** shows where they go (`qd-mail-and-api`: the mailboxes
and the platform), and **Notification policies** how they are grouped:
by machine and rule, a repeat every 12 hours while one keeps firing.

![The contact points](../../../assets/guide/logs/contact-points-en.webp)

### Silences and history

- **Silence an alert** you already know about (a planned maintenance, a
  disk being replaced): **Alerting**, **Silences**, **New silence**, with
  a matcher such as `vm = lake-1` or `alertname = disk_low`, a duration and
  a comment. It keeps firing in Grafana but sends nothing until the
  silence ends.
- **What fired and when**: **Alerting**, **History** (each rule's state
  changes), or a rule's detail, **History**.

## Without Grafana: the cut's runs in Quality

Whoever runs the cuts may not have Grafana. In Quality, the dataset's
**⋯** menu, **Cuts…** lists each cut; a failed one says at which step
(**Failed extracting**, **Failed evaluating**…), its error, and under it
**The engine said: …** with Trino's message, the same `cause` as in the
logs. See [When a run fails](../run-cuts/#when-a-run-fails).

![The runs of a dataset in Quality, with the engine's message](../../../assets/guide/logs/runs-dialog-en.webp)

## Known limits

- An error that Traefik gives by itself (no route, or `502`/`504` when a
  module is down) carries no request id: search Traefik's lines by time
  (`{container="core-traefik-1"}`) and the module's logs at that moment.
- Work a request hands on to be done later (the queue, scheduled fires,
  a campaign's e-mails) is not tied to that request's id: follow it by its
  `run`, `job`, `dataset`, `cut` or `campaign`.
- Superset (the dashboards, **Analytics**), Grafana itself, the lake's
  console and this guide neither read nor answer a request id.
- `errors_logged` may fire for a few minutes after an install, an update
  or a service restart (services starting while others are not ready yet),
  and clear by itself. If it stays, read the errors.
- `errors_logged` leaves out the observability module itself (Grafana,
  Loki, Mimir, Alloy): read its errors with
  `{compose_project="observability", level=~"error|fatal"}`.
- `errors_logged` leaves out the errors of a person's psql session on the
  core's PostgreSQL (its lines carry `app=psql`); read them with
  `{container="core-postgres-1"} |= "app=psql"`.
- `errors_logged` leaves out the lake's RustFS reporting, at start, that
  its scanner has no usage snapshot yet (`Scanner cycle completed without
  a durable data usage snapshot`, `could not certify complete usage`): the
  buckets' sizes come a few minutes later.
- `errors_logged` leaves out the core's Traefik reporting that a sign-in
  check was cancelled (`context canceled` … `Error calling
  http://api:8080/auth/verify`): the browser closed the page or the request
  before the answer, which is not a fault. A check that times out (`context
  deadline exceeded`) is still counted. It also leaves out Dolt's `table not
  found: sources` while the first source is saved on a new catalog, as it
  does `table not found: mappings`.
- `errors_logged` leaves out the lake's RustFS reporting, as it stops,
  that it could not send its last metrics (`observability guard shutdown
  failed`): it happens when it stops before its machine's OTLP gate is up
  (at install); no lake data is lost.
- `errors_logged` counts the lines of a service that does not exist or
  answer yet only if they go on: the core's Traefik or a gate not finding
  its service's name (`lookup … on 127.0.0.11:53: server misbehaving` …
  `Error while dialing backend`), the lake's RustFS answering 503 while
  it starts, and RustFS unable to send its metrics
  (`PeriodicReader.ExportError` with a 502) while its machine's OTLP gate
  is not up. Those lines show while a module installs or restarts; the
  alert takes them into account when there is one in the last minute and
  also 4 minutes before, that is, when the service is still missing for
  about 6 minutes (with the rule's 2 minutes).
- Every machine's metrics and logs reach Mimir and Loki through the master's
  `observability-gate`. While it is down Grafana sees no new data: the rules
  on metrics go to "no data" (normal) after 5 minutes and no log-based rule
  can fire; only `observability_silent` fires (about 4–5 minutes after it
  went down) and `sudo qd doctor` fails its `modules` line. Docker starts
  the gate again by itself if it crashes, not if it was stopped by hand. A
  gate that hangs instead of exiting is caught by its healthcheck: every 10
  seconds it passes a request through the gate to Loki's and Mimir's
  `/ready` (no log line per check); after about a minute without any answer
  (or with its certificate watcher gone) the gate shows `unhealthy` in
  `docker ps`, the check kills it with one error line ("Traefik is killed
  and Docker starts the gate again") and Docker starts it again, about 2
  minutes after it hung. When the gate answers but reaches neither Loki nor
  Mimir it shows `unhealthy` and is left running (restarting it would not
  bring them back). Every machine's `otlp-gate` is checked the same way
  through to its Alloy's receiver; the OTLP metrics a machine's containers
  push meanwhile (RustFS's) are not kept. Nothing is lost while the master's
  gate is down: in a test of 10 minutes every metric sample and every log
  line arrived once the gate was back, with their own times (the metrics
  wait in each machine's Alloy, on disk; the logs in the buffers described
  under "How long"). An outage longer than 10 hours is no longer told by
  `observability_silent`.

## Where next

- [Run and schedule cuts](../run-cuts/): running a cut again.
- [Mail, sign-in and updates](../administer-the-installation/): outgoing
  mail and the machines.
- [Grafana](../stack/grafana/), [Loki](../stack/loki/) and
  [Alloy](../stack/alloy/): what they are.
