---
title: Pools del lago
description: Cuándo y cómo el lago se traslada, una sola vez, de su máquina (y sus copias DRBD) a un pool de cuatro máquinas; luego cómo crece con pools de cuatro, los empareja con un rebalanceo y saca un pool; qué se pausa, qué se comprueba y qué muestra cada paso.
sidebar:
  label: Pools
---

**Para** quien opera el lago cuando ya no cabe en una sola máquina. **Al
final** se sabe cuándo trasladar el lago a pools, cómo va el traslado, cómo
añadir, emparejar y sacar pools después, y qué esperar en cada paso.

## Por qué y cuándo

Un lago empieza en **una máquina con un disco de datos**, con una [réplica
DRBD](../copies/) si se quiere, y crece agrandando ese disco
([Capacidad](../capacity/#crecer-el-disco)). Un disco no crece para
siempre: pasados unos pocos terabytes, una sola máquina es lenta de copiar,
de volcar y de reemplazar. Desde entonces el lago crece con **pools**:

- Un **pool** son **cuatro máquinas con un disco de datos cada una**, unidas
  con el rol **lake**. RustFS reparte cada objeto entre los cuatro discos con
  dos discos de paridad (EC:2): cualquier máquina del pool puede detenerse y
  el lago sigue leyendo y escribiendo; con dos detenidas aún lee.
- El lago se traslada a su primer pool **una vez**, desde su máquina (y sus
  copias). Después nunca vuelve a DRBD y crece añadiendo pools de cuatro.

**Configuración**, **Lago**, **Traslado a pools** dice cuánto tiene el lago
frente al tamaño al que se aconseja el traslado: **4 TiB** por omisión
(`LAKE_MOVE_ADVISE_BYTES`, en bytes, en el entorno del core). Por encima,
la tarjeta y la línea `lake move` de `qd doctor` avisan. Es solo un
consejo: el traslado puede hacerse antes, y un lago puede quedarse en su
máquina mientras su disco pueda crecer.

## Antes del traslado

:::caution[El disco de datos se formatea]
Unir una máquina de un pool formatea el disco de datos de la máquina: todo lo que tenga se
pierde. Solo se toma un disco entero en blanco, nunca el del sistema.
Revisar antes con `lsblk -o NAME,SIZE,TYPE,FSTYPE,PTTYPE,MOUNTPOINT` y, con
más de un disco en blanco, nombrarlo con `--disks DISPOSITIVO`
([Antes de unir](../layouts/#antes-de-unir-el-disco-de-datos-se-borra)).
:::

- **Cuatro servidores nuevos**, cada uno con un disco de sistema y **un**
  disco de datos en blanco al menos tan grande como lo que el lago tiene hoy
  (con EC:2 cada uno guarda la mitad de los datos, pero el lago seguirá
  creciendo ahí). El disco de sistema sigue la misma regla que cualquier
  máquina del lago ([Los discos de las máquinas del
  lago](../../install/#los-discos-de-las-máquinas-del-lago)).
- Las cuatro se alcanzan entre sí en el puerto **9000** de RustFS, y el
  master y las demás máquinas alcanzan cada una en el **443**; durante el
  traslado, la máquina antigua del lago y las del pool alcanzan sus puertas
  entre sí en el **443** ([Referencia](../reference/#puertos)).
- Ninguna actualización en curso, ningún otro traslado, ningún pool
  saliendo.
- Tiempo: el lago se copia mientras sirve; cuenta la copia a la velocidad de
  la red entre la máquina del lago y el pool (cerca de una hora por
  terabyte a 1 Gbit/s).

## Para trasladar el lago a un pool

1. En **Configuración**, **Lago**, en **Traslado a pools**, elegir
   **Trasladar a un pool**.
2. Escribir el **Nombre del pool** (minúsculas, dígitos y guiones; no
   `main`; se conserva para siempre) y las cuatro **Máquinas**, separadas
   por comas: los nombres que tendrán los servidores nuevos (`lake-p1,
   lake-p2, lake-p3, lake-p4`). Elegir **Iniciar el traslado**.
3. **Se debería ver** un comando de unión por máquina, cada uno válido una vez
   hasta la hora que muestra. Ejecutar cada uno, como root, en el servidor de
   ese nombre: se une con el rol **lake** y su único disco como disco del
   pool (`QD_JOIN_LAKE_DRIVES=xfs`). Los comandos se muestran una vez;
   **Comandos de unión** en la tarjeta da nuevos para las máquinas que aún
   no se unieron.
4. Aprobar las cuatro máquinas en **Configuración**, **Máquinas**.

Desde ahí el core conduce el traslado solo, un paso cada pocos segundos; la
tarjeta muestra cada paso y se lee de nuevo cada 10 segundos:

| La tarjeta dice | Qué pasa |
|---|---|
| _Traslado a … pedido …: esperando que sus cuatro máquinas se unan y se aprueben_ | El pool se forma junto al lago cuando las cuatro están aprobadas; aún no se copia nada |
| _Trasladando a … (desde …): copiando el lago mientras sirve_ | La replicación de sitio de RustFS copia cada bucket, cada versión, cada bloqueo de objetos y los usuarios y políticas de los buckets del lago al pool. El lago sirve como antes. El core compara los objetos y bytes de ambos lados, bucket por bucket |
| _Trasladando a …: escrituras en pausa mientras llegan los últimos objetos y las tablas_ | Cuando ambos lados son iguales, **las escrituras se pausan**: la revisión del lago responde 503 `lake_paused` a las escrituras nuevas, los cortes y las ejecuciones programadas esperan (425 `lake_moving`), los respaldos del master omiten su copia al lago. Tras 10 segundos (terminan las escrituras en curso) se comparan de nuevo; el archivo de metadatos actual de cada tabla debe estar en el pool; luego se quita la replicación, cada tabla se registra en el catálogo del pool en sus metadatos y se aplican de nuevo las reglas de los buckets (el bloqueo de los respaldos, `qd-noncurrent`, el versionado) |
| _El lago es de … desde …_ | `qd-lake` nombra ahora el pool: los proxies del lago, Loki, Mimir y los respaldos llegan al pool en menos de un minuto, y las máquinas antiguas del lago rechazan toda petición. Las escrituras siguen |
| _El lago se trasladó a … el …_ | Se muestra cuando las máquinas antiguas del lago están retiradas |

Las lecturas nunca se pausan. Las escrituras se pausan durante la última
comparación y el catálogo, normalmente menos de un minuto (56 segundos
en máquinas de prueba de una CPU cada una); si
ambos lados no son iguales en **15 minutos**, las escrituras siguen, el
traslado vuelve a copiar y la tarjeta dice por qué. Un paso fallido se
muestra bajo el estado (_Su último paso falló; se intenta de nuevo cada
pocos segundos: …_) y se vuelve a dar.

5. Cuando la tarjeta diga _El lago es de … desde …_, retirar las máquinas
   antiguas del lago (la primera y su réplica) en **Configuración**,
   **Máquinas**. Sus datos quedan en sus discos; borrarlos cuando ya no hagan
   falta.

**Se debería ver** en `qd doctor` `lake move` PASS (_the lake is in pools
since its move into …_) y `lake pools` con el uso del pool; en
**Configuración**, **Lago**, las tarjetas **Los pools del lago** y
**Rebalanceo** en lugar de **Las copias del lago**.

### Para abandonar el traslado

Antes del cambio, **Abandonar el traslado** detiene la copia: se quita la
replicación, las escrituras siguen si estaban en pausa y el lago queda en
su máquina exactamente como estaba. Las máquinas del pool pueden retirarse
entonces; un traslado nuevo empieza desde el principio. Después del cambio
no hay vuelta atrás.

Se audita como `lake:move:started` y `lake:move:aborted` sobre
`lake/pool:<nombre>`.

## Cómo llegan los clientes a un lago de pools

- `qd-lake` nombra un nodo de los pools (el primer nodo aprobado, por
  nombre, de un pool que no esté saliendo). Loki, Mimir y las copias de
  seguridad del master lo usan.
- Cada nodo que sirve recibe además un nombre propio, `qd-lake-n1`,
  `qd-lake-n2` …, escrito en los hosts de cada máquina. Cada **proxy del
  lago** junto a Trino (en el master y en cada worker) reparte sus
  peticiones entre esos nombres, comprueba el `/health` de cada puerta cada
  5 segundos (`QD_PROXY_HEALTH_EVERY`) y reintenta una petición fallida en
  otro nodo (3 intentos): una máquina del pool que se detiene le cuesta a
  Trino unos segundos, no sus consultas.
- Un nodo de un pool tiene el mismo certificado de máquina y la misma puerta
  que cualquier máquina del lago ([Acceso](../access/)).

## Para añadir un pool

:::caution[El disco de datos se formatea]
Unir una máquina de un pool formatea el disco de datos de la máquina: todo lo que tenga se
pierde. Solo se toma un disco entero en blanco, nunca el del sistema.
Revisar antes con `lsblk -o NAME,SIZE,TYPE,FSTYPE,PTTYPE,MOUNTPOINT` y, con
más de un disco en blanco, nombrarlo con `--disks DISPOSITIVO`
([Antes de unir](../layouts/#antes-de-unir-el-disco-de-datos-se-borra)).
:::

Cuando los pools se llenan (la línea `lake pools` del doctor, la alerta
`lake_disk_filling`), añadir un pool:

1. En **Configuración**, **Lago**, en **Los pools del lago**, elegir
   **Añadir un pool**.
2. Escribir el **Nombre del pool** y sus cuatro **Máquinas** (`lake-q1,
   lake-q2, lake-q3, lake-q4`); elegir **Obtener los comandos**.
3. Ejecutar cada comando como root en su servidor; aprobar las cuatro
   máquinas en **Configuración**, **Máquinas**.

El pool entra al lago cuando sus cuatro máquinas están aprobadas y todos los
pools anteriores entraron: sus máquinas arrancan RustFS con la nueva lista
de pools y esperan, y el core pide al lago que tome el pool **en vivo** (el
mantenimiento de pools de RustFS: cada nodo revisa la nueva lista y luego
todos cambian a ella a la vez). Ninguna máquina de los pools anteriores se
reinicia y el lago sigue sirviendo; las peticiones pueden esperar unos
segundos en el cambio. **Se debería ver** el pool _En el lago_ con su
espacio. Los objetos nuevos van entonces
sobre todo al pool con más espacio; los ya escritos se quedan donde están
hasta un rebalanceo.

Un pool son exactamente cuatro máquinas de un disco cada una. Una máquina de
un pool nunca pasa a ser un nodo DRBD.

## Para rebalancear

Un pool nuevo empieza vacío. **Rebalanceo** en **Configuración**, **Lago**
muestra cuánto se separan las proporciones usadas de los pools. Cuando
difieren en más de un **10 %**, **Iniciar un rebalanceo** mueve objetos de
los pools más llenos hasta que cada uno tenga su parte, mientras el lago
sirve; la tarjeta muestra el estado de cada pool y lo que se movió, leído
de nuevo cada 10 segundos. **Detener el rebalanceo** lo detiene; lo movido
queda donde fue.

Un rebalanceo se rechaza antes de que el lago se traslade a pools (409
`not_moved`), mientras se retiran los datos de un pool, cuando el lago
tiene un solo pool o cuando los pools están dentro del umbral. Se audita
como `lake:rebalance:started` y `lake:rebalance:stopped` sobre
`lake/pools`.

## Para sacar un pool

Un pool puede sacarse conservando sus datos, siempre que quede otro pool
(409 `last` si no):

1. **Retirar datos** en la fila del pool: RustFS mueve cada objeto del pool
   a los demás pools mientras el lago sirve. Se rechaza si los demás pools
   no tienen libre el **doble** de lo que usa el pool (409 `no_room`), y
   mientras corre un rebalanceo. La fila muestra objetos y bytes movidos y
   fallidos; **Cancelar retirada** la detiene (el pool vuelve a servir).
2. Cuando la fila diga _Retirada completa_, **Quitar del lago**. No se
   puede deshacer.
3. **Las escrituras se pausan** mientras el pool sale (la tarjeta dice _El
   pool … está saliendo del lago_): el core lee primero la ubicación de los
   metadatos de cada tabla, pide al lago que saque el pool **en vivo**
   (ninguna máquina se reinicia), luego revisa cada tabla en el catálogo de
   los pools que quedan (registra de nuevo la que falte) y aplica otra vez
   las reglas de los buckets. Un minuto o dos; las lecturas siguen, `qd
   doctor` dice `lake pool leaving`.
4. Retirar las cuatro máquinas del pool en **Configuración**, **Máquinas**.

Se audita como `lake:pool:decommission`, `lake:pool:decommission-canceled`
y `lake:pool:removed` sobre `lake/pool:<nombre>`.

## Cuando falla una máquina de un pool

| Caso | Qué pasa | Qué hacer |
|---|---|---|
| Se detiene una máquina de un pool | El pool lee y escribe desde las otras tres; los proxies del lago dejan fuera su nodo en segundos | Devolverla; RustFS repara lo que se perdió |
| Se detienen dos máquinas de un pool | El pool lee, sus escrituras fallan (sin quórum de escritura): fallan los cortes que escriben ahí | Devolver primero una |
| Se detiene el nodo que nombra `qd-lake` | Trino sigue por sus proxies (otros nodos); Loki, Mimir y los respaldos esperan a que vuelva | Devolverlo, o retirarlo cuando su pool pueda perderlo: el nombre pasa entonces al nodo siguiente |
| Se pierde el disco de una máquina de un pool | Como una máquina detenida | Reemplazar el disco y dejar que RustFS repare, o retirar los datos del pool |

## Límites

- El traslado es de ida: no hay vuelta a DRBD.
- `qd-lake` sigue al primer nodo aprobado, no al más sano: cuando ese nodo
  está caído, Loki, Mimir y los respaldos lo esperan (los proxies
  del lago no). La dirección flotante de DRBD no se usa una vez el lago está
  en pools.
- Un pool son exactamente cuatro máquinas de un disco; otras formas se
  rechazan.
- Los pools necesitan RustFS 1.1.0 o posterior (su mantenimiento de pools
  y recarga en vivo); todos los pools tienen el mismo ancho.
- El traslado, la salida de un pool y el rebalanceo se verificaron en
  máquinas de desarrollo (el traslado, cuatro máquinas de pool de 1 vCPU) y
  contra RustFS 1.1.0 en una prueba (añadir un segundo pool en vivo,
  rebalanceo, retirada de datos y salida en vivo, reiniciar nodos uno a
  uno), aún no en hardware de producción.
