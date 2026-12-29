---
title: "Tareas: la página de una fuente de archivos"
description: Desde dónde están los archivos de una fuente hasta su primer corte, en una página; conjuntos y sus versiones de formato, un archivo que cambió aceptado o descartado, y el lago avisando a Calidad cuando llega cada archivo.
sidebar:
  label: La página de una fuente de archivos
  order: 2.15
---

**Quién lo hace:** un responsable de datos (`quality:Steward`, que administra
fuentes y mapea tablas); marcar un bucket para capas lo hace un
administrador del lago (**Administrar máquinas**). Quien puede ver la fuente
ve la página.

Una fuente de archivos (ver [Archivos como fuente](../connect-a-source/#archivos-como-fuente))
tiene una página con todo lo de sus archivos: en **Fuentes**, abrir el menú
de la fuente y elegir **Archivos, conjuntos y tablas** (la página es
**Archivos de <fuente>**). La página tiene cinco pestañas, una por paso:
**1. Ubicación**, **2. Archivos**, **3. Conjuntos**, **4. Tablas** y **5.
Publicar y primer corte**. Cada pestaña lleva una marca:

- ✔ **Listo**;
- ⚠ **Falta algo**: falta algo ahí, y la pestaña dice qué, con el botón que
  lo resuelve;
- ○ **Espera**: primero debe estar listo un paso anterior (la pestaña lo
  nombra y lleva a él), o la plataforma está trabajando (un bucket que se
  prepara, un primer corte en camino) y nadie tiene que hacer nada.

La pestaña abierta queda en la dirección (`?tab=ubicacion`, `archivos`,
`conjuntos`, `tablas` o `publicar`): un enlace o el botón Atrás del
navegador abren la misma pestaña. Sin pestaña en la dirección, la página
abre la primera que necesita acción (si no, la primera sin terminar; si no,
la de los cortes). Un archivo que inicia un conjunto nuevo, un archivo que
cambió y la pista de archivos del diálogo de mapeo pasan solos a
**Conjuntos**. La página se actualiza sola cada pocos segundos: un archivo
que llega, una comparación, un mapeo o un corte en camino aparecen sin
recargar.

Cuando algo falla (un mapeo, la ubicación, el formato de un conjunto, una
subida, un listado), el mensaje dice por qué: el motivo en una frase, lo
que dijo el servidor o el motor, y el id de la petición (**Solicitud:
…**). Ese id es lo que necesita quien da soporte a la instalación: con él encuentra
cada línea de la petición en los registros ([Una petición por su
id](../logs-and-alerts/#una-petición-por-su-id)).

## 1. Ubicación

Dónde están los archivos: subidos aquí, un bucket del lago de la plataforma
(con su prefijo) o un bucket de un almacén compatible con S3.

Un bucket del lago debe ser un **bucket de datos marcado para capas**: las
tablas de la fuente guardan su bronze, silver y gold en el mismo bucket que
los archivos. Un administrador del lago pulsa **Marcar para capas** (tras
una confirmación que dice qué cambia); a los demás se les dice quién debe
hacerlo y dónde (Configuración → Lago). Una vez marcado, la plataforma crea
los catálogos del bucket, lo que toma unos minutos; el paso se pone en ✔
cuando están.

Mientras el bucket se prepara, el paso queda en **Espera** («la plataforma
está preparando el bucket», sin ⚠: nadie tiene que hacer nada) y muestra
una barra con la etapa en curso, **paso N de 4**:

1. **Marcándolo como bucket de datos**;
2. **Marcándolo para capas**;
3. **Esperando a que la plataforma empiece a crear sus catálogos**;
4. **Creando sus catálogos en Trino (lake, lake_maint y gold del bucket) y
   sus tablas de gold**.

Si un intento falla, el paso dice cuándo y que la plataforma lo intenta de
nuevo sola (cada pocos minutos al principio, como mucho cada 30 minutos);
si sigue fallando, **Logs por ejecución** en Monitorización dice por qué.
Un bucket sin marcar lo dice en su lugar (no es bucket de datos, o es de
datos pero no está marcado para capas), con **Marcar para capas** para un
administrador del lago.

![La página de una fuente de archivos en su pestaña Ubicación, mientras el bucket se prepara para capas: las cinco pestañas con sus marcas y la barra en el paso 4 de 4](../../../../assets/guide/quality/files-location-preparing-es.webp)

Cuando la ubicación está lista, el paso dice **Listo** y dónde se leen los
archivos y adónde van las capas:

![La pestaña Ubicación de una fuente de archivos, lista: los archivos se leen en su sitio en el bucket pw-flujo del lago, bajo el prefijo entregas/, las capas de sus tablas van al mismo bucket y el lago avisa al llegar cada archivo](../../../../assets/guide/quality/files-location-done-es.webp)

El paso también dice cómo se entera Calidad de los archivos nuevos:

- **Un bucket del lago:** el lago avisa a Calidad en cuanto se pone o se
  quita un archivo bajo el prefijo (un *evento*); el archivo se compara con
  su conjunto en segundos. El lago guarda en su propio disco un evento que
  no pudo entregar (por ejemplo, mientras Calidad se reinicia) y lo entrega
  después. Un listado una vez al día, en cada corte y con **Listar ahora**
  revisa que nada se haya perdido.
- **Un almacén compatible con S3 fuera del lago:** no puede avisar; sus
  archivos se leen al listar el prefijo (una vez al día, en cada corte y con
  **Listar ahora**).
- **Subidos aquí:** un archivo se compara en cuanto se sube.

## 2. Archivos

Los archivos del prefijo en un árbol de carpetas, con cuántos archivos tiene
cada carpeta, cuántos no están en ningún conjunto y cuántos cambiaron. Cada
archivo muestra su tamaño, cuándo llegó, cómo se enteró Calidad (**recibido
por evento**, **recibido por listado** o **subido aquí**), el conjunto que
lo toma y su veredicto (_cambió_, _aceptado_, _descartado_; un archivo que
coincide con su formato no muestra veredicto). Un archivo que salió del
bucket sigue en la lista como ido: las filas que ya se cargaron de él se
conservan.

Los objetos que la plataforma no lee se listan con el motivo (un nombre que
no admite, una carpeta a más de cinco niveles, un formato que no lee).

## 3. Conjuntos

Un **conjunto** es un grupo de archivos que comparten formato: una carpeta y
un patrón de nombre (`ventas/ventas_{yyyyMMdd}.csv`). Su formato se confirma
una vez, sobre un archivo de muestra; cada archivo nuevo del conjunto se
compara con él al llegar. Los archivos que ningún conjunto toma se proponen
como conjuntos (uno por carpeta, o por nombre para los archivos sueltos):
**Confirmar formato** en la muestra de la propuesta. Un archivo también puede
iniciar un conjunto por sí mismo (**Nuevo conjunto desde este archivo**). Un
archivo que está en dos conjuntos se señala: cambiar sus patrones para que
cada archivo quede en uno.

Cada conjunto muestra su patrón, la versión de su formato, sus archivos por
veredicto y los datasets que lo leen, y tiene dos opciones:

- **Si llega un archivo con otra estructura:** _lo deja fuera y el corte
  sigue_ (el archivo queda retenido, los demás se leen) o _detiene el
  corte_.
- **Cortar sus datasets:** _en su horario_ o _al llegar un archivo_.
  - En su horario: un corte programado cuyo conjunto no ha recibido ningún
    archivo nuevo desde el último corte del dataset **espera** uno (hasta
    seis horas), en lugar de fallar. Pasadas las seis horas corre y dice que
    no llegó ningún archivo nuevo.
  - Al llegar un archivo: en cuanto un archivo nuevo del conjunto coincide
    con su formato, se abre el corte de hoy de cada dataset que lee el
    conjunto. Espera 30 segundos por el resto de la misma entrega, así que
    varios archivos puestos juntos hacen un solo corte. Un corte que aún
    corre no se reemplaza: el nuevo se abre cuando termina.

### Un archivo cuya estructura cambió

Cuando llega un archivo cuya estructura difiere del formato de su conjunto
(falta una columna, trae columnas nuevas, columnas en otro orden, otro
separador o codificación, valores de otro tipo), se marca **cambió** con lo
que cambió, queda fuera de todo corte y se registra una vez; la alerta
`file_structure_changed` de Grafana escribe a los buzones de alertas
(Configuración → Correo). El mismo archivo nunca alerta dos veces, aunque
se vuelva a comparar. Quien administra la fuente también lo ve en la
[campana de notificaciones](../platform/#notificaciones) hasta que se
decida; un listado fallido de la fuente también aparece ahí, para quien
puede ver la fuente. Una persona decide en la
página:

- **Aceptar el cambio:** se hace una nueva versión del formato del conjunto
  a partir del archivo (sus columnas nuevas se agregan a la tabla del
  conjunto; las columnas que conserva mantienen su tipo). Los archivos
  anteriores se siguen leyendo con su versión. Un cambio solo de valores
  (algunos valores de otro tipo) se lee con la versión actual y sus valores
  malos van a los rechazos. Los demás archivos que cambiaron en el conjunto
  se comparan de nuevo de inmediato: los que la nueva versión lee, se leen.
- **Descartar el archivo:** ningún corte del conjunto lo lee. Para leerlo, entregar un
  archivo corregido con otro nombre, o reemplazarlo en el bucket.

Volver a guardar desde cero el formato de un conjunto (el paso de formato)
también compara de nuevo todos sus archivos.

### El formato de un conjunto

El formato dice cómo se leen los bytes del archivo y qué columnas salen de
él. El editor muestra cada columna con su nombre (editable, también para las
columnas sin encabezado), su nombre en Trino, su tipo y sus pasos, y
**Vista previa** lo aplica a las primeras filas de la muestra con
el mismo código que usa un corte: filas leídas, filas rechazadas con su
motivo, los metadatos del encabezado y los totales de control. Con datos
personales y sin el permiso de verlos, los valores se muestran
enmascarados.

- **Codificación,** por su nombre IANA: `UTF-8` (con o sin marca de orden
  de bytes: la marca se detecta y se quita al leer), `UTF-16LE`, `UTF-16BE`,
  `windows-1252` o `ISO-8859-1` (Latin-1). Latin-1 no se adivina: se elige.
  Un formato guardado como `UTF-8-BOM` se sigue leyendo, como `UTF-8`.
- **Ancho fijo:** un archivo sin separador se lee con **Leer como ancho
  fijo**. Cada campo se corta por su posición inicial y final, contadas
  desde 1 y ambas incluidas, como las escribe un anexo técnico. Fin de
  línea CRLF, LF o cualquiera.
- **Tipos de registro:** las líneas se distinguen por su lugar (la primera,
  la última) o por el valor de un tramo (`1-2 = 01`). Un registro de
  **encabezado** o de **pie** no es una fila de la tabla: sus campos, con
  tipo, son los **metadatos del archivo**, que se guardan, se muestran en la
  pestaña Archivos y en el detalle de archivos del corte, y llegan a la
  tabla como columnas `<registro>_<campo>`. Cada metadato se nombra por su
  registro y su campo (`encabezado.fecha_corte`, `pie.registros`): un campo
  del encabezado y uno del pie con el mismo nombre no se pisan, y la lista
  de un total de control los muestra como «encabezado · registros». Un
  formato de antes que nombra el campo solo (`registros`) se sigue leyendo
  cuando un solo registro tiene ese campo.
- **Quién ve los metadatos:** las mismas reglas de datos personales que las
  columnas. Sin `quality:ViewPersonalData` sobre el dataset del corte (en el
  detalle de archivos del corte), o sobre cada dataset que lee los conjuntos
  del archivo (en la pestaña Archivos; sobre todos los datasets cuando
  ninguno lo lee aún), los valores de los metadatos y de los totales de
  control se muestran enmascarados (letras como `x`, cifras como `9`), como
  en la vista previa del formato, y la página lo dice. Los registros de **detalle** son
  la tabla; un tipo puede **omitirse**.
- **Totales de control:** un conteo, o la suma, los valores distintos o
  la secuencia de una columna, contra un campo del encabezado o del pie.
  Un conteo cuenta los **registros de detalle**, o **todas las líneas**
  (encabezado, pie y líneas omitidas incluidos; las líneas vacías no)
  cuando el pie cuenta el archivo entero. Un total que no
  cuadra no detiene el corte: el archivo se carga igual, el detalle de
  archivos del corte lo marca y la campana avisa a quien ve la fuente.
- **Pasos de columna,** en orden, sobre el texto antes del tipo: tramo,
  recortar espacios, quitar ceros a la izquierda, quitar espacios internos,
  rellenar a la izquierda (`pad_left`: un carácter de relleno, `0` si no se
  da, agregado hasta que el texto tenga `width` caracteres, como lo escribe
  `zfill` o un campo `PIC 9(n)`; un texto más largo queda igual), unir
  columnas, partir por un separador, tabla de valores, constante. No
  se ejecuta código.
- **Fechas,** escritas como patrones de `DateTimeFormatter` (la sintaxis
  de `parse_datetime` de Trino): `dd/MM/yyyy`, `ddMMyyyy`, `yyyyMMdd`,
  `yyyy-MM-dd`, `MM/dd/yyyy`, año de dos dígitos (`dd/MM/yy`, `ddMMyy`,
  `yyMMdd`) con su año pivote, y varias formas por columna.
- **Números:** decimales implícitos (`0001250` con dos decimales es
  `12,50`), coma o punto decimal, signo al final (`125-`), ceros a la
  izquierda, tasas ×100.
- **Otras columnas:** el nombre de la hoja o del tipo de registro, la fecha
  que trae el nombre del archivo, una constante.
- **La fecha del nombre** se lee con un patrón cuya fecha va en letras de
  `DateTimeFormatter` entre llaves: `{yyyyMMdd}`, `{yyyy-MM-dd}`,
  `{ddMMyyyy}`, `{yyyy-MM}` (el último día del mes); el resto del patrón se
  lee tal cual y `*` es cualquier texto. Un año de menos de cuatro cifras es
  un año reducido, como lo lee `appendValueReduced`: el año, desde el **año
  base**, que termina en esas cifras. `yy` se lee desde 2000 si no se da una
  base; una o tres cifras (`y`, `yyy`) la necesitan. Con `EP205{yMMdd}` y
  año base 2020, `EP20541102` es 2024-11-02 (y `EP20540229`, 2024-02-29);
  la base cubre 2020–2029. Los nombres de antes (`{yyyymmdd}`,
  `{yyyy-mm-dd}`, `{yyyy-mm}`) se siguen leyendo.
- **Un día y un mes sin año** (`MMdd`) toman el año de otra columna con los
  pasos: una columna con la fecha del nombre (tipo fecha, `yyyyMMdd`),
  luego tramo 1–4 y unir la columna `MMdd`, leída como `yyyyMMdd`. Un día de
  diciembre en un archivo de enero toma el año de enero.

Una fila que un paso o un tipo no puede leer va a la tabla de rechazos
`<tabla>_rejects` con su motivo (`value_slice_out_of_range`, `value_not_date`, `row_width`…), nunca
como un valor vacío.

Un libro de Excel u OpenDocument puede leer **varias hojas** de las mismas
columnas en una sola tabla; la columna de hoja dice de cuál viene cada fila.

Cambiar el formato de un conjunto que ya tiene archivos convertidos hace una
**nueva versión**: los archivos anteriores se siguen leyendo con la suya.
Cada cambio se registra en la auditoría con los elementos que cambiaron
(nunca un valor) y requiere `quality:ManageSources`.

### Los formatos en la configuración

Los formatos viajan en el repositorio de configuración como
`catalog/sources/<fuente>/layouts/<serie>.yaml`, uno por serie, cada parte
con su carpeta, su patrón y su formato:

```yaml
parts:
  detalle:
    folder: entregas
    pattern: "plano_{yyyyMMdd}.txt"
    layout:
      format: {format: fixed_width, line_end: crlf}
      encoding: ISO-8859-1
      header: false
      columns:
        - {name: cuenta, type: {kind: text}, start: 1, end: 10}
        - {name: valor, type: {kind: decimal, point: ",", scale: 2, implied: true}, start: 11, end: 22}
        - {name: fecha, type: {kind: date, format: ddMMyyyy}, start: 23, end: 30}
        - {name: oficina, type: {kind: text}, start: 31, end: 33, steps: [{pad_left: {width: 4}}]}
        - name: fecha_archivo
          type: {kind: date, format: yyyyMMdd}
          from: {file_date: {pattern: "plano_{yyyyMMdd}.txt"}}
      checks:
        - {name: lineas, field: pie.lineas, kind: count, of: lines}
```

(`checks` va junto a `columns` en el formato; el registro de pie `pie`,
con su campo `lineas`, se declara en `format.records`.) Un año reducido
agrega `base_year`: `from: {file_date: {pattern: "EP205{yMMdd}",
base_year: 2020}}`.

Toda llave y valor va en inglés y sigue un estándar (nombres IANA de
codificación, patrones de `DateTimeFormatter`); los nombres de antes
(`latin1`, `dmy_compact`…) se siguen leyendo. **Exportar formatos** (pestaña Conjuntos) descarga esos archivos tal como
están guardados, para guardarlos junto a las reglas. Cuando una versión de
configuración aplicada declaró los formatos de la fuente y aquí cambiaron
desde entonces (otro formato, otra carpeta o patrón, una parte agregada o
quitada), cada serie aparece en **Cambios por exportar** de la página como
su archivo `layouts/<serie>.yaml` (agregado, cambiado o quitado) y se
exporta con el resto de cambios de la fuente. Una versión de
configuración que los trae los guarda al aplicarse (o al aprobarse), como
los guardaría una persona, y si la fuente aún no existe, cuando se crea; un
formato igual al guardado no cambia nada.

## 4. Tablas

Cada conjunto es una tabla por mapear. Escribir el nombre del dataset y
pulsar **Mapear**: el archivo más nuevo del conjunto se convierte como
muestra y se perfila, y **Revisar y publicar** abre el formulario del mapeo
(campos, llave, cómo carga cada corte sus archivos). Si la ubicación aún no
está lista (las capas de su bucket todavía se están creando), la página lo
dice; volver a pulsar **Mapear** en un momento.

### Campos derivados

Un dataset puede declarar en su mapeo campos **derivados**: una expresión
restringida sobre sus campos con los nombres de función de SQL (Trino)
(operaciones aritméticas, `||`, comparaciones, `upper`, `lower`, `trim`,
`length`, `substring` (o `substr`), `concat`, `coalesce`, `nullif`,
`round`, `abs`, `year`, `month`, `day`,
`date_diff('day' | 'month' | 'year', a, b)`, `if`,
`cast(a AS varchar | bigint | double | date | boolean)`), con un tipo
(`text`, `number`, `date`, `boolean`). Se calculan en silver al derivar cada corte y se versionan con
el mapeo. Una fila cuyo campo no se pudo derivar (con sus entradas
presentes) queda marcada en `_not_derived` con el nombre del campo, y el
corte lo cuenta en la campana; nunca queda un vacío sin motivo.

```yaml
derived:
  saldo_total:
    expr: "saldo_capital + saldo_intereses"
    type: number
```

Se escriben en el mapeo, en la sección **Campos derivados** del formulario
del mapeo y de las propiedades de la tabla (pestaña **Campos derivados**), o
con `PUT /quality/datasets/{dataset}/derived`; todo requiere
`quality:ManageDatasets` sobre el dataset y queda en la auditoría. La
sección agrega, cambia y quita campos (nombre, tipo, expresión y
descripción); cada expresión se revisa en el servidor mientras se escribe, y
el motivo de un rechazo (una función que no está en la lista, un campo que
no está mapeado, dónde deja de leerse la expresión) aparece bajo el campo.
**Vista previa** calcula los campos sobre las primeras filas del corte más
reciente en silver, a través de la consola SQL (requiere
`quality:QueryData`; los datos personales salen enmascarados como en la
consola). **Ver código** muestra el bloque `derived:` tal como queda en el
mapeo.

Un campo agregado o cambiado se escribe desde el próximo corte: los cortes
anteriores lo dejan vacío (silver no se reescribe). Para tenerlo en un corte
anterior, correr ese corte de nuevo.

## 5. Publicar y primer corte

Cada dataset publicado de la fuente con su último corte. Al publicar un
mapeo se abre su primer corte.

Un corte que abrió una persona (**Ejecutar ahora**, al publicar) guarda el id
de esa petición: el diálogo de cortes lo muestra como **Referencia**, con
**Copiar**, y la notificación de un corte fallido también. La falla de un
corte se ve igual en el diálogo de cortes y en la campana: el paso y la
clase, la causa, **Qué hacer** y lo que dijo el motor.

Desde entonces cada carga de un conjunto se compara con lo que el conjunto
suele traer: ver [Seguimiento de cargas](../load-monitoring/) (el enlace
**Seguimiento de cargas** de arriba de la página).

## Cómo funcionan los eventos (para administradores)

- El lago (RustFS) tiene un destino de webhook hacia Calidad, creado en
  caliente por el adaptador del lago (sin reinicio). Publica con el
  certificado de la máquina del lago, que el punto de entrada interno del
  servidor principal verifica contra la CA de la instalación, y con un token
  que solo conocen Calidad y el lago; Calidad también rechaza un certificado
  revocado. Los eventos no entregados esperan en una cola en el disco de
  datos del lago (`.qd-events`), que acompaña un cambio de DRBD o un
  traslado a pools.
- Cada fuente de archivos sobre un bucket del lago agrega una regla para su
  prefijo en su bucket (objetos creados y quitados), junto a las demás
  reglas del bucket; su regla se va cuando se borra la fuente o cambia su
  ubicación. Suscribir un prefijo no cambia nada de los objetos del bucket.
- De un evento, Calidad toma solo el bucket y la llave: qué es el objeto (su
  ETag, tamaño y fecha) y sus primeros bytes los lee ella misma, con su
  llave de solo lectura para ese prefijo. El mismo evento entregado dos
  veces se atiende una vez. El listado no cambia y sigue siendo la
  reconciliación; ya no descarga cada archivo nuevo (el contenido de un
  archivo se lee cuando un corte lo convierte).
- Registros: `a file arrived (the lake's event)`, `a cut on a file's arrival
  queued`, `a cut opened on a file's arrival`, `the lake tells quality of
  this bucket's files`; una publicación rechazada registra `a file event
  refused: not the lake's` con el motivo (`certificate`, `revoked`,
  `token`).
