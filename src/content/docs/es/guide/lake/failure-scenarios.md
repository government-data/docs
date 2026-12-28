---
title: Cuando el lago falla
description: Una guía de guardia para las fallas del lago, caso por caso (una máquina del lago perdida con o sin réplica, una partición de red, una copia atrasada, el master perdido, el master y quien tiene el lago perdidos a la vez, una falla durante una actualización, un disco lleno, una renovación de certificado, un kernel sin DRBD, Trino contra un lago muerto), con qué pasa, qué ves y qué hacer.
sidebar:
  label: Escenarios de falla
---

**Para** quien está de guardia en la instalación. **Al final** se puede
saber por lo que se ve en qué caso se está y qué hacer.

Los conceptos detrás de cada caso están en sus propias páginas:
[las copias del lago](../copies/), [el acceso](../access/),
[respaldos y el lago](../backups-and-the-lake/).

## Dónde mirar

- **Configuración**, **Lago**: _El lago principal_ (si responde, discos en
  línea y fuera de línea) y, en un lago DRBD, _Las copias del lago_ (el
  papel de cada máquina, su copia, su espacio y los avisos); en pools, _Los
  pools del lago_ y _Traslado a pools_ (un pool saliendo, escrituras en
  pausa).
- **Configuración**, **Máquinas**: el estado de cada máquina y cuándo se
  supo de ella por última vez.
- Las alertas, en Monitorización y por correo ([Logs y alertas](../../logs-and-alerts/)):
  `machine_silent`, `cut_failed`, `lake_pool_filling`, `lake_disk_filling`,
  `disk_low`.
- El registro de auditoría: `certificate_refused` con `lake:certificate`
  nombra una máquina que el lago rechazó.
- En una máquina del lago, como root: `drbdadm status qd-lake`,
  `journalctl -u qd-node`, `docker ps` del proyecto `lake-rustfs`.

## Caso por caso

| Caso | Qué pasa | Qué se ve | Qué hacer |
|---|---|---|---|
| **Se pierde una máquina del lago, sin réplica** | RustFS no está: toda consulta que lee o escribe el lago falla en cerca de un minuto, los gráficos de Análisis fallan, Loki y Mimir guardan en sus logs locales lo que no pueden subir, los respaldos del master no se copian | `machine_silent`; `cut_failed` para cada corte; _No se pudo llegar al lago principal_ | Devolver la máquina: su disco tiene el lago. Si se pierde su disco de datos, se pierden los datos del lago: los volcados antes de las actualizaciones están en la misma máquina. Consultar a quien da soporte a la instalación; los cortes pueden correrse otra vez desde las fuentes, los cortes anteriores no |
| **Se pierde la máquina que tiene el lago, con réplica** | La réplica, al día y con el voto del master, toma el lago en cerca de un minuto, sin perder escrituras; las consultas en curso fallan | La réplica **Tiene el lago**; la máquina perdida _Sin noticias desde …_, su copia _Desconocida_ | Nada urgente. Devolver la máquina: vuelve a entrar como copia y se pone al día. Si se perdió para siempre, quitarla del lago (se ofrece en cuanto otra máquina tiene el lago) y retirarla; luego añade una réplica nueva ([Las copias del lago](../copies/#para-quitar-una-máquina-del-lago)) |
| **Una partición de red** | Una máquina del lago que no ve ni la otra copia ni el master pierde el quórum y deja de escribir (sus escrituras fallan); el lado con dos votos conserva o toma el lago | _no tiene quórum_ en esa máquina | Arreglar la red. La máquina aislada vuelve a entrar como copia y se pone al día; nunca escribió nada que les falte a las otras |
| **La copia que queda está atrasada** | La máquina que tenía el lago falló mientras la otra copia estaba desconectada o aún copiando: esa copia nunca se promueve; el lago espera | La copia muestra **Atrasada** o **Copiando**; nada **Tiene el lago** | Devolver la máquina que tuvo el lago por última vez: tiene los datos más nuevos. Forzar a la copia atrasada a tomar el lago (`qd-node lake promote --force`) pierde lo que le faltó: solo si esa máquina se perdió para siempre |
| **Dos copias y ningún desempate** | El núcleo no conoce la dirección del master: el quórum y el promotor están apagados; una falla no se toma de forma automática | _Dos copias y ningún master que desempate_ | Avisar a quien da soporte a la instalación (`QD_CORE_ADDRESS`). Mientras tanto, cambiar el lago a mano si falla quien lo tiene |
| **Se pierde el master, el lago está intacto** | La puerta no puede preguntar al núcleo, así que al lago no llega nada salvo el camino de los respaldos; con réplica, las dos máquinas del lago siguen teniendo quórum | Toda la plataforma está caída | Devolver el master desde el kit de recuperación ([Respaldos y recuperación](../../backups/#devolver-la-instalación-a-un-master-nuevo)); las máquinas del lago se dejan como están |
| **Se pierden a la vez el master y la máquina que tiene el lago, con réplica** | La réplica no ve ni la otra copia ni el master: tiene un voto de tres, no distingue si se perdieron o si se cortó la red, y no toma el lago | La réplica está arriba, nada tiene el lago | Con la certeza de que ambos se perdieron (apagados o destruidos, no solo inalcanzables), en la réplica `sudo qd-node lake promote` ([Las copias del lago](../copies/#para-promover-una-réplica-a-mano)): en unos 20 segundos tiene el lago. Luego devuelve el master desde el kit; en cuanto responde, el diseño se aplica de nuevo y el quórum vuelve a ser de mayoría |
| **Se pierden a la vez el master y la máquina del lago, sin réplica** | Se pierden la instalación y sus copias | Nada responde | Restaurar desde un destino fuera de la instalación, si se añadió uno ([Respaldos y recuperación](../../backups/#si-también-se-pierde-la-máquina-del-lago)) |
| **Un objeto del lago borrado o sobrescrito por error** | Las copias lo siguen de inmediato (una copia no es un respaldo); los datos anteriores del objeto se guardan 7 días como versión | Un corte o un gráfico falla al leer un archivo que ya no está | Dentro de los 7 días, deshacerlo con el cliente de RustFS ([Buckets y stores](../buckets-and-stores/#para-recuperar-un-objeto-borrado-o-sobrescrito)); después, solo un volcado o los respaldos del master |
| **El disco del lago está lleno** | RustFS rechaza escrituras: los cortes fallan; las lecturas siguen funcionando | Primero `lake_pool_filling`, luego `cut_failed` | Crecer el disco de cada máquina del lago, o añadir un pool en el diseño antiguo ([Capacidad](../capacity/)) |
| **La máquina que tiene el lago falla durante una actualización** | Hay una copia aparte para la actualización: está atrasada y no se promueve sola; el lago espera, la actualización falla y vuelve atrás | Nada **Tiene el lago**; la copia aparte **Atrasada**; `lake rollback point` de `qd doctor` en WARN | Devolver la que tenía el lago: la copia se reconecta y se pone al día. Si se perdió para siempre, `sudo qd-node lake promote --force` en la copia devuelve el lago como estaba antes de la actualización (lo que escribió la actualización se pierde) |
| **Una actualización queda crítica con una copia aparte** | La copia sigue aparte como estaba antes de actualizar; el lago corre en la que lo tiene | `lake:` y `why:` de `qd status`; el resultado _Lago: la copia de … sigue aparte_ | Arreglar la causa y luego `qd restore`: se restaura la base de datos y luego la copia toma el lago antes de que arranquen los demás módulos ([Respaldos y el lago](../backups-and-the-lake/#una-copia-aparte-en-vez-del-volcado)) |
| **Al disco del sistema de la máquina del lago le falta espacio para el volcado** | Solo cuando el lago se vuelca (sin una copia al día que mantener aparte). La actualización se niega antes de que el master drene o detenga nada; sin cambios (una máquina a la que le falta después, en el volcado mismo, la hace fallar igual) | Antes, `lake backup room` de `qd doctor`; el resultado de la actualización: _not updated: no room for a role backup: …_ (o, en el volcado, _not enough free space for the dump_) | Liberar espacio en el disco del sistema de la máquina del lago, o agrandarlo a 10 GB + 2,2 × su disco de datos ([Respaldos y el lago](../backups-and-the-lake/#espacio-para-el-volcado)) |
| **Se renueva un certificado** | Normal, cada 8 horas: el certificado anterior sigue pasando 10 minutos mientras la puerta y los proxies cargan el nuevo | Nada; si una recarga sigue fallando, el contenedor se reinicia solo tras 10 intentos | Si sigue llegando `certificate_refused` con `lake:certificate` para una máquina, mirar la salud y los logs de su proxy del lago o de su puerta ([Acceso](../access/#renovación-de-certificados)) |
| **Un kernel sin el módulo de DRBD** | Una máquina del lago que arranca con él sube sin DRBD: sin copia allí; si tenía el lago, la réplica lo toma (o, sola, el lago se detiene) | _tiene kernels sin módulo DRBD compilado_ antes del reinicio | Instalar los headers de ese kernel para que DKMS compile el módulo (`apt install linux-headers-<versión>`), y reiniciar otra vez; cambiar el lago antes de reiniciar a quien lo tiene |
| **Trino contra un lago muerto** | Sus llamadas al catálogo fallan tras 60 segundos sin respuesta, sus lecturas de archivos tras 30 segundos y 3 reintentos | `cut_failed` con _El motor dijo:_ un error del lago | Arreglar el lago; correr el corte otra vez a mano o esperar su programación ([Acceso](../access/#cuando-el-lago-deja-de-responder)) |
| **El traslado a pools falla antes del cambio** | El lago sigue en su máquina y sirve; las escrituras siguen si estaban en pausa (15 minutos como mucho) | La tarjeta del traslado: _Su último paso falló …_ | Arreglar la causa (una máquina del pool caída, la red entre las puertas); el paso se da de nuevo. O **Abandonar el traslado**: nada cambió ([Pools del lago](../pools/#para-abandonar-el-traslado)) |
| **Se detienen una o dos máquinas de un pool** | Una: el pool lee y escribe desde las otras tres. Dos: lee, sus escrituras fallan | `machine_silent`; con dos, `cut_failed` | Devolverlas; RustFS repara lo que no recibieron ([Pools del lago](../pools/#cuando-falla-una-máquina-de-un-pool)) |
| **Se llenan los discos de un pool** | RustFS escribe en los pools con espacio; un pool lleno no recibe más | `lake_disk_filling`, la línea `lake pools` de `qd doctor` | Añadir un pool de cuatro y rebalancear ([Pools del lago](../pools/#para-añadir-un-pool)) |

Tras un cambio automático la consola del lago sigue al lago: en cerca de un
minuto abre en la máquina que lo tiene ahora ([Consola y
permisos](../console-and-permissions/#dónde-se-llega-a-la-consola)).
