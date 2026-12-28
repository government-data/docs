---
title: Trino
description: El único motor SQL de la plataforma. Lee las bases de datos de la organización, escribe bronze, silver y gold en el lago, ejecuta las reglas de calidad y atiende las consultas de los dashboards.
sidebar:
  label: Trino
---

**Módulos:** `engine-trino` (el coordinador, en el master) y
`query-trino` (los workers, en máquinas propias). `engine-trino` ofrece la
capacidad "consulta SQL" y necesita las capacidades "lago" y
"orquestación".

Trino se administra desde el [orquestador](../orchestrator/): corre su
coordinador y su configuración, y en su web se siguen las ejecuciones que
llegan a Trino. No tiene una pantalla para cambiar la configuración de
Trino, sus catálogos ni sus workers.

## Qué hace

Trino es un motor de consultas SQL distribuido. En Government Data es **el
único motor** que toca los datos:

- **lee las fuentes**, las bases de datos de la organización, solo para
  lectura, y escribe cada corte en la capa **bronze** del lago;
- deriva **silver** aplicando el mapeo del dataset;
- **evalúa las reglas de calidad** sobre silver y escribe los resultados en
  **gold**;
- responde a los **dashboards**: [Superset](../superset/) lee gold a través
  de él, como la persona que está mirando.

Ser distribuido es lo que hace a Trino apto para grandes volúmenes. Un
coordinador planea cada consulta y la parte en tareas, y sus workers las
ejecutan en paralelo, cada uno sobre su parte de los datos; así una fuente
o una tabla grande del lago la leen varias máquinas a la vez y no una
sola. Una instalación que necesita más capacidad añade workers. La
[simulación](../simulation/) muestra dónde corre cada parte.

Trino nunca decide qué ejecutar. El [núcleo](../core/) escribe cada
sentencia, compilada a partir de las reglas, y la firma; los
[ejecutores de jobs](../orchestrator/) del orquestador envían esas
sentencias a Trino. Mientras se
escribe una regla, sus ejemplos se revisan en el momento en el editor de
reglas, antes de que lleguen a Trino.

## Aislamiento

- **Un token por trabajo.** Cada trabajo llega a Trino con un token que el
  núcleo emite solo para ese trabajo, que dice qué dataset y qué tipo de
  trabajo es. Las reglas de acceso de Trino, que sirve el núcleo, le
  permiten a ese trabajo solo lo que necesita: las tablas de su propio
  dataset, su propia fuente.
- **Las contraseñas de las fuentes** viajan con el trabajo que las
  necesita y Trino nunca las guarda.
- **Solo salen conteos.** Un trabajo de calidad reporta nombres, conteos y
  duraciones, nunca los valores de un registro. Las muestras que se ven al
  probar una regla pasan por la aplicación, que revisa el permiso de la
  persona y escribe la vista en el log de auditoría.
- **Las personas solo leen gold.** Para los dashboards, Trino ofrece el
  catálogo de gold de cada bucket con capas (`gold_<bucket>`, `gold_qd_lake`
  para `qd-lake`) de solo lectura, con los filtros de filas de cada
  persona aplicados; bronze y silver son para los trabajos.
- Nunca se escribe a disco un volcado de memoria, porque podría contener
  registros.

## Cómo se comunica con el resto

| Con                                  | Cómo                                                                        |
| ------------------------------------ | --------------------------------------------------------------------------- |
| Ejecutores de jobs, Superset         | El protocolo de cliente de Trino por HTTPS, con un token por trabajo o por persona |
| Las bases de datos de la organización | El protocolo propio de cada motor (como SQL Server, Oracle, PostgreSQL o MySQL), solo lectura |
| El lago                              | S3 e Iceberg REST, a través de la puerta del lago, con TLS mutuo            |
| El núcleo                            | Lee del núcleo sus reglas de acceso                                         |

## Dimensionamiento

El **coordinador** corre en el servidor principal, dentro del
[orquestador](../orchestrator/), que lo corre y lo administra. Los
**workers** corren en máquinas propias: una instalación empieza con uno y
añade más para big data, sin mover datos, porque los workers no guardan
nada entre consultas. Un worker es el que más memoria necesita; como punto
de partida, unos 13 GB para Trino en cada worker, a dimensionar según los
datos de la instalación. La memoria se reparte entre los trabajos de calidad y las
consultas de los dashboards, para que unos no ahoguen a otros, y una
consulta demasiado grande para la memoria se apoya en un disco propio.
Antes de que Trino se reinicie por una actualización, el orquestador deja
terminar los trabajos en curso y retiene los nuevos.

![El tablero Trino de Grafana: consultas, fallas por causa, memoria del clúster y por grupo de recursos, y por nodo el heap de la JVM y la memoria de consultas](../../../../../assets/guide/trino/g-trino.webp)

## Dónde quedan sus datos

En ningún lugar propio: Trino no guarda datos entre consultas. Lo que
escribe va al lago; su disco de apoyo solo tiene archivos temporales
mientras corre una consulta.

## Instalar estos módulos

Una instalación nueva tiene los dos. Para agregarlos de nuevo, primero
`engine-trino`:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add engine-trino
$ sudo qd module add query-trino
$ sudo systemctl start government-data-agent
```

- **`engine-trino`**, el coordinador, en el master, con los ejecutores de
  jobs del orquestador y el servicio de reglas. **Requiere:** el núcleo,
  `lake` (`lake-rustfs` y una **máquina del lago aprobada**: sin ella, el
  `add` espera hasta 10 minutos y luego se detiene; correrlo otra vez) y
  `orchestration` (`orchestrator`). **Lo requieren:** `quality` y
  `bi-superset` (`sql-query`), `query-trino` (`trino-cluster`).
- **`query-trino`**, los workers. **Requiere:** el núcleo y
  `trino-cluster` en la versión de Trino que trae `engine-trino` (hoy
  484), exacta. **Corre en:** nada en el master; cada máquina unida con el
  rol `trino-worker` en **Configuración**, **Máquinas** y aprobada ([Unir
  una máquina](../../install/#unir-una-máquina)). Los workers son
  **opcionales**: sin ninguno aprobado, el coordinador corre las consultas
  él mismo. Quitar `query-trino` se rechaza mientras haya una máquina de
  worker aprobada: retirarla antes.

Orden, rechazos y cómo quitarlo: [Módulos](../../modules/).
