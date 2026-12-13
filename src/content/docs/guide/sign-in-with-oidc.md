---
title: "Tasks: sign in with an external provider (OAuth2 / OIDC)"
description: "How to put a «Continue with …» button on the sign-in page that goes to Microsoft Entra ID, Google or another OpenID Connect provider: the OAuth2 / OIDC fields, the redirect URL to register at the provider, how each person's account is found, linked accounts, and the messages."
sidebar:
  label: Sign in with an external provider (OIDC)
  order: 2.97
---

**Who does it:** an administrator: an account with the **Administrator**
role, or one with the `administrator` policy. You need to be able to
register an application at the provider, or ask whoever runs it. **At the
end** the sign-in page has one **Continue with …** button per provider,
and whoever already has an account on the platform signs in with their
account at that provider.

## Which providers work

Any that speaks OpenID Connect (OIDC), the sign-in protocol built on
OAuth 2.0, and publishes its discovery document
(`<issuer>/.well-known/openid-configuration`) with the authorization,
token and userinfo endpoints. The platform uses the authorization code
flow with PKCE and sends the client secret in the token request's body.
The settings have shortcuts for **Microsoft Entra ID** and **Google**;
**Another OIDC provider** covers the rest, such as Keycloak, Okta or your
organisation's own. A provider that speaks only OAuth2, without OIDC,
does not work.

The platform checks the ID token the provider sends back: its signature
against the keys the provider publishes (the JWKS at the `jwks_uri` of its
discovery document), and its issuer (`iss`), audience (`aud`), expiry
(`exp`) and the sign-in's `nonce`. So the provider must publish `jwks_uri`
in its discovery document and sign its tokens with RS*, PS*, ES* or EdDSA;
a provider that signs with HS* (a shared secret) or does not sign (`none`)
is refused.

## How each person's account is found

The provider does not create accounts on the platform: it only lets in
whoever already has one. Back from the provider:

1. If that provider account is already linked to a platform account, the
   person signs in with it.
2. If not, and the provider says the e-mail it gives is verified (or the
   provider has **Trust the provider’s email** ticked), the platform looks
   for an account with that e-mail, links it and signs in.
3. If the e-mail is not verified, the person does not get in, whether an
   account has it or not: the sign-in page says the provider does not
   confirm the e-mail. If it is verified and no account has it, the page
   says there is no user with that e-mail.

The account found must be usable, as with a password:

- **Locked by failed attempts**: the person does not get in, whether the
  account was linked or found by e-mail, and nothing is linked. The page
  says the account is locked and for how many minutes more.
- A sign-in with the provider that goes through clears the failed
  attempts, as a sign-in with the password does.
- **Invitation not yet activated**: the first sign-in with a provider that
  verifies that very e-mail takes it over: the same account, now active
  and linked to the provider; the activation links in the invitation stop
  working. If the provider does not verify the e-mail, or gives another
  one, the person does not get in: the page says the invitation is not
  activated.

The page names these reasons only to whoever has just signed in at the
provider, for an account linked to them or an e-mail the provider
confirms: like the directory, which says why it refuses a person only
after a right password, it does not tell anyone else whether an account
exists. Anything else (the sign-in took over 10 minutes, the provider's
token did not check out) shows the general message.

The person signs in with their platform account's role, policies and
groups; the provider does not change them. It works for local accounts
and for directory accounts ([sign in with the
directory](../sign-in-with-ldap/)): those keep being checked against the
directory every 5 minutes. The provider's picture becomes the profile
picture, unless the person uploaded one of their own.

## To add a provider

1. In **Settings** (the menu at the top right), choose **OAuth2 / OIDC**.
2. Under **Add provider**, choose:
   - **+ Microsoft Entra ID**, after typing your organisation's **Entra ID
     tenant ID** in the box. It fills the issuer
     `https://login.microsoftonline.com/<tenant>/v2.0` and ticks **Trust the
     provider’s email**, because Entra ID does not say whether the e-mail
     is verified and the company's tenant only hands out its own
     addresses. With a shared tenant (`common`, `organizations`,
     `consumers`) it stays unticked.
   - **+ Google**: it fills the issuer `https://accounts.google.com`.
   - **+ Another OIDC provider**: the issuer is left empty.
3. Check the **ID**: lowercase letters, numbers and hyphens. It goes in
   the redirect URL and is the button's text: the ID `google` gives
   **Continue with Google**. If you change it later, change the redirect
   URL at the provider too.
4. Copy the **Redirect URL (register it at the provider)** with **Copy**
   and register it in the provider's application (below). It looks like
   `https://<the installation>/api/auth/oauth/<id>/callback`.
5. Copy the **Client ID** and **Client secret** from the provider. The
   secret is stored encrypted and never shown again; left empty, the saved
   one is kept. When it expires at the provider, the button stops working.
6. Type the **Issuer** if it is missing and choose **Discover endpoints**:
   it fills **Authorization**, **Token** and **Userinfo**, shown under
   **Endpoints and scopes**. The **Scopes** are there too, separated by
   spaces; `openid email profile`, the default, is enough.
7. Leave the box with the provider's ID ticked (unticked, the button does
   not show) and choose **Save providers**.

**You should see** _Saved. 1 provider active on the sign-in page._ Saving
requires, for each ticked provider, the client ID, the secret and the
four http(s) URLs.

![The OAuth2 / OIDC sign-in page: Add provider with the tenant ID and the Microsoft Entra ID, Google and Another OIDC provider buttons; a test provider «dex», active, with its ID, the redirect URL and Copy, the client ID, the saved secret, the issuer with Discover endpoints, Trust the provider’s email unticked and Endpoints and scopes; below, Save providers](../../../assets/guide/platform/oidc-settings-en.webp)

**Remove** takes a provider off the list; it goes when you save. If the
installation has providers set in the server's environment variables,
the page says so, and **Go back to the environment variables** forgets
what was saved here.

## At the provider

The shortcuts say in each field's help what to do there:

- **Microsoft Entra ID**: in the app registration, **Authentication**,
  platform **Web**, add the redirect URL as a redirect URI. The **Client
  ID** is the Application (client) ID; the secret is made under
  **Certificates & secrets**; the tenant ID is on the overview.
- **Google**: in the OAuth credentials of type web application, add the
  redirect URL to the authorised redirect URIs; the client ID and secret
  come from there.
- **Another OIDC provider**: create a confidential client with the
  authorization code flow, the redirect URL as a redirect URI and the
  scopes `openid email profile`. Its userinfo must give `email` and,
  unless you tick **Trust the provider’s email**, `email_verified`.

## To sign in with the provider

On **Sign in**, below the form, there is one button per active provider.
The person chooses **Continue with …**, signs in at the provider and comes
back to the platform, to the page they had asked for.

![The Sign in page with e-mail, password and, below «or», the Continue with Dex button](../../../assets/guide/platform/oidc-login-en.webp)

Signing out of the platform ends only its own session: the provider's
stays open, and **Continue with …** may sign in again without asking for
the password. How long the platform's session lasts is set under
**Settings**, **Platform**.

## To link a provider account

Whoever has an e-mail at the provider other than their account's, or a
provider that does not verify e-mails, links their account once:

1. Sign in with your e-mail and password.
2. In **Settings**, choose **My account**.
3. Under **Linked accounts**, choose **Link** on the provider's row and
   sign in there.

**You should see** _Done: your … account is linked. From now on you can
sign in with it._ and the account in the list. **Unlink** removes it;
**Link another** adds another account of the same provider. A provider
account links to one platform account only. With outgoing mail set up,
each link and unlink is mailed to the account, and both are in the audit
as **External account linked** and **External account unlinked**.

![My account: the account's details and, under Linked accounts, the Dex provider's account with its e-mail, Unlink and Link another](../../../assets/guide/platform/oidc-linked-en.webp)

## Messages you may see

![The Sign in page with the message «Signing in with the provider did not work. If it is your first time and your email there is not your user's, sign in with your password and link the account under Settings → Linked accounts.»](../../../assets/guide/platform/oidc-after-fail-en.webp)

![The Sign in page with the message «Your account is locked after failed sign-in attempts. Wait 7 minutes and try again, or unlock it now by resetting your password with “Forgot your password?”. If you cannot, ask an administrator for help.», above the form and the Continue with Dex button](../../../assets/guide/platform/oidc-locked-en.webp)

| What you see                                                                     | What it means and what to do                                                                                                                                                                         |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Your account is locked after failed sign-in attempts. Wait N minutes …**, on **Sign in** | Someone typed the account's password wrong too many times. Wait the minutes it says, or choose **Forgot your password?**: a new password unlocks it. Without access to the mailbox, an administrator helps. |
| **There is no Government Data user with this account's email. …**, on **Sign in** | The provider confirms the e-mail but no account has it: an administrator invites the person, or the person signs in with their user and links the provider account. |
| **The provider does not confirm that this account's email is yours …**, on **Sign in** | The provider does not say the e-mail is verified: sign in with the password and link the provider account under **Linked accounts**, or, for a provider that only hands out the company's addresses, an administrator ticks **Trust the provider’s email**. |
| **Your invitation is not activated yet and cannot be activated with this account. …**, on **Sign in** | The provider gives another e-mail than the invitation's, or does not confirm it: activate the account with the invitation's link. |
| **The provider did not grant access …**, on **Sign in**                          | It was cancelled at the provider, or the provider refused the permission: try again and accept. |
| **Signing in with the provider did not work. …**, on **Sign in**                 | Any other failure: the sign-in took over 10 minutes, or the provider's answer did not check out. Try again; if it persists, the server's log says why (below). |
| **That account is already linked to another user. …**, on **My account**         | That provider account already belongs to someone else: they have to unlink it.                                                                                                                       |
| **The account could not be linked: it was cancelled or the provider did not answer. …** | Try again; if it persists, check the client ID, the secret and the redirect URL.                                                                                                              |
| **Enter the Entra ID tenant ID to add Microsoft.**                               | Type the tenant ID in the box before choosing **+ Microsoft Entra ID**.                                                                                                                              |
| **Required** or **An http(s) URL is required** under a field                      | An active provider is missing its client ID or secret, or one of its URLs.                                                                                                                           |
| **Already used by another provider** under the **ID**                             | Two providers have the same ID: change one.                                                                                                                                                          |
| **The issuer did not answer: …**, **… answered 404 Not Found**, **The answer is not an OIDC discovery document: …** or **The issuer publishes no userinfo_endpoint**, after **Discover endpoints** | Check the issuer: it is the address its `/.well-known/openid-configuration` hangs from, reachable from the server. Without a userinfo endpoint, type the endpoints by hand. |
| **No sign-in provider is configured. …**, on **My account**                      | No provider is active.                                                                                                                                                                               |

Every failed sign-in lands in the server's log once, as a warning,
_oauth sign-in failed: …_, with the provider (`provider`) and the reason,
such as _no local admin is linked to this identity_ (no account with that
e-mail), _the provider does not vouch for this identity's email_, _the
account is locked by failed sign-in attempts for N s more_ or _the account is an
invitation that has not been activated_. The person's e-mail does not
appear: the log hides it, as all personal data. When the person cancels at
the provider, the line is _oauth sign-in failed: the provider declined_,
with the provider and its error code. How to search for them is in [Logs
and alerts](../logs-and-alerts/).

## Where next

- [Sign in with the company directory](../sign-in-with-ldap/).
- [Manage users and access](../manage-access/): create the accounts that
  then sign in through the provider.
- [Mail, sign-in and updates](../administer-the-installation/): the rest
  of the settings.
