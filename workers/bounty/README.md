# Worker de los reportes del programa de recompensas

Recibe lo que manda el formulario de `zoka.network/#bounty/report` y lo
reenvía a `zokanetwork@proton.me` como correo cifrado PGP/MIME. Corre en
Cloudflare en la misma zona que la página (`zoka.network/api/bounty/*`), así
que el formulario no necesita CORS.

El reporte se cifra **en el navegador** con la clave OpenPGP del proyecto
(huella `C60B 9C20 9671 39CC 2BE8  2242 77E9 A24E 8444 9877`, la que publica
Proton). El Worker nunca ve el texto: rechaza lo que no venga cifrado a esa
clave.

## Qué hace

- `GET /api/bounty/challenge`: un desafío de hashcash firmado con HMAC
  (`v1.<ms>.<bits>.<azar>.<firma>`), válido 15 minutos. Con 18 bits la página
  tarda unos 3 segundos en resolverlo.
- `POST /api/bounty/report` con `{challenge, nonce, message}`:
  1. revisa la firma, el vencimiento y el trabajo (400 si falla);
  2. revisa que `message` sea un mensaje OpenPGP blindado con un paquete de
     clave de sesión para la subclave `e94265a395be17f1` y datos cifrados
     después (422 si no);
  3. un desafío sirve una vez (409), 5 reportes por IP y por hora y 100 por día
     en total (429), 256 KiB como máximo (413);
  4. manda el correo con asunto `[Zoka] Bug bounty report ZB-XXXXXX` y nada
     más en claro; devuelve el número, el SHA-256 del mensaje y la hora.
- Si el correo falla responde 502 y la página le ofrece al usuario copiar el
  mensaje cifrado o mandarlo él mismo por correo.

En el KV solo quedan el hash del desafío usado (25 minutos) y contadores por
hora y por día. La IP se guarda como hash con el secreto, nunca en claro.

## Probar

```text
ZOKA_NODE_REPO=<repositorio del nodo al día> npx vitest run src/test/bounty-worker.test.ts src/test/bounty.test.tsx
```

Con `ZOKA_NODE_REPO` la prueba compara además los montos y plazos de la
página con los de `SECURITY.md`.

Las pruebas generan una clave de prueba, mandan un reporte desde el
formulario hasta el Worker y descifran el correo que sale.

En la computadora, con el sitio armado:

```text
node workers/bounty/local.mjs
BOUNTY_PROXY=http://127.0.0.1:8788 npx vite preview
```

`local.mjs` corre el mismo `handler.ts` con los valores de `wrangler.toml` y
deja cada correo en `workers/bounty/.correo-local/` (fuera de git). Como va
cifrado a la clave real, ahí solo se puede revisar la forma; para leerlo hace
falta la clave privada, que está en Proton.

## Desplegar (una vez, con la cuenta de Cloudflare de Zoka)

Email Routing de `zoka.network` ya está activo y `zokanetwork@proton.me` ya
está verificada: los usa el Worker de las alertas (`zoka-alertas`). Desde
esta carpeta, con `wrangler login` hecho con la cuenta de Zoka (la sesión
OAuth tiene Workers, rutas y KV):

1. `npx wrangler kv namespace create zoka-bounty` y poner el id en
   `wrangler.toml` (en lugar de `REEMPLAZAR-…`).
2. `npx wrangler secret put BOUNTY_SECRET` con 32 bytes al azar, por ejemplo
   la salida de `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   No se guarda en ningún archivo.
3. `npx wrangler deploy`.
4. Comprobar que la ruta corre antes que Pages:
   `curl https://zoka.network/api/bounty/challenge` tiene que devolver un JSON
   con `challenge`, no la página.
5. Mandar un reporte de prueba desde el formulario y ver que llegue a
   Proton descifrado, con el mismo número `ZB-…` que mostró la página.

No hace falta tocar el DNS ni el proyecto de Pages: la página manda a
`/api/bounty` del mismo dominio. Para apagarlo alcanza con
`npx wrangler delete` (la página muestra entonces el mensaje cifrado para
copiarlo o mandarlo por correo).

## Si cambia la clave del proyecto

Cambiar los tres juntos y correr las pruebas:

- `src/components/zoka/bounty/zokanetwork-proton.asc` y
  `public/pgp/zokanetwork.asc` (el mismo archivo);
- `KEY_FINGERPRINT` y `KEY_ENCRYPTION_ID` en `src/components/zoka/bounty/program.ts`;
- `RECIPIENT_KEY_IDS` en `wrangler.toml`.
