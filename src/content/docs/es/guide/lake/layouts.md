---
title: Los diseños del lago
description: Las formas en que un lago guarda sus datos (un disco, un disco con réplica DRBD, pools de cuatro máquinas tras el traslado, varios discos con pools en lagos antiguos), cómo elige entre ellas la unión de una máquina, y por qué la elección es definitiva.
sidebar:
  label: Diseños
---

**Para** quien prepara los servidores del lago. **Al final** se sabe qué
diseño tendrá una máquina del lago antes de correr su comando de unión, y
qué puede y qué no puede hacer cada diseño después.

## Los diseños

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
junto a la primera ([Capacidad](../capacity/#más-allá-de-una-máquina-pools)).
Este diseño no admite réplica DRBD; allí una réplica es un lago propio
alimentado por replicación de buckets ([Lagos antiguos](../older-lakes/)).

**Pools de cuatro máquinas (tras el traslado).** Cuando un lago ya no cabe
en una máquina se traslada, una vez, a un **pool** de cuatro máquinas del
lago nuevas con un disco de datos cada una (XFS, `qd-drive-1`, como en el
diseño antiguo), y crece añadiendo pools de cuatro. RustFS reparte cada
objeto entre los cuatro discos de un pool con dos discos de paridad:
cualquier máquina del pool puede detenerse. Sin DRBD: las copias son la
paridad. Todo sobre él: [Pools del lago](../pools/).

También existe **ningún disco de datos** (`--disks none`): RustFS guarda sus
datos en un volumen de Docker en el disco del sistema. Es para pruebas; ese
lago nunca crece en su sitio y no admite réplica DRBD.

| | Un disco | Un disco + réplica | Pools de cuatro (tras el traslado) | Varios discos, pools (antiguo) |
|---|---|---|---|---|
| Discos de datos por máquina del lago | 1 | 1 en cada una | 1 en cada una, 4 máquinas por pool | 2 a 32 (se aconsejan 4) |
| Falla un disco | El lago se detiene; se devuelve desde el último volcado | Sirve la copia de la otra máquina | El pool sirve desde las otras tres | Los códigos de borrado de RustFS cubren algunos discos de un conjunto |
| Falla una máquina del lago | El lago se detiene hasta que vuelva | La réplica toma el lago en cerca de un minuto, sin perder escrituras | El pool sirve desde las otras tres; los proxies del lago la dejan fuera en segundos | El lago se detiene (una réplica antigua por buckets guarda una copia, ver [Lagos antiguos](../older-lakes/)) |
| Crece | Creciendo el disco, en línea | Creciendo ambos discos, en línea | Añadiendo un pool de cuatro máquinas | Ya no: se traslada a pools de cuatro |
| Nombre que usan los clientes | `qd-lake` | `qd-lake`, sigue a quien lo tiene | `qd-lake` (un nodo de los pools), y `qd-lake-n1` … para los proxies del lago | El nombre propio de la primera máquina del lago |
| Respaldo antes de cada actualización | Volcado en la máquina | Volcado en cada máquina | El volcado de cada máquina, aún no verificado con pools | Volcado en la máquina, salvo que una réplica antigua esté al día |

Los diseños DRBD y los pools **se excluyen**: un pool se forma solo cuando
el lago dejó sus máquinas DRBD, y una máquina que pertenece a un pool nunca
pasa a ser un nodo DRBD. Los pools del diseño antiguo ya no se forman.

## Antes de unir: el disco de datos se borra

:::caution[El disco de datos se formatea: todo lo que tenga se pierde]
Unir una máquina con el rol **lake** o **lake-replica**, o como máquina de
un pool, **formatea su disco de datos**. En el diseño DRBD (el de por
defecto) el agente de la máquina escribe en el disco los metadatos de DRBD
cuando la máquina se aprueba, la primera máquina del lago crea en él un
sistema de archivos XFS y el disco entero de una réplica se sobrescribe con
la copia del lago. En una máquina de un pool (y en el diseño antiguo,
`QD_JOIN_LAKE_DRIVES=xfs`) el propio script de unión formatea el disco XFS,
durante la unión. Lo que tuviera el disco se pierde: darle al lago un disco
sin nada que haga falta conservar.
:::

**Qué disco se toma.** Solo un disco entero **en blanco**
([abajo](#cómo-elige-la-unión)). El disco del sistema nunca se toma: tiene
particiones y sistemas de archivos montados. Un disco con sistema de
archivos, tabla de particiones, firma de RAID, LVM o DRBD, montado o usado
como swap nunca se formatea: nombrado con `--disks`, el script se detiene;
encontrado por `auto`, se deja quieto. En blanco quiere decir _sin firma_,
no _sin datos_: un disco al que se le borró la tabla de particiones, o con
datos crudos sin firma, cuenta como en blanco y se borra.

**Revisa los discos antes**, en la máquina, como root:

```sh
lsblk -o NAME,SIZE,TYPE,FSTYPE,PTTYPE,MOUNTPOINT
```

El disco de datos es la fila de `TYPE` `disk` sin nada en `FSTYPE`,
`PTTYPE` ni `MOUNTPOINT` y sin filas debajo (por ejemplo `sdb` o
`nvme1n1`), del tamaño que se le dio. Luego:

- **Exactamente un disco así:** correr el comando de unión tal como lo da
  **Configuración**, **Máquinas**; `--disks auto` toma ese disco.
- **Varios:** una máquina del lago guarda un disco de datos. Agregar
  `--disks` y la ruta del disco al final de la misma línea del comando, por
  ejemplo `--disks /dev/sdb`; los otros se dejan quietos. También sirve un
  nombre estable de `ls -l /dev/disk/by-id/`. En el diseño DRBD varios
  discos en blanco sin `--disks` se rechazan; una máquina de un pool
  (`QD_JOIN_LAKE_DRIVES=xfs`) no se rechaza y formatea **todos** los discos
  en blanco, así que allí también se nombra el de la máquina.
- **Ninguno:** la unión se rechaza, antes de escribir nada, tanto en el
  diseño DRBD como en una máquina de un pool (`QD_JOIN_LAKE_DRIVES=xfs`).
  Una máquina de un pool dice "no blank data disk found", lista los discos
  que ve y termina con error: necesita exactamente un disco de datos en
  blanco, y el disco del sistema nunca se usa. Agregar el disco (o nombrarlo
  con `--disks DEV`) y correr el comando de nuevo.
- **El disco que querías aún muestra un sistema de archivos o particiones**
  (un disco reutilizado): no se toma. Con la certeza de que nada en él
  hace falta, limpiarlo con `wipefs -a /dev/sdX` (esto lo borra) y revisar de
  nuevo.

## Cómo elige la unión

Una máquina se une con el comando que da **Configuración**, **Máquinas**,
**Añadir una máquina** ([Instalación](../../install/#unir-una-máquina)).
Para los roles **lake** y **lake-replica** la opción `--disks` vale `auto`
por defecto. En este orden:

1. `--disks none`: sin disco de datos; RustFS usa el disco del sistema.
   Se rechaza en una máquina de un pool (`QD_JOIN_LAKE_DRIVES=xfs`).
2. La variable `QD_JOIN_LAKE_DRIVES=xfs` está en el entorno del comando
   (una máquina de un pool): cada disco en blanco un disco del lago (o los
   nombrados en `--disks DEV,DEV…`); sin disco en blanco se rechaza, el
   disco del sistema nunca se toma.
3. La máquina ya tiene discos con la etiqueta `qd-drive-<n>` (se unió antes
   en el diseño antiguo): se conservan, diseño antiguo.
4. `--disks auto`, la máquina nunca nombró un disco DRBD y tiene **dos o más
   discos en blanco**: **se rechaza**, antes de escribir nada. El script
   nombra los discos en blanco y dice cómo elegir: correrlo de nuevo con
   `--disks DISPOSITIVO` para el diseño DRBD (los otros discos se dejan
   como están), o con `QD_JOIN_LAKE_DRIVES=xfs` en el entorno para el
   diseño antiguo. `--disks` con varios discos sin esa variable se rechaza
   igual. Una máquina del lago guarda **un** disco de datos; el diseño
   antiguo nunca se toma por sorpresa.
5. Si no, el diseño DRBD: `--disks auto` toma el **único** disco en blanco
   (ninguno es un rechazo), o `--disks DISPOSITIVO` lo nombra.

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

Elegir el diseño antes de que se una la primera máquina del lago. En una
instalación nueva, da a cada máquina del lago exactamente un disco de datos
en blanco.

## Siguiente

- [Las copias del lago](../copies/), para añadir una réplica.
- [Capacidad](../capacity/), para dar más espacio al lago.
