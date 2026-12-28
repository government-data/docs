---
title: Permisos
description: "Referencia de cada permiso que una política puede permitir: qué deja hacer, a qué se puede limitar y qué política lista lo tiene."
sidebar:
  order: 7.5
---

Una política es un conjunto de acciones permitidas, que aquí llamamos
permisos; el editor de políticas los lista por nombre bajo **Calidad de
datos** y **Administración**. Una cuenta con el rol **Administrador** puede
hacer todo sin ninguna política. Cómo se dan las políticas, y cuál dar para
cada trabajo, está en [Administrar usuarios y accesos](../manage-access/).

Las políticas listas, con la marca **incluida** en el producto. Las del
núcleo: **Administrador** `administrator` (todo) y **Auditor** `auditor`
(la auditoría). Las de Calidad, que trae su módulo: **Custodio de datos**
`quality:Steward`, **Analista** `quality:Analyst`, **Lector**
`quality:Viewer`, **Auditor** `quality:Auditor` (se da junto con el
`auditor` del núcleo para el control interno) y **Admin** `quality:Admin`
(todos los permisos de Calidad), y para los responsables de registros
(un asesor, un oficial de crédito: quien responde por los datos de un
registro) `quality:Owner`, `quality:GroupSupervisor` y
`quality:Supervisor`. Sus textos nombran responsables, grupos y registros
con las palabras de la entidad (Confiar: asesor, oficina, cliente) cuando
su directorio de responsables las da; si no, responsable, grupo y
registro.

## Calidad de datos

Un permiso con un recurso se puede limitar, en una política propia, a una
fuente o a un dataset: `source/` seguido del nombre de la fuente, o
`catalog/`, `dataset/` o `pipeline/` seguido del nombre del dataset, como
`pipeline/customers`.

| Permiso                        | Qué deja hacer                                                                                                                                    | Recurso    | Responsable | Analista | Lector | Auditor | Admin |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | :---------: | :------: | :----: | :-----: | :---: |
| **Ver fuentes**                | Ver las fuentes y sus tablas, y los **Registros** de una tabla (con los valores enmascarados sin **Ver datos personales**)                        | `source`   |      ✓      |    ✓     |        |    ✓    |   ✓   |
| **Administrar fuentes**        | Agregar, cambiar y quitar fuentes, y volver a listar las tablas del lago                                                                          | `source`   |      ✓      |          |        |         |   ✓   |
| **Ver ETL**                    | Nada en el producto lo usa todavía                                                                                                                | `etl`      |      ✓      |    ✓     |        |    ✓    |   ✓   |
| **Editar ETL**                 | Nada en el producto lo usa todavía                                                                                                                | `etl`      |      ✓      |          |        |         |   ✓   |
| **Ver datasets**               | Nada en el producto lo usa todavía                                                                                                                | `dataset`  |      ✓      |    ✓     |        |    ✓    |   ✓   |
| **Administrar datasets**       | Mapear una tabla, cambiar los campos de un mapeo, descartar un borrador y quitar un dataset; con **Aprobar reglas y mapeos**, desplegar y aprobar | `dataset`  |      ✓      |          |        |         |   ✓   |
| **Ver reglas**                 | Abrir, leer y probar las reglas de un dataset, sus borradores y su historial                                                                      | `catalog`  |      ✓      |    ✓     |   ✓    |    ✓    |   ✓   |
| **Editar reglas**              | Guardar un cambio de reglas como borrador                                                                                                         | `catalog`  |      ✓      |          |        |         |   ✓   |
| **Aprobar reglas y mapeos**    | Con **Administrar datasets**: desplegar, aprobar un borrador, borrar una regla, restaurar, deshacer e importar reglas                             | `catalog`  |      ✓      |          |        |         |   ✓   |
| **Ver pipelines**              | Ver los datasets y sus cortes en el Explorador, y las programaciones                                                                              | `pipeline` |      ✓      |    ✓     |   ✓    |    ✓    |   ✓   |
| **Editar pipelines**           | Fijar los ANS de remediación de un dataset                                                                                                        | `pipeline` |      ✓      |          |        |         |   ✓   |
| **Ejecutar pipelines**         | Ejecutar un corte ya                                                                                                                              | `pipeline` |      ✓      |    ✓     |        |         |   ✓   |
| **Programar pipelines**        | Crear, cambiar y quitar programaciones                                                                                                            | `pipeline` |      ✓      |          |        |         |   ✓   |
| **Ver resultados**             | Abrir el dashboard de un dataset y sus colas de remediación                                                                                       | `pipeline` |      ✓      |    ✓     |   ✓    |    ✓    |   ✓   |
| **Exportar resultados**        | Nada en el producto lo usa todavía                                                                                                                | `pipeline` |      ✓      |    ✓     |        |         |   ✓   |
| **Ver datos personales**       | Ver completos los valores de las fuentes, en **Probar**, **Registros** y la consola ([Datos personales](../personal-data-and-audit/))             | `pipeline` |             |    ✓     |        |         |   ✓   |
| **Consultar el lago con SQL**  | Abrir la **Consola SQL del lago**                                                                                                                 |            |      ✓      |          |        |         |   ✓   |
| **Administrar notificaciones** | Nada en el producto lo usa todavía                                                                                                                | `pipeline` |      ✓      |          |        |         |   ✓   |

## Administración

Estos permisos actúan sobre toda la instalación, así que no llevan recurso,
salvo **Administrar secretos**, que se puede limitar a un secreto con
`secret/` seguido de su nombre. Entre las políticas listas solo
`administrator` los tiene, y `auditor` tiene **Ver auditoría**.

| Permiso                              | Qué deja hacer                                                                                                                                                                                          | Auditor | Admin |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :---: |
| **Configurar (correo, LDAP, OAuth)** | Configurar el correo saliente, el inicio de sesión con el directorio de la empresa y con un proveedor externo ([directorio](../sign-in-with-ldap/), [proveedor externo](../sign-in-with-oidc/)) |         |   ✓   |
| **Administrar usuarios**             | Registrar, editar y eliminar cuentas, y reenviar enlaces de activación                                                                                                                                  |         |   ✓   |
| **Administrar grupos y políticas**   | Crear grupos y políticas, y asignar políticas a personas y grupos                                                                                                                                       |         |   ✓   |
| **Administrar secretos**             | Registrar las conexiones y claves que se guardan cifradas en **Configuración**, **Secretos**                                                                                                            |         |   ✓   |
| **Ver auditoría**                    | Leer el rastro de auditoría ([Datos personales y el rastro de auditoría](../personal-data-and-audit/#para-saber-quién-vio-qué))                                                      |    ✓    |   ✓   |
| **Administrar actualizaciones**      | Instalar actualizaciones y elegir cuándo se instalan                                                                                                                                                    |         |   ✓   |
| **Administrar máquinas**             | Aprobar, vaciar y retirar las máquinas que hacen el trabajo pesado, en **Configuración**, **Máquinas**                                                                                                  |         |   ✓   |

Algunas cosas no necesitan permiso: cualquiera que haya iniciado sesión
puede cambiar su propio perfil y sus cuentas vinculadas, y crear cuentas de
servicio para sus propias integraciones, que pueden hacer como mucho lo que
puede su dueño.

## Las aplicaciones y el menú de aplicaciones

Cada aplicación trae permisos propios, con el nombre de su módulo, como
`quality:ViewRules` u `orchestrator:ViewFlows`, que se dan en políticas como
cualquier otro. Una aplicación aparece en el menú de aplicaciones, bajo
**Aplicaciones**, solo para quien tiene el permiso que la abre; lo que
puede hacer dentro es lo que permiten sus demás permisos. Cada aplicación
hace entrar a la gente a través del núcleo.

| Entrada del menú                | Abre                                               | Se muestra a quien tiene |
| ------------------------------- | -------------------------------------------------- | ------------------------ |
| **Calidad**                     | La web de Calidad, en `/quality/`             | `quality:ViewRules`      |
| **Orquestador**                 | La web del orquestador, en `/orchestrator/`        | `orchestrator:ViewFlows` |
| **Análisis**                    | Apache Superset, en `/bi/`                         | Cualquiera de `quality:ViewResults`, `quality:ViewOwnRecords`, `quality:ViewGroupOwners`, `quality:ViewAllOwners`, `bi-superset:Author`, `bi-superset:Administer` |
| **Lago**                        | La consola del lago (RustFS), en `/rustfs/console/` | `lake-rustfs:UseConsole` |
| **Monitorización**              | Grafana, en `/grafana/`: los registros y métricas de cada máquina, y las alertas | `observability:View` |
| **Guía de usuario**             | Esta guía, en `/docs/es/`                          | Cualquiera con sesión    |

| Permiso                        | Qué deja hacer                                                                          | Política lista                                          |
| ------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `orchestrator:ViewFlows`       | Ver los flujos, las carpetas, las ejecuciones y sus registros                           |                                                         |
| `orchestrator:RunWorkflow`     | Ejecutar un flujo ahora y cancelar una ejecución                                        |                                                         |
| `orchestrator:ManageFlows`     | Editar, pausar y reanudar flujos y motores                                              |                                                         |
| `orchestrator:ManageSchedules` | Crear, activar, desactivar y eliminar las programaciones de un flujo                    |                                                         |
| `orchestrator:ImportFlows`     | Importar los flujos que ya están en un clúster                                          |                                                         |
| `bi-superset:Author`           | Abrir Superset y crear gráficos y paneles                                               | `bi-superset:Authors`, `bi-superset:Administrators`     |
| `bi-superset:Administer`       | Administrar Superset                                                                    | `bi-superset:Administrators`                            |
| `lake-rustfs:UseConsole`       | Entrar en la consola del lago y ver sus buckets, no sus datos (`readonly` de RustFS) | `lake-rustfs:ConsoleUsers`, `lake-rustfs:Administrators` |
| `lake-rustfs:Administer`       | Administrar el almacenamiento del lago en su consola (la política `consoleAdmin` de RustFS) | `lake-rustfs:Administrators`                        |
| `observability:View`           | Abrir Monitorización y ver sus tableros, las reglas de alerta y a dónde llegan las alertas | `observability:Viewers`, `observability:Editors`, `observability:Administrators` |
| `observability:Edit`           | Además buscar en los registros y las métricas en Explorar, y silenciar alertas           | `observability:Editors`, `observability:Administrators` |
| `observability:Administer`     | Administrar Grafana                                                                     | `observability:Administrators`                          |

En Superset, **Ver resultados** hace de una persona lectora de los
dashboards; `quality:ViewOwnRecords`, `quality:ViewGroupOwners` y
`quality:ViewAllOwners`, lectora solo del dashboard de responsables;
quien solo tiene esas llega a ese dashboard al iniciar sesión. Lo que muestra Grafana está en
[Grafana](../stack/grafana/) y en [Logs y alertas](../logs-and-alerts/);
sus registros pueden citar un valor de los datos, así que da
Monitorización a personas que puedan ver los datos.

## Dos cosas para recordar

- **Desplegar necesita dos permisos.** **Aprobar reglas y mapeos** y
  **Administrar datasets** juntos; una política con solo **Editar reglas**
  guarda borradores que aprueba otra persona ([Llevar un cambio a
  main](../rules-to-main/#quién-puede-hacer-qué)).
- **Los valores necesitan su propio permiso.** Ninguna política lista,
  salvo `quality:Analyst` y `quality:Admin`, muestra los valores de las
  fuentes; a un custodio de datos que deba verlos, darle
  `quality:Steward` y `quality:Analyst` juntas.
