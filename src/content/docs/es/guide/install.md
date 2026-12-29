---
title: Instalar Government Data
description: El instalador que pone Government Data en un servidor de la organización, lo que el servidor necesita y el comando que lo corre.
sidebar:
  label: Instalar
---

**Para** quien da soporte a una instalación y la deja en el servidor de la
organización. El instalador deja el núcleo de la plataforma y el agente,
que luego instala cada módulo de la versión, Calidad entre ellos.
**Al terminar**, la plataforma corre en el servidor y su primer
administrador tiene un enlace para elegir su contraseña.

## Requisitos

### Máquinas

Una instalación corre en varias máquinas Linux: el servidor principal,
donde corre el instalador, y las máquinas que se le unen después desde
**Configuración**, **Máquinas**. Los tamaños son puntos de partida
propuestos para una primera instalación, no mediciones: el lago se
dimensiona según los datos que va a copiar de las fuentes.

| Máquina | Cuántas | Disco | CPU | RAM | La gente entra a ella |
| ------- | ------- | ----- | --- | --- | --------------------- |
| Servidor principal | 1 | 500 GB SSD | 8 vCPU | 32 GB | Sí, por el 443 (HTTPS) |
| Servidor del lago | 1 | Disco del sistema, más **un** disco de datos en blanco para el lago; los dos dimensionados como en [Los discos de las máquinas del lago](#los-discos-de-las-máquinas-del-lago) | 4 vCPU | 16 GB | No |
| Worker de Trino | 1 para empezar; más para datos grandes | 100 GB SSD | 8 vCPU | 16 GB | No |
| Réplica del lago (opcional) | 1, cerca del servidor del lago (mismo segmento de red) | Como el servidor del lago, los dos discos: un disco de datos al menos igual de grande | 2 vCPU | 8 GB | No |
| Pool del lago (después, cuando el lago ya no cabe en una máquina) | 4 por pool, ninguna al instalar ([Pools del lago](../lake/pools/)) | Cada una un disco de sistema y **un** disco de datos en blanco, dimensionados como los del servidor del lago | 4 vCPU | 16 GB | No |

Lo que primero se llena en cada una: la memoria del servidor principal
(tiene más servicios a la vez), la memoria del worker (una consulta corre
en ella y pasa a su disco cuando no cabe) y el disco del lago (crece con
cada corte).

Una máquina del lago tiene **un** disco de datos, bajo DRBD para que se
pueda añadir una réplica después; crece creciendo ese disco. La réplica
guarda una copia síncrona, así que debe estar cerca del servidor del lago,
no en otra sede. Sin réplica, el disco del sistema de la máquina del lago
guarda además el volcado de los datos del lago antes de cada
actualización; con réplica, una actualización mantiene aparte la copia de
la réplica en su lugar. Ver
[Diseños](../lake/layouts/), [Las copias del lago](../lake/copies/) y
[Respaldos y el lago](../lake/backups-and-the-lake/).

### Los discos de las máquinas del lago

Cada máquina del lago (el servidor del lago y cada réplica) necesita dos
discos dimensionados juntos:

:::caution[Unir borra el disco de datos]
Unir una máquina del lago formatea su disco de datos: todo lo que tenga se
pierde. Darle un disco en blanco; ver [Antes de unir: el disco de datos se
borra](../lake/layouts/#antes-de-unir-el-disco-de-datos-se-borra).
:::

- **El disco de datos** guarda el lago y las copias de seguridad del
  núcleo. Cada corte agrega al lago, y cada copia (una al día y una antes
  de cada actualización) se copia al almacén de copias del lago, donde
  queda **bloqueada 30 días** ([Respaldos y recuperación](../backups/)): nada la
  borra antes. Dimensionarlo para el lago más 30 días de copias, con una
  cuarta parte más, para que quede bajo el aviso del 80 % de `qd doctor`.
  El disco de datos de cada copia es al menos igual de grande: el lago
  toma el menor.
- **El disco del sistema** guarda la copia del rol de un lago **sin
  réplica**. Antes de cada actualización, `qd-node` en la máquina que tiene
  el lago vuelca todos los datos del lago (copias incluidas) a
  `/var/lib/qd-node/backups` y guarda ese volcado hasta que el de la
  siguiente actualización se lee completo: el disco guarda ese volcado y
  el siguiente al lado. `QD_BACKUP_DIR` en `/etc/qd-node/qd-node.env`
  nombra otro disco para los volcados. Con una réplica DRBD al día, una
  actualización mantiene aparte la copia de la réplica como su punto de
  vuelta atrás y no vuelca el lago
  ([Respaldos y el lago](../lake/backups-and-the-lake/#una-copia-aparte-en-vez-del-volcado));
  solo una actualización hecha mientras la réplica está caída o atrasada
  lo vuelca.

La regla:

| Disco | Al menos |
| ----- | -------- |
| Datos | 1,25 × (el lago + 30 días de copias) |
| Sistema (o el disco de los volcados), sin réplica | 10 GB + 2,2 × el disco de datos |

Por ejemplo, las máquinas de desarrollo: un lago de 0,6 GB y copias de
unos 0,5 GB cada una, muchas (varias actualizaciones al día: 12 GB de
copias bloqueadas en una semana), en un disco de datos de **30 GB** y un
disco del sistema de **80 GB**.

Antes de que falle: `qd doctor` avisa (`lake disk`) cuando el lago está
lleno al 80 % (`QD_DOCTOR_LAKE_FULL_PERCENT` fija otro umbral) y (`lake
backup room`) cuando el lago se volcaría y una máquina del lago tiene
menos espacio para el volcado del que el lago necesita (sus datos y una décima); las alertas de
máquinas de Grafana avisan con 10 % libre en cualquier disco. Una
actualización que volcaría el lago se niega antes de detener nada cuando la máquina que tiene
el lago no tiene espacio para su volcado (`not updated: no room for a role
backup: lake-1, which holds the lake, has … bytes free …`). Para agrandar el
disco de datos, ver [Capacidad](../lake/capacity/#crecer-el-disco); para
agrandar el disco del sistema, agranda el disco virtual y luego `growpart`
y `resize2fs` (o la herramienta de su sistema de archivos) en la máquina.

:::caution[Por validar]
Las máquinas del lago corren el kit DRBD del lago hecho para Ubuntu 24.04
(amd64).
:::

### Software, en cada máquina

- **Linux con systemd**: Ubuntu, Debian, Red Hat Enterprise Linux o uno
  derivado.
- **Docker Engine 29.4.1 o posterior con su complemento Compose 5.1.3 o
  posterior.** El instalador rechaza uno más viejo. En el servidor
  principal, `--install-docker` lo instala en Ubuntu 24.04 o 22.04 o
  Debian 12 si no lo hay; en los demás casos, instalarlo antes.
- **Acceso como root** (`sudo`) para quien instala.
- `curl`, `sha256sum` y `base64`, presentes en casi todos los sistemas;
  una máquina que se une usa además `sed` y `getent`.

### Red y nombres

- **Una red privada entre las máquinas.** La gente solo llega al puerto
  HTTPS (443) del servidor principal; en él, los puertos 80 y 443 deben
  estar libres.
- **La dirección que escribe la gente**, como `datos.example.org`, en el
  DNS apuntando al servidor principal.
- **El nombre de máquina del servidor principal**, como `core` o
  `qd-master.example.org`. No hace falta una entrada en el DNS: si no
  resuelve, el instalador le da la dirección del servidor en el
  `/etc/hosts` del propio servidor, y el comando de unión que muestra
  Configuración lleva esa dirección (`--master-address`), así que la
  máquina que se une también la escribe en su `/etc/hosts`. Si hay una
  entrada en el DNS, se usa tal cual.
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

- **El certificado de la web**, uno de tres: el propio de la organización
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

### El comando

En el servidor, una línea:

```sh
curl -fsSLO https://github.com/government-data/sdk/releases/latest/download/install-government-data.sh && sudo bash install-government-data.sh
```

El script descarga la versión del instalador, la comprueba y luego
pregunta, una cosa a la vez (una respuesta incorrecta se explica y se
vuelve a preguntar; el valor entre corchetes se toma con Enter):

1. **El nombre de la entidad**, la organización que instala.
2. **Correo de contacto**: el servicio de inscripción de quien publica
   envía allí un código de 6 dígitos, y es el contacto de la instalación.
3. **El dominio de la plataforma**, la dirección que escribirá la gente
   (`datos.entidad.example`).
4. **El correo del primer administrador** [el de contacto].
5. **El nombre de máquina de este servidor** [su `hostname -f`]: un
   nombre propio, no el dominio, con el que lo alcanzan las demás
   máquinas. No necesita entrada en el DNS (ver [Red y
   nombres](#red-y-nombres)).
6. **La zona horaria de la plataforma** [la del servidor], un nombre IANA
   como `America/Bogota`.
7. **Docker**, solo si el servidor no lo tiene: en Ubuntu 24.04 o 22.04 o
   Debian 12 ofrece instalarlo desde los paquetes de Docker; en otro
   sistema se detiene y pide instalar antes Docker Engine 29.4.1 y Compose
   5.1.3 o posteriores. Un Docker que ya esté no se cambia nunca.

Luego muestra un resumen y pregunta **Continue?** (¿continuar?). Después:

- Registra la instalación y dice adónde fue el código
  (`a 6-digit code was sent to i***@entidad.example`). Escribir el **código
  de 6 dígitos** de ese correo; vale 10 minutos y 5 intentos. Un código
  incorrecto dice cuántos intentos quedan y vuelve a preguntar; `r` envía
  uno nuevo. Si el servicio lo rechaza, dice por qué: quien publica
  bloquea ese correo o la IP de este servidor (consultar a quien publica),
  demasiados registros hoy (intentar mañana), no se pudo enviar el correo o
  el servicio está ocupado (intentar más tarde), el servicio no responde
  (revisar el acceso del servidor a él).
- Correr el instalador, que obtiene por sí solo el certificado del
  servidor del servicio: nada va y viene con quien publica.
- **El avance**: líneas cortas como `install: images 3/24` e
  `install: lake-rustfs: provisioned and started`; el registro detallado
  del agente va a `/var/lib/government-data/updater/install.log`.
- **El enlace del administrador** se imprime solo en esa terminal, una
  vez, en cuanto el núcleo corre, con lo que sigue, en orden (solo
  mientras no haya una máquina del lago aprobada); al final la corrida
  solo dice que se imprimió arriba. Corrido otra vez, el comando ya
  instalado no imprime otro (el que ya se entregó sigue sirviendo). Para
  una corrida desatendida o un enlace perdido, correr
  `sudo qd admin-link CORREO` en el servidor: imprime un enlace mientras
  aún no se haya elegido la contraseña; si ya se eligió y se perdió, sin
  correo saliente, agregar `--force`.
- **La CA de la instalación**: salvo que hayas dado el propio
  certificado, el certificado de la web lo firma la CA propia de la
  instalación. El instalador imprime dónde está esa CA, su SHA-256 y cómo
  descargarla; confía en ella en cada computador que abra la plataforma:
  ver [Confiar en la CA de la instalación](#confiar-en-la-ca-de-la-instalación).
- **La máquina del lago.** El instalador instala luego el núcleo y
  **espera hasta 60 minutos a que una máquina del lago se una y sea
  aprobada**: los módulos que guardan sus datos en el lago no pueden
  arrancar sin ella. Lo dice ("waiting for a lake machine to be
  approved"), agrega una línea cada dos minutos y sigue solo en cuanto hay
  una. Hacer la unión mientras espera, desde un navegador y la máquina del
  lago: ver [Mientras el instalador espera el
  lago](#mientras-el-instalador-espera-el-lago). Esperar es un paso, no
  una falla: si en esos 60 minutos no se aprobó ninguna máquina del lago,
  **hace una pausa** (código de salida 13, `paused: waiting for a lake
  machine (nothing failed)`), repite los pasos y dice que corras el mismo
  comando cuando la máquina esté aprobada; Ctrl-C mientras espera también
  es seguro (código 130). En ambos casos, correr el mismo comando otra vez
  continúa donde quedó.

**Correrlo otra vez** (`sudo bash install-government-data.sh`) no
pregunta nada: las respuestas se guardan, solo para root, en
`/opt/government-data-installer`, con el instalador comprobado que
reutiliza. Continúa donde se detuvo. El token de inscripción que da el
servicio es interno: nunca se muestra, se guarda en un archivo solo para
root solo hasta que el servidor tiene su certificado y nunca se guarda con
las respuestas.

El instalador no toca las actualizaciones del sistema operativo del
servidor: son de TI de la empresa, con su propio proceso; `qd doctor`
reporta un reinicio pendiente, actualizaciones de seguridad en espera y un
Docker fuera de las versiones soportadas (ver [Actualizaciones de
seguridad](../security-updates/)).

#### Cuando la terminal pega `^[[200~`

Algunas terminales envuelven el texto pegado en marcas (bracketed paste)
que un shell sin soporte para ellas toma como texto: el comando empieza
entonces con `^[[200~` y falla. Apagar las marcas en esa terminal y pegar
otra vez:

```sh
printf '\e[?2004l'
```

o dejar que bash las maneje: `export TERM=xterm-256color; bind 'set enable-bracketed-paste on'`.
También sirve escribir a mano el comando corto. El script quita esas
marcas de las respuestas que lee.

#### Sin preguntas, para automatizar

Con `--yes`, o sin terminal, el script no pregunta nada y toma todo de sus
opciones; una corrida que aún no tiene el código de 6 dígitos registra, se
detiene con código de salida 11 y dice que corras otra vez con
`--verification-code`. Un código incorrecto también se detiene con 11 y
dice cuántos intentos quedan; `--verification-code r` envía un código
nuevo (el enviado antes ya no sirve) y se detiene con 11:

```sh
sudo bash install-government-data.sh --yes --entity "Entidad Ejemplo" --email infraestructura@entidad.example --domain datos.entidad.example
```

```sh
sudo bash install-government-data.sh --yes --verification-code 123456
```

| Opción | Qué |
| ------ | --- |
| `--entity NOMBRE` | El nombre de la entidad (2 a 120 caracteres, sin comillas). |
| `--email CORREO` | El correo de contacto al que va el código de 6 dígitos. |
| `--domain NOMBRE` | El dominio de la plataforma. |
| `--verification-code N` | El código de 6 dígitos que trajo ese correo; `r` envía uno nuevo. |
| `--admin-email CORREO` | El primer administrador (por defecto `--email`). |
| `--machine-name NOMBRE` | El nombre de máquina de este servidor (por defecto `hostname -f`). |
| `--timezone ZONA` | La zona horaria de la plataforma (por defecto la del servidor). |
| `--install-docker yes\|no` | Instalar Docker si falta (por defecto `yes`, en los sistemas de arriba). |
| `--platform-version V` | Instala la versión `V` de la plataforma aunque su despliegue aún no llegue a esta instalación o quien publica la haya pausado (una retirada se rechaza). Sin ella el instalador toma la versión más nueva que ya llega a esta instalación, y se detiene con "the index has no version for this installation" si ninguna llega: quien publica te dice qué versión dar. |
| `--installer-version V` | Otra versión del instalador distinta de la del script. |
| `--enrol-url URL` | Otro servicio de inscripción distinto del del instalador. |
| `--token-file ARCHIVO` | Un token de inscripción de un solo uso hecho por quien publica (`qsdk new-installation`, o `qsdk token renew` para un servidor nuevo) en vez de registrar: no se preguntan la entidad, el contacto ni el código de 6 dígitos. |
| `--code-file ARCHIVO`, `--code CÓDIGO`, `--certificate ARCHIVO` | Un código de instalación hecho por quien publica en vez de registrar (abajo). |
| `--yes` | No preguntar nada. |
| `-- OPCIONES…` | Todo lo que va después de `--` pasa tal cual a `install.sh`: `-- --address 10.0.0.5`, `-- --tls-mode acme --acme-email infraestructura@entidad.example`, `-- --restore-from kit.toml`. Ver [Todas las opciones del instalador](#todas-las-opciones-del-instalador). |

Códigos de salida: 0 instalado; 1 falló un paso (correrlo otra vez); 2 un
rechazo (dice por qué); 10 esperando un certificado firmado (camino del
código); 11 esperando el código del correo; 12 una restauración esperando
sus comandos; 13 en pausa, esperando que una máquina del lago se una y sea
aprobada (correrlo otra vez entonces); 130 interrumpido (correrlo otra
vez). `--restore-from KIT`
(después de `--`) instala un master nuevo directamente sobre la copia más
nueva de uno perdido: ver
[Respaldos y recuperación](../backups/#devolver-la-instalación-a-un-master-nuevo).

#### Con un código de instalación de quien publica

Cuando quien publica creó la instalación (`qsdk new-installation`) y
envió su **código de instalación** (una línea larga que empieza por
`qdc1-`), o la versión del instalador aún no tiene servicio de
inscripción, el script pide ese código en vez de la entidad, el contacto
y el dominio: pegarlo, o da la ruta de un archivo que lo tenga
(`code.txt`). El código no es un secreto. Entonces la primera corrida se
detiene con código de salida 10 e imprime la solicitud de certificado del
servidor (también en `/etc/government-data/enrolment/request.csr`):
enviarla a quien publica, que la firma (`qsdk sign-enrolment`) y
devuelve `certificate.pem`. Poner ese archivo en
`/opt/government-data-installer/certificate.pem` (o da
`--certificate ARCHIVO`) y correr otra vez
`sudo bash install-government-data.sh`. Sin terminal:
`--code-file code.txt --admin-email CORREO`.

### Comprobar el script, o instalar sin él

El propio script está en el `SHA256SUMS` firmado de su versión
(`install-government-data.sh`), así que se
puede comprobar como el tarball de abajo antes de correrlo.

Para hacer a mano lo que hace el script: el instalador se publica como
una versión firmada, por ejemplo
[el instalador 1.5.0](https://github.com/government-data/sdk/releases/tag/v1.5.0).
El número del instalador es propio, no la versión de la plataforma que
instala. Trae
`government-data-installer-1.5.0.tar.gz` (el instalador, sus unidades de
systemd, el agente para x86_64 y la clave del índice), `SHA256SUMS`, su
firma `SHA256SUMS.asc` y la clave pública que la firma,
`release-signing-key.asc`. El tarball es la única forma de instalar. Los
archivos sueltos `government-data-agent-x86_64` e `index-key.pem` que lo
acompañan son copias
de los del tarball solo para comprobar sus sumas, no una forma de
instalar.

`SHA256SUMS` se firma con la clave de firma de versiones, una clave
OpenPGP llamada **Government Data release signing**, cuya huella es:

```text
1F0A 443D 7616 4E29 30C7  2642 3B90 295C CA40 E3FF
```

La clave también está en este sitio:
[release-signing-key.asc](../../../release-signing-key.asc). Tomes la
copia que tomes, comprobar que su huella es esta antes de importarla.

En el servidor:

Primero descarga el release y muestra la huella de la clave, en una línea:

```sh
base=https://github.com/government-data/sdk/releases/download/v1.5.0 && curl -fLO "$base/government-data-installer-1.5.0.tar.gz" && curl -fLO "$base/SHA256SUMS" && curl -fLO "$base/SHA256SUMS.asc" && curl -fLO "$base/release-signing-key.asc" && curl -fLO "$base/install-government-data.sh" && gpg --show-keys --with-fingerprint release-signing-key.asc
```

Si es la huella de arriba, importar la clave, comprobar la firma y las sumas
y desempaqueta el instalador, en una línea (cada paso corre solo si el
anterior pasó):

```sh
gpg --import release-signing-key.asc && gpg --verify SHA256SUMS.asc SHA256SUMS && sha256sum --check --ignore-missing SHA256SUMS && tar xzf government-data-installer-1.5.0.tar.gz && cd government-data-installer-1.5.0
```

- `gpg --show-keys` debe mostrar la huella de arriba. `gpg --verify` debe
  decir **Good signature from "Government Data release signing"** (firma
  correcta) con esa huella (es normal un aviso de que la clave no está
  certificada con una firma de confianza); `sha256sum` debe imprimir
  `government-data-installer-1.5.0.tar.gz: OK` e
  `install-government-data.sh: OK`. Si alguno falla, no corras nada de la
  descarga. Con los dos comprobados se puede correr el propio script,
  `sudo bash ../install-government-data.sh` desde la carpeta del
  instalador, o seguir a mano abajo.
- Usar el tarball: `install.sh` lee `docker-apt.sh` y las unidades de
  systemd que tiene al lado, así que un `install.sh` suelto no instala
  por sí solo.
- El `index-key.pem` del tarball es la clave con la que se comprueba el
  índice de versiones; el instalador la rechaza si no es la que nombra el
  código de la instalación.

Luego, como root en la carpeta que creó el tarball, en una línea:

```sh
sudo packaging/install.sh --code "$(cat code.txt)" --index-key index-key.pem --agent ./government-data-agent --machine-name qd-master.entidad.example --admin-email admin@entidad.example --timezone America/Bogota --install-docker
```

- `--index-key` y `--agent` son los archivos del propio tarball;
  `--agent` hace falta con `--code` (el agente lee el código) y debe ser
  ejecutable (el tarball conserva su modo; una copia que lo perdió se
  rechaza con `chmod +x` como arreglo).
- Las paradas son las del camino del código: código 10 para el certificado (correr
  el mismo comando otra vez agregando `--certificate certificate.pem`),
  código 13 cuando ninguna máquina del lago se aprobó en 60 minutos
  (correrlo otra vez cuando haya una).
  `--version V` es el `--platform-version` del script; `--admin-link`
  pide un enlace nuevo del administrador ya instalado;
  `--security-updates`, de comandos anteriores, se ignora.

### Mientras el instalador espera el lago

El núcleo ya responde en la dirección que escribe la gente mientras la
segunda corrida espera, así que la máquina del lago se une entonces. Justo
antes de esperar, el instalador imprime el enlace del administrador y,
mientras no haya una máquina del lago aprobada, lo que sigue, en orden (en
inglés):

```text
install: the first administrator, admin@example.org:
    administrator created, pending: choose the password at
    https://datos.example.org/activate#…
install: https://datos.example.org uses a certificate this installation's own CA signs: trust that CA on each computer that opens it
install:   the CA: /opt/government-data/core/ca/ca.crt on this server, SHA-256 3F:A1:…
install:   …
install: next, in this order:
install:   1. open the link above and choose the password
install:   2. sign in at https://datos.example.org and open Settings → Machines
install:   3. add a machine with the role lake: it shows a join command
install:   4. run that join command as root on the lake machine
install:   5. back in Settings → Machines, approve that machine
install: the install waits for it (up to 60 minutes) and then goes on by itself
install: waiting for a lake machine to be approved (up to 60 minutes; Ctrl-C is safe: run the install again to go on)
```

1. En un navegador, abrir el enlace y elegir la contraseña. Sin
   `--admin-email`, o si el enlace se perdió, `sudo qd admin-link CORREO`
   en otra terminal del servidor imprime uno (agregar `--force` si la
   contraseña ya se eligió).
2. Entrar y ir a **Configuración**, **Máquinas** para copiar el comando de
   unión del rol del lago.
3. Correrlo como root en la máquina del lago (ver [Unir una
   máquina](#unir-una-máquina)) y aprobar la máquina en
   **Configuración**, **Máquinas**.

El instalador que espera sigue solo y, al final, dice que el enlace se
imprimió arriba. El worker de Trino y una réplica del lago se pueden unir
igual, ahora o después; el instalador solo espera la máquina del lago. Si
hizo una pausa (ninguna máquina del lago aprobada en 60 minutos) o se
detuvo, correr el mismo comando otra vez: continúa e imprime un enlace
nuevo mientras aún no se haya elegido la contraseña.

### Confiar en la CA de la instalación

Salvo que la instalación tenga el certificado de la organización
(`--tls-cert`) o el de Let's Encrypt (`--tls-mode acme`), el certificado
de la web lo firma la CA propia de la instalación, hecha al instalar y
nueva en cada reinstalación. Los navegadores advierten hasta que el
computador confía en esa CA. El instalador imprime dónde está en el
servidor principal (`/opt/government-data/core/ca/ca.crt`) y su SHA-256.
En cada computador que abra la plataforma, descargarla y comprobar que el
SHA-256 que imprime sea el del instalador:

```sh
curl -fsSk -o government-data-ca.crt https://datos.example.org/api/install/ca.crt && openssl x509 -in government-data-ca.crt -noout -fingerprint -sha256
```

Luego confía en ella, con uno de:

| Sistema | Comando |
| ------- | ------- |
| Ubuntu o Debian | `sudo cp government-data-ca.crt /usr/local/share/ca-certificates/ && sudo update-ca-certificates` |
| Chrome o Chromium en Linux (su propio almacén) | `certutil -d sql:$HOME/.pki/nssdb -A -t C,, -n government-data -i government-data-ca.crt` |
| Firefox | Ajustes → Privacidad y seguridad → Certificados → Ver certificados → Autoridades → Importar, y "Confiar en esta CA para identificar sitios web" |
| macOS | `sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain government-data-ca.crt` |
| Windows (como administrador) | `certutil -addstore -f Root government-data-ca.crt` |

Reiniciar el navegador después. `certutil` en Linux viene con las
herramientas de NSS (`libnss3-tools`). Tras una reinstalación la CA es
otra: quitar la vieja y confía en la nueva.

### Desde un origen que no es el de AWS

Cuando quien publica sirve las versiones desde otro lugar (cualquier
servicio compatible con S3, un servidor HTTPS o CDN, otro registro; consultar
[Origen de las versiones](../release-origin/)), nombrarlo en lugar de
`--code`:

```sh
sudo packaging/install.sh --installation ID --domain datos.example.org --origin-url https://releases.example.org/government-data --origin-auth mtls --registry registry.example.org:5000/government-data --registry-auth basic --registry-username puller --registry-password-file registry-password --index-key index-key.pem --machine-name qd-master.example.org --agent ./government-data-agent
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
  `/etc/government-data/origin/`, nunca a `agent.toml`; los archivos dados se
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
  sean iguales. Si este nombre (o la dirección que escribe la gente) no
  resuelve en el servidor, el instalador agrega una línea a `/etc/hosts`
  con la dirección del servidor, marcada `# government-data install`.
- **La dirección del servidor** en la red por la que lo alcanzan las
  máquinas unidas (`--address`). Si se omite, el instalador conserva la que
  tenía o toma la dirección de la ruta por defecto del servidor, y dice
  cuál.

Correr el instalador otra vez con un ajuste cambiado vuelve a crear solo
los servicios del núcleo que lo leen y reinicia el agente, así que el
cambio se aplica enseguida.

## Todas las opciones del instalador

`sudo packaging/install.sh --help` imprime las notas del propio instalador. Cada
opción lleva un valor salvo `--install-docker` y `--admin-link`; una
opción desconocida se rechaza antes de cambiar nada.

**La instalación y de dónde vienen sus versiones**

| Opción | Qué hace |
| ------ | -------- |
| `--code CÓDIGO` | El código de la instalación (`qsdk new-installation`): da `--installation`, `--region`, `--bucket`, los tres ARN, `--channel` y `--domain`. Si también se da una de esas, debe ser igual a la del código, y `--index-key` debe ser la llave que nombra el código. Lo lee el agente, así que necesita `--agent` (o un agente ya instalado). |
| `--installation ID` | El identificador de la instalación, sin `--code`. Un servidor ya enrolado para otra instalación se rechaza: se reinstala, no se toma. |
| `--channel stable\|patch` | El canal que sigue; `stable` por defecto. |
| `--region REGIÓN` | La región de AWS del origen; `us-east-1` por defecto. |
| `--bucket NOMBRE`, `--trust-anchor-arn ARN`, `--profile-arn ARN`, `--role-arn ARN` | El origen de AWS: el bucket de versiones, leído con IAM Roles Anywhere, y el ECR de su cuenta. Obligatorias (las cuatro) sin `--origin-url`. |
| `--origin-url`, `--origin-auth`, `--origin-endpoint`, `--origin-ca-file`, `--access-key-file` | Cualquier otro origen: consultar [Desde un origen que no es el de AWS](#desde-un-origen-que-no-es-el-de-aws). Los tres ARN van solo con `--origin-auth roles-anywhere`. |
| `--registry`, `--registry-auth`, `--registry-username`, `--registry-password-file` | El registro de ese origen; `--registry` es obligatorio salvo que el origen se lea con Roles Anywhere (entonces, el ECR de la cuenta). |
| `--signing-helper ARCHIVO` | El `aws_signing_helper` de Roles Anywhere desde este archivo en vez de descargarlo; de cualquier forma debe coincidir con su SHA-256 fijado, y uno ya instalado se conserva. Solo para un origen leído con Roles Anywhere. |
| `--index-key ARCHIVO` | La llave pública con la que se verifica el índice de versiones (el `index-key.pem` del tarball del instalador). |
| `--token-file ARCHIVO`, `--token TOKEN` | El token de inscripción de un solo uso (`install-government-data.sh` lo pasa en un archivo 0600): el agente revisa su carácter de control, lo cambia en el servicio de inscripción por el código de la instalación y luego por su certificado, con la llave hecha en el servidor. Sin salida 10. No va con `--code`. El código queda en `/etc/government-data/enrolment/code`, así que otra corrida no necesita ninguno de los dos. |
| `--enrol-url URL` | El servicio de inscripción, por defecto el que nombra la versión del instalador (`GD_ENROL_URL` lo cambia). |
| `--certificate ARCHIVO` | El certificado de enrolamiento firmado por quien publica (`qsdk sign-enrolment`), en la segunda corrida. |
| `--agent ARCHIVO` | El agente a instalar, o con el que reemplazar el instalado (el servicio se reinicia con él). Necesario la primera vez. Con `--code` debe ser ejecutable (`chmod +x ARCHIVO`). |
| `--version VERSIÓN` | La versión del índice que se instala; con `--restore-from`, debe ser la de la copia. |
| `--helper-image REPO@sha256:DIGEST` | La imagen pequeña que corre el agente para vaciar un volumen antes de restaurar y para escribir los nombres de las demás máquinas en los contenedores que corren, cuando el registro de la instalación no la tiene en su lugar por defecto. Sin ella, se conserva la que ya está en `agent.toml`. |

**El servidor**

| Opción | Qué hace |
| ------ | -------- |
| `--domain DOMINIO` | La dirección que escribe la gente. La da `--code`. |
| `--machine-name NOMBRE` | El nombre propio de este servidor, con el que lo alcanzan las demás máquinas; nunca igual a `--domain`. Obligatoria. |
| `--address IP` | La dirección de este servidor (IPv4 o IPv6) en la red por la que lo alcanzan las máquinas unidas; si se omite, la que tenía o la de la ruta por defecto. |
| `--updater-name NOMBRE` | El nombre en el certificado propio del agente de actualización ante el núcleo; `updater` por defecto. |
| `--tls-mode file\|acme` | El certificado de la web: `file` (por defecto: `--tls-cert` y `--tls-key`, o uno que firma la CA de la instalación) o `acme` (Let's Encrypt). |
| `--tls-cert ARCHIVO`, `--tls-key ARCHIVO` | El certificado de la organización y su llave, juntos, con `--tls-mode file`. La llave debe ser la del certificado y no tener frase de paso; se advierte si el certificado no nombra `--domain`. |
| `--acme-email CORREO` | El contacto ante Let's Encrypt; obligatorio con `--tls-mode acme` y rechazado sin él. |
| `--install-docker` | Instala Docker en Ubuntu 24.04 o 22.04 o Debian 12 cuando no hay. Sin valor. |

**Después de instalar**

| Opción | Qué hace |
| ------ | -------- |
| `--admin-email CORREO` | Crea el primer administrador e imprime su enlace de un solo uso en la salida del instalador, una vez por corrida, en cuanto el núcleo corre (antes de esperar el lago). Si no, o después: `sudo qd admin-link CORREO [--force]`. |
| `--admin-link` | Con `--admin-email`, imprime un enlace nuevo aunque ya se haya impreso uno. Sin valor. |
| `--timezone ZONA` | La zona horaria de la plataforma (un nombre IANA). |
| `--restore-from KIT`, `--restore-name NOMBRE` | Hace de este servidor la instalación de un kit de recuperación, desde su copia más nueva en el lago o la copia NOMBRE (consultar [Respaldos y recuperación](../backups/#devolver-la-instalación-a-un-master-nuevo)). `--restore-name` va solo con `--restore-from`. |
| `--security-updates VALOR` | De comandos anteriores: se acepta y se ignora, con un aviso. |
| `--root DIR` | Deja todo bajo DIR y no llama a `systemctl`: para pruebas. |

Dos variables de entorno lo cambian, ambas para pruebas:
`QD_SIGNING_HELPER_SHA256` reemplaza el SHA-256 fijado de
`aws_signing_helper`, y `QD_DOCKER_BIN` nombra el comando `docker` que
busca.

Código de salida: **0** instalado; **1** falló un paso (correrlo otra vez
para seguir); **2** un error de uso o un rechazo, antes de cambiar nada;
**10** esperando el certificado de enrolamiento firmado; **12** una
restauración en una dirección nueva imprimió un comando por máquina unida
(correrlos, y luego el instalador otra vez); **13** en pausa, ninguna
máquina del lago aprobada en 60 minutos (correrlo otra vez cuando haya
una); **130** interrumpido (correrlo otra vez para seguir).

## Unir una máquina

Las demás máquinas (el lago, los workers de Trino, una réplica del lago)
se unen desde **Configuración**, **Máquinas**, que muestra el comando que
descarga el script de unión, comprueba su SHA-256 y lo corre como root. Ese
comando lleva los valores obligatorios (y `--name` para una máquina de un
pool del lago); agregar los demás cuando hagan falta:

```sh
sh qd-join.sh --url 'https://datos.example.org' --internal-url 'https://qd-master.example.org/api' \
  --role lake --ca-sha256 '…' --token 'qdj_…' [--name NOMBRE] \
  [--master-address IP] [--pin 'sha256//…'] [--disks auto|none|DISPOSITIVO[,DISPOSITIVO…]]
```

| Opción | Qué hace |
| ------ | -------- |
| `--url URL` | La dirección que escribe la gente, `https://…`: dónde se une. Obligatoria. |
| `--internal-url URL` | La API del master por su nombre de máquina, `https://<master>/api`; ese nombre debe resolver en esta máquina, o darse `--master-address`. Obligatoria. |
| `--master-address IP` | La dirección del master (la lleva el comando que muestra Configuración): los nombres del master que no resuelven en esta máquina (su nombre de máquina, `lakegate.` y `trino.` de él, la dirección que escribe la gente) se escriben en `/etc/hosts` con esa dirección, en una línea marcada `# qd-node repoint`, así que no hace falta una entrada en el DNS. |
| `--role ROL` | El rol de la máquina, uno que declare un módulo instalado (`app` y `updater` son los del master). Obligatoria. |
| `--ca-sha256 HEX` | La huella de la CA de la instalación: otra CA lo detiene antes de enviar el token. Obligatoria. |
| `--token TOKEN` | El token de unión de un solo uso; nunca se imprime. Obligatoria. |
| `--name NOMBRE` | El nombre de la máquina; por defecto su nombre de host, en minúsculas. |
| `--pin sha256//PIN` | Fija la llave de la dirección pública, en vez de confiar en las raíces del sistema. |
| `--disks auto\|none\|DISPOSITIVO[,DISPOSITIVO…]` | Solo para un rol del lago (`lake`, `lake-replica`), el disco de datos de la máquina: `auto` (por defecto para esos roles) toma su único disco entero en blanco (con varios discos en blanco se detiene, sin escribir nada, y dice cómo elegir: nombra uno, o pide el diseño antiguo con `QD_JOIN_LAKE_DRIVES=xfs`), `none` no toma ninguno, o nombrarlo (varios solo con `QD_JOIN_LAKE_DRIVES=xfs`). Un disco que tenga algo nunca se formatea. Ver [Diseños](../lake/layouts/#cómo-elige-la-unión). |

Instala `qd-node`, el agente de la máquina, como el servicio `qd-node`; la
máquina queda esperando que una persona la apruebe en **Configuración**,
**Máquinas**.

En una instalación nueva, la máquina del lago se une mientras la segunda
corrida del instalador la espera (hasta 60 minutos, ver [Mientras el
instalador espera el lago](#mientras-el-instalador-espera-el-lago)):
abrir el enlace del administrador que el instalador imprimió antes de la
espera (o `sudo qd admin-link CORREO` en el servidor principal), tomar el
comando de **Configuración**, **Máquinas**, correrlo en la máquina del lago
y aprobarla allí. Una vez aprobada, el
instalador sigue solo; si ya se había detenido, correrlo otra vez y
continúa. Corrido otra vez, escribe los mismos archivos y conserva el
certificado de la máquina. Como el instalador, no cambia nada de las
actualizaciones del sistema operativo de la máquina
(`QD_JOIN_SECURITY_UPDATES`, de comandos anteriores, se ignora con un
aviso). Sus otras variables son para pruebas: `QD_JOIN_NO_START=1` se
detiene antes de arrancar el servicio y salta las comprobaciones de
systemd y Docker, `QD_JOIN_ROOT=DIR` escribe cada archivo bajo DIR,
`QD_JOIN_DISKS_ONLY=1` solo prepara los discos (con `QD_JOIN_DISK_TYPES` y
`QD_JOIN_DISK_CANDIDATES` para elegir qué dispositivos puede tomar
`auto`), y `QD_JOIN_LAKE_DRIVES=xfs` pide la disposición anterior de una
unidad XFS por disco en blanco en vez de DRBD (la llevan los comandos que da
**Añadir un pool**). Una máquina del lago con varios discos en blanco se une
solo cuando se nombra uno o se pide esa disposición.

## Después de instalar

`sudo qd doctor` revisa lo que la instalación necesita y dice cómo
corregir lo que falla; `sudo qd status` muestra la versión instalada y
sus módulos. Todos los comandos del agente están en [El agente
(qd)](../stack/agent/#sus-comandos).

Cuando la versión de configuración que aplicas trae una semilla,
`sudo qd config seed --server SQLHOST` en el maestro crea las tablas que
leen sus mapeos (vacías) en un SQL Server reservado para eso y guarda la
fuente de la instalación con ese servidor: [Semilla](../stack/agent/#semilla).

## Lo que entregas

La dirección que escribe la gente y el enlace de un solo uso del primer
administrador para elegir su contraseña, con su correo; y, si el navegador
advierte sobre el certificado del sitio, qué certificado instalar como
confiable en los equipos que van a entrar. Desde ahí el administrador
sigue [Primeros pasos: administrador](../start-admin/).
