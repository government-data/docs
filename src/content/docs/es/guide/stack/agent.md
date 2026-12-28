---
title: El agente de la instalación (qd)
description: El programa en el servidor de la instalación que instala y actualiza cada módulo a partir de versiones firmadas, respaldando primero y volviendo atrás por sí solo si una actualización falla.
sidebar:
  label: El agente (qd)
---

**Dónde corre:** en el servidor del núcleo, como un servicio del sistema,
fuera de los contenedores que maneja.

## Qué hace

`qd` es el agente de la instalación. Instala, configura y actualiza la
plataforma y sus módulos, y nada más puede cambiarlos:

- **enrolar**: cuando se monta la instalación, crea la llave privada
  propia de la instalación, que nunca sale del servidor, y una solicitud de
  certificado. Una vez firmada esa solicitud, el certificado es la
  identidad de la instalación ante las versiones publicadas en AWS (ver
  [Actualizaciones desde AWS](../aws/)).
- **instalar** la plataforma por primera vez.
- **revisar** y **actualizar**: lee el índice de versiones firmado y,
  cuando a esta instalación le toca una versión nueva, la aplica.
- **añadir** y **quitar** módulos, a partir de sus manifiestos.

## Sus comandos

En el servidor del núcleo, como root, `qd` (el nombre corto de
`government-data-agent`) es la línea de comandos del agente. `qd --help`
lista todos los comandos. Los ejemplos muestran lo que imprime cada uno,
en inglés como lo imprime el agente; nombres, direcciones e
identificadores son inventados, y `…` marca lo que se recorta.

```console
$ sudo qd --version
government-data-agent 0.25.2
```

Si lo corre otro usuario, el comando se detiene antes de hacer nada y lo
dice, con código de salida 2 (solo `qd version`, `qd code show` y
`qd --help` corren para cualquiera):

```console
$ qd status
error: qd runs as root (it reads the installation's keys and certificates and drives Docker): run it as root: sudo qd status
```

`qd version` imprime la misma línea. El agente se reemplaza por el que
trae cada versión de la plataforma (ver [El agente y `qd-node` se
actualizan solos](#el-agente-y-qd-node-se-actualizan-solos)), así que su
versión sigue a la de la plataforma.

### Ver cómo está la instalación

#### `qd status`

Lo instalado (la versión de la plataforma y sus módulos), la fase de la
actualización y su último resultado, y una instalación en curso. Código de
salida 1 si no hay nada instalado.

```console
$ sudo qd status
version:  1.4.0
agent:    0.25.2 (replaced itself at 2026-12-09T15:02:11Z, from 0.25.1)
phase:    idle
modules:
  core 1.4.0
  docs 0.7.0
  lake-rustfs 0.8.0
  observability 0.1.0
  orchestrator 0.2.0
  engine-trino 0.1.4
  bi-superset 0.2.0
  quality 1.4.0
  query-trino 0.2.1
```

Cuando la última actualización no terminó **Actualizada**, `why:` dice qué
falló: el módulo y el servicio, y después las últimas líneas de cada
contenedor que falló (ver [Cuando una actualización
falla](#cuando-una-actualización-falla)).

Con el lago bajo DRBD, `lake:` dice cómo guarda el lago la actualización en
curso (`the copy on lake-2 is kept apart (update-1.5.0-…)`, `dumped (…)`),
y después de una actualización que terminó **Actualizada**, cómo lo guardó
(ver [Los datos del lago antes de cada
actualización](../../lake/backups-and-the-lake/#los-datos-del-lago-antes-de-cada-actualización)).

`agent:` es la versión del propio agente y, si se reemplazó a sí mismo,
desde cuál. Debajo, `a release's agent is on trial` mientras el primer
arranque de un agente nuevo no ha terminado, y `the release's agent X did
not take over: …` cuando se volvió a poner el anterior (ver [Si el nuevo
no arranca](#si-el-nuevo-no-arranca)).

Cuando quien publica retiró la versión instalada o terminó su soporte,
`support:` lo dice con la versión a la que actualizar, y `urgent:` nombra
una versión ofrecida que no espera la ventana (ver [Versiones retiradas,
sin soporte y urgentes](#versiones-retiradas-sin-soporte-y-urgentes)):

```console
support:  WARN 1.4.1 was withdrawn by its publisher: loses rows on a reload; update to 1.4.2 (qd update)
urgent:   1.4.2 does not wait for the window (automatic mode)
```

#### `qd doctor`

Revisa lo que la instalación necesita: que el dominio y el nombre de
máquina resuelvan, los certificados de la web e interno, que el núcleo
responda la versión instalada de su módulo (una versión de la plataforma
que solo cambia otros módulos deja la del núcleo como estaba), la salud de
cada módulo, si la versión instalada sigue con soporte y los parches del
propio servidor. Una revisión que falla dice `FAIL` y cómo corregirla;
`support` dice `WARN` cuando quien publica retiró la versión instalada o
terminó su soporte, con la versión a la que actualizar (según el índice
que el servicio leyó en su última revisión, hace a lo sumo una hora);
`docker`, `reboot` y `security updates` dicen `WARN`, para TI del
servidor (las actualizaciones de su sistema operativo son de TI), cuando
Docker está fuera de las versiones soportadas, el servidor necesita
reiniciar o tiene actualizaciones de seguridad pendientes (ver
[Actualizaciones de seguridad](../../security-updates/)). `clock` compara
el reloj de cada máquina unida con el del maestro, tal como lo midió el
núcleo cuando la máquina informó por última vez (se dejan fuera las
máquinas desconectadas o sin informe hace más de cinco minutos): `WARN`
por encima de 2 s, o cuando el servicio de hora de una máquina (o el del
propio maestro, `timedatectl`) dice que no está sincronizado, `FAIL` por
encima de 30 s; nombra cada máquina desviada, la peor primero, y si va
atrasada o adelantada (el lago rechaza las tablas Iceberg escritas con un
reloj un minuto desviado: revisar `chrony` o `systemd-timesyncd` en esa
máquina). Con el lago
bajo DRBD, `lake disk` dice `WARN` cuando el lago está lleno al 80 %
(`QD_DOCTOR_LAKE_FULL_PERCENT` fija otro umbral), `lake rollback point`
cómo guarda el lago la próxima actualización (una copia al día aparte, o un
volcado; `WARN` mientras una copia está aparte), y `lake backup room`,
cuando el lago se volcaría, `WARN` si una máquina del lago tiene menos
espacio del que necesita la copia del rol del lago (ver [Los discos de las máquinas del
lago](../../install/#los-discos-de-las-máquinas-del-lago)). Para los pools
del lago ([Pools del lago](../../lake/pools/)): `lake move` dice `WARN`
cuando el lago guarda más que el tamaño al que se aconseja el traslado a
pools, y en qué va un traslado mientras corre; `lake pool leaving` dice
`WARN` mientras un pool sale del lago (las escrituras del lago se pausan
hasta que sus tablas se registran de nuevo); `lake pools` da el espacio de
cada pool una vez trasladado el lago, `WARN` desde el mismo 80 %. Para los
respaldos: `lake backups` y `off-host backups` dicen qué tan reciente es
la copia más nueva en cada destino, `recovery kit` si se escribió un kit y
si aún alcanza las copias. No cambia nada; código de salida 1 si una
revisión falla (un `WARN` no).

```console
$ sudo qd doctor
PASS  domain: datos.example.org resolves
PASS  machine name: servidor-1 resolves
PASS  web certificate: the installation's CA: browsers need that CA trusted (ca.crt), the machines and modules trust it already
PASS  internal certificate: in place (qd renew renews it when due)
PASS  enrolment certificate: 364 days left; renewed by the agent at two thirds of its life
PASS  core: answers 1.4.0, the installed version
PASS  modules: every module healthy
PASS  clock: 2 machine(s) within 40 ms of the master
PASS  docker: Docker Engine 29.10.0, Compose 5.8.0
PASS  reboot: none pending
WARN  security updates: 3 OS security update(s) waiting, for IT to apply (managed by your IT's process, not by Government Data)
PASS  support: 1.4.0 is supported until 2027-06-30
```

#### `qd check [--download]`

Revisa de punta a punta el camino a las versiones publicadas:
credenciales, el índice firmado, el registro de imágenes y un reporte. Con
`--download`, además descarga cada paquete de la versión ofrecida y
comprueba su huella. No instala nada; el primer paso que falla lo termina
con `check FAIL` y el motivo.

```console
$ sudo qd check
settings        /etc/government-data/agent.toml
index           index/stable.json, sequence 12, 3 versions, signature verified with the pinned key
offer           none newer than 1.4.0
registry        123456789012.dkr.ecr.us-east-1.amazonaws.com (temporary credential received)
report          reports/qd-01m93q39sv1nbhh1y9ae5gvc05/20261205T150000Z-check-1.4.0.json
check           PASS
```

#### `qd config`

Lee y revisa los ajustes del propio agente (`/etc/government-data/agent.toml`).

```console
$ sudo qd config
installation: qd-01m93q39sv1nbhh1y9ae5gvc05
channel:      Stable
region:       us-east-1
bucket:       example-releases
state file:   /var/lib/government-data/updater/state.json
```

#### `qd origin show|check|set|revert`

El origen de las versiones, de donde la instalación toma sus versiones: el
bucket, la región, el registro y la llave del índice en uso, un cambio que
anunció quien publica (el servicio lo prueba y lo sigue solo), uno que
falló y el camino de vuelta. `set` y `revert` se niegan mientras corre el
servicio. Vea [El origen de las versiones y su
cambio](../../release-origin/).

### Dar acceso

#### `qd admin-link CORREO [--force]`

Imprime, solo en esa terminal, un enlace de un solo uso para elegir
contraseña: para el primer administrador, o para un administrador que
quedó sin acceso. `--force` genera un enlace nuevo para una cuenta que ya
eligió su contraseña. Si el correo saliente está configurado, el enlace
también se envía por correo.

```console
$ sudo qd admin-link ana@example.org
administrator created, pending: choose the password at
https://datos.example.org/activate#…

$ sudo qd admin-link ana@example.org
the account already chose its password: --force issues a link to choose another

$ sudo qd admin-link ana@example.org --force
choose the password at
https://datos.example.org/reset-password#…
```

### Actualizar

#### `qd update [--wait]`

Pide una actualización ya, como **Actualizar ahora** en la aplicación: el
servicio la empieza en su siguiente ronda, sin importar el modo ni la
ventana fijados en **Configuración**, **Actualizaciones**. `--wait` espera
y dice cómo terminó: `updated` (actualizada), `rolled_back` (volvió a la
versión anterior) o `nothing newer to install` (no hay nada más nuevo).
Código de salida 1 si no actualizó.

```console
$ sudo qd update --wait
update requested (8f0c2a1e-…): the agent starts it at its next round
updated 1.5.0 (from 1.4.0)
```

#### `qd restore [RESPALDO]`

La salida de una actualización **crítica**. Si la versión nueva no
responde, el agente vuelve a la anterior; si esa tampoco responde,
restaura el respaldo tomado antes de actualizar; si aun eso falla, detiene
todos los módulos, la actualización queda `critical` y no pasa nada más
por sí solo. `qd status` dice entonces por qué y nombra este comando.

Una vez corregida la causa (la dicen el `why:` de `qd status` y
`journalctl -u government-data-agent`), detener el servicio, correr
`qd restore` y volver a iniciar el servicio. Pone de nuevo los módulos de
la versión anterior y restaura el respaldo anotado con la actualización:
cada base de datos se borra y se crea otra vez desde su volcado, así que
no queda nada de lo que la versión nueva creó en ella, y luego los
volúmenes y llaves de los módulos; después arranca todos los módulos y los
revisa. Antes de borrar nada lee de nuevo cada volcado completo; un
respaldo que no se lee no cambia nada. Cuando se mantuvo aparte una copia
del lago para la actualización, el lago vuelve desde esa copia después de
restaurar las bases de datos y antes de que arranque cualquier otro
módulo, con solo el núcleo corriendo (ver [Una copia aparte en vez del
volcado](../../lake/backups-and-the-lake/#una-copia-aparte-en-vez-del-volcado)).
`RESPALDO` restaura otro respaldo,
por su nombre bajo `/var/lib/government-data/backups/`. Se niega si la
actualización no está crítica, y mientras el servicio corre. Código de
salida 1 si no terminó restaurada; se puede correr de nuevo.

```console
$ sudo qd status
version:  1.4.0
phase:    critical (to 1.5.0)
last:     Critical 1.5.0 (from 1.4.0) at 2026-12-09T03:30:12+00:00
why:      the new version did not answer: …; restoring the backup did not work either (…)
backup:   /var/lib/government-data/backups/20261209T032257456Z
action:   every module is stopped and a person is needed. Once the cause (see `last` and the agent's journal) is fixed: systemctl stop government-data-agent && qd restore && systemctl start government-data-agent
          (qd restore BACKUP restores another backup of /var/lib/government-data/backups)
…
$ sudo systemctl stop government-data-agent
$ sudo qd restore
restored: a person retried the restore after it went critical. The backup taken before updating (/var/lib/government-data/backups/20261209T032257456Z) was restored and 1.4.0 is back.
start the service again: systemctl start government-data-agent
$ sudo systemctl start government-data-agent
```

#### `qd postgres [drop-old]`

Qué volumen de Docker guarda los datos de PostgreSQL y, después de una
actualización que llevó PostgreSQL a una versión mayor nueva (ver [Una
versión mayor nueva de PostgreSQL](#una-versión-mayor-nueva-de-postgresql)),
el volumen de la versión anterior, guardado sin tocar: cuántos días lleva
guardado y cómo terminó la última migración. `drop-old` borra los
volúmenes guardados (y el que dejó una actualización que volvió atrás),
nunca el que está en uso; se niega mientras haya una actualización en
curso, porque volver atrás puede necesitarlos. Nada los borra solo:
borrarlos cuando la versión nueva lleve corriendo el tiempo que consideres
y el disco que ocupan haga falta.

```console
$ sudo qd postgres
in use:   core_pgdata_pg17 (PostgreSQL 17) since 2027-03-02T03:14:09+00:00
kept:     core_pgdata (PostgreSQL 16) for 21 days
last:     Switched at 2027-03-02T03:14:09+00:00: PostgreSQL 16 → 17 by dump and reload in 4 min 12 s: 6 databases, 182 tables, 2104387 rows and 96 sequences checked equal; …
drop:     qd postgres drop-old removes the kept and left volumes
$ sudo qd postgres drop-old
removed core_pgdata (PostgreSQL 16)
```

### Respaldar

Qué guarda un respaldo, cómo guardar cada respaldo fuera del servidor y
cómo restaurar en un servidor nuevo está en
[Respaldos y recuperación](../../backups/).

#### `qd backup [now]`, `status`, `list`, `verify NOMBRE|latest`, `check`

Un respaldo ahora, como el de antes de una actualización, y luego sus
copias: al lago de la instalación (que el agente prepara solo cuando se
aprueba una máquina del lago) y al destino propio de la entidad si lo hay;
mientras el servicio corre, el servicio lo toma en su siguiente ronda.
`status` muestra los destinos, el id de la llave, el kit de recuperación y
qué respaldos están copiados dónde; `list` las copias en un destino;
`verify` lee una y la revisa; `check` lista un destino y escribe, lee y
borra allí una prueba. `--from lake|remote` elige el destino.

#### `qd backup kit --out ARCHIVO`, `qd backup kit import ARCHIVO`

El kit de recuperación: la llave de respaldo, las llaves del bucket del
lago, el nombre y la dirección de la máquina del lago, la CA de la
instalación y el certificado del agente. Un maestro nuevo lo necesita para
llegar a las copias y leerlas; guardarlo fuera de los servidores.
`qd doctor` avisa hasta que se escribe uno y cuando queda desactualizado.
`install.sh --restore-from` lo importa.

#### `qd backup remote set|check`, `qd backup key show|import`

Un destino fuera de la instalación que agrega la entidad (un bucket
compatible con S3; el secreto de su llave de acceso se lee de la entrada
estándar), y la llave con que se cifran las copias.

#### `qd restore --from-remote NOMBRE|latest`

Devuelve una copia a este servidor instalado, con el servicio detenido: la
copia se lee y se revisa, se restauran cada base de datos, volumen, llave
y archivo de la instalación, la CA restaurada firma de nuevo la máquina y
el agente, y arrancan los módulos. Un maestro nuevo se restaura con
`install.sh --restore-from KIT` (`--stage`, `--databases` y `--finish` son
sus pasos).

### La configuración de la organización

#### `qd config init DUEÑO/REPO [--replace]`

Nombra el repositorio del que la instalación toma sus versiones de
configuración. Otro, solo con `--replace`.

```console
$ sudo qd config init example-org/government-data-config-example
repository  example-org/government-data-config-example
```

#### `qd config apply ARCHIVO --sums SHA256SUMS [--dry-run] [--yes]`

Aplica una versión de configuración descargada de ese repositorio
(`--sha256 HEX` en lugar de `--sums`): comprueba su suma, su repositorio y
sus archivos, muestra los cambios y pide confirmar (`--yes` en scripts).
El catálogo la recibe como un borrador que aprueba un custodio de datos
(directo a main si el catálogo está vacío; [Para aprobar una versión de la
configuración](../../rules-to-main/#para-aprobar-una-versión-de-la-configuración)),
y sus tableros se importan una vez aprobada. `--dry-run` solo revisa y muestra los cambios. Se rechaza
mientras hay una actualización en curso.

```console
$ sudo qd config apply configuration-0.1.0.tar.gz --sums SHA256SUMS --dry-run
repository  example-org/government-data-config-example
version     0.1.0
tag         v0.1.0
commit      cc07d3b41d3ce8ec811aad1d0dc8952adc8815db
sha256      539f3cd2ce224b1e9978ba83603a3b208a11a58d08a2ea022c38a1754e0a0372
files       135
dry run     checked
changes     clientes_juridicas/CliIdActivo.yaml
campaign    campana-inicial: made as a draft once on main (unless one has its name)
schedule    asesores-semanal: made once on main (unless already made)
schedule    clientes-naturales-semanal: made once on main (unless already made)
```

#### `qd config status [--json]`

El repositorio y la última versión de configuración aplicada: en qué va,
su etiqueta y commit, quién la aplicó, el commit de `main` y cuántos
objetos de los tableros se importaron en qué módulo. `--json` imprime el
registro entero como JSON (con el UUID de cada objeto importado). Una
versión cuyo borrador espera dice `applied, waiting for a steward` hasta
que se aprueba; las versiones del catálogo que esperan (`pending`) se
listan con sus conflictos y el comando siguiente de cada una (`pending` en
`--json`).

```console
$ sudo qd config status
repository  example-org/government-data-config-example
release     0.1.0 done
main        b9699rgbd6f2luamvbrlce2ji8j58f9c
dashboards  26 objects (dashboards, charts and datasets) imported into bi-superset
source      v0.1.0 (commit 73ee62085558), archive sha256 795459eb90cb
applied by  ana
received    1 release(s): 0.1.0
```

#### `qd config approve VERSION [--yes]`

Aprueba el borrador de una versión que espera y la lleva a `main`
(plataforma 1.4.3 o posterior), como lo hace un custodio de datos por
la API de calidad, con el certificado del agente: no hace falta una
cuenta de la plataforma. Muestra los datasets y conflictos de la versión
y pregunta (`--yes` en scripts); se niega mientras haya un conflicto
abierto y cuando el catálogo la rechaza (ya no espera, `main` cambió
entretanto, el borrador ya no compila). Queda en la auditoría a nombre de
la máquina del agente, con el usuario que corrió `sudo`. Sale con 0 si la
aprobó y con 1 si no. [Para aprobar una versión de la
configuración](../../rules-to-main/#en-el-maestro-sudo-qd-config-approve).

```console
$ sudo qd config approve 0.1.3 --yes
approved    0.1.3 main nkucanef2ou5k25mathm7mkj3b5p2ikl
next        the agent imports its dashboards at its next round (`qd config status`)
```

#### `qd config resolve VERSION DATASET/FILE --keep release|local`

Elige un conflicto de una versión que espera (`DATASET/ARCHIVO` como lo
lista `qd config status`): el archivo de la versión o el de esta
instalación (el de `main`).

#### `qd config discard VERSION [--yes]`

Descarta el borrador de una versión que espera (pregunta salvo con
`--yes`). Una versión descartada no se vuelve a tomar; una versión nueva
sí.

### Semilla

Una versión de configuración puede traer una semilla (la carpeta `seed/`
del repositorio): la estructura que leen sus mapeos (bases de datos,
tablas y columnas con los tipos de SQL Server de la entidad), creada en
un SQL Server por **pasos**, como migraciones. La semilla no escribe
filas: crea vacías las tablas que la configuración espera mapear y
registra la fuente de la versión con ese servidor. Cada paso agrega o
cambia estructura (las tablas base, una columna nueva); sembrar otra vez
aplica solo los pasos que faltan, y la plataforma guarda qué pasos están
sembrados en cada fuente.

En el maestro, un comando siembra la semilla de la versión de
configuración aplicada (`qd config apply`); el agente ya conoce la
plataforma, su certificado y la versión, así que solo necesita la
dirección de SQL Server (`SQLHOST`):

```sh
sudo qd config seed --server SQLHOST
```

Un SQL Server en otro puerto que 1433 (`PUERTO`):

```sh
sudo qd config seed --server SQLHOST --port PUERTO
```

Pregunta, sin mostrarlas, la contraseña del login de SQL que siembra
(`sa`, salvo `--sql-user`) y la que recibe `qd_reader` si se crea.
Comprueba la versión guardada contra su suma, crea las bases de datos que
nombran los pasos, crea el login de solo lectura `qd_reader` si falta
(solo puede leer `dbo`), guarda la fuente de la versión (la de Confiar:
`sqlserver`) con ese servidor, su base de datos, `qd_reader` y su
contraseña, y aplica los pasos que faltan, cada uno en una transacción,
imprimiendo lo que creó cada uno. Una fuente que leía otro servidor se
cambia solo después de que respondas que sí.

Lo que necesita: la plataforma en 1.4.2 o posterior (su agente corre la
semilla y su módulo de calidad la atiende); una versión aplicada que
traiga semilla (`sudo qd config status`); un login de SQL Server que
pueda crear bases de datos y logins; el puerto de SQL Server (`--port`;
si no, el de la fuente declarada; si no, 1433) abierto al maestro y a los
workers de Trino: el comando siembra por ese puerto y lo guarda en la
fuente, así que debe ser el puerto con el que las máquinas de la
instalación llegan a SQL Server. El agente corre el kit de
configuración del sdk en un contenedor (su imagen, fijada en el agente,
se descarga del registro de la versión la primera vez), sin cuenta personal:
las llamadas a la plataforma son del agente, quedan en la auditoría como
suyas, y solo puede leer y guardar las fuentes declaradas y su historia
de semilla.

Siembra en un SQL Server reservado para eso (una demostración o una
instalación de prueba) o en uno vacío que prepare la entidad: el comando
crea allí bases de datos, tablas, un esquema `qd_seed` y un login, y
rechaza una tabla que ya exista. Las filas vienen de las cargas propias
de la entidad; en un servidor de desarrollo o de demostración, la
herramienta de desarrollo del sdk `tools/dev/seed-data` llena las tablas
con filas inventadas.

Cuando las tablas tengan filas, ejecutar el corte de cada dataset ([Para
ejecutar un corte ahora](../../run-cuts/#para-ejecutar-un-corte-ahora)),
o esperar las programaciones de la versión. El corte de una tabla vacía
no lee registros. Con una versión posterior, aplicarla y correr otra vez el
comando: solo se aplican sus pasos nuevos.

| Opción | Qué hace |
| --- | --- |
| `--port N` | el puerto de SQL Server, con el que se siembra y que se guarda en la fuente (el de la fuente declarada; si no, 1433) |
| `--sql-user LOGIN` | el login que siembra (`sa`) |
| `--reader LOGIN` | el login de solo lectura con el que lee la fuente (`qd_reader`) |
| `--source-host HOST` | la dirección con la que las máquinas de la instalación llegan a SQL Server, cuando no es `--server` (no se acepta `127.0.0.1`) |
| `--until NNNN` | siembra hasta el paso `NNNN` |
| `--dry-run` | dice qué pasos aplicaría o desharía, y no cambia nada |
| `--credentials-file ARCHIVO` | lee las contraseñas de un archivo que solo root puede leer (`chmod 600`), líneas `sql_password=` y `reader_password=`, para scripts |
| `--yes` | responde que sí a cambiar una fuente que leía otro servidor |
| `--rebuild` | siembra otra vez lo que la plataforma registra como sembrado pero el servidor no tiene, o un paso cambiado después de sembrado (abajo) |

Para deshacer pasos, del más reciente hacia atrás, conservando el paso
`NNNN` y los anteriores (`--to 0`: todos):

```sh
sudo qd config seed --server SQLHOST --undo --to NNNN
```

Una tabla que creó un paso se borra (con las filas que se le hayan cargado
después), una columna que agregó se quita, una columna que cambió vuelve a
su tipo y una que quitó se agrega otra vez, vacía. Cada deshacer también
queda registrado. Las bases de datos, el esquema `qd_seed` con su diario y
el login `qd_reader` se quedan: sembrar otra vez los usa.

Un paso cambiado en una versión posterior después de sembrado se
rechaza; `--rebuild` deshace los pasos del más reciente hasta él y los
siembra otra vez.

El registro de la plataforma y el diario del servidor (`qd_seed`) deben
coincidir. Si el servidor de la fuente se vació o se cambió a mano, la
plataforma todavía dice que sus pasos están sembrados y el comando se
detiene ("the platform says NNNN is sown into this source, but this
server's journal has no such step") sin cambiar nada. Una vez seguro de
que es el servidor de la fuente, `--rebuild` registra esos pasos como
deshechos y los siembra otra vez (probarlo antes con `--dry-run`):

```sh
sudo qd config seed --server SQLHOST --rebuild
```

El historial está en la plataforma: en el Explorador, el menú de la
fuente, **Semilla**, lista cada paso (aplicado o deshecho), su versión y
cuándo; **Todos los eventos** lista cada vez que un paso se aplicó o se
deshizo y quién (el agente o la cuenta de un autor). Lo ve quien ve la
fuente; solo el comando lo cambia.

Los autores de la configuración, para probar pasos antes de una versión,
corren la misma semilla desde su clon o desde un archivo de versión con
el kit de configuración: [La configuración de una entidad
nueva](../../new-entity-configuration/#la-semilla). Una instalación no lo
necesita.

### Módulos

Se rechazan mientras corre el servicio del agente: detenerlo antes y
arrancarlo de nuevo después, como en el primer ejemplo. Lo que requiere
cada módulo, las máquinas que necesita y el orden para agregarlos:
[Módulos](../../modules/).

#### `qd module add NOMBRE`

Agrega un módulo de la versión instalada, si lo que requiere ya está: su
ruta, su entrada en el menú de aplicaciones, sus revisiones de salud. Dice
lo que recibe el módulo: archivos secretos, base de datos, clientes de
inicio de sesión; solo nombres, nunca un valor.

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add bi-superset
gets secret files: secret-key, valkey-password
gets PostgreSQL role bi_superset with databases: bi_superset
gets an OIDC client people sign in through
gets an OIDC machine client with the audiences: trino
add bi-superset: done
$ sudo systemctl start government-data-agent
```

#### `qd module remove NOMBRE`

Quita un módulo y conserva sus datos. Se rechaza si otro módulo requiere
algo que solo él da, y mientras una máquina aprobada tiene uno de sus
roles (los trabajadores de Trino, para `query-trino`): retirar antes esa
máquina.

```console
$ sudo qd module remove bi-superset
remove bi-superset: done
```

#### `qd module rotate NOMBRE`

Valores nuevos para los secretos que el agente emite para un módulo (los
de sus clientes de inicio de sesión y su base de datos); el secreto de
inicio de sesión anterior se acepta a lo sumo una hora más, y el módulo se
recrea con ellos. Una rotación cortada a la mitad se retoma.

```console
$ sudo qd module rotate bi-superset
rotate bi-superset: done
```

#### `qd module purge NOMBRE [--confirm NOMBRE]`

Borra un módulo **y sus datos**: primero lo quita si está instalado, luego
lo respalda en `/var/lib/government-data/backups/purge/` (se conserva hasta
que una persona lo borre), y después sus clientes, permisos, bases de
datos, volúmenes y carpeta. Pide el nombre del módulo salvo que
`--confirm` lo dé. Una purga cortada a la mitad se retoma.

```console
$ sudo qd module purge bi-superset
purge deletes bi-superset and its data after a backup; type bi-superset to go on: bi-superset
purge bi-superset: done
```

Un módulo agregado de nuevo después de su purga empieza vacío. Los
tableros de Superset de la versión de configuración de la entidad están
entre lo borrado: `qd module add` los importa otra vez desde la versión
guardada en el master (aplicar de nuevo la misma versión no lo haría: una
versión se entrega una sola vez) y dice cuántos objetos importó, o por qué
no pudo (volver a ejecutar `qd module add`).

### Certificados

#### `qd renew [--timeout MINUTOS]`

Renueva ya todos los certificados de la instalación: el del propio agente
(el servicio en marcha lo renueva en su siguiente ronda, en menos de un
minuto), el certificado de máquina del maestro y el de cada máquina unida
(el núcleo se lo pide al agente de nodo de cada máquina, que lo renueva en
su siguiente consulta, en menos de un minuto). Imprime una línea por
máquina y espera hasta que cada certificado renovado esté en uso, como
mucho `--timeout` minutos (15 por defecto, 20 como máximo). Una máquina
renovada hace menos de 10 minutos se deja como está: su certificado
anterior aún vale esos minutos, y una segunda renovación lo rechazaría a
los servicios que todavía lo presentan. No se le pide a una máquina
desconectada, ni a una cuyo agente de nodo es más viejo que el núcleo.
Código de salida 1 si un certificado no se renovó. Se rechaza mientras hay
una actualización en curso.

```console
$ sudo qd renew
agent           asked of the running service (its next round, within a minute)
qd-master       asked: its node renews at its next ask
lake-1          asked: its node renews at its next ask
trino-worker    kept: renewed a moment ago, its certificate before passes until 2026-12-12T02:14:05Z
agent           renewed: certificate 6586be66d1fbdfc95e0029b3e9ba2146 → 62c6e16850004907bf04fbca995978aa
qd-master       renewed: certificate 1f0c… → 7a2d…
lake-1          renewed: certificate 4be9… → 0c51…
```

#### `qd renew --agent-only [--force]`

Solo el certificado interno del agente, como hacía antes `qd renew`:
cuando le quedan menos de 30 días, o ya con `--force`. Se rechaza mientras
corre el servicio o hay una actualización en curso.

```console
$ sudo qd renew --agent-only
not due: certificate 5f3b24ffd509c8ab3b06db20f9627692 until 2027-12-05 18:24:36 UTC (`qd renew --agent-only --force` renews now)

$ sudo qd renew --agent-only --force
renewed: certificate 0a91c4e7b2d3f6085e1c9a7b4d2e6f13 until 2028-12-05 15:02:11 UTC
```

#### `qd renew --enrolment`

El certificado de inscripción (con el que el servidor descarga las
versiones) se renueva solo: a los dos tercios de su vida el servicio crea
una llave nueva y le pide al servicio de inscripción un certificado de la
misma instalación, probando quién es con el certificado actual y una firma
de su llave. El par nuevo reemplaza al actual solo cuando el certificado
nuevo se comprueba; hasta entonces el actual sigue sirviendo, y un fallo se
reintenta una hora después. Este comando lo renueva ya (o se lo pide al
servicio en marcha, en su siguiente ronda). Una instalación inscrita sin
conexión (una solicitud firmada a mano) no se renueva aquí: `qd doctor`
avisa 30 días antes del vencimiento y quien publica firma una solicitud
nueva. Quien publica ve cada renovación en `qsdk installations show`; como
mucho tres en 30 días.

```console
$ sudo qd renew --enrolment
enrolment  asked: the running service renews it at its next round (its log says when)
```

#### `qd credentials sync`

Copia de nuevo el certificado de máquina del servidor en cada módulo, y
devuelve los archivos secretos de cada módulo al usuario con el que corren
sus contenedores. El servicio lo hace solo después de una renovación;
puede correr mientras tanto.

```console
$ sudo qd credentials sync
bi-superset: machine certificate unchanged, 2 secret files, owner uid 1000
orchestrator: machine certificate copied, 3 secret files, owner uid 65532
quality: machine certificate unchanged, 4 secret files, owner uid 65532
```

### Lo que corren el instalador y el servicio

Normalmente nadie los escribe: los corren el
[instalador](../../install/) y el servicio del sistema.

#### `qd enrol --installation ID`

Crea la clave de registro del servidor, que nunca sale de él, y su
solicitud de certificado, impresa para firmarla. Si se corre otra vez,
conserva la clave.

```console
$ sudo qd enrol --installation qd-01m93q39sv1nbhh1y9ae5gvc05
key       /etc/government-data/enrolment/private-key.pem (new, 0600; it never leaves this server)
request   /etc/government-data/enrolment/request.csr
Send the request below to the operator for `qsdk sign-enrolment`;
put the certificate they return at /etc/government-data/enrolment/certificate.pem.
-----BEGIN CERTIFICATE REQUEST-----
…
-----END CERTIFICATE REQUEST-----
```

#### `qd code show CODIGO`

Imprime los campos de un código de instalación, uno por línea; código de
salida 2 si no es un código válido. No lee ningún archivo.

```console
$ qd code show CODE
installation=qd-01m93q39sv1nbhh1y9ae5gvc05
region=us-east-1
bucket=example-releases
trust_anchor_arn=arn:aws:rolesanywhere:us-east-1:123456789012:trust-anchor/…
profile_arn=arn:aws:rolesanywhere:us-east-1:123456789012:profile/…
role_arn=arn:aws:iam::123456789012:role/…
channel=stable
domain=datos.example.org
index_key_sha256=…
```

#### `qd install [--version VERSION]`

Deja la primera versión de la plataforma y la arranca; `--version` elige
una versión del índice.

```console
$ sudo qd install
installed 1.4.0
```

#### `qd run [--every SEG] [--once]`

El agente como servicio: rondas del motor de actualización hasta que se
detenga, cada 60 segundos salvo que `--every` diga otra cosa (`--once`:
una ronda). Sus mensajes van al registro del servicio: `journalctl -u
government-data-agent`.

## Cómo conecta los módulos

- **El núcleo primero.** Al arrancar los módulos, el módulo del núcleo
  arranca antes que los demás, que dependen de él.
- **Cada módulo, sus propias copias.** Cada módulo recibe su propia copia
  del certificado de máquina del servidor y de sus secretos, del usuario
  con el que corren sus contenedores. `qd credentials sync` las copia de
  nuevo; el agente también lo hace por sí solo cuando se renueva el
  certificado.
- **Proveedores y consumidores.** Un módulo que necesita una capacidad
  recibe en su configuración el endpoint de su proveedor:
  [Superset](../superset/), por ejemplo, llega a Trino sin que nadie
  escriba una dirección. Los módulos y los roles de máquina también
  reciben el host del inicio de sesión del núcleo.
- **Rutas a otras máquinas.** Un módulo cuyas pantallas corren en una
  máquina unida, como la [consola del lago](../rustfs/), recibe su ruta en
  el servidor principal enviada a la puerta de esa máquina.
- **Máquinas unidas.** Cada máquina unida tiene un pequeño agente de nodo:
  una vez aprobada la máquina, recibe los archivos de su rol, conservando
  los scripts ejecutables, y arranca los servicios del rol en más o menos
  un minuto. Cada minuto le pregunta al núcleo si su rol cambió (una
  actualización, o la vuelta atrás) y, si es así, lo toma de inmediato;
  recrea los contenedores de un módulo solo cuando cambiaron los archivos
  de ese módulo, y le dice al núcleo qué corre y si cada servicio está
  sano.

## Cómo va una actualización

1. El agente lee el **índice firmado** y verifica su firma con la llave
   pública que lleva. Un índice que no pasa la verificación se ignora.
2. Descarga el paquete de cada módulo y verifica su huella contra el
   índice, y trae las imágenes por su digest.
3. Le pregunta al núcleo cuánto trabajo está corriendo o por empezar, y lo
   espera, dentro del límite fijado en **Configuración**,
   **Actualizaciones**.
4. **Respalda** cada dato crítico, bases de datos, volúmenes y llaves, y
   **verifica el respaldo**. Si un dato crítico no se puede respaldar, no
   hay actualización. Los datos del lago no se copian cuando otra máquina
   del lago tiene una copia DRBD al día: esa copia se **mantiene aparte**
   durante toda la actualización como su punto de vuelta atrás y se pone
   al día cuando termina; si no, se vuelcan en la máquina del lago (ver
   [Los datos del lago antes de cada
   actualización](../../lake/backups-and-the-lake/#los-datos-del-lago-antes-de-cada-actualización)).
5. Aplica la nueva versión **por pasos**. Antes de cada paso anota dónde
   va, así que tras un corte de luz sigue donde quedó, y cada paso puede
   correr dos veces. Solo se recrean los módulos que **cambiaron**: aquellos
   cuyo paquete, imágenes, ajustes (`.env`) o secretos difieren de aquello
   con lo que se crearon sus contenedores. Los demás siguen corriendo sin
   tocarse; un módulo cuyas entradas no cambiaron no se reinicia porque
   otro sí (lo que un módulo toma de otro, una dirección o el secreto de
   un cliente, se escribe en sus propios ajustes, así que cuenta como un
   cambio suyo). Una actualización que solo cambia la guía reinicia solo
   la guía. La primera actualización después de reemplazar el propio
   agente recrea todos los módulos una vez.
6. Revisa la salud de cada módulo. Un módulo recreado que se cae y
   reinicia en pocos segundos detiene la actualización de inmediato.
   Luego espera a las **máquinas unidas** (un lago, un trabajador de
   Trino): el agente de nodo de cada una le pregunta al núcleo cada minuto
   qué debe correr su rol, toma una versión nueva en menos de un minuto,
   arranca sus servicios esperando sus chequeos de salud y lo informa. La
   actualización queda **Actualizada** solo cuando cada máquina aprobada de
   un rol que declara un módulo instalado corre la nueva versión con todos
   sus servicios sanos. Una máquina que informa un servicio que no está
   sano, que no ha llamado al núcleo en 3 minutos o que no corre la nueva
   versión en 10 minutos la hace volver. Una máquina que se está retirando
   (drenando) nunca la bloquea. Una máquina cuyo `qd-node` se está
   reemplazando por el nuevo del núcleo (ver abajo) se espera como las
   demás. Una máquina cuyo agente de nodo es más antiguo y no informa no
   se espera: toma la versión en su propia ronda, hasta 6 horas después,
   y el resultado lo dice (reemplace su `qd-node` una vez a mano, ver
   [Reemplazar una vez un `qd-node`
   antiguo](#reemplazar-una-vez-un-qd-node-antiguo); desde entonces se
   reemplaza solo).
7. Si la nueva versión no arranca, **vuelve** a la anterior por sí solo,
   recreando solo los módulos que había levantado con la nueva, y espera a
   que las máquinas unidas también vuelvan (lo hacen en menos de un
   minuto; lo que no, lo dice el resultado). Si la anterior tampoco
   arranca, **restaura el respaldo**: primero el lago, desde la copia
   aparte (cuando la hay), y luego cada base de datos exactamente como se
   respaldó. Si aun eso falla, deja todos los módulos detenidos y la
   actualización queda **crítica**: una persona corrige la causa y corre
   [`qd restore`](#qd-restore-respaldo).
8. Escribe un **informe** corto: versiones, pasos, duraciones y errores,
   nunca datos de la organización.

### El agente y `qd-node` se actualizan solos

Ni el agente ni el `qd-node` de las máquinas unidas se reemplazan a mano:
cada versión de la plataforma trae ambos, y los toman como parte de la
actualización.

**El agente.** El índice firmado nombra, para cada versión de la
plataforma, el agente que trae: su versión y, por arquitectura de
procesador, el SHA-256 del binario. Mientras prepara la actualización, el
agente descarga el binario de su propia arquitectura y lo comprueba contra
el índice, como los paquetes. Cuando le toca empezar la actualización,
antes de drenar o respaldar nada, el agente:

1. corre `version` del binario nuevo, que debe responder en 30 segundos;
2. se guarda a sí mismo como `government-data-agent.prev`, anota que el
   nuevo está a prueba y pone el nuevo en su lugar
   (`/var/lib/government-data/agent/government-data-agent`);
3. se detiene, y systemd arranca el nuevo de inmediato.

El agente nuevo retoma la actualización donde la dejó el estado: lee la
misma versión preparada, drena, respalda y aplica como siempre. Su
servicio cuenta como arrancado solo cuando tomó el candado de la
actualización y leyó su estado (`Type=notify`); ahí termina la prueba. El
registro del servicio dice ambos lados:

```console
$ journalctl -u government-data-agent
… the release's agent answers agent=0.25.2 said=government-data-agent 0.25.2
… the agent starts version=0.25.2 sha256=3f1c0a9e2b7d exe=/var/lib/government-data/agent/government-data-agent
… this binary is on trial: it is kept once its start went well
… the agent replaced itself: the new binary runs from=0.25.1 to=0.25.2
```

Un agente que ya es el que trae la versión, o uno más nuevo, se conserva.
Una entrega de configuración (`qd config apply`) nunca se interrumpe: el
agente se reemplaza solo entre rondas, cuando no tiene trabajo en curso.

**`qd-node`.** La imagen del núcleo trae el `qd-node` de su versión, y el
núcleo le dice a cada máquina unida, por el mismo canal con TLS mutuo en
el que la máquina ya confía, el SHA-256 de ese binario junto con el estado
del rol. Un `qd-node` que corre otro lo descarga del núcleo
(`/internal/machines/qd-node`), comprueba el SHA-256, corre su `version`,
se guarda a sí mismo como `/var/lib/qd-node/self-update/qd-node.prev`,
pone el nuevo en lugar de `/usr/local/bin/qd-node` y se detiene para que
systemd lo arranque. El nuevo se conserva una vez que llegó al núcleo.
Informa su versión al núcleo con el estado del rol, así que el despliegue
de las máquinas (`GET /updater/v1/machines/rollout`) lista el `node` de
cada máquina (versión, SHA-256, si se reemplaza solo) y el ofrecido
(`node_offered`). Mientras el `qd-node` de una máquina no es todavía el
del núcleo, la actualización la espera (está **actualizándose**, no se
deja de lado).

Su registro, en la máquina (`journalctl -u qd-node`), dice `qd-node
replaced itself: the new binary runs`.

En una máquina, `qd-node version` imprime el `qd-node` que corre (con
`+BUILD` después de la versión cuando el binario se compiló con una
etiqueta de compilación); es la misma respuesta que un binario nuevo debe
dar, en 30 segundos, antes de ponerlo en su lugar:

```console
$ qd-node version
qd-node 0.1.0
```

#### Si el nuevo no arranca

La unidad del agente corre un pequeño guardián
(`/usr/local/lib/government-data/government-data-agent-guard`) antes de cada
arranque y después de cada parada. Cuenta los arranques del binario nuevo;
un agente nuevo que no dijo que estaba listo tras **dos arranques** (se
cayó, o no terminó de arrancar en 5 minutos) se cambia por el anterior en
el tercer arranque, y el guardián anota por qué. El agente anterior
arranca, registra `the release's agent did not take over, the previous
agent runs again: …` y termina esa actualización **fallida**, sin nada
cambiado:

```console
$ sudo qd status
version:  1.4.0
agent:    0.25.1
          the release's agent 0.25.2 did not take over: it started 2 times without saying it was ready (last start: exit-code, exited 1)
phase:    idle
…
why:      the release's agent 0.25.2 did not take over: it started 2 times without saying it was ready (last start: exit-code, exited 1); the previous agent runs, nothing was changed
```

Un binario nuevo que no responde su `version` nunca se pone en su lugar:
la actualización falla igual, con lo que dijo el binario. Ese agente no se
vuelve a intentar; una versión posterior de la plataforma con otro agente
sí.

`qd-node` hace lo mismo en cada máquina unida (su guardián es
`/var/lib/qd-node/self-update/guard`, que `qd-node` mismo pone en su
unidad con `/etc/systemd/system/qd-node.service.d/self-update.conf`). El
`qd-node` anterior informa la falla al núcleo, y la actualización vuelve
atrás con la máquina nombrada en su resultado: `its qd-node did not take
the core's (…): …; it runs qd-node … again`. Ese `qd-node` no se vuelve a
intentar hasta que el núcleo ofrezca otro.

### Cuando una actualización falla

El resultado nombra el módulo y el servicio que no levantó o no quedó
sano, y la causa en palabras de la herramienta que la dijo (las líneas de
error de Docker Compose, no las de su avance). Después vienen las
**últimas líneas de cada contenedor que falló** (hasta dos por módulo, las
últimas 50 líneas, como mucho 2 KB cada uno), en el servidor principal o
en la máquina unida que las informó: una base que rechaza sus datos, un
servicio que se cae al arrancar. Esas líneas se leen cuando ocurre la
falla, así que incluso un contenedor que vivió unos segundos dice por qué.

Antes de guardarlas se enmascara lo que parece una credencial o un dato
personal: el valor después de una palabra como `password`, `secret`,
`token`, `authorization` o `cookie`, una contraseña dentro de una URL, una
credencial bearer o basic, un JWT, las líneas de una clave privada y las
direcciones de correo. Un servicio que imprima un secreto de otra forma
lo seguiría mostrando: el resultado solo lo leen los administradores.

El resultado se ve en `qd status` (`why:`), en la página
**Actualizaciones** (la causa, y debajo, plegadas, las líneas de los
contenedores), en el informe por correo de la actualización y en el log
del agente, con una línea por fase y por paso de la actualización (ver
[Logs y alertas](../../logs-and-alerts/#una-actualización-paso-a-paso)).

### Una versión mayor nueva de PostgreSQL

El core declara la versión mayor del PostgreSQL que corre. Cuando una
versión la sube (de 16 a 17, por ejemplo), PostgreSQL no puede abrir el
directorio de datos anterior, así que el agente mueve los datos él mismo,
después de poner los paquetes de la versión nueva y antes de arrancar nada
sobre ella:

1. Revisa el disco: los datos otra vez en la versión nueva más su volcado,
   cerca del **doble de los datos**, con margen. Si no alcanza, rechaza la
   actualización y la versión anterior sigue corriendo.
2. Detiene **todos los módulos**, para que nada escriba, y arranca la
   versión anterior sola, sin red, sobre su volumen.
3. Cuenta lo que tiene ese servidor, lo vuelca entero con `pg_dumpall`
   (roles, contraseñas, todas las bases de datos, permisos, ajustes) y lo
   detiene. Desde aquí el volumen anterior no se vuelve a escribir.
4. Crea un **volumen nuevo** (`core_pgdata_pg17`), crea en él el clúster
   de la versión nueva con la codificación, la configuración regional y
   las reglas de acceso del anterior, carga el volcado (el primer error lo
   detiene) y lo analiza.
5. Cuenta otra vez y compara: las filas de cada tabla y una suma de
   verificación de su contenido, cada secuencia, cuántos objetos hay de
   cada tipo, los permisos, los roles y las bases de datos. Una extensión
   que la versión nueva crea en otra versión solo se informa.
6. Solo si todo es igual **cambia**: los ajustes del core nombran el
   volumen nuevo y PostgreSQL arranca sobre él. Después la actualización
   sigue como cualquier otra.

El resultado de la actualización dice qué movió y cuánto tardó; el log del
agente tiene una línea por paso con su duración
(`phase=upgrading_database`). El tiempo es sobre todo el volcado y la carga:
cuenta con minutos por gigabyte de datos, durante los que nada responde.

Si falla cualquier paso, el volumen nuevo se borra y los datos quedan
donde estaban: la actualización vuelve a la versión anterior como
cualquier actualización fallida. Si la versión nueva falla después del
cambio, volver atrás apunta PostgreSQL otra vez al **volumen anterior**,
exactamente como estaba antes de la actualización, sin restaurar nada; lo
que se escribió en la versión nueva en esos minutos queda solo en su
volumen, que se deja aparte. El volumen anterior se guarda hasta que una
persona lo borra con [`qd postgres drop-old`](#qd-postgres-drop-old).

### Versiones retiradas, sin soporte y urgentes

Quien publica puede **retirar** una versión ([`qsdk withdraw`](../qsdk/#qsdk-withdraw----reason-texto---purge-versión)) o
fijar su **último día de soporte** ([`qsdk support`](../qsdk/#qsdk-support----until-aaaa-mm-ddnone-versión)). El agente lee ambas
cosas en el índice firmado en cada revisión (cada hora, o al momento con
`qd update` o `qd check`):

- Una versión retirada **no se vuelve a ofrecer**, ni la toma una
  instalación nueva, aunque se la nombre.
- A una instalación que **corre** una versión retirada se le avisa: `qd
  status` (`support:`), `qd doctor` (`WARN support`), la página
  **Actualizaciones** y el aviso sobre todas las pantallas para los
  administradores, con el motivo de quien publica y la versión más nueva a
  la que puede actualizar. Esa versión se le ofrece aunque su despliegue
  gradual todavía no la alcance.
- Una versión pasado su último día de soporte queda **sin soporte**: se
  avisa igual, como advertencia. Se sigue ofreciendo como paso hacia una
  versión más nueva.
- Una versión **urgente** (quien publica la marca así), y toda
  actualización que sale de una versión retirada, no espera: en modo
  **Automática** empieza en la siguiente ronda, fuera de la ventana y
  aunque haya una programación por correr pronto. Igual espera a que
  termine lo que corre y respalda antes. Nunca pasa por encima de una
  persona: en modo **Con aprobación** o **Manual** la espera, como cuando un
  administrador pausó las actualizaciones o la versión ya falló aquí una
  vez.

Antes de drenar nada, el agente también revisa que cada módulo de la
versión nueva acepte el núcleo que esa versión trae (el `requires.core` de
su manifiesto, como hace `qd module add`). Si uno no lo acepta, no se toca
nada y el resultado nombra el módulo, las versiones del núcleo que acepta
y la que recibiría.

Cuándo se instalan las actualizaciones, con aprobación, automáticamente
dentro de una ventana o a mano en el servidor, se elige en la aplicación,
como se describe en [Correo, inicio de sesión y
actualizaciones](../../administer-the-installation/#para-instalar-actualizaciones).

### Reemplazar una vez un `qd-node` antiguo

Una máquina unida con un `qd-node` anterior al que se reemplaza solo lo
conserva: ese agente de nodo toma una versión nueva solo en su ronda de
horas, no informa y no se reemplaza (el resultado de cada actualización
la nombra, como **legacy**). Reemplazarlo una vez a mano; desde entonces
sigue al núcleo por sí solo. En esa máquina, como root:

```sh
. /etc/qd-node/qd-node.env
curl -sS --cacert /var/lib/qd-node/ca.crt \
  -o /usr/local/bin/qd-node.new "${QD_PUBLIC_URL%/api}/api/install/qd-node"
chmod 755 /usr/local/bin/qd-node.new
mv -f /usr/local/bin/qd-node.new /usr/local/bin/qd-node
systemctl restart qd-node
```

Su primera ronda después de eso recrea una vez los contenedores de la
máquina, y él mismo agrega su vuelta atrás a su unidad.

Un agente anterior al que se reemplaza solo se cambia igual, una vez:
corra el instalador de la versión instalada (`install.sh --agent`), que
pone el agente en `/var/lib/government-data/agent/`, el guardián en
`/usr/local/lib/government-data/` y la unidad nueva.

## Cómo se comunica con el resto

| Con           | Cómo                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------- |
| AWS           | Solo HTTPS de salida, con credenciales de corta duración obtenidas con su certificado; nada entra |
| El núcleo     | La entrada interna de Traefik, con TLS mutuo                                              |
| Los módulos   | Docker Compose, en el mismo servidor                                                      |

## `qsdk`, la herramienta de quien publica

`qsdk` es una línea de comandos aparte, para quien publica versiones y
maneja los enrolamientos. **Nunca corre en el servidor de una
instalación.** Cada comando, `qsdk withdraw` y `qsdk support` entre ellos,
está en [La herramienta de quien publica (qsdk)](../qsdk/).

## Dónde quedan sus datos

En su propio directorio en el servidor (`/var/lib/government-data`): la
llave y el certificado de la instalación, el estado de la actualización en
curso, los paquetes, los agentes descargados de las versiones
(`updater/agents/`) y los respaldos tomados antes de cada actualización.
El binario del propio agente y sus registros están en `agent/`:
`government-data-agent` (el comando `qd` y
`/usr/local/bin/government-data-agent` apuntan a él),
`government-data-agent.prev` (el anterior al último reemplazo), `pending`
(una prueba en curso), `replaced` (el último reemplazo) y `rolled-back`
(el último agente que no tomó el relevo, y por qué).
