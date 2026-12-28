---
title: "Tareas: datos personales y el rastro de auditoría"
description: Dónde aparecen los valores de las fuentes, quién puede verlos completos, cómo mostrarlos con un motivo, qué queda registrado cuando alguien lo hace, cómo saber quién vio qué y por qué, y qué cubre hoy el rastro de auditoría.
sidebar:
  label: Datos personales y el rastro de auditoría
  order: 2.94
---

**Quién lo hace:** un administrador decide quién ve los valores de las
fuentes, con las políticas de [Administrar usuarios y
accesos](../manage-access/). Control interno, con la política `auditor`,
lee quién los vio.

## Dónde aparecen los valores de las fuentes

Casi todo en Calidad muestra conteos, nunca los valores de un registro:
el dashboard, las colas, la muestra del mapeo. Los valores de las fuentes
aparecen solo en tres lugares:

- **Registros**, junto a una tabla de una fuente en el Explorador: una
  página de la tabla tal como está ahora en la fuente.
- **Probar**, en el editor de reglas: hasta 10 registros de cada resultado,
  en la pestaña **Resultado**.
- La **Consola SQL del lago**, para los custodios de datos: las filas que
  devuelve una consulta sobre el lago, escrita en SQL (lenguaje de consulta
  estructurado).

## Quién puede verlos completos

Los valores llegan siempre primero **enmascarados**, para todos: cada valor
como `••••` seguido de sus últimos cuatro caracteres, o solo `••••` si
tiene cuatro caracteres o menos. Solo quien tiene políticas que permiten
**Ver datos personales** puede mostrarlos completos, y solo diciendo por
qué. Entre las políticas listas solo lo permite `quality:Analyst` (y
`administrator`); una cuenta con el rol Administrador también puede. Así
que `quality:Steward`, `quality:Viewer` y `quality:Auditor` trabajan con valores
enmascarados.

| Dónde         | Mostrar los valores completos requiere **Ver datos personales** en…                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Probar**    | el dataset cuya regla se prueba                                                                                          |
| **Registros** | cada dataset que lee la tabla; en todos los datasets si todavía ninguno la lee                                           |
| La consola    | cada dataset cuyos resultados puede ver (los que la sentencia podía leer); en todos los datasets si no puede ver ninguno |

Sin el permiso la pantalla dice _valores enmascarados: verlos completos
requiere el permiso de datos personales._ Con él dice _Valores
enmascarados._ y ofrece **Mostrar valores**.

## Para mostrar los valores completos

1. Encima de los valores enmascarados, elegir **Mostrar valores**.
2. En **Mostrar datos personales**, elegir el **Propósito**:
   - **Revisión de la calidad de datos**
   - **Escritura o prueba de reglas**
   - **Corrección de datos**
   - **Solicitud de un cliente**
   - **Auditoría o control interno**
   - **Otro**
3. En **Referencia (opcional)**, escribir el ticket o el caso para el que es
   la vista, como `INC-2041` o `CASO/2026/118`: hasta 32 caracteres,
   letras, dígitos y `- _ / # .`, sin espacios, con al menos una letra. Un
   ticket que es solo dígitos va con el prefijo de su sistema (`T-48213`).
   Nunca escribas un nombre ni un número de documento. Con **Otro** es
   obligatoria: **Referencia (obligatoria con Otro)**.
4. Elegir **Mostrar valores**.

Los valores se muestran completos y, encima, una línea dice por qué:
_Mostrando valores para: Revisión de la calidad de datos, INC-2041_, con
**Cambiar** y **Enmascarar de nuevo**.

El motivo se recuerda para ese **ámbito** en esta pestaña del navegador:
una fuente (cada página de sus tablas), un dataset (sus pruebas de reglas)
o el lago (la consola). La siguiente página, prueba o consulta del mismo
ámbito se muestra completa sin volver a preguntar, y cada una queda
registrada igual, con el motivo.

- **Cambiar** pide otro motivo; aplica desde la siguiente página, prueba o
  consulta.
- **Enmascarar de nuevo** olvida el motivo y enmascara lo que se ve.
- Cerrar la sesión, que la sesión expire o cerrar la pestaña también lo
  olvidan.

Si los valores no se pueden mostrar (falta el permiso, la lectura no
ha terminado, o la auditoría o el servicio no están disponibles), siguen
enmascarados: la pantalla dice _Valores enmascarados._ y por qué, nunca
_Mostrando valores para_. Con un motivo recordado, **Cambiar** lo abre
para volver a intentarlo o dar otro, y **Olvidar el motivo** lo olvida.

## Para dejar que alguien vea valores, o dejar de hacerlo

- **Para dejarlo:** asigna `quality:Analyst` a su cuenta o a uno de sus
  grupos ([Para dar o cambiar
  políticas](../manage-access/#para-dar-o-cambiar-políticas)).
- **Para un solo dataset:** una política propia que permita **Ver datos
  personales** con el recurso `pipeline/customers`. **Probar** sobre el
  dataset `customers` le deja entonces mostrar sus valores; **Registros**, solo
  si ningún otro dataset lee la misma tabla.
- **Para dejar de hacerlo:** quitar esa política. Aplica de inmediato, a más
  tardar en un minuto.

## Qué queda registrado cuando alguien ve valores

Cada vez que alguien muestra valores completos, Calidad registra
quién, cuándo, desde qué dirección y qué navegador, y qué abrió: una página
de la tabla de una fuente, una prueba de las reglas de un dataset o una
consulta de la consola. Con eso van el **propósito**, la **referencia** si
se dio, el trabajo de la lectura, cuántas **filas** mostró y los **nombres
de los campos** que mostró. Una columna de la consola cuyo nombre no es un
nombre simple (un alias con un espacio, una comilla o una tilde) se
registra por su posición, como `#2`. Si no se puede escribir el registro,
los valores no se muestran.

Nunca registra un valor, ni qué registros o clientes mostró una vista. Las
lecturas enmascaradas no quedan como vistas. Cada vez que se muestran
queda su propio registro: una prueba abierta de nuevo después de recargar
la página queda registrada otra vez. Las vistas de antes de que se pidiera
un motivo no tienen propósito.
No hay forma de exportar datos personales desde el producto.

## Para saber quién vio qué

Calidad todavía no tiene una pantalla propia para el rastro de
auditoría. Monitorización, el Grafana de la instalación, tampoco lo
muestra: muestra los registros y las métricas de las máquinas y nunca lee
la base de datos de Calidad. Hasta que haya una pantalla para ello,
pedir a quien da soporte a la instalación quién vio qué, con su propósito,
referencia, filas y campos.

![Configuración, Auditoría, pestaña Eventos: filtros por periodo, evento, quién y recurso, y la lista de eventos con hora, evento, quién, acción, recurso e IP](../../../../assets/guide/platform/audit-es.webp)

## Qué cubre hoy el rastro de auditoría

| Queda registrado                                                                                     | Todavía no queda registrado                                             |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Inicios de sesión logrados o fallidos, bloqueos y cierres de sesión                                  | Cambios a grupos, políticas y cuentas de servicio                       |
| Recuperaciones de contraseña, y cuentas externas vinculadas o desvinculadas                          | Cambios al correo saliente, al directorio y al inicio de sesión externo |
| Cuentas creadas, editadas y eliminadas, y enlaces de activación enviados                             | Qué registros mostró una vista                                          |
| Fuentes agregadas, cambiadas (una credencial como cambiada, nunca su valor) y quitadas               |                                                                         |
| Reglas desplegadas, borradores aprobados y descartados, mapeos iniciados, datasets quitados          |                                                                         |
| Cortes ejecutados a mano, programaciones creadas, cambiadas y quitadas, ANS de remediación guardados |                                                                         |
| Cada vista de valores completos, con su propósito, referencia, filas y campos                        |                                                                         |
| Cada consulta que corre en la consola                                                                |                                                                         |

El rastro todavía no se puede exportar desde el producto.

## Problemas

| Lo que se ve                                                                                            | Qué significa y qué hacer                                                  |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **valores enmascarados: verlos completos requiere el permiso de datos personales.**, en **Resultado** | La política no permite **Ver datos personales** en este dataset.           |
| **Los valores están enmascarados: …** en **Registros**                                                | Falta en al menos un dataset que lee la tabla.                             |
| **La referencia no es un número de ticket o de caso: …**                                              | Escribir un número de ticket o de caso como `INC-2041`, sin espacios.       |
| **Con Otro, escribe la referencia del ticket o del caso.**                                            | **Otro** requiere una referencia; o elegir el propósito que corresponde.    |
| **La auditoría no está disponible, así que los valores no se pueden mostrar: intentar más tarde.**                      | No se mostró ni se registró nada. Intentarlo más tarde.                     |
| **Estos valores ya no se guardan: leerlos de nuevo.**                                                 | Una lectura se guarda una hora (una prueba, un día). Volver a leerla.      |
| **Sin permiso para ver los registros de esta fuente.**                                                       | La política no deja ver esta fuente.                                    |
| No hay **Registros** junto a una tabla                                                                | La tabla ya no está en la fuente, o la política no deja ver fuentes.    |

## A dónde ir después

- [Administrar usuarios y accesos](../manage-access/): las políticas y cómo
  darlas.
- [Conectar una fuente](../connect-a-source/#para-ver-los-registros-de-una-tabla)
  y [Escribir, cambiar y probar una regla](../write-a-rule/#para-probar-una-regla):
  las pantallas donde aparecen valores.
