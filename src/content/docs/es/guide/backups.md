---
title: Respaldos y recuperación
description: "Para quien opera el servidor de la instalación: qué respalda el agente y qué deja fuera, cómo copiar cada respaldo fuera del servidor a un bucket compatible con S3, cifrado, y cómo devolver la instalación a un servidor nuevo desde esa copia."
sidebar:
  label: Respaldos y recuperación
---

**Para** quien opera el servidor de la instalación: tienes una consola en
el servidor del núcleo y `sudo`. **Al final** cada respaldo queda también
fuera del servidor, cifrado, tú guardas la llave que lo lee y sabes cómo
devolver la instalación a un servidor nuevo si el anterior se pierde.

## Qué guarda un respaldo

El [agente](../stack/agent/) toma un respaldo antes de cada actualización
y, una vez definido un destino (abajo), uno propio cada día en que ninguna
actualización lo hizo. Un respaldo es una carpeta bajo
`/var/lib/quality-data/backups/`, con su hora por nombre
(`20261209T032257456Z`); ahí se guardan los 10 más nuevos. Contiene:

- cada base de datos del PostgreSQL de la instalación (la del núcleo, la de
  Quality Data, la del orquestador, la de Superset), cada una volcada y
  leída de nuevo completa, y los roles con sus contraseñas (`globals.sql`);
- los volúmenes que cada módulo marca como críticos: la llave de Ajustes
  del núcleo, el catálogo de Quality Data (Dolt), la base de Grafana, los
  catálogos del motor de consultas;
- los archivos que cada módulo marca como llaves: el `.env` y los secretos
  del núcleo, la CA de la instalación, las llaves de firma de los módulos.

Quedan fuera a propósito; el manifiesto de cada módulo dice por qué:

| Fuera | Por qué |
|---|---|
| Los certificados Let's Encrypt de la web | Traefik los emite de nuevo al primer arranque. |
| La caché y las sesiones de Superset (Valkey) | Se rehacen desde Trino; las personas inician sesión de nuevo. |
| Los datos locales de Loki, Mimir y Alloy | Bitácoras de escritura: los logs y las métricas están en el lago. Un servidor perdido pierde lo que aún no se envió, unas dos horas como mucho. |
| La carpeta de datos de PostgreSQL | Sus bases de datos están en los volcados. |
| El lago (RustFS) | Lo guarda su réplica, no los respaldos. |
| Los workers de Trino y el spill del motor de consultas | Archivos de trabajo. |

Las máquinas del lago y los workers de Trino guardan sus propias piezas: no
están en el respaldo del maestro ni en su copia fuera del servidor.

## Guarda una copia fuera del servidor

Un respaldo en el servidor se pierde con el servidor. Dale al agente un
bucket de un servicio compatible con S3 (AWS S3, MinIO, RustFS, Ceph, el
almacenamiento de objetos de un proveedor) y una llave de acceso que pueda
listar, leer, escribir y borrar en él. Usa un bucket solo para esto, mejor
en otro sitio u otra cuenta.

1. Define el destino. El secreto de la llave de acceso se lee de la
   entrada estándar, nunca de la línea de comandos:

   ```console
   $ sudo qd backup remote set --bucket entity-qd-backups \
       --endpoint https://s3.example.org:9000 --access-key-id QDBACKUP01
   secret access key:
   target s3://entity-qd-backups/quality-data at https://s3.example.org:9000 written to /etc/quality-data/offsite/target.toml (0600)
   new backup key 6e0e334fa34b67cc: run `qd backup key show` and keep its text off this server; without it no copy can be read on another server
   s3://entity-qd-backups/quality-data at https://s3.example.org:9000 answers: listed (0 copies), a probe written, read back and deleted
   ```

   Sin `--endpoint` es AWS S3 (`--region`, por defecto `us-east-1`).
   `--prefix` es la carpeta en el bucket (por defecto `quality-data`).

2. **Guarda la llave de respaldo fuera del servidor.** Cada copia se cifra
   (AES-256-GCM) en el servidor con una llave que solo él tiene; quien
   administra el bucket no lee nada. Sin esa llave nadie puede leer
   ninguna copia. Imprímela una vez y guarda la línea en un gestor de
   contraseñas o una caja fuerte:

   ```console
   $ sudo qd backup key show
   the backup key 6e0e334fa34b67cc: keep this line off this server (a password manager, a safe); with the target it reads every copy
   qdbk1:…
   ```

3. Toma un respaldo ahora y mira que se copie:

   ```console
   $ sudo qd backup
   the service runs: it takes the backup and copies it at its next round (within a minute); qd backup status says how it went
   $ sudo qd backup status
   target:   s3://entity-qd-backups/quality-data at https://s3.example.org:9000 (keep 14 copies, 30 days; a backup every 24 h)
   key:      6e0e334fa34b67cc
   backup:   20261209T032257456Z  copied 2026-12-09 03:23:10 UTC
   ```

Desde entonces el servicio copia cada respaldo completo antes de un minuto
de tomarlo, incluido el de antes de cada actualización, y toma uno propio
cada 24 horas (`--every-hours`, 0 para nunca). Guarda las 14 copias más
nuevas (`--keep`) y ninguna de más de 30 días (`--keep-days`), sin borrar
nunca la más nueva; con ambos en 0 no borra ninguna y deciden las reglas
del propio bucket (la llave de acceso puede entonces no tener permiso de
borrar; un bloqueo de objetos o el versionado protegen las copias de un
servidor comprometido).

`qd backup list` lista las copias del bucket; `qd backup verify NOMBRE` lee
una en una carpeta temporal, revisa cada parte y el SHA-256 de cada
archivo, y la borra.

### Vigílalo

`qd doctor` dice si está funcionando:

| Línea | Qué significa | Qué hacer |
|---|---|---|
| `PASS off-host backups: 14 whole copies …` | La copia más nueva es reciente. | Nada. |
| `WARN off-host backups: none` | Sin destino: los respaldos están solo en este servidor. | Definir uno (arriba). |
| `WARN off-host backups: the newest copy … is 50 h old` | Las copias se detuvieron (la línea termina con la última falla). | `qd backup status`, `journalctl -u quality-data-agent`. |
| `WARN off-host backups: … does not answer` | No se alcanza el bucket. | La red, el endpoint, la llave de acceso. |
| `WARN backup key: key … was never shown` | Nadie tiene la llave. | `qd backup key show` y guardarla. |
| `WARN backups: the newest … is … h old` | No hay respaldos recientes aquí. | `qd backup`. |

La edad que avisa es de 36 horas (`--warn-after-hours`).

## Devuelve la instalación a un servidor nuevo

Cuando el maestro se pierde, en un servidor nuevo:

1. Instala **la misma versión** en que se tomó la copia, con **el mismo
   dominio y el mismo nombre de máquina** (el nombre y la versión de la
   copia salen en `qd backup list` y `qd backup verify NOMBRE`): ver
   [Instalar](../install/) (`install.sh --version`). Añade o quita módulos
   para tener los mismos.
2. Detén el servicio del agente, define el mismo destino y dale la llave:

   ```console
   $ sudo systemctl stop quality-data-agent
   $ sudo qd backup remote set --bucket entity-qd-backups \
       --endpoint https://s3.example.org:9000 --access-key-id QDBACKUP01
   $ sudo qd backup key import --replace
   backup key (qdbk1:…):
   the backup key 6e0e334fa34b67cc imported to /etc/quality-data/offsite/backup.key
   ```

   `remote set` creó una llave nueva en este servidor; `--replace` pone la
   tuya en su lugar (la otra se guarda al lado).
3. Restaura:

   ```console
   $ sudo qd restore --from-remote 20261209T032257456Z
   read back /var/lib/quality-data/backups/20261209T032257456Z (7 files, platform 1.4.0, installation …), every file checked
   databases, volumes and keys restored
   app-machine: …
   updater-certificate: …
   every module started and healthy
   restored: start the service again: systemctl start quality-data-agent
   $ sudo systemctl start quality-data-agent
   ```

   Lee la copia y la revisa antes de detener nada; ahí rechaza una copia
   de otra versión o de otros módulos, o una cifrada con otra llave. Luego
   detiene todos los módulos, da a los roles sus contraseñas de la copia,
   crea de nuevo cada base de datos desde su volcado, devuelve los
   volúmenes y las llaves (el `.env` anterior, la CA), hace que la CA
   restaurada firme de nuevo la máquina de este servidor y el agente, y
   arranca los módulos. Si algo falla después de detenerlos, quedan
   detenidos y la copia queda en `/var/lib/quality-data/backups/`.
4. Revisa con `qd doctor`. La CA de la instalación vuelve a ser la
   anterior: los navegadores y las máquinas que confiaban en ella siguen
   confiando.

Las máquinas del lago y los workers de Trino no están en la copia. Si
sobrevivieron, siguen funcionando con el maestro restaurado; si no, une
máquinas nuevas (**Configuración**, **Máquinas**).
