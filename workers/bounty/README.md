# Worker del programa de recompensas (Season 2)

Recibe los reportes del formulario de `zoka.network/#bounty/report`. Corre en
Cloudflare en la misma zona que la página (`zoka.network/api/bounty/*`), así
que el formulario no necesita CORS.

## Qué cambió desde la Season 1

- **Solo por el formulario y con GitHub.** El investigador entra con una
  OAuth App de GitHub sin permisos: el Worker guarda el id, el login y la
  fecha de creación de la cuenta y tira el token. La sesión es una cookie
  firmada con HMAC (`zb_session`, HttpOnly, Secure, SameSite=Lax, 7 días).
  Lo que llega por correo ya no se revisa.
- **Los reportes quedan en D1, no en el correo.** El navegador cifra el
  reporte y, aparte, la dirección de cobro con la clave de la Season 2
  (huella `34A3 70A0 868A 6C55 AB0B  53F9 622E 5DBD CC08 5A1B`, subclave
  `b63a93427c993306`). El Worker rechaza lo que no venga cifrado a esa clave
  y solo ve los metadatos: componente, severidad declarada, tag, si la
  corrió, hash y tamaño. A `zokanetwork@proton.me` llega un aviso con esos
  metadatos (`[Zoka] Season 2 report ZB-… — componente, severidad`), sin el
  reporte.
- **Límites por cuenta:** cuenta de 180 días o más, 3 reportes por día, 10
  abiertos, tres inválidos excluyen la cuenta.
- **Dirección de cobro una sola vez** por cuenta (con un reporte o desde la
  página de la cuenta), antes del bloque 20.000 de la mainnet.
- **Reclamos de la Season 1:** cada ganador recibe en privado un código de
  un solo uso (`ZC-XXXX-XXXX-XXXX`) y con él da su dirección. El Worker
  guarda solo el SHA-256 del código.
- **Admin con token** (el Worker guarda solo su SHA-256): exportar, cambiar
  estados, excluir cuentas y cargar códigos.
- Desaparecen la ruta de la Season 1 y su correo PGP/MIME.

La página muestra la Season 2 recién cuando `BOUNTY_PAUSED` es `false` en
`src/components/zoka/bounty/program.ts`; hasta entonces es la página
pausada de siempre. Para mirarla antes: `VITE_BOUNTY_PREVIEW=1` al armar, o
`?preview=season2` con `npm run dev`. Una vista previa armada puede mostrar
un tope con `VITE_BOUNTY_PREVIEW_CAP` (por ejemplo `17,250`) sin tocar el
`capZoka` de `program.ts`.

Ningún premio pasa el tope de la season, Critical incluido. Con `capZoka`
puesto, el recuadro de Critical y la tabla muestran el tope donde es menor
que el monto del programa («17,250 ZOKA, the season's cap»); mientras
`capZoka` es `null`, el recuadro dice «within the season's cap» y la tabla
muestra los montos del programa.

## Rutas

| Ruta | Qué hace |
| --- | --- |
| `GET /api/bounty/challenge` | Desafío de hashcash firmado, 15 minutos (18 bits ≈ 3 s). |
| `GET /api/bounty/login` | Redirige a GitHub sin scopes; el `state` va firmado y también en la cookie `zb_state` (10 minutos). |
| `GET /api/bounty/callback` | Canjea el código, lee `/user`, guarda la cuenta, pone la sesión y vuelve a `/#bounty/report` (o a `/#bounty/signin-failed`). |
| `POST /api/bounty/logout` | Borra la sesión. |
| `GET /api/bounty/me` | La cuenta: login, si puede reportar y por qué no, cupos, dirección dada o no, reportes con estado y nota. |
| `POST /api/bounty/report` | `{challenge, nonce, meta: {component, severity, tag, ran}, message, payout?}` → `{id, sha256, receivedAt, payoutSaved?}`. |
| `POST /api/bounty/payout` | `{payout}` cifrado: una vez por cuenta (409 si ya hay una). |
| `POST /api/bounty/claim` | `{code, payout, challenge, nonce}` sin sesión: un código sirve una vez (409), uno equivocado da 404, y todo intento espera lo mismo (`CLAIM_DELAY_MS`). |
| `GET /api/bounty/admin/export?since=<ms>` | Cuentas, reportes (desde `since`) y reclamos, con los textos cifrados. |
| `POST /api/bounty/admin/status` | `{id, status, note}`. La nota la ve el investigador. |
| `POST /api/bounty/admin/account` | `{github_id, banned}`. |
| `POST /api/bounty/admin/claims` | `{codes: [{codeSha256, ref, amount}]}`, hasta 500; los que ya están no se tocan. |

Todo POST que no sea de admin tiene que venir con `Origin` de
`ALLOWED_ORIGINS` (403 si no). Las rutas de admin no miran el Origin pero
piden `Authorization: Bearer <token>`; el Worker compara el SHA-256 del
token enviado con `ADMIN_TOKEN_SHA256`, siempre dos cadenas de 64
caracteres, en tiempo constante.

Estados de un reporte: `received`, `reproducing` (los dos cuentan como
abiertos), `duplicate`, `invalid`, `out-of-scope`, `accepted`, `fixed`,
`paid`. Pasar uno a `invalid` suma uno a la cuenta y con 3 queda excluida;
sacarlo de `invalid` resta uno (pero no levanta la exclusión: eso es
`/admin/account`).

El plazo de las direcciones: el Worker lee la altura de la mainnet de
`MAINNET_STATUS_URL` (el JSON de `/status` del nodo, campo `height`,
guardado un minuto) y desde el bloque `PAYOUT_DEADLINE_HEIGHT` (20.000)
rechaza direcciones y reclamos. Si esa URL no responde, acepta: el script de
pagos tiene que volver a comparar `payout_received_at` y `claimed_at` con la
hora del bloque 20.000.

Si falta algo de la configuración (la base, el KV, la OAuth App, los
secretos o el hash del token) el Worker responde 503 a todo y anota en su
registro qué nombres faltan.

## Lo que guarda

D1 `zoka-bounty` (`schema.sql`; los tiempos en milisegundos desde 1970):

- `accounts(github_id, login, account_created_at, first_seen, invalid_count, banned, payout, payout_received_at)`
- `reports(id, github_id, received_at, component, severity, tag, ran, sha256, size, status, note, message)`,
  con índice `(github_id, received_at)`
- `claims(code_sha256, ref, amount, payout, claimed_at)`

`payout` y `message` son mensajes OpenPGP cifrados en el navegador. Los
límites que importan (3 por día, 10 abiertos, la dirección y el reclamo una
sola vez) se controlan dentro de la misma sentencia que escribe, así que dos
pedidos a la vez no pasan los dos.

El KV `BOUNTY` sigue con los desafíos usados y los contadores por IP (la IP
como hash con el secreto, nunca en claro) y por día. El token de GitHub no
se guarda en ningún lado.

## Configuración

En `wrangler.toml` (`[vars]`): `RECIPIENT_KEY_IDS`, `SEASON_OPENS`,
`SEASON_CLOSES` (milisegundos; vacío = no abierta), `SEASON_CLOSED` (`"1"` la
cierra antes), `MIN_ACCOUNT_AGE_DAYS`, `PER_ACCOUNT_DAY`, `MAX_OPEN`,
`GITHUB_CLIENT_ID`, `REDIRECT_URI`, `ALLOWED_ORIGINS`, `ADMIN_TOKEN_SHA256`,
`MAINNET_STATUS_URL`, `PAYOUT_DEADLINE_HEIGHT`, `CLAIM_PER_IP_HOUR`,
`CLAIM_DELAY_MS`, y los de antes (`FROM`, `TO`, `DIFFICULTY`, `MAX_BYTES`,
`PER_IP_HOUR`, `DAILY_CAP`).

Secretos (`npx wrangler secret put …`, nunca en un archivo):
`BOUNTY_SECRET` (32 bytes al azar o más) y `GITHUB_CLIENT_SECRET`.
`ADMIN_TOKEN_SHA256` puede ir como variable: es un hash.

## Probar

```text
npx vitest run src/test/bounty-worker.test.ts src/test/bounty.test.tsx src/test/bounty-tools.test.ts
```

Las pruebas usan claves descartables: corren las reglas del Worker contra la
base en memoria y contra el SQL real de `schema.sql` (en `node:sqlite`),
mandan un reporte desde el formulario hasta el Worker y lo descifran, y
corren las herramientas como procesos. Con `ZOKA_NODE_REPO=<repositorio del
nodo>` comparan además los montos con su `SECURITY.md`.

En la computadora (Node 23.6 o más nuevo), con un GitHub falso:

```powershell
$env:BOUNTY_FAKE_GITHUB = "1"; $env:BOUNTY_DEMO = "1"
node workers/bounty/local.mjs            # en otra ventana: queda escuchando en 127.0.0.1:8788
$env:VITE_BOUNTY_PREVIEW = "1"; $env:VITE_BOUNTY_PREVIEW_CAP = "17,250"
npx vite build --outDir "$env:TEMP\zokaweb-vista-previa" --emptyOutDir
$env:BOUNTY_PROXY = "http://127.0.0.1:8788"; npx vite preview --outDir "$env:TEMP\zokaweb-vista-previa"
```

y abrir `http://localhost:4173/#bounty/report`. La vista previa se arma
fuera de `dist/` para que nunca se suba a Pages por error; antes de armar
el sitio de verdad en esa misma ventana, borrar las dos variables
(`Remove-Item Env:VITE_BOUNTY_PREVIEW, Env:VITE_BOUNTY_PREVIEW_CAP`) o
usar otra ventana. `local.mjs` corre el mismo
`handler.ts` con los valores de `wrangler.toml`, la base en memoria y la
season abierta desde que arranca; `BOUNTY_FAKE_GITHUB=1` hace que «Sign in
with GitHub» vuelva enseguida como `BOUNTY_FAKE_LOGIN` (por omisión
`ada-lovelace`, cuenta de 2019; `BOUNTY_FAKE_CREATED` cambia la fecha) y
`BOUNTY_DEMO=1` le agrega cuatro reportes de muestra. Los avisos quedan en
`workers/bounty/.correo-local/`. Como el formulario cifra a la clave real,
ahí no se puede leer nada sin la privada.

## El día de publicar

Nada de esto está hecho: cada paso pide el OK del día.

1. **OAuth App de GitHub** (la crea el usuario, en la organización
   `zoka-network` → Settings → Developer settings → OAuth Apps → New OAuth
   App): nombre `Zoka bug bounty`, Homepage URL `https://zoka.network`,
   Authorization callback URL `https://zoka.network/api/bounty/callback`,
   sin Device Flow. Copiar el Client ID a `GITHUB_CLIENT_ID` en
   `wrangler.toml` y generar un client secret para el paso 4. Es una OAuth
   App, no una GitHub App, y el Worker no pide scopes.
2. **Base D1**, desde esta carpeta y con `wrangler login` de la cuenta de
   Zoka:
   `npx wrangler d1 create zoka-bounty` y poner el `database_id` en
   `wrangler.toml` (en lugar de `PENDING-create-at-publish`).
3. **Esquema:** `npx wrangler d1 execute zoka-bounty --remote --file=schema.sql`.
4. **Secretos:**
   `npx wrangler secret put BOUNTY_SECRET` (por ejemplo la salida de
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   y `npx wrangler secret put GITHUB_CLIENT_SECRET`.
5. **Token de admin**, en la PC, guardado con DPAPI; al Worker va solo su
   SHA-256 (PowerShell):

   ```powershell
   Add-Type -AssemblyName System.Security
   $bytes = New-Object byte[] 32
   [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
   $token = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
   $guardado = [Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($token), $null, 'CurrentUser')
   [IO.File]::WriteAllBytes("$env:APPDATA\Zoka\bounty-season2\admin-token.dpapi", $guardado)
   $hash = [Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($token))
   ($hash | ForEach-Object { $_.ToString('x2') }) -join ''
   Remove-Variable token, bytes
   ```

   La última línea impresa va a `ADMIN_TOKEN_SHA256` en `wrangler.toml`.
6. **Fechas, tag y tope**, iguales en los dos lados:
   - `wrangler.toml`: `SEASON_OPENS` y `SEASON_CLOSES` en milisegundos
     (`node -e "console.log(Date.parse('2027-01-20T16:00:00Z'))"`); cuatro
     semanas entre una y otra.
   - `program.ts`: `SEASON.opensAt`, `closesAt` (o `null`: cuatro semanas),
     `tag`, `capZoka` (escrito como en la tabla: `"17,250"`), la lista
     `knownIssues` y `BOUNTY_PAUSED = false`.
   - **A mano:** la línea del Roadmap (`src/components/zoka/Roadmap.tsx`,
     «Open since 23 December 2026: up to 50,000 ZOKA for a critical bug…»)
     habla de la apertura de la Season 1 y no cambia sola: revisarla al
     abrir la Season 2. Lo demás sigue solo al tope con `seasonAmount`: el
     encabezado de la ventana, el recuadro y la tabla mientras se ve la
     Season 2, y la línea del menú Ecosystem (`ecosystem.ts`) mientras la
     season está abierta; en pausa o fuera de fechas, el menú dice lo de hoy.
7. **`MAINNET_STATUS_URL`** queda vacía hasta que la mainnet esté en marcha
   (antes, `api.zoka.network` puede ser la del ensayo y su altura no
   sirve). Ese día: `https://api.zoka.network/status` y volver a desplegar.
8. **Desplegar** el Worker: `npx wrangler deploy`. Comprobar:
   `curl https://zoka.network/api/bounty/challenge` da un JSON con
   `challenge` y `curl https://zoka.network/api/bounty/me` da 401 (no 503).
9. **Publicar el sitio** con `program.ts` al día (subida directa a Pages,
   como siempre), entrar con una cuenta de GitHub de prueba, mandar un
   reporte, y bajarlo y abrirlo con las herramientas de abajo: así se
   comprueba que la clave privada abre lo que cifra la página.
10. **Season 1:** generar los códigos de los ganadores, subirlos y
    mandarlos en privado (ver abajo).
11. **Fuera de este repositorio:** el `SECURITY.md` del nodo tiene que
    decir lo mismo que la página, y el control del congelado tiene que
    dejar afuera `SECURITY.md` (GUION y aviso del 3/2).

Para cerrar la season antes (tope agotado): `SEASON_CLOSED = "1"` en
`wrangler.toml` y `SEASON.closed = true` en `program.ts`, y desplegar los
dos.

## Triage, desde la PC

Las herramientas están en `tools/` y necesitan Node 23.6 o más nuevo. La
carpeta de trabajo tiene que quedar fuera de todo repositorio git (los
scripts se niegan a escribir adentro): por ejemplo `C:\Zoka-triage\`.

Bajar todo, todavía cifrado:

```powershell
Add-Type -AssemblyName System.Security
$env:ZOKA_BOUNTY_ADMIN_TOKEN = [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes("$env:APPDATA\Zoka\bounty-season2\admin-token.dpapi"), $null, 'CurrentUser'))
node workers\bounty\tools\exportar.mjs https://zoka.network C:\Zoka-triage\2027-01-21
```

Abrirlo: la clave privada entra **solo por la entrada estándar**, nunca
como ruta ni como argumento.

```powershell
Add-Type -AssemblyName System.Security
$clave = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes("$env:APPDATA\Zoka\bounty-season2\season2-private.asc.dpapi"), $null, 'CurrentUser')
[Text.Encoding]::ASCII.GetString($clave) | node workers\bounty\tools\descifrar.mjs C:\Zoka-triage\2027-01-21
Remove-Variable clave
```

(Si la clave se guardó con entropía o con otro alcance de DPAPI, usar los
mismos en `Unprotect`. Si tiene frase, va en
`ZOKA_BOUNTY_KEY_PASSPHRASE`. El script tolera el BOM y los CRLF que agrega
PowerShell.)

Deja en la carpeta `texto\ZB-….txt` (cada reporte como lo escribió el
investigador, una sección `== … ==` por campo), `indice.json` (metadatos,
secciones presentes y faltantes, y las direcciones solo como `payoutHash` —
los primeros 10 hex del SHA-256 — y enmascaradas) y `alertas.json` (la
misma dirección en más de una cuenta o reclamo, cuentas pasadas de sus
límites, reportes sin las secciones obligatorias, hashes que no coinciden y
lo que no se pudo abrir). En la consola solo aparecen cantidades. Al
terminar, borrar la carpeta.

Cambiar un estado o excluir una cuenta:

```powershell
$h = @{ Authorization = "Bearer $env:ZOKA_BOUNTY_ADMIN_TOKEN" }
Invoke-RestMethod -Method Post -Uri https://zoka.network/api/bounty/admin/status -Headers $h -ContentType 'application/json' -Body (@{ id = 'ZB-7K2M9Q'; status = 'reproducing'; note = '' } | ConvertTo-Json)
Invoke-RestMethod -Method Post -Uri https://zoka.network/api/bounty/admin/account -Headers $h -ContentType 'application/json' -Body (@{ github_id = 12345; banned = $true } | ConvertTo-Json)
```

Códigos de la Season 1: `ganadores.json` con `[{"ref": "S1-ZB-7K2M9Q",
"amount": "15,000"}, …]` (sin datos privados), y

```powershell
node workers\bounty\tools\codigos.mjs C:\Zoka-triage\ganadores.json C:\Zoka-triage\codigos.txt > C:\Zoka-triage\hashes.json
Invoke-RestMethod -Method Post -Uri https://zoka.network/api/bounty/admin/claims -Headers $h -ContentType 'application/json' -InFile C:\Zoka-triage\hashes.json
```

`codigos.txt` tiene los códigos en claro (ref, monto, código): mandar cada
uno a su ganador en privado y borrar el archivo. Al Worker solo sube
`hashes.json`.

Al terminar: `Remove-Item Env:ZOKA_BOUNTY_ADMIN_TOKEN; Remove-Variable h`.

## Si cambia la clave de la season

Cambiar juntos y correr las pruebas:

- `src/components/zoka/bounty/season2-key.asc` y
  `public/pgp/zoka-bounty-season2.asc` (el mismo archivo);
- `SEASON.keyFingerprint` y `SEASON.keyEncryptionId` en
  `src/components/zoka/bounty/program.ts`;
- `RECIPIENT_KEY_IDS` en `wrangler.toml`.
