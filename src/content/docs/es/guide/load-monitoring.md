---
title: "Tareas: seguimiento de cargas"
description: Cómo Calidad aprende cuántas filas suele traer cada tabla de una fuente o cada conjunto de archivos, marca una carga fuera de su rango, la avisa por correo y en la campana, y cómo una persona la acepta o la descarta; la configuración en la página de la fuente y en el repositorio de configuración.
sidebar:
  label: Seguimiento de cargas
  order: 2.17
---

**Quién lo hace:** quien puede ver una fuente (`quality:ViewSources`) ve
sus cargas; decidir sobre una carga fuera de rango y cambiar la
configuración requiere `quality:ManageSources` sobre esa fuente (un
responsable de datos, `quality:Steward`).

Una extracción que leyó una tabla vacía, una fuente cargada dos veces, una
entrega de archivos que llegó a medias: todas terminan «hecho», sin nada
fallido. El seguimiento de cargas las detecta. Las filas de cada carga se
comparan con lo que esa tabla suele traer; una carga fuera de su rango se
marca, se avisa y espera a que una persona decida.

## Dónde está

Cada fuente tiene su página **Seguimiento de cargas**:

- en **Fuentes**, el botón **Cargas** de la fuente;
- en el explorador, el menú **⋯** de la fuente, **Seguimiento de cargas**;
- en la página de una fuente de archivos, el enlace **Seguimiento de
  cargas** de arriba;
- desde una notificación de la campana, o el correo de la alerta.

La página muestra una tarjeta por serie, luego **Decisiones anteriores** y
después **Configuración**.

## Qué se sigue

Una **serie** es una tabla de una fuente SQL
(`DMTransaccional.dbo.DetalladoOperaciones`) o un conjunto de una fuente de
archivos (ver [La página de una fuente de archivos](../files-source/#3-conjuntos)).
Cada extracción que termina bien informa sus filas **cargadas** y, en
archivos, las **rechazadas** (filas leídas = cargadas + rechazadas) y
cuánto tardó. Solo se juzgan las filas cargadas; las rechazadas y la
duración se muestran, nunca se juzgan.

Cada tarjeta muestra el estado de la serie (**Aprendiendo**, **En rango**,
**Fuera de rango**, **Nuevo nivel**), una pequeña gráfica de sus últimas
cargas frente a su rango esperado, el rango mismo (**Cualquier día: entre
900 y 1100 filas**, o uno por día de la semana), si cero filas es normal
para ella y **Las últimas N cargas**: corte, dataset, filas cargadas,
rechazadas, rango esperado, duración y resultado.

### Cómo se aprende el rango

- **Aprendizaje.** Una serie nueva aprende primero de sus primeras cargas
  (5 por defecto, **Cargas de aprendizaje**) sin juzgarlas: todavía no hay
  rango («Aún aprende: no hay rango todavía»). Su centro es la mediana de
  esas cargas y su dispersión una desviación robusta (a partir de la
  desviación absoluta mediana).
- **Banda.** Una vez aprendido, el rango esperado es el centro más y menos
  **Sensibilidad** desviaciones (3 por defecto), nunca más estrecho que el
  **Ancho mínimo del rango** (10 % del centro por defecto, a cada lado) ni
  que una fila, y nunca por debajo de 0. Cada carga normal mueve un poco
  el centro y la dispersión (una media móvil), así que el rango sigue un
  crecimiento lento.
- **Por día de la semana.** Con **Por día de la semana**, cada día aprende
  su propio rango (la carga de un lunes contra las de los lunes), para
  fuentes que cargan mucho más unos días que otros.

### El resultado de una carga

| Resultado | Cuándo | ¿Se aprende? |
| --------- | ------ | ------------ |
| **Aprendiendo** | La serie aún está en su aprendizaje | Sí |
| **Normal** | Dentro del rango | Sí |
| **Fuera de rango** | Fuera del rango (más filas, menos filas), o cero filas donde cero no es normal, incluso mientras aprende | No, hasta que se acepte |
| **Nuevo nivel** | Tres cargas seguidas fuera de rango del mismo lado: la serie empieza a aprender de nuevo desde esas tres | Pasa a ser la nueva línea base |
| **Sin filas nuevas (normal)** | Cero filas donde cero es normal | No |

**Cero filas** no es normal por defecto en una tabla, pero sí en un
conjunto de archivos cuyo mapeo carga `incremental` o `upsert`: ese
conjunto carga solo los archivos aún no cargados, así que un corte sin
archivo nuevo trae cero filas, como debe ser. Esas cargas no se juzgan ni
se aprenden (un conjunto que a menudo no encuentra archivo nuevo aprendería
si no un rango cercano a cero y no vería una entrega a medias). Cada
tarjeta dice cuál aplica: «Cero filas es normal: sí (por defecto en
archivos que solo cargan los nuevos)», o el valor propio de la tabla o el
de la fuente.

## Decidir sobre una carga fuera de rango

Una carga fuera de rango aparece en su tarjeta con lo que trajo («El corte
2026-12-25 de qd_loadwatch trajo 120 filas. Se esperaban entre 900 y
1100.») y dos botones, con un **Motivo** opcional:

- **Aceptar**: la carga era correcta (una tabla recortada a propósito, una
  entrega más grande de lo normal); la línea base la toma como normal.
- **Descartar**: la carga estaba mal (corregir la fuente y ejecutar el corte
  otra vez con **Reemplazarlo**); se cierra sin enseñarla y la línea base
  sigue como estaba.

Ambas quedan en la auditoría y en **Decisiones anteriores** (tabla, corte,
filas, decisión, quién, motivo).

![La tarjeta de una tabla en Seguimiento de cargas: sus cargas frente al rango esperado, las últimas siete cargas con una fuera de rango, y la decisión anterior que la aceptó](../../../../assets/guide/quality/load-monitoring-es.webp)

## Cómo se avisa

Una carga fuera de rango se avisa según la configuración de la fuente:

- **Por correo** (**Avisar por correo**, activo por defecto): la alerta de
  Grafana `load_anomaly` escribe a los buzones de alertas de la
  instalación (Configuración, Correo saliente), con la tabla, la fuente, el
  dataset, el corte, las filas y el rango esperado. Ver
  [Alertas](../logs-and-alerts/#qué-significa-cada-una-y-qué-hacer-primero).
- **En la campana** (**Avisar en la campana**, activo por defecto): un
  aviso por serie para todos los que pueden ver la fuente, que lleva a esta
  página; se va cuando la serie ya no tiene nada abierto (ver
  [Notificaciones](../platform/#notificaciones)).

El tablero **Cargas** de Grafana (Monitorización) dibuja las cargas de cada
tabla frente a su rango, las cargas fuera de rango y las alertas activas.
Calidad también escribe el aviso `load out of range` en sus registros, con
la fuente, la tabla, el dataset, el corte y las filas.

## Configuración

En la **Configuración** de la página (quien administra la fuente), que se
guarda en `main` con **Guardar**. Es la sección `monitoring:` del archivo
de la fuente en el repositorio de configuración,
`catalog/sources/<fuente>.yaml`; un release de configuración la escribe, y
un cambio hecho en la instalación gana al del release en un conflicto.

| Campo | Qué es | Por defecto |
| ----- | ------ | ----------- |
| `enabled` | Seguir las cargas (**Seguir las cargas**) | `true` |
| `sensitivity` | Cuántas desviaciones se aceptan a cada lado, de 0,5 a 50: más alto, menos avisos | `3` |
| `weekly_seasonality` | Un rango por día de la semana (**Por día de la semana**) | `false` |
| `warmup_runs` | Cargas que solo se aprenden antes de juzgar, de 1 a 100 | `5` |
| `min_relative_band` | El rango nunca es más estrecho que esta parte de las filas esperadas, a cada lado: un número de 0 a 1 o un porcentaje (`"10%"`) | `0.1` |
| `zero_is_normal` | Una carga de cero filas es normal (ni fuera de rango ni aprendida). Sin poner: según la serie (sí en un conjunto de archivos que solo carga los nuevos, no en lo demás); en la página, **Según la serie**, **Sí** o **No** | según la serie |
| `notify.mail` | Avisar por correo (la alerta `load_anomaly`) | `true` |
| `notify.bell` | Avisar en la campana | `true` |
| `tables` | Los valores propios de una tabla (o conjunto), por su nombre: cualquiera de los campos de arriba salvo `notify`; lo que no pone es lo de la fuente | ninguno |

```yaml
monitoring:
  enabled: true
  sensitivity: 3
  weekly_seasonality: false
  warmup_runs: 5
  min_relative_band: "10%"
  notify:
    mail: true
    bell: true
  tables:
    "DMTransaccional.dbo.DetalladoOperaciones":
      weekly_seasonality: true
      sensitivity: 4
```

En la página, **Valores propios de una tabla**, **Agregar tabla** le da a
una tabla sus propios valores (cada campo **Como la fuente** hasta que se
cambia).

## Límites conocidos

- La configuración no se exporta de vuelta al repositorio de configuración
  (una fuente no se exporta).
- Borrar una fuente deja en Calidad el historial de sus cargas.

## A dónde ir después

- [La página de una fuente de archivos](../files-source/): conjuntos, sus
  archivos y formatos.
- [Ejecutar y programar cortes](../run-cuts/): correr un corte otra vez.
- [Logs y alertas](../logs-and-alerts/): la alerta `load_anomaly` y el
  tablero **Cargas**.
