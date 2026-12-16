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

To create the tables the mappings read in a SQL Server kept for it, see
[Seed](../stack/agent/#seed).
