---
title: Los diseños del lago
description: Las tres formas en que una máquina del lago guarda sus datos (un disco, un disco con réplica DRBD, varios discos con pools), cómo elige entre ellas la unión de una máquina, y por qué la elección es definitiva.
sidebar:
  label: Diseños
---

**Para** quien prepara los servidores del lago. **Al final** sabes qué
diseño tendrá una máquina del lago antes de correr su comando de unión, y
qué puede y qué no puede hacer cada diseño después.

## Los tres diseños

**Una máquina, un disco de datos (lo normal).** La máquina del lago tiene un
único disco de datos además del disco del sistema. El disco queda bajo
[DRBD](../copies/) desde el principio, aun sin réplica, para que una réplica
pueda añadirse después sin mover nada. El sistema de archivos del lago (XFS)
vive sobre ese dispositivo DRBD y se monta en `/var/lib/qd-lake/drives/1`
en la máquina que tiene el lago. RustFS guarda allí sus datos como un solo
disco. El espacio viene de crecer ese disco
([Capacidad](../capacity/#crecer-el-disco)).

**Un disco de datos por máquina, con réplica.** El mismo diseño, con una
segunda máquina del lago unida con el rol **lake-replica** y su propio disco
de datos único, al menos igual de grande. Cada escritura llega a los dos
discos antes de confirmarse, y la réplica toma el lago si la primera
máquina falla. El master pasa a ser el tercer votante. Todo sobre ella está
en [Las copias del lago](../copies/).

**Varios discos por máquina, que crece por pools (diseño antiguo).** Cada
disco de datos en blanco de la máquina se formatea XFS con la etiqueta
`qd-drive-<n>`, se monta en `/var/lib/qd-lake/drives/<n>` (en
`/etc/fstab` por su UUID, con `nofail`) y se entrega a RustFS como un disco;
hasta 32 por máquina. RustFS reparte cada objeto entre los discos de la
máquina con códigos de borrado (erasure coding), así un conjunto de discos
tolera perder algunos. El lago crece añadiendo **pools** de máquinas nuevas
junto a la primera ([Capacidad](../capacity/#pools-en-el-diseño-antiguo)).
Este diseño no admite réplica DRBD; allí una réplica es un lago propio
alimentado por replicación de buckets ([Lagos antiguos](../older-lakes/)).

También existe **ningún disco de datos** (`--disks none`): RustFS guarda sus
datos en un volumen de Docker en el disco del sistema. Es para pruebas; ese
lago nunca crece en su sitio y no admite réplica DRBD.

| | Un disco | Un disco + réplica | Varios discos, pools |
|---|---|---|---|
| Discos de datos por máquina del lago | 1 | 1 en cada una | 2 a 32 (se aconsejan 4) |
| Falla un disco | El lago se detiene; se devuelve desde el último volcado | Sirve la copia de la otra máquina | Los códigos de borrado de RustFS cubren algunos discos de un conjunto |
| Falla la máquina del lago | El lago se detiene hasta que vuelva | La réplica toma el lago en cerca de un minuto, sin perder escrituras | El lago se detiene (una réplica antigua por buckets guarda una copia, ver [Lagos antiguos](../older-lakes/)) |
| Crece | Creciendo el disco, en línea | Creciendo ambos discos, en línea | Añadiendo un pool de máquinas nuevas |
| Nombre que usan los clientes | `qd-lake` | `qd-lake`, sigue a quien lo tiene | El nombre propio de la primera máquina del lago |
| Respaldo antes de cada actualización | Volcado en la máquina | Volcado en cada máquina | Volcado en la máquina, salvo que una réplica antigua esté al día |

Los diseños DRBD y los pools **se excluyen**: un pool se forma solo cuando la
primera máquina del lago tiene dos discos o más, cosa que una máquina DRBD
nunca tiene, y una máquina que pertenece a un pool nunca pasa a ser un nodo
DRBD.

## Cómo elige la unión

Una máquina se une con el comando que da **Configuración**, **Máquinas**,
**Añadir una máquina** ([Instalación](../../install/#unir-una-máquina)).
Para los roles **lake** y **lake-replica** la opción `--disks` vale `auto`
por defecto. En este orden:

1. `--disks none`: sin disco de datos; RustFS usa el disco del sistema.
2. La variable `QD_JOIN_LAKE_DRIVES=xfs` está en el entorno del comando: el
   diseño antiguo, cada disco en blanco un disco del lago (o los nombrados
   en `--disks DEV,DEV…`).
3. La máquina ya tiene discos con la etiqueta `qd-drive-<n>` (se unió antes
   en el diseño antiguo): se conservan, diseño antiguo.
4. `--disks auto`, la máquina nunca nombró un disco DRBD y tiene **dos o más
   discos en blanco**: el diseño antiguo, cada disco en blanco un disco del
   lago, sin réplica posible. El script lo dice en una línea.
5. Si no, el diseño DRBD: `--disks auto` toma el **único** disco en blanco
   (ninguno es un rechazo), o `--disks DISPOSITIVO` lo nombra.

:::caution[Por validar]
El paso 4 es lo que hace hoy el script de unión: con varios discos en
blanco y `auto` elige el diseño antiguo de discos y pools, que no admite
réplica, y solo imprime una línea que lo dice. La decisión DRBD del lago
dice que `auto` debería rechazar cuando encuentra varios discos en blanco.
Mientras no se decida, une una máquina del lago que tenga más de un disco
en blanco con `--disks /dev/<el disco>` para obtener el diseño DRBD.
:::

Un disco está **en blanco** cuando es un disco entero de al menos 1 GiB,
escribible, sin sistema de archivos, sin tabla de particiones, sin firma de
RAID, LVM o DRBD, sin nada construido encima, sin montar y sin usarse como
swap. Un disco que guarda algo nunca se formatea: nombrado, detiene el
script; encontrado por `auto`, se deja quieto.

Para el diseño DRBD el script de unión también instala DRBD 9 (desde el kit
que sirve la instalación, con `dkms`, los headers del kernel en marcha y
`arping` desde el propio repositorio de paquetes de la máquina), pero no
escribe nada en el disco: cuando la máquina se aprueba, su agente `qd-node`
crea en él los metadatos de DRBD y, en la primera máquina del lago, el
sistema de archivos ([Las copias del lago](../copies/#cómo-entra-un-disco)).

## La elección es definitiva

- El disco de una máquina DRBD queda anotado en `/etc/qd-node/qd-node.env`
  (`QD_LAKE_DRBD_DISK`); correr la unión otra vez lo conserva.
- Los discos de una máquina del diseño antiguo se encuentran de nuevo por
  sus etiquetas; RustFS se niega a arrancar con un disco más o menos, así
  que después no se le añade ninguno.
- Nada pasa un lago de un diseño a otro. Cambiar de diseño es un lago nuevo
  y mover los datos, cosa que la plataforma no hace hoy.

Elige el diseño antes de que se una la primera máquina del lago. En una
instalación nueva, da a cada máquina del lago exactamente un disco de datos
en blanco.

## Siguiente

- [Las copias del lago](../copies/), para añadir una réplica.
- [Capacidad](../capacity/), para dar más espacio al lago.
