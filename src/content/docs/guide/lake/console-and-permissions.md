---
title: The lake console and its permissions
description: Who may open RustFS's console from the apps menu, what each permission shows there, and why a reader sees only the buckets' names and never their data.
sidebar:
  label: Console and permissions
---

**For** whoever gives people access. **At the end** you know which policy to
give for the lake console and what each person will see there.

## The console

RustFS has a web console of its own, the **lake console**. The installation shows it under
`/rustfs/console/` on the platform's address, opened from the apps menu as **Lake**,
inside the core's frame. The core's Traefik reaches it through the gate of
the lake machine, presenting the master's certificate
([Access to the lake](../access/)). People sign in to it with the core: the
menu entry starts that sign-in, and RustFS's own login page offers
**Login with Government Data** (RustFS's own label).

## The permissions

The module `lake-rustfs` declares two actions and two policies:

| Policy | Actions | In RustFS | What the person sees |
|---|---|---|---|
| `lake-rustfs:ConsoleUsers` | `lake-rustfs:UseConsole` | RustFS's `readonly` | The buckets' names, nothing in them |
| `lake-rustfs:Administrators` | `lake-rustfs:UseConsole`, `lake-rustfs:Administer` | RustFS's `consoleAdmin` | Everything: buckets, objects, users, settings |

A person with neither action gets no lake credentials and does not see the
menu entry. Give the policies in **Settings**, **Groups** or on the person
([Permissions](../../permissions/)).

## Why a reader sees no data

RustFS's `readonly` policy, in the version the installation runs, lets the
person list bucket names but not list or read any object. This is kept on
purpose: the lake's data is read **through Trino**, which filters it per
dataset and per person, personal data included
([Personal data and audit](../../personal-data-and-audit/)). The raw lake
would bypass every one of those filters. Whoever must read data does so in
Quality, Analytics or the query console, with their own permissions.

## Administrators

`lake-rustfs:Administrators` can do anything RustFS's console allows,
deleting objects of the warehouse included. What they cannot do:

- delete or shorten the locked versions in the backups bucket
  ([Buckets and stores](../buckets-and-stores/#the-backups-buckets-lock));
- keep using the console after losing the permission or signing out of the
  core: every request of the session is checked against the person's
  current state within seconds ([Access to the lake](../access/#a-persons-console-session)).

Give this policy to as few people as possible: a deletion in `qd-lake`
reaches a DRBD replica at once, and is undone only from a dump
([Backups and the lake](../backups-and-the-lake/)).

## Where the console is reached

The platform's Traefik reaches the console through the gate of the machine
that holds the lake, presenting the master's machine certificate. On a lake
on DRBD the route names the lake's own name, `qd-lake`, at the lake's
address (its own address when one is set, else the machine holding the
lake now): it follows a switch, a failover and the removal of the lake's
first machine. On a lake not on DRBD it is the main lake machine's gate
(the first machine of role **lake**, or the first **lake-replica** once no
**lake** machine is left). The agent writes the route again before each of
its rounds, every minute, so after a failover the console opens again
within about a minute.

:::note[Screenshot pending]
Not in this prototype: the lake console as a person with
`lake-rustfs:ConsoleUsers`, listing the buckets with no objects
(apps menu, **Lake**, the bucket list); and as an administrator.
:::
