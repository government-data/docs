---
title: La configuración de una entidad nueva
description: "Para quien prepara el repositorio de configuración de una entidad: cómo empieza una entidad nueva desde el repositorio plantilla y revisa sus archivos con el kit de configuración del sdk (gd-config) antes de su primera versión."
sidebar:
  label: Configuración de una entidad nueva
---

**Para** quien prepara la configuración de una entidad: sus fuentes,
mapeos, reglas, campañas, programaciones, tableros y semilla, en un
repositorio git propio. **Al final** el repositorio pasa todas las
revisiones y su primera versión se puede aplicar con `qd config apply`.

## Dos piezas

- **La plantilla**, `government-data-config-template`: la estructura
  vacía de un repositorio de configuración, con un ejemplo inventado (el
  dataset `clientes` sobre la tabla `EjemploDB.dbo.Clientes`) que pasa
  todas las revisiones, su CI (`check.yml` en cada pull request,
  `release.yml` en una etiqueta `v*`) y un README en español e inglés.
- **El kit de configuración**, `tools/config-kit` en el sdk: el comando
  `gd-config`, el mismo para toda entidad. Escribe y revisa lo que dicen
  los archivos de la entidad: `key-fields` (los campos clave como roles
  de los mapeos), `sfc-matrix` (la matriz de campos mínimos como las
  medidas) y `seed` (los pasos de la semilla frente a los mapeos, y
  sembrarlos en un SQL Server). Los archivos son de la entidad; nada en el
  kit nombra una entidad.

El `scripts/gd-config` del repositorio corre el kit (necesita
[uv](https://docs.astral.sh/uv/)). Toma el kit de `GD_CONFIG_KIT=DIR` (el
`tools/config-kit` de una copia del sdk), si no de
`../sdk/tools/config-kit` junto al repositorio, si no de un `gd-config` en
el `PATH`, si no del sdk en GitHub en `GD_CONFIG_KIT_REF` (por omisión el
`KIT_REF` del script, puesto en la etiqueta de versión del sdk).

## Para empezar una entidad

Cada comando es una línea, desde la raíz del repositorio. Cambia `ENTIDAD`
por el nombre corto de la entidad.

1. Copia la plantilla en un repositorio nuevo:

   ```sh
   cp -r government-data-config-template government-data-config-ENTIDAD && cd government-data-config-ENTIDAD && rm -rf .git && git init -b main
   ```

2. Cambia el ejemplo por los archivos de la entidad: sus fuentes en
   `catalog/sources/` (una por servidor, sin servidor ni credenciales), un
   mapeo por tabla en `catalog/datasets/`, sus reglas en
   `catalog/rules/<dataset>/`, los pasos de la semilla en `seed/steps/`, y
   sus campos clave y su matriz en `key-fields.yaml` y `sfc-matrix.yaml`.
   Las programaciones, las campañas y la exportación de los tableros
   (`superset/export/`) son opcionales.

3. Escribe los campos clave y la matriz en el catálogo:

   ```sh
   scripts/gd-config key-fields && scripts/gd-config sfc-matrix
   ```

4. Revisa todo como lo hará CI:

   ```sh
   scripts/gd-config key-fields --check && scripts/gd-config sfc-matrix --check && scripts/gd-config seed --check
   ```

   `--check` no cambia nada: sale con 1 cuando un archivo cambiaría y con 2
   cuando los archivos de la entidad tienen un error, que nombra.

5. En GitHub, define las variables del repositorio `QSDK_REF` (la etiqueta
   de versión del sdk: CI construye `qsdk` e instala el kit desde ella) y
   `QUALITY_IMAGE` (la imagen del módulo quality, para revisar las reglas).

## La primera versión

Un pull request pone `version.txt` (la plantilla empieza en `0.1.0`) y
`platform.txt`; una vez fusionado, una persona crea la etiqueta `vX.Y.Z`
y el workflow de versiones adjunta `configuration-X.Y.Z.tar.gz` y
`SHA256SUMS` al GitHub Release. En la instalación, como su operador ([La
configuración de la organización](../stack/agent/#la-configuración-de-la-organización)):

```sh
sudo qd config init ORG/government-data-config-ENTIDAD && sudo qd config apply configuration-X.Y.Z.tar.gz --sums SHA256SUMS --dry-run
```

Para crear las tablas que leen los mapeos en un SQL Server dedicado a eso,
ver [Semilla](../stack/agent/#semilla).
