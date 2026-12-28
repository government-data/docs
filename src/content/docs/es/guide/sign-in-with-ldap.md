---
title: "Tareas: entrar con el directorio de la empresa (LDAP / Active Directory)"
description: "Cómo conectar la plataforma al directorio de la organización para que las personas entren con su cuenta de trabajo: los campos de LDAP / Active Directory, la CA del directorio, los grupos de administradores, los grupos del directorio en los grupos de la plataforma, qué pasa cuando algo cambia en el directorio y los mensajes."
sidebar:
  label: Entrar con el directorio (LDAP)
  order: 2.96
---

**Quién lo hace:** un administrador: una cuenta con el rol
**Administrador**, o una con la política `administrator`. Pedir al
equipo del directorio los datos de la conexión y una cuenta de servicio.
**Al terminar**, las personas entran con el correo y la contraseña de su
cuenta de trabajo, la plataforma les da el rol y las políticas que
correspondan a sus grupos del directorio, y las cuentas locales siguen
funcionando.

El directorio es el de la organización, por LDAP (protocolo ligero de
acceso a directorios), como Active Directory. Allí cada cuenta y cada
grupo se nombra por su DN (nombre distintivo), su nombre completo, como
`CN=QD-Stewards,OU=Grupos,DC=empresa,DC=local`.

## Cómo decide quién entra

Cuando alguien escribe su correo y su contraseña en **Iniciar sesión**:

1. Si ese correo tiene una cuenta local activa, entra solo con la
   contraseña local; el directorio no se consulta.
2. Si no, la plataforma busca a la persona en el directorio con la cuenta
   de servicio y el **Filtro de usuario**, y el directorio verifica la
   contraseña.
3. Con la contraseña correcta, la plataforma lee los grupos de la
   persona: aquellos de los que es miembro directo y, en Active Directory,
   también los grupos que los contienen (grupos anidados) que estén bajo la
   **Base de búsqueda (DN)**.
4. Si uno de esos grupos está en **Grupos de administradores**, entra como
   **Administrador**. Si no, entra como **Usuario** solo si uno de sus
   grupos está en los **Grupos del directorio** de un grupo de la
   plataforma, y recibe las políticas de ese grupo. Si no, no entra, y la
   pantalla de inicio de sesión le dice por qué.

La primera vez se crea su cuenta en la plataforma; en cada inicio de
sesión el directorio pone su nombre, su rol y sus grupos.

## Para conectar el directorio

1. En **Configuración** (el menú de arriba a la derecha), elegir **LDAP /
   Active Directory**.
2. Marcar **Permitir iniciar sesión con cuentas del directorio**.
3. En **Conexión**:
   - **URL del servidor**: el controlador de dominio, con `ldaps://`
     (puerto 636), que cifra la conexión, o con `ldap://` (puerto 389) y
     **StartTLS (solo ldap://)** marcado. Con varios controladores, usar el
     nombre DNS del dominio.
   - **CA del directorio (PEM)**: el certificado de la CA que firmó el del
     controlador, normalmente la CA interna de la organización, en texto
     PEM (Base-64). Con una CA aquí, la plataforma confía solo en ella para
     esa conexión; vacío, confía en las CA del sistema.
   - **No verificar el certificado (solo pruebas)** acepta cualquier
     certificado, incluso uno falso: alguien en la red podría leer las
     contraseñas. No lo marques en producción.
   - **Tiempo de espera (segundos)**: cuánto se espera al directorio en
     cada operación (conectar, buscar, verificar), de 1 a 120; 5 suele
     bastar.
4. En **Cuenta de servicio**, escribir el **DN de la cuenta** y la
   **Contraseña** de una cuenta que pueda leer el directorio; basta un
   usuario sin privilegios. La contraseña se guarda cifrada y no se vuelve
   a mostrar; si la dejas vacía se conserva la guardada. Si vence, nadie
   del directorio puede entrar: pedir que no expire.
5. En **Usuarios y grupos**:
   - **Base de búsqueda (DN)**: desde dónde se busca a las personas, con
     sus subcarpetas. La raíz del dominio encuentra a todos; una OU acota
     la búsqueda. Los grupos anidados cuentan solo bajo esta base.
   - **Filtro de usuario**: cómo se encuentra a quien entra. `{login}` se
     reemplaza por lo que la persona escribe en el campo de correo, y el
     filtro debe encontrar exactamente una entrada. El que trae busca un
     usuario de Active Directory por su UPN o por su `mail`. Para exigir un
     grupo, agregar `(memberOf=<DN del grupo>)`.
   - **Grupos de administradores**: los DN de los grupos cuyos miembros
     son **Administrador** aquí, uno por línea. Copiar cada DN tal como lo
     muestra **Probar** (abajo).
6. Elegir **Guardar**.

**Se debería ver** _Guardado. El inicio de sesión LDAP ya usa esta
configuración._ y, arriba, quién la guardó y cuándo.

![La página LDAP / Active Directory: el inicio de sesión con el directorio permitido; la conexión ldaps://10.80.0.1:636 con la CA del directorio pegada y la verificación del certificado activa; la cuenta de servicio con su contraseña guardada; la base de búsqueda, el filtro de usuario y el grupo de administradores](../../../../assets/guide/platform/ldap-settings-es.webp)

La nota bajo **Grupos de administradores** recuerda que los demás entran
si están en un grupo enlazado en **Usuarios y acceso** (ver abajo). Si la
instalación trae el directorio
configurado en las variables de entorno del servidor, la página lo dice;
**Volver a las variables de entorno** olvida lo guardado aquí.

## Para probar la conexión antes de guardar

**Probar la conexión**, bajo el formulario, usa lo que está escrito aunque
no esté guardado. Se conecta con la cuenta de servicio y, si se escribe el
correo de una persona, la busca. No verifica ninguna contraseña.

1. Escribir el correo de un colaborador (o dejarlo vacío para probar solo la
   cuenta de servicio).
2. Elegir **Probar**.

**Se debería ver** _Conexión correcta. Usuario encontrado._, con su **DN**,
su **Correo**, su **Nombre**, si es **Administrador** (_Sí_, o _No (entra
si está en un grupo enlazado en Usuarios y acceso)_) y sus grupos. Bajo
**Grupos (directos y anidados)** salen también los grupos que la
contienen:
en la imagen, la persona es miembro de `QD-Anidado`, que está dentro de
`QD-Stewards`. Sin correo, el mensaje es _Conexión y cuenta de servicio
correctas._

![Probar la conexión con fabio@confiar.test: conexión correcta y usuario encontrado, con su DN, correo, nombre, que no es administrador y sus grupos QD-Anidado y QD-Stewards](../../../../assets/guide/platform/ldap-test-es.webp)

## Para que entren personas que no son administradores

Los grupos del directorio se enlazan a grupos de la plataforma, que dan
las políticas ([grupos](../manage-access/#para-dar-políticas-a-varias-personas-grupos)).

1. En **Configuración**, elegir **Usuarios y acceso** y la pestaña
   **Grupos**.
2. Elegir **Nuevo grupo**, o **Editar** en uno que exista.
3. En **Grupos del directorio**, escribir el DN de cada grupo del
   directorio cuyos miembros entran a este grupo, uno por línea, tal como
   lo muestra **Probar**. No distingue mayúsculas.
4. Marcar las **Políticas** que da el grupo y elegir **Guardar**.

**Se debería ver** el grupo en la lista con el DN bajo su nombre. Cada
persona del directorio que entra aparece en **Personas** con la marca
**LDAP**.

![La pestaña Grupos: el grupo stewards, enlazado al grupo del directorio QD-Stewards, con tres personas que llegaron del directorio (marca LDAP), la política quality:Steward y los botones En el directorio, Editar y Eliminar](../../../../assets/guide/platform/ldap-groups-es.webp)

Para ver quién del directorio está en el grupo, entre o no a la
plataforma, elegir **En el directorio** en su fila. La lista se lee del
directorio en ese momento, con los miembros de los grupos anidados, y dice
de cada persona **Ya entró** o **Aún no ha entrado**.

![El diálogo «stewards en el directorio»: 4 personas en el directorio, una aún no ha entrado; Carla, Fabio y Hugo ya entraron, Gina aún no](../../../../assets/guide/platform/ldap-dir-es.webp)

## Las cuentas del directorio

En **Usuarios y acceso**, pestaña **Usuarios**, una cuenta del directorio
tiene el estado **Directorio (LDAP)** y, en **Acceso**, los grupos de la
plataforma por los que entró. Su nombre y su rol los pone el directorio:
**Editar** no los cambia. Se puede **Eliminar**; si la persona vuelve a
entrar, la cuenta se crea de nuevo.

![La pestaña Usuarios: el administrador local y tres cuentas con estado Directorio (LDAP), rol Usuario y acceso por el grupo stewards](../../../../assets/guide/platform/ldap-users-es.webp)

- **Una invitación pendiente.** Si a ese correo se le envió una
  invitación que aún no se activó, la primera vez que la persona entra con
  el directorio toma esa cuenta, con sus políticas y grupos; el enlace de
  activación deja de servir.
- **Una cuenta local activa.** Un correo que ya tiene cuenta local con
  contraseña sigue entrando con la contraseña local, nunca con la del
  directorio. Si escribe la del directorio, recibe **Correo o contraseña
  incorrectos.**
- **Intentos fallidos.** Una cuenta del directorio se bloquea por intentos
  fallidos como una local.

## Cuando algo cambia en el directorio

Cada 5 minutos la plataforma vuelve a leer en el directorio a cada persona
con una sesión abierta:

- Si ya no está, está deshabilitada o vencida, o ya no tiene un grupo que
  le dé acceso, sus sesiones se cierran.
- Si entró o salió de un grupo de administradores, o cambiaron sus grupos,
  su rol y sus grupos se actualizan en sus sesiones abiertas.
- Si el directorio no responde, no cambia nada: una caída no saca a nadie.

Quien da soporte a la instalación puede cambiar ese intervalo con
`DIRECTORY_RECHECK_SECS` (en segundos; 0 lo apaga). Apagar **Permitir
iniciar sesión con cuentas del directorio** deja entrar solo a las cuentas
locales, pero no cierra las sesiones ya abiertas.

## Mensajes que pueden aparecer

Cuando el directorio rechaza a alguien que escribió la contraseña
correcta, la pantalla de inicio de sesión dice por qué:

![La pantalla Iniciar sesión con el mensaje «La cuenta está deshabilitada en el directorio. Pedir a TI que la habilite.»](../../../../assets/guide/platform/ldap-refused-es.webp)

![La pantalla Iniciar sesión con el mensaje «La cuenta no tiene acceso a Government Data. Pedir acceso a un administrador.»](../../../../assets/guide/platform/ldap-noaccess-es.webp)

| Lo que se ve                                                                                    | Qué significa y qué hacer                                                                                                                                             |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **La cuenta está deshabilitada en el directorio. Pedir a TI que la habilite.**                 | La cuenta está deshabilitada en el directorio: la habilita el equipo del directorio.                                                                                  |
| **La cuenta del directorio venció. Pedir a TI que la renueve.**                                | La cuenta tiene fecha de vencimiento y ya pasó.                                                                                                                       |
| **Hay que cambiar la contraseña antes de entrar: …**                                            | El directorio exige un cambio de contraseña (o la contraseña venció): la persona la cambia en Windows y vuelve a intentarlo.                                          |
| **El directorio no permite entrar a esta hora o desde aquí. …**                               | El directorio limita sus horas o sus equipos de inicio de sesión.                                                                                                     |
| **La cuenta no tiene acceso a Government Data. …**                                            | Ninguno de sus grupos está en **Grupos de administradores** ni en los **Grupos del directorio** de un grupo: agregar el grupo que corresponda.                          |
| **Correo o contraseña incorrectos.**                                                          | La contraseña está errada, la cuenta está bloqueada en el directorio, el filtro no la encuentra o encuentra más de una entrada, o el correo es de una cuenta local.    |
| **El directorio no responde. Intentar más tarde.**                                           | La plataforma no llega al directorio en el **Tiempo de espera**: revisar la **URL del servidor**, la CA y la red.                                                      |
| **Conexión correcta, pero el filtro no encontró a ese usuario.**, al probar                   | Revisar el **Filtro de usuario** y la **Base de búsqueda (DN)**.                                                                                                       |
| **El inicio de sesión con el directorio está apagado (Configuración → LDAP).**, en **En el directorio** | Permite antes el inicio de sesión con el directorio.                                                                                                         |
| **No se pudo consultar el directorio.**, en **En el directorio**                              | El directorio no respondió a la consulta: revisar la conexión con **Probar**.                                                                                          |
| **El nombre y el rol de esta cuenta los pone el directorio (LDAP).**                          | Una cuenta del directorio: cambiarlos en el directorio.                                                                                                                |

Cada rechazo por el directorio queda en el registro del servidor como una
advertencia: _the directory refused a sign-in with the right password_,
con el DN y el motivo, o _directory user has no mapped group; refused_,
también con el DN y el motivo (`directory_no_access`). Cómo buscarlos en Grafana está en [Logs y
alertas](../logs-and-alerts/).

## A dónde ir después

- [Entrar con un proveedor externo (OAuth2 / OIDC)](../sign-in-with-oidc/):
  un botón **Continuar con …** en la pantalla de inicio de sesión.
- [Administrar usuarios y accesos](../manage-access/): los grupos y las
  políticas que reciben las personas del directorio.
- [Correo, inicio de sesión y
  actualizaciones](../administer-the-installation/): el resto de la
  configuración.
