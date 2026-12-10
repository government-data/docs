---
title: Vulnerabilidades y actualizaciones de seguridad
description: "Para quien da soporte a una instalación o publica sus versiones: cómo la plataforma mantiene parchadas sus imágenes y sus servidores, el análisis de vulnerabilidades que pasa cada versión antes de publicarse, las actualizaciones automáticas de seguridad de los servidores y lo que dice qd doctor cuando falta un reinicio o una actualización."
sidebar:
  label: Actualizaciones de seguridad
---

**Para** quien da soporte a una instalación (una consola en sus servidores)
y quien publica sus versiones. **Al final** sabes qué se revisa antes de que
una versión llegue a una instalación, qué parchan los servidores por sí
solos y qué queda en tus manos.

## Dos capas

- **Las imágenes** que ejecuta cada módulo (las propias y las de terceros
  que trae, como PostgreSQL, Traefik, Trino o Grafana) se revisan en busca
  de vulnerabilidades conocidas antes de publicar una versión, y otra vez en
  la integración continua (CI) de cada módulo.
- **El sistema operativo de los servidores** aplica sus propias
  actualizaciones de seguridad cada día, solo, sin reiniciar.

## Imágenes: analizadas antes de publicar una versión

`qsdk publish` lee cada imagen que nombra la versión con
[Trivy](https://trivy.dev), fijado por versión y digest, antes de subir o
firmar nada:

- Una vulnerabilidad de severidad **CRITICAL** (el umbral;
  `--scan-threshold HIGH` rechaza también las HIGH) rechaza la versión, nombrando cada
  imagen, paquete, vulnerabilidad y la versión que la corrige.
- Una imagen que no se puede analizar también la rechaza: nunca se publica
  una versión sin leer.
- El resultado, conteos por severidad de cada imagen, lo que bloqueó y lo
  que dejó pasar una excepción, se escribe en la publicación junto a sus
  paquetes, `reports/<versión>/image-scan.json` (y, con `--scan-report
  ARCHIVO`, en el computador de quien publica, aunque se rechace).
- `qsdk scan IMAGEN…` hace la misma revisión sobre imágenes antes de armar
  una versión.

### Excepciones

Una vulnerabilidad que no alcanza a la plataforma (la función vulnerable
nunca se llama, el paquete no se usa en ejecución) o que aún no tiene
corrección puede dejarse pasar, por un tiempo, con la lista de excepciones:
por omisión `scan-allowlist.yaml` junto al archivo de la versión, o
`--scan-allowlist ARCHIVO`. Usa el formato propio de Trivy, así la CI de
cada módulo lee el mismo archivo (`.trivyignore.yaml` en su repositorio):

```yaml
vulnerabilities:
  - id: CVE-2026-0001
    statement: la imagen web sirve archivos estáticos; el módulo vulnerable no se carga. Lo corrige nginx 1.30.7.
    expired_at: 2027-01-31
```

Cada entrada necesita una **justificación** (`statement`: por qué, y qué
la corregirá) y un **vencimiento** (`expired_at`, una fecha escrita sin
comillas). Pasado el vencimiento, la entrada rechaza la versión, siga o no
la vulnerabilidad: una excepción se vuelve a revisar, nunca se olvida.

### En la CI de cada módulo

Cada repositorio que construye una imagen la analiza en su CI con el mismo
Trivy fijado y la misma regla (CRITICAL falla, excepciones en
`.trivyignore.yaml` con justificación y vencimiento vigente), también cada
semana: una vulnerabilidad puede publicarse contra una imagen que nadie
cambió. El resumen del trabajo muestra los conteos por severidad. Las
dependencias se auditan igual (Rust con `cargo deny`, npm con `pnpm
audit`, Python con `pip-audit`), y Renovate propone las actualizaciones,
agrupadas una vez por semana, y una corrección de seguridad de inmediato;
ninguna se fusiona sola.

## Servidores: actualizaciones automáticas de seguridad

El instalador (`install.sh`, en el servidor principal) y el comando para
unir máquinas (en cada máquina unida) configuran las actualizaciones de
seguridad del propio sistema operativo en Ubuntu y Debian:

- **Solo actualizaciones de seguridad**, del origen de seguridad de la
  distribución, una vez al día (`unattended-upgrades`). Las demás
  actualizaciones son tuyas, en una ventana de mantenimiento.
- **Sin reinicio automático.** Una actualización que lo necesita (un kernel
  o una biblioteca de C nuevos) te espera; `qd doctor` lo dice.
- **Docker nunca cambia solo.** Los paquetes de Docker (el motor, su línea
  de comandos, containerd y el complemento Compose, también `docker.io`,
  `containerd` y `runc` de la distribución) quedan fuera de las
  actualizaciones automáticas; los que instaló el instalador quedan
  retenidos en las versiones que fija. Reiniciar Docker detendría todos los
  servicios de la plataforma.
- La configuración está en
  `/etc/apt/apt.conf.d/52quality-data-security-updates`.

Un servidor que parchan las herramientas propias de la empresa las
conserva: ejecuta el instalador con `--security-updates off`, o el comando
para unir con `QD_JOIN_SECURITY_UPDATES=off`. En otra distribución el
instalador dice que las actualizaciones son tuyas y no cambia nada.

## Lo que dice qd doctor

`sudo qd doctor` en el servidor principal agrega dos líneas:

- **reboot**: WARN cuando una actualización pidió reiniciar
  (`/var/run/reboot-required`), nombrando los paquetes que lo pidieron.
  Reinicia el servidor en una ventana de mantenimiento: los servicios de la
  plataforma vuelven a arrancar solos.
- **security updates**: WARN cuando hay actualizaciones de seguridad
  pendientes (contadas con lo que apt instalaría ahora), o cuando no son
  automáticas en este servidor. Se aplican en menos de un día; para
  aplicarlas ya: `sudo apt-get update && sudo apt-get upgrade`.

Un WARN no hace fallar a `qd doctor`; solo un FAIL.

## Siguientes pasos

- [Instalar](../install/): las opciones del instalador.
- [El agente (qd)](../stack/agent/#sus-comandos): todos los comandos.
- [Logs y alertas](../logs-and-alerts/): seguir lo que pasa cuando la
  plataforma ya corre.
