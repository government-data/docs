---
title: The release origin and moving it
description: For whoever supports an installation or publishes its versions, where an installation takes its versions from (an S3 bucket at AWS or any S3-compatible service, or an HTTPS server, and any OCI registry), how a publisher moves that origin with a signed announcement, how installations follow it safely or are moved by hand and moved back, and the checklist for a change of the project's public domain.
sidebar:
  label: Release origin
---

**For** whoever supports an installation (a shell on its master) and
whoever publishes its versions. **At the end** you know where an
installation takes its versions from, how to move that place without
leaving an installation behind, and how to go back.

## What the origin is

An installation takes its versions from its **release origin**:

- the **store**, where the signed index (`index/<channel>.json` and its
  `.sig`), the modules' packages and the agents are, under one address
  (`url`):
  - `s3://bucket/prefix`: an S3 bucket, at AWS or at any S3-compatible
    service (`endpoint`), under an optional prefix;
  - `https://host/path`: any static HTTPS server or CDN serving the same
    tree as files;
- **how the agent reads it** (`auth`):
  - for `s3://`: `roles-anywhere` (the enrolment certificate traded with
    IAM Roles Anywhere for one-hour credentials), `access-key` (a key kept
    in a root-only file) or `none` (a public bucket);
  - for `https://`: `mtls` (the server asks for the enrolment certificate)
    or `none`;
- the **registry** where the images are (always pinned by digest), any OCI
  registry (`host[:port][/path]`), and how it is read (`registry_auth`):
  `ecr` (the role's account's Amazon ECR, the default with
  `roles-anywhere`), `basic` (a user and a password kept in a root-only
  file), `mtls` or `none` (anonymous);
- the **index public key**, pinned on the master at the install, that
  every index must verify with.

**Trust never depends on the transport.** Whatever the store and the
registry, the agent verifies the index's signature with the pinned key,
each package's SHA-256 as the signed index names it, and pulls images only
by digest. A store or registry that changes a byte is refused, as a wrong
key is.

They are in `/etc/government-data/agent.toml` (`[origin]`) and
`/etc/government-data/index-key.pem`; the secrets, when there are any, only in
`/etc/government-data/origin/` (`access-key`, `registry-password`, mode
0600), never in `agent.toml`, a log, the core or a report. A private CA the
store and registry are checked with goes in `ca_file`:

```toml
[origin]
url = "https://releases.example.org/government-data"
auth = "mtls"
registry = "registry.example.org:5000/government-data"
registry_auth = "basic"
registry_username = "puller"
ca_file = "/etc/government-data/origin/ca.pem"
```

An installation made before this form has `[aws]` (bucket, region and the
three Roles Anywhere names): it is read as `s3://bucket` with
`roles-anywhere` and the account's ECR, and stays as it is until a move or
`qd origin set` rewrites it as `[origin]`. The agent never prints an ARN, a
password or a key: it shows an origin by its address, how it is read, its
registry and the index key's fingerprint.

The installation's own web address (its domain) is not part of the origin:
it does not change when the origin moves.

## How an installation follows a move

1. The publisher announces the move in the **current** index (`qsdk origin
   move`, below). The announcement is signed with the rest of the index, by
   the key the installations already trust; it may carry the new origin's
   own key (a **key rotation**).
2. The agent reads it at its next index check (every hour, or at once with
   `qd update` or `qd check`) and notes it.
3. At its next round, while no update is under way (nothing prepared or
   prepared only), the agent **probes** the new origin: it reaches it as
   its `auth` says, reads the new index and verifies it with the announced
   key (or the pinned one), asks the new registry for a credential (for
   ECR, it must be the account the role names) and writes a report there
   (an HTTPS origin is read-only: no report).
4. Only if every step passed it **switches**: `agent.toml`, the pinned key
   and the index's sequence record are first copied to
   `/etc/government-data/origin/previous/`, then replaced, `agent.toml` last.
   A switch cut halfway (a power cut) is undone at the next start. It pulls
   the helper image from the new registry, sends its state to the core and
   restarts itself on the new origin.
5. If the probe fails, **nothing changes**: the installation keeps its
   origin, `qd status`, `qd doctor` and **Settings → Updates** say why, and
   it tries again every hour.

**Settings → Updates** shows the origin in use (**Release origin**), a
move announced and not taken yet, one that failed, and the last move.

Images already on the servers keep working after a move: running modules
are not touched, and going back to the previous version (a rollback)
uses the images already pulled. The joined machines do not pull an image
they already have. New images come from the new registry: the versions
published at the new origin name it.

## On the master: `qd origin`

```sh
sudo qd origin show
sudo qd origin check [--url s3://BUCKET[/PREFIX]|https://HOST[:PORT][/PATH]] \
  [--auth roles-anywhere|access-key|mtls|none] \
  [--registry HOST[:PORT][/PATH]|ecr] [--registry-auth ecr|basic|mtls|none] \
  [--registry-username USER] [--registry-password-file FILE] \
  [--region R] [--endpoint URL|none] [--access-key-file FILE] [--ca-file FILE|none] \
  [--trust-anchor-arn ARN --profile-arn ARN --role-arn ARN] [--index-key FILE] | --announced
sudo systemctl stop government-data-agent
sudo qd origin set   (the same options) | --announced
sudo qd origin revert
sudo systemctl start government-data-agent
```

- `show`: the origin in use, the last move, the one announced, the one
  that failed, and whether a previous origin is kept.
- `check`: the same probe the service runs, on the origin in use (no
  options), on the one announced (`--announced`), or on the one the options
  give (each option replaces its current value; `--index-key` is the new
  key, PEM; an `--auth` other than `roles-anywhere` drops the ARNs, an
  `https://` URL the region and endpoint; `--registry` without
  `--registry-auth` is anonymous). The secrets come from files
  (`--access-key-file`, TOML `access_key_id` and `secret_access_key`;
  `--registry-password-file`, its one line), never from the command line.
  Changes nothing.
- `set`: the probe, then the switch, for an administrator: when the
  publisher hands the new origin by other means, or to take an announced
  move now. `agent.toml` is written with `[origin]`; the secrets given are
  copied to `/etc/government-data/origin/` (0600) and the ones before kept
  with the previous origin. Refused while the service runs or an update is
  under way (its rollback pulls from the origin it began on).
- `revert`: back to the origin before the last switch (the one left is
  kept, so `revert` again goes forward). The service does not take again by
  itself an announced move you went back from (`set --announced` does).
  Refused while the service runs or an update is under way.

```console
$ sudo qd origin show
origin    https://releases.example.org/government-data, auth mtls, registry registry.example.org:5000/government-data (basic), index key 3f1c0a9b2d4e5f60
moved     announced at 2026-12-10T10:02:11Z, from s3://government-data-releases-123456789012 (in us-east-1), auth roles-anywhere, registry 123456789012.dkr.ecr.us-east-1.amazonaws.com (ecr), index key 9a8b7c6d5e4f3a2b
previous  kept (`qd origin revert` goes back to it)
```

Running `install.sh` again after a move keeps the moved origin (its
`[aws]` or `[origin]`, its secrets' files and the pinned key), whatever
options it is given.

## For the publisher: moving the origin

Before announcing:

1. **The new account's Roles Anywhere trusts the installations' enrolment
   CA**: a trust anchor with the same CA (and its CRL), a profile and an
   installation role that may read the new bucket's `index/`, `packages/`
   and `agents/`, write under `reports/<installation>/`, and pull from the
   new registry (`infra/aws` applied in the new account with the same CA).
2. **The versions are published at the new origin** with `qsdk publish`
   (its bucket, its KMS key, its registry: the images copied there by
   digest), at least the newest version of each channel and, better, every
   version still offered: `qd module add` takes the installed version's
   packages from the origin in use.
3. **The agents can follow**: an agent older than this feature ignores the
   announcement and keeps reading the old origin. Publish a version with the
   new agent first (the agents replace themselves with it) and let it reach
   the installations.

Then announce it in each channel:

```sh
qsdk origin move --channel stable --bucket OLD --region OLD_REGION --kms-key OLD_KEY \
  --to-bucket NEW --to-region NEW_REGION \
  --to-trust-anchor-arn ARN --to-profile-arn ARN --to-role-arn ARN \
  [--to-index-key new-index-key.pem] [--note "why, for the administrators"]
```

To an origin that is not AWS's (any S3-compatible service, an HTTPS server,
another registry), name it as `agent.toml` does:

```sh
qsdk origin move --channel stable --bucket OLD --region OLD_REGION --kms-key OLD_KEY \
  --to-url https://releases.example.org/government-data --to-auth mtls \
  --to-registry registry.example.org:5000/government-data --to-registry-auth basic \
  --to-registry-username puller [--to-index-key new-index-key.pem] \
  [--probe-from dir:/srv/releases/government-data] [--note "…"]
```

A move of AWS's own form (an `s3://` bucket without a prefix, Roles
Anywhere, the account's ECR) is written in the index as before, and every
agent that follows moves reads it. Any other is written in a field of its
own that agents older than this form ignore: publish a version with the
new agent first and let it reach the installations before announcing. The
announcement carries no secret: the installations' administrators put
the new origin's access key or registry password with `qd origin set`, or
the server already holds them. An HTTPS origin with a private CA needs
`ca_file` already in the installations' `agent.toml` (it is kept across a
move).

It reads the new origin's index with your credentials first and refuses an
announcement no installation could follow (no index there, or one that
does not verify with the announced key); it names the versions offered at
the old origin and missing at the new one. `--skip-probe` when your
credentials do not reach the new bucket. `qsdk publish` at the old origin
keeps the announcement; `qsdk origin cancel` takes it back (installations
that moved stay where they went: `qd origin revert` there).

**Keep the old origin serving** until every installation has moved: the
reports at the new origin (`reports/<installation>/`, a `check` report
from each probe) say which ones did; an HTTPS origin takes no report, so
ask the installations (`qd origin show`, **Settings → Updates**). Then
retire it.

## For the publisher: an origin that is not AWS's

`qsdk publish`, `withdraw`, `support` and `origin move|cancel` write the
store as `--to` names it:

- `--to s3://BUCKET/PREFIX`: AWS's S3 (the environment's credentials), or
  any S3-compatible service with `--endpoint URL` (path style; its key in
  `QSDK_STORE_ACCESS_KEY_ID` and `QSDK_STORE_SECRET_ACCESS_KEY`);
- `--to dir:PATH`: a directory tree laid out as the bucket is, which any
  static HTTPS server or CDN then serves as it is (files only, no listing
  needed). Reports are not kept there.

The images go to the registry first. ECR as before; any other OCI
registry with `qsdk push-images --registry HOST[:PORT][/PATH] IMAGE…`
(its login in `QSDK_REGISTRY_USER` and `QSDK_REGISTRY_PASSWORD`, given to
Docker on its standard input), which prints each image pinned by the
digest the registry answered, as the version's file names it. `qsdk
publish --registry HOST[:PORT][/PATH]` then checks every image of the
version there by digest (`--registry-ca FILE` for a private CA) before it
signs the index, and the scan reads them from there. The index is still
signed by the KMS key.

A joined machine pulls its role's images with the credential the master
hands it: `ecr` and `basic` work as they are; `none` works for a registry
open to them; for `mtls`, and for a registry with a private CA, each
joined machine's Docker must trust it (`/etc/docker/certs.d/HOST:PORT/`)
and the registry must accept its machine certificate.

A joined machine pulls the installed version's images by their full name:
one joined after the move, before the installation updated to a version
published at the new origin, cannot pull the old registry's images (it
says so in its log). Update the installation first, or join machines
before the move.

## Checklist: a change of the project's public domain

The public guide's address lives in one place, the docs repository's
variable `DOCS_PUBLIC_URL` (its CI refuses a file that names the domain),
and its DNS in `infra/aws` (`site_domain`). No installation depends on the
public domain: an installation reaches its release origin in AWS by bucket
and account, and shows and mails its own domain. In order:

1. **DNS and certificates**: the new domain's hosted zone; `site_domain`
   set to it in a second apply of `infra/aws` (or a workspace of its own),
   GitHub Pages' verification TXT for the new domain.
2. **The public site**: GitHub Pages' custom domain set to the new one,
   `DOCS_PUBLIC_URL` changed, the site published again (its canonical links
   follow). The old domain answers with a redirect to the same path on the
   new one (a small Pages site or a redirecting bucket on the old name),
   kept until search engines and bookmarks have moved.
3. **Texts that name it**: the organisation's GitHub profile and any
   material outside the repositories.
4. **The release origin**, only if it moves too (a new account or bucket
   under the new name): publish there and announce the move as above; the
   installations follow it, both origins serving meanwhile.
5. **Defaults in a release**: `site_domain`'s default and any example
   naming the old domain, changed in the next version (never a version
   bumped for it alone).
6. **Retire the old domain**: once the redirects have no traffic and every
   installation reports from the new origin.
