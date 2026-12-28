---
title: El origen de las versiones y su cambio
description: "Para quien da soporte a una instalación o publica sus versiones: de dónde toma una instalación sus versiones (un bucket S3 en AWS o en cualquier servicio compatible con S3, o un servidor HTTPS, y cualquier registro OCI), cómo quien publica mueve ese origen con un anuncio firmado, cómo las instalaciones lo siguen sin riesgo o se mueven a mano y vuelven atrás, y la lista para un cambio del dominio público del proyecto."
sidebar:
  label: Origen de las versiones
---

**Para** quien da soporte a una instalación (una consola en su servidor
principal) y quien publica sus versiones. **Al final** se sabe de dónde toma
una instalación sus versiones, cómo mover ese lugar sin dejar atrás a
ninguna instalación y cómo volver.

## Qué es el origen

Una instalación toma sus versiones de su **origen de versiones**:

- el **almacén**, donde están el índice firmado (`index/<canal>.json` y su
  `.sig`), los paquetes de los módulos y los agentes, bajo una dirección
  (`url`):
  - `s3://bucket/prefijo`: un bucket S3, en AWS o en cualquier servicio
    compatible con S3 (`endpoint`), bajo un prefijo opcional;
  - `https://host/ruta`: cualquier servidor HTTPS estático o CDN que sirva
    el mismo árbol como archivos;
- **cómo lo lee el agente** (`auth`):
  - para `s3://`: `roles-anywhere` (el certificado de enrolamiento cambiado
    en IAM Roles Anywhere por credenciales de una hora), `access-key` (una
    llave guardada en un archivo que solo lee root) o `none` (un bucket
    público);
  - para `https://`: `mtls` (el servidor pide el certificado de
    enrolamiento) o `none`;
- el **registro** donde están las imágenes (siempre fijadas por digest),
  cualquier registro OCI (`host[:puerto][/ruta]`), y cómo se lee
  (`registry_auth`): `ecr` (el Amazon ECR de la cuenta del rol, por defecto
  con `roles-anywhere`), `basic` (un usuario y una contraseña guardada en
  un archivo que solo lee root), `mtls` o `none` (anónimo);
- la **llave pública del índice**, fijada en el servidor principal al
  instalar, con la que todo índice debe verificar.

**La confianza nunca depende del transporte.** Sea cual sea el almacén y
el registro, el agente verifica la firma del índice con la llave fijada, el
SHA-256 de cada paquete como lo nombra el índice firmado, y descarga
imágenes solo por digest. Un almacén o un registro que cambie un byte se
rechaza, igual que una llave equivocada.

Están en `/etc/government-data/agent.toml` (`[origin]`) y
`/etc/government-data/index-key.pem`; los secretos, si los hay, solo en
`/etc/government-data/origin/` (`access-key`, `registry-password`, modo
0600), nunca en `agent.toml`, un log, el núcleo ni un reporte. Una CA
privada con la que se verifican el almacén y el registro va en `ca_file`:

```toml
[origin]
url = "https://releases.example.org/government-data"
auth = "mtls"
registry = "registry.example.org:5000/government-data"
registry_auth = "basic"
registry_username = "puller"
ca_file = "/etc/government-data/origin/ca.pem"
```

Una instalación hecha antes de esta forma tiene `[aws]` (bucket, región y
los tres nombres de Roles Anywhere): se lee como `s3://bucket` con
`roles-anywhere` y el ECR de la cuenta, y queda así hasta que un cambio o
`qd origin set` la reescriben como `[origin]`. El agente nunca imprime un
ARN, una contraseña ni una llave: muestra un origen por su dirección, cómo
se lee, su registro y la huella de la llave del índice.

La dirección web de la instalación (su dominio) no es parte del origen: no
cambia cuando el origen se mueve.

## Cómo sigue una instalación un cambio

1. Quien publica anuncia el cambio en el índice **actual** (`qsdk origin
   move`, abajo). El anuncio va firmado con el resto del índice, con la
   llave en la que las instalaciones ya confían; puede traer la llave propia
   del nuevo origen (una **rotación de llave**).
2. El agente lo lee en su siguiente revisión del índice (cada hora, o
   enseguida con `qd update` o `qd check`) y lo anota.
3. En su siguiente ronda, sin una actualización en curso (nada preparado o
   solo preparado), el agente **prueba** el nuevo origen: llega a él como
   dice su `auth`, lee el nuevo índice y lo verifica con la llave anunciada
   (o la fijada), pide una credencial al nuevo registro (en ECR, debe ser
   de la cuenta que nombra el rol) y escribe allí un reporte (un origen
   HTTPS es de solo lectura: sin reporte).
4. Solo si todo pasó, **se cambia**: `agent.toml`, la llave fijada y el
   registro de secuencia del índice se copian primero a
   `/etc/government-data/origin/previous/` y luego se reemplazan,
   `agent.toml` de último. Un cambio cortado a medias (un corte de luz) se
   deshace en el siguiente arranque. Descarga la imagen auxiliar del nuevo
   registro, envía su estado al núcleo y se reinicia sobre el nuevo origen.
5. Si la prueba falla, **nada cambia**: la instalación conserva su origen,
   `qd status`, `qd doctor` y **Configuración → Actualizaciones** dicen
   por qué, y lo reintenta cada hora.

**Configuración → Actualizaciones** muestra el origen en uso (**Origen de
las versiones**), un cambio anunciado aún no tomado, uno que falló y el
último cambio.

Las imágenes que ya están en los servidores siguen funcionando después de
un cambio: los módulos en marcha no se tocan y volver a la versión
anterior (un rollback) usa las imágenes ya descargadas. Las máquinas unidas
no descargan una imagen que ya tienen. Las imágenes nuevas vienen del nuevo
registro: las versiones publicadas en el nuevo origen lo nombran.

## En el servidor principal: `qd origin`

```sh
sudo qd origin show
sudo qd origin check [--url s3://BUCKET[/PREFIJO]|https://HOST[:PUERTO][/RUTA]] \
  [--auth roles-anywhere|access-key|mtls|none] \
  [--registry HOST[:PUERTO][/RUTA]|ecr] [--registry-auth ecr|basic|mtls|none] \
  [--registry-username USUARIO] [--registry-password-file ARCHIVO] \
  [--region R] [--endpoint URL|none] [--access-key-file ARCHIVO] [--ca-file ARCHIVO|none] \
  [--trust-anchor-arn ARN --profile-arn ARN --role-arn ARN] [--index-key ARCHIVO] | --announced
sudo systemctl stop government-data-agent
sudo qd origin set   (las mismas opciones) | --announced
sudo qd origin revert
sudo systemctl start government-data-agent
```

- `show`: el origen en uso, el último cambio, el anunciado, el que falló y
  si se guarda un origen anterior.
- `check`: la misma prueba que corre el servicio, sobre el origen en uso
  (sin opciones), sobre el anunciado (`--announced`) o sobre el que dan las
  opciones (cada una reemplaza su valor actual; `--index-key` es la nueva
  llave, PEM; un `--auth` distinto de `roles-anywhere` quita los ARN, una
  URL `https://` la región y el endpoint; `--registry` sin
  `--registry-auth` es anónimo). Los secretos vienen de archivos
  (`--access-key-file`, TOML `access_key_id` y `secret_access_key`;
  `--registry-password-file`, su única línea), nunca de la línea de
  comandos. No cambia nada.
- `set`: la prueba y luego el cambio, para un administrador: cuando quien
  publica entrega el nuevo origen por otro medio, o para tomar ya un cambio
  anunciado. `agent.toml` se escribe con `[origin]`; los secretos dados se
  copian a `/etc/government-data/origin/` (0600) y los de antes se guardan con
  el origen anterior. Se niega mientras corre el servicio o hay una
  actualización en curso (su vuelta atrás descarga del origen con el que empezó).
- `revert`: vuelve al origen de antes del último cambio (el que se deja
  se guarda, así que otro `revert` va hacia adelante). El servicio no vuelve
  a tomar por sí solo un cambio anunciado del que se volvió (`set
  --announced` sí). Se niega mientras corre el servicio o hay una
  actualización en curso.

```console
$ sudo qd origin show
origin    https://releases.example.org/government-data, auth mtls, registry registry.example.org:5000/government-data (basic), index key 3f1c0a9b2d4e5f60
moved     announced at 2026-12-10T10:02:11Z, from s3://government-data-releases-123456789012 (in us-east-1), auth roles-anywhere, registry 123456789012.dkr.ecr.us-east-1.amazonaws.com (ecr), index key 9a8b7c6d5e4f3a2b
previous  kept (`qd origin revert` goes back to it)
```

Correr `install.sh` otra vez después de un cambio conserva el origen nuevo
(su `[aws]` o `[origin]`, los archivos de sus secretos y la llave fijada),
con las opciones que se le den.

## Para quien publica: mover el origen

Antes de anunciar:

1. **El Roles Anywhere de la nueva cuenta confía en la CA de enrolamiento
   de las instalaciones**: un ancla de confianza con la misma CA (y su CRL),
   un perfil y un rol de instalación que pueda leer `index/`, `packages/` y
   `agents/` del nuevo bucket, escribir bajo `reports/<instalación>/` y
   descargar del nuevo registro (`infra/aws` aplicado en la nueva cuenta con
   la misma CA).
2. **Las versiones están publicadas en el nuevo origen** con `qsdk
   publish` (su bucket, su llave KMS, su registro: las imágenes copiadas
   allí por digest), al menos la más nueva de cada canal y, mejor, todas las
   que se ofrecen: `qd module add` toma los paquetes de la versión
   instalada del origen en uso.
3. **Los agentes pueden seguirlo**: un agente anterior a esta función
   ignora el anuncio y sigue leyendo el origen viejo. Publique primero una
   versión con el agente nuevo (los agentes se reemplazan con él) y deje que
   llegue a las instalaciones.

Luego anúncielo en cada canal:

```sh
qsdk origin move --channel stable --bucket VIEJO --region REGION_VIEJA --kms-key LLAVE_VIEJA \
  --to-bucket NUEVO --to-region REGION_NUEVA \
  --to-trust-anchor-arn ARN --to-profile-arn ARN --to-role-arn ARN \
  [--to-index-key llave-nueva.pem] [--note "por qué, para los administradores"]
```

A un origen que no es el de AWS (cualquier servicio compatible con S3, un
servidor HTTPS, otro registro), nombrarlo como lo hace `agent.toml`:

```sh
qsdk origin move --channel stable --bucket VIEJO --region REGION_VIEJA --kms-key LLAVE_VIEJA \
  --to-url https://releases.example.org/government-data --to-auth mtls \
  --to-registry registry.example.org:5000/government-data --to-registry-auth basic \
  --to-registry-username puller [--to-index-key llave-nueva.pem] \
  [--probe-from dir:/srv/releases/government-data] [--note "…"]
```

Un cambio con la forma propia de AWS (un bucket `s3://` sin prefijo, Roles
Anywhere, el ECR de la cuenta) se escribe en el índice como antes, y todo
agente que sigue cambios lo lee. Cualquier otro se escribe en un campo
propio que los agentes anteriores a esta forma ignoran: publique primero
una versión con el agente nuevo y deje que llegue a las instalaciones antes
de anunciar. El anuncio no lleva ningún secreto: los administradores de las
instalaciones ponen la llave de acceso del nuevo origen o la contraseña de
su registro con `qd origin set`, o el servidor ya las tiene. Un origen
HTTPS con una CA privada necesita `ca_file` ya en el `agent.toml` de las
instalaciones (se conserva en un cambio).

Primero lee el índice del nuevo origen con sus credenciales y niega un
anuncio que ninguna instalación podría seguir (sin índice allí, o uno que no
verifica con la llave anunciada); nombra las versiones que se ofrecen en el
origen viejo y faltan en el nuevo. `--skip-probe` cuando sus credenciales no
llegan al nuevo bucket. `qsdk publish` en el origen viejo conserva el
anuncio; `qsdk origin cancel` lo retira (las instalaciones que ya se
movieron se quedan donde fueron: `qd origin revert` allí).

**Mantenga el origen viejo sirviendo** hasta que todas las instalaciones se
hayan movido: los reportes en el nuevo origen (`reports/<instalación>/`, un
reporte `check` por cada prueba) dicen cuáles lo hicieron; un origen HTTPS
no guarda reportes, así que pregunte a las instalaciones (`qd origin show`,
**Configuración → Actualizaciones**). Luego retirarlo.

Una máquina unida descarga las imágenes de la versión instalada por su
nombre completo: una unida después del cambio, antes de que la instalación
se actualice a una versión publicada en el nuevo origen, no puede descargar
las imágenes del registro viejo (lo dice en su log). Actualice primero la
instalación, o una las máquinas antes del cambio.

## Para quien publica: un origen que no es el de AWS

`qsdk publish`, `withdraw`, `support` y `origin move|cancel` escriben el
almacén que nombra `--to`:

- `--to s3://BUCKET/PREFIJO`: el S3 de AWS (las credenciales del entorno),
  o cualquier servicio compatible con S3 con `--endpoint URL` (estilo ruta;
  su llave en `QSDK_STORE_ACCESS_KEY_ID` y `QSDK_STORE_SECRET_ACCESS_KEY`);
- `--to dir:RUTA`: un árbol de carpetas con la forma del bucket, que
  cualquier servidor HTTPS estático o CDN sirve tal cual (solo archivos, sin
  listado). Allí no se guardan reportes.

Las imágenes van primero al registro. ECR como antes; cualquier otro
registro OCI con `qsdk push-images --registry HOST[:PUERTO][/RUTA] IMAGEN…`
(su usuario en `QSDK_REGISTRY_USER` y `QSDK_REGISTRY_PASSWORD`, entregados
a Docker por su entrada estándar), que imprime cada imagen fijada por el
digest que respondió el registro, como la nombra el archivo de la versión.
`qsdk publish --registry HOST[:PUERTO][/RUTA]` revisa allí cada imagen de la
versión por digest (`--registry-ca ARCHIVO` para una CA privada) antes de
firmar el índice, y el escaneo las lee de allí. El índice se sigue firmando
con la llave KMS.

Una máquina unida descarga las imágenes de su rol con la credencial que le
entrega el servidor principal: `ecr` y `basic` funcionan tal cual; `none`
funciona con un registro abierto a ellas; con `mtls`, y con un registro de
CA privada, el Docker de cada máquina unida debe confiar en él
(`/etc/docker/certs.d/HOST:PUERTO/`) y el registro debe aceptar su
certificado de máquina.

## Lista: un cambio del dominio público del proyecto

La dirección de la guía pública vive en un solo lugar, la variable
`DOCS_PUBLIC_URL` del repositorio de la documentación (su CI niega un
archivo que nombre el dominio), y su DNS en `infra/aws` (`site_domain`).
Ninguna instalación depende del dominio público: una instalación llega a su
origen de versiones en AWS por bucket y cuenta, y muestra y envía por correo
su propio dominio. En orden:

1. **DNS y certificados**: la zona del nuevo dominio; `site_domain` con
   él en un segundo apply de `infra/aws` (o un workspace propio), el TXT de
   verificación de GitHub Pages para el nuevo dominio.
2. **El sitio público**: el dominio propio de GitHub Pages cambiado al
   nuevo, `DOCS_PUBLIC_URL` cambiada, el sitio publicado otra vez (sus
   enlaces canónicos lo siguen). El dominio viejo responde con una
   redirección a la misma ruta en el nuevo (un sitio de Pages pequeño o un
   bucket que redirige con el nombre viejo), mientras buscadores y
   marcadores se mueven.
3. **Textos que lo nombran**: el perfil de la organización en GitHub y
   cualquier material fuera de los repositorios.
4. **El origen de versiones**, solo si también se mueve (una cuenta o un
   bucket nuevos con el nombre nuevo): publique allí y anuncie el cambio
   como arriba; las instalaciones lo siguen, con ambos orígenes sirviendo
   mientras tanto.
5. **Valores por defecto en una versión**: el de `site_domain` y cualquier
   ejemplo que nombre el dominio viejo, cambiados en la siguiente versión
   (nunca una versión solo para eso).
6. **Retirar el dominio viejo**: cuando las redirecciones ya no tengan
   tráfico y todas las instalaciones reporten desde el nuevo origen.
