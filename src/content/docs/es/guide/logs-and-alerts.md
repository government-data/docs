---
title: Logs y alertas
description: "Para quien opera la instalación: dónde están los logs de cada servicio y cómo buscarlos en Grafana, recetas para seguir un corte fallido, una ejecución o una petición entre servicios, el tablero «Logs por ejecución» y las alertas: qué significa cada una y qué hacer primero."
sidebar:
  label: Logs y alertas
---

**Para** quien opera la instalación en el día a día, con una cuenta en
la plataforma y en Grafana (**Monitorización** en el menú de aplicaciones),
no una consola en los servidores. **Al final** se sabrá por qué falló un
corte, seguirás una ejecución o una petición por todos los servicios y
se sabrá qué pide cada alerta.

**Quién puede hacerlo:** `observability:View` (política **Lectores de la
monitorización**) abre los tableros y las alertas; **Explorar**, donde
se escriben búsquedas propias, necesita `observability:Edit` (**Editores
de la monitorización**); los silencios también. Ver
[Permisos](../permissions/).

## Dónde están los logs

Cada servicio de cada máquina escribe sus logs en un solo lugar, Loki, que
Grafana lee. Nunca se necesita entrar a un servidor para leer un log.

- **Contenedores.** Cada servicio de cada módulo corre en un contenedor; su
  salida se recoge en su propia máquina y se envía a Loki en el servidor
  principal. Los logs de un módulo nuevo llegan con él y se van cuando se
  quita.
- **Servicios del sistema.** El agente que instala y actualiza la
  plataforma (`government-data-agent`) y el servicio que mantiene inscrita a
  cada máquina unida (`qd-node`) no son contenedores: sus logs se leen del
  diario del sistema (journal) de la máquina y también llegan a Loki.
- **Cuánto tiempo.** Loki guarda 90 días: esa es la historia de los logs.
  Lo que una máquina guarda en su propio disco es solo un búfer hasta que
  Loki tiene las líneas: el driver `local` de Docker, a lo sumo 2 archivos
  de 10 MB por contenedor (unos 20 MB), y el diario del sistema, a lo sumo
  200 MB. Los logs nunca llenan un disco; las líneas más antiguas se buscan
  en Loki, no en la máquina.

Cada línea lleva estas **etiquetas**, con las que se eligen líneas en Loki:

| Etiqueta          | Qué contiene                                                    | Ejemplos                                       |
| ----------------- | --------------------------------------------------------------- | ---------------------------------------------- |
| `vm`              | La máquina                                                      | `qd-master`, `lake-1`, `trino-worker`          |
| `compose_project` | El módulo; `host` para los servicios del sistema                | `core`, `quality`, `orchestrator`, `engine-trino`, `host` |
| `container`       | El contenedor, o el nombre del servicio del sistema             | `quality-server-1`, `core-api-1`, `qd-node`    |
| `service`         | El servicio dentro de su módulo                                 | `server`, `api`, `runner`                      |
| `level`           | `trace`, `debug`, `info`, `warn`, `error` o `fatal`             | `error`                                        |

Qué significa cada nivel aquí: **info** es lo que pasó (un corte
terminado, un ajuste cambiado, un lote de correos enviado); **warn** es un
fallo que se reintentará, o una petición rechazada; **error** es un fallo
que se abandona. Una petición que salió bien no deja línea en **info**:
cuántas hubo y qué tan rápidas fueron está en las métricas, y quién hizo
qué está en el registro de auditoría.

## Los campos de una línea

La mayoría de los servicios escriben cada línea en JSON, con `time`,
`level` y `msg` (o `message`). Una línea sobre un trabajo lo nombra con
estos campos, cuando los tiene:

| Campo        | Qué nombra                                                                                         |
| ------------ | -------------------------------------------------------------------------------------------------- |
| `run`        | Una ejecución de un trabajo en un motor (una extracción, una evaluación…), con el id que le da el orquestador |
| `job`        | El trabajo de quality al que pertenece la ejecución                                                |
| `chain`      | La cadena de trabajos de un corte (extraer, derivar, evaluar…)                                     |
| `kind`       | El tipo de trabajo: `extract`, `evaluate`, `derive`, `fingerprint`, `campaign_progress`…           |
| `dataset`    | El dataset, como `asesores`                                                                        |
| `cut`        | La fecha del corte, como `2026-12-08`                                                              |
| `campaign`   | El id de una campaña                                                                               |
| `request_id` | La petición para la que se escribió la línea (ver [Una petición por su id](#una-petición-por-su-id)) |

Un trabajo que falla dice además qué falló y por qué: `error` (una clase
corta, como `statement_failed`), `statement` (el paso) y `cause` (el
mensaje del motor, Trino, en una línea). El runner del motor nombra además
cada consulta que envió a Trino: `trino_query_id`.

Los logs no llevan contraseñas ni tokens. El mensaje del motor (`cause`)
puede citar un valor de los datos, como cuando un valor no se puede
convertir: quien lea los logs de Grafana debe ser alguien que pueda ver
los datos.

## Buscar en Explorar

1. En el menú de aplicaciones, abrir **Monitorización**.
2. En el menú de Grafana, abrir **Explorar**. La fuente de datos es **Loki**.
3. Pasar el editor de consultas a **Código**, pegar una receta de abajo y
   elegir arriba un rango de tiempo (las últimas 24 horas, por ejemplo).
4. Ejecutarla con el botón azul de actualizar, arriba (ejecutar consulta),
   o con Mayús+Enter. Las líneas más nuevas salen primero; abrir una para
   ver sus campos.

Grafana muestra cada hora en la zona horaria de la plataforma, la de
**Configuración**, **Plataforma**.

![Explorar con Loki: cada línea con una causa del motor, del dataset asesores](../../../../assets/guide/logs/explore-es.webp)

Una línea que lleva `request_id` o `run` muestra un enlace junto al campo:
**Every line of this request** busca ese id en todas partes; **Logs por
ejecución** abre el tablero de la ejecución (abajo).

## Recetas

Copiarlas tal cual y cambiar lo que está entre ángulos. `{vm=~".+"}` lee
todas las máquinas y todos los módulos.

### Los errores de un servicio

```text
{container="quality-server-1", level=~"error|fatal"}
```

Un módulo entero: `{compose_project="quality", level=~"error|fatal"}`. Los
fallos que se reintentarán son `warn`: `level=~"warn|error|fatal"`.

### Un corte fallido y su causa

Cada fallo que lleva el mensaje del motor, de cualquier servicio:

```text
{vm=~".+"} | json | cause != ""
```

Solo un dataset, y solo los cortes que fallaron:

```text
{compose_project="quality"} |~ `cut failed` | json | dataset="<dataset>"
```

La línea nombra la ejecución (`run`) que falló, su `error`, su `statement`
y la `cause`. Llevar el `run` a la receta siguiente o a **Logs por
ejecución**.

### Todas las líneas de una ejecución

```text
{vm=~".+"} |= `"run":"<id de la ejecución>"`
```

Quality, el orquestador y el runner del motor nombran la ejecución, en la
máquina en que haya corrido.

### Una consulta de Trino

El runner nombra cada consulta que envió (`trino_query_id`, como
`20261208_015725_00303_gc2zu`). Las líneas de Trino sobre ella:

```text
{compose_project=~"engine-trino|query-trino"} |= "<id de la consulta>"
```

### Una petición por su id

Cada respuesta de la plataforma lleva un encabezado `X-Request-Id`, y el
cuerpo de un error lleva el mismo id como `trace_id`. Cuando alguien
reporte un error, pedirle ese id (en el navegador: herramientas de
desarrollo, **Red**, la petición, sus encabezados de respuesta). Luego:

```text
{vm=~".+"} |= "<id de la petición>"
```

Eso encuentra las líneas del core, las del módulo y las de Traefik (la
entrada de la plataforma). El log de acceso de Traefik lo nombra en un
campo propio; la búsqueda exacta es:

```text
{container="core-traefik-1"} | json | downstream_X_Request_Id="<id de la petición>"
```

Traefik registra solo las peticiones que fallaron (estado 400 a 599) o que
se reintentaron.

### El agente y el servicio de las máquinas

```text
{compose_project="host", container="government-data-agent"}
```

```text
{compose_project="host", container="qd-node", vm="<máquina>"}
```

### Una actualización, paso a paso

El agente escribe una línea al empezar cada fase de una actualización
(`phase`: `draining`, `backing_up`, `applying`, `verifying`,
`rolling_back`, `restoring`), con lo que tardó la anterior (`ended`,
`duration_ms`); una línea por paso, con su `duration_ms`: cada paquete
descargado y cada imagen descargada, cada base volcada y cada volumen
copiado, el paquete de cada módulo puesto, sus contenedores recreados,
dejados como estaban o arrancados de nuevo, cada paso de una migración
de PostgreSQL a una versión mayor nueva (`phase="upgrading_database"`,
`step`), la salud del servidor principal, cada máquina unida que ya ejecuta la versión nueva (`machine`);
y el resultado (`phase="done"`, `kind`). Son decenas de líneas por
actualización; mientras espera (trabajo en curso, máquinas que arrancan)
escribe como mucho una línea cada 30 segundos.

Elegir el rango de tiempo de la actualización (desde **Actualizar ahora**
hasta su resultado) y leer todas las líneas del agente; los cambios de fase,
los pasos de la instalación y el resultado nombran la versión:

```text
{compose_project="host", container="government-data-agent"}
{compose_project="host", container="government-data-agent"} | json | version="<versión>"
```

Solo los pasos lentos, o solo lo que salió mal:

```text
{compose_project="host", container="government-data-agent"} | json | duration_ms > 10000
{compose_project="host", container="government-data-agent", level=~"warn|error"}
```

Cuando un módulo no arranca o no queda sano, el agente lee las últimas 50
líneas de cada uno de sus contenedores que fallan y las registra en `warn`
(`module`, `container`, `state`, `lines`), aunque el contenedor haya vivido
solo unos segundos y no haya llegado a Loki por sí mismo. Esas mismas
líneas cierran el resultado de la actualización (`qd status`, la página
**Actualizaciones**).

El agente de nodo de una máquina unida escribe una línea por ronda
(`phase` = `role_round`, `revision`, `modules`, `duration_ms`), una por
módulo levantado o recreado (`step`, `duration_ms`) y, cuando los
servicios de un módulo no levantan, la causa y las últimas líneas de sus
contenedores que fallan:

```text
{compose_project="host", container="qd-node", vm="<máquina>"} | json | phase="role_round" or module!=""
```

Cuando el agente o el `qd-node` de una máquina se reemplaza por el que
trae una versión (ver [El agente y `qd-node` se actualizan
solos](../stack/agent/#el-agente-y-qd-node-se-actualizan-solos)), el
binario nuevo lo dice, y el anterior dice por qué cuando hubo que volver a
ponerlo:

```text
{compose_project="host", container=~"government-data-agent|qd-node"} |~ "replaced itself|did not take over|on trial"
```

### Un evento de auditoría por su petición

El registro de auditoría dice quién hizo qué; sus eventos guardan el id de
la petición que los hizo. La pantalla de auditoría aún no lo muestra. Con
una sesión de administrador, abrir en el navegador
`https://<instalación>/api/audit/events?limit=200` (los más nuevos
primero; `from` y `to` toman segundos Unix para acotar el tiempo) y buscar
el id en la página: el evento con ese `request_id` es el que buscas.

## El tablero «Logs por ejecución»

Un tablero que reúne todo lo de una ejecución.

1. En Grafana, abrir **Paneles de control**, carpeta **Government Data ·
   Monitorización**, **Logs por ejecución**.
2. Elegir arriba el rango de tiempo de modo que cubra el corte (las últimas
   24 horas, los últimos 7 días).
3. Acota la lista con **Dataset** y **Corte** (la fecha del corte, como
   `2026-12-08`), o dejarlos vacíos.
4. En **Ejecuciones**, cada ejecución de quality en el rango, con su
   resultado (**Terminada** o **Falló**), su tipo, su error y su causa. Elegir el id de una
   ejecución para abrirla. También se puede escribir el id en **Id de la
   ejecución**.
5. Leer, de arriba abajo:
   - **Por qué falló**: las líneas del fallo de quality, del runner y del
     corte, con el mensaje del motor;
   - **Líneas de la ejecución, en orden**: cada línea que nombra la
     ejecución, en quality, el orquestador y el runner;
   - **Consultas de Trino de la ejecución**: los ids de sus consultas de
     Trino, y cuál falló;
   - **Líneas por servicio**: cuántas líneas escribió cada servicio.
6. **Id de la petición** muestra, al final, cada línea de una petición
   (`request_id`), en cualquier servicio.

![El tablero «Logs por ejecución» sobre una ejecución fallida: las ejecuciones, por qué falló y sus líneas en orden](../../../../assets/guide/logs/run-logs.webp)

## El tablero «Cargas»

Las cargas de las tablas de las fuentes y de los conjuntos de archivos
(ver [Seguimiento de cargas](../load-monitoring/)): **Dashboards**, carpeta
**Government Data · Monitorización**, **Cargas**. Su rango son los últimos
30 días. Arriba, las alertas `load_anomaly` activas y el registro de
cargas fuera de rango (fuente, tabla, dataset y corte, filas, rango
esperado, más o menos filas, y «level shift» cuando tres seguidas movieron
el nivel). Elegir la **fuente** y la **tabla** (una fila por tabla elegida)
para ver, de cada una: sus filas cargadas frente al mínimo y el máximo
esperados (sin rango mientras la tabla aprende), si su última carga quedó
fuera de rango (1) o no (0), las filas leídas y rechazadas (archivos) y la
duración de la carga (se muestra, nunca se alerta). La decisión sobre una
carga se toma en Calidad, no aquí.

## Alertas

Grafana revisa las reglas de alerta cada minuto. Están en **Alertas**,
**Alert rules** (Grafana aún no traduce todos sus menús), en la carpeta **Government Data · Máquinas · Machines**; el
resumen de cada regla está en español y en inglés.

![Las reglas de alerta](../../../../assets/guide/logs/alert-rules-es.webp)

### Qué significa cada una y qué hacer primero

| Regla                                                 | Se dispara cuando                                                                         | Qué hacer primero                                                                                                                                         |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `disk_low`, `disk_critical`                           | Al disco de una máquina le queda menos de 10 % (5 %) libre                                | Buscar qué creció (los logs de esa máquina, su tablero **Infraestructura**); avisar a quien da soporte a la instalación antes de que llegue a 0.            |
| `disk_filling`                                        | Un disco con menos de 40 % libre se llenará en menos de 24 horas al ritmo de las últimas 6 | Como arriba, antes de que quede poco.                                                                                                                     |
| `lake_pool_filling`, `lake_pool_filling_critical` | El lago está usado en más de 80 % (90 %) y se llenará en menos de 30 días | Crecer el disco de datos de las máquinas del lago o, en un lago de pools, añadir un pool ([Cuando el lago se llena](../lake/capacity/#cuando-el-lago-se-llena)). |
| `lake_disk_filling`, `lake_disk_filling_critical` | Un disco del lago (el de cada máquina de un pool, en un lago de pools) está usado en más de 80 % (85 %) durante 30 minutos | Como arriba; un pool más lleno recibe menos objetos nuevos, y ninguno cerca del 90 % ([Pools del lago](../lake/pools/)). |
| `memory_low`, `memory_low_critical`                   | A una máquina le queda menos de 10 % (5 %) de memoria disponible                          | Mirar qué contenedor la usa en **Infraestructura**; una máquina que se queda ahí necesita más memoria.                                                      |
| `network_errors`                                      | Una interfaz de red descarta o falla paquetes                                             | Avisar a quien opera la red, con la máquina y la interfaz.                                                                                                |
| `clock_offset`, `clock_offset_critical`, `clock_unsynchronised` | El propio servicio de hora de la máquina dice que se desvía más de 1 s (30 s), durante 5 minutos, o que no está sincronizado | Corregir la sincronización de hora de la máquina (NTP): los certificados y el inicio de sesión fallan con un reloj errado.                                  |
| `clock_skew`                                          | El reloj de una máquina unida difiere más de 2 s del del maestro, durante 2 minutos, según lo midió el núcleo (`qd_machine_clock_offset_seconds`, por `vm` y `role`); el resumen da los segundos | En esa máquina, `timedatectl` y su servicio de hora (`chrony` o `systemd-timesyncd`); `sudo qd doctor` en el maestro nombra cada máquina desviada (su línea `clock`). El lago rechaza las tablas Iceberg escritas con un reloj un minuto desviado. |
| `clock_skew_critical`                                 | Lo mismo, más de 30 s, durante 1 minuto                                                    | Como arriba, ya: pasado un minuto el lago rechaza escrituras y una tabla puede quedar ilegible; los cortes fallan hasta que los relojes coincidan y luego corren de nuevo. |
| `certificate_expiring`, `node_certificate_low`        | El certificado de una máquina vence pronto                                                | Se renueva solo; si esto sigue, la máquina no alcanza al servidor principal: revisar que esté encendida y aprobada en **Configuración**, **Máquinas**.              |
| `machine_silent`                                      | Una máquina no envía métricas                                                             | Revisar que la máquina esté encendida y se pueda alcanzar.                                                                                                 |
| `observability_silent`                                | Ninguna máquina entrega métricas a Mimir desde hace 3 minutos (salta 1 minuto después, en el maestro): las métricas y los registros de todas las máquinas llegan a Loki y Mimir por el `observability-gate` del maestro, así que mientras está caído no salta ninguna alerta basada en registros (`errors_logged`, `cut_failed`, `mail_failed`…) ni las de las métricas de las máquinas | `sudo qd doctor` en el maestro (su línea `modules` nombra `observability/gate`); arrancarlo de nuevo (`sudo docker start observability-gate-1`) o leer sus logs (`docker logs observability-gate-1`). Las máquinas guardan lo que no pudieron enviar y lo envían cuando el gate vuelve (ver Límites). |
| `runner_silent`                                       | Hay ejecuciones en cola y ningún runner de ese motor está vivo                            | Revisar que la máquina del motor (`trino-worker`, el servidor principal) esté encendida; los logs del runner (`engine-trino-runner-1`).                    |
| `queue_stuck`                                         | La ejecución lista más antigua lleva más de 15 minutos esperando                          | Como arriba; un runner puede estar ocupado con una ejecución larga (tablero **Orquestador**).                                                             |
| `runner_paused`                                       | Un runner dejó de tomar ejecuciones nuevas para proteger su máquina                       | El motivo es `low_disk` o `low_memory`: liberar disco o memoria en esa máquina; vuelve a tomar ejecuciones por su cuenta.                                   |
| `missed_fires`                                        | Se perdieron disparos programados en los últimos 15 minutos                               | El orquestador estuvo caído o atrasado: sus logs (`orchestrator-server-1`); el siguiente disparo corre normal.                                             |
| `trino_heap_high`                                     | El heap de un nodo de Trino sigue por encima del 90 % de su máximo tras las recolecciones durante 10 minutos (el coordinador o un worker, con su máquina) | Abrir el tablero **Trino**: la fila del nodo (el heap, la memoria de sus consultas frente a su tope) y, en la fila del clúster, qué grupo de recursos tiene la memoria. Un corte queda muy por debajo; un nodo que se queda ahí necesita una máquina con más memoria (su heap sigue a la de la máquina). |
| `trino_gc_high`                                       | Un nodo de Trino pasa más del 20 % de su tiempo en la recolección de basura durante 10 minutos | Mismo tablero, **Tiempo en recolección de basura** y el heap del nodo: al nodo le falta heap para su carga. Repartir los horarios de los cortes o darle más memoria a la máquina del nodo. |
| `errors_logged`                                       | Un contenedor registró líneas de error o fatales en 5 minutos, y sigue así tras 2 minutos | Buscar los errores de ese contenedor (receta de arriba). Justo después de instalar, actualizar o reiniciar puede dispararse y resolverse sola (ver Límites). |
| `cut_failed`                                          | Falló un corte; nombra el dataset, el corte, el error y la causa del motor                | Abrir **Logs por ejecución** en ese dataset y corte. Corregir la fuente (una tabla renombrada, una contraseña cambiada…) y ejecutar el corte otra vez con **Reemplazarlo**. |
| `file_structure_changed`                              | Un archivo de una fuente de archivos llegó con otra estructura que el formato de su conjunto (nombra la fuente, el conjunto, el archivo y qué cambió) | Abrir la página de la fuente en Calidad, **Conjuntos**: aceptar el cambio o descartar el archivo ([Un archivo cuya estructura cambió](../files-source/#un-archivo-cuya-estructura-cambió)). |
| `load_anomaly`                                        | La carga de una tabla de una fuente (o de un conjunto de archivos) trajo un número de filas fuera de su rango esperado; nombra la tabla, la fuente, el dataset, el corte, las filas y el rango. Solo cuando el seguimiento de la fuente avisa por correo | Abrir el **Seguimiento de cargas** de la fuente en Calidad: **Acepta** la carga si era correcta, **Descártala** si no (y corregir la fuente; luego ejecuta el corte otra vez). Ver [Seguimiento de cargas](../load-monitoring/) y el tablero **Cargas** de abajo. |
| `mail_failed`                                         | No se enviaron en 15 minutos correos a algunos destinatarios (una campaña, una invitación, un correo de cuenta), con el motivo | Revisar **Configuración**, **Correo saliente** (envía una prueba) y las entregas de la campaña.                                   |
| `alerting_heartbeat`                                  | Siempre: le dice al core que las alertas funcionan                                        | Nada. No se envía por correo.                                                                                                                             |

![El detalle de una regla: cut_failed](../../../../assets/guide/logs/alert-rule-es.webp)

**Por qué dos clases de alerta de reloj.** `clock_offset`,
`clock_offset_critical` y `clock_unsynchronised` leen lo que informa el
propio servicio de hora de cada máquina (`node_timex_offset_seconds`,
`node_timex_sync_status`): la corrección que todavía aplica y si se cree
sincronizado. Un reloj que se desvía mientras su servicio sigue informando
una corrección pequeña y «sincronizado» (una máquina cuya fuente de reloj
del kernel quedó inestable se atrasó ~70 s así) no dispara ninguna.
`clock_skew` y `clock_skew_critical` no le creen a la máquina: el núcleo
compara el reloj de cada máquina unida con el del maestro cada vez que la
máquina informa (más o menos cada minuto) y exporta la diferencia como
`qd_machine_clock_offset_seconds{vm, role}` (negativa: atrasada). El
maestro es la referencia, así que no tiene `clock_skew` propio; su servicio
de hora lo siguen vigilando las tres primeras.

### A dónde llegan

Cada alerta, cuando se dispara y cuando se resuelve, va:

- **por correo**, a los **Buzones de las alertas** de **Configuración**,
  **Correo saliente**, bajo **Avisos**, en la plataforma: separados por
  punto y coma; mejor el buzón de un equipo que el de una persona. Grafana
  las envía con el mismo servidor SMTP, para que lleguen aunque la
  plataforma esté caída; con Office 365 (Microsoft Graph) o la lista
  vacía, las alertas no salen por correo. El agente aplica un cambio en
  unos minutos. El asunto y el cuerpo van en español y en inglés, con
  cuándo empezó y terminó cada alerta.
- **a la plataforma**, que guarda las alertas activas de cada máquina.

![Configuración, Correo saliente: los buzones de las alertas](../../../../assets/guide/logs/mail-alerts-es.webp)

En Grafana, **Alertas**, **Notification configuration**: la pestaña
**Puntos de contacto** muestra a dónde van (`qd-mail-and-api`: los buzones
y la plataforma), y **Políticas de notificación** cómo se agrupan: por
máquina y regla, con un recordatorio cada 12 horas mientras una siga
activa.

![Los puntos de contacto](../../../../assets/guide/logs/contact-points-es.webp)

### Silencios e historial

- **Silencia una alerta** que ya conoces (un mantenimiento planeado, un
  disco que se está cambiando): **Alertas**, **Silencios**, un silencio
  nuevo, con un filtro como `vm = lake-1` o `alertname = disk_low`,
  una duración y un comentario. Sigue activa en Grafana pero no envía nada
  hasta que el silencio termine.
- **Qué se disparó y cuándo**: **Alertas**, **History** (los cambios de
  estado de cada regla), o el detalle de una regla, pestaña **Historial**.

## Sin Grafana: las ejecuciones del corte en Calidad

Quien corre los cortes puede no tener Grafana. En Calidad, el menú
**⋯** del dataset, **Cortes…** lista cada corte; uno fallido dice en qué
paso (**Falló al extraer**, **Falló al evaluar**…), su error y, debajo,
**El motor dijo: …** con el mensaje de Trino, la misma `cause` de los
logs. Ver [Si una ejecución falla](../run-cuts/#si-una-ejecución-falla).

![Las ejecuciones de un dataset en Calidad, con el mensaje del motor](../../../../assets/guide/logs/runs-dialog-es.webp)

## Límites conocidos

- Un error que Traefik da por su cuenta (sin ruta, o `502`/`504` cuando un
  módulo está caído) no lleva id de petición: buscar las líneas de Traefik
  por hora (`{container="core-traefik-1"}`) y los logs del módulo en ese
  momento.
- El trabajo que una petición deja para después (la cola, los disparos
  programados, los correos de una campaña) no queda atado al id de esa
  petición: seguirlo por su `run`, `job`, `dataset`, `cut` o `campaign`.
- Superset (los tableros, **Análisis**), el propio Grafana, la consola del
  lago y esta guía no leen ni responden un id de petición.
- `errors_logged` puede dispararse unos minutos después de instalar,
  actualizar o reiniciar un servicio (servicios que arrancan mientras otros
  aún no están listos) y resolverse sola. Si sigue, leer los errores.
- `errors_logged` deja fuera el propio módulo de observabilidad (Grafana,
  Loki, Mimir, Alloy): leer sus errores con
  `{compose_project="observability", level=~"error|fatal"}`.
- `errors_logged` deja fuera los errores de una sesión de psql de una
  persona en el PostgreSQL del núcleo (sus líneas llevan `app=psql`); leerlos
  con `{container="core-postgres-1"} |= "app=psql"`.
- `errors_logged` deja fuera el aviso del RustFS del lago, al arrancar, de
  que su escáner aún no tiene una foto del uso (`Scanner cycle completed
  without a durable data usage snapshot`, `could not certify complete
  usage`): el tamaño de los buckets llega unos minutos después.
- `errors_logged` deja fuera el aviso del Traefik del núcleo de que se
  canceló una verificación de sesión (`context canceled` … `Error calling
  http://api:8080/auth/verify`): el navegador cerró la página o la petición
  antes de la respuesta, lo que no es una falla. Una verificación que vence
  su plazo (`context deadline exceeded`) sí cuenta. También deja fuera el
  `table not found: sources` de Dolt mientras se guarda la primera fuente en
  un catálogo nuevo, como hace con `table not found: mappings`.
- `errors_logged` deja fuera el aviso del RustFS del lago al detenerse de
  que no pudo enviar sus últimas métricas (`observability guard shutdown
  failed`): pasa cuando se detiene antes de que la puerta OTLP de su
  máquina esté arriba (al instalar); no pierde datos del lago.
- `errors_logged` cuenta solo si siguen las líneas de un servicio que aún
  no existe o aún no responde: el Traefik del núcleo o una puerta que no
  encuentra el nombre de su servicio (`lookup … on 127.0.0.11:53: server
  misbehaving` … `Error while dialing backend`), el RustFS del lago
  respondiendo 503 mientras arranca y el RustFS sin poder enviar sus
  métricas (`PeriodicReader.ExportError` con un 502) mientras la puerta OTLP
  de su máquina no está arriba. Esas líneas aparecen mientras un
  módulo se instala o se reinicia; la alerta las toma en cuenta cuando
  hay alguna en el último minuto y también hace 4 minutos, es decir, cuando
  el servicio sigue sin estar unos 6 minutos (con los 2 minutos de la
  regla).
- Las métricas y los registros de todas las máquinas llegan a Mimir y Loki
  por el `observability-gate` del maestro. Mientras está caído Grafana no ve
  datos nuevos: las reglas sobre métricas pasan a «sin datos» (normal) a los
  5 minutos y ninguna regla de registros puede saltar; solo salta
  `observability_silent` (unos 4–5 minutos después de la caída) y `sudo qd
  doctor` falla en su línea `modules`. Docker vuelve a arrancar el gate si
  se cae solo, no si se detuvo a mano. Un gate que se cuelga en lugar de
  terminar lo detecta su healthcheck: cada 10 segundos pasa una petición por
  el gate hasta el `/ready` de Loki y de Mimir (sin una línea de registro
  por prueba); tras cerca de un minuto sin ninguna respuesta (o sin su
  vigilante del certificado) el gate aparece `unhealthy` en `docker ps`, la
  prueba lo mata con una línea de error («Traefik is killed and Docker
  starts the gate again») y Docker lo arranca de nuevo, unos 2 minutos
  después de colgarse. Si el gate responde pero no alcanza ni a Loki ni a
  Mimir aparece `unhealthy` y se deja correr (reiniciarlo no los traería de
  vuelta). El `otlp-gate` de cada máquina se prueba igual, hasta el receptor
  de su Alloy; las métricas OTLP que los contenedores de la máquina envían
  mientras tanto (las de RustFS) no se guardan. Mientras el gate del maestro
  está caído no se pierde nada: en una prueba de 10 minutos llegaron todas
  las métricas y todas las líneas de registro al volver el gate, con su
  propia hora (las métricas esperan en el Alloy de cada máquina, en disco;
  los registros en los búferes descritos en «Cuánto tiempo»). Una caída de
  más de 10 horas deja de avisarse con `observability_silent`.

## A dónde ir después

- [Ejecutar y programar cortes](../run-cuts/): correr un corte otra vez.
- [Correo, inicio de sesión y actualizaciones](../administer-the-installation/):
  el correo saliente y las máquinas.
- [Grafana](../stack/grafana/), [Loki](../stack/loki/) y
  [Alloy](../stack/alloy/): qué son.
