---
title: "Módulos: instalar, quitar y dependencias"
description: "Para quien opera el servidor de la instalación: cada módulo de la plataforma, lo que requiere y en qué máquinas corre, el orden para agregarlos y los comandos del agente para agregar, quitar, rotar y purgar uno."
sidebar:
  label: Módulos
---

**Para** quien opera el servidor de la instalación, con una consola en
el servidor del núcleo (el master) y `sudo`. **Al final** se sabe qué módulo
hay detrás de cada aplicación, qué necesita para funcionar, qué máquinas
unir para él y los comandos para agregarlo o quitarlo.

## En una instalación nueva

El [instalador](../install/) instala **todos los módulos de la versión**
que instala: las versiones de hoy traen los nueve de la tabla de abajo,
así que una instalación nueva los tiene todos. El agente los arranca en un
orden en que cada módulo va después de los que dan las capacidades que
requiere. Dos de ellos, `engine-trino` y `observability`, necesitan una
máquina del lago aprobada: la instalación espera a que haya una (ver [La
máquina del lago va primero](#la-máquina-del-lago-va-primero)).

`qd module add` es para una instalación a la que le falta un módulo: uno
que se quitó o se purgó antes, o uno que armas a partir del núcleo solo.
`sudo qd status` lista los módulos instalados y sus versiones:

```console
$ sudo qd status
version:  1.4.18
…
modules:
  core 1.4.5
  docs 0.8.4
  lake-rustfs 0.8.1
  observability 0.1.2
  orchestrator 0.2.0
  engine-trino 0.1.4
  bi-superset 0.2.0
  quality 1.4.0
  query-trino 0.2.2
```

## Todos los módulos

Cada módulo declara en su manifiesto (`module.yaml`) lo que requiere: una
versión del núcleo (todos piden la 1.4.0 o posterior) y las
**capacidades** que dan otros módulos. El agente las revisa al agregar o
quitar un módulo.

| Aplicación | Módulo | Requiere | Lo requieren | Corre en |
| ---------- | ------ | -------- | ------------ | -------- |
| La plataforma (**Configuración**) | `core` | — | todos los módulos | El master. Lo pone el instalador; nunca se agrega ni se quita. |
| Guía de usuario | `docs` | núcleo | — | El master |
| Lago (**Consola del lago**) | `lake-rustfs` | núcleo | `engine-trino`, `observability` (capacidad `lake`) | Nada en el master: una máquina unida con el rol `lake` (un disco de datos); opcionalmente una segunda con el rol `lake-replica` |
| Monitorización | `observability` | núcleo, `lake` (dos almacenes propios: logs y métricas) | — | El master (Grafana, Loki, Mimir, su puerta), y Alloy con su puerta en **cada** máquina de la instalación |
| Orquestador | `orchestrator` | núcleo | `engine-trino`, `quality` (capacidad `orchestration`) | El master |
| Orquestador, Trino | `engine-trino` | núcleo, `lake`, `orchestration` | `quality`, `bi-superset` (capacidad `sql-query`); `query-trino` (capacidad `trino-cluster`) | El master: el coordinador de Trino, su proxy del lago, el servicio de reglas y el ejecutor de jobs |
| Orquestador, Trino | `query-trino` | núcleo, `trino-cluster` en Trino 484 exacto | — | Nada en el master: cada máquina unida con el rol `trino-worker` (el worker de Trino y su proxy del lago) |
| Calidad | `quality` | núcleo, `sql-query`, `orchestration` | `bi-superset` (capacidad `quality-results`) | El master |
| Análisis | `bi-superset` | núcleo, `sql-query`, `quality-results` | — | El master |

Lo mismo como grafo, por capacidad (quién la da, y luego quién la
requiere):

- **núcleo** (`core`) → todos los demás módulos.
- **`lake`** (`lake-rustfs`) → `engine-trino`, `observability`.
- **`orchestration`** (`orchestrator`) → `engine-trino`, `quality`.
- **`sql-query`** (`engine-trino`) → `quality`, `bi-superset`.
- **`quality-results`** (`quality`) → `bi-superset`: las tablas que Calidad
  escribe en el lago, que leen los tableros, y las acciones de Calidad
  (`quality:ViewResults` y las de los responsables de registros) que
  deciden quién puede abrir Análisis. El manifiesto de Análisis nombra
  además, en `menu.landing`, la página a la que llega una persona al
  iniciar sesión cuando todas sus acciones son de responsable (su
  tablero, no el inicio de la plataforma).
- **`trino-cluster`** en 484 (`engine-trino`) → `query-trino`: los
  workers corren la misma versión de Trino que el coordinador. Una versión
  de la plataforma en que difieren se rechaza al publicarla y antes de que
  el agente la aplique.
- **`metrics`** (`observability`) → ningún módulo la requiere.

Así, Calidad necesita, además del núcleo, `orchestrator` y `engine-trino`,
y a través de `engine-trino` el lago. Análisis necesita `quality` y
`engine-trino` (y con él el lago y el orquestador).

### Lo que ningún manifiesto dice

- **Una capacidad no es una máquina.** Con `lake-rustfs` instalado se
  cumple el requisito `lake`, pero sus servicios corren solo en una
  máquina del lago: mientras no haya una unida y aprobada, agregar
  `engine-trino` u `observability` la espera (sección siguiente).
- **Los workers de Trino son opcionales.** Sin una máquina `trino-worker`
  aprobada, el coordinador corre las consultas él mismo; con una aprobada,
  solo planea y los workers las corren. Ver
  [Trino](../stack/trino/#dimensionamiento).
- **Las campañas de Calidad necesitan el correo.** Aprobar una campaña se
  rechaza mientras el correo no esté configurado en **Configuración**,
  **Correo**. Calidad envía a través del núcleo, así que su manifiesto no
  pide ninguna configuración de correo: el agente no le entrega servidor
  SMTP ni contraseña.

## La máquina del lago va primero

`engine-trino` y `observability` reciben del núcleo la dirección del lago
y sus propios buckets cuando hay una máquina del lago aprobada. Sin ella,
su `add` (o el instalador) espera, preguntando cada 20 segundos durante
hasta 10 minutos, y deja en el log:

```text
waiting for a lake machine to be approved (up to 10 minutes): join a lake machine in Settings → Machines and approve it; this goes on by itself
```

En **Configuración**, **Máquinas** (en inglés, _Settings → Machines_, como
dice el mensaje), une la máquina con el rol `lake` y aprobarla ([Unir una
máquina](../install/#unir-una-máquina), [Para añadir una
máquina](../administer-the-installation/#para-añadir-una-máquina)); el
`add` sigue solo. Si pasan antes los 10 minutos, se detiene:

```text
error: engine-trino requires the lake, and no lake machine is approved yet: join a lake machine in Settings → Machines, approve it, then run the command again (engine-trino stopped at lake: qd module add engine-trino resumes it)
```

Correr el mismo comando otra vez cuando la máquina esté aprobada: sigue
donde se detuvo. En una instalación nueva, correr otra vez el instalador
hace lo mismo.

## Agregar un módulo

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add bi-superset
gets secret files: secret-key, valkey-password
gets PostgreSQL role bi_superset with databases: bi_superset
gets an OIDC client people sign in through
gets an OIDC machine client with the audiences: trino
add bi-superset: done
$ sudo systemctl start government-data-agent
```

- **Detener antes el servicio del agente** y arrancarlo después: el comando
  necesita el candado del agente. Con el servicio corriendo no cambia nada
  y dice `error: another agent runs on this installation
  (/var/lib/government-data/updater/agent.lock is locked): stop the service
  first (systemctl stop government-data-agent)`. También se rechaza mientras
  hay una actualización en curso.
- **No hay opción de versión.** Un módulo se agrega en la versión que trae
  la versión de la plataforma instalada, descargado del origen de
  versiones en uso; uno que esa versión no trae se rechaza (`the platform
  version 1.4.18 has no module NOMBRE`). Para cambiar de versión, actualizar
  la plataforma.
- **Primero lo que requiere.** Si ningún módulo instalado da lo que
  requiere, no se agrega nada:

  ```text
  error: not added: bi-superset requires quality-results 1 (NoProvider)
  ```

  `NoProvider`: ningún módulo instalado la da; `OtherVersions([…])`: solo
  en otras versiones; `MissingProtocols([…])`: en esa versión, sin esos
  protocolos. Un núcleo más viejo que el que pide el módulo da
  `bi-superset requires the core >=1.4.0: 1.3.0 is installed`.
- Imprime lo que recibe el módulo (solo nombres, nunca un valor), y
  quedan su ruta, su entrada en el menú de aplicaciones y sus revisiones
  de salud. Un `add` cortado a la mitad se retoma al correrlo otra vez.

### A partir del núcleo solo

Agregarlos en este orden, cada uno después de lo que requiere, con el
servicio detenido en cada `add`:

1. `docs`
2. `lake-rustfs`; luego arranca el servicio, une una máquina del lago (rol
   `lake`), aprobarla y detener otra vez el servicio.
3. `observability`
4. `orchestrator`
5. `engine-trino`
6. `quality`
7. `bi-superset`
8. `query-trino`; luego arranca el servicio, une los workers de Trino
   (rol `trino-worker`) que hagan falta y aprobarlos.

Los roles con que se puede unir una máquina son los que declaran los
módulos instalados: sin `lake-rustfs` no se ofrece el rol `lake`, sin
`query-trino` no se ofrece `trino-worker`.

## Quitar un módulo

```console
$ sudo qd module remove bi-superset
remove bi-superset: done
```

Conserva los datos del módulo, sus secretos, sus bases de datos y su rol
(el rol no puede iniciar sesión hasta que el módulo se agregue de nuevo).
Con el servicio detenido, como `add`. Se rechaza:

- para el núcleo: `core is the core: it cannot be removed`;
- mientras otro módulo requiere una capacidad que solo este da, nombrando
  a cada uno:

  ```text
  error: not removed: engine-trino requires lake 1 from lake-rustfs; observability requires lake 1 from lake-rustfs
  ```

  o, para Calidad mientras Análisis está instalado, `not removed:
  bi-superset requires quality-results 1 from quality`;

- mientras una máquina aprobada tiene uno de sus roles (`lake-rustfs`,
  `query-trino`): `not removed: query-trino runs on the approved machines
  trino-worker-1 (trino-worker): retire them first`. Retirar la máquina en
  **Configuración**, **Máquinas** y luego quitar el módulo;
- cuando un módulo que revisa las bajas se niega: el orquestador se niega
  a quitar un módulo de motor mientras un flujo está fijado a él o una de
  sus ejecuciones está en cola o corriendo, y a su propia baja mientras un
  módulo de motor esté registrado en él, con conteos (`not removed:
  engine-trino: orchestrator refuses: …`).

Para sacar un módulo que otros requieren, quitar antes esos: para Calidad,
`bi-superset`; para el lago, `bi-superset` y `quality` (requieren
`sql-query`), `query-trino`,
`engine-trino` y `observability`, y luego `lake-rustfs`.

## Rotar los secretos de un módulo

```console
$ sudo qd module rotate bi-superset
rotate bi-superset: done
```

Valores nuevos para los secretos que el agente emite para el módulo (los
de sus clientes de inicio de sesión y los de su rol de base de datos); el
secreto de inicio de sesión anterior se acepta a lo sumo una hora más, y
el módulo se recrea con ellos. Los archivos que el módulo genera por su
cuenta no se rotan. Con el servicio detenido; una rotación cortada a la
mitad se retoma.

## Purgar un módulo

```console
$ sudo qd module purge bi-superset
purge deletes bi-superset and its data after a backup; type bi-superset to go on: bi-superset
purge bi-superset: done
```

Borra el módulo **y sus datos**: primero lo quita si está instalado (con
los mismos rechazos que `remove`), lo respalda en
`/var/lib/government-data/backups/purge/` (se conserva hasta que una persona
lo borre) y luego borra sus clientes, permisos, bases de datos, rol,
volúmenes y carpeta. Pide el nombre del módulo; `--confirm NOMBRE` lo da en
un script (`sudo qd module purge bi-superset --confirm bi-superset`), y
otro nombre lo rechaza (`not purged: confirm with the module's name
(bi-superset), which deletes its data`). El núcleo no se puede purgar. Una
purga cortada a la mitad se retoma.

Un módulo agregado de nuevo después de una purga empieza vacío; los
tableros de Superset de la versión de configuración de la organización los
importa otra vez `add` desde la versión guardada en el master. Todos los
comandos, con más ejemplos: [El agente (qd)](../stack/agent/#módulos).
