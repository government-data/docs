---
title: Respaldos y recuperación
description: "Para quien opera el servidor de la instalación: qué respalda el agente y dónde guarda las copias (el lago de la propia instalación, cifradas), el kit de recuperación que se guarda fuera de los servidores y cómo devolver la instalación a un master nuevo con él."
sidebar:
  label: Respaldos y recuperación
---

**Para** quien opera el servidor de la instalación, con una consola en
el servidor del núcleo (el master) y `sudo`. **Al final** cada respaldo
queda también en la máquina del lago de la instalación, cifrado, el kit de recuperación que lo lee está guardado aparte y se sabe
cómo devolver la
instalación a un master nuevo si el anterior se pierde.

## Qué guarda un respaldo

El [agente](../stack/agent/) toma un respaldo antes de cada actualización
y uno propio cada día en que ninguna actualización lo hizo. Un respaldo es
una carpeta bajo `/var/lib/government-data/backups/`, con su hora por nombre
(`20261210T160631637Z`); ahí se guardan los 10 más nuevos. Contiene:

- cada base de datos del PostgreSQL de la instalación (la del núcleo, la de
  Calidad, la del Orquestador, la de Análisis), cada una volcada y
  leída de nuevo completa, y los roles con sus contraseñas (`globals.sql`);
- los volúmenes que cada módulo marca como críticos: la llave de Ajustes
  del núcleo, el catálogo de Calidad (Dolt), la base de Monitorización (Grafana), los
  catálogos del motor de consultas;
- los archivos que cada módulo marca como llaves, entre ellos las llaves
  de firma de los módulos;
- los archivos propios de la instalación: el `.env` de cada módulo y los
  secretos que el agente le escribió, la CA de la instalación (en la que
  confían las máquinas unidas) y el certificado web que firmó, los ajustes
  del repositorio de configuración (`qd config init`) y las versiones de
  configuración que el agente aplicó, con su registro (`qd config
  status`).

Quedan fuera a propósito; el manifiesto de cada módulo dice por qué:

| Fuera | Por qué |
|---|---|
| Los certificados Let's Encrypt de la web | Traefik los emite de nuevo al arrancar. |
| La caché y las sesiones de Superset (Valkey) | Se reconstruyen desde Trino; las personas vuelven a iniciar sesión. |
| Los datos locales de Loki, Mimir y Alloy | Registros de escritura anticipada: los registros y las métricas están en el lago. Un master perdido pierde lo que aún no se envió, dos horas a lo sumo. |
| La carpeta de datos de PostgreSQL | Sus bases están en los volcados. |
| El lago (RustFS) | Está en su propia máquina y se vuelca allí antes de cada actualización; ver [Respaldos y el lago](../lake/backups-and-the-lake/). |
| El desborde de los workers de Trino y del motor de consultas | Archivos de trabajo. |

Las máquinas del lago y los workers de Trino guardan sus propias piezas:
no están en el respaldo del master.

### Los volcados propios de las máquinas unidas

Un módulo cuyo volumen crítico vive en una máquina unida (los datos del
lago, `lake-rustfs`, en cada máquina del lago; no cuando una réplica DRBD
está al día, cuya copia se mantiene aparte para la actualización en su
lugar ([Respaldos y el
lago](../lake/backups-and-the-lake/#una-copia-aparte-en-vez-del-volcado)),
ni en un [lago antiguo](../lake/older-lakes/) cuya réplica por replicación
de buckets está al día) se vuelca **en esa máquina**, nunca se copia
al master. Cuando el master toma un respaldo, el agente se lo pide al
núcleo, con el nombre del respaldo, y cada máquina aprobada del rol lo
hace con su `qd-node`, que le pregunta al núcleo cada minuto qué tiene que
volcar:

1. comprueba que donde van los volcados esté libre el tamaño de los
   volúmenes más una décima, o no detiene nada;
2. detiene los servicios del módulo que corren en esa máquina, copia cada
   volumen a `/var/lib/qd-node/backups/<módulo>/<respaldo>/<volumen>.tar`,
   lee cada uno de vuelta hasta su final y arranca otra vez los servicios;
3. le informa al núcleo; el respaldo del master lista el volcado de cada
   máquina por máquina y SHA-256 (`modules.json`).

En la máquina queda solo el volcado comprobado más nuevo de cada módulo;
un volcado que falló deja el último comprobado como estaba. Un volcado
cortado a la mitad (la máquina se reinició) se descarta, y sus servicios
se arrancan otra vez, en la siguiente ronda de `qd-node`, que lo vuelve a
hacer mientras el núcleo lo siga pidiendo. Estos volcados no están
en el respaldo del master ni en las copias del lago: se quedan en su
máquina.

Así, el disco adonde van los volcados (el del sistema, salvo que
`QD_BACKUP_DIR` nombre otro) guarda el volcado del último respaldo y
espacio para el siguiente al lado: en una máquina del lago, todos los
datos del lago, copias bloqueadas incluidas. Sin réplica, dimensionarlo en
al menos 10 GB más 2,2 veces el disco de datos del lago ([Los discos de las
máquinas del lago](../install/#los-discos-de-las-máquinas-del-lago)). El
agente lee del núcleo el espacio de cada máquina del lago antes de una
actualización: cuando la máquina que tiene el lago no tiene suficiente, la
actualización falla antes de detener nada (`not updated: no room for a
role backup: lake-1, which holds the lake, has … bytes free where its role
backup goes and the lake's role backup needs …`) y se intenta otra vez en
el siguiente arranque.

Para devolver uno, una persona corre en esa máquina, como root, con el
módulo y el nombre del respaldo (la carpeta bajo
`/var/lib/qd-node/backups/<módulo>/`):

```console
$ sudo env QD_AGENT_DIR=/var/lib/qd-node qd-node restore lake-rustfs 20261210T160631637Z
lake-rustfs: 1 volume(s) restored from 20261210T160631637Z
```

Primero comprueba el SHA-256 de cada archivo contra la lista del volcado,
así que un volcado dañado no cambia nada; luego detiene los servicios del
módulo que corren, vacía cada volumen, copia su archivo dentro y arranca
otra vez los servicios. `QD_AGENT_DIR` es el del servicio (en
`/etc/qd-node/qd-node.env`), dado aquí porque el comando no lee ese
archivo; cuando ese archivo también fija `QD_BACKUP_DIR`, los volcados
están allí y se da también. Código de salida 1, con `qd-node: …` diciendo
por qué, cuando el volcado no está o no es el comprobado.

## Adónde van las copias: el lago de la instalación

Un respaldo en el master se pierde con el master. En cuanto se aprueba
una máquina del lago, el agente guarda en ella una copia de cada respaldo,
sin configurar nada:

- el núcleo crea, mediante el adaptador del lago, un bucket solo para
  esto, `qd-store-core-backups` (con versiones; la versión anterior de una
  copia sobrescrita o borrada se va un día después), y un usuario del lago
  que puede usar ese bucket y ningún otro;
- el agente escribe ese destino en `/etc/government-data/offsite/lake.toml`
  (`0600`) y copia cada respaldo completo antes de un minuto, incluido el
  de antes de cada actualización;
- cada copia se cifra (AES-256-GCM) en el master con la llave de
  respaldo, `/etc/government-data/offsite/backup.key`, antes de salir: el lago
  guarda partes numeradas sin nombres de archivo y sin un byte en claro;
- las copias viajan por la puerta del lago con el certificado de máquina
  del agente. Las solicitudes a ese bucket son las únicas que la puerta no
  consulta con el núcleo (un master que se está restaurando aún no tiene
  núcleo): comprueba el certificado contra la CA de la instalación y
  contra la lista de **certificados revocados** que el núcleo entrega a
  cada máquina del lago (se vuelve a leer antes de un minuto tras un
  cambio). Sin esa lista el camino rechaza a todos, así que el
  certificado de un master perdido nunca se cuela. La lista nombra
  seriales y también máquinas que el núcleo firmó de nuevo (la máquina y
  el agente de un master restaurado): todo certificado de esa máquina
  que empiece antes del nuevo se rechaza, también uno que el núcleo
  restaurado nunca vio.

El bucket está bajo **S3 Object Lock, modo COMPLIANCE, 30 días**: cada
versión de una copia se conserva al menos 30 días desde que se escribió,
y nadie puede borrarla ni acortar ese plazo antes: ni los administradores
del lago, ni su usuario raíz, ni una solicitud que pida saltárselo. Las
versiones no se pueden suspender y el bucket no se puede borrar mientras
guarde copias. La retención del agente sigue funcionando: quitar una
copia vieja escribe un marcador de borrado, y la versión misma se va
cuando pasan sus 30 días. El módulo del lago vuelve a poner el bloqueo en
cada arranque (`QD_BACKUPS_LOCK_DAYS`, 30; dejarlo en al menos los días de
la retención). `qd doctor` lo muestra en la línea de las copias del lago
(`object lock COMPLIANCE 30 days`) y avisa cuando el bucket no tiene.

Nada libera ese espacio antes: el disco de datos del lago debe guardar el
lago más 30 días de copias (una al día y una por actualización, cada una
del tamaño de un respaldo), con una cuarta parte más para quedar bajo el
aviso del 80 % de `qd doctor` ([Los discos de las máquinas del
lago](../install/#los-discos-de-las-máquinas-del-lago)).

Nadie más lee ese bucket: ni quienes pueden abrir la consola del lago, ni
Trino, ni los demás módulos. El usuario del lago que lo escribe no es el
que lee el lago de datos (`qd-lake`) y no puede leerlo.

Se guardan las 14 copias más nuevas y ninguna de más de 30 días, sin
borrar nunca la más nueva. Un destino copia solo lo que su retención
guarda: uno nuevo recibe los respaldos más nuevos hasta su número, nunca
uno que borraría de inmediato; `qd backup status` dice `removed by
retention` para un respaldo cuya copia se borró.

```console
$ sudo qd backup status
target:   lake s3://qd-store-core-backups/government-data at https://lake-1 (keep 14 copies, 30 days; a backup every 24 h)
key:      5f73d37d3e8225e2
kit:      never written (qd backup kit --out FILE; keep it off this server)
backup:   20261210T154903078Z  lake 15:49:59
backup:   20261210T160631637Z  lake 16:08:01
```

`qd backup list` lista las copias, `qd backup verify latest` lee la más
nueva en una carpeta temporal, comprobando cada parte y el SHA-256 de cada
archivo, y la borra. `qd backup` toma uno ahora.

Una copia sellada antes de `qd backup key import --replace` no abre con la
llave nueva; `verify` prueba entonces las llaves guardadas a su lado
(`backup.key.<id>`) y dice, por su id, cuál la abrió: restaurar esa copia
necesita importar de nuevo esa llave.

```console
$ sudo qd backup verify 20261212T013553381Z
20261212T013553381Z: 220 files, 522011551 bytes, every part opened and every SHA-256 matched (platform 1.4.12, installation qd-…)
opened with the backup key b6a7d488f59fd6c7 kept beside this server's (/etc/government-data/offsite/backup.key.b6a7d488f59fd6c7), not with this server's 2d11e6537c3244c0: a restore of this copy needs that key (qd backup key import --replace)
```

### Con una sola máquina del lago

Una instalación empieza con una máquina del lago. Sus copias están fuera
del master, así que un master perdido se recupera con ellas (abajo). Una
máquina del lago perdida pierde el lago y las copias que tiene, pero no
los respaldos propios del master. Si se pierden el master y la máquina
del lago a la vez, no hay copia desde la cual restaurar: agregar un destino
fuera de la instalación (siguiente sección) donde ese riesgo importe. Una
réplica del lago ([Las copias del lago](../lake/copies/)) guarda una copia
síncrona de todo el disco de la máquina del lago, este bucket incluido:
con ella, una máquina del lago perdida no pierde ninguna copia, y las
copias del agente siguen al lago por su nombre estable `qd-lake` hasta la
máquina que lo tenga. Un kit escrito antes de que el lago pasara a otra
máquina nombra la dirección anterior (salvo que el lago tenga dirección
propia): `qd doctor` pide uno nuevo. Si se pierden a la vez el master y la
máquina que tiene el lago, la réplica guarda las copias:
[Las copias del lago](../lake/copies/#para-promover-una-réplica-a-mano)
dice cómo hacerla el lago, y luego restaurar desde ella.

### Un destino fuera de la instalación (opcional)

La entidad también puede darle al agente un bucket de un servicio
compatible con S3 propio (MinIO, Ceph, el almacenamiento de objetos de un
proveedor) y una llave de acceso que pueda listar, leer, escribir y borrar
en él. El agente copia entonces cada respaldo a ambos. El secreto de la
llave se lee de la entrada estándar:

```console
$ sudo qd backup remote set --bucket entity-qd-backups \
    --endpoint https://s3.example.org:9000 --access-key-id QDBACKUP01
secret access key:
```

Sin `--endpoint` es AWS S3 (`--region`). `--prefix` es la carpeta en el
bucket (por defecto `government-data`); `--keep`, `--keep-days` y
`--every-hours` cambian la retención y la frecuencia. `qd backup remote
check` lo prueba.

## El kit de recuperación: guardarlo fuera de los servidores

Sin la llave de respaldo nadie puede leer ninguna copia. Sin las llaves
del bucket del lago y un certificado que la puerta del lago acepte, un
master nuevo ni siquiera llega a las copias. El **kit de recuperación**
lleva ambas cosas, y el nombre y la dirección de la máquina del lago y la
CA de la instalación (con su SHA-256, para rechazar un kit alterado):

```console
$ sudo qd backup kit --out /root/qd-kit.toml
recovery kit written to /root/qd-kit.toml (0600)
it holds the backup key 5f73d37d3e8225e2, the lake's target s3://qd-store-core-backups/government-data at https://lake-1 and the agent's certificate (until 2027-12-10): move it off this server now and keep it as a password
```

Copiar ese archivo fuera del servidor, guardarlo como se guardan los secretos
más sensibles de la instalación y borrarlo del master. Nunca se escribe en
un registro ni en un respaldo. `--out -` lo imprime en su lugar.

Escribir un kit nuevo cuando `qd doctor` lo pida: el certificado del agente
que lleva dura un año (el doctor avisa 30 días antes de que venza), y una
máquina del lago, una dirección o una llave del bucket nuevas dejan
desactualizado el que se guarda.

## Vigilarlo

`qd doctor` dice si está funcionando:

| Línea | Significa | Qué hacer |
|---|---|---|
| `PASS lake backups: 14 whole copies …` | La copia más nueva es reciente. | Nada. |
| `WARN off-host backups: none: … until a lake machine is approved` | Aún no hay lago ni destino de la entidad: los respaldos están solo en este servidor. | Unir una máquina del lago. |
| `WARN lake backups: the newest copy … is 50 h old` | Las copias se detuvieron (la línea termina con la última falla). | `qd backup status`, `journalctl -u government-data-agent`. |
| `WARN lake backups: … does not answer` | No se llega a la puerta o al bucket del lago. | La máquina del lago, su dirección, la red. |
| `WARN recovery kit: never written` | Nadie tiene lo que necesita un master nuevo. | `qd backup kit --out FILE` y guardarlo. |
| `WARN recovery kit: … no longer reaches the copies` / `… ends …` | El kit guardado ya no llega a las copias, o su certificado vence pronto. | Escribir uno nuevo y destruye el anterior. |
| `WARN recovery kit: … carries the agent certificate …, no longer this server's` | El master se restauró (o se firmó de nuevo): el certificado del kit está revocado. | Escribir uno nuevo y destruye el anterior. |
| `WARN lake backups: … no object lock on the bucket` | Un administrador del lago podría vaciar el bucket de respaldos. | Reiniciar el módulo del lago (pone el bloqueo); revisar sus registros. |
| `FAIL backup key: …` | Falta la llave: no se puede hacer ninguna copia. | Recupera `backup.key` del kit (`qd backup kit import`). |
| `WARN backups: the newest … is … h old` | Ningún respaldo aquí últimamente. | `qd backup`. |
| `WARN lake disk: 85 % full on lake-1 …` | El lago (con 30 días de copias bloqueadas) está en el 80 % de su disco de datos o más (`QD_DOCTOR_LAKE_FULL_PERCENT` fija otro umbral). | Agrandar el disco de datos de cada máquina del lago ([Capacidad](../lake/capacity/#crecer-el-disco)). |
| `WARN lake backup room: lake-2 has … bytes free where its role backups go …` | Esa máquina del lago no podría tomar el volcado del lago antes de una actualización si tuviera el lago. | Agrandar su disco del sistema (o el que nombre `QD_BACKUP_DIR`), o libera espacio allí. |

La antigüedad que avisa es de 36 horas.

## Devolver la instalación a un master nuevo

Cuando se pierde el master y no la máquina del lago:

1. Preparar un servidor nuevo, de preferencia con la **misma dirección**
   que tenía el master anterior (las máquinas unidas llegan al master
   por ella; para otra dirección, ver abajo), y los mismos requisitos de
   sistema operativo que en [Instalar](../install/).
2. Copiar el kit de recuperación en él (`/root/qd-kit.toml`, `0600`).
3. Ejecutar `install.sh` como en una primera instalación, con el mismo
   código de instalación, el mismo **nombre de máquina** y el mismo
   **dominio**, y `--restore-from` con el kit (sin `--version`: se
   instala la versión de la copia):

   ```console
   $ sudo packaging/install.sh --code qdc1-… --machine-name qd-master \
       --index-key index-key.pem --agent ./government-data-agent \
       --restore-from /root/qd-kit.toml
   ```

   Tomar el kit, comprueba que es de esta instalación, de este nombre de
   máquina y de este dominio, lee de nuevo desde el lago la copia completa
   más nueva (`--restore-name NOMBRE` para otra) comprobando cada parte, y
   pone en su lugar los archivos de la instalación (el `.env` anterior,
   las contraseñas, la CA, los secretos). El servidor nuevo se inscribe en
   el origen de versiones (una solicitud de inscripción nueva, como en una
   primera instalación). Luego instala la versión de la copia, arranca
   PostgreSQL, restaura los volúmenes de los módulos, los roles y cada
   base de datos, y solo entonces deja arrancar al núcleo: el núcleo
   encuentra su propia CA, sus máquinas y sus personas como estaban. No
   pide enlace de administrador: los administradores son los de la copia.

   Un kit de otra instalación, máquina o dominio, o una copia sellada con
   otra llave, se rechaza antes de instalar nada.

   El servidor nuevo recibe un certificado de agente y uno de máquina
   nuevos, y **todo certificado del master perdido queda revocado**: el
   del kit, y también cualquiera que el master perdido obtuvo después de
   tomada la copia restaurada (una renovación entre la copia y la
   pérdida), que el núcleo restaurado nunca vio. El núcleo registra, para
   la máquina del master y su agente, que todo certificado firmado antes
   de los nuevos está revocado, los rechaza desde entonces y lo entrega a
   cada máquina: antes de dos minutos la puerta del lago los rechaza en el
   camino de los respaldos, y las puertas de la observabilidad (los envíos
   y lecturas de Loki y Mimir, el receptor OTLP de Alloy) y los puertos de
   métricas de los servicios también. Los certificados del servidor nuevo,
   y sus renovaciones posteriores, pasan. El usuario del lago de los
   respaldos conserva su nombre con un secreto nuevo. Así, quien tenga el
   kit anterior, o un certificado sacado del servidor perdido, ya no llega
   a las copias ni envía o lee los registros y métricas de la
   instalación.

4. Comprobar con `qd doctor`. Las máquinas unidas (el lago, los workers
   de Trino) siguen funcionando sin volver a unirse: confían en la misma
   CA y el núcleo las conoce. Las personas inician sesión como antes; los
   navegadores que confiaban en la CA de la instalación siguen confiando.

   Una máquina unida renueva su certificado cada 8 horas, así que la
   copia suele registrar uno más antiguo que el que la máquina tiene. El
   núcleo retoma automáticamente el certificado renovado de la máquina la
   primera vez que esta lo presenta (en menos de un minuto: su agente de
   nodo consulta al núcleo cada minuto): firmado por la CA de la
   instalación, para el nombre y el rol de esa máquina, más nuevo que el
   que registró la copia, sin vencer y sin revocar. Cada cambio queda en
   el registro de auditoría como `certificate_adopted` (el serial
   anterior y el nuevo). No hay que hacer nada a mano; un certificado más
   antiguo que el registrado, el de una máquina retirada o uno del master
   perdido (revocados arriba) sigue rechazado.
5. Escribir un kit de recuperación nuevo (`qd backup kit --out FILE`) y
   destruye el anterior: su certificado está revocado y su secreto del
   lago reemplazado, así que ya no llega a las copias. `qd doctor` avisa
   hasta que lo hagas.
6. Revoca la inscripción del master perdido en el origen de versiones,
   como publicador (`install.sh` imprime el serial anterior):

   ```console
   $ qsdk revoke --ca-cert ~/qd-ca/ca.pem --ca-key ~/qd-ca/ca.key \
       --trust-anchor-arn arn:aws:rolesanywhere:…:trust-anchor/… --serial 6DD667107363537F897324B9D1F2A719
   ```

   La instalación conserva su identificador: el master nuevo se inscribió
   con el mismo código de instalación y un certificado nuevo.

### Si la dirección tiene que cambiar

Las máquinas unidas llegan al master por sus nombres (el nombre
interno, `lakegate.` y `trino.` de él, el dominio), que su `/etc/hosts`
o el DNS resuelven a la dirección anterior. Instalar el master nuevo con
`--address NUEVA`. Cuando el núcleo restaurado ya corre, y antes de
preparar los módulos (los servicios del lago necesitan llegar a él),
`install.sh` lista un comando por máquina unida y se detiene:

```console
this master is at 10.80.0.20, the lost one was at 10.80.0.10: point every joined machine at it (its names qd-master, lakegate.qd-master, trino.qd-master in the DNS, or on each machine as below)
  on lake-1 (10.80.0.11): sudo qd-node repoint 10.80.0.20
  on trino-worker (10.80.0.12): sudo qd-node repoint 10.80.0.20
install: run that on each joined machine, then run this install again: it resumes where it stopped
```

Ejecutar cada uno en su máquina y luego volver a ejecutar `install.sh`
con las mismas opciones: continúa donde se detuvo. No hace falta volver
a unirla:
`qd-node repoint` primero pide al núcleo en la dirección nueva el rol de
la máquina, por HTTPS con el nombre interno del master, confiando solo
en la CA de la instalación y presentando el certificado propio de la
máquina; solo responde un núcleo de esta instalación que conozca esa
máquina. Después apunta los nombres del master a la dirección nueva en
`/etc/hosts` (guarda el archivo anterior como `/etc/hosts.qd-repoint`) y
reinicia el agente del nodo, que escribe la dirección nueva en sus
contenedores. Si algo no responde como debe, no cambia nada. Cambiar
también las registros DNS, si los nombres vienen de ahí, y los de los
navegadores (las personas llegan al dominio).

### Si también se pierde la máquina del lago

Con una réplica del lago, restaurar desde la réplica como dice
[Las copias del lago](../lake/copies/#para-promover-una-réplica-a-mano).
Sin ella no hay nada en el lago desde lo cual restaurar. Con un destino de la
entidad (arriba), restaurar desde él: instalar la misma versión, dominio y
nombre de máquina, luego `qd backup remote set` (el mismo bucket),
`qd backup key import --replace` (la llave del kit) y
`sudo qd restore --from-remote latest --from remote` con el servicio
detenido. Unir máquinas del lago nuevas después.

`qd restore --from-remote NOMBRE` descarga la copia en la carpeta de
respaldos. Cuando ya hay allí una copia con ese nombre (un intento
anterior, o el respaldo propio del master), se usa una vez que cada
archivo coincide con el manifiesto del destino (tamaño y SHA-256); una
copia que no coincide se rechaza, nunca se sobrescribe.
