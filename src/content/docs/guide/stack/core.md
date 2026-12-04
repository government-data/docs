---
title: The platform core
description: The core of Government Data, written in Rust with a SolidJS web app, that holds sign-in, permissions, audit, settings and the installation's machines, for every module.
sidebar:
  label: Platform core
---

**Module:** `core`. Every installation has it; every other module requires
it.

## What it does

The core is the base of the Government Data platform: **Settings**, in the
apps menu. It owns no business data of its own; it holds what every
module shares:

- **sign-in** for every module (see [Identity](../identity/));
- **permissions**: one set of policies for the whole platform. Each module
  declares its own permissions in its manifest, and asks the core what a
  person holds before it acts;
- **audit**: who did what, when and on what, including every view of
  personal data, in one chain the modules write to;
- **settings** shared by every module, such as the domain, mail and the
  time zone;
- **machines**: which servers belong to the installation, and their
  certificates (see [Mutual TLS](../mtls/));
- **the modules installed**: what each one provides, its apps-menu entry,
  and its events.

Modules share no code with the core. They meet it at run time only, through
its APIs: a module calls them with its own machine client, over the
internal entry point, with a certificate of the installation. Data quality
itself is the [Quality Data module](../quality/).

## How it is built

- The **server** is written in Rust. It serves the people's HTTP API and
  the internal API that modules and machines call.
- The **web app** is a single-page application written in SolidJS and
  built with Vite, served as static files by nginx. It is the shell every
  module's web opens in.
- A **node agent**, from the same image, keeps the server's machine
  certificate renewed.

## How it talks to the rest

| With                    | How                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------- |
| People                  | HTTPS through [Traefik](../traefik/), with a session after signing in                   |
| Modules, machines       | HTTPS on Traefik's internal entry point, each side with a certificate of the installation, and a token of the module's machine client |
| [PostgreSQL](../postgresql/) | SQL over TLS, the server's certificate checked                                     |
| The lake                | Through the lake module's admin service, for the installation's warehouse and each module's access |

## Where its data lives

- **PostgreSQL**: accounts, policies, settings, the audit log and the
  machines.
- **Files beside the module**: the installation's certificate authority
  and the secrets the containers read, never in the database or in an
  environment variable.

Both are backed up, and the backup checked, before every update.
