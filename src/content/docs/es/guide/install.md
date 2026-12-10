---
title: Instalar Government Data
description: El instalador que pone Government Data en un servidor de la organización, lo que el servidor necesita y el comando que lo corre.
sidebar:
  label: Instalar
---

**Para** quien da soporte a una instalación y la deja en el servidor de la
organización. El instalador deja el núcleo de la plataforma y el agente,
que luego instala cada módulo de la versión, Quality Data entre ellos.
**Al terminar**, la plataforma corre en el servidor y su primer
administrador tiene un enlace para elegir su contraseña.

## Requisitos

### Máquinas

Una instalación corre en varias máquinas Linux: el servidor principal,
donde corre el instalador, y las máquinas que se le unen después desde
**Configuración**, **Ejecución**. Los tamaños son puntos de partida
propuestos para una primera instalación, no mediciones: el lago se
dimensiona según los datos que va a copiar de las fuentes.

| Máquina | Cuántas | Disco | CPU | RAM | La gente entra a ella |
| ------- | ------- | ----- | --- | --- | --------------------- |
| Servidor principal | 1 | 500 GB SSD | 8 vCPU | 32 GB | Sí, por el 443 (HTTPS) |
| Servidor del lago | 1 | 4 × 4 TB | 4 vCPU | 16 GB | No |
| Worker de Trino | 1 para empezar; más para datos grandes | 100 GB SSD | 8 vCPU | 16 GB | No |
| Réplica del lago (opcional) | 1, en otra sede | Como el lago | 2 vCPU | 8 GB | No |

Lo que primero se llena en cada una: la memoria del servidor principal
(tiene más servicios a la vez), la memoria del worker (una consulta corre
en ella y pasa a su disco cuando no cabe) y el disco del lago (crece con
cada corte).

### Software, en cada máquina

- **Linux con systemd**: Ubuntu, Debian, Red Hat Enterprise Linux o uno
  derivado.
- **Docker Engine 29.4.1 o posterior con su complemento Compose 5.1.3 o
  posterior.** El instalador rechaza uno más viejo. En el servidor
  principal, `--install-docker` lo instala en Ubuntu 24.04 o 22.04 o
  Debian 12 si no lo hay; en los demás casos, instálalo antes.
- **Acceso como root** (`sudo`) para quien instala.
- `curl`, `sha256sum` y `base64`, presentes en casi todos los sistemas;
  una máquina que se une usa además `sed` y `getent`.

### Red y nombres

- **Una red privada entre las máquinas.** La gente solo llega al puerto
  HTTPS (443) del servidor principal; en él, los puertos 80 y 443 deben
  estar libres.
- **La dirección que escribe la gente**, como `datos.example.org`, en tu
  DNS apuntando al servidor principal.
- **El nombre de máquina del servidor principal**, que las demás máquinas
  puedan resolver (DNS o `/etc/hosts`): una máquina que se une se detiene
  si no lo resuelve.
- **Salida HTTPS desde el servidor principal** al origen de las
  versiones: por defecto los puntos de acceso públicos de AWS para S3, ECR
  e IAM Roles Anywhere; o el almacén y el registro que nombre quien publica
  (abajo). De ahí llegan las versiones y las actualizaciones. Nada en
  internet se conecta a la instalación.
- **Desde los workers de Trino, los puertos propios de las bases de datos
  de origen**, como el 1433 de SQL Server.
- **Relojes sincronizados** en todas las máquinas (NTP): los certificados
  internos duran cerca de un día.

### Certificado y cuentas

- **El certificado de la web**, uno de tres: el propio de tu organización
  (`--tls-cert` y `--tls-key`); uno de Let's Encrypt (`--tls-mode acme`,
  con DNS público para la dirección y el puerto 80 abierto); o, por
  defecto, uno que firma la propia CA de la instalación, en la que deben
  confiar los equipos que abren la plataforma.
- **El servidor de correo de la organización** (SMTP u Office 365), para
  enviar a la gente su enlace de activación.
- **Un usuario de solo lectura en cada base de datos de origen**, para los
  datos a medir.

## Correr el instalador

El instalador de Government Data corre en el servidor, como root. Revisa el servidor, lo registra con su certificado (la
única forma en que el servidor demuestra quién es al descargar una versión),
descarga la versión a instalar, comprueba su firma, genera las contraseñas
de la instalación, arranca la plataforma y la deja arrancando con el
servidor. Correrlo otra vez hace solo lo que falta y conserva los datos y
las contraseñas.

El comando, como root, en la carpeta con el instalador, el agente y la
clave del índice que vienen con la instalación:

```sh
sudo ./install.sh --code CODIGO \
  --index-key index-key.pem \
  --machine-name qd-master.example.org \
  --agent ./quality-data-agent \
  --admin-email admin@example.org \
  --timezone America/Bogota \
  --install-docker
```

- `--code` es el código de la instalación: se genera automáticamente al
  crearla y queda asociado a ella, no hay que pedirlo. Lleva el
  identificador de la instalación y la dirección que escribe la gente
  (`--domain`). No es un secreto.
- `--admin-email` crea el primer administrador con ese correo e imprime,
  solo en esa terminal, su enlace de un solo uso para elegir la
  contraseña. Lo imprime una sola vez: si vuelves a correr el comando no
  imprime otro (el que ya entregaste sigue sirviendo); agrega
  `--admin-link`, o corre `qd admin-link CORREO`, para obtener uno nuevo; `--timezone` fija la zona horaria de la plataforma (un
  nombre IANA, como `America/Bogota` o `UTC`); `--install-docker` instala
  Docker en Ubuntu 24.04 o 22.04 o Debian 12 si el servidor no lo tiene.
  Las tres son opcionales.
- `--restore-from KIT` instala un maestro nuevo directamente sobre la
  copia más nueva de uno perdido, con su kit de recuperación: ver
  [Respaldos y recuperación](../backups/#devolver-la-instalación-a-un-maestro-nuevo).
- El instalador no toca las actualizaciones del sistema operativo del
  servidor: son de TI de la empresa, con su propio proceso; `qd doctor`
  reporta un reinicio pendiente, actualizaciones de seguridad en espera y
  un Docker fuera de las versiones soportadas (ver [Actualizaciones de
  seguridad](../security-updates/)). `--security-updates`, de comandos
  anteriores, se ignora.
- La primera vez se detiene con código de salida 10 e imprime la
  solicitud de certificado del servidor. La firmas en tu
  máquina (`qsdk sign-enrolment`) y corres el mismo comando otra vez agregando `--certificate certificate.pem`.

### Desde un origen que no es el de AWS

Cuando quien publica sirve las versiones desde otro lugar (cualquier
servicio compatible con S3, un servidor HTTPS o CDN, otro registro; vea
[Origen de las versiones](../release-origin/)), nómbrelo en lugar de
`--code`:

```sh
sudo ./install.sh --installation ID --domain datos.example.org \
  --origin-url https://releases.example.org/quality-data --origin-auth mtls \
  --registry registry.example.org:5000/quality-data \
  --registry-auth basic --registry-username puller --registry-password-file registry-password \
  [--origin-ca-file ca.pem] \
  --index-key index-key.pem --machine-name qd-master.example.org \
  --agent ./quality-data-agent
```

- `--origin-url` es `s3://BUCKET[/PREFIJO]` (con `--origin-auth
  roles-anywhere` y los tres ARN y `--region`, `access-key` con
  `--access-key-file`, o `none`; `--origin-endpoint URL` para un servicio
  compatible con S3) o `https://HOST[:PUERTO]/RUTA` (`--origin-auth mtls`,
  el servidor pide el certificado de este servidor, o `none`).
- `--registry` es cualquier registro OCI; `--registry-auth` es `basic`
  (con `--registry-username` y `--registry-password-file`), `mtls` o
  `none` (por defecto); sin él y con `roles-anywhere`, el ECR de la cuenta.
- `--origin-ca-file` nombra una CA privada con la que se verifican el
  almacén y el registro.
- Los secretos pasan de sus archivos solo a archivos que lee root bajo
  `/etc/quality-data/origin/`, nunca a `agent.toml`; los archivos dados se
  pueden borrar después. El agente lee el `agent.toml` que esto arma antes
  de dejarlo.

Sea cual sea el origen, el instalador y el agente verifican la firma del
índice con la llave fijada, el SHA-256 de cada paquete y las imágenes por
digest.

En el instalador van dos nombres y una dirección, y los comprueba:

- **La dirección que escribe la gente** (`--domain`), como
  `datos.example.org`.
- **El nombre de máquina del propio servidor** (`--machine-name`), el
  nombre con el que lo alcanzan las demás máquinas de la instalación. No
  puede ser la dirección que escribe la gente: el instalador rechaza que
  sean iguales.
- **La dirección del servidor** en la red por la que lo alcanzan las
  máquinas unidas (`--address`). Si se omite, el instalador conserva la que
  tenía o toma la dirección de la ruta por defecto del servidor, y dice
  cuál.

Correr el instalador otra vez con un ajuste cambiado vuelve a crear solo
los servicios del núcleo que lo leen y reinicia el agente, así que el
cambio se aplica enseguida.

## Después de instalar

`sudo qd doctor` revisa lo que la instalación necesita y dice cómo
corregir lo que falla; `sudo qd status` muestra la versión instalada y
sus módulos. Todos los comandos del agente están en [El agente
(qd)](../stack/agent/#sus-comandos).

## Lo que entregas

La dirección que escribe la gente y el enlace de un solo uso del primer
administrador para elegir su contraseña, con su correo; y, si el navegador
advierte sobre el certificado del sitio, qué certificado instalar como
confiable en los equipos que van a entrar. Desde ahí el administrador
sigue [Primeros pasos: administrador](../start-admin/).
