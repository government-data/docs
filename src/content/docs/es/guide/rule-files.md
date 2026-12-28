---
title: Hallazgos del linter
description: "Referencia de cada hallazgo del revisor del editor de reglas: su código, su mensaje tal como lo muestra el editor, qué significa y cómo corregirlo."
sidebar:
  order: 7.2
---

El editor de reglas revisa un archivo de reglas mientras se escribe, sin
datos: esa revisión es el linter, y lo que encuentra, un **hallazgo**. Cada
hallazgo tiene un código (como `QR003`), su línea y un mensaje en el idioma
en que se usa Calidad. En los mensajes de abajo, **…** es lo que el
editor completa: un campo, un valor, una cuenta.

- Un **error** impide guardar y desplegar; un **aviso** no, pero
  **Desplegar** los lista para que los leas antes.
- La pestaña **Estilo** del editor muestra los avisos de estilo (`QR200` a
  `QR205`) y `QR210`; **Problemas** muestra todo lo demás.
- **Ordenar**, en la pestaña **Estilo**, corrige de una vez los hallazgos
  marcados con _Ordenar_ abajo, sin tocar comentarios, orden ni valores;
  **Ctrl+Z** lo deshace. Un archivo nunca se ordena al guardarlo.

Cómo los muestra el editor mientras se escribe está en [Escribir, cambiar y
probar una regla](../write-a-rule/#lo-que-el-editor-indica-mientras-se-escribe);
las claves y los patrones que nombran, en [Lenguaje de
reglas](../rule-language/) y [Patrones de reglas](../rule-patterns/).

## Errores

| Código  | Lo que dice el editor                                                                                                   | Qué significa y cómo corregirlo                                                                                                                                                                                                                                                                                           |
| ------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `QR001` | **No se puede leer el YAML: …**                                                                                         | La forma del archivo se rompe donde dice, y nada de lo que sigue se puede leer. Casi siempre es un `#` que corta un valor, unas comillas sin cerrar, una línea que sigue el valor de arriba con la sangría de su clave, o un `>-` sobre una lista de nombres; el resto del mensaje dice cuál, y si **Ordenar** lo corrige |
| `QR002` | **Expresión fuera de la gramática (columna …): …**                                                                      | Una condición usa algo que el lenguaje no tiene: una función fuera de su lista, un parámetro distinto de `:cut`, un intervalo que no es `YEAR`, `MONTH` ni `DAY`, un tipo que `CAST` no admite, o texto que sobra después de la expresión. Reescribirla con las [expresiones](../rule-language/#expresiones) del lenguaje  |
| `QR003` | **El campo … no está en el dataset**, a veces con **¿Quizá …?**                                                | Escribir el nombre del campo exactamente como lo muestran el mapeo del dataset y el Explorador                                                                                                                                                                                                                             |
| `QR004` | **No hay una población llamada …**, o lista, tabla, referencia, campo derivado                                          | El nombre no está declarado en ningún lugar que el archivo vea. Declararla en las [reglas globales](../share-rules/), y desplegarlas primero, o corregir el nombre                                                                                                                                                          |
| `QR005` | **El patrón … no usa el parámetro …**                                                                                   | Quitar el parámetro, o usar el patrón que lo usa: los parámetros de cada patrón están en [Patrones de reglas](../rule-patterns/). También `on_empty` en `required`, que ya encuentra los vacíos                                                                                                                             |
| `QR006` | **Falta el parámetro …**                                                                                                | El patrón lo necesita: agregarlo. Por ejemplo `max_age` en `fresh`, o `dimension` en `expression`                                                                                                                                                                                                                          |
| `QR007` | **El valor … de … no corresponde al tipo del campo**                                                                    | Un valor que no se puede leer con el tipo del campo, como un límite de texto en un campo de fecha, o un `max_age` que no es un número entero y `days`, `months` o `years`. Corregir el valor, o el tipo del campo en el mapeo                                                                                              |
| `QR008` | **Todavía no se compila: una tabla sobre varios campos**                                                                | Una tabla de combinaciones cuyo `when` nombra varios campos. Usar un solo campo en `when`                                                                                                                                                                                                                                  |
| `QR009` | **Otra regla ya usa el id …**                                                                                           | Un id es único en todo el dataset, no solo en su archivo: elegir otro                                                                                                                                                                                                                                                      |
| `QR010` | **La expresión regular usa …, que RE2 no tiene: …**                                                                     | Las expresiones regulares no tienen referencias hacia atrás ni lookaround. Reescribirla sin ellas, o revisar parte del valor con otra regla                                                                                                                                                                                 |
| `QR011` | **El ejemplo … debía fallar, pero al probarlo da: pasar** (o pasar, no aplicar)                                         | Uno de los `examples` de la regla no da lo que declara. El editor todavía no corre los ejemplos, así que en el producto no verás este hallazgo                                                                                                                                                                            |
| `QR012` | **… no es una regla con nombre de las reglas globales de la tabla**                                                     | Un `extends` nombra una regla que las reglas globales no tienen. Corregir el nombre, o desplegar primero las reglas globales que la declaran                                                                                                                                                                               |
| `QR013` | **… (…) ya está declarado en las reglas globales de la tabla: quitarlo de aquí o cambiarle el nombre**                | Un nombre significa una sola cosa en todo el dataset. Quitar la declaración del archivo del campo, o darle otro nombre                                                                                                                                                                                                      |
| `QR014` | **Las reglas globales no tienen reglas propias: cada regla va en el archivo de su campo**                               | Pasar cada regla de `rules:` al archivo de su campo                                                                                                                                                                                                                                                                        |
| `QR017` | **El tablero de los responsables (owners_dashboard) solo va en las reglas globales de la tabla (reglas_globales.yaml)** | Pasar `owners_dashboard:` a las reglas globales de la tabla                                                                                                                                                                                                                                                                |
| `QR018` | **owners_dashboard.reference nombra …, que no está entre las referencias (references) del archivo**                     | Declarar el directorio de responsables en `references:` (`nombre: { dataset: …, key: … }`) o corregir el nombre                                                                                                                                                                                                             |
| `QR019` | **owners_dashboard.field: … no es un campo de texto de la tabla**                                                       | Nombrar el campo de la tabla con el código del responsable, mapeado como texto                                                                                                                                                                                                                                             |

## Avisos

| Código  | Lo que dice el editor                                                                                                         | Qué significa y cómo corregirlo                                                                                                                                                          | Ordenar |
| ------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `QR020` | **Hace la misma verificación que …: cada fallo contaría dos veces**                                                           | Dos reglas verifican lo mismo en los mismos registros. Quitar una de las dos                                                                                                              | No      |
| `QR021` | **La regla no tiene alerta: quien corrige el registro no sabrá qué hacer**                                                    | Agregar un `alert`: la frase que lee quien corrige el registro. Una regla agregada con **+** no lo trae hasta que lo escribas                                                             | No      |
| `QR022` | **… ya tiene required, que cuenta los rellenos como vacíos**                                                                  | El campo tiene `required` y `placeholder`; `required` ya falla con los rellenos. Quitar la regla `placeholder`                                                                            | No      |
| `QR023` | **La condición nunca se cumple: la regla no aplicaría a ningún registro**                                                     | Su `when` o su población dejan por fuera todos los registros, como un campo igual a dos valores a la vez, o `FALSE`. Revisar la condición                                                 | No      |
| `QR024` | **… está mapeado como número: un patrón de texto leería 1234.0; mapear el código como texto**                                  | Un patrón de texto (`format`, `length`…) sobre un campo mapeado como número lo lee con decimales y sin ceros a la izquierda. Mapear el campo como texto                                   | No      |
| `QR025` | **La referencia … tiene un where: el tablero de los responsables enlaza el directorio entero y no lo lee**                    | El vínculo lee el directorio entero: apúntalo a una referencia sin `where`                                                                                                               | No      |
| `QR100` | **El archivo tiene … reglas y … líneas: dividirlo por grupo de campos (hasta 30 reglas o 300 líneas)**                         | Pasar reglas a los archivos propios de sus campos                                                                                                                                         | No      |
| `QR101` | **El borrador cambia … reglas: dividirlo (hasta 25)**                                                                          | Un borrador debería cambiar como mucho 25 reglas, para que una persona lo pueda revisar. Hoy el producto no muestra este hallazgo                                                        | No      |
| `QR103` | **La lista … tiene … valores: convertirla en una tabla del catálogo**                                                         | Una lista de más de 50 valores es difícil de revisar en un archivo de reglas. Guardar los valores como un dataset propio y verificar contra él con una referencia (`in: { reference: … }`) | No      |
| `QR206` | **El # empieza un comentario y el valor se pierde: ponerlo entre comillas ("…")**                                               | YAML lee un `#` después de un espacio como el comienzo de un comentario, y el resto del valor se pierde. Poner el valor entre comillas                                                     | Sí      |
| `QR207` | **Estas comillas no se cierran en la línea: lo que sigue, hasta la próxima comilla, queda dentro del valor**                  | Cerrar las comillas en la misma línea                                                                                                                                                    | No      |
| `QR208` | **Esta línea sigue el valor de arriba con la sangría de su clave, y se lee como una clave nueva: ponerle más sangría o usar >-** | Un valor largo partido en varias líneas debe darle más sangría a las líneas que siguen, o empezar con `>-`                                                                               | Sí      |
| `QR209` | **… vuelve … un solo texto, pero … es una lista de nombres con su valor: quitar … de aquí y ponerlo en cada nombre**             | Un `>-` o `\|` en una clave como `derived` o `populations` vuelve un solo texto lo que es una lista. Ponlo en el valor de cada nombre                                                    | Sí      |
| `QR211` | **… repite lo que ya dice …: sobra**                                                                                          | Una regla que extiende una regla con nombre escribe una clave con el mismo valor que ya le da la regla con nombre. Quitar la clave                                                        | No      |

## Estilo

También se revisa cómo está escrito un archivo, para que los borradores
muestren solo lo que cambió de sentido. Son avisos.

| Código  | Lo que dice el editor                                                             | Cómo corregirlo                                                                                      | Ordenar |
| ------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------- |
| `QR200` | **La sangría no es de dos espacios por nivel**                                    | Darle a cada nivel dos espacios más que al de arriba                                                  | No      |
| `QR201` | **Hay una tabulación: usar espacios**                                              | Cambiar la tabulación por espacios                                                                    | Sí      |
| `QR202` | **Sobran espacios al final de la línea**                                          | Quitarlos                                                                                             | Sí      |
| `QR203` | **Estas comillas no hacen falta: el valor se lee igual sin ellas**                | Escribir el valor sin comillas (ver abajo)                                                            | Sí      |
| `QR204` | **La línea tiene … caracteres (más de 120): si es una expresión, partirla con >-** | Parte una expresión larga con `>-`, una cláusula por línea                                           | Sí      |
| `QR205` | **Dejar exactamente una línea en blanco antes de cada regla**                      | Separar las reglas con una línea en blanco                                                            | Sí      |
| `QR210` | **Esta regla es de …: va en su archivo, …**                                       | Pasar la regla al archivo que nombra ([Un archivo por campo](../rule-language/#un-archivo-por-campo)) | No      |

### Comillas solo donde hacen falta

Un valor va sin comillas (`check: required`, `alert: Sin empresa`) salvo
que, sin ellas, se lea como otra cosa: un número o una fecha escritos como
texto (`"0123"`, `"1900-01-01"`), `yes`, `no`, `true`, `false`, `null`; un
valor que empieza con un signo que YAML lee (`- : [ { # & * ! | > ' " % @`,
así que `":cut"` y `"- Liabilities"` los conservan); uno que tiene `: ` o
` #`; y dentro de `[…]` o `{…}`, uno que tiene `,` o un corchete.
