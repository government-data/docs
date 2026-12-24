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
tiene una página con todo lo de sus archivos: en **Fuentes**, abre el menú
de la fuente y elige **Archivos, conjuntos y tablas**. La página tiene cinco
pasos; cada uno queda en ✔ cuando está listo, o en ⚠ con lo que falta y el
botón que lo resuelve. Se actualiza sola cada pocos segundos: un archivo que
llega, una comparación, un mapeo o un corte en camino aparecen sin recargar.

## 1. Ubicación

Dónde están los archivos: subidos aquí, un bucket del lago de la plataforma
(con su prefijo) o un bucket de un almacén compatible con S3.

Un bucket del lago debe ser un **bucket de datos marcado para capas**: las
tablas de la fuente guardan su bronce, plata y oro en el mismo bucket que
los archivos. Un administrador del lago pulsa **Marcar para capas** (tras
una confirmación que dice qué cambia); a los demás se les dice quién debe
hacerlo y dónde (Configuración → Lago). Una vez marcado, la plataforma crea
los catálogos del bucket, lo que toma unos minutos; el paso se pone en ✔
cuando están.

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
un patrón de nombre (`ventas/ventas_{yyyymmdd}.csv`). Su formato se confirma
una vez, sobre un archivo de muestra; cada archivo nuevo del conjunto se
compara con él al llegar. Los archivos que ningún conjunto toma se proponen
como conjuntos (uno por carpeta, o por nombre para los archivos sueltos):
**Confirmar formato** en la muestra de la propuesta. Un archivo también puede
iniciar un conjunto por sí mismo (**Nuevo conjunto desde este archivo**). Un
archivo que está en dos conjuntos se señala: cambia sus patrones para que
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
se vuelva a comparar. Una persona decide en la página:

- **Aceptar el cambio:** se hace una nueva versión del formato del conjunto
  a partir del archivo (sus columnas nuevas se agregan a la tabla del
  conjunto; las columnas que conserva mantienen su tipo). Los archivos
  anteriores se siguen leyendo con su versión. Un cambio solo de valores
  (algunos valores de otro tipo) se lee con la versión actual y sus valores
  malos van a los rechazos. Los demás archivos que cambiaron en el conjunto
  se comparan de nuevo de inmediato: los que la nueva versión lee, se leen.
- **Descartar el archivo:** ningún corte del conjunto lo lee. Entrega un
  archivo corregido con otro nombre, o reemplázalo en el bucket.

Volver a guardar desde cero el formato de un conjunto (el paso de formato)
también compara de nuevo todos sus archivos.

## 4. Tablas

Cada conjunto es una tabla por mapear. Escribe el nombre del dataset y
pulsa **Mapear**: el archivo más nuevo del conjunto se convierte como
muestra y se perfila, y **Revisar y publicar** abre el formulario del mapeo
(campos, llave, cómo carga cada corte sus archivos). Si la ubicación aún no
está lista (las capas de su bucket todavía se están creando), la página lo
dice; vuelve a pulsar **Mapear** en un momento.

## 5. Publicar y primer corte

Cada dataset publicado de la fuente con su último corte. Al publicar un
mapeo se abre su primer corte.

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
