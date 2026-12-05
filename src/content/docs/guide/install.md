---
title: Install Government Data
description: The installer that puts Government Data on an organisation's server, what the server needs, and the command that runs it.
sidebar:
  label: Install
---

**For** whoever supports an installation and puts it on the organisation's
server. The installer sets up the platform's core and the agent, which
then installs every module of the version, Quality Data among them. **At
the end** the platform runs on the server and its first administrator has
a link to choose their password.

## Before you start

- A Linux server (Ubuntu, Debian, Red Hat Enterprise Linux or a derivative)
  with Docker and its Compose plugin, ports 80 and 443 free, and access as
  root (`sudo`) for whoever installs it.
- Access from the server to the internet over HTTPS, the secure web
  protocol: the server downloads its versions and updates from there.
  Nothing on the internet connects to the server.
- The name people will type to reach the product, such as
  `data.example.org`, pointing to the server on your network.

## Run the installer

The Government Data installer runs on the server, as root. It checks the server, registers it with its certificate
(the only way the server proves who it is when it downloads a version),
downloads the version to install, checks its signature, generates the
installation's passwords, starts the platform and makes it start with the
server. Running it again does only what is missing and keeps the data and
the passwords.

The command, run as root in the folder holding the installer, the agent
and the index key that come with the installation:

```sh
sudo ./install.sh --code CODE \
  --index-key index-key.pem \
  --machine-name qd-master.example.org \
  --agent ./quality-data-agent \
  --admin-email admin@example.org \
  --timezone America/Bogota \
  --install-docker
```

- `--code` is the installation's code: it is generated automatically
  when the installation is created and stays tied to it, so there is
  nothing to ask for. It carries the installation's identifier and the address people type (`--domain`). It
  is not a secret.
- `--admin-email` creates the first administrator with that address and
  prints, in that terminal only, its one-time link to choose the password;
  `--timezone` sets the platform's time zone (an IANA name, such
  as `America/Bogota` or `UTC`); `--install-docker` installs Docker on
  Ubuntu 24.04 or 22.04 or Debian 12 when the server has none. All three
  are optional.
- The first run stops with exit code 10 and prints the server's
  certificate request. You sign it on your
  machine (`qsdk sign-enrolment`) and run the same command again
  with `--certificate certificate.pem` added.

Two names and an address go in the installer, and it checks them:

- **The address people type** (`--domain`), such as `data.example.org`.
- **The server's own machine name** (`--machine-name`), the name the
  installation's other machines reach it by. It must not be the address
  people type: the installer refuses the two being equal.
- **The server's address** on the network the joined machines reach it
  by (`--address`). Left out, the installer keeps the one it had or takes
  the address of the server's default route, and says which.

Running the installer again with a changed setting recreates only the
core's services that read it and restarts the agent, so the change applies
at once.

## Once installed

`sudo qd doctor` checks what the installation needs and says how to put
right whatever fails; `sudo qd status` shows the installed version and its
modules. Every command of the agent is in [The agent
(qd)](../stack/agent/#its-commands).

## What you hand over

The address people type and the first administrator's one-time link to
choose their password, with their e-mail; and, if the browser warns about
the site's certificate, which certificate to trust on the computers that
will open the platform. From there the administrator follows [Getting
started: administrator](../start-admin/).
