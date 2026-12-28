---
title: "Tasks: connect a source"
description: Which databases Quality reads, what to ask your database administrator, and how to add, check, edit and remove a source.
sidebar:
  label: Connect a source
  order: 2.1
---

**Who does this:** a data steward, with the `quality:Steward` policy. Anyone
with `quality:Analyst` or `quality:Auditor` sees the sources and their tables but
cannot change them. The first time through is in
[Getting started: data steward](../start-steward/#1-add-the-source); this
page is the fuller account.

## Which databases can be connected

Today a source can be a **PostgreSQL**, **MySQL** or **SQL Server**
database, or **files** (CSV, TXT or Excel): see [Files as a source](#files-as-a-source).

The **Engine** list in the form also shows `oracle` and `openedge`. They are
not ready yet: a source of either kind cannot be read today.

## What to ask your database administrator

- The **server**'s name or address, and its **port** if it is not the usual
  one (5432 for PostgreSQL, 3306 for MySQL, 1433 for SQL Server).
- The **database** name.
- A **user and password** that can read the tables you want to measure. Ask
  for a read-only user: Quality never writes, but a user that cannot
  write makes that certain.
- That the database accepts connections from the servers Quality runs
  on, including its workers, which are the ones that connect.
- For SQL Server, any extra connection settings the server needs, such as
  how to encrypt the connection; they go in **Options**.

Each cut reads the whole table it measures, so a large table means a
heavier read: agree with the administrator on a quiet hour for scheduled
cuts.

## What Quality does with a source

It **reads**, and only when asked:

- the list of schemas, tables and columns, with their types, when the
  source is saved and each time someone lists it again;
- a sample of a table when it is mapped, of which it keeps counts, never
  values;
- the whole table at each cut, copied into its own store, the lake;
- a page of records when someone opens a table's **Records**.

![Quality's explorer: the sqlserver source's server with its databases DMTransaccional and DMBdAgencias, the dbo schema and its mapped tables](../../../assets/guide/quality/q-explorer-en.webp)

It **never** writes, changes or deletes anything in the source. Removing a
source or a dataset in Quality leaves the database as it was.

## How credentials are kept

The user and password are stored sealed (encrypted) in Quality's own
database. Nobody sees them again, not even an administrator: editing the
source shows them empty. They never appear in logs or notices. A worker
receives them only for the job that needs them.

When you change the password, the previous one is kept as well: if the
source still refuses the new one, a cut tries the previous one. This lets
your database administrator change the password without stopping the
cuts for a moment. Every change of credentials is recorded in the
audit trail, never their value.

## To add a source

1. In the **Explorer**, in the side bar, choose **+** beside **Sources**
   (**New source**).
2. Type a **Name**: lowercase letters, digits and `_`, starting with a
   letter, such as `customers_db`. It cannot be changed later.
3. In **Engine**, pick the entry that starts with `postgres`, `mysql` or
   `sqlserver`.
4. Fill in **Server**, **Database**, **User** and **Password**, and
   **Port** if it is not the usual one. Fields marked `*` are required; the
   form lists those still missing.
5. Choose **Save**.

**You should see** the source in the Explorer, under **Sources**. Open it:
Quality connects at once and lists its tables. The source shows its
database, then its schemas and tables, and a line that says how many tables
it read and when.

## To check the connection

There is no separate test button: listing the tables is the test. Open the
source in the Explorer and choose **List again**. The line under the source
goes through **Connecting to the source…**, **Reviewing its schemas…**,
**Reading the columns…** and **Loading the tables…**, then says how many
tables it read and when.

If the listing cannot connect, it tries again by itself, three times in all,
and says so (_Retrying, attempt 2 of 3…_). After the last attempt it shows
the reason: see [Problems](#problems).

Open a table to see its columns and their types. A table no dataset reads
yet is marked **not read**, and one that has disappeared from the source,
**gone**. To find a table among many, type part of its name in **Filter by
schema, table or column**.

## To look at a table's records

Choose **Records** beside a table. Pick what to **Read** (the first or last
1,000, or all of them 1,000 at a time) and, if you want, a column to
**Order by**, then **Read**. The records come straight from the source, as
they are now, every value masked. With permission to see personal data,
**Show values** shows them whole with a purpose and, if you want, a
reference, and each page shown is recorded in the audit trail ([To show
values whole](../personal-data-and-audit/#to-show-values-whole)).

## To edit a source

1. Open the source in the Explorer and choose **Edit**.
2. Change what you need. The user and password show empty with **Stored:
   leave it empty to keep it.**: leave them empty to keep them, or type new
   ones.
3. Choose **Save**.

Quality lists the tables again with the new settings. The next cuts of
every dataset that reads the source use them.

## To remove a source

1. Open the source in the Explorer and choose **Delete**.
2. In **Delete the source …**, read the warning and choose **Delete**.

The source and its credentials, the previous version too, are gone. A
source cannot be removed while a dataset reads it: remove those datasets
first, as [Map a table into a dataset](../map-a-table/#to-remove-a-dataset)
explains, or keep the source.

## Files as a source

A source with the engine **Files** reads delimited text files (CSV or
TXT) and workbooks (Excel `.xlsx` and `.xls`, OpenDocument `.ods`): see
[Workbooks](#workbooks). Under **Where the files are** it says where they come from:

- **Uploaded to the platform**: people (or a service account, by `PUT`)
  upload them on the source's page (**Files, sets and tables**). They are kept in the
  platform's lake, in the source's own folder.
- **A data bucket of the lake**: the files are read where they are, in a
  bucket of the platform's lake that an administrator marked as a data
  bucket (Settings → Lake → **Data buckets**). Choose the bucket and, if the
  files are in a folder, the **Prefix**. The files at that level and in its
  sub-folders (up to 5 levels) are read; a file's name keeps its folders
  (`serie/movimientos_2026-12-01.csv`).
- **An S3-compatible store**: the files are read where they are, in a bucket
  of another store. Write its **Endpoint**, **Region**, **Bucket**,
  **Prefix**, and an **Access key** and **Secret key** that may read and
  list that bucket (a read-only key is enough). The keys are kept
  encrypted and never shown again. **CA (PEM)** only if the store's
  certificate is signed by your own CA.

**Test connection** lists the prefix once and says how many files and
folders it found, or why it could not: access denied, no such bucket, store
not reached, certificate not trusted, or bucket not marked as a data bucket.
An object the platform does not take is not dropped silently: the last
listing shows it with its reason (not a file name, a folder deeper than 5
levels, or a format not read, such as Parquet, PDF, archives or images),
and says when the prefix held no file at all.

A files source has **no table to map until a layout is confirmed**: open
the source's page (**Files, sets and tables**, see
[A files source's page](../files-source/)), confirm the format of each set,
and its table appears in the explorer and in **Map a table**.

### Workbooks

An Excel or OpenDocument file is read **one sheet per series**: detection
lists the workbook's sheets, and the layout names the sheet and the **first
row** of the table (for a sheet with a title above it), with the header and
types guessed from its cells. Rows carry the sheet in `_sheet` beside the
file in `_file`. A sheet that is no longer in a later file fails the cut
(_sheet gone_); a formula cell saved without its value (a file written by a
program, not by Excel) is a reject, `formula_without_value`; date cells are
read as dates. Limits: 256 MiB per file, 20 million cells.

The platform **never writes into a bucket it reads**: nothing is uploaded
there, and deleting the source never deletes those files. Each cut lists
the prefix first: new and changed files are read (by their ETag, size and
time), a file no longer in the bucket is recorded as gone (its rows already
loaded stay; the files dialog says "no longer in the bucket"), and
**List now** on the source's page does the same at any moment. Over a lake
bucket there is no need to wait for a listing: the lake tells Quality as
each file arrives or is removed (see
[how Quality learns of new files](../files-source/#1-location)).

If the source's bucket is not marked as a data bucket yet (for example, a
configuration release declared it), the source **waits**: its files dialog
says so and its cuts wait until an administrator marks the bucket. They do
not fail.

### Rotating old files

Quality never deletes raw files by age. To rotate them, keep the files in a
data bucket and give that bucket a lifecycle rule in the lake console
(Settings → Lake shows each data bucket's rotation). Files **uploaded to the
platform** have no rotation: they are in the platform's own bucket, whose
rules the platform puts back every hour.

## Problems

| What you see                                                                          | What it means and what to do                                                                                                                                                                               |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No **+** beside **Sources**, and no **Edit** or **Delete**                            | Your policies do not let you manage sources. Ask your administrator for `quality:Steward`.                                                                                                                 |
| **The source did not accept the connection: check its server, port and credentials.** | The server could not be reached, or refused the user. Check the fields with **Edit**. If they are right, ask the database administrator whether the workers can reach the server and the user can sign in. |
| **The tables could not be read. Check the source's connection, and refresh.**         | The listing gave up after three attempts. Fix what the message before it says, then **List again**.                                                                                                        |
| **The source's catalog could not be read.** or **The listing could not finish.**      | The list of tables could not be read. Check with the database administrator that the user can see the schemas, then **List again**. If it persists, tell whoever supports your installation.               |
| **Its tables have not been read yet.**                                                | Nobody has listed the source. Choose **List again**.                                                                                                                                                       |
| **Only the first ones are shown: search for the one you need.**                       | The source has more tables than the Explorer shows. Type part of the name in the filter.                                                                                                                   |
| **The name is not valid.**, **The port is not valid.**, **… is missing.**             | The form refused a field. Fix it and save again.                                                                                                                                                           |
| A SQL Server source was saved, but a message says its catalog was not created         | Quality could not prepare the connection to it. Choose **Save** again to retry.                                                                                                                       |
| **It cannot be deleted: these datasets read it: …**                                   | Remove the datasets named, or keep the source.                                                                                                                                                             |
| On deleting, a message says the source's catalog was not dropped                      | Nothing was deleted. Try again.                                                                                                                                                                            |
| **Could not load. Try again.**, and the Explorer stays empty                          | The installation cannot measure data yet. Tell your administrator.                                                                                                                                         |

## Where next

[Map a table into a dataset](../map-a-table/), then
[Run and schedule cuts](../run-cuts/).
