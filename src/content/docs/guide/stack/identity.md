---
title: Identity and sign-in (OpenID Connect)
description: The core is the installation's identity provider, over OpenID Connect, for people and for every module; it can delegate to the company directory or an external provider.
sidebar:
  label: Identity (OpenID Connect)
---

**Module:** `core`.

## What it does

People sign in **once, at the core**, and enter every module with that
session. The core is an identity provider that speaks **OpenID Connect**
(OIDC), the standard sign-in protocol built on OAuth 2.0. Every module
with screens of its own, such as Grafana or Superset, is a client of it:
it sends the person to the core to sign in and gets back who they are and
what roles they have there.

The accounts are the core's. A person can sign in with:

- a **local account** and its password;
- the organisation's **directory**, over LDAP, such as Active Directory;
- an **external provider** that speaks OIDC, such as Microsoft Entra ID or
  Google, linked to an existing account.

Setting these up is described in [Sign in with the company directory
(LDAP)](../../sign-in-with-ldap/) and [Sign in with an external provider
(OIDC)](../../sign-in-with-oidc/).

## Permissions travel with the person

- A module with its own sign-in gets the person's roles in its tokens,
  computed from the platform's policies, for example whether a person is
  a viewer or an administrator in Grafana.
- When one module calls another **on behalf of a person**, the call
  carries that person: it is allowed only if both the person and the
  calling module may do it.
- Machines and services that call the core on their own get short-lived
  tokens of their own, limited to what their module declares it uses.
- A quality job gets a token that is valid for **that job only**, which
  [Trino](../trino/) checks before it runs the job's statements.

## Limits on signing in

Behind a company's NAT a whole office reaches the installation from one
address, so the limits are sized for that: one person's password is
protected by the limits on their account, not on the office's address.
Every limit counts over one minute (`LOGIN_RATE_LIMIT_WINDOW_SECS`, 60) and
answers `429 Too many attempts` with a `Retry-After` header saying how many
seconds to wait.

| What                                          | Limit                                   | Variable in the core's `.env`        |
| --------------------------------------------- | --------------------------------------- | ------------------------------------ |
| Sign-ins from one address                     | 300 a minute                            | `LOGIN_RATE_LIMIT_IP_MAX_REQUESTS`   |
| Sign-ins to one account (e-mail)              | 10 a minute                             | `LOGIN_RATE_LIMIT_MAX_REQUESTS`      |
| Uses of one activation or password-reset link | 10 a minute                             | `LINK_RATE_LIMIT_MAX_REQUESTS`       |
| Password-reset e-mails asked for one address  | 10 a minute                             | `LINK_RATE_LIMIT_MAX_REQUESTS`       |
| Activation and reset links from one address   | 300 a minute, counted apart from sign-ins | `LOGIN_RATE_LIMIT_IP_MAX_REQUESTS` |
| An account after wrong passwords              | locked after 5, from 1 minute doubling up to 1 hour | `ADMIN_LOCKOUT_MAX_ATTEMPTS`, `ADMIN_LOCKOUT_BASE_SECONDS`, `ADMIN_LOCKOUT_MAX_SECONDS` |
| An address after wrong passwords in a row     | locked after 50 with no sign-in between, same delays | `ADMIN_LOCKOUT_IP_MAX_ATTEMPTS` |

So the owners of records a campaign invites can activate their accounts and sign in
from the same office at once. The address is the client's as
[Traefik](../traefik/) sees it: Traefik drops any `X-Forwarded-For` a
client sends and writes the real one. With mail set up, a locked
account receives an e-mail saying so.

## How it talks to the rest

| With             | How                                                                         |
| ---------------- | --------------------------------------------------------------------------- |
| People           | The sign-in pages, through [Traefik](../traefik/), over HTTPS               |
| Modules          | OpenID Connect and OAuth 2.0: sign-in, tokens, and token exchange on behalf of a person |
| Directory        | LDAP, with a service account that may read it                               |
| External provider | OpenID Connect, with the client registered at the provider                 |

## Where its data lives

Accounts, groups, policies, linked providers and module clients are in the
core's database, [PostgreSQL](../postgresql/). Passwords are kept only as
salted hashes. Every sign-in and sign-out, and every change to access, is
written to the audit log.
