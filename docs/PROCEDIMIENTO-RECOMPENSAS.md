# Procedimiento del programa de recompensas

Cómo se atiende cada reporte que llega por `zoka.network/#bounty` o por
correo a `zokanetwork@proton.me`, desde que entra hasta que se paga. Las
reglas públicas son las de la página y las de `SECURITY.md` del repositorio
del nodo; este documento es el trabajo de adentro. Si una regla cambia, se
cambia en los tres lugares a la vez (`src/components/zoka/bounty/program.ts`
y `SECURITY.md`; con `ZOKA_NODE_REPO` apuntando al repositorio del nodo,
`src/test/bounty.test.tsx` compara los montos y los plazos).

## Plazos que prometemos

| Paso | Plazo |
| --- | --- |
| Primera respuesta, con el número del reporte | 3 días hábiles |
| Severidad acordada con quien reporta | antes de publicar el arreglo |
| Publicación de los detalles | después del arreglo, a más tardar 90 días desde el reporte, salvo otra fecha acordada |
| Pago | cuando el arreglo está publicado y la mainnet en marcha |

## 1. Recibir

- **Por el formulario:** llega un correo PGP/MIME a Proton con asunto
  `[Zoka] Bug bounty report ZB-XXXXXX`. Proton lo descifra solo. Adentro está
  el reporte en texto: título, componente, severidad que propone, versión,
  descripción, pasos, impacto, contacto, dirección `ZQ…` para el pago y si
  quiere figurar con nombre o anónimo.
- **Por correo directo:** se le asigna un número con la misma forma
  (`ZB-` y seis caracteres de `0123456789ABCDEFGHJKMNPQRSTVWXYZ`) para tratar
  igual a todos.
- Anotar el reporte en el registro privado del equipo: número, fecha y hora
  UTC de llegada (decide quién llegó primero), componente, severidad
  propuesta, contacto, estado. El registro no va a ningún repositorio público.
- Si no trae contacto, no hay a quién responder: se trabaja igual y se
  publica el agradecimiento como anónimo.
- Responder dentro de los 3 días hábiles con la plantilla **A**.

## 2. Reproducir

- Siempre en una cadena local (`--network regtest`) o en la testnet, nunca en
  la mainnet ni contra billeteras ajenas.
- Si faltan datos para reproducirlo, plantilla **B**. El plazo de 90 días
  sigue corriendo igual; si quien reporta no contesta en 30 días, se cierra
  con lo que haya.
- Si es el mismo fondo que un reporte anterior, plantilla **D** (cuenta el
  primero en llegar, por la hora UTC del registro).
- Si está fuera del alcance (Zenith, bibliotecas de terceros usadas como
  corresponde, ataques que necesitan el dispositivo de la víctima o
  ingeniería social, volumen puro, sitios que no sirven el código de la
  billetera web), plantilla **E**, explicando por qué.

## 3. Fijar la severidad

Con la tabla de la página: la severidad pone el techo y el impacto y la
calidad del reporte ponen el monto adentro del techo.

| Severidad | Hasta | Ejemplos |
| --- | --- | --- |
| Crítica | 50.000 ZOKA | crear valor, gastar notas ajenas, un doble gasto que un nodo acepta, una prueba que verifica algo falso |
| Alta | 15.000 ZOKA | revelar quién pagó a quién o cuánto; checkpoints sin k firmas híbridas válidas; una división de la cadena entre nodos al día; una billetera que paga dos veces o a una dirección que no revisó |
| Media | 3.000 ZOKA | colgar nodos o billeteras con entradas chicas; saldo equivocado; filtrar una clave de vista o el contenido de una billetera |
| Baja | 500 ZOKA | casos que piden condiciones poco probables o que filtran poco |

- Una prueba o un programa corto que lo reproduce vale más que una
  descripción.
- Mirar el tope del primer año: 200.000 ZOKA en total (el 20 % del millón de
  la billetera Community). Llevar la suma en el registro.
- Proponer la severidad con la plantilla **C** y esperar la respuesta antes de
  publicar el arreglo. Si no hay acuerdo, decide el equipo y lo explica.

## 4. Arreglar

- En una rama privada, sin mencionar el problema en el nombre de la rama ni
  en los mensajes de los commits hasta que salga la versión.
- La prueba que reproduce el fallo entra con el arreglo.
- Si toca consenso: activación por altura (`proof_version_allowed` y la
  familia), nunca reiniciar la cadena.
- Versión firmada como siempre (`zoka release sign`), nodos de los VPS
  actualizados, aviso por Discord sin detalles del fallo.
- Contarle a quien reportó que el arreglo salió, con la versión.

## 5. Publicar

- Después del arreglo y a más tardar a los 90 días del reporte, salvo que se
  haya acordado otra fecha: una nota en el repositorio del nodo (en
  `docs/`) con qué pasaba, desde qué versión, cómo se arregló y a quién se
  agradece (si quiso nombre).
- Quien reportó puede escribir sobre el tema desde ese momento.

## 6. Pagar

- Solo con el arreglo publicado y la mainnet en marcha, a la dirección `ZQ…`
  que dio quien reportó (de la mainnet, 63 caracteres). Si dio una de la
  testnet o ninguna, pedirla con la plantilla **F** antes de pagar.
- Se paga desde la billetera Community, cuya clave de vista es pública: el
  pago se ve en la página de tesorería del explorador. Anotar el hash de la
  transacción en el registro.
- No son elegibles el equipo ni quien cobra por trabajar en Zoka. Romper las
  reglas de prueba, usar el fallo contra fondos ajenos o publicarlo antes del
  arreglo deja sin recompensa.
- Responder con la plantilla **F** (pago hecho).
- Sumar la entrada al Salón de la fama de la página, si quien reportó lo
  aceptó: `hallOfFame` en `src/components/zoka/bounty/program.ts`
  (`name`, `title`, `severity`, `amount`, `date`), correr las pruebas y
  publicar el sitio como siempre.

## Después del día L

- En `SECURITY.md` del nodo, agregar arriba un enlace a
  `https://zoka.network/#bounty` como lugar principal para reportar (con el
  formulario cifrado), dejando el correo como alternativa.
- En la sección, el panel de la mainnet de «Every payment, in the open»
  cambia solo a la página de tesorería del explorador cuando
  `MAINNET_LIVE` pasa a verdadero.

---

## Plantillas de respuesta (en inglés)

Firmar siempre como «The Zoka team». Responder desde `zokanetwork@proton.me`;
si quien reporta mandó su clave pública, cifrar la respuesta.

### A. Acuse de recibo

```text
Subject: Re: [Zoka] Bug bounty report ZB-XXXXXX

Hello,

Thank you for your report. We received it on <date, UTC> and it is now
ZB-XXXXXX: please keep that number in the subject of any reply.

We are reproducing it on a local chain and will come back to you with what
we find and the severity we propose. Until the fix ships, please keep the
details private, as the rules of the program ask.

The Zoka team
```

### B. Pedido de datos

```text
Subject: Re: [Zoka] Bug bounty report ZB-XXXXXX

Hello,

We are working on ZB-XXXXXX and could not reproduce it yet. Could you send
us:

- <the version or commit you used>
- <the exact command, transaction or input>
- <what you saw, and what you expected>

A test or a short program that shows the issue helps most, and it also
counts towards the reward.

The Zoka team
```

### C. Severidad propuesta

```text
Subject: Re: [Zoka] Bug bounty report ZB-XXXXXX

Hello,

We reproduced ZB-XXXXXX. Thank you, it is a real issue.

We propose the severity <Critical/High/Medium/Low>, because <impact in one
or two sentences>. Under the program's table that means a reward of
<amount> ZOKA, paid once the fix has shipped and the mainnet is live.

Please tell us if you see it differently. We plan to ship the fix in
<version> around <date> and to publish the details by <date>, at most 90
days after your report. When we publish, do you want to be credited by
name (and which one), or stay anonymous?

The Zoka team
```

### D. Duplicado

```text
Subject: Re: [Zoka] Bug bounty report ZB-XXXXXX

Hello,

Thank you for ZB-XXXXXX. The same root cause was reported to us earlier,
on <date, UTC>, and under the program's rules the first report of an issue
is the one rewarded.

We will let you know when the fix ships. If you found something the first
report did not cover, tell us and we will look at it again.

The Zoka team
```

### E. Fuera del alcance

```text
Subject: Re: [Zoka] Bug bounty report ZB-XXXXXX

Hello,

Thank you for taking the time to write ZB-XXXXXX. We looked at it and it
falls outside the program's scope: <the reason, e.g. it needs control of
the victim's device / it is about a third-party library used as intended /
it is plain traffic volume>.

<If there is something to fix anyway: We will still change <what>, thank
you.> If you think we misread it, reply with more detail and we will look
again.

The Zoka team
```

### F. Pago hecho

```text
Subject: Re: [Zoka] Bug bounty report ZB-XXXXXX

Hello,

The fix for ZB-XXXXXX shipped in <version>, and we have paid your reward:
<amount> ZOKA to <ZQ… address>, in transaction <hash>. The payment comes
from the Community wallet, so anyone can check it on the treasury page of
the explorer.

<Credit: You are now in the hall of fame at https://zoka.network/#bounty
as <name>. / As you asked, the hall of fame lists you as anonymous.>

Thank you for helping keep Zoka safe.

The Zoka team
```

Si todavía falta la dirección de la mainnet, cambiar el primer párrafo por:

```text
The fix for ZB-XXXXXX shipped in <version>, and your reward of <amount>
ZOKA is ready. Please send us the mainnet address (63 characters, starting
with ZQ) to pay it to.
```
