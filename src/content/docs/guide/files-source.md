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
pattern (`ventas/ventas_{yyyymmdd}.csv`). Its format is confirmed once, on a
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

## 4. Tables

Each set is a table to map. Name the dataset and press **Map**: the set's
newest file is converted as a sample and profiled, and **Review and
publish** opens the map form (fields, key, how each cut loads its files).
If the location is not ready yet (its bucket's layers are still being
made), the page says so; press **Map** again in a moment.

## 5. Publish and first cut

Each published dataset of the source with its latest cut. Publishing a
map opens the first cut.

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
