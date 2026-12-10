---
title: "Tasks: mail, sign-in and updates"
description: The rest of Settings for whoever runs the installation, outgoing mail, signing in with the company directory or an external provider, updates, and adding and approving a machine.
sidebar:
  label: Mail, sign-in and updates
  order: 2.95
---

**Who does this:** an administrator: an account with the role
**Administrator**, or one with the `administrator` policy. Each card under
**Settings** (the menu at the top right) shows only to whoever may use it.
Accounts, groups and policies are in [Manage users and
access](../manage-access/).

## To set up outgoing mail

Quality Data sends by e-mail the links that activate accounts and recover
passwords, and its notices. The installation has no mail server of its
own: it uses your organisation's. Without it, no account can be created.

1. In **Settings**, choose **Outgoing mail**. The card says **Not
   configured** until it is set up.
2. Turn on **Send mail** and pick the **Mail provider**: **Office 365
   (Microsoft Graph)** or **SMTP server**, the standard mail protocol.
3. Fill in the fields; each has its help.
4. Under **Send a test email**, choose **Send test**: it uses what is in
   the form, even unsaved.
5. Choose **Save**.

**You should see** _Saved. Outgoing mail is on._, the card saying **On**,
and the test message in your inbox. Under **Password recovery**, **The link
expires in (minutes)** sets how long a recovery link works, from 5 minutes
to a day. With mail off, Quality Data sends nothing, no account can be
created, and **Forgot your password?** says recovery is not available.

## To let people sign in with the company directory

People can sign in with the account they use at work, through the
organisation's directory, over LDAP (Lightweight Directory Access
Protocol), such as Active Directory. Local accounts keep working. The
directory names each account and group by its DN (distinguished name), its
full name there.

1. In **Settings**, choose **LDAP / Active Directory**.
2. Tick **Allow signing in with directory accounts**.
3. Under **Connection**, type the **Server URL**; under **Service
   account**, the **Account DN** and **Password** of an account that may
   read the directory; under **Users and groups**, the **Search base
   (DN)** and the **User filter**. Each field has its help; ask your
   directory's administrator for the values.
4. Under **Administrator groups**, list the directory groups whose members
   are Administrators here, one per line.
5. Under **Test the connection**, type a colleague's e-mail and choose
   **Test**: it shows their **Email**, **Name**, whether they are
   **Administrator**, and their **Direct groups**, without checking any
   password.
6. Choose **Save**.

**You should see** _Saved. LDAP sign-in now uses these settings._

Who can then sign in with the directory:

- Members of an **Administrator groups** group, as Administrators.
- Members of a directory group listed under a group's **Directory groups**
  ([groups](../manage-access/#to-give-policies-to-several-people-groups)),
  as users with that group's policies. Copy each group's DN exactly as
  **Test** shows it under **Direct groups**; groups inside groups do not
  count.
- Nobody else: they get **Invalid email or password.**, as with a wrong
  password.

The note under **Administrator groups** still says that only
administrators sign in with the directory: the groups' **Directory groups**
let other people in too. A directory account shows **Directory (LDAP)**
under **Users**; the directory sets its name and role at every sign-in. An
e-mail that already has a local account keeps signing in with its local
password.

## To let people sign in with Microsoft, Google or another provider

A **Continue with …** button on the sign-in page can send people to an
external provider that speaks OIDC (OpenID Connect).

1. In **Settings**, choose **OAuth2 / OIDC**.
2. Under **Add provider**, choose **+ Microsoft Entra ID** (type your
   organisation's tenant ID in the box first), **+ Google** or **+ Another
   OIDC provider**.
3. Copy the **Redirect URL (register it at the provider)** into the
   provider's application settings, and copy from there the **Client ID**
   and the **Client secret**.
4. For another provider, type its **Issuer** and choose **Discover
   endpoints**.
5. Choose **Save providers**.

**You should see** _Saved. 1 provider active on the sign-in page._ and,
on **Sign in**, a **Continue with …** button. A person gets in only if
they already have an account with that e-mail (when the provider vouches
for it), or once they link the provider under **Settings**, **My account**,
**Linked accounts**, **Link**.

## To install updates

In **Settings**, choose **Updates**: the **Installed version**, its
**Status**, any **New version** with **What's new**, and the **History**.
Before installing, Quality Data waits for running jobs, backs up its
database and, if the new version does not start, goes back to the previous
one by itself. It restarts only the parts that changed; when the version
changes a part that runs on a joined machine (the lake, a Trino worker),
it is not installed until that machine runs it healthy, and if it cannot,
it goes back there too. While a part restarts, that part does not
respond. A version that moves PostgreSQL to a new major stops everything
while the agent moves the data and checks it, minutes per gigabyte (see
[A new PostgreSQL major](../stack/agent/#a-new-postgresql-major)). If **Updates** says
_It failed and could not go back_, Quality Data is stopped: tell whoever
supports your installation, who fixes the cause and runs
[`qd restore`](../stack/agent/#qd-restore-backup) on the server.

When the publisher **withdrew** the installed version, or its **support**
ended, **Updates** says so under **Support**, with the reason and the
version to update to, and a notice above every screen reminds
administrators; update as soon as you can. A version marked **urgent**
installs by itself without waiting for the window in **Automatic** mode;
with **With approval** or **Manual**, install it yourself (see [Withdrawn,
unsupported and urgent versions](../stack/agent/#withdrawn-unsupported-and-urgent-versions)).

- **Now:** choose **Update now**, read the dialog and choose **Update**.
  **You should see** _Request sent: it starts in less than a minute_, and
  the progress on every screen.
- **When it updates:** choose **With approval** (each version waits for
  **Update now**), **Automatic** (it installs by itself on the **Days**,
  between **From** and **To**, when no jobs are running) or **Manual** (it
  is installed on the server), set **Wait for jobs to finish for up to
  (min)**, and choose **Save**. **You should see** _Policy saved_.

## To add a machine

In **Settings**, **Machines**, choose **Add a machine** and pick the
**Role**. The list holds the roles the installed modules declare, such as
**lake** (the lake's server, from the lake module) and **trino-worker** (a
Trino worker, from the query module); with no such module installed it is
empty and there is nothing to join yet. A lake pool's servers are added in
**Settings**, **Lake**, below. Choose **Get the command**. **You should
see** the command with **Copy**, and until when it works: an hour, once. It
is shown only this once; copy it before **I have copied it, close**, or ask
for a new one. Whoever supports your installation runs it as root on the
new server, which then shows in the list as **Pending approval**. When
there is no installation command for the role, you get the token alone,
and the panel says why.

The command also sets up the machine to send its metrics to your
installation's observability server, which Grafana shows. It looks up that
server's address in DNS when it runs: if the address cannot be found it
stops, changing nothing, and if the address changes later, get a new
command and run it again.

## To keep the main lake's admin keys

When whoever supports your installation brings the lake's stack up, it
makes the main lake's admin user and shows, once, on that server's
terminal, an **access key** (`qd-platform-admin`) and a **secret** (64 hex
digits), marked _SHOWN ONLY THIS ONCE_. They are written to no file and
never shown again, so they pass them to you right away. In **Settings**,
**Lake**, under **The main lake's admin user**, paste them in **Access
key** and **Secret** and choose **Keep the keys**. **You should see** _The
main lake's admin keys are kept._ and the access key and when it was
pasted. Above it, **The main lake** says whether Quality Data reaches the
lake with those keys: **You should see** that it answers with the kept
keys, and how many of its drives are online and offline. Nothing is
changed on the lake.

## To add a pool to the lake

The lake keeps its data on its machines' drives: each lake server formats
its empty data disks when it joins and gives them to the lake. The lake's
first machine is its **main** pool; it grows by adding pools beside it, of
new lake servers with the same number of drives each. A pool can be added
only once the main machine has joined with two drives or more.

In **Settings**, **Lake**, under **The lake's pools**, choose **Add a
pool**. In **Pool name** type a name (lowercase letters, digits and
hyphens; not `main`; it is kept for good), and in **Machines** the names
the new servers will have, separated by commas. A pool of one machine
needs two drives or more; several machines take one name with consecutive
numbers, as `lake-3, lake-4`. Choose **Get the commands**. **You should
see** one command per machine, each shown once and working once, until the
time it says; copy each before **I have copied it, close**. Whoever
supports your installation runs each command as root on the server of that
name. Each machine then waits for approval in **Settings**, **Machines**;
the pool joins the lake once all of its machines are approved, and every
lake machine restarts with it within a minute.

Until then the table shows the pool as waiting, and why: for its machines
(choose **Join commands** for new commands for the machines not joined
yet), for an earlier pool, or because its machines' drives differ. Once in
the lake, **You should see** _In the lake_, its drives and its space as the
lake measures it (raw, before the copies the lake keeps of each object).

## To take a pool out of the lake

A pool other than the main one can be taken out, its data kept: the lake
moves every object of the pool onto the other pools while it keeps
serving. The other pools need room for it.

1. In **Settings**, **Lake**, under **The lake's pools**, choose
   **Decommission** on the pool's row and confirm. **You should see**
   _The decommission of … started._ and, while it runs, how many objects
   and bytes have moved; the page asks the lake again every 10 seconds.
   **Cancel decommission** stops it: the pool serves again, and what moved
   stays where it went. If it fails, start it again or cancel it.
2. When the row says _Decommission complete_, choose **Remove from the
   lake** and confirm. This cannot be undone. **You should see** _… is out
   of the lake._ Within a minute every other lake machine restarts without
   the pool, and the pool's own machines stop the lake and wait.
3. In **Settings**, **Machines**, retire the pool's machines. A machine of
   a pool still in the lake is not retired: its pool is taken out first.

The main pool is not taken out here. Every change is in the audit log, as
`lake:pool:decommission`, `lake:pool:decommission-canceled` and
`lake:pool:removed` on `lake/pool:<name>`.

> A lake whose machines joined with their disk under DRBD (core decision
> 0109, how a lake machine joins from this version on) has no bucket
> replication and no replica keys to paste:
> **Settings**, **Lake** shows **The lake's copies** instead, see
> [The lake's copies](../lake-copies/). The two sections below are for an
> older lake whose replica is a lake of its own.

## To keep the lake replica's admin keys

When the **lake-replica** command starts the replica, it makes the lake's
admin user and shows, once, on that server's terminal, an **access key**
(`qd-platform-admin`) and a **secret** (64 hex digits), marked _SHOWN ONLY
THIS ONCE_. They are written to no file and the command never shows them
again, so whoever runs it passes them to you right away. In **Settings**,
**Lake**, paste them in **Access key** and **Secret** and choose **Keep the
keys**. **You should see** _The replica's admin keys are kept._ and, above
the form, the access key and when it was pasted. The secret is not shown
again, here or anywhere; pasting the keys again replaces them.

Above the form, **The replica** says whether Quality Data reaches the
replica with those keys: once the replica is approved in **Machines** and
the keys are kept, **You should see** the replica's name, that it answers
with the kept keys, and how many of its drives are online and offline.
Choose **Ask again** to ask it now. Nothing is changed on the replica.

## To see the lake's replication

Once the main lake's admin keys are kept, Quality Data makes the
installation's warehouse on the main lake when it is missing, before any
replica is there. Once the replica's are kept too and the replica is
approved, it configures the main lake to copy the warehouse into the
replica, where each object is kept for 30 days and no one, not even an
administrator, can delete it or shorten that; the main lake's old versions
are removed after 7 days. It does so when keys are kept and every hour, and
changes nothing when all is already in place. In **Settings**, **Lake**,
**The replication** says whether it is ready and lists each warehouse:
**You should see** _Configured since_ and a date for each. Until the replica
and its keys are there, a warehouse shows _Made on the main lake; its
replication waits for the replica and its keys_. Choose **Ask again** to
read it now.

## To approve a machine

The machines that do the heavy work join the installation from their own
server, which whoever supports your installation sets up with the command
above. In **Settings**, **Machines** lists them. A new one shows **Pending approval** and takes
no work until you choose **Approve**. Once approved, the machine gets its
role's files from its module and starts its role's services by itself,
within about a minute. **Drain** lets one finish what it has
and take nothing new; **Retire** takes it out for good, after a
confirmation.

## Problems

| What you see                                                                                  | What it means and what to do                                                                                                                          |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| No card for mail, directory or external sign-in under **Settings**                            | Your policies do not allow configuring them.                                                                                                          |
| **Connection OK, but the filter did not find that user.**                                     | Check the **User filter** and the **Search base (DN)**.                                                                                               |
| A directory colleague gets **Invalid email or password.** with the right password             | None of their direct groups is an **Administrator groups** group or in a group's **Directory groups**.                                                |
| **The directory is not responding. Please try again later.**, on **Sign in**                  | Quality Data cannot reach the directory: check the **Server URL** and the network.                                                                    |
| **Signing in with the provider did not work. …**                                              | Usually no account has that e-mail: the person signs in with a password and links the provider.                                                       |
| **Updates** says **No service** or **Not responding**                                         | The update service on the server is not running. Tell whoever supports your installation.                                                             |
| **Updates** says **This installation is not updated from here …**                             | It is updated another way: ask whoever supports your installation.                                                                                    |
| **This installation has no certificate authority yet: no machine can join.**, in **Machines** | Machines cannot join yet. Ask whoever supports your installation.                                                                                     |
| **The lake cannot take a pool yet …**, on **Add a pool**                                      | The lake's first machine joined with one drive. A lake of one drive grows only by copying it into a new lake: ask whoever supports your installation. |
| **This machine is a node of a lake pool that is still in the lake …**, on **Retire**          | Take its pool out first: decommission it and remove it from the lake, in **Settings**, **Lake**.                                                      |
| **The lake refused it: …**, under **The lake's pools**                                        | The lake said why: for example, the pool is already being decommissioned, or the other pools lack room.                                               |
| **The secret is the 64 hex digits join.sh showed …**, under **Secret**                        | Paste the whole secret, as shown, with no other characters.                                                                                           |
| The replica's admin keys were lost before they were pasted                                    | The command does not show them again. Ask whoever supports your installation.                                                                         |
| **… refuses the kept keys …**, under **The replica**                                          | The keys pasted are not the replica's: paste again the ones its command showed.                                                                       |
| **… could not be reached: …**, under **The replica**                                          | Quality Data cannot reach the replica's server. Tell whoever supports your installation what it says.                                                 |
| **More than one replica is approved …**, under **The replica**                                | Retire in **Machines** the machines that are not the replica.                                                                                         |
| **The main lake refuses the kept keys …**, under **The main lake**                            | The keys pasted are not the main lake's: paste again the ones shown when its stack was brought up.                                                    |
| **The main lake could not be reached …**, under **The main lake**                             | Quality Data cannot reach the lake. Tell whoever supports your installation what it says.                                                             |
| **This installation reaches no lake …**, under **The main lake**                              | Tell whoever supports your installation.                                                                                                              |
| **Failed at …**, under **The replication**                                                    | The step named was refused or not reached. It is tried again every hour; tell whoever supports your installation what it says if it stays.            |

## Where next

- [Manage users and access](../manage-access/) and [Personal data and the
  audit trail](../personal-data-and-audit/).
- [Getting started: administrator](../start-admin/): installing the
  product.
