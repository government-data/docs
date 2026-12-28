---
title: The publisher's tool (qsdk)
description: The command line of whoever publishes the platform's versions and manages the installations' enrolments; it never runs on an installation's server.
sidebar:
  label: The publisher's tool (qsdk)
---

**Who runs it:** the **publisher**, the team that makes the platform's
versions and keeps the release origin, on its own computer or in its CI.
**Never on an installation's server**: the server has its own agent,
[`qd`](../agent/), which makes its enrolment key and request itself
(`qd enrol`). The installer refuses `--sdk` and only notes a `qsdk` left on
a server by an older install.

## What it does

- **Installations**: makes the enrolment CA in KMS, looks after the
  installations the enrolment service registered (who they are, what
  they download, from where, their quota), makes an installation by hand
  when an entity cannot register itself, signs a request by hand for an
  offline install, and revokes an installation.
- **Versions**: publishes a platform version to a channel's signed index,
  after checking its images and scanning them; pushes images to a generic
  registry; withdraws a version or sets its last supported day.
- **The release origin**: announces that the origin moved, or takes the
  announcement back (see [Release origin](../../release-origin/)).
- **The organisation's configuration**: packs an entity repository's
  configuration release, in that repository's CI.

## Its commands

`qsdk --help` lists every command with its options; `qsdk --version`
prints its version. The examples show what each one prints; names,
addresses and identifiers are made up, and `…` stands for what is cut
out.

```console
$ qsdk --version
qsdk 0.1.0
```

Every option takes a value (`--days 30`), except the few switches named
as such below (`--purge`, `--skip-probe`, `--check`). An unknown option,
an option given twice or a missing value stops the command. Exit status:
**0** done; **1** the command failed (`error: …` says why); **2** no
command, or an unknown one (the usage follows the error).

What it reports goes to standard error, one line per fact, a word in the
first column (`index`, `package`, `scan`, `warning`…); standard output
carries only what is meant to be kept: an installation code, a signed
certificate without `--out`, images pinned by digest.

### Installations

An entity registers its installation itself from the installer (see
[Install](../../install/)): the publisher's **enrolment service** sends a
6-digit code to the contact e-mail, gives the installer a one-time token,
and signs the server's certificate with the **enrolment CA**, whose key is
a KMS key that never leaves KMS. These commands are the publisher's around
it. They read the release side's Terraform outputs for what is not given
(`--outputs FILE`, by default `~/.config/qsdk/aws.json`, saved with
`terraform -chdir=infra/aws output -json`); AWS credentials come from the
environment.

#### `qsdk ca init [--kms KEY] [--name NAME] [--days N] --out FILE`

Once, between the two applies of the enrolment service's Terraform: the
enrolment CA's certificate, self-signed by the KMS key (the outputs'
`enrolment_ca_kms_key` by default) for N days (3650 by default), named
`CN=NAME` (`government-data enrolment CA` by default: it must differ from
the offline CA's). Terraform takes it as `enrolment_ca_pem`.

```console
$ qsdk ca init --out enrolment-ca.pem
certificate enrolment-ca.pem (CN=government-data enrolment CA, 3650 days, until 2036-12-13T10:02:11Z)
Give it to Terraform as enrolment_ca_pem (file("enrolment-ca.pem")) and apply again.
```

#### `qsdk installations list [--entity TEXT] [--status pending|issued|revoked] [--json yes]`

Every installation: its id, status, entity, domain and current
certificate (serial and day). `--entity` keeps those whose entity holds
TEXT.

#### `qsdk installations show ID [--json yes]`

One installation: who it is for (entity, contact, note), its token's uses
(when, what, from which address), its certificates (each renewal by the
agent marked with the serial it replaced, revoked ones with when), the addresses it may
download from, its monthly quota and any block, this and last month's
downloads (bytes and objects read from the release bucket, image
manifests and layers, what was pulled, from where) and its newest update
reports.

#### `qsdk installations ips ID add|remove CIDR`

Where it may download from. The service learns its server's address from
the enrolment's own requests (at most four); an entity whose servers leave
through other addresses gives them to the publisher. The download gate is
written at once.

#### `qsdk installations quota ID [--bucket-gb N] [--layers N]`

Its monthly download quota: 20 GiB from the release bucket and 3000 image
layers by default. Over it, its downloads are refused until the month ends
(UTC), and the alerts topic says so.

#### `qsdk installations block ID --reason TEXT` · `qsdk installations unblock ID`

Stop its downloads until unblocked; unblocking also lifts this month's
quota block.

#### `qsdk installations registration-block (--email A | --email-domain D | --ip IP) [--reason TEXT]` · `registration-unblock …` · `blocks`

Who may not register from the installer, and the list of them.

#### `qsdk installations gate`

Write the download gate now (the installation role's inline policy
`installations-gate`; the service rewrites it every hour and on every
change). It holds the certificates the enrolment CA signed.

#### `qsdk token renew ID [--token-days N] [--token-file OUT]`

A new one-time token for the installation (the old one stops working),
valid N days (7 by default, at most 30): a reinstall on a new server
enrols its new key with it. The token goes to standard output, or to OUT
(0600). The old certificate stays valid until revoked.

#### `qsdk new-installation --domain DOMAIN --entity NAME [--contact EMAIL] [--note TEXT] [--channel stable|patch] [--token-days N] [--token-file OUT] [--offline yes]`

The fallback when an entity cannot register itself: its record and a
one-time token, with the command to run on its server
(`install-government-data.sh --token-file token.txt`). With `--offline
yes`, or without the enrolment service's outputs, only the installation
**code** (standard output, not a secret), for an installer that registers
nothing; its server then stops with exit status 10 and its request is
signed with `sign-enrolment`.

```console
$ qsdk new-installation --domain datos.example.org --entity "Entidad Ejemplo" \
    --contact infrastructure@example.org --token-file token.txt > /dev/null
installation qd-01m93q39sv1nbhh1y9ae5gvc05 (Entidad Ejemplo), token valid until 2026-12-22 15:04 UTC
token file   token.txt (0600: send it, then delete it)
On the entity's server, as root, with the token in token.txt:
  curl -fsSLO https://github.com/government-data/sdk/releases/latest/download/install-government-data.sh && sudo bash install-government-data.sh --token-file token.txt
```

#### `qsdk sign-enrolment (--kms KEY | --ca-cert FILE --ca-key FILE) [--days N] [--out FILE] REQUEST`

Signs an installation's certificate request by hand (the one an offline
installer printed when it stopped with exit status 10) for N days, 365 by
default and never past the CA's own validity, with the enrolment CA's KMS
key or an offline CA's key file. A request without `OU=installation` and
one `CN` is refused. The certificate goes to `--out` FILE or to standard
output; it is recorded on the installation when the records are
reachable. Keep the serial it prints.

#### `qsdk revoke (--installation ID | --serial HEX | --certificate FILE) [--reason TEXT] [--kms KEY | --ca-cert FILE --ca-key FILE] [--crl FILE|s3://BUCKET/KEY] [--trust-anchor-arn ARN] [--name NAME]`

Adds certificates (with `--installation`, every one of it) to the CA's
revocation list (the outputs' `enrolment_crl_location`, else
`~/qd-ca/installations.crl`), signs it with the CA and imports it into IAM
Roles Anywhere as the trust anchor's CRL NAME (`installations` by
default). With `--installation`, the record is marked revoked, its token
voided and the download gate written first, so its downloads stop at
once.

```console
$ qsdk revoke --installation qd-01m93q39sv1nbhh1y9ae5gvc05 --reason "server retired"
installation qd-01m93q39sv1nbhh1y9ae5gvc05 revoked; the download gate lets 12 in
serial    6DD667107363537F897324B9D1F2A719
crl       s3://government-data-releases-…/crl/enrolment-ca.crl (number 3, 2 revoked)
imported  CRL installations (…), enabled
The installation gets no new credentials from now on; those it holds last up to an hour (the gate refuses its downloads at once).
```

A new master put back from a lost one's recovery kit prints the lost
master's serial for this command (see [Backups and
recovery](../../backups/#put-the-installation-back-on-a-new-master)).

### Versions

`publish`, `withdraw`, `support` and `origin move|cancel` read the
channel's signed index, write the next one and sign it; they share the
options in [Where the index is](#where-the-index-is).

#### `qsdk publish … VERSION.toml`

```sh
qsdk publish --channel stable --bucket BUCKET --region REGION --kms-key KEY \
  [--index-key index-key.pem] \
  [--registry HOST[:PORT][/PATH] [--registry-insecure yes] [--registry-ca FILE]] \
  [--scan-threshold SEVERITY] [--scan-allowlist FILE] [--scan-report FILE] \
  version-1.4.1.toml
```

From the CI (with the publish role) or by a person: adds the platform
version described in the [version file](#the-version-file) to
`index/<channel>.json` with the next sequence. In order:

1. The published index is read and must verify with the index key; the
   version must not be in it, **withdrawn or not**: a number is published
   once.
2. The next index is built and checked by the index's own rules before
   anything is written, and so is each package: every service of its
   `compose.yml` logs with Docker's `local` driver kept to at most 2 files
   of 10 MB (see [Logs and alerts](../../logs-and-alerts/)); every volume
   its Compose files declare is named in its manifest's `data.volumes`
   (backed up or left out on purpose, see [Backups and
   recovery](../../backups/)); two modules that share an image (a
   requirement at an exact version, as the query engine and its workers'
   Trino) name the same digest, and no module requires a version of a
   capability its provider in the version does not carry.
3. Every image the version names must be in the installations' registry
   by digest: the account's ECR, or with `--registry` any OCI registry
   (`--registry-ca FILE` checks a private registry's TLS,
   `--registry-insecure yes` takes one over plain HTTP; a login in
   `QSDK_REGISTRY_USER` and `QSDK_REGISTRY_PASSWORD`).
4. Every image is scanned for known vulnerabilities (see [Vulnerabilities and security
   updates](../../security-updates/)): a finding at or above
   `--scan-threshold` (`CRITICAL` by default; `HIGH`, `MEDIUM`, `LOW`,
   `UNKNOWN`) refuses the version, unless the allowlist names it with a
   statement and an expiry that has not passed; an expired entry refuses
   it too. The allowlist is `--scan-allowlist` FILE, or
   `scan-allowlist.yaml` beside the version file when there is one. An
   image that cannot be scanned refuses it as well. `--scan-report FILE`
   writes the report on this computer too, even when refused. `--scan
   warn` or `off` are for the development mode only.
5. Each module's package, and the agent's binaries the version ships, are
   uploaded, or kept when the same bytes are there (other bytes under the
   same key are refused); the scan's report goes beside them
   (`reports/<version>/image-scan.json`).
6. The KMS key signs the index's SHA-256; the signature must verify with
   the index key (`--index-key` FILE, PEM, or else KMS's own public key).
   If another publication came in meanwhile it stops (run it again);
   otherwise the index and its `.sig` are written.

It only warns when a package's manifest needs a newer agent than the
oldest agent the installations of the channel reported, or than the
version file's `min_agent`. A move of the origin already announced stays
announced. Every step can run again: a failed publication is published
again.

```console
$ qsdk publish --channel stable --bucket example-releases --region us-east-1 \
    --kms-key alias/qd-index --index-key index-key.pem version-1.4.1.toml
scan      allowlist scan-allowlist.yaml (3 in force, 0 expired)
scan      core/api: critical 0 high 2 medium 11 low 30 unknown 0
scan        allowed CVE-2025-68121 until 2027-03-10: …
…
scan      report reports/1.4.1/image-scan.json
package   packages/core/1.4.1.tar.gz (uploaded)
package   packages/docs/0.8.4.tar.gz (already there, same SHA-256)
images    every one in the installations' registry
index     index/stable.json sequence 15, with 1.4.1, signed and verified
```

A refusal by the scan stops before anything is uploaded or signed:
`error: 1.4.1 cannot be published: the image scan (threshold CRITICAL)
refuses it: …`, naming each image and vulnerability that blocks.

#### `qsdk push-images --registry HOST[:PORT][/PATH] IMAGE…`

Pushes images of this computer's Docker to a generic OCI registry, under
its path, and prints each one pinned by the digest the registry answered
(`HOST/PATH/REPO@sha256:…`), as the version file names images. The login,
when `QSDK_REGISTRY_USER` (and `QSDK_REGISTRY_PASSWORD`) are set, is given
to Docker on its standard input, in a configuration removed afterwards. A
registry over plain HTTP must be one the Docker daemon allows. For ECR,
push as usual; this command is for the other registries (see [Release
origin](../../release-origin/#for-the-publisher-an-origin-that-is-not-awss)).

```console
$ qsdk push-images --registry registry.example.org:5000/government-data qd/core-api:1.4.1
pushed    qd/core-api:1.4.1
registry.example.org:5000/government-data/core-api@sha256:…
```

#### `qsdk scan [--scan-threshold SEVERITY] [--scan-allowlist FILE] [--scan-report FILE] IMAGE…`

The same scan as `publish`, on images of this computer's Docker or of a
registry it can read, before a version is made: each image's counts by
severity and what blocks. Exit status 1 when something blocks. Here the
allowlist is only `--scan-allowlist` (nothing is read beside a file).
Calls no AWS.

```console
$ qsdk scan --scan-allowlist scan-allowlist.yaml qd/core-api:1.4.1
scan      allowlist scan-allowlist.yaml (3 in force, 0 expired)
scan      images/qd/core-api:1.4.1: critical 0 high 2 medium 11 low 30 unknown 0
scan      nothing at or above CRITICAL blocks
```

The scanner is Trivy, run as its pinned image under Docker with its
database cached in the volume `qsdk-trivy-cache`; see
[Environment](#environment) to change either.

#### `qsdk withdraw … --reason TEXT [--purge] VERSION`

```sh
qsdk withdraw --channel stable --bucket BUCKET --region REGION --kms-key KEY \
  [--index-key index-key.pem] --reason "loses rows on a reload" [--purge] 1.4.1
```

Takes a published version out of the channel. Its entry stays in the
signed index, marked **withdrawn** with the reason and **paused**, so
agents of every age skip it; the next index is signed with the KMS key
and checked against the index key before it is written. From then on:

- no installation is offered it, and `qsdk publish` refuses its number:
  publish a fix under a new version;
- installations running it are told at their next check (`qd status`,
  `qd doctor`, the **Updates** page), with the reason, and offered the
  newest version they may take, without waiting for the update window in
  automatic mode (see [Withdrawn, unsupported and urgent
  versions](../agent/#withdrawn-unsupported-and-urgent-versions)).

`--purge` (a switch, no value) deletes afterwards its packages that no
version still offered names (a package shared with another version is
kept and listed). The bucket keeps deleted packages as old versions for 30
days. An installation running a purged version cannot add a module at that
version: it updates first. Run again on a withdrawn version, `withdraw
--purge` only purges.

```console
index     index/stable.json sequence 14, 1.4.1 withdrawn and paused, signed and verified
package   packages/core/1.4.1.tar.gz (deleted)
package   packages/docs/0.8.3.tar.gz (kept: a version still offered names it)
```

When nothing of the channel is offered any more it warns: publish a
version.

#### `qsdk support … --until YYYY-MM-DD|none VERSION`

```sh
qsdk support --channel stable --bucket BUCKET --region REGION --kms-key KEY \
  [--index-key index-key.pem] --until 2027-06-30 1.4.0
```

Sets the version's **last supported day** (UTC), or clears it with
`--until none`. From the next day, installations running it are told it
is unsupported and to update; it is still offered as a step to newer
versions. The version file may also carry it when it is published
(`supported_until`).

```console
index     sequence 16, 1.4.0 supported until 2027-06-30, signed and verified
```

Withdrawing and ending support change only the signed index: an older
agent keeps reading it, skips a withdrawn version (it is paused) and
ignores what it does not know.

### The release origin

#### `qsdk origin move …`

```sh
qsdk origin move --channel stable --bucket OLD --region OLD_REGION --kms-key OLD_KEY \
  [--index-key index-key.pem] \
  ( --to-url s3://BUCKET[/PREFIX]|https://HOST[:PORT][/PATH] \
      [--to-auth roles-anywhere|access-key|mtls|none] [--to-region R] [--to-endpoint URL] \
      [--to-registry HOST[:PORT][/PATH]] [--to-registry-auth ecr|basic|mtls|none] \
      [--to-registry-username USER] \
  | --to-bucket NAME --to-region REGION ) \
  [--to-trust-anchor-arn ARN --to-profile-arn ARN --to-role-arn ARN] \
  [--to-index-key FILE] [--note TEXT] [--probe-from STORE|https://…] [--skip-probe]
```

Announces in the channel's signed index that the release origin moved;
the installations' agents probe the new origin and switch to it, keeping
the old one to go back to. The whole procedure, and what to have ready
first, is in [Release origin](../../release-origin/#for-the-publisher-moving-the-origin).

| Option | What it says |
| ------ | ------------ |
| `--to-url` | The new origin: `s3://BUCKET[/PREFIX]` or `https://HOST[:PORT][/PATH]`. `--to-bucket NAME` is the same as `--to-url s3://NAME`; one of the two, not both. |
| `--to-auth` | How the installations reach it: `roles-anywhere`, `access-key` (S3), `mtls` (HTTPS) or `none`. By default `roles-anywhere` when the three ARNs are given, else `none`. |
| `--to-region`, `--to-endpoint` | The new S3 store's region, and the URL of an S3-compatible service. |
| `--to-registry`, `--to-registry-auth`, `--to-registry-username` | The new registry, how it is reached (`ecr`, `basic`, `mtls`, `none`) and the login's user; its password never goes in the index (the installations put it with `qd origin set`). |
| `--to-trust-anchor-arn`, `--to-profile-arn`, `--to-role-arn` | Roles Anywhere at the new account; the three together or none. |
| `--to-index-key` | The new origin's index key (PEM), when it signs with another one. |
| `--note` | A line for the installations' administrators. |
| `--probe-from` | Where to read the new origin's index from here (`s3://…`, `dir:…`, `https://…`), when not from its URL. |
| `--skip-probe` | A switch: announce without reading the new origin's index (an mTLS-only server this computer cannot reach). |

Before writing, it reads the new origin's index (from `--probe-from`,
else its URL: an S3 bucket with this environment's credentials, an HTTPS
origin anonymously), which must verify, and names each version offered
here and missing there. A move of the AWS form (an `s3://` bucket without
a prefix, Roles Anywhere, the account's ECR) is written as `moved_to`,
which every agent that follows moves reads; any other as
`moved_to_origin`, which older agents ignore: publish a version with the
new agent first.

```console
new       index/stable.json sequence 3, signature verified
warning   1.4.0 is offered here and not listed at the new origin
index     index/stable.json sequence 17, move 4f1c… announced, signed and verified
```

Keep the old origin serving until every installation has moved.

#### `qsdk origin cancel …`

```sh
qsdk origin cancel --channel stable --bucket OLD --region OLD_REGION --kms-key OLD_KEY \
  [--index-key index-key.pem]
```

Takes an announced move back. Installations that moved stay where they
went (`qd origin revert` there).

```console
index     sequence 18, no move announced any more, signed and verified
```

### The organisation's configuration

#### `qsdk config pack [--repo DIR] [--out DIR] [--repository OWNER/NAME] [--platform RANGE] [--check]`

In an entity's configuration repository, by its CI on a tag: packs its
configuration release, which an installation then applies with [`qd
config apply`](../agent/#qd-config-apply-archive---sums-sha256sums---dry-run---yes).
From `--repo` (`.` by default), a clean checkout whose `HEAD` is tagged
`v` and the content of `version.txt`, it takes the files git tracks under
`catalog/`, `superset/export/` (packed as `dashboards/`) and the seed
(`seed/README.md`, `seed/steps/*.yaml`; [Seed](../agent/#seed); the
agent's apply leaves it aside), checks them
(the allowed files, their sizes, no secrets), describes them in
`configuration.yaml` and writes `configuration-<version>.tar.gz` and
`SHA256SUMS` to `--out` (`out/` inside the repository by default). The
same tag gives the same bytes.

- `--repository`: `OWNER/NAME`; by default `GITHUB_REPOSITORY`, else the
  `origin` remote.
- `--platform`: the platform versions it is for; by default the
  repository's `platform.txt`.
- `--check` (a switch, for pull requests): no tag nor clean tree needed,
  nothing written.

Calls no AWS.

```console
$ qsdk config pack
repository  example-org/government-data-config-example
version     0.1.0 (v0.1.0, cc07d3b41d3ce8ec811aad1d0dc8952adc8815db)
platform    >=1.4.0
files       135
archive     out/configuration-0.1.0.tar.gz
sha256      539f3cd2ce224b1e9978ba83603a3b208a11a58d08a2ea022c38a1754e0a0372
sums        out/SHA256SUMS
```

With `--check` the last three lines are `check       PASS (nothing
written)`.

## Where the index is

The commands that write the index (`publish`, `withdraw`, `support`,
`origin move`, `origin cancel`) take:

| Option | What it says |
| ------ | ------------ |
| `--channel stable\|patch` | The channel's index, `index/<channel>.json`. Required. |
| `--to s3://BUCKET[/PREFIX]` or `--to dir:PATH` | The store: an S3 bucket under a prefix, or a directory tree a static HTTPS server serves as it is. |
| `--bucket NAME` | The same as `--to s3://NAME`; one of the two, not both. |
| `--endpoint URL` | An S3-compatible service instead of AWS (path style), with `QSDK_STORE_ACCESS_KEY_ID` and `QSDK_STORE_SECRET_ACCESS_KEY` when set. |
| `--region REGION` | The AWS region (the KMS key's, and the bucket's). Required. |
| `--kms-key KEY` | The KMS key that signs the index (its id, ARN or alias). Required. |
| `--index-key FILE` | The index's public key (PEM) the new signature is checked with; without it, KMS's public key. |

The index is always signed by the KMS key, whatever the store. See
[Release origin](../../release-origin/#for-the-publisher-an-origin-that-is-not-awss)
for a store or registry that is not AWS's.

## The version file

`publish` takes one platform version as a TOML file, with each module's
package (and the agent's binaries) as files beside it:

```toml
version = "1.4.1"
upgrade_from = ">=1.4.0, <1.4.1"   # never admits a version below 1.1.5
reversible = true                  # default true
urgent = false                     # default false
supported_until = "2027-06-30"     # optional: its last supported day (UTC)
notes = "What is new."
min_agent = "0.2.0"                # optional: the oldest agent of the channel

[rollout]
percent = 10
pilots = ["qd-01m93q39sv1nbhh1y9ae5gvc05"]   # installation ids; the index carries their SHA-256

[modules.core]
version = "1.4.1"
package = "core-1.4.1.tar.gz"      # relative to this file
requires = ["lake"]

[modules.core.images]
api = "123456789012.dkr.ecr.us-east-1.amazonaws.com/government-data/core/api@sha256:…"

[agent]                            # optional: the update agent it ships
version = "0.26.0"
[agent.binaries]
x86_64 = "government-data-agent-x86_64"   # relative to this file
```

Each agent binary is stored under `agents/<arch>/<sha256>`, so the same
binary is kept and another never overwrites one; the agents replace
themselves with it (see [The agent and `qd-node` update
themselves](../agent/#the-agent-and-qd-node-update-themselves)).

## Environment

| Variable | Read by | What it does |
| -------- | ------- | ------------ |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, … | `publish`, `withdraw`, `support`, `origin`, `ca`, `installations`, `token`, `new-installation`, `sign-enrolment`, `revoke` | AWS's credentials: KMS, the bucket, ECR, Roles Anywhere, the enrolment records, IAM (the download gate). |
| `QSDK_STORE_ACCESS_KEY_ID`, `QSDK_STORE_SECRET_ACCESS_KEY` | the index's commands with `--endpoint` | An S3-compatible store's own key, apart from AWS's. |
| `QSDK_REGISTRY_USER`, `QSDK_REGISTRY_PASSWORD` | `publish --registry`, `push-images` | A generic registry's login; none, anonymous. |
| `QSDK_TRIVY_IMAGE` | `publish`, `scan` | Another Trivy image, named by digest (`REPO@sha256:…`); a tag is refused. |
| `QSDK_TRIVY_CACHE` | `publish`, `scan` | Another volume or folder for Trivy's database (`qsdk-trivy-cache` by default). |
| `QSDK_TRIVY` | `publish`, `scan` | A Trivy binary to run instead of its image. |
| `GITHUB_REPOSITORY` | `config pack` | The repository's name when `--repository` is not given. |
| `HOME` | `new-installation`, `revoke` | Where the defaults `~/.config/qsdk/aws.json` and `~/qd-ca/installations.crl` are. |

### Development mode

With `QD_DEV_AWS_ENDPOINT=http://HOST:PORT` set, `publish`, `withdraw`,
`support`, `origin` and `revoke` call that AWS emulator instead of AWS,
and say so on every run; `new-installation` then needs `--outputs` (the
emulator's outputs file). Only in that mode may `publish` take `--scan
warn` (scan and report, never refuse) or `--scan off` (no scan), and
`QSDK_TRIVY_ADD_HOST=NAME:IP` lets Trivy's container resolve the
emulator's registry. Never set it for a real account.
