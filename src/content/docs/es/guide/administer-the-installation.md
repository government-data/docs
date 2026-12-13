---
title: "Tareas: correo, inicio de sesión y actualizaciones"
description: "El resto de Configuración para quien administra la instalación: el correo saliente, entrar con el directorio de la empresa o con un proveedor externo, las actualizaciones y añadir y aprobar una máquina."
sidebar:
  label: Correo, inicio de sesión y actualizaciones
  order: 2.95
---

**Quién lo hace:** un administrador: una cuenta con el rol
**Administrador**, o una con la política `administrator`. Cada tarjeta de
**Configuración** (el menú de arriba a la derecha) aparece solo para quien
puede usarla. Las cuentas, los grupos y las políticas están en [Administrar
usuarios y accesos](../manage-access/).

![La página Configuración: tarjetas de Mi cuenta, Usuarios y acceso, Actualizaciones, Máquinas, Lago, Auditoría, LDAP / Active Directory, Correo saliente, OAuth2 / OIDC y Plataforma](../../../../assets/guide/platform/settings-es.webp)

## Para configurar el correo saliente

La plataforma envía por correo los enlaces que activan cuentas y recuperan
contraseñas, y sus avisos. La instalación no trae servidor de correo
propio: usa el de tu organización. Sin él no se puede crear ninguna cuenta.

1. En **Configuración**, elige **Correo saliente**. La tarjeta dice **Sin
   configurar** hasta que se configura.
2. Activa **Enviar correo** y elige el **Proveedor de correo**: **Office
   365 (Microsoft Graph)** o **Servidor SMTP**, el protocolo estándar de
   correo.
3. Llena los campos; cada uno trae su ayuda.
4. En **Enviar un correo de prueba**, elige **Enviar prueba**: usa lo que
   está en el formulario, aunque no esté guardado.
5. Elige **Guardar**.

**Deberías ver** _Guardado. El correo saliente está activo._, la tarjeta
diciendo **Activo** y el correo de prueba en tu bandeja. En **Recuperar
contraseña**, **El enlace vence en (minutos)** fija cuánto sirve un enlace
de recuperación, de 5 minutos a un día. Con el correo apagado, la plataforma
no envía nada, no se pueden crear cuentas y **¿Olvidaste tu contraseña?**
dice que la recuperación no está disponible.

## Para que se entre con el directorio de la empresa

Las personas pueden entrar con la cuenta que usan en el trabajo, mediante
el directorio de la organización, por LDAP (protocolo ligero de acceso a
directorios), como Active Directory. Las cuentas locales siguen
funcionando. El directorio nombra cada cuenta y cada grupo por su DN
(nombre distintivo), su nombre completo allí.

1. En **Configuración**, elige **LDAP / Active Directory**.
2. Marca **Permitir iniciar sesión con cuentas del directorio**.
3. En **Conexión**, escribe la **URL del servidor**; en **Cuenta de
   servicio**, el **DN de la cuenta** y la **Contraseña** de una cuenta que
   pueda leer el directorio; en **Usuarios y grupos**, la **Base de
   búsqueda (DN)** y el **Filtro de usuario**. Cada campo trae su ayuda;
   pídele los valores al administrador del directorio.
4. En **Grupos de administradores**, escribe los grupos del directorio
   cuyos miembros son Administradores aquí, uno por línea.
5. En **Probar la conexión**, escribe el correo de un colaborador y elige
   **Probar**: muestra su **Correo**, su **Nombre**, si es
   **Administrador** y sus **Grupos directos**, sin revisar ninguna
   contraseña.
6. Elige **Guardar**.

**Deberías ver** _Guardado. El inicio de sesión LDAP ya usa esta
configuración._

Quién puede entrar entonces con el directorio:

- Los miembros de un grupo de **Grupos de administradores**, como
  Administradores.
- Los miembros de un grupo del directorio que esté en los **Grupos del
  directorio** de un grupo
  ([grupos](../manage-access/#para-dar-políticas-a-varias-personas-grupos)),
  como usuarios con las políticas de ese grupo. Copia el DN de cada grupo
  tal como lo muestra **Probar** en **Grupos directos**; los grupos dentro
  de otros grupos no cuentan.
- Nadie más: reciben **Correo o contraseña incorrectos.**, como con una
  contraseña errada.

La nota bajo **Grupos de administradores** todavía dice que solo los
administradores entran con el directorio: los **Grupos del directorio** de
los grupos dejan entrar a otras personas también. Una cuenta del directorio
aparece como **Directorio (LDAP)** en **Usuarios**; el directorio pone su
nombre y su rol en cada inicio de sesión. Un correo que ya tiene cuenta
local sigue entrando con su contraseña local.

## Para que se entre con Microsoft, Google u otro proveedor

Un botón **Continuar con …** en la pantalla de inicio de sesión puede
llevar a un proveedor externo que hable OIDC (OpenID Connect).

1. En **Configuración**, elige **OAuth2 / OIDC**.
2. En **Agregar proveedor**, elige **+ Microsoft Entra ID** (antes escribe
   en la casilla el id del tenant de tu organización), **+ Google** u
   **+ Otro proveedor OIDC**.
3. Copia la **URL de retorno (regístrala en el proveedor)** en la
   configuración de la aplicación en el proveedor, y copia de allá el **Id
   de cliente** y el **Secreto de cliente**.
4. Para otro proveedor, escribe su **Emisor (issuer)** y elige **Descubrir
   endpoints**.
5. Elige **Guardar proveedores**.

**Deberías ver** _Guardado. 1 proveedor activo en el inicio de sesión._ y,
en **Iniciar sesión**, un botón **Continuar con …**. Una persona entra solo
si ya tiene una cuenta con ese correo (cuando el proveedor lo da por
verificado), o después de vincular el proveedor en **Configuración**, **Mi
cuenta**, **Cuentas vinculadas**, **Vincular**.

## Para instalar actualizaciones

En **Configuración**, elige **Actualizaciones**: la **Versión instalada**,
su **Estado**, la **Versión nueva** si la hay con sus **Novedades**, y el
**Historial**. Antes de instalar, la plataforma espera a que terminen las
ejecuciones, respalda su base de datos y, si la versión nueva no arranca,
vuelve sola a la anterior. Solo reinicia las partes que cambiaron; si la
versión cambia una parte que corre en una máquina unida (el lago, un
trabajador de Trino), no se da por instalada hasta que esa máquina la
corre sana, y si no lo logra vuelve atrás también ahí. Mientras reinicia
una parte, esa parte no responde. Una versión que sube PostgreSQL a una
versión mayor nueva detiene todo mientras el agente mueve los datos y los
revisa, minutos por gigabyte (ver [Una versión mayor nueva de
PostgreSQL](../stack/agent/#una-versión-mayor-nueva-de-postgresql)). Si
**Actualizaciones** dice _Falló y no pudo volver atrás_, la plataforma
queda detenida: avisa a quien da soporte a tu instalación, que corrige la
causa y corre [`qd restore`](../stack/agent/#qd-restore-respaldo) en el
servidor.

![La página Actualizaciones: la versión instalada 1.4.18 con soporte, el origen de las versiones, cuándo se actualiza (con aprobación) y el historial con actualizaciones hechas, preparaciones fallidas y vueltas a la versión anterior](../../../../assets/guide/install/updates-es.webp)

Cuando quien publica **retiró** la versión instalada, o terminó su
**soporte**, **Actualizaciones** lo dice en **Soporte**, con el motivo y la
versión a la que actualizar, y un aviso sobre todas las pantallas lo
recuerda a los administradores; actualiza cuanto antes. Una versión marcada
**urgente** se instala sola sin esperar la ventana en modo **Automática**;
en modo **Con aprobación** o **Manual**, instálala tú (ver [Versiones
retiradas, sin soporte y
urgentes](../stack/agent/#versiones-retiradas-sin-soporte-y-urgentes)).

- **Ahora:** elige **Actualizar ahora**, lee el diálogo y elige
  **Actualizar**. **Deberías ver** _Pedido enviado: empieza en menos de un
  minuto_, y el avance en todas las pantallas.
- **Cuándo se actualiza:** elige **Con aprobación** (cada versión espera a
  **Actualizar ahora**), **Automática** (se instala sola los **Días**
  elegidos, entre **Desde** y **Hasta**, cuando no hay ejecuciones en curso)
  o **Manual** (se instala en el servidor), fija **Esperar a que terminen
  las ejecuciones hasta (min)** y elige **Guardar**. **Deberías ver**
  _Política guardada_.

## Para añadir una máquina

En **Configuración**, **Máquinas**, elige **Añadir una máquina** y escoge
el **Rol**. La lista tiene los roles que declaran los módulos instalados,
como **lake** (el servidor del lago, del módulo del lago) y
**trino-worker** (un worker de Trino, del módulo de consulta); sin ninguno
de esos módulos instalado está vacía y aún no hay nada que unir. Los
servidores de un pool del lago se añaden en **Configuración**, **Lago**
([Capacidad](../lake/capacity/#para-añadir-un-pool)). Elige **Obtener el comando**. **Deberías ver** el comando con
**Copiar**, y hasta cuándo sirve: una hora, una vez. Se muestra solo esta
vez; cópialo antes de **Ya lo copié, cerrar**, o pide uno nuevo. Quien da
soporte a tu instalación lo ejecuta como root en el servidor nuevo, que
luego aparece en la lista **Pendiente de aprobación**. Cuando no hay
comando de instalación para el rol, recibes solo el token, y el panel dice
por qué.

El comando también prepara la máquina para enviar sus métricas al servidor
de observabilidad de tu instalación, que Grafana muestra. Busca la dirección
de ese servidor en el DNS al ejecutarse: si no la encuentra se detiene sin
cambiar nada, y si la dirección cambia después, pide un comando nuevo y
ejecútalo otra vez.

## El lago

**Configuración**, **Lago** muestra el estado del lago, sus copias (una
réplica sobre DRBD) y sus pools. **No hay llaves que pegar**: la plataforma
crea ella misma las llaves del lago y nunca las muestra. Qué significa cada
tarjeta, cómo añadir una réplica, cambiar el lago, quitar una máquina,
crecer el disco o añadir un pool, y qué hacer cuando el lago falla: la
sección [Lago](../lake/), en especial [Las copias del lago](../lake/copies/),
[Capacidad](../lake/capacity/) y [Lagos antiguos](../lake/older-lakes/) (la
replicación por buckets de un lago sin DRBD).

## Para aprobar una máquina

Las máquinas que hacen el trabajo pesado se unen a la instalación desde su
propio servidor, que monta quien da soporte a tu instalación con el comando
de arriba. En **Configuración**, **Máquinas** las lista. Una nueva aparece **Pendiente de
aprobación** y no recibe trabajo hasta que eliges **Aprobar**. Una vez aprobada, la
máquina recibe los archivos de su rol desde su módulo y arranca por sí sola
los servicios de su rol, en más o menos un minuto. **Vaciar**
deja que una termine lo que tiene sin recibir nada nuevo; **Retirar** la
saca para siempre, después de confirmar.

![La página Máquinas: cada máquina con su rol (app, lake-replica, trino-worker, updater), su estado (Aprobada o Retirada) y hasta cuándo vale su certificado, con Vaciar y Retirar](../../../../assets/guide/install/machines-es.webp)

## Problemas

| Lo que ves                                                                                                   | Qué significa y qué hacer                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| No hay tarjeta de correo, directorio o inicio de sesión externo en **Configuración**                         | Tus políticas no permiten configurarlos.                                                                                                                     |
| **Conexión correcta, pero el filtro no encontró a ese usuario.**                                             | Revisa el **Filtro de usuario** y la **Base de búsqueda (DN)**.                                                                                              |
| Un colaborador del directorio recibe **Correo o contraseña incorrectos.** con la contraseña correcta         | Ninguno de sus grupos directos está en **Grupos de administradores** ni en los **Grupos del directorio** de un grupo.                                        |
| **El directorio no responde. Inténtalo más tarde.**, en **Iniciar sesión**                                   | La plataforma no llega al directorio: revisa la **URL del servidor** y la red.                                                                                |
| **No se pudo entrar con el proveedor. …**                                                                    | Casi siempre ninguna cuenta tiene ese correo: la persona entra con contraseña y vincula el proveedor.                                                        |
| **Actualizaciones** dice **Sin servicio** o **No responde**                                                  | El servicio de actualizaciones del servidor no está corriendo. Avísale a quien da soporte a tu instalación.                                                  |
| **Actualizaciones** dice **Esta instalación no se actualiza desde aquí …**                                   | Se actualiza de otra forma: pregúntale a quien da soporte a tu instalación.                                                                                  |
| **Esta instalación aún no tiene autoridad de certificación: ninguna máquina puede unirse.**, en **Máquinas** | Todavía no se pueden unir máquinas. Pregúntale a quien da soporte a tu instalación.                                                                          |
| **El lago aún no puede recibir un pool …**, en **Añadir un pool**                                            | La primera máquina del lago se unió con un disco. Un lago de un disco solo crece copiándolo a un lago nuevo: pregúntale a quien da soporte a tu instalación. |
| **Esta máquina es un nodo de un pool que sigue en el lago …**, en **Retirar**                                | Saca primero su pool: retira sus datos y quítalo del lago, en **Configuración**, **Lago**.                                                                   |
| **El lago lo rechazó: …**, bajo **Los pools del lago**                                                       | El lago dijo por qué: por ejemplo, el pool ya se está retirando, o a los otros pools les falta espacio.                                                      |
| **No se pudo llegar a …**, bajo **La réplica**                                                               | La plataforma no llega al servidor de la réplica. Avísale a quien da soporte a tu instalación lo que dice.                                                    |
| **Hay más de una réplica aprobada …**, bajo **La réplica**                                                   | Retira en **Máquinas** las máquinas que no son la réplica.                                                                                                   |
| **El lago principal rechaza el usuario administrador de su adaptador …**, bajo **El lago principal** | Las llaves del lago y el adaptador no coinciden. Avísale a quien da soporte a tu instalación lo que dice. |
| **No se pudo llegar al lago principal …**, bajo **El lago principal**                                        | La plataforma no llega al lago. Avísale a quien da soporte a tu instalación lo que dice.                                                                      |
| **Esta instalación no llega a ningún lago …**, bajo **El lago principal**                                    | Avísale a quien da soporte a tu instalación.                                                                                                                 |
| **Falló en …**, bajo **La replicación**                                                                      | El paso nombrado fue rechazado o no se alcanzó. Se vuelve a intentar cada hora; si sigue, avisa a quien da soporte a tu instalación lo que dice.             |

## A dónde ir después

- [Administrar usuarios y accesos](../manage-access/) y [Datos personales y
  el rastro de auditoría](../personal-data-and-audit/).
- [Primeros pasos: administrador](../start-admin/): instalar el producto.
