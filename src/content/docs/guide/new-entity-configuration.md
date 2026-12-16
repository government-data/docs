---
title: A new entity's configuration
description: For whoever prepares an entity's configuration repository, how a new entity starts from the template repository and checks its files with the sdk's config kit (gd-config) before its first release.
sidebar:
  label: A new entity's configuration
---

**For** whoever prepares an entity's configuration: its sources, mappings,
rules, campaigns, schedules, dashboards and seed, in a git repository of
its own. **At the end** the repository passes every check and its first
release can be applied with `qd config apply`.

## Two pieces

- **The template**, `government-data-config-template`: the empty layout
  of a configuration repository, with one invented example (dataset
  `clientes` on table `EjemploDB.dbo.Clientes`) that passes every check,
  its CI (`check.yml` on every pull request, `release.yml` on a `v*` tag)
  and a README in Spanish and English.
- **The config kit**, `tools/config-kit` in the sdk: the command
  `gd-config`, the same for every entity. It writes and checks what the
  entity's files say: `key-fields` (the key fields as the mappings'
  roles), `sfc-matrix` (the matrix of minimum fields as the measures) and
  `seed` (the seed's steps against the mappings, and sowing them into a
  SQL Server). The files are the entity's; nothing in the kit names an
  entity.

The repository's `scripts/gd-config` runs the kit (it needs
[uv](https://docs.astral.sh/uv/)). It takes the kit from `GD_CONFIG_KIT=DIR`
(an sdk checkout's `tools/config-kit`), else `../sdk/tools/config-kit`
beside the repository, else a `gd-config` on `PATH`, else the sdk on
GitHub at `GD_CONFIG_KIT_REF` (default the script's `KIT_REF`, set to the
sdk's release tag).

## To start an entity

Every command is one line, run from the repository's root. Replace
`ENTITY` with the entity's short name.

1. Copy the template into a new repository:

   ```sh
   cp -r government-data-config-template government-data-config-ENTITY && cd government-data-config-ENTITY && rm -rf .git && git init -b main
   ```

2. Replace the example with the entity's files: its sources in
   `catalog/sources/` (one per server, without server or credentials), a
   mapping per table in `catalog/datasets/`, its rules in
   `catalog/rules/<dataset>/`, the seed's steps in `seed/steps/`, and its
   key fields and matrix in `key-fields.yaml` and `sfc-matrix.yaml`.
   Schedules, campaigns and the dashboards' export
   (`superset/export/`) are optional.

3. Write the key fields and the matrix into the catalog:

   ```sh
   scripts/gd-config key-fields && scripts/gd-config sfc-matrix
   ```

4. Check everything as CI will:

   ```sh
   scripts/gd-config key-fields --check && scripts/gd-config sfc-matrix --check && scripts/gd-config seed --check
   ```

   `--check` changes nothing: it exits 1 when a file would change and 2
   when the entity's files have an error, which it names.

5. On GitHub, set the repository variables `QSDK_REF` (the sdk's release
   tag: CI builds `qsdk` and installs the kit from it) and `QUALITY_IMAGE`
   (the quality module's image, to lint the rules).

## The first release

A pull request sets `version.txt` (the template starts at `0.1.0`) and
`platform.txt`; once merged, a person tags `vX.Y.Z` and the release
workflow attaches `configuration-X.Y.Z.tar.gz` and `SHA256SUMS` to the
GitHub Release. On the installation, as its operator
([The organisation's configuration](../stack/agent/#the-organisations-configuration)):

```sh
sudo qd config init ORG/government-data-config-ENTITY && sudo qd config apply configuration-X.Y.Z.tar.gz --sums SHA256SUMS --dry-run
```

Without `--dry-run` it lands as a draft that a steward approves
([To approve a configuration
release](../rules-to-main/#to-approve-a-configuration-release)); on an
empty catalog it goes straight to `main`.

The release carries the seed's steps (`seed/README.md` and
`seed/steps/*.yaml`, packed by `qsdk config pack` from sdk v1.4.4). On the
installation, the operator sows them with one command on the master,
`sudo qd config seed --server SQLHOST`: see [Seed](../stack/agent/#seed).
That is the way for an installation; what follows is for the
configuration's authors only.

## The seed

While writing steps, an author sows them into a SQL Server kept for it
(a demonstration or test installation) with the kit, from the clone or
from a release file, with a platform account that may manage the
source (`quality:ManageSources`). It needs `git` and
[uv](https://docs.astral.sh/uv/), a SQL Server login that may create
databases and logins (`sa` by default), SQL Server's port (`--port`,
else the declared source's, else 1433; saved in the source) open to the
installation's machines, and the platform at 1.4.1 or later. Replace
`SQLHOST` with SQL Server's address, `DOMAIN` with the platform's and
`ADMIN` with your account's e-mail.

From the clone, at the root, with the release's tag checked out:

```sh
scripts/gd-config seed --server SQLHOST --platform https://DOMAIN --email ADMIN --reader qd_reader
```

From a release's files (`configuration-X.Y.Z.tar.gz` and `SHA256SUMS`,
in the current folder), with no clone: the archive is checked against its
line in `SHA256SUMS` and each file against the release's manifest, then
unpacked into a private folder removed at the end:

```sh
uvx --from "git+https://github.com/government-data/sdk@v1.4.4#subdirectory=tools/config-kit" gd-config seed --release configuration-X.Y.Z.tar.gz --sums SHA256SUMS --server SQLHOST --platform https://DOMAIN --email ADMIN --reader qd_reader
```

It asks, without showing them, the SQL login's password, the password
`qd_reader` gets if it is made, and your platform password, and does what
`qd config seed` does ([Seed](../stack/agent/#seed)). Undo with
`--undo --to NNNN` instead of `--reader qd_reader`. Besides that page's
options:

| Option | What it does |
| --- | --- |
| `--check` | checks the steps against the mappings and prints their hashes; no server, no platform (with `--release`: the release's) |
| `--with-sqlserver` | starts SQL Server 2022 in Docker on this machine first (container `gd-seed-sqlserver`, port `--port`), with the SQL password as `sa`'s; give `--source-host` |
| `--credentials-file FILE` | as on that page, plus `platform_password=` |
| `--ca-file FILE` | the installation's CA, when this machine does not trust it |
