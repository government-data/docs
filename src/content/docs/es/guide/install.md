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

## Antes de empezar

- Un servidor Linux (Ubuntu, Debian, Red Hat Enterprise Linux o uno
  derivado) con Docker y su complemento Compose, los puertos 80 y 443
  libres y acceso como root (`sudo`) para quien lo instala.
- Salida a internet desde el servidor por HTTPS, el protocolo web seguro:
  de ahí descarga sus versiones y actualizaciones. Nada en internet se
  conecta al servidor.
- El nombre con el que la gente va a entrar, por ejemplo
  `datos.example.org`, apuntando al servidor en tu red.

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
  contraseña; `--timezone` fija la zona horaria de la plataforma (un
  nombre IANA, como `America/Bogota` o `UTC`); `--install-docker` instala
  Docker en Ubuntu 24.04 o 22.04 o Debian 12 si el servidor no lo tiene.
  Las tres son opcionales.
- La primera vez se detiene con código de salida 10 e imprime la
  solicitud de certificado del servidor. La firmas en tu
  máquina (`qsdk sign-enrolment`) y corres el mismo comando otra vez agregando `--certificate certificate.pem`.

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
