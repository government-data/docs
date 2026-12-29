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
  `gd-config`, el mismo para toda entidad. Escribir y revisa lo que dicen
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

Cada comando es una línea, desde la raíz del repositorio. Cambiar `ENTIDAD`
por el nombre corto de la entidad.

1. Copiar la plantilla en un repositorio nuevo:

   ```sh
   cp -r government-data-config-template government-data-config-ENTIDAD && cd government-data-config-ENTIDAD && rm -rf .git && git init -b main
   ```

2. Cambiar el ejemplo por los archivos de la entidad: sus fuentes en
   `catalog/sources/` (una por servidor, sin servidor ni credenciales), un
   mapeo por tabla en `catalog/datasets/`, sus reglas en
   `catalog/rules/<dataset>/`, los pasos de la semilla en `seed/steps/`, y
   sus campos clave y su matriz en `key-fields.yaml` y `sfc-matrix.yaml`.
   Las programaciones, las campañas y la exportación de los tableros
   (`superset/export/`) son opcionales.

3. Escribir los campos clave y la matriz en el catálogo:

   ```sh
   scripts/gd-config key-fields && scripts/gd-config sfc-matrix
   ```

4. Revisar todo como lo hará CI:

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

Sin `--dry-run` llega como un borrador que aprueba un responsable de
datos ([Para aprobar una versión de la
configuración](../rules-to-main/#para-aprobar-una-versión-de-la-configuración));
con el catálogo vacío va directo a `main`.

La versión trae los pasos de la semilla (`seed/README.md` y
`seed/steps/*.yaml`, que `qsdk config pack` empaca desde el sdk v1.5.0).
En la instalación, el operador los siembra con un comando en el maestro,
`sudo qd config seed --server SQLHOST`: ver [Semilla](../stack/agent/#semilla).
Ese es el camino para una instalación; lo que sigue es solo para los
autores de la configuración.

## La semilla

Mientras escribe pasos, un autor los siembra en un SQL Server reservado
para eso (una demostración o una instalación de prueba) con el kit,
desde el clon o desde un archivo de versión, con una cuenta de la
plataforma que pueda administrar la fuente (`quality:ManageSources`).
Necesita `git` y [uv](https://docs.astral.sh/uv/), un login de SQL Server
que pueda crear bases de datos y logins (`sa` por defecto), el puerto de
SQL Server (`--port`; si no, el de la fuente declarada; si no, 1433; se
guarda en la fuente) abierto a las máquinas de la instalación y la plataforma en 1.4.1 o
posterior. Cambiar `SQLHOST` por la dirección de SQL Server, `DOMAIN` por
la de la plataforma y `ADMIN` por el correo de la cuenta.

Desde el clon, en su raíz, con la etiqueta de la versión:

```sh
scripts/gd-config seed --server SQLHOST --platform https://DOMAIN --email ADMIN --reader qd_reader
```

Desde los archivos de una versión (`configuration-X.Y.Z.tar.gz` y
`SHA256SUMS`, en la carpeta actual), sin clon: el archivo se comprueba
contra su línea de `SHA256SUMS` y cada archivo contra el manifiesto de la
versión, y se desempaca en una carpeta privada que se borra al final:

```sh
uvx --from "git+https://github.com/government-data/sdk@v1.5.0#subdirectory=tools/config-kit" gd-config seed --release configuration-X.Y.Z.tar.gz --sums SHA256SUMS --server SQLHOST --platform https://DOMAIN --email ADMIN --reader qd_reader
```

Pregunta, sin mostrarlas, la contraseña del login de SQL, la que recibe
`qd_reader` si se crea y la contraseña de la plataforma, y hace lo que
hace `qd config seed` ([Semilla](../stack/agent/#semilla)). Para
deshacer, `--undo --to NNNN` en lugar de `--reader qd_reader`. Además de
las opciones de esa página:

| Opción | Qué hace |
| --- | --- |
| `--check` | compara los pasos con los mapeos e imprime sus hashes; sin servidor ni plataforma (con `--release`: los de la versión) |
| `--with-sqlserver` | primero inicia SQL Server 2022 en Docker en esta máquina (contenedor `gd-seed-sqlserver`, puerto `--port`), con la contraseña de SQL como la de `sa`; da `--source-host` |
| `--credentials-file ARCHIVO` | como en esa página, más `platform_password=` |
| `--ca-file ARCHIVO` | la CA de la instalación, cuando esta máquina no confía en ella |
