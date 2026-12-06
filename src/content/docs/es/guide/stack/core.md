---
title: El núcleo de la plataforma
description: El núcleo de Government Data, escrito en Rust con una aplicación web en SolidJS, que lleva el inicio de sesión, los permisos, la auditoría, la configuración y las máquinas de la instalación, para cada módulo.
sidebar:
  label: Núcleo de la plataforma
---

**Módulo:** `core`. Toda instalación lo tiene; todos los demás módulos lo
requieren.

## Qué hace

El núcleo es la base de la plataforma Government Data: **Configuración**,
en el menú de aplicaciones. No es dueño de datos de negocio propios; lleva
lo que comparten todos los módulos:

- el **inicio de sesión** de cada módulo (ver [Identidad](../identity/));
- los **permisos**: un solo conjunto de políticas para toda la plataforma.
  Cada módulo declara sus propios permisos en su manifiesto, y le pregunta
  al núcleo qué tiene una persona antes de actuar;
- la **auditoría**: quién hizo qué, cuándo y sobre qué, incluida cada
  vista de datos personales, en una sola cadena donde escriben los
  módulos;
- la **configuración** que comparten todos los módulos, como el dominio,
  el correo y la zona horaria;
- las **máquinas**: qué servidores pertenecen a la instalación, y sus
  certificados (ver [TLS mutuo](../mtls/));
- **los módulos instalados**: qué ofrece cada uno, su entrada en el menú
  de aplicaciones y sus eventos.

Los módulos no comparten código con el núcleo. Se encuentran con él solo
en ejecución, a través de sus API: un módulo las llama con su propio
cliente de máquina, por la entrada interna, con un certificado de la
instalación. La calidad de datos en sí es el [módulo Quality
Data](../quality/).

## Cómo está hecho

- El **servidor** está escrito en Rust. Sirve la API HTTP de las personas
  y la API interna que llaman los módulos y las máquinas.
- La **aplicación web** es una aplicación de una sola página escrita en
  SolidJS y construida con Vite, servida como archivos estáticos por
  nginx. Es el marco donde se abre la web de cada módulo.
- Un **agente de nodo**, de la misma imagen, mantiene renovado el
  certificado de máquina del servidor.

## Cómo se comunica con el resto

| Con                     | Cómo                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------- |
| Las personas            | HTTPS a través de [Traefik](../traefik/), con una sesión después de iniciarla           |
| Módulos, máquinas       | HTTPS por la entrada interna de Traefik, cada lado con un certificado de la instalación, y un token del cliente de máquina del módulo |
| [PostgreSQL](../postgresql/) | SQL sobre TLS, con el certificado del servidor verificado                          |
| El lago                 | A través del servicio de administración del módulo del lago, para el almacén de la instalación y el acceso de cada módulo |

## Dónde quedan sus datos

- **PostgreSQL**: las cuentas, las políticas, la configuración, el
  registro de auditoría y las máquinas.
- **Archivos junto al módulo**: la autoridad certificadora de la
  instalación y los secretos que leen los contenedores, nunca en la base
  de datos ni en una variable de entorno.

Los dos se respaldan, y se verifica la copia, antes de cada actualización.
