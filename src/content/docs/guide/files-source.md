---
title: "Tasks: a files source's page"
description: From where a files source's files are to its first cut, on one page; sets and their format versions, a changed file accepted or discarded, and the lake telling Quality as each file arrives.
sidebar:
  label: A files source's page
  order: 2.15
---

**Who does this:** a data steward (`quality:Steward`, which manages sources
and maps tables); marking a bucket for layers needs a lake administrator
(**Manage machines**). Anyone who may see the source sees the page.

A files source (see [Files as a source](../connect-a-source/#files-as-a-source))
has one page with everything about its files: open the source's menu in
**Sources** and choose **Files, sets and tables** (the page is **Files of
<source>**). The page has five tabs, one per step: **1. Location**, **2.
Files**, **3. Sets**, **4. Tables** and **5. Publish and first cut**. Each
tab carries a mark:

- ✔ **Done**;
- ⚠ **Needs action**: something is missing there, and the tab says what,
  with the button that fixes it;
- ○ **Waiting**: an earlier step must be done first (the tab names it and
  leads to it), or the platform is at work (a bucket being prepared, a
  first cut on its way) and nobody needs to act.

The open tab is kept in the address (`?tab=ubicacion`, `archivos`,
`conjuntos`, `tablas` or `publicar`), so a link or the browser's Back opens
the same tab. With no tab in the address the page opens on the first tab
that needs action (else the first not done, else the cuts). A file that
starts a new set, a changed file and the map dialog's files hint switch to
**Sets** by themselves. The page refreshes itself every few seconds: a
file that arrives, a check, a map or a cut on its way shows without
reloading.

When something fails (a map, a location, a set's format, an upload, a
listing), the message says why: the reason as a sentence, what the server
or the engine said, and the request's id (**Request: …**). Give that id to
whoever supports the installation: it finds every line of the request in
the logs ([A request by its id](../logs-and-alerts/#a-request-by-its-id)).

## 1. Location

Where the files are: uploaded here, a bucket of the platform's lake (with
its prefix), or a bucket of an S3-compatible store.

A lake bucket must be a **data bucket marked for layers**: the tables of the
source keep their bronze, silver and gold in the same bucket as the files.
A lake administrator presses **Mark for layers** (after a confirmation that
says what it changes); anyone else is told who must and where (Settings →
Lake). Once marked, the platform makes the bucket's catalogs, which takes a
few minutes; the step turns ✔ when they are there.

While the bucket is being prepared the step is **Waiting** ("the platform
is preparing the bucket", no ⚠: nobody needs to act) and shows a bar with
the stage under way, **step N of 4**:

1. **Marking it as a data bucket**;
2. **Marking it for layers**;
3. **Waiting for the platform to start making its catalogs**;
4. **Making its catalogs in Trino (lake, lake_maint and gold of the
   bucket) and its gold tables**.

If a try fails, the step says when, and that the platform tries again by
itself (every few minutes at first, at most every 30 minutes); if it keeps
failing, **Logs por ejecución** in Monitoring says why. A bucket not marked
says so instead (not a data bucket, or a data bucket not marked for
layers), with **Mark for layers** for a lake administrator.

![A files source's page on its Location tab, while the bucket is prepared for layers: the five tabs with their marks, the bar at step 4 of 4 and a failed try the platform will repeat](../../../assets/guide/quality/files-location-retry-en.webp)

Once the location is ready the step says **Done** and where the files are
read and the layers go:

![The Location tab of a files source, done: the files are read in place in the lake bucket pw-flujo under the prefix entregas/, the tables' layers go to the same bucket, and the lake tells Quality as each file arrives](../../../assets/guide/quality/files-location-done-en.webp)

The step also says how Quality learns of new files:

- **A lake bucket:** the lake tells Quality as soon as a file is put in or
  removed under the prefix (an *event*); the file is compared with its set
  within seconds. The lake keeps an event it could not deliver (Quality
  being restarted, say) on its own disk and delivers it later. A listing
  once a day, at each cut and with **List now** checks nothing was missed.
- **An S3-compatible store outside the lake:** it cannot tell Quality;
  its files are read when the prefix is listed (once a day, at each cut and
  with **List now**).
- **Uploaded here:** a file is checked as soon as it is uploaded.

## 2. Files

The files under the prefix as a tree of folders, with how many files each
folder holds, how many no set takes and how many changed. Each file shows
its size, when it arrived, how Quality learnt of it (**received by event**,
**received by listing** or **uploaded here**), the set that takes it and
its verdict (_changed_, _accepted_, _discarded_; a file that matches its
format shows no verdict). A file that left the bucket stays listed as gone:
the rows already loaded from it are kept.

Objects the platform does not read are listed with why (a name it cannot
take, a folder deeper than five levels, a format it does not read).

## 3. Sets

A **set** is a group of files that share a format: a folder and a name
pattern (`ventas/ventas_{yyyyMMdd}.csv`). Its format is confirmed once, on a
sample file; every new file of the set is compared with it on arrival.
Files no set takes are proposed as sets (one per folder, or per name for
loose files): **Confirm format** on the proposal's sample. A file can also
start a set by itself (**New set from this file**). A file in two sets is
flagged: change their patterns so each file is in one.

Each set shows its pattern, its format's version, its files by verdict and
the datasets that read it, and has two choices:

- **When a file with another structure arrives:** _leave it out, the cut
  goes on_ (the file is held, the others are read) or _stop the cut_.
- **Cut its datasets:** _on their schedule_ or _when a file arrives_.
  - On their schedule: a scheduled cut whose set has had no new file since
    the dataset's last cut **waits** for one (up to six hours), instead of
    failing. After six hours it runs and says that no new file arrived.
  - When a file arrives: as soon as a new file of the set matches its
    format, a cut of today is opened for each dataset that reads the set.
    It waits 30 seconds for the rest of the same drop, so several files put
    in together make one cut. A cut still running is not replaced: the new
    cut opens when it ends.

### A file whose structure changed

When a file arrives with a structure that differs from its set's format
(a column gone, new columns, columns in another order, another separator
or encoding, values of another type), it is marked **changed** with what
changed, held out of every cut, and logged once; Grafana's alert
`file_structure_changed` mails the alert mailboxes (Settings → Mail). The
same file is never alerted twice, even when it is judged again. Whoever
manages the source also sees it in the
[notifications bell](../platform/#notifications) until it is decided; a failed
listing of the source shows there too, to whoever may view the source. A person decides on the page:

- **Accept the change:** a new version of the set's format is made from the
  file (its new columns added to the set's table; the columns it keeps keep
  their types). Older files keep reading with their version. A change of
  values only (a few values of another type) is read under the current
  version, its bad values going to the rejects. The set's other changed
  files are compared again at once: those the new version reads are read.
- **Discard the file:** it is never read by a cut of the set. Deliver a
  corrected file with another name, or replace it in the bucket.

Saving a set's format again from scratch (the layout step) also compares
every file of the set again.

### A set's format

The format says how the file's bytes are read and which columns come out
of it. The editor shows each column with its name (editable, also for
columns without a header), its Trino name, its type and its steps, and
**Preview** runs it on the sample's first rows with the same code
a cut uses: rows read, rows rejected with their reason, the header's
metadata and the control totals. With personal data and without the
permission to see it, the values are masked.

- **Encoding,** by its IANA name: `UTF-8` (with or without a byte order
  mark: the mark is detected and dropped on reading), `UTF-16LE`,
  `UTF-16BE`, `windows-1252` or `ISO-8859-1` (Latin-1). Latin-1 is never
  guessed: it is chosen. A format saved as `UTF-8-BOM` is still read, as
  `UTF-8`.
- **Fixed width:** a file without a separator is read with **Read as fixed
  width**. Each field is cut by its start and end positions, counted from
  1 and both included, as a technical annex writes them. Line ends CRLF,
  LF or either.
- **Record types:** lines are told apart by their place (the first, the
  last) or by a slice's value (`1-2 = 01`). A **header** or **trailer**
  record is not a row of the table: its typed fields are the **file's
  metadata**, kept, shown in the Files tab and in the cut's files detail,
  and carried into the table as `<record>_<field>` columns. Each metadata
  field is named by its record and field (`header.cutoff`,
  `trailer.records`): a header field and a trailer field of one name do not
  collide, and a control total's list shows them as "header · records". An
  older format naming the field alone (`records`) is still read when only
  one record has that field.
- **Who sees the metadata:** the same personal-data rules as columns.
  Without `quality:ViewPersonalData` on the cut's dataset (in the cut's
  files detail), or on every dataset reading the file's sets (in the Files
  tab; on every dataset while none reads them), metadata and control total
  values are shown masked (letters as `x`, digits as `9`), as in the
  format's preview, and the page says so. **Detail**
  records are the table; a type can be **skipped**.
- **Control totals:** a count, a column's sum, distinct values or
  sequence, against a header or trailer field. A count counts the
  **detail records**, or **every line** (header, trailer and skipped lines
  included; blank lines not) when the trailer counts the whole file. A total that does not match does not
  stop the cut: the file is loaded all the same, the cut's files detail
  marks it and the bell tells whoever views the source.
- **Column steps,** in order, on the text before its type: slice, trim,
  strip leading zeros, remove inner spaces, pad on the left (`pad_left`:
  a fill character, `0` unless given, added until the text is `width`
  characters long, as `zfill` or a `PIC 9(n)` field writes it; a longer
  text is left as it is), join columns, split by a
  separator, value map, constant. No code runs.
- **Dates,** written as `DateTimeFormatter` patterns (Trino's
  `parse_datetime` syntax): `dd/MM/yyyy`, `ddMMyyyy`, `yyyyMMdd`,
  `yyyy-MM-dd`, `MM/dd/yyyy`, two-digit years (`dd/MM/yy`, `ddMMyy`,
  `yyMMdd`) with their pivot year, and several forms per column.
- **Numbers:** implied decimals (`0001250` with two decimals is `12.50`),
  decimal comma or point, trailing sign (`125-`), leading zeros, rates
  ×100.
- **Other columns:** the sheet's or record type's name, the date the file's
  name carries, a constant.
- **The name's date** is read by a pattern whose date is written in
  `DateTimeFormatter` letters between braces: `{yyyyMMdd}`, `{yyyy-MM-dd}`,
  `{ddMMyyyy}`, `{yyyy-MM}` (the month's last day); the rest of the pattern
  is read as written and `*` is any text. A year of fewer than four digits
  is a reduced year, as `appendValueReduced` reads one: the year from the
  **base year** on whose last digits they are. `yy` reads from 2000 unless
  a base is given; one or three digits (`y`, `yyy`) need one. With
  `EP205{yMMdd}` and base year 2020, `EP20541102` is 2024-11-02 (and
  `EP20540229` 2024-02-29); the base covers 2020–2029. The first names
  (`{yyyymmdd}`, `{yyyy-mm-dd}`, `{yyyy-mm}`) are still read.
- **A day and month without a year** (`MMdd`) take the year from another
  column with the steps: a column from the name's date (type date,
  `yyyyMMdd`), then slice 1–4 and join the `MMdd` column, read as
  `yyyyMMdd`. A December day in a January file takes January's year.

A row a step or a type cannot read goes to the rejects table
`<table>_rejects` with its reason (`value_slice_out_of_range`, `value_not_date`, `row_width`…), never
as an empty value.

An Excel or OpenDocument workbook can read **several sheets** of the same
columns into one table; the sheet column says where each row came from.

Changing the format of a set that already has converted files makes a
**new version**: earlier files are still read with theirs. Each change is
audited with the items it changed (never a value) and needs
`quality:ManageSources`.

### Formats in the configuration

Formats travel in the configuration repository as
`catalog/sources/<source>/layouts/<series>.yaml`, one per series, each part
with its folder, its pattern and its format:

```yaml
parts:
  detalle:
    folder: entregas
    pattern: "plano_{yyyyMMdd}.txt"
    layout:
      format: {format: fixed_width, line_end: crlf}
      encoding: ISO-8859-1
      header: false
      columns:
        - {name: cuenta, type: {kind: text}, start: 1, end: 10}
        - {name: valor, type: {kind: decimal, point: ",", scale: 2, implied: true}, start: 11, end: 22}
        - {name: fecha, type: {kind: date, format: ddMMyyyy}, start: 23, end: 30}
        - {name: oficina, type: {kind: text}, start: 31, end: 33, steps: [{pad_left: {width: 4}}]}
        - name: fecha_archivo
          type: {kind: date, format: yyyyMMdd}
          from: {file_date: {pattern: "plano_{yyyyMMdd}.txt"}}
      checks:
        - {name: lineas, field: pie.lineas, kind: count, of: lines}
```

(`checks` sits beside `columns` in the layout; the trailer record `pie`
with its field `lineas` is declared under `format.records`.) A reduced
year adds `base_year`: `from: {file_date: {pattern: "EP205{yMMdd}",
base_year: 2020}}`.

Every key and value is in English and follows a standard (IANA charsets,
`DateTimeFormatter` patterns); the names used before (`latin1`,
`dmy_compact`…) are still read. **Export formats** (Sets tab) downloads those files as saved, to keep
beside the rules. When an applied configuration version declared the source's
formats and they changed here since (another format, folder or pattern, a
part added or removed), each series is listed in **Changes to export** on
the page as its file `layouts/<series>.yaml` (added, changed or removed)
and exported with the source's other changes. A configuration version carrying them saves them when it
is applied (or approved), as a person would, and, if the source does not
exist yet, when it is made; a format equal to the saved one changes
nothing.

## 4. Tables

Each set is a table to map. Name the dataset and press **Map**: the set's
newest file is converted as a sample and profiled, and **Review and
publish** opens the map form (fields, key, how each cut loads its files).
If the location is not ready yet (its bucket's layers are still being
made), the page says so; press **Map** again in a moment.

### Derived fields

A dataset can declare **derived** fields in its mapping: a restricted
expression over its fields with SQL's (Trino's) function names
(arithmetic, `||`, comparisons, `upper`, `lower`, `trim`, `length`,
`substring` (or `substr`), `concat`, `coalesce`, `nullif`, `round`, `abs`,
`year`, `month`, `day`, `date_diff('day' | 'month' | 'year', a, b)`, `if`,
`cast(a AS varchar | bigint | double | date | boolean)`), with a type
(`text`, `number`, `date`, `boolean`).
They are computed into silver when each cut is derived and versioned with
the mapping. A row whose field could not be derived (its inputs present) is
marked in `_not_derived` with the field's name, and the cut counts it in
the bell; never an empty value without a reason.

```yaml
derived:
  saldo_total:
    expr: "saldo_capital + saldo_intereses"
    type: number
```

They are written in the mapping, in the **Derived fields** section of the
mapping form and of the table's properties (**Derived fields** tab), or
with `PUT /quality/datasets/{dataset}/derived`; all need
`quality:ManageDatasets` on the dataset and are audited. The section adds,
changes and removes fields (name, type, expression and description); each
expression is checked by the server as it is written, and why it is
refused (a function not in the list, a field not mapped, where the
expression stops reading) shows under the field. **Preview** computes the
fields on the first rows of the newest cut in silver, through the SQL
console (needs `quality:QueryData`; personal data comes out masked as in
the console). **Show code** shows the `derived:` block as the mapping
holds it.

A field added or changed is written from the next cut on: earlier cuts
keep it empty (silver is not rewritten). To have it in an earlier cut, run
that cut again.

## 5. Publish and first cut

Each published dataset of the source with its latest cut. Publishing a
map opens the first cut.

A cut opened by a person (**Run now**, publishing) keeps that request's
id: the cuts dialog shows it as **Reference**, with **Copy**, and so does a
failed cut's notification. A cut's failure reads the same in the cuts
dialog and in the bell: the step and class, the cause, **What to do** and
what the engine said.

From then on every load of a set is compared with what the set usually
brings: see [Load monitoring](../load-monitoring/) (the **Load monitoring**
link at the top of the page).

## How events work (for administrators)

- The lake (RustFS) has one webhook target to Quality, made at run time by
  the lake's adapter (no restart). It posts with the lake machine's
  certificate, which the master's internal entry point checks against the
  installation's CA, and a token only Quality and the lake know; Quality
  also refuses a revoked certificate. Undelivered events wait in a queue on
  the lake's data disk (`.qd-events`), which follows a DRBD switch or a
  move to pools.
- Each files source over a lake bucket adds a rule for its prefix on its
  bucket (objects created and removed), next to the bucket's other rules;
  its rule goes when the source is deleted or its location changes.
  Subscribing a prefix changes nothing in the bucket's objects.
- Quality takes only the bucket and the key from an event: what the object
  is (its ETag, size and time) and its first bytes it reads itself, with
  its read-only key for that prefix. The same event delivered twice is
  handled once. Listing is unchanged and stays the reconciliation; it no
  longer downloads every new file (a file's content is read when a cut
  converts it).
- Logs: `a file arrived (the lake's event)`, `a cut on a file's arrival
  queued`, `a cut opened on a file's arrival`, `the lake tells quality of
  this bucket's files`; a refused post logs `a file event refused: not the
  lake's` with why (`certificate`, `revoked`, `token`).
