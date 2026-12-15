---
title: La herramienta de quien publica (qsdk)
description: La línea de comandos de quien publica las versiones de la plataforma y maneja los enrolamientos de las instalaciones; nunca corre en el servidor de una instalación.
sidebar:
  label: La herramienta de quien publica (qsdk)
---

**Quién la corre:** **quien publica**, el equipo que hace las versiones de
la plataforma y mantiene el origen de las versiones, en su propio
computador o en su CI. **Nunca en el servidor de una instalación**: el
servidor tiene su propio agente, [`qd`](../agent/), que hace él mismo su
llave y su solicitud de enrolamiento (`qd enrol`). El instalador rechaza
`--sdk` y solo avisa de un `qsdk` que una instalación anterior haya dejado
en el servidor.

## Qué hace

- **Instalaciones**: hace el código de una instalación nueva, firma la
  solicitud de enrolamiento de una instalación con la CA de las
  instalaciones y revoca el certificado de una instalación.
- **Versiones**: publica una versión de la plataforma en el índice firmado
  de un canal, después de comprobar sus imágenes y analizarlas; sube
  imágenes a un registro genérico; retira una versión o fija su último día
  con soporte.
- **El origen de las versiones**: anuncia que el origen se movió, o retira
  el anuncio (ver [El origen de las versiones](../../release-origin/)).
- **La configuración de la organización**: empaqueta la entrega de
  configuración del repositorio de una entidad, en la CI de ese
  repositorio.

## Sus comandos

`qsdk --help` lista cada comando con sus opciones; `qsdk --version`
imprime su versión. Los ejemplos muestran lo que imprime cada uno; los
nombres, direcciones e identificadores son inventados, y `…` marca lo que
se recortó.

```console
$ qsdk --version
qsdk 0.1.0
```

Cada opción lleva un valor (`--days 30`), salvo los pocos interruptores
que se nombran como tales abajo (`--purge`, `--skip-probe`, `--check`).
Una opción desconocida, una opción dada dos veces o un valor que falta
detienen el comando. Código de salida: **0** hecho; **1** el comando falló
(`error: …` dice por qué); **2** sin comando, o uno desconocido (después
del error viene el uso).

Lo que informa va a la salida de error, un hecho por línea, con una
palabra en la primera columna (`index`, `package`, `scan`, `warning`…); la
salida estándar lleva solo lo que se debe guardar: un código de
instalación, un certificado firmado sin `--out`, imágenes fijadas por
digest.

### Instalaciones

#### `qsdk new-installation --domain DOMINIO [--channel stable|patch] [--outputs ARCHIVO]`

Hace el **código** de una instalación nueva: un identificador generado
(`qd-` y un ULID), la dirección que escribe la gente (`--domain`), el
canal (`stable` por omisión) y el lado de las versiones, leído de
ARCHIVO: la salida guardada de `terraform -chdir=infra/aws output -json`
(por omisión `~/.config/qsdk/aws.json`), de la que toma el bucket, el
ancla de confianza y el perfil de Roles Anywhere, el rol de la
instalación y la llave pública del índice. El código sale por la salida
estándar, solo; el instalador del servidor lo toma con `--code` (ver
[Instalar](../../install/)). No es un secreto. No llama a AWS.

```console
$ qsdk new-installation --domain datos.example.org > code.txt
installation qd-01m93q39sv1nbhh1y9ae5gvc05
On the server, as root: packaging/install.sh --code <the code> --agent government-data-agent \
  --index-key index-key.pem --machine-name NAME [install.sh's other options]
```

#### `qsdk sign-enrolment --ca-cert ARCHIVO --ca-key ARCHIVO [--days N] [--out ARCHIVO] SOLICITUD`

Por quien guarda la CA de las instalaciones, sin conexión: firma la
solicitud de certificado de una instalación (la que imprimió el instalador
al detenerse con código 10) por N días, 365 por omisión y nunca más allá
de la vigencia de la propia CA. Una solicitud sin `OU=installation` y un
solo `CN` se rechaza. El certificado va a ARCHIVO de `--out`
(reemplazándolo) o a la salida estándar. Guarda el serial que imprime:
`revoke` lo pide.

```console
$ qsdk sign-enrolment --ca-cert ~/qd-ca/ca.pem --ca-key ~/qd-ca/ca.key \
    --out certificate.pem request.csr
certificate  certificate.pem
installation qd-01m93q39sv1nbhh1y9ae5gvc05
serial       6DD667107363537F897324B9D1F2A719 (keep it: `revoke` takes it)
```

Devuelve el certificado; el instalador se corre otra vez con
`--certificate certificate.pem`.

#### `qsdk revoke --ca-cert ARCHIVO --ca-key ARCHIVO --trust-anchor-arn ARN (--serial HEX | --certificate ARCHIVO) [--crl ARCHIVO] [--name NOMBRE]`

Por quien guarda la CA: agrega el certificado de una instalación, por su
serial o por el certificado mismo (que debe ser de esta CA), a la lista
de revocación guardada en ARCHIVO de `--crl` (por omisión
`~/qd-ca/installations.crl`, junto a la llave de la CA y respaldada con
ella; se crea si no existe), firma la lista con la CA y la importa en IAM
Roles Anywhere como la CRL NOMBRE del ancla de confianza
(`installations` por omisión), o la actualiza. La región es la del ARN del
ancla. Las credenciales de AWS vienen del entorno (`AWS_ACCESS_KEY_ID`…).

```console
$ qsdk revoke --ca-cert ~/qd-ca/ca.pem --ca-key ~/qd-ca/ca.key \
    --trust-anchor-arn arn:aws:rolesanywhere:us-east-1:123456789012:trust-anchor/… \
    --serial 6DD667107363537F897324B9D1F2A719
serial    6DD667107363537F897324B9D1F2A719 (added)
crl       /home/publisher/qd-ca/installations.crl (number 3, 2 revoked)
imported  CRL installations (…), enabled
The installation gets no new credentials from now on; those it holds last up to an hour.
```

Un serial que ya estaba en la lista se dice así (`already listed`) y la
lista se sube de nuevo. Un servidor principal nuevo, devuelto desde el kit
de recuperación de uno perdido, imprime el serial del perdido para este
comando (ver [Respaldos y
recuperación](../../backups/#devolver-la-instalación-a-un-master-nuevo)).

### Versiones

`publish`, `withdraw`, `support` y `origin move|cancel` leen el índice
firmado del canal, escriben el siguiente y lo firman; comparten las
opciones de [Dónde está el índice](#dónde-está-el-índice).

#### `qsdk publish … VERSION.toml`

```sh
qsdk publish --channel stable --bucket BUCKET --region REGION --kms-key LLAVE \
  [--index-key index-key.pem] \
  [--registry HOST[:PUERTO][/RUTA] [--registry-insecure yes] [--registry-ca ARCHIVO]] \
  [--scan-threshold SEVERIDAD] [--scan-allowlist ARCHIVO] [--scan-report ARCHIVO] \
  version-1.4.1.toml
```

Desde la CI (con el rol de publicación) o por una persona: agrega la
versión de la plataforma que describe el [archivo de la
versión](#el-archivo-de-la-versión) a `index/<canal>.json` con la
secuencia siguiente. En orden:

1. Se lee el índice publicado, que debe verificar con la llave del índice;
   la versión no debe estar en él, **retirada o no**: un número se publica
   una sola vez.
2. Se arma el índice siguiente y se comprueba con las reglas propias del
   índice antes de escribir nada, y lo mismo cada paquete: cada servicio
   de su `compose.yml` escribe sus logs con el driver `local` de Docker,
   con a lo sumo 2 archivos de 10 MB (ver [Logs y
   alertas](../../logs-and-alerts/)); cada volumen que declaran sus
   archivos de Compose está nombrado en `data.volumes` de su manifiesto
   (respaldado o dejado fuera a propósito, ver [Respaldos y
   recuperación](../../backups/)); dos módulos que comparten una imagen
   (un requisito a una versión exacta, como el Trino del motor de consultas
   y el de sus workers) nombran el mismo digest, y ningún módulo pide una
   versión de una capacidad que su proveedor en la versión no trae.
3. Cada imagen que nombra la versión debe estar por digest en el registro
   de las instalaciones: el ECR de la cuenta o, con `--registry`, cualquier
   registro OCI (`--registry-ca ARCHIVO` comprueba el TLS de un registro
   privado, `--registry-insecure yes` toma uno por HTTP sin cifrar; un
   inicio de sesión en `QSDK_REGISTRY_USER` y `QSDK_REGISTRY_PASSWORD`).
4. Cada imagen se analiza en busca de vulnerabilidades conocidas (ver
   [Vulnerabilidades y actualizaciones de seguridad](../../security-updates/)): un hallazgo
   en o por encima de `--scan-threshold` (`CRITICAL` por omisión; `HIGH`,
   `MEDIUM`, `LOW`, `UNKNOWN`) rechaza la versión, salvo que la lista de
   excepciones lo nombre con una explicación y un vencimiento que no haya
   pasado; una entrada vencida también la rechaza. La lista es ARCHIVO de
   `--scan-allowlist`, o `scan-allowlist.yaml` junto al archivo de la
   versión cuando lo hay. Una imagen que no se puede analizar también la
   rechaza. `--scan-report ARCHIVO` escribe el informe también en este
   computador, aun si se rechaza. `--scan warn` u `off` son solo para el
   modo de desarrollo.
5. Se sube el paquete de cada módulo, y los binarios del agente que trae
   la versión, o se conservan cuando ya están los mismos bytes (otros bytes
   bajo la misma clave se rechazan); el informe del análisis va junto a
   ellos (`reports/<versión>/image-scan.json`).
6. La llave de KMS firma el SHA-256 del índice; la firma debe verificar con
   la llave del índice (ARCHIVO de `--index-key`, PEM, o si no la llave
   pública de KMS). Si entretanto entró otra publicación se detiene
   (córrelo otra vez); si no, se escriben el índice y su `.sig`.

Solo avisa cuando el manifiesto de un paquete necesita un agente más
nuevo que el más antiguo que reportaron las instalaciones del canal, o que
`min_agent` del archivo de la versión. Un cambio de origen ya anunciado
sigue anunciado. Cada paso se puede correr de nuevo: una publicación
fallida se vuelve a publicar.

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

Un rechazo del análisis se detiene antes de subir o firmar nada:
`error: 1.4.1 cannot be published: the image scan (threshold CRITICAL)
refuses it: …`, nombrando cada imagen y vulnerabilidad que bloquea.

#### `qsdk push-images --registry HOST[:PUERTO][/RUTA] IMAGEN…`

Sube imágenes del Docker de este computador a un registro OCI genérico,
bajo su ruta, e imprime cada una fijada por el digest que respondió el
registro (`HOST/RUTA/REPO@sha256:…`), como el archivo de la versión nombra
las imágenes. El inicio de sesión, cuando están `QSDK_REGISTRY_USER` (y
`QSDK_REGISTRY_PASSWORD`), se le da a Docker por su entrada estándar, en
una configuración que se borra después. Un registro por HTTP sin cifrar
debe ser uno que el daemon de Docker permita. Para ECR, sube como siempre;
este comando es para los otros registros (ver [El origen de las
versiones](../../release-origin/#para-quien-publica-un-origen-que-no-es-el-de-aws)).

```console
$ qsdk push-images --registry registry.example.org:5000/government-data qd/core-api:1.4.1
pushed    qd/core-api:1.4.1
registry.example.org:5000/government-data/core-api@sha256:…
```

#### `qsdk scan [--scan-threshold SEVERIDAD] [--scan-allowlist ARCHIVO] [--scan-report ARCHIVO] IMAGEN…`

El mismo análisis de `publish`, sobre imágenes del Docker de este
computador o de un registro que pueda leer, antes de hacer una versión:
los conteos por severidad de cada imagen, lo que dejó pasar la lista de
excepciones y cada hallazgo que bloquea (`scan      BLOCKS  …`). Código de
salida 1 cuando algo bloquea. Aquí la lista de excepciones es solo
`--scan-allowlist` (no se lee nada junto a un archivo). No llama a AWS.

```console
$ qsdk scan --scan-allowlist scan-allowlist.yaml qd/core-api:1.4.1
scan      allowlist scan-allowlist.yaml (3 in force, 0 expired)
scan      images/qd/core-api:1.4.1: critical 0 high 2 medium 11 low 30 unknown 0
scan      nothing at or above CRITICAL blocks
```

El analizador es Trivy, corrido como su imagen fijada bajo Docker con su
base de datos guardada en el volumen `qsdk-trivy-cache`; ver
[Entorno](#entorno) para cambiar cualquiera de los dos.

#### `qsdk withdraw … --reason TEXTO [--purge] VERSIÓN`

```sh
qsdk withdraw --channel stable --bucket BUCKET --region REGION --kms-key LLAVE \
  [--index-key index-key.pem] --reason "pierde filas al recargar" [--purge] 1.4.1
```

Saca del canal una versión publicada. Su entrada queda en el índice
firmado, marcada **retirada** con el motivo y **pausada**, así que los
agentes de cualquier edad la saltan; el índice siguiente se firma con la
llave de KMS y se verifica con la llave del índice antes de escribirlo.
Desde entonces:

- a ninguna instalación se le ofrece, y `qsdk publish` rechaza su número:
  publica el arreglo con una versión nueva;
- a las instalaciones que la corren se les avisa en su siguiente revisión
  (`qd status`, `qd doctor`, la página **Actualizaciones**), con el
  motivo, y se les ofrece la versión más nueva que puedan tomar, sin
  esperar la ventana de actualización en modo automático (ver [Versiones
  retiradas, sin soporte y
  urgentes](../agent/#versiones-retiradas-sin-soporte-y-urgentes)).

`--purge` (un interruptor, sin valor) borra después sus paquetes que
ninguna versión todavía ofrecida nombra (un paquete compartido con otra
versión se conserva y se lista). El bucket guarda los paquetes borrados
como versiones antiguas durante 30 días. Una instalación que corre una
versión purgada no puede agregar un módulo en esa versión: primero se
actualiza. Corrido otra vez sobre una versión retirada, `withdraw --purge`
solo purga.

```console
index     index/stable.json sequence 14, 1.4.1 withdrawn and paused, signed and verified
package   packages/core/1.4.1.tar.gz (deleted)
package   packages/docs/0.8.3.tar.gz (kept: a version still offered names it)
```

Cuando ya no queda nada ofrecido en el canal, avisa: publica una versión.

#### `qsdk support … --until AAAA-MM-DD|none VERSIÓN`

```sh
qsdk support --channel stable --bucket BUCKET --region REGION --kms-key LLAVE \
  [--index-key index-key.pem] --until 2027-06-30 1.4.0
```

Fija el **último día con soporte** de la versión (UTC), o lo quita con
`--until none`. Desde el día siguiente, a las instalaciones que la corren
se les dice que ya no tiene soporte y que actualicen; se sigue ofreciendo
como paso hacia versiones más nuevas. El archivo de la versión también
puede traerlo al publicarse (`supported_until`).

```console
index     sequence 16, 1.4.0 supported until 2027-06-30, signed and verified
```

Retirar y terminar el soporte solo cambian el índice firmado: un agente
más antiguo lo sigue leyendo, salta una versión retirada (está pausada) e
ignora lo que no conoce.

### El origen de las versiones

#### `qsdk origin move …`

```sh
qsdk origin move --channel stable --bucket VIEJO --region REGION_VIEJA --kms-key LLAVE_VIEJA \
  [--index-key index-key.pem] \
  ( --to-url s3://BUCKET[/PREFIJO]|https://HOST[:PUERTO][/RUTA] \
      [--to-auth roles-anywhere|access-key|mtls|none] [--to-region R] [--to-endpoint URL] \
      [--to-registry HOST[:PUERTO][/RUTA]] [--to-registry-auth ecr|basic|mtls|none] \
      [--to-registry-username USUARIO] \
  | --to-bucket NOMBRE --to-region REGION ) \
  [--to-trust-anchor-arn ARN --to-profile-arn ARN --to-role-arn ARN] \
  [--to-index-key ARCHIVO] [--note TEXTO] [--probe-from ALMACÉN|https://…] [--skip-probe]
```

Anuncia en el índice firmado del canal que el origen de las versiones se
movió; los agentes de las instalaciones prueban el origen nuevo y se
cambian a él, guardando el viejo para volver. El procedimiento completo, y
lo que hay que tener listo antes, está en [El origen de las
versiones](../../release-origin/#para-quien-publica-mover-el-origen).

| Opción | Qué dice |
| ------ | -------- |
| `--to-url` | El origen nuevo: `s3://BUCKET[/PREFIJO]` o `https://HOST[:PUERTO][/RUTA]`. `--to-bucket NOMBRE` es lo mismo que `--to-url s3://NOMBRE`; uno de los dos, no ambos. |
| `--to-auth` | Cómo llegan a él las instalaciones: `roles-anywhere`, `access-key` (S3), `mtls` (HTTPS) o `none`. Por omisión `roles-anywhere` si se dan los tres ARN, si no `none`. |
| `--to-region`, `--to-endpoint` | La región del almacén S3 nuevo, y la URL de un servicio compatible con S3. |
| `--to-registry`, `--to-registry-auth`, `--to-registry-username` | El registro nuevo, cómo se llega a él (`ecr`, `basic`, `mtls`, `none`) y el usuario de su inicio de sesión; su contraseña nunca va en el índice (las instalaciones la ponen con `qd origin set`). |
| `--to-trust-anchor-arn`, `--to-profile-arn`, `--to-role-arn` | Roles Anywhere en la cuenta nueva; los tres juntos o ninguno. |
| `--to-index-key` | La llave del índice del origen nuevo (PEM), cuando firma con otra. |
| `--note` | Una línea para los administradores de las instalaciones. |
| `--probe-from` | De dónde leer desde aquí el índice del origen nuevo (`s3://…`, `dir:…`, `https://…`), cuando no es desde su URL. |
| `--skip-probe` | Un interruptor: anunciar sin leer el índice del origen nuevo (un servidor solo mTLS al que este computador no llega). |

Antes de escribir, lee el índice del origen nuevo (desde `--probe-from`,
si no desde su URL: un bucket S3 con las credenciales de este entorno, un
origen HTTPS de forma anónima), que debe verificar, y nombra cada versión
ofrecida aquí que falta allá. Un cambio de la forma de AWS (un bucket
`s3://` sin prefijo, Roles Anywhere, el ECR de la cuenta) se escribe como
`moved_to`, que lee todo agente que sigue cambios; cualquier otro como
`moved_to_origin`, que los agentes más antiguos ignoran: publica primero
una versión con el agente nuevo.

```console
new       index/stable.json sequence 3, signature verified
warning   1.4.0 is offered here and not listed at the new origin
index     index/stable.json sequence 17, move 4f1c… announced, signed and verified
```

Mantén el origen viejo sirviendo hasta que todas las instalaciones se
hayan cambiado.

#### `qsdk origin cancel …`

```sh
qsdk origin cancel --channel stable --bucket VIEJO --region REGION_VIEJA --kms-key LLAVE_VIEJA \
  [--index-key index-key.pem]
```

Retira un cambio anunciado. Las instalaciones que ya se cambiaron se
quedan donde fueron (allí, `qd origin revert`).

```console
index     sequence 18, no move announced any more, signed and verified
```

### La configuración de la organización

#### `qsdk config pack [--repo DIR] [--out DIR] [--repository DUEÑO/NOMBRE] [--platform RANGO] [--check]`

En el repositorio de configuración de una entidad, por su CI sobre una
etiqueta: empaqueta su entrega de configuración, que una instalación luego
aplica con [`qd config
apply`](../agent/#qd-config-apply-archivo---sums-sha256sums---dry-run---yes).
Desde `--repo` (`.` por omisión), un checkout limpio cuyo `HEAD` tiene la
etiqueta `v` y el contenido de `version.txt`, toma los archivos que git
sigue bajo `catalog/` y `superset/export/` (empaquetados como
`dashboards/`), los comprueba (los archivos permitidos, sus tamaños, sin
secretos), los describe en `configuration.yaml` y escribe
`configuration-<versión>.tar.gz` y `SHA256SUMS` en `--out` (`out/` dentro
del repositorio por omisión). La misma etiqueta da los mismos bytes.

- `--repository`: `DUEÑO/NOMBRE`; por omisión `GITHUB_REPOSITORY`, si no
  el remoto `origin`.
- `--platform`: las versiones de la plataforma para las que es; por
  omisión el `platform.txt` del repositorio.
- `--check` (un interruptor, para pull requests): no pide etiqueta ni
  árbol limpio, y no escribe nada.

No llama a AWS.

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

Con `--check` las últimas tres líneas son `check       PASS (nothing
written)`.

## Dónde está el índice

Los comandos que escriben el índice (`publish`, `withdraw`, `support`,
`origin move`, `origin cancel`) toman:

| Opción | Qué dice |
| ------ | -------- |
| `--channel stable\|patch` | El índice del canal, `index/<canal>.json`. Obligatoria. |
| `--to s3://BUCKET[/PREFIJO]` o `--to dir:RUTA` | El almacén: un bucket S3 bajo un prefijo, o un árbol de carpetas que un servidor HTTPS estático sirve tal cual. |
| `--bucket NOMBRE` | Lo mismo que `--to s3://NOMBRE`; uno de los dos, no ambos. |
| `--endpoint URL` | Un servicio compatible con S3 en vez de AWS (estilo ruta), con `QSDK_STORE_ACCESS_KEY_ID` y `QSDK_STORE_SECRET_ACCESS_KEY` cuando están. |
| `--region REGION` | La región de AWS (la de la llave de KMS y la del bucket). Obligatoria. |
| `--kms-key LLAVE` | La llave de KMS que firma el índice (su id, ARN o alias). Obligatoria. |
| `--index-key ARCHIVO` | La llave pública del índice (PEM) con la que se comprueba la firma nueva; sin ella, la llave pública de KMS. |

El índice siempre lo firma la llave de KMS, sea cual sea el almacén. Ver
[El origen de las
versiones](../../release-origin/#para-quien-publica-un-origen-que-no-es-el-de-aws)
para un almacén o registro que no es el de AWS.

## El archivo de la versión

`publish` toma una versión de la plataforma como un archivo TOML, con el
paquete de cada módulo (y los binarios del agente) como archivos a su
lado:

```toml
version = "1.4.1"
upgrade_from = ">=1.4.0, <1.4.1"   # nunca admite una versión por debajo de 1.1.5
reversible = true                  # true por omisión
urgent = false                     # false por omisión
supported_until = "2027-06-30"     # opcional: su último día con soporte (UTC)
notes = "Qué hay de nuevo."
min_agent = "0.2.0"                # opcional: el agente más antiguo del canal

[rollout]
percent = 10
pilots = ["qd-01m93q39sv1nbhh1y9ae5gvc05"]   # ids de instalación; el índice lleva su SHA-256

[modules.core]
version = "1.4.1"
package = "core-1.4.1.tar.gz"      # relativo a este archivo
requires = ["lake"]

[modules.core.images]
api = "123456789012.dkr.ecr.us-east-1.amazonaws.com/government-data/core/api@sha256:…"

[agent]                            # opcional: el agente de actualización que trae
version = "0.26.0"
[agent.binaries]
x86_64 = "government-data-agent-x86_64"   # relativo a este archivo
```

Cada binario del agente se guarda en `agents/<arquitectura>/<sha256>`, así
que el mismo binario se conserva y otro nunca pisa a uno; los agentes se
reemplazan con él (ver [El agente y `qd-node` se actualizan
solos](../agent/#el-agente-y-qd-node-se-actualizan-solos)).

## Entorno

| Variable | La lee | Qué hace |
| -------- | ------ | -------- |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, … | `publish`, `withdraw`, `support`, `origin`, `revoke` | Las credenciales de AWS: KMS, el bucket, ECR, Roles Anywhere. |
| `QSDK_STORE_ACCESS_KEY_ID`, `QSDK_STORE_SECRET_ACCESS_KEY` | los comandos del índice con `--endpoint` | La llave propia de un almacén compatible con S3, aparte de la de AWS. |
| `QSDK_REGISTRY_USER`, `QSDK_REGISTRY_PASSWORD` | `publish --registry`, `push-images` | El inicio de sesión de un registro genérico; sin ellas, anónimo. |
| `QSDK_TRIVY_IMAGE` | `publish`, `scan` | Otra imagen de Trivy, nombrada por digest (`REPO@sha256:…`); una etiqueta se rechaza. |
| `QSDK_TRIVY_CACHE` | `publish`, `scan` | Otro volumen o carpeta para la base de datos de Trivy (`qsdk-trivy-cache` por omisión). |
| `QSDK_TRIVY` | `publish`, `scan` | Un binario de Trivy para correr en vez de su imagen. |
| `GITHUB_REPOSITORY` | `config pack` | El nombre del repositorio cuando no se da `--repository`. |
| `HOME` | `new-installation`, `revoke` | Dónde están los valores por omisión `~/.config/qsdk/aws.json` y `~/qd-ca/installations.crl`. |

### Modo de desarrollo

Con `QD_DEV_AWS_ENDPOINT=http://HOST:PUERTO`, `publish`, `withdraw`,
`support`, `origin` y `revoke` llaman a ese emulador de AWS en vez de a
AWS, y lo dicen en cada corrida; `new-installation` entonces necesita
`--outputs` (el archivo de salidas del emulador). Solo en ese modo
`publish` acepta `--scan warn` (analiza e informa, nunca rechaza) o
`--scan off` (sin análisis), y `QSDK_TRIVY_ADD_HOST=NOMBRE:IP` deja que el
contenedor de Trivy resuelva el registro del emulador. Nunca lo pongas
para una cuenta real.
