---
title: El agente de la instalación (qd)
description: El programa en el servidor de la instalación que instala y actualiza cada módulo a partir de versiones firmadas, respaldando primero y volviendo atrás por sí solo si una actualización falla.
sidebar:
  label: El agente (qd)
---

**Dónde corre:** en el servidor del núcleo, como un servicio del sistema,
fuera de los contenedores que maneja.

## Qué hace

`qd` es el agente de la instalación. Instala, configura y actualiza la
plataforma y sus módulos, y nada más puede cambiarlos:

- **enrolar**: cuando se monta la instalación, crea la llave privada
  propia de la instalación, que nunca sale del servidor, y una solicitud de
  certificado. Una vez firmada esa solicitud, el certificado es la
  identidad de la instalación ante las versiones publicadas en AWS (ver
  [Actualizaciones desde AWS](../aws/)).
- **instalar** la plataforma por primera vez.
- **revisar** y **actualizar**: lee el índice de versiones firmado y,
  cuando a esta instalación le toca una versión nueva, la aplica.
- **añadir** y **quitar** módulos, a partir de sus manifiestos.

## Sus comandos

En el servidor del núcleo, como root, `qd` (el nombre corto de
`quality-data-agent`) es la línea de comandos del agente. `qd --help`
lista todos los comandos; `qd --version` muestra la versión del agente.

### Ver cómo está la instalación

| Comando | Qué hace |
| ------- | -------- |
| `qd status` | Lo instalado (la versión de la plataforma y sus módulos), la fase de la actualización y su último resultado, y una instalación en curso. Código de salida 1 si no hay nada instalado. |
| `qd doctor` | Revisa lo que la instalación necesita y, para cada revisión que falla, cómo corregirlo: que el dominio y el nombre de máquina resuelvan, los certificados de la web e interno, que el núcleo responda la versión instalada, la salud de cada módulo. No cambia nada; código de salida 1 si una revisión falla. |
| `qd check [--download]` | Revisa de punta a punta el camino a las versiones publicadas: credenciales, el índice firmado, el registro de imágenes y un reporte. Con `--download`, además descarga cada paquete de la versión ofrecida y comprueba su huella. No instala nada. |
| `qd config` | Lee y revisa los ajustes del propio agente (`/etc/quality-data/agent.toml`). |

### Dar acceso

| Comando | Qué hace |
| ------- | -------- |
| `qd admin-link CORREO [--force]` | Imprime, solo en esa terminal, un enlace de un solo uso para elegir contraseña: para el primer administrador, o para un administrador que quedó sin acceso. `--force` genera un enlace nuevo para una cuenta que ya existe. |

### Actualizar

| Comando | Qué hace |
| ------- | -------- |
| `qd update [--wait]` | Pide una actualización ya, como **Actualizar ahora** en la aplicación: el servicio la empieza en su siguiente ronda, sin importar el modo ni la ventana fijados en **Configuración**, **Actualizaciones**. `--wait` espera y dice cómo terminó (código de salida 1 si no actualizó). |

### La configuración de la organización

| Comando | Qué hace |
| ------- | -------- |
| `qd config init DUEÑO/REPO [--replace]` | Nombra el repositorio del que la instalación toma sus versiones de configuración. Otro, solo con `--replace`. |
| `qd config apply ARCHIVO --sums SHA256SUMS [--dry-run] [--yes]` | Aplica una versión de configuración descargada de ese repositorio (`--sha256 HEX` en lugar de `--sums`): comprueba su suma, su repositorio y sus archivos, muestra los cambios y pide confirmar (`--yes` en scripts). El catálogo la recibe como un borrador que aprueba un responsable de datos (directo a main si el catálogo está vacío), y sus tableros se importan una vez aprobada. `--dry-run` solo revisa y muestra los cambios. Se rechaza mientras hay una actualización en curso. |
| `qd config status` | El repositorio y la última versión de configuración aplicada, y en qué va. |

### Módulos

Se rechazan mientras corre el servicio del agente: detenlo antes
(`systemctl stop quality-data-agent`) y arráncalo de nuevo después.

| Comando | Qué hace |
| ------- | -------- |
| `qd module add NOMBRE` | Agrega un módulo de la versión instalada, si lo que requiere ya está: su ruta, su entrada en el menú de aplicaciones, sus revisiones de salud. |
| `qd module remove NOMBRE` | Quita un módulo y conserva sus datos. Se rechaza si otro módulo requiere algo que solo él da. |
| `qd module rotate NOMBRE` | Valores nuevos para los secretos que el agente emite para un módulo (los de sus clientes de inicio de sesión y su base de datos); el secreto de inicio de sesión anterior se acepta a lo sumo una hora más, y el módulo se recrea con ellos. Una rotación cortada a la mitad se retoma. |
| `qd module purge NOMBRE [--confirm NOMBRE]` | Borra un módulo **y sus datos**: primero lo quita si está instalado, luego lo respalda en `/var/lib/quality-data/backups/purge/` (se conserva hasta que una persona lo borre), y después sus clientes, permisos, bases de datos, volúmenes y carpeta. Pide el nombre del módulo salvo que `--confirm` lo dé. Una purga cortada a la mitad se retoma. |

### Certificados

| Comando | Qué hace |
| ------- | -------- |
| `qd renew [--force]` | Renueva el certificado interno cuando le quedan menos de 30 días, o ya con `--force`. Se rechaza mientras corre el servicio. |
| `qd credentials sync` | Copia de nuevo el certificado de máquina del servidor en cada módulo, y devuelve los archivos secretos de cada módulo al usuario con el que corren sus contenedores. El servicio lo hace solo después de una renovación; puede correr mientras tanto. |

### Lo que corren el instalador y el servicio

Normalmente nadie los escribe: los corren el
[instalador](../../install/) y el servicio del sistema.

| Comando | Qué hace |
| ------- | -------- |
| `qd enrol --installation ID` | Crea la clave de registro del servidor, que nunca sale de él, y su solicitud de certificado, impresa para firmarla. Si se corre otra vez, conserva la clave. |
| `qd code show CODIGO` | Imprime los campos de un código de instalación, uno por línea. No lee ningún archivo. |
| `qd install [--version VERSION]` | Deja la primera versión de la plataforma y la arranca; `--version` elige una versión del índice. |
| `qd run [--every SEG] [--once]` | El agente como servicio: rondas del motor de actualización hasta que se detenga (`--once`: una ronda). |

## Cómo conecta los módulos

- **El núcleo primero.** Al arrancar los módulos, el módulo del núcleo
  arranca antes que los demás, que dependen de él.
- **Cada módulo, sus propias copias.** Cada módulo recibe su propia copia
  del certificado de máquina del servidor y de sus secretos, del usuario
  con el que corren sus contenedores. `qd credentials sync` las copia de
  nuevo; el agente también lo hace por sí solo cuando se renueva el
  certificado.
- **Proveedores y consumidores.** Un módulo que necesita una capacidad
  recibe en su configuración el endpoint de su proveedor:
  [Superset](../superset/), por ejemplo, llega a Trino sin que nadie
  escriba una dirección. Los módulos y los roles de máquina también
  reciben el host del inicio de sesión del núcleo.
- **Rutas a otras máquinas.** Un módulo cuyas pantallas corren en una
  máquina unida, como la [consola del lago](../rustfs/), recibe su ruta en
  el servidor principal enviada a la puerta de esa máquina.
- **Máquinas unidas.** Cada máquina unida tiene un pequeño agente de nodo:
  una vez aprobada la máquina, recibe los archivos de su rol, conservando
  los scripts ejecutables, y arranca los servicios del rol en más o menos
  un minuto.

## Cómo va una actualización

1. El agente lee el **índice firmado** y verifica su firma con la llave
   pública que lleva. Un índice que no pasa la verificación se ignora.
2. Descarga el paquete de cada módulo y verifica su huella contra el
   índice, y trae las imágenes por su digest.
3. Le pregunta al núcleo cuánto trabajo está corriendo o por empezar, y lo
   espera, dentro del límite fijado en **Configuración**,
   **Actualizaciones**.
4. **Respalda** cada dato crítico, bases de datos, volúmenes y llaves, y
   **verifica el respaldo**. Si un dato crítico no se puede respaldar, no
   hay actualización.
5. Aplica la nueva versión **por pasos**. Antes de cada paso anota dónde
   va, así que tras un corte de luz sigue donde quedó, y cada paso puede
   correr dos veces.
6. Revisa la salud de cada módulo. Si la nueva versión no arranca, **vuelve**
   a la anterior por sí solo.
7. Escribe un **informe** corto: versiones, pasos, duraciones y errores,
   nunca datos de la organización.

Cuándo se instalan las actualizaciones, con aprobación, automáticamente
dentro de una ventana o a mano en el servidor, se elige en la aplicación,
como se describe en [Correo, inicio de sesión y
actualizaciones](../../administer-the-installation/#para-instalar-actualizaciones).

## Cómo se comunica con el resto

| Con           | Cómo                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------- |
| AWS           | Solo HTTPS de salida, con credenciales de corta duración obtenidas con su certificado; nada entra |
| El núcleo     | La entrada interna de Traefik, con TLS mutuo                                              |
| Los módulos   | Docker Compose, en el mismo servidor                                                      |

## `qsdk`, la herramienta de quien publica

`qsdk` es una línea de comandos aparte, para quien publica versiones y
maneja los enrolamientos: firma la solicitud de enrolamiento de una
instalación, revoca una instalación y publica un módulo. **Nunca corre en
el servidor de una instalación.**

## Dónde quedan sus datos

En su propio directorio en el servidor: la llave y el certificado de la
instalación, el estado de la actualización en curso, los paquetes y los
respaldos tomados antes de cada actualización.
