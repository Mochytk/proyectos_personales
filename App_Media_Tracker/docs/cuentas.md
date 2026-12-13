# Cuentas y despliegue: paso a paso

Esta guía pone Al día en tus cuentas de Cloudflare y Neon. Los pasos los haces tú en los paneles; yo no tengo acceso a ninguno. Ya tienes esas dos cuentas por Constancia, así que aquí solo se crean cosas nuevas, separadas de las de Constancia (ADR 0003).

Todo es gratis. **Si algún servicio te pide una tarjeta, detente y avísame antes de ingresarla.**

**Regla fija:** las claves y las URLs con contraseña se pegan solo:
- en los paneles de cada servicio;
- en los secretos de GitHub;
- en un *prompt* de la terminal.

Nunca en el chat, en un commit, en una issue ni en una PR.

Los pasos se escribieron el 13-12-2026 con la documentación vigente de Cloudflare. Si un menú no calza, dime qué ves y lo ajustamos.

## Cuándo va cada paso

| Fecha | Pasos | Tiempo |
| --- | --- | --- |
| 15-12 | 1 (claves), 2 (KV) y, cuando te avise que el Worker está en `app/Media_Tracker`, 3 y 4 | Unos 30 minutos |
| 17-12 | 5 (Neon), 6 (GitHub) y 7 (secretos de la cuenta) | Unos 20 minutos |
| 30-12 | 8 (tu cuenta) y 9 (primer *release*) | Unos 15 minutos |

## 1. Claves nuevas de TMDB y RAWG (15-12)

Decidiste usar claves nuevas, que nunca estuvieron en un dispositivo (ADR 0005).

1. **TMDB:** en themoviedb.org, **Settings → API**, pide una clave nueva.
2. **RAWG:** en rawg.io, en tu perfil de desarrollador, pide una clave nueva.
3. No las copies a ningún archivo: las pegas directo en el paso 4.

**Ojo:** puede que el servicio solo permita una clave por cuenta, y que «regenerar» invalide la anterior. Si es así, la app actual deja de buscar en ese servicio hasta que te cambies. En ese caso, no la regeneres todavía: avísame y la cambiamos el 30-12, junto con el paso 9.

Las claves viejas se revocan el 31-12, cuando ya uses Al día.

## 2. KV de la caché de metadatos (15-12)

Son dos espacios: uno para producción y otro para las Previews, para que una rama de prueba nunca escriba en la caché de producción.

1. En Cloudflare, **Storage & databases → Workers KV → Create instance**.
2. Crea `media-tracker-meta-cache`.
3. Crea `media-tracker-meta-cache-preview`.
4. Pásame los dos **ID**. No son secretos: van en `wrangler.jsonc`, que los une al Worker.

## 3. El Worker (15-12, cuando te avise)

Este paso necesita que `apps/api` ya esté en `app/Media_Tracker`. Te aviso cuando lo esté.

1. **Workers & Pages → Create → Import a repository.** La app de Cloudflare en GitHub ya tiene acceso a `proyectos_personales` por Constancia; no le des acceso a nada más.
2. Configura:

   | Campo | Valor |
   | --- | --- |
   | Nombre del Worker | `media-tracker` (tiene que coincidir con `wrangler.jsonc`) |
   | Rama de producción | `release/media-tracker` |
   | Carpeta raíz | `App_Media_Tracker` |
   | Comando de *build* | `pnpm --filter @media-tracker/web build` |
   | Comando de *deploy* | `pnpm --filter @media-tracker/api run deploy` |
   | Previews / builds de otras ramas | Activadas |
   | Comando de Preview | `pnpm --filter @media-tracker/api run deploy:preview` |

   No hace falta un token de API: Workers Builds lo genera solo.

La URL de producción será `media-tracker.<sub>.workers.dev`, con el mismo subdominio `<sub>` de Constancia. Cada Preview queda en `<rama>-media-tracker.<sub>.workers.dev`.

## 4. Secretos de las Previews (15-12)

Las Previews no heredan nada de producción. Sus secretos se fijan una vez en la «configuración base», y cada Preview nueva los recibe al crearse. Se hace desde la terminal de tu Mac, en una copia del repo con `pnpm install` hecho:

```sh
cd App_Media_Tracker/apps/api
pnpm exec wrangler login
pnpm exec wrangler preview base-config secret put TMDB_API_KEY
```

Repite el último comando con cada secreto. Wrangler te pide el valor sin mostrarlo ni guardarlo en el historial.

| Secreto | Valor |
| --- | --- |
| `TMDB_API_KEY` | La clave nueva del paso 1 |
| `RAWG_API_KEY` | La clave nueva del paso 1 |
| `DEV_PROXY_TOKEN` | Generado en tu Mac con `openssl rand -base64 32` |

- **`DEV_PROXY_TOKEN`** protege el buscador de las Previews hasta que exista la cuenta (fase 4). La primera vez que abras una Preview, la app te lo pide y lo guarda solo en ese dispositivo; nunca va dentro del *build*. Guárdalo en tu gestor de contraseñas. Para rotarlo, repite el comando con un valor nuevo.
- **Las claves de TMDB y RAWG son las mismas en producción y en las Previews.** Las Previews corren el código de cualquier rama, y todas las ramas las escribimos tú o yo. Si algún día alguien más puede abrir ramas, conviene que las Previews usen claves aparte.

Los cambios a la configuración base solo llegan a las Previews nuevas.

## 5. Neon: la base de datos (17-12)

1. En neon.com, crea un proyecto **nuevo** `media-tracker` en la región **AWS São Paulo (`aws-sa-east-1`)**, con Postgres en su última versión. No uses el proyecto de Constancia.
2. Renombra la rama por defecto a `production` y deja el cómputo en **0,25 CU** como mínimo y como máximo.
3. Crea la rama `preview` desde `production`. Ahí van los datos de prueba de las Previews.
4. De cada rama vas a necesitar **dos URLs**, que salen del botón **Connect**:
   - **Pooled** (el host termina en `-pooler`): la usa el Worker.
   - **Directa** (sin `-pooler`): la usan las migraciones.

   No las copies a ningún archivo: las pegas directo en los pasos 6 y 7.

La rama `preview` es solo de prueba: **nunca la restaures desde `production`** cuando ya tengas datos reales. Copiaría tus sesiones y tu contraseña cifrada a un entorno que corre el código de cualquier rama.

## 6. GitHub: entornos de migración (17-12)

En el repo `proyectos_personales`, **Settings → Environments**:

1. Crea los entornos `media-tracker-preview` y `media-tracker-production`.
2. En `media-tracker-production`:
   - agrega **Required reviewers** contigo, para que ninguna migración a producción corra sin tu aprobación;
   - en **Deployment branches and tags**, elige **Selected branches and tags** y agrega solo `app/Media_Tracker` y `release/media-tracker`.
3. En cada entorno, agrega el secreto **`DATABASE_URL`** con la URL **directa** de la rama de Neon que corresponde.

**Recomendado:** en **Settings → Branches**, una regla para `app/Media_Tracker` y otra para `release/media-tracker` que exijan PR y CI en verde antes de fusionar.

## 7. Secretos de la cuenta (17-12)

**Producción:** en el Worker, **Settings → Variables and Secrets → Production → Add**, cada uno de tipo **Secret**. Van como secretos y no como variables, porque cada *deploy* reemplaza las variables con las de `wrangler.jsonc`.

| Secreto | Valor |
| --- | --- |
| `TMDB_API_KEY` | La clave nueva del paso 1 |
| `RAWG_API_KEY` | La clave nueva del paso 1 |
| `DATABASE_URL` | La URL **pooled** de la rama `production` de Neon |
| `BETTER_AUTH_SECRET` | Generado con `openssl rand -base64 32` |
| `AUTH_ALLOWED_HOSTS` | `media-tracker.<sub>.workers.dev` |
| `AUTH_SIGNUP_ENABLED` | `true` solo mientras creas tu cuenta (paso 8); después, `false` |

**Previews:** con el mismo comando del paso 4, agrega:
- `DATABASE_URL`: la URL **pooled** de la rama `preview`;
- `BETTER_AUTH_SECRET`: uno distinto del de producción;
- `AUTH_ALLOWED_HOSTS`: `*-media-tracker.<sub>.workers.dev`;
- `AUTH_SIGNUP_ENABLED`: `false`. Cámbialo a `true` solo mientras pruebas el registro en una Preview: sus URLs son públicas.

Cuando la cuenta funcione en las Previews (fase 4), `DEV_PROXY_TOKEN` se borra con `pnpm exec wrangler preview base-config secret delete DEV_PROXY_TOKEN`.

## 8. Tu cuenta (30-12)

1. Abre `https://media-tracker.<sub>.workers.dev/cuenta`, toca **Crear cuenta** y créala con tu correo y una contraseña de 12 caracteres o más.
2. En Cloudflare, cambia `AUTH_SIGNUP_ENABLED` a `false`. Para comprobarlo, cierra sesión e intenta crear otra cuenta con un correo inventado. Tiene que decir que el registro está cerrado.
3. En el iPhone y en el Mac, inicia sesión en la misma URL.
4. Importa tu respaldo de la app actual desde **Ajustes → Importar**. El archivo se lee en tu dispositivo y no pasa por el repo ni por mí.

## 9. Cada *release* a producción

Producción solo cambia cuando tú lo decides:

1. Abre (o te abro yo) una PR de `app/Media_Tracker` hacia `release/media-tracker`. Su descripción dice si trae migraciones.
2. Si trae migraciones:
   1. en Neon, crea una rama de respaldo desde `production` (por ejemplo `respaldo-AAAA-MM-DD`; el plan gratis tiene un máximo de 10 ramas, así que borra las viejas);
   2. corre el workflow de migraciones con `media-tracker-production`, antes de fusionar.
3. Fusionar esa PR despliega producción.

## Lo que no necesitas

- Cuenta de desarrollador de Apple: no hay firma ni notarización (ADR 0009).
- Dominio propio: alcanza con `*.workers.dev`.
- Tarjeta de crédito, en ningún servicio.
- Por ahora, correo transaccional (Brevo): Al día no manda correos. Cómo recuperar la contraseña se decide en el plan de la fase 4.
