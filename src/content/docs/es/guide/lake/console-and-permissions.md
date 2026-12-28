---
title: La consola del lago y sus permisos
description: Quién puede abrir la consola de RustFS desde el menú de aplicaciones, qué muestra allí cada permiso, y por qué un lector ve solo los nombres de los buckets y nunca sus datos.
sidebar:
  label: Consola y permisos
---

**Para** quien da acceso a las personas. **Al final** se sabe qué política dar
para la consola del lago y qué verá allí cada persona.

## La consola

RustFS tiene una consola web propia, la **consola del lago**. La instalación
la muestra bajo `/rustfs/console/` en la dirección de la plataforma, se abre desde el
menú de aplicaciones como **Lago**, dentro del marco del núcleo. El Traefik
del núcleo llega a ella a través de la puerta de la máquina del lago,
presentando el certificado del master ([Acceso al lago](../access/)). Las
personas entran a ella con el núcleo: la entrada del menú inicia ese inicio
de sesión, y la página de entrada de RustFS ofrece **Login with Quality
Data** (la etiqueta propia de RustFS).

## Los permisos

El módulo `lake-rustfs` declara dos acciones y dos políticas:

| Política | Acciones | En RustFS | Qué ve la persona |
|---|---|---|---|
| `lake-rustfs:ConsoleUsers` | `lake-rustfs:UseConsole` | `readonly` de RustFS | Los nombres de los buckets, nada dentro |
| `lake-rustfs:Administrators` | `lake-rustfs:UseConsole`, `lake-rustfs:Administer` | `consoleAdmin` de RustFS | Todo: buckets, objetos, usuarios, ajustes |

Una persona sin ninguna de las dos acciones no recibe credenciales del lago
y no ve la entrada del menú. Dar las políticas en **Configuración**,
**Grupos** o sobre la persona ([Permisos](../../permissions/)).

## Por qué un lector no ve datos

La política `readonly` de RustFS, en la versión que corre la instalación,
deja listar los nombres de los buckets pero no listar ni leer ningún objeto.
Se mantiene así a propósito: los datos del lago se leen **a través de
Trino**, que los filtra por conjunto de datos y por persona, datos
personales incluidos ([Datos personales y auditoría](../../personal-data-and-audit/)).
El lago en crudo se saltaría cada uno de esos filtros. Quien deba leer datos
lo hace en Calidad, Análisis o la consola de consultas, con sus propios
permisos.

## Quienes administran

`lake-rustfs:Administrators` puede hacer todo lo que permite la consola de
RustFS, incluido borrar objetos del almacén. Lo que no puede:

- borrar ni acortar las versiones bloqueadas del bucket de respaldos
  ([Buckets y stores](../buckets-and-stores/#el-bloqueo-del-bucket-de-respaldos));
- seguir usando la consola tras perder el permiso o cerrar su sesión en el
  núcleo: cada petición de la sesión se revisa contra el estado actual de la
  persona en segundos ([Acceso al lago](../access/#la-sesión-de-una-persona-en-la-consola)).

Dar esta política a la menor cantidad de personas posible: un borrado en
`qd-lake` llega de inmediato a una réplica DRBD, y solo se deshace desde un
volcado ([Respaldos y el lago](../backups-and-the-lake/)).

## Dónde se llega a la consola

El Traefik de la plataforma llega a la consola por la puerta de la máquina
que tiene el lago, presentando el certificado de máquina del master. En un
lago sobre DRBD la ruta nombra el nombre propio del lago, `qd-lake`, en la
dirección del lago (su propia dirección cuando hay una, si no la máquina que
tiene el lago ahora): sigue un cambio, un cambio automático y la salida de
la primera máquina del lago. En un lago que no está sobre DRBD es la puerta
de la máquina principal del lago (la primera máquina de rol **lake**, o la
primera **lake-replica** cuando ya no queda ninguna **lake**). El agente
vuelve a escribir la ruta antes de cada una de sus rondas, cada minuto, así
que tras un cambio automático la consola vuelve a abrir en cerca de un
minuto.

:::note[Captura pendiente]
No incluida en este prototipo: la consola del lago como una persona con
`lake-rustfs:ConsoleUsers`, con la lista de buckets sin objetos (menú de
aplicaciones, **Lago**, la lista de buckets); y como administrador.
:::
