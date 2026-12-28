---
title: "Tareas: entrar con un proveedor externo (OAuth2 / OIDC)"
description: "Cómo poner en la pantalla de inicio de sesión un botón «Continuar con …» que lleva a Microsoft Entra ID, Google u otro proveedor OpenID Connect: los campos de OAuth2 / OIDC, la URL de retorno que se registra en el proveedor, cómo se encuentra la cuenta de cada persona, las cuentas vinculadas y los mensajes."
sidebar:
  label: Entrar con un proveedor externo (OIDC)
  order: 2.97
---

**Quién lo hace:** un administrador: una cuenta con el rol
**Administrador**, o una con la política `administrator`. Se necesita poder
registrar una aplicación en el proveedor, o pedírselo a quien lo
administra. **Al terminar**, la pantalla de inicio de sesión tiene un botón
**Continuar con …** por proveedor, y quien ya tiene una cuenta en la
plataforma entra con su cuenta de ese proveedor.

## Qué proveedores sirven

Cualquiera que hable OpenID Connect (OIDC), el protocolo de inicio de
sesión construido sobre OAuth 2.0, y publique su documento de
descubrimiento (`<emisor>/.well-known/openid-configuration`) con los
endpoints de autorización, de token y de userinfo. La plataforma usa el
flujo de código de autorización con PKCE y envía el secreto de cliente en
el cuerpo de la petición de token. La configuración trae atajos para
**Microsoft Entra ID** y **Google**; **Otro proveedor OIDC** sirve para los
demás, como Keycloak, Okta o el que tenga la organización. Un proveedor
solo OAuth2, sin OIDC, no sirve.

La plataforma revisa el token de identidad (ID token) que devuelve el
proveedor: su firma contra las claves que el proveedor publica (el JWKS del
`jwks_uri` de su documento de descubrimiento), y su emisor (`iss`), su
audiencia (`aud`), su vencimiento (`exp`) y el `nonce` del inicio de
sesión. Por eso el proveedor debe publicar `jwks_uri` en su documento de
descubrimiento y firmar sus tokens con RS*, PS*, ES* o EdDSA; uno que firma
con HS* (un secreto compartido) o que no firma (`none`) se rechaza.

## Cómo se encuentra la cuenta de cada persona

El proveedor no crea cuentas en la plataforma: solo deja entrar a quien ya
tiene una. Al volver del proveedor:

1. Si esa cuenta del proveedor ya está vinculada a una cuenta de la
   plataforma, entra con ella.
2. Si no, y el proveedor dice que el correo que da está verificado (o el
   proveedor tiene marcado **Confiar en el correo del proveedor**), la
   plataforma busca una cuenta con ese correo, la vincula y entra.
3. Si el correo no está verificado, no entra, la tenga una cuenta o no: la
   pantalla de inicio de sesión dice que el proveedor no confirma el
   correo. Si está verificado y ninguna cuenta lo tiene, dice que no hay
   un usuario con ese correo.

La cuenta encontrada tiene que poder usarse, como con contraseña:

- **Bloqueada por intentos fallidos**: la persona no entra, esté la cuenta
  vinculada o encontrada por correo, y no se vincula nada. La pantalla
  dice que la cuenta está bloqueada y por cuántos minutos más.
- Una entrada con el proveedor que sale bien borra los intentos fallidos,
  como una entrada con contraseña.
- **Invitación aún sin activar**: la primera entrada con un proveedor que
  verifica ese mismo correo la toma: la misma cuenta, ya activa y
  vinculada al proveedor; los enlaces de activación de la invitación dejan
  de servir. Si el proveedor no verifica el correo, o da otro, la persona
  no entra: la pantalla dice que la invitación no está activada.

La pantalla dice estos motivos solo a quien acaba de entrar en el
proveedor, para una cuenta vinculada a él o un correo que el proveedor
confirma: como el directorio, que dice por qué rechaza a alguien solo
tras una contraseña correcta, no le cuenta a nadie más si una cuenta
existe. Lo demás (pasaron más de 10 minutos, el token del proveedor no
pasó la revisión) muestra el mensaje general.

La persona entra con el rol, las políticas y los grupos de su cuenta en la
plataforma; el proveedor no los cambia. Sirve para cuentas locales y para
cuentas del directorio ([entrar con el
directorio](../sign-in-with-ldap/)): estas siguen revisándose en el
directorio cada 5 minutos. La foto que da el proveedor pasa a ser la foto
del perfil, salvo que la persona haya subido una propia.

## Para agregar un proveedor

1. En **Configuración** (el menú de arriba a la derecha), elegir **OAuth2 /
   OIDC**.
2. En **Agregar proveedor**, elegir:
   - **+ Microsoft Entra ID**, después de escribir en la casilla el **Id del
     tenant de Entra ID** de la organización. La plataforma llena el emisor
     `https://login.microsoftonline.com/<tenant>/v2.0` y marcar **Confiar en
     el correo del proveedor**, porque Entra ID no dice si el correo está
     verificado y el tenant de la empresa solo entrega sus propios correos.
     Con un tenant compartido (`common`, `organizations`, `consumers`) queda
     desmarcado.
   - **+ Google**: la plataforma llena el emisor `https://accounts.google.com`.
   - **+ Otro proveedor OIDC**: dejar el emisor vacío.
3. Revisar el **Id**: minúsculas, números y guiones. Va en la URL de retorno
   y es el texto del botón: el id `google` da **Continuar con Google**. Si
   lo cambias después, hay que cambiar la URL de retorno en el proveedor.
4. Copiar la **URL de retorno (regístrala en el proveedor)** con **Copiar**
   y registrarla en la aplicación del proveedor (abajo). Tiene la forma
   `https://<la instalación>/api/auth/oauth/<id>/callback`.
5. Copia del proveedor el **Id de cliente** y el **Secreto de cliente**.
   El secreto se guarda cifrado y no se vuelve a mostrar; si lo dejas vacío
   se conserva el guardado. Cuando vence en el proveedor, el botón deja de
   funcionar.
6. Escribir el **Emisor (issuer)** si falta y elegir **Descubrir endpoints**:
   llena **Autorización**, **Token** y **Userinfo**, que se ven en
   **Endpoints y alcances**. Ahí están también los **Alcances (scopes)**,
   separados por espacios; con `openid email profile`, que trae, basta.
7. Dejar marcada la casilla con el id del proveedor (apagada, el botón no
   aparece) y elegir **Guardar proveedores**.

**Se debería ver** _Guardado. 1 proveedor activo en el inicio de sesión._ Al
guardar se exigen, para cada proveedor marcado, el id de cliente, el
secreto y las cuatro URL http(s).

![La página Inicio de sesión OAuth2 / OIDC: Agregar proveedor con el id del tenant y los botones Microsoft Entra ID, Google y Otro proveedor OIDC; un proveedor de prueba «dex» activo con su id, la URL de retorno y Copiar, el id de cliente, el secreto guardado, el emisor con Descubrir endpoints, Confiar en el correo del proveedor desmarcado y Endpoints y alcances; abajo, Guardar proveedores](../../../../assets/guide/platform/oidc-settings-es.webp)

**Quitar** saca un proveedor de la lista; se va al guardar. Si la
instalación trae proveedores en las variables de entorno del servidor, la
página lo dice, y **Volver a las variables de entorno** olvida lo guardado
aquí.

## En el proveedor

Los atajos dan en la ayuda de cada campo lo que hay que hacer allá:

- **Microsoft Entra ID**: en el registro de aplicación, **Autenticación**,
  plataforma **Web**, agregar la URL de retorno como URI de redirección. El
  **Id de cliente** es el Id. de aplicación (cliente); el secreto se crea en
  **Certificados y secretos**; el id del tenant está en la información
  general.
- **Google**: en las credenciales OAuth de tipo aplicación web, agregar la
  URL de retorno a los URI de redireccionamiento autorizados; de ahí salen
  el id y el secreto de cliente.
- **Otro proveedor OIDC**: crear un cliente confidencial con el flujo de
  código de autorización, la URL de retorno como URI de redirección y los
  alcances `openid email profile`. Su userinfo debe dar `email` y, salvo
  que marques **Confiar en el correo del proveedor**, `email_verified`.

## Para entrar con el proveedor

En **Iniciar sesión**, bajo el formulario, hay un botón por proveedor
activo. La persona elige **Continuar con …**, entra en el proveedor y
vuelve a la plataforma, a la página que había pedido.

![La pantalla Iniciar sesión con el correo, la contraseña y, debajo de «o», el botón Continuar con Dex](../../../../assets/guide/platform/oidc-login-es.webp)

Salir de la plataforma cierra solo su sesión: la del proveedor sigue
abierta, y **Continuar con …** puede entrar otra vez sin pedir la
contraseña. Cuánto dura la sesión de la plataforma se fija en
**Configuración**, **Plataforma**.

## Para vincular una cuenta del proveedor

Quien tiene en el proveedor un correo distinto al de su cuenta, o un
proveedor que no verifica el correo, vincula su cuenta una vez:

1. Entrar con el correo y la contraseña.
2. En **Configuración**, elegir **Mi cuenta**.
3. En **Cuentas vinculadas**, elegir **Vincular** en la fila del proveedor y
   entrar allá.

**Se debería ver** _Listo: la cuenta de … quedó vinculada. Desde ahora se puede
entrar con ella._ y la cuenta en la lista. **Desvincular** la quita;
**Vincular otra** agrega otra cuenta del mismo proveedor. Una cuenta del
proveedor se vincula a una sola cuenta de la plataforma. Con el correo
saliente configurado, cada vínculo y cada desvínculo se le avisa por correo
a la cuenta, y quedan en la auditoría como **Cuenta externa vinculada** y
**Cuenta externa desvinculada**.

![Mi cuenta: los datos de la cuenta y, en Cuentas vinculadas, la cuenta del proveedor Dex con su correo, Desvincular y Vincular otra](../../../../assets/guide/platform/oidc-linked-es.webp)

## Mensajes que pueden aparecer

![La pantalla Iniciar sesión con el mensaje «No se pudo entrar con el proveedor. Si es la primera vez y el correo allí no es el del usuario, entrar con la contraseña y vincular la cuenta en Configuración → Cuentas vinculadas.»](../../../../assets/guide/platform/oidc-after-fail-es.webp)

![La pantalla Iniciar sesión con el mensaje de cuenta bloqueada por intentos fallidos, que pide esperar 7 minutos o restablecer la contraseña, sobre el formulario y el botón Continuar con Dex (captura en inglés)](../../../../assets/guide/platform/oidc-locked-en.webp)

| Lo que se ve                                                                       | Qué significa y qué hacer                                                                                                                                                                                         |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **La cuenta está bloqueada por intentos fallidos. Esperar N minutos …**, en **Iniciar sesión** | Alguien escribió mal la contraseña de la cuenta demasiadas veces. Esperar los minutos que dice, o elegir **¿Contraseña olvidada?**: una contraseña nueva la desbloquea. Sin acceso al correo, ayuda un administrador. |
| **No hay un usuario de Government Data con el correo de esta cuenta. …**, en **Iniciar sesión** | El proveedor confirma el correo pero ninguna cuenta lo tiene: un administrador invita a la persona, o la persona entra con su usuario y vincula la cuenta del proveedor. |
| **El proveedor no confirma el correo de esta cuenta, así que no se puede usar para entrar. …**, en **Iniciar sesión** | El proveedor no dice que el correo esté verificado: entrar con la contraseña y vincular la cuenta del proveedor en **Cuentas vinculadas**, o, para un proveedor que solo da los correos de la empresa, un administrador marca **Confiar en el correo del proveedor**. |
| **La invitación todavía no está activada y no se puede activar con esta cuenta. …**, en **Iniciar sesión** | El proveedor da otro correo que el de la invitación, o no lo confirma: activar la cuenta con el enlace de la invitación. |
| **El proveedor no dio el acceso …**, en **Iniciar sesión**                       | Se canceló en el proveedor, o el proveedor rechazó el permiso: volver a intentarlo y aceptar. |
| **No se pudo entrar con el proveedor. …**, en **Iniciar sesión**                 | Cualquier otra falla: pasaron más de 10 minutos, o la respuesta del proveedor no pasó la revisión. Volver a intentarlo; si sigue, el registro del servidor dice por qué (abajo). |
| **Esa cuenta ya está vinculada a otro usuario. …**, en **Mi cuenta**             | Esa cuenta del proveedor ya es de otra persona: tiene que desvincularla ella.                                                                                                                                     |
| **No se pudo vincular la cuenta: se canceló o el proveedor no respondió. …**     | Volver a intentarlo; si sigue, revisar el id de cliente, el secreto y la URL de retorno.                                                                                                                           |
| **Escribir el id del tenant de Entra ID para agregar Microsoft.**                 | Escribir el id del tenant en la casilla antes de elegir **+ Microsoft Entra ID**.                                                                                                                                  |
| **Requerido** o **URL http(s) requerida**, bajo un campo                          | Falta el id o el secreto de cliente, o una de las URL de un proveedor activo.                                                                                                                                     |
| **Repetido**, bajo el **Id**                                                      | Dos proveedores tienen el mismo id: cambiar uno.                                                                                                                                                                   |
| **El emisor no respondió: …**, **… respondió 404 Not Found**, **La respuesta no es un documento de descubrimiento OIDC: …** o **El emisor no publica userinfo_endpoint**, tras **Descubrir endpoints** | Revisar el emisor: es la dirección de la que cuelga su `/.well-known/openid-configuration`, alcanzable desde el servidor. Sin endpoint de userinfo, escribir los endpoints a mano. |
| **No hay inicio de sesión con proveedores configurado. …**, en **Mi cuenta**      | Ningún proveedor está activo.                                                                                                                                                                                     |

Cada entrada fallida queda una vez en el registro del servidor como una
advertencia, _oauth sign-in failed: …_, con el proveedor (`provider`) y el
motivo, como _no local admin is linked to this identity_ (ninguna cuenta
con ese correo), _the provider does not vouch for this identity's email_,
_the account is locked by failed sign-in attempts for N s more_ o _the account is an
invitation that has not been activated_. El correo de la persona no
aparece: el registro lo oculta, como todo dato personal. Cuando la persona
cancela en el proveedor, la línea es _oauth sign-in failed: the provider
declined_, con el proveedor y su código de error. Cómo buscarlas está en
[Logs y alertas](../logs-and-alerts/).

## A dónde ir después

- [Entrar con el directorio de la empresa](../sign-in-with-ldap/).
- [Administrar usuarios y accesos](../manage-access/): crear las cuentas
  con las que luego se entra por el proveedor.
- [Correo, inicio de sesión y
  actualizaciones](../administer-the-installation/): el resto de la
  configuración.
