---
title: "Tareas: administrar usuarios y accesos"
description: Cómo funciona el acceso, las políticas listas y cuál dar para cada trabajo, cómo crear y quitar cuentas, los grupos, las políticas propias y las cuentas de servicio.
sidebar:
  label: Administrar usuarios y accesos
  order: 2.93
---

**Quién lo hace:** un administrador: una cuenta con el rol
**Administrador**, o una cuyas políticas permitan **Administrar usuarios**
(las cuentas) y **Administrar grupos y políticas** (grupos, políticas y
asignarlas); entre las políticas listas, `administrator` permite las dos.
Todo esto está en **Configuración** (el menú de arriba a la derecha),
**Usuarios y acceso**. La primera cuenta que creas está en [Primeros pasos:
administrador](../start-admin/); esta página es el recorrido completo.

## Cómo funciona el acceso

- **El rol.** Una cuenta es **Administrador**, que puede todo sin
  políticas, o **Usuario**, que puede lo que le permitan sus políticas.
  Solo un Administrador puede volver Administrador a otra cuenta, o cambiar
  o eliminar una que lo sea.
- **Las políticas.** Una política es un conjunto de acciones permitidas. Un
  usuario recibe las políticas asignadas a su cuenta y las de sus grupos, y
  se suman. Una política propia también puede negar una acción; una
  negación siempre gana.
- **Cuándo aplica.** Un cambio de políticas o de grupos aplica de
  inmediato, a más tardar en un minuto; la persona no tiene que volver a
  iniciar sesión.

## Las políticas listas

Vienen con el producto, llevan la marca **incluida** y no se pueden cambiar
ni eliminar.

![Usuarios y acceso, pestaña Políticas: las políticas incluidas (administrator, auditor, las de Análisis, el lago y la monitorización) con sus reglas y a cuántos se asignan](../../../../assets/guide/platform/policies-es.webp)

| Política          | Para                                      | Permite                                                                                                                                         | No permite                                                          |
| ----------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `quality:Steward` | Quien es dueño de las reglas y los cortes | Todas las acciones de calidad de datos: fuentes, mapeo, escribir y aprobar reglas, ejecutar y programar cortes, plazos de las colas, la consola | Ver datos personales: los valores de las fuentes salen enmascarados |
| `quality:Analyst` | Quien atiende las colas                   | Ver todo, datos personales incluidos, y ejecutar cortes                                                                                         | Cambiar fuentes, reglas, programaciones o plazos                    |
| `quality:Viewer`  | Gerencia, dashboards                      | Leer dashboards, cortes y reglas                                                                                                                | Las fuentes y sus registros, datos personales, cambiar nada         |
| `quality:Auditor` | Control interno                           | Ver todo en Calidad sin datos personales | Cambiar nada                                                        |
| `auditor`         | Control interno                           | El rastro de auditoría | Cambiar nada                                                        |
| `administrator`   | Quien administra la instalación           | Todo, también la Configuración                                                                                                                  | Cambiar o eliminar una cuenta Administrador, sin tener ese rol      |

Cada permiso, qué deja hacer y cuál de estas políticas lo tiene está en
[Permisos](../permissions/).

## Qué política dar

| Para que un colaborador pueda…                                    | Darle                                                                                    |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Leer dashboards e indicadores                                     | `quality:Viewer`                                                                        |
| Leer todo, con los valores enmascarados, y el rastro de auditoría | `quality:Auditor` y `auditor` |
| Atender una cola de remediación y ver los valores de lo que falla | `quality:Analyst`                                                                       |
| Conectar fuentes, mapear tablas, ejecutar y programar cortes      | `quality:Steward`                                                                       |
| Aprobar reglas y mapeos, y fijar los plazos de las colas          | `quality:Steward`                                                                       |
| Escribir reglas que aprueba otra persona                          | Una política propia: [Llevar un cambio a main](../rules-to-main/#quién-puede-hacer-qué) |
| Hacer el trabajo de un custodio de datos y además ver valores  | `quality:Steward` y `quality:Analyst` juntas                                            |
| Administrar cuentas, grupos y configuración sin ser Administrador | `administrator`                                                                         |

Ver valores de las fuentes se explica en [Datos personales y el rastro de
auditoría](../personal-data-and-audit/).

## Para crear una cuenta

Crear cuentas requiere el correo saliente: la cuenta se activa con un enlace
que llega por correo ([Correo, inicio de sesión y
actualizaciones](../administer-the-installation/#para-configurar-el-correo-saliente)).

1. En **Usuarios y acceso**, pestaña **Usuarios**, elegir **Registrar
   usuario**.
2. En **Nuevo usuario**, escribir el **Correo**, si se quiere el **Nombre
   (opcional)**, y elegir el **Rol**: **Usuario**, salvo que vaya a
   administrar la instalación.
3. Elegir **Crear y enviar el enlace**.

**Se debería ver** _Listo: le enviamos a … el enlace para activar su cuenta
(sirve 72 horas)._ y la cuenta en la lista como **Pendiente de activar**.
Cuando la persona elige su contraseña pasa a **Activo**. Si el enlace se
perdió o venció, elegir **Reenviar enlace**: el anterior deja de servir.

## Para dar o cambiar políticas

1. En la fila de la cuenta, elegir **Editar**.
2. En **Políticas asignadas directamente**, marcar o desmarcar políticas.
   Cada una dice para qué es.
3. Elegir **Guardar cambios**.

**Se debería ver** _Listo: se guardaron los cambios de …._ y en **Acceso**
las políticas, y los grupos a los que pertenece la cuenta. Un
Administrador muestra **Todo**; una cuenta sin nada, **Nada**. El mismo
diálogo cambia el **Nombre (opcional)** y el **Rol**; nadie puede cambiar
su propio rol.

## Para quitarle el acceso a alguien

No hay forma de apagar una cuenta y volver a encenderla. Se puede:

- **Quitarle el acceso** y conservar la cuenta: **Editar**, desmarcar todas
  las políticas, sacarla de sus grupos y **Guardar cambios**. Todavía puede
  iniciar sesión, pero no ve nada más que su propia cuenta.
- **Eliminarla**: **Eliminar** en su fila y confirmar en **Eliminar el
  usuario**. La cuenta se va con sus sesiones y sus cuentas vinculadas, y no
  se puede recuperar; el correo se puede registrar de nuevo más adelante.

## Para dar políticas a varias personas: grupos

1. En la pestaña **Grupos**, elegir **Nuevo grupo**.
2. Escribir un **Nombre** (minúsculas, números y `-`) y una
   **Descripción**.
3. Marcar a las personas en **Personas agregadas a mano** y las
   **Políticas** que da el grupo.
4. Si la organización entra con su directorio, escribir en **Grupos del
   directorio** los grupos del directorio cuyos miembros entran al grupo al
   iniciar sesión, uno por línea ([inicio de sesión con el
   directorio](../sign-in-with-ldap/#para-que-entren-personas-que-no-son-administradores)).
5. Elegir **Guardar**.

**Se debería ver** _Grupo … guardado._ Eliminar un grupo les quita a sus
personas lo que les daban sus políticas.

## Para escribir una política propia

1. En la pestaña **Políticas**, elegir **Nueva política**.
2. Escribir un **Nombre** y una **Descripción**.
3. En **Regla 1**, dejar **Efecto** en **Permitir** y **Recursos** en `*`
   (todo), y marcar las acciones de **Calidad de datos** y
   **Administración**, o **Todas las acciones**.
4. Para restringirla, elegir **Agregar regla** con **Efecto** en **Negar**:
   una negación siempre gana. Un recurso como `pipeline/customers` limita
   las acciones de un dataset, como **Ver resultados** o **Ver datos
   personales**, al dataset `customers`.
5. Elegir **Guardar** y asignarla a personas o grupos.

En esta pantalla, "regla" es una línea de la política, no una regla de
calidad. **Se debería ver** _Política … guardada._ y en **Asignada a**
cuántos la tienen. Un nombre o una regla que no sirve se rechaza con un
motivo corto, en inglés, que nombra el campo.

## Tokens para integraciones: cuentas de servicio

Cualquiera puede crear un token para un script u otro sistema en la pestaña
**Cuentas de servicio**: **Nueva cuenta de servicio**, un **Nombre**, si se quiere
**Políticas propias** y **Vence el**, y **Crear**. El token se
muestra una sola vez: copiarlo en ese momento. Puede a lo sumo lo que puede
su dueño, y deja de servir cuando se elimina.

## Mensajes que pueden aparecer

| Lo que se ve                                                                  | Qué significa y qué hacer                                                              |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Para crear usuarios hace falta el correo saliente: …**, **Crear** en gris | Configurar antes el correo saliente (**Configurar el correo**).                         |
| **Se creó la cuenta de …, pero el correo no salió.**                        | Revisar el correo saliente y luego **Reenviar enlace**.                                 |
| **Ya hay una cuenta con ese correo.**                                       | Esa persona ya tiene cuenta: búscala en la lista.                                      |
| **Esa cuenta ya está activa.**                                              | No hace falta enlace: entra con su contraseña.                                         |
| **No se puede cambiar el rol propio.**                                        | Tiene que hacerlo otro Administrador.                                                  |
| **Es el único administrador: no se puede eliminar.**                        | Volver antes Administrador a otra cuenta.                                              |
| **No se puede eliminar la cuenta propia.**                                    | Tiene que hacerlo otro Administrador.                                                  |
| **Solo un administrador puede hacer eso con un administrador.**             | Solo un Administrador cambia o elimina una cuenta Administrador.                       |
| **El nombre y el rol de esta cuenta los pone el directorio (LDAP).**        | Una cuenta del directorio: cambiarla en el directorio.                                  |
| **Solo un administrador puede cambiar la configuración.**                   | Las políticas no lo permiten.                                                          |
| **Revisa los campos marcados.**                                             | Un campo de **Nuevo usuario** no sirve, como **Escribir un correo válido.**: corregirlo. |

## A dónde ir después

- [Datos personales y el rastro de auditoría](../personal-data-and-audit/):
  quién ve valores y quién los vio.
- [Correo, inicio de sesión y
  actualizaciones](../administer-the-installation/): el resto de
  **Configuración**.
