---
title: "Tareas: conectar una fuente"
description: Qué bases de datos lee Calidad, qué pedirle al administrador de la base y cómo agregar, comprobar, editar y quitar una fuente.
sidebar:
  label: Conectar una fuente
  order: 2.1
---

**Quién lo hace:** un custodio de datos, con la política
`quality:Steward`. Quien tiene `quality:Analyst` o `quality:Auditor` ve las fuentes y
sus tablas, pero no puede cambiarlas. La primera vez está en
[Primeros pasos: custodio de datos](../start-steward/#1-agregar-la-fuente);
esta página lo cuenta completo.

## Qué bases de datos se pueden conectar

Hoy una fuente puede ser una base **PostgreSQL**, **MySQL** o **SQL
Server**, o **archivos** (CSV, TXT o Excel): ver [Archivos como fuente](#archivos-como-fuente).

La lista **Motor** del formulario también muestra `oracle` y `openedge`.
Aún no están listos: hoy no se puede leer una fuente de ninguno de los dos.

## Qué pedirle al administrador de la base de datos

- El nombre o la dirección del **servidor**, y su **puerto** si no es el de
  siempre (5432 en PostgreSQL, 3306 en MySQL, 1433 en SQL Server).
- El nombre de la **base de datos**.
- Un **usuario y una contraseña** que puedan leer las tablas que se van a
  medir. Pedir un usuario de solo lectura: Calidad nunca escribe, pero
  un usuario que no puede escribir lo garantiza.
- Que la base acepte conexiones desde los servidores donde corre Calidad,
  incluidos sus workers, que son los que se conectan.
- En SQL Server, los ajustes de conexión adicionales que pida el servidor,
  como la forma de cifrar la conexión; van en **Opciones**.

Cada corte lee completa la tabla que mide, así que una tabla grande pesa
más: acuerda con el administrador una hora tranquila para los cortes
programados.

## Qué hace Calidad con una fuente

**Lee**, y solo cuando se le pide:

- la lista de esquemas, tablas y columnas, con sus tipos, al guardar la
  fuente y cada vez que alguien la vuelve a listar;
- una muestra de una tabla al mapearla, de la que guarda conteos, nunca
  valores;
- la tabla completa en cada corte, copiada a su propio almacenamiento, el
  lago;
- una página de registros cuando alguien abre los **Registros** de una
  tabla.

![El explorador de Calidad: el servidor de la fuente sqlserver con sus bases DMTransaccional y DMBdAgencias, el esquema dbo y sus tablas mapeadas](../../../../assets/guide/quality/q-explorer-es.webp)

**Nunca** escribe, cambia ni borra nada en la fuente. Quitar una fuente o un
dataset en Calidad deja la base como estaba.

## Cómo se guardan las credenciales

El usuario y la contraseña se guardan sellados (cifrados) en la base de
datos propia de Calidad. Nadie los vuelve a ver, ni siquiera un
administrador: al editar la fuente aparecen vacíos. Nunca salen en registros
técnicos ni en avisos. Un worker los recibe solo para el trabajo que los
necesita.

Cuando cambias la contraseña, la anterior también se conserva: si la fuente
todavía rechaza la nueva, un corte prueba con la anterior. Así el
administrador de la base puede cambiar la contraseña sin detener las
mediciones ni un momento. Cada cambio de credenciales queda en el rastro
de auditoría, nunca su valor.

## Para agregar una fuente

1. En el **Explorador**, en la barra lateral, elegir **+** junto a
   **Fuentes** (**Nueva fuente**).
2. Escribir un **Nombre**: minúsculas, números y `_`, empezando por una
   letra, como `customers_db`. Después no se puede cambiar.
3. En **Motor**, elegir la opción que empieza por `postgres`, `mysql` o
   `sqlserver`.
4. Llenar **Servidor**, **Base de datos**, **Usuario** y **Contraseña**, y
   **Puerto** si no es el de siempre. Los campos con `*` son obligatorios;
   el formulario dice cuáles faltan.
5. Elegir **Guardar**.

**Se debería ver** la fuente en el Explorador, bajo **Fuentes**. Ábrela:
Calidad se conecta de una vez y lista sus tablas. La fuente muestra su
base de datos, luego sus esquemas y tablas, y una línea que dice cuántas
tablas leyó y cuándo.

## Para comprobar la conexión

No hay un botón aparte para probar: listar las tablas es la prueba. Abrir la
fuente en el Explorador y elegir **Volver a listar**. La línea bajo la fuente
pasa por **Conectando con la fuente…**, **Revisando los esquemas…**,
**Leyendo las columnas…** y **Cargando las tablas…**, y luego dice cuántas
tablas leyó y cuándo.

Si el listado no logra conectarse, lo vuelve a intentar solo, tres veces en
total, y lo dice (_Reintentando, intento 2 de 3…_). Tras el último intento
muestra el motivo: ver [Problemas](#problemas).

Abrir una tabla para ver sus columnas y sus tipos. Una tabla que todavía no
lee ningún dataset aparece marcada **sin leer**, y una que desapareció de la
fuente, **ya no está**. Para encontrar una tabla entre muchas, escribir parte
de su nombre en **Filtrar por esquema, tabla o columna**.

## Para ver los registros de una tabla

Elegir **Registros** junto a una tabla. Escoger qué **Leer** (los primeros o
los últimos 1000, o todos de a 1000) y, si se quiere, una columna para
**Ordenar por**, y elegir **Leer**. Los registros vienen directo de la
fuente, tal como están ahora, todos los valores enmascarados. Con permiso
para ver datos personales, **Mostrar valores** los muestra completos con un
propósito y, si se quiere, una referencia, y cada página mostrada queda en el
rastro de auditoría ([Para mostrar los valores
completos](../personal-data-and-audit/#para-mostrar-los-valores-completos)).

## Para editar una fuente

1. Abrir la fuente en el Explorador y elegir **Editar**.
2. Cambiar lo que haga falta. El usuario y la contraseña aparecen vacíos con
   **Guardada: déjala en blanco para conservarla.**: dejarlos vacíos para
   conservarlos, o escribir los nuevos.
3. Elegir **Guardar**.

Calidad vuelve a listar las tablas con los datos nuevos. Los
siguientes cortes de cada dataset que lee la fuente los usan.

## Para quitar una fuente

1. Abrir la fuente en el Explorador y elegir **Eliminar**.
2. En **Eliminar la fuente …**, leer la advertencia y elegir **Eliminar**.

La fuente y sus credenciales, también la versión anterior, desaparecen. Una
fuente no se puede quitar mientras algún dataset la lea: quitar antes esos
datasets, como explica
[Mapear una tabla en un dataset](../map-a-table/#para-quitar-un-dataset), o
conserva la fuente.

## Archivos como fuente

Una fuente con el motor **Archivos** lee archivos de texto delimitado (CSV
o TXT) y libros (Excel `.xlsx` y `.xls`, OpenDocument `.ods`): ver
[Libros](#libros). En **Dónde están los archivos** dice de dónde vienen:

- **Subidos a la plataforma**: las personas (o una cuenta de servicio, por
  `PUT`) los suben en la página de la fuente (**Archivos, conjuntos y
  tablas**). Quedan en el
  lago de la plataforma, en la carpeta propia de la fuente.
- **Un bucket de datos del lago**: los archivos se leen donde están, en un
  bucket del lago de la plataforma que un administrador marcó como de datos
  (Configuración → Lago → **Buckets de datos**). Elegir el bucket y, si los
  archivos están en una carpeta, el **Prefijo**. Se leen los archivos de ese
  nivel y de sus subcarpetas (hasta 5 niveles); el nombre de un archivo
  conserva sus carpetas (`serie/movimientos_2026-12-01.csv`).
- **Un almacén compatible con S3**: los archivos se leen donde están, en un
  bucket de otro almacén. Escribir su **Endpoint**, **Región**, **Bucket**,
  **Prefijo** y una **Access key** y **Secret key** que puedan leer y
  listar ese bucket (basta una de solo lectura). Las keys se guardan
  cifradas y no se vuelven a mostrar. **CA (PEM)** solo si el certificado
  del almacén lo firma una CA propia.

**Probar conexión** lista el prefijo una vez y dice cuántos archivos y
carpetas encontró, o por qué no pudo: acceso negado, el bucket no existe,
no se llegó al almacén, certificado no confiable o bucket no marcado como
de datos. Un objeto que la plataforma no toma no se descarta en silencio: el
último listado lo muestra con su razón (no es un nombre de archivo, una
carpeta a más de 5 niveles o un formato que no se lee, como Parquet, PDF,
comprimidos o imágenes) y dice cuándo el prefijo no tenía ningún archivo.

Una fuente de archivos **no tiene tabla que mapear hasta que se confirma un
formato**: abre la página de la fuente (**Archivos, conjuntos y tablas**,
ver [La página de una fuente de archivos](../files-source/)), confirmar el
formato de cada conjunto y su tabla aparece en el explorador y en **Mapear
una tabla**.

### Libros

Un archivo de Excel u OpenDocument se lee **una hoja por serie**: la
detección lista las hojas del libro y el formato nombra la hoja y la
**primera fila** de la tabla (para una hoja con un título encima), con el
encabezado y los tipos adivinados de sus celdas. Las filas llevan la hoja en
`_sheet` junto al archivo en `_file`. Una hoja que ya no está en un archivo
posterior hace fallar el corte (_hoja ausente_); una celda con fórmula
guardada sin su valor (un archivo escrito por un programa, no por Excel) es
un rechazo, `formula_without_value`; las celdas de fecha se leen como
fechas. Límites: 256 MiB por archivo, 20 millones de celdas.

La plataforma **nunca escribe en un bucket que lee**: no se sube nada ahí,
y eliminar la fuente nunca borra esos archivos. Cada corte lista primero el
prefijo: los archivos nuevos y cambiados se leen (por su ETag, tamaño y
hora), un archivo que ya no está en el bucket queda registrado (sus filas
ya cargadas se conservan; el diálogo de archivos dice «ya no está en el
bucket»), y **Listar ahora** en la página de la fuente hace lo mismo en
cualquier momento. Sobre un bucket del lago no hace falta esperar al
listado: el lago avisa a Calidad cuando llega o se quita cada archivo (ver
[cómo se entera Calidad](../files-source/#1-ubicación)).

Si el bucket de la fuente aún no está marcado como de datos (por ejemplo,
lo declaró un release de configuración), la fuente **espera**: su diálogo
de archivos lo dice y sus cortes esperan hasta que un administrador marque
el bucket. No fallan.

### Rotar los archivos viejos

Calidad nunca borra archivos por antigüedad. Para rotarlos, dejar los
archivos en un bucket de datos y darle a ese bucket una regla de ciclo de
vida en la consola del lago (Configuración → Lago muestra la rotación de
cada bucket de datos). Los archivos **subidos a la plataforma** no rotan:
están en el bucket propio de la plataforma, cuyas reglas la plataforma
vuelve a poner cada hora.

## Problemas

| Lo que se ve                                                                            | Qué significa y qué hacer                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No hay **+** junto a **Fuentes**, ni **Editar** ni **Eliminar**                       | Las políticas no dejan gestionar fuentes. Pedir `quality:Steward` al administrador.                                                                                                                     |
| **La fuente no aceptó la conexión: revisar su servidor, puerto y credenciales.**       | No se llegó al servidor, o este rechazó el usuario. Revisar los campos con **Editar**. Si están bien, pregúntale al administrador de la base si los workers alcanzan el servidor y si el usuario puede entrar. |
| **No se pudieron leer las tablas. Revisar la conexión de la fuente y actualizar.**      | El listado se rindió tras tres intentos. Corregir lo que dice el mensaje anterior y elegir **Volver a listar**.                                                                                                 |
| **No se pudo leer el catálogo de la fuente.** o **El listado no pudo terminar.**      | No se pudo leer la lista de tablas. Confirmar con el administrador de la base que el usuario ve los esquemas y elegir **Volver a listar**. Si sigue, avisarle a quien da soporte a la instalación.               |
| **Aún no se han leído sus tablas.**                                                   | Nadie ha listado la fuente. Elegir **Volver a listar**.                                                                                                                                                        |
| **Solo se muestran las primeras: buscar la que haga falta.**                            | La fuente tiene más tablas de las que muestra el Explorador. Escribir parte del nombre en el filtro.                                                                                                           |
| **El nombre no es válido.**, **El puerto no es válido.**, **Falta …**                 | El formulario rechazó un campo. Corregirlo y guardar otra vez.                                                                                                                                                  |
| Una fuente SQL Server quedó guardada, pero un mensaje dice que no se creó su catálogo | Calidad no pudo preparar la conexión. Elegir **Guardar** otra vez para reintentarlo.                                                                                                                      |
| **No se puede eliminar: la leen estos datasets: …**                                   | Quitar los datasets que nombra, o conserva la fuente.                                                                                                                                                          |
| Al eliminar, un mensaje dice que no se borró el catálogo de la fuente                 | No se eliminó nada. Intentarlo otra vez.                                                                                                                                                                       |
| **No se pudo cargar. Intentar de nuevo.**, y el Explorador queda vacío                 | La instalación todavía no puede medir datos. Avisar al administrador.                                                                                                                                      |

## A dónde ir después

[Mapear una tabla en un dataset](../map-a-table/) y luego
[Ejecutar y programar cortes](../run-cuts/).
