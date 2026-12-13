---
title: "Tasks: sign in with the company directory (LDAP / Active Directory)"
description: "How to connect the platform to the organisation's directory so people sign in with their work account: the LDAP / Active Directory fields, the directory's CA, administrator groups, directory groups in the platform's groups, what happens when something changes in the directory, and the messages."
sidebar:
  label: Sign in with the directory (LDAP)
  order: 2.96
---

**Who does it:** an administrator: an account with the **Administrator**
role, or one with the `administrator` policy. Ask the directory team for
the connection details and a service account. **At the end** people sign
in with the e-mail and password of their work account, the platform gives
them the role and policies their directory groups call for, and local
accounts keep working.

The directory is the organisation's, over LDAP (Lightweight Directory
Access Protocol), such as Active Directory. There each account and group
is named by its DN (distinguished name), its full name, such as
`CN=QD-Stewards,OU=Groups,DC=company,DC=local`.

## How it decides who gets in

When someone types their e-mail and password on **Sign in**:

1. If that e-mail has an active local account, it signs in with the local
   password only; the directory is not asked.
2. If not, the platform looks the person up in the directory with the
   service account and the **User filter**, and the directory checks the
   password.
3. With the right password, the platform reads the person's groups: those
   they are a direct member of and, in Active Directory, the groups that
   contain those (nested groups) under the **Search base (DN)**.
4. If one of those groups is under **Administrator groups**, they sign in
   as **Administrator**. If not, they sign in as **User** only if one of
   their groups is among a platform group's **Directory groups**, and they
   get that group's policies. Otherwise they do not get in, and the sign-in
   page tells them why.

The first time, their account is created in the platform; at every
sign-in the directory sets its name, role and groups.

## To connect the directory

1. In **Settings** (the menu at the top right), choose **LDAP / Active
   Directory**.
2. Tick **Allow signing in with directory accounts**.
3. Under **Connection**:
   - **Server URL**: the domain controller, with `ldaps://` (port 636),
     which encrypts the connection, or with `ldap://` (port 389) and
     **StartTLS (ldap:// only)** ticked. With several controllers, use the
     domain's DNS name.
   - **Directory CA (PEM)**: the certificate of the CA that signed the
     controller's, usually the organisation's internal CA, as PEM
     (Base-64) text. With a CA here, the platform trusts only it for that
     connection; empty, it trusts the system's CAs.
   - **Do not verify the certificate (testing only)** accepts any
     certificate, even a fake one: someone on the network could read the
     passwords. Do not tick it in production.
   - **Timeout (seconds)**: how long to wait for the directory on each
     operation (connect, search, verify), 1 to 120; 5 is usually enough.
4. Under **Service account**, type the **Account DN** and **Password** of
   an account that may read the directory; a user without privileges is
   enough. The password is stored encrypted and never shown again; left
   empty, the saved one is kept. If it expires, nobody from the directory
   can sign in: have it set to never expire.
5. Under **Users and groups**:
   - **Search base (DN)**: where people are searched from, subfolders
     included. The domain root finds everyone; an OU narrows the search.
     Nested groups count only under this base.
   - **User filter**: how the person signing in is found. `{login}` is
     replaced by what the person types in the e-mail field, and the filter
     must find exactly one entry. The one it comes with finds an Active
     Directory user by UPN or `mail`. To require a group, add
     `(memberOf=<group DN>)`.
   - **Administrator groups**: the DNs of the groups whose members are
     **Administrator** here, one per line. Copy each DN exactly as **Test**
     (below) shows it.
6. Choose **Save**.

**You should see** _Saved. LDAP sign-in now uses these settings._ and,
at the top, who saved them and when.

![The LDAP / Active Directory page: directory sign-in allowed; the connection ldaps://10.80.0.1:636 with the directory's CA pasted and certificate verification on; the service account with its password saved; the search base, the user filter and the administrator group](../../../assets/guide/platform/ldap-settings-en.webp)

The note under **Administrator groups** reminds you that everyone else
signs in when in a group bound in **Users and access** (see below). If the
installation has the directory set in
the server's environment variables, the page says so; **Go back to
the environment variables** forgets what was saved here.

## To test the connection before saving

**Test the connection**, below the form, uses what is typed even if it is
not saved. It connects with the service account and, if you type a
person's e-mail, looks them up. It does not check any password.

1. Type a colleague's e-mail (or leave it empty to test only the service
   account).
2. Choose **Test**.

**You should see** _Connection OK. User found._, with their **DN**,
**Email**, **Name**, whether they are **Administrator** (_Yes_, or _No
(signs in when in a group bound in Users and access)_), and their groups.
Under **Groups (direct and nested)** the groups that contain theirs show
too: in the picture, the person is a member of `QD-Anidado`, which is
inside `QD-Stewards`. Without an e-mail, the message is _Connection and
service account OK._

![Test the connection with fabio@confiar.test: connection OK and user found, with their DN, e-mail, name, not administrator, and their groups QD-Anidado and QD-Stewards](../../../assets/guide/platform/ldap-test-en.webp)

## To let in people who are not administrators

Directory groups are bound to platform groups, which give the policies
([groups](../manage-access/#to-give-policies-to-several-people-groups)).

1. In **Settings**, choose **Users and access** and the **Groups** tab.
2. Choose **New group**, or **Edit** on an existing one.
3. Under **Directory groups**, type the DN of each directory group whose
   members join this group, one per line, exactly as **Test** shows it.
   Case does not matter.
4. Tick the **Policies** the group gives and choose **Save**.

**You should see** the group in the list with the DN under its name.
Each directory person who signs in shows under **People** marked
**LDAP**.

![The Groups tab: the stewards group, bound to the directory group QD-Stewards, with three people who came from the directory (marked LDAP), the quality:Steward policy and the In the directory, Edit and Delete buttons](../../../assets/guide/platform/ldap-groups-en.webp)

To see who in the directory is in the group, whether or not they have
signed in, choose **In the directory** on its row. The list is read from
the directory there and then, nested groups' members included, and says
of each person **Signed in** or **Not signed in yet**.

![The «stewards in the directory» dialog: 4 people in the directory, one not signed in yet; Carla, Fabio and Hugo signed in, Gina not yet](../../../assets/guide/platform/ldap-dir-en.webp)

## Directory accounts

Under **Users and access**, **Users** tab, a directory account has the
state **Directory (LDAP)** and, under **Access**, the platform groups it
came in through. The directory sets its name and role: **Edit** does not
change them. It can be **Deleted**; if the person signs in again, the
account is created again.

![The Users tab: the local administrator and three accounts in state Directory (LDAP), role User, access through the stewards group](../../../assets/guide/platform/ldap-users-en.webp)

- **A pending invitation.** If that e-mail was sent an invitation not yet
  activated, the first time the person signs in with the directory they
  take that account, with its policies and groups; the activation link
  stops working.
- **An active local account.** An e-mail that already has a local account
  with a password keeps signing in with the local password, never the
  directory's. Typing the directory's gives **Invalid email or
  password.**
- **Failed attempts.** A directory account is locked by failed attempts
  as a local one is.

## When something changes in the directory

Every 5 minutes the platform reads again from the directory every person
with an open session:

- If they are gone, disabled or expired, or no longer have a group that
  gives them access, their sessions are closed.
- If they joined or left an administrator group, or their groups changed,
  their role and groups are updated in their open sessions.
- If the directory does not answer, nothing changes: an outage signs
  nobody out.

Whoever supports the installation can change that interval with
`DIRECTORY_RECHECK_SECS` (in seconds; 0 turns it off). Turning **Allow
signing in with directory accounts** off lets only local accounts in, but
does not close sessions already open.

## Messages you may see

When the directory refuses someone who typed the right password, the
sign-in page says why:

![The Sign in page with the message «Your account is disabled in the directory. Ask IT to enable it.»](../../../assets/guide/platform/ldap-refused-en.webp)

![The Sign in page with the message «Your account has no access to Government Data. Ask an administrator for access.»](../../../assets/guide/platform/ldap-noaccess-en.webp)

| What you see                                                                                   | What it means and what to do                                                                                                                                 |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Your account is disabled in the directory. Ask IT to enable it.**                            | The account is disabled in the directory: the directory team enables it.                                                                                     |
| **Your directory account has expired. Ask IT to renew it.**                                    | The account has an end date and it has passed.                                                                                                               |
| **You must change your password before signing in: …**                                         | The directory demands a password change (or the password expired): the person changes it in Windows and tries again.                                        |
| **The directory does not let you sign in at this time or from here. …**                        | The directory limits their sign-in hours or workstations.                                                                                                    |
| **Your account has no access to Government Data. …**                                           | None of their groups is under **Administrator groups** or among a group's **Directory groups**: add the right group.                                        |
| **Invalid email or password.**                                                                 | The password is wrong, the account is locked in the directory, the filter finds no entry or more than one, or the e-mail belongs to a local account.        |
| **The directory is not responding. Please try again later.**                                   | The platform does not reach the directory within the **Timeout**: check the **Server URL**, the CA and the network.                                         |
| **Connection OK, but the filter did not find that user.**, when testing                        | Check the **User filter** and the **Search base (DN)**.                                                                                                      |
| **Directory sign-in is off (Settings → LDAP).**, under **In the directory**                    | Allow directory sign-in first.                                                                                                                               |
| **The directory could not be read.**, under **In the directory**                               | The directory did not answer the query: check the connection with **Test**.                                                                                  |
| **The directory (LDAP) sets this account's name and role.**                                    | A directory account: change them in the directory.                                                                                                           |

Every refusal by the directory lands in the server's log as a warning:
_the directory refused a sign-in with the right password_, with the DN
and the reason, or _directory user has no mapped group; refused_, also
with the DN and the reason (`directory_no_access`). How to search for them in Grafana is in [Logs and
alerts](../logs-and-alerts/).

## Where next

- [Sign in with an external provider (OAuth2 / OIDC)](../sign-in-with-oidc/):
  a **Continue with …** button on the sign-in page.
- [Manage users and access](../manage-access/): the groups and policies
  directory people get.
- [Mail, sign-in and updates](../administer-the-installation/): the rest
  of the settings.
