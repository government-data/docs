---
title: El orquestador y sus ejecutores de jobs
description: El operador que dispara las programaciones y sigue cada trabajo, y sus ejecutores de jobs, livianos, que envían a Trino el SQL firmado por el núcleo y reportan conteos.
sidebar:
  label: Orquestador y ejecutores de jobs
---

**Módulo:** `orchestrator`, que necesita solo el núcleo y ofrece la
capacidad "orquestación". Sus ejecutores de jobs están en el módulo
`engine-trino`, con [Trino](../trino/).

## Quién hace qué

Ejecutar un corte de calidad se reparte en tres papeles, cada uno con una
sola tarea:

| Parte             | Hace                                                                                       | Nunca hace                                  |
| ----------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------- |
| **El núcleo**     | Es dueño de las reglas y las programaciones, compila y firma cada sentencia, entrega los secretos de cada trabajo, registra los resultados | Ejecutar un trabajo o hablar con Trino |
| **El operador**   | Dispara las programaciones, lleva el estado de cada trabajo, reintenta con espera creciente, cuida que un solo trabajo escriba una tabla a la vez | Leer o cambiar una sentencia, ver un secreto |
| **Los ejecutores de jobs** | Toman un trabajo, traen sus sentencias firmadas, verifican la firma, envían cada sentencia a Trino, reportan conteos | Escribir SQL, guardar estado, leer valores |

El **operador** es el servicio del orquestador. Los **ejecutores de
jobs** son procesos livianos del orquestador, en el servidor principal
junto a él. No procesan datos: envían a Trino el SQL firmado y reportan.
Dos de ellos ejecutan trabajos en paralelo y, como no guardan estado, se
pueden agregar más sin tocar el resto.

El orquestador también corre y administra el **coordinador** de
[Trino](../trino/), en el servidor principal junto al operador, así sabe
cuándo Trino puede reiniciarse. Los workers de Trino, que hacen el
trabajo pesado de las consultas, corren en máquinas propias.

Por eso [Trino](../trino/), el motor de consultas, se administra desde el
orquestador: su módulo trae la configuración del coordinador (la memoria
de cada consulta y los grupos de recursos que separan los trabajos de los
dashboards) y su web muestra los tasks de motor Trino, con cada ejecución
y su **Registro**, que nombra la consulta en Trino y, si falló, lo que dijo
Trino.

## Su web

El orquestador tiene una web propia, en `/orchestrator/`, que se abre desde
el menú de aplicaciones como **Orquestador** quien tiene
`orchestrator:ViewFlows`. Las personas entran a través del núcleo, con la
misma cuenta, y la web sigue el idioma elegido allí. Tiene tres pantallas:

- **Flujos:** lo que corre el orquestador, por carpeta, con **Ejecutar
  ahora** y **Ver sus ejecuciones**.
- **Ejecuciones:** cada ejecución, de la más nueva a la más vieja, por
  flujo, estado y fecha; una ejecución muestra su progreso, sus conteos y
  su **Registro**, y se puede cancelar.
- **Importar:** carga los flujos que ya están en un clúster: muestra lo que
  encontró un ejecutor de jobs, puede pedirle una nueva búsqueda e importa
  los flujos elegidos, una vez confirmado lo que el motor señaló.

![La lista de tareas del orquestador: la tarea chains, de motor Trino, con sus ejecuciones exitosas y fallidas](../../../../../assets/guide/orchestrator/orch-list-es.webp)

![El detalle de la tarea chains: motor, carpeta, estado, tiempo máximo, el gráfico de sus últimas 50 ejecuciones y la última ejecución](../../../../../assets/guide/orchestrator/orch-flow-es.webp)

### Los procesos y tasks de Calidad

Calidad guarda su trabajo en el orquestador como un **proceso** (una
carpeta) por fuente, «Calidad · <fuente>», y «Calidad · plataforma» para
lo que no es de ninguna fuente. Dentro de cada proceso:

- un **task por tabla mapeada**, con el nombre de la tabla: sus cortes
  (lanzados a mano o por su programación), sus pruebas de reglas y sus
  tableros, cada ejecución con su historial y su registro;
- el task «listado de la fuente»: el catálogo, los listados y las páginas
  de registros de la fuente. La conversión de una fuente de archivos es un
  paso de cada corte, así que aparece en el task de la tabla.

«Calidad · plataforma» reúne la instalación de gold, el mantenimiento, el
avance de las campañas, el retiro de los datos de tablas borradas, la
consola y cualquier otro trabajo. Calidad los crea, renombra, mueve y
retira sola: una fuente o tabla nueva tiene su task en menos de un minuto;
una borrada queda deshabilitada con su historial (se borra solo si nunca
corrió). Estos tasks no se ejecutan a mano: Calidad inicia sus
ejecuciones.

Cada ejecución lleva **etiquetas** (tabla, corte, fuente, clase), que se
ven en la lista de ejecuciones y en la página de la ejecución; una
etiqueta abre las ejecuciones que la comparten (por ejemplo, todas las de
un corte). Una tabla cuyas reglas leen otras muestra **Espera a** con los
tasks de esas tablas: su corte del día empieza después del de ellas. En
Loki, las líneas del ejecutor llevan `flow` (el id del task) además de
`run`; las de Calidad nombran `dataset` y `cut`.

Quien ve el orquestador ve todos los procesos: el orquestador todavía no
filtra por los permisos por fuente de Calidad.

Lo que cada persona puede hacer allí sale de sus permisos
([Permisos](../../permissions/#las-aplicaciones-y-el-menú-de-aplicaciones)).
Los recursos de los servidores, memoria, disco y procesador, no se
muestran aquí: van en Monitorización, el [Grafana](../grafana/) de la
instalación.

## Un corte, paso a paso

1. El operador dispara el corte según su programación, o cuando alguien lo
   lanza.
2. El núcleo compila las sentencias a partir de las reglas de la línea
   principal del catálogo, las firma y registra el paquete.
3. Un ejecutor de jobs toma el trabajo y trae del núcleo el paquete y los secretos
   del trabajo. **Una sentencia que no esté en un paquete verificado nunca
   se ejecuta.**
4. El ejecutor de jobs envía cada sentencia a Trino con el token del
   trabajo, revisa que cada respuesta tenga la forma esperada (solo
   conteos) y registra su avance, así que
   un reintento sigue donde se detuvo.
5. El ejecutor de jobs le reporta al núcleo nombres, conteos, duraciones,
   los identificadores de las instantáneas del lago y la etapa que haya
   fallado. El corte corre como tres
   trabajos en cadena: extracción a bronze, derivación a silver,
   evaluación hacia gold.

Si un ejecutor de jobs se detiene, el préstamo de su trabajo vence y otro
ejecutor de jobs lo toma; antes se cancela la consulta del intento anterior, así que dos
intentos nunca escriben el mismo corte.

## Cómo se comunica con el resto

| Con             | Cómo                                                                          |
| --------------- | ----------------------------------------------------------------------------- |
| El núcleo       | HTTPS en la entrada interna de Traefik, con TLS mutuo                         |
| Las personas    | Su web y su API en `/orchestrator/` a través de [Traefik](../traefik/); inicio de sesión en el núcleo por OpenID Connect |
| Trino           | El protocolo de cliente de Trino, con un token que vale para un trabajo       |

Antes de una actualización, el núcleo le pregunta al orquestador cuánto
trabajo está corriendo y cuánto está por empezar, y la actualización lo
espera. Mientras Trino se reinicia, el operador retiene los trabajos que lo
necesitan y deja terminar los que corren.

## Dónde quedan sus datos

El operador guarda el estado, los préstamos y los intentos de los
trabajos. Los ejecutores de jobs no guardan nada.

## Instalar este módulo

Una instalación nueva ya lo tiene. Para agregarlo de nuevo:

```console
$ sudo systemctl stop government-data-agent
$ sudo qd module add orchestrator
$ sudo systemctl start government-data-agent
```

- **Requiere:** solo el núcleo.
- **Corre en:** solo el master. Sus ejecutores de jobs vienen con
  [Trino](../trino/), en el módulo `engine-trino`.
- **Lo requieren:** `engine-trino` y `quality` (capacidad
  `orchestration`). Quitarlo se rechaza mientras estén instalados, y
  mientras un módulo de motor esté registrado en él.

Orden, rechazos y cómo quitarlo: [Módulos](../../modules/).
