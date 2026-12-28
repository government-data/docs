---
title: Vulnerabilidades y actualizaciones de seguridad
description: "Para quien da soporte a una instalación o publica sus versiones: cómo la plataforma mantiene parchadas sus imágenes, el análisis de vulnerabilidades que pasa cada versión antes de publicarse, por qué las actualizaciones del sistema operativo de los servidores son de TI, lo que qd doctor le reporta a TI y qué vigilar cuando TI actualiza Docker o reinicia un servidor."
sidebar:
  label: Actualizaciones de seguridad
---

**Para** quien da soporte a una instalación (una consola en sus servidores)
y quien publica sus versiones. **Al final** se sabe qué se revisa antes de que
una versión llegue a una instalación, qué reporta la plataforma sobre sus
servidores y qué queda a cargo de TI de la empresa.

## Dos capas

- **Las imágenes** que ejecuta cada módulo (las propias y las de terceros
  que trae, como PostgreSQL, Traefik, Trino o Grafana) se revisan en busca
  de vulnerabilidades conocidas antes de publicar una versión, y otra vez en
  la integración continua (CI) de cada módulo.
- **El sistema operativo de los servidores** (sus paquetes, su kernel, el
  propio Docker) lo parcha TI de la empresa, con su propio proceso: la
  plataforma no instala, configura ni aplica actualizaciones del sistema
  operativo. Reporta lo que ve para que TI actúe.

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

## Servidores: el sistema operativo es de TI

El instalador (`install.sh`, en el servidor principal) y el comando para
unir máquinas (en cada máquina unida) no tocan las actualizaciones del
sistema operativo: ni `unattended-upgrades`, ni configuración de apt o de
`needrestart`, ni paquetes retenidos. Lo único que instalan desde apt es
Docker, y solo si se pide (`--install-docker`, en un servidor que no lo
tiene), en las versiones que fijan.

Las actualizaciones de seguridad, las demás actualizaciones, los
reinicios y las actualizaciones del propio Docker siguen el proceso de la
empresa (su herramienta de parches, sus ventanas de mantenimiento). Los
comandos anteriores que aún traen `--security-updates on|off` (instalador)
o `QD_JOIN_SECURITY_UPDATES` (comando para unir) siguen funcionando: la
opción se ignora, con un aviso de una línea.

## Lo que qd doctor le reporta a TI

`sudo qd doctor` en el servidor principal agrega tres líneas para TI. Son
información: dicen `WARN` como mucho, nunca `FAIL`, y la plataforma no
aplica nada.

- **docker**: WARN cuando el Docker Engine o su complemento Compose es más
  antiguo que el soportado (Engine 29.4.1, Compose 5.1.3) o de otra
  versión mayor que aquella con la que se verifica la plataforma (Engine
  29.x, Compose 5.x), o cuando Docker no responde. Una actualización del
  sistema operativo que saca a Docker de ese rango se ve aquí.
- **reboot**: WARN cuando una actualización pidió reiniciar
  (`/var/run/reboot-required`), nombrando los paquetes que lo pidieron,
  para que TI lo programe.
- **security updates**: WARN cuando hay actualizaciones de seguridad
  pendientes (contadas con lo que apt instalaría ahora, con las listas de
  paquetes que tiene el servidor), para que TI las aplique.

En un servidor sin apt, `security updates` dice que no se revisó.
`qd doctor` aún no reporta las máquinas unidas: revisarlas con los mismos
comandos en cada máquina (`docker version`, `ls
/var/run/reboot-required`, `apt list --upgradable`).

## Cuando TI actualiza Docker o reinicia un servidor

- **Reinicio**: el agente (`government-data-agent.service`, servidor
  principal) y el agente de nodo (`qd-node.service`, máquinas unidas) son
  servicios de systemd habilitados al arranque, que inician después de
  Docker. Los contenedores de la plataforma tienen `restart:
  unless-stopped`, así que Docker los vuelve a iniciar cuando regresa.
  Reiniciar en una ventana de mantenimiento, fuera de los horarios de los
  cortes: mientras el servidor principal está abajo se detienen la web,
  las API y las programaciones, y el trabajo en curso se interrumpe.
  Reiniciar las máquinas unidas de una en una; mientras la máquina del lago
  está abajo nadie lee ni escribe en el lago.
- **Actualización de Docker**: reiniciar Docker detiene todos los
  contenedores de ese servidor hasta que vuelve (`systemctl restart
  docker` o el reinicio que hace la actualización del paquete). Mantener
  Docker habilitado al arranque (`systemctl is-enabled docker`), quedarse
  en la versión mayor soportada y correr `sudo qd doctor` después: `docker`
  y `modules` deben decir `PASS`.
- Un contenedor detenido a mano (`docker stop`) sigue detenido después de
  reiniciar Docker: `restart: unless-stopped` lo respeta.

## Siguientes pasos

- [Instalar](../install/): las opciones del instalador.
- [El agente (qd)](../stack/agent/#sus-comandos): todos los comandos.
- [Logs y alertas](../logs-and-alerts/): seguir lo que pasa cuando la
  plataforma ya corre.
