---
title: Calidad
description: El módulo de calidad de datos, escrito en Rust con una aplicación web en SolidJS, dueño de los objetos de calidad, que compila cada trabajo de calidad y guarda el catálogo de reglas.
sidebar:
  label: Calidad
---

**Módulo:** `quality`. Requiere el [núcleo](../core/), un motor de
consultas SQL ([Trino](../trino/)) y el [orquestador](../orchestrator/).

## Qué hace

Calidad es dueña de los objetos de negocio de la calidad de datos:
fuentes, datasets y sus mapeos, las reglas y su historial, las
programaciones, los cortes, las colas de remediación, los responsables
de los registros y sus campañas. Aparece en el menú de aplicaciones para quien puede ver sus
reglas, en `/quality/`.

![El diálogo Campañas: la campaña «Campaña inicial» en borrador, sus fechas y su meta](../../../../../assets/guide/quality/q-campaigns-es.webp)

![El diálogo Campañas, pestaña Asesores: las personas y su código de asesor, con Vincular, y el formulario de delegaciones (código, delegado, hasta, motivo)](../../../../../assets/guide/quality/q-advisors-es.webp)

## Responsables de los registros

Un **responsable** es quien responde por los datos de un registro: un
asesor por sus clientes, un oficial de crédito por sus créditos. Se leen de
un dataset por instalación, el **directorio de responsables**, cuyo mapeo
da los roles `owner_email` (el correo del responsable, que vincula a una
persona con su código), `owner_group` (su grupo: una oficina, una
sucursal) y `display_name`. Una persona queda vinculada por su correo en
cuanto se crea su cuenta (o cambia su correo), sin esperar el siguiente
corte del directorio, y otra vez tras cada corte. Un dataset cuyos registros tienen responsable se vincula al tablero de
responsables en sus reglas globales (`reglas_globales.yaml`):
`owners_dashboard` nombra una de sus `references`, el directorio leído
entero por su llave, y el campo de la tabla con el código del responsable
(texto; se agrupa como dimensión):

```yaml
references:
  asesores: { dataset: asesores, key: CodigoEscalaAsesor }
owners_dashboard:
  reference: asesores
  field: CodAsesor
```

Así cada responsable ve sus registros con errores, recibe las campañas y
aparece en el tablero de responsables. Las propiedades de la tabla en el
**Explorador** muestran el vínculo en **Tablero de responsables** (con la
palabra de la entidad): vinculado o no, el campo y la llave del
directorio, y qué parte de los registros del último corte tiene un
responsable que el directorio conoce. Quien puede editar las reglas de la
tabla lo cambia ahí (**Guardar**, **Desvincular**): el cambio es un
borrador de las reglas globales, aprobado al momento si esa persona puede
aprobar reglas; **Ver tablero** abre el tablero de responsables. Sin
directorio declarado, la sección lo dice y no se puede cambiar. Los mapeos
que aún marcan el código con el rol `owner` de antes se leen como el mismo
vínculo durante una versión (con aviso); el rol y `owners_dashboard` a la
vez se rechazan. Un solo nivel de supervisión: el responsable, el
supervisor de un grupo y un supervisor de todos.

El mapeo del directorio puede nombrar las palabras de la entidad para
responsables, grupos y registros en cada idioma, que reemplazan las de
siempre (responsable / grupo / registro, owner / group / record) en la web
de Calidad, los correos de las campañas, el tablero de responsables y los
textos de los permisos en **Configuración**:

```yaml
owners:
  labels:
    es: { owner: asesor, owners: asesores, group: oficina, groups: oficinas, record: cliente, records: clientes }
    en: { owner: advisor, owners: advisors, group: office, groups: offices, record: client, records: clients }
```

Una campaña nombra sus responsables como `owners: { kind: all }`,
`{ kind: group, group: … }` o `{ kind: list, codes: [...] }`. Los roles
`advisor`, `advisor_office`, `advisor_email` y el `advisors:` de una
campaña se leen todavía en esta versión, con un aviso; la siguiente los
rechaza.

**Escribe cada sentencia SQL** que ejecuta un trabajo de calidad. Cuando
toca un corte, compila las reglas de la línea principal del catálogo en
sentencias para Trino, firma el paquete con una llave propia y lo
registra. Nunca ejecuta un trabajo él mismo: el orquestador programa los
trabajos, y sus ejecutores de jobs verifican la firma y envían las
sentencias a Trino.

## Cómo está hecho

- El **servidor** está escrito en Rust, con la web del módulo, una
  aplicación de una sola página en SolidJS, en la misma imagen.
- Las personas entran por el inicio de sesión del núcleo: Traefik le
  pregunta al núcleo si la sesión es válida y pasa quién es; el módulo le
  pregunta al núcleo qué tiene esa persona, y registra lo que hace en el
  rastro de auditoría del núcleo.
- Sus permisos y políticas listas (`quality:Steward`, `quality:Analyst`,
  …) están en su manifiesto; ver [Permisos](../../permissions/).

## Cómo se comunica con el resto

| Con                     | Cómo                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------- |
| Las personas            | HTTPS a través de [Traefik](../traefik/), después del inicio de sesión del núcleo       |
| El núcleo               | Su API interna, con el cliente de máquina del módulo y el certificado de la máquina     |
| El orquestador          | Su API interna: el flujo del módulo, y la cadena de pasos de cada trabajo              |
| [PostgreSQL](../postgresql/) | SQL sobre TLS, en una base de datos propia                                         |
| [Dolt](../dolt/)        | El protocolo compatible con MySQL de Dolt sobre TLS, con un certificado de cliente      |

## Dónde quedan sus datos

- **PostgreSQL**: todos los objetos de negocio menos las reglas, y el
  índice de trabajos.
- **Dolt**: las reglas y los mapeos, con su historial.
- **Sus secretos**: la llave que sella las credenciales de las fuentes, la
  llave que firma los paquetes y las contraseñas de Dolt, como archivos
  junto al módulo.

Los tres se respaldan, y se verifica la copia, antes de cada
actualización.

## Instalar este módulo

Una instalación nueva ya lo tiene. Para agregarlo de nuevo:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add quality
$ sudo systemctl start government-data-agent
```

- **Requiere:** el núcleo, `sql-query` (de `engine-trino`, Trino) y
  `orchestration` (de `orchestrator`); a través de `engine-trino`, el lago
  y una máquina del lago aprobada. Las campañas necesitan además el correo
  configurado en **Configuración**, **Correo** (Calidad envía a través del
  núcleo: ni configuración en su manifiesto ni secreto SMTP propio).
- **Corre en:** solo el master (su servidor y Dolt).
- **Provee:** `quality-results`: las tablas que escribe en el lago y sus
  acciones (`quality:ViewResults` y las de los responsables).
- **Lo requiere:** Análisis (`bi-superset`), por `quality-results`: se
  instala después de Calidad, `qd module add bi-superset` se rechaza sin
  ella y Calidad no se puede quitar mientras Análisis esté instalado.

Orden, rechazos y cómo quitarlo: [Módulos](../../modules/).
