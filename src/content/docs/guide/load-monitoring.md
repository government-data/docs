---
title: "Tasks: load monitoring"
description: How Quality learns how many rows each source table or files set usually brings, marks a load out of its range, tells it by e-mail and in the bell, and how a person accepts or dismisses it; the settings in the source's page and in the configuration repository.
sidebar:
  label: Load monitoring
  order: 2.17
---

**Who does this:** anyone who may view a source (`quality:ViewSources`)
sees its loads; deciding on a load out of range and changing the settings
needs `quality:ManageSources` on that source (a data steward,
`quality:Steward`).

An extract that read an empty table, a source loaded twice, a delivery of
files that came half empty: each ends "done", with nothing failed. Load
monitoring catches them. Every load's rows are compared with what that
table usually brings; a load out of its range is marked, told, and waits
for a person to decide.

## Where it is

Each source has its **Load monitoring** page:

- in **Sources**, the source's **Loads** button;
- in the explorer, the source's **⋯** menu, **Load monitoring**;
- on a files source's page, the **Load monitoring** link at the top;
- from a notification of the bell, or the alert's e-mail.

The page shows one card per series, then **Earlier decisions**, then
**Settings**.

## What is watched

A **series** is one table of a SQL source
(`DMTransaccional.dbo.DetalladoOperaciones`), or one set of a files source
(see [A files source's page](../files-source/#3-sets)). Each extract that
ends done reports its rows **loaded** and, for files, **rejected** (rows
read = loaded + rejected) and how long it took. Only the rows loaded are
judged; the rejected rows and the duration are shown, never judged.

Each card shows the series' state (**Learning**, **In range**, **Out of
range**, **New level**), a small chart of its last loads against its
expected range, the range itself (**Any day: 900 to 1,100 rows**, or one per
weekday), whether zero rows is normal for it, and **The last N loads**: cut,
dataset, rows loaded, rejected, expected range, duration and verdict.

### How the range is learnt

- **Warm-up.** A new series first learns from its first loads (5 by
  default, **Learning loads**) without judging them: no range is shown yet
  ("Still learning: no range yet"). Its centre is the median of those
  loads and its spread a robust deviation (from the median absolute
  deviation).
- **Band.** Once learnt, the expected range is the centre plus and minus
  **Sensitivity** deviations (3 by default), never narrower than **Least
  range width** (10 % of the centre by default, on each side) nor than one
  row, and never below 0. Each normal load moves the centre and spread a
  little (a moving average), so the range follows a slow growth.
- **By weekday.** With **By weekday** on, each weekday learns its own
  range (a Monday's load against Mondays'), for sources that load much
  more on some days.

### The verdict of a load

| Verdict | When | Learnt? |
| ------- | ---- | ------- |
| **Learning** | The series is still in its warm-up | Yes |
| **Normal** | Inside the range | Yes |
| **Out of range** | Outside the range (more rows, fewer rows), or zero rows where zero is not normal, even while learning | No, until accepted |
| **New level** | Three loads in a row out of range on the same side: the series starts learning again from those three | It becomes the new baseline |
| **No new rows (normal)** | Zero rows where zero is normal | No |

**Zero rows** is not normal by default for a table, but it is for a files
set whose map loads `incremental` or `upsert`: such a set loads only the
files not loaded yet, so a cut with no new file brings zero rows, as it
should. Those loads are neither judged nor learnt (a set that often finds
no new file would otherwise learn a range near zero and miss a half-empty
delivery). Each card says which applies: "Zero rows is normal: yes (by
default for files loaded only by new files)", or the table's or the
source's own value.

## Deciding on a load out of range

A load out of range shows on its card with what it brought ("The cut
2026-12-25 of qd_loadwatch loaded 120 rows. 900 to 1,100 were expected.")
and two buttons, with an optional **Reason**:

- **Accept**: the load was right (a table cut down on purpose, a bigger
  delivery than usual); the baseline takes it as normal.
- **Dismiss**: the load was wrong (fix the source and run the cut again
  with **Replace it**); it is closed without teaching it, and the baseline
  stays as it was.

Both are audited and kept under **Earlier decisions** (table, cut, rows,
decision, by whom, reason).

![A table's card in Load monitoring: its loads against the expected range, the last eight loads with one out of range, and the earlier decision that accepted it](../../../assets/guide/quality/load-monitoring-en.webp)

## How it is told

A load out of range is told, as the source's settings say:

- **By e-mail** (**Tell by e-mail**, on by default): the Grafana alert
  `load_anomaly` mails the installation's alert mailboxes (Settings,
  Outgoing mail), with the table, the source, the dataset, the cut, the
  rows and the expected range. See [Alerts](../logs-and-alerts/#what-each-one-means-and-what-to-do-first).
- **In the bell** (**Tell in the bell**, on by default): one notice per
  series for everyone who may view the source, leading to this page; it
  goes once the series has nothing open (see
  [Notifications](../platform/#notifications)).

Grafana's **Cargas** dashboard (Monitoring) draws every table's loads
against their range, the loads out of range and the alerts firing. Quality
also writes the warning `load out of range` in its logs, with the source,
the table, the dataset, the cut and the rows.

## Settings

In the page's **Settings** (whoever manages the source), committed to
`main` on **Save**. They are the `monitoring:` section of the source's
file in the configuration repository, `catalog/sources/<source>.yaml`; a
configuration release writes them, and an edit made in the installation
wins over the release's on a conflict.

| Field | Meaning | Default |
| ----- | ------- | ------- |
| `enabled` | Watch the loads (**Watch the loads**) | `true` |
| `sensitivity` | How many deviations are taken on each side, from 0.5 to 50: higher, fewer warnings | `3` |
| `weekly_seasonality` | One range per weekday (**By weekday**) | `false` |
| `warmup_runs` | Loads learnt before any is judged, from 1 to 100 | `5` |
| `min_relative_band` | The range is never narrower than this share of the expected rows, each side: a number from 0 to 1 or a percentage (`"10%"`) | `0.1` |
| `zero_is_normal` | A load of zero rows is normal (neither out of range nor learnt). Left out: by the series (yes for a files set loaded only by new files, no otherwise); in the page, **By series**, **Yes** or **No** | by series |
| `notify.mail` | Tell by e-mail (the `load_anomaly` alert) | `true` |
| `notify.bell` | Tell in the bell | `true` |
| `tables` | A table's (or set's) own values, by its name: any of the fields above but `notify`; what it leaves out is the source's | none |

```yaml
monitoring:
  enabled: true
  sensitivity: 3
  weekly_seasonality: false
  warmup_runs: 5
  min_relative_band: "10%"
  notify:
    mail: true
    bell: true
  tables:
    "DMTransaccional.dbo.DetalladoOperaciones":
      weekly_seasonality: true
      sensitivity: 4
```

In the page, **A table's own values**, **Add table** gives a table its own
values (each field **As the source** until changed).

## Known limits

- The settings are not exported back to the configuration repository (a
  source is not exported).
- Deleting a source leaves its loads' history in Quality.

## Where next

- [A files source's page](../files-source/): sets, their files and formats.
- [Run and schedule cuts](../run-cuts/): run a cut again.
- [Logs and alerts](../logs-and-alerts/): the `load_anomaly` alert and the
  **Cargas** dashboard.
