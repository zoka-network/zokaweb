# Anuncio de la mainnet (borrador)

Borrador del 23/12/2026, aprobado el 24/12. Sale en dos momentos:

1. **T−7, el aviso de la fecha** (al final de este archivo): una semana antes,
   en Discord, X y zoka.network. Lleva solo la fecha y la hora de apertura.
2. **El día L, el anuncio:** dos versiones en cada idioma, una larga
   (zoka.network, la release de GitHub y GitLab, un hilo en X) y una corta
   para Discord, que con los marcadores completos queda por debajo de los
   2.000 caracteres.

## Marcadores

Todo lo que se completa el día L está entre corchetes. Para encontrarlo, buscá
`[` en este archivo.

| Marcador | Qué va | De dónde sale |
| --- | --- | --- |
| `[HORA DE APERTURA UTC]` | La fecha y la hora de apertura, en UTC, por ejemplo «AAAA-MM-DD HH:MM UTC» | El `--opening` de `scripts/mainnet-genesis.py` (`economics::QUANTIC_PQ_MAINNET_OPENING`) |
| `[HASH DEL BLOQUE 1]` | Los 64 caracteres hexadecimales del bloque 1 | `economics::QUANTIC_PQ_MAINNET_GENESIS`, o `genesis-block.json` del día L |
| `[VERSIÓN]` | Las versiones publicadas: nodo y minero CLI, ZSilent, ZKAPriv | Las releases del día L |
| `[ENLACES: …]` | Cada enlace; después de los dos puntos dice cuál | Las releases del día L. Los fijos ya están puestos (23/12): billetera web en app.zoka.network, ZokaScan en explorer.zoka.network, la Tesorería, el API, las guías, las recompensas y el pool (pool.zoka.network, Stratum en el 4444) |

Antes de enviar:

- La página Tesorería tiene que mostrar las tres billeteras con sus claves de
  vista, y `https://api.zoka.network/supply/circulating` tiene que responder.
- Si el pool de la mainnet no abre el día L, se borran los párrafos «Mine» y
  «Minar» (y la línea del pool en las versiones cortas).
- El anuncio no lleva descargos sobre revisiones externas ni otras fechas que
  la de apertura.

---

## English · full version

### Zoka Quantic Mainnet opens on [HORA DE APERTURA UTC]

Zoka Quantic is a proof-of-work blockchain with private payments by default.
Its private pool is post-quantum by design: every payment carries a STARK proof
built on hash functions, with no trusted setup; each note is sealed for its
recipient with X-Wing (ML-KEM-768 + X25519); and nodes and checkpoints sign
with ML-DSA-65. The mainnet runs the protocol that Zoka Quantic Testnet has run
since 11 November 2026.

Block 1 is fixed in the release binaries by its hash, and a node accepts no
other block 1:

`[HASH DEL BLOQUE 1]`

From the opening, anyone can mine block 2 and every block after it.

#### What a payment shows, and what it does not

A payment publishes no address, key or note of its sender, no recipient and no
amount: the network checks a zero-knowledge proof instead. What stays public is
that a payment happened, its shape (two, four or eight inputs), its fee, its
size and timing, and every block reward. Peers and relays can see your IP
address unless you turn on Tor mode. This is strong payment privacy, not a
promise of perfect anonymity against every observer.

#### The parameters

| | |
| --- | --- |
| Coin | ZOKA · 23,000,000 at most · 1 ZOKA = 1,000,000 atoms |
| Blocks | One every 120 seconds on average · RandomX (`rx/0`), mined with XMRig |
| Difficulty | Starts at 16 bits; ASERT adjusts it with every block, half-life 30 minutes |
| Reward | 12 ZOKA per block for 1,051,200 blocks, then 6 ZOKA for 897,600; fees only after that. Spendable after 60 blocks |
| Payments | Up to 16 per block, about 11,500 a day · fee 0.0002, 0.0004 or 0.0008 ZOKA, the same for everyone |
| Addresses | `ZQ…`, always 63 characters · full form `ZQKEY…` |
| Proofs | Version 5 from block 1: the testnet's version 4 with nullifiers a view key can see |

The full list is in section 2.1 of the whitepaper 3.0: https://zoka.network/ZOKA_Quantic_Whitepaper.pdf.
The payment limit is raised by an upgrade once blocks carry more than eight
payments on average for a week: https://github.com/zoka-network/zokanetwork/blob/main/docs/MAINNET-CAPACITY.md.

#### The opening

No block after block 1 may carry a time earlier than the opening. Nodes build
block 2 from 30 minutes before the opening and date it at the opening, so
nobody can backdate the start to mine cheap blocks. Mining before the opening
only puts the chain ahead of schedule, and the difficulty rises. If many miners
arrive at once, blocks come faster for an hour or two until ASERT catches up:
that brings the schedule forward, and it adds no coins.

#### The premine, plainly

Block 1 pays a premine of 5,000,000 ZOKA, 21.7% of the 23,000,000 cap. It is
the project's treasury, in three wallets:

- **Development, 2,500,000:** 500,000 at launch for the work and its costs; the
  other 2,000,000 released in 24 monthly steps of 83,333.33.
- **Liquidity, 1,500,000:** markets on exchanges.
- **Community, 1,000,000:** bug rewards, grants and contributors.

Block 1 pays all of it to Development. In the first blocks after the opening,
three payments move 1,500,000 to Liquidity, 1,000,000 to Community and 500,000
to the team's operations wallet, which pays for the work and is not published.

The three treasury wallets publish their full view keys on the Treasury page:
https://explorer.zoka.network/treasury. There, or by pasting a key into your own wallet,
anyone can read what each wallet holds and every coin that leaves it. On the
mainnet a full view key carries the nullifier key, so it sees every spend, even
one that left no record for it. A view key cannot spend. The Development schedule is a commitment we publish, not a
rule the network enforces; the view keys are how you check it. The circulating
supply leaves out what the treasury holds:
https://api.zoka.network/supply/circulating.

#### Checkpoints, plainly

The team signs checkpoints. A checkpoint says which block is the canonical one
at a height, and nodes do not follow a branch that contradicts the latest one,
even with more work. At launch there are three team keys, on the team's PC and
two servers, and a checkpoint counts with two of them. They cannot create
coins, spend anyone's funds or make an invalid block valid: every node still
validates every block.

Within six months, three operators outside the team add their keys, and a
checkpoint then needs four of six: neither the team nor the outside operators
can sign one alone. That change comes at a height announced in advance. As the
chain grows, the team's checkpoints are retired, with a public criterion.

#### Never restarted

The mainnet never restarts. Every change is a network upgrade at an announced
height, tried first on Zoka Quantic Testnet, which keeps running for that.
Testnet coins never become mainnet coins.

#### Get started

Version [VERSIÓN]. One app per network: from today, ZSilent and ZKAPriv are the
mainnet apps, and the testnet ones are called ZSilent Testnet and ZKAPriv
Testnet.

- **ZSilent**, the wallet with its own node and a Stratum server for XMRig
  (Windows): [ENLACES: ZSilent]
- **ZKAPriv**, the Android wallet that makes each proof on the phone:
  [ENLACES: ZKAPriv]
- **CLI miner**, the node, a wallet and XMRig scripts (Windows, Linux):
  [ENLACES: CLI miner]
- **Web wallet**, nothing to install: https://app.zoka.network
- **ZokaScan**, the explorer and the Treasury page: https://explorer.zoka.network
- **Public API:** https://api.zoka.network

#### Mine

Mine through your own node with XMRig, or through the official pool without
custody: each block it finds pays its miners in its own coinbase, and its fee
is 1%, paid to a pool wallet whose view key is published. Its page is
https://pool.zoka.network, and XMRig points at `stratum.pool.zoka.network:4444`.

#### Verify before you run

Every release publishes `SHA256SUMS.txt` and `SHA256SUMS.txt.sig`, a signature
made with Zoka's release key, Ed25519 and ML-DSA-65 at once. Its fingerprint:

```text
61c2afa5 67d79ad5 c43a89c5 82656f55 ffc888a5 4ac06ddc 8445dece 63ed5c99
```

Check it with `zoka release verify SHA256SUMS.txt`, or with OpenSSL 3.5 and no
Zoka software: https://github.com/zoka-network/zokanetwork/blob/main/docs/release-verification.md.

#### Exchanges

The exchange kit is the one tested on the testnet, with `--network mainnet`.
Deposit addresses are ordinary `ZQ…` addresses with the customer's code inside,
and the wallet server never pays a withdrawal twice:
https://github.com/zoka-network/zokanetwork/blob/main/docs/EXCHANGE-INTEGRATION.md#9-on-the-mainnet.

#### Bugs

Found a vulnerability? Write to zokanetwork@proton.me instead of opening a
public issue. Rewards go up to 50,000 ZOKA for a critical bug and are paid
from the Community wallet, so anyone can see what was paid. Rules and amounts: https://github.com/zoka-network/zokanetwork/blob/main/SECURITY.md#rewards.

Verify what is true. Reveal nothing else.

— Natosh Zoka, core dev @ ZokaNetwork

---

## English · Discord version

**Zoka Quantic Mainnet is open · [HORA DE APERTURA UTC]**
Private payments by default, with a post-quantum private pool: STARK proofs, X-Wing, ML-DSA. Coin: **ZOKA**.

Block 1: `[HASH DEL BLOQUE 1]`
• 23M ZOKA at most · 2-minute blocks · XMRig (rx/0) · difficulty from 16 bits, ASERT
• Addresses `ZQ…`, 63 characters · up to 16 payments per block

**The premine, plainly:** 5M ZOKA in block 1 (21.7%), the project's treasury: Development 2.5M (500k at launch, then 83,333.33 a month for 24 months), Liquidity 1.5M, Community 1M. Their view keys are public on the Treasury page: https://explorer.zoka.network/treasury
**Checkpoints are the team's:** 2 of 3 team keys at launch, 4 of 6 with three outside operators within 6 months, retired as the chain grows.

Downloads [VERSIÓN] (ZSilent, ZKAPriv, CLI miner, web wallet): https://zoka.network
Verify: `zoka release verify SHA256SUMS.txt` · key 61c2afa5…63ed5c99
Pool without custody, 1% fee: https://pool.zoka.network · `stratum.pool.zoka.network:4444`
Testnet coins never become mainnet coins.

---

## Castellano · versión larga

### Zoka Quantic Mainnet abre el [HORA DE APERTURA UTC]

Zoka Quantic es una blockchain de prueba de trabajo con pagos privados por
defecto. Su pool privado es postcuántico de diseño: cada pago lleva una prueba
STARK hecha con funciones hash, sin ceremonia de confianza; cada nota va
cifrada para quien la recibe con X-Wing (ML-KEM-768 + X25519), y los nodos y
los checkpoints firman con ML-DSA-65. La mainnet corre el protocolo que corre
Zoka Quantic Testnet desde el 11 de noviembre de 2026.

El bloque 1 está fijo en los binarios de la release por su hash, y un nodo no
acepta otro bloque 1:

`[HASH DEL BLOQUE 1]`

Desde la apertura, cualquiera puede minar el bloque 2 y todos los siguientes.

#### Qué muestra un pago y qué no

Un pago no publica ninguna dirección, clave ni nota de quien paga, ni quién
recibe ni cuánto: la red verifica una prueba de conocimiento cero. Queda
público que hubo un pago, su forma (dos, cuatro u ocho entradas), su comisión,
su tamaño y su hora, y cada recompensa de bloque. Los pares y los relays pueden
ver tu IP, salvo que actives el modo Tor. Es privacidad fuerte en los pagos,
no una promesa de anonimato perfecto frente a cualquier observador.

#### Los parámetros

| | |
| --- | --- |
| Moneda | ZOKA · 23.000.000 como máximo · 1 ZOKA = 1.000.000 atoms |
| Bloques | Uno cada 120 segundos en promedio · RandomX (`rx/0`), minado con XMRig |
| Dificultad | Arranca en 16 bits; la ASERT la ajusta en cada bloque, con vida media de 30 minutos |
| Recompensa | 12 ZOKA por bloque durante 1.051.200 bloques, después 6 ZOKA durante 897.600; después, solo comisiones. Se puede gastar a los 60 bloques |
| Pagos | Hasta 16 por bloque, unos 11.500 por día · comisión de 0,0002, 0,0004 u 0,0008 ZOKA, igual para todos |
| Direcciones | `ZQ…`, siempre de 63 caracteres · forma completa `ZQKEY…` |
| Pruebas | Versión 5 desde el bloque 1: la versión 4 de la testnet con nullifiers que una clave de vista puede ver |

La lista completa está en la sección 2.1 del whitepaper 3.0:
https://zoka.network/ZOKA_Quantic_Whitepaper.pdf. El tope de pagos se sube con una actualización cuando
los bloques llevan más de ocho pagos en promedio durante una semana:
https://github.com/zoka-network/zokanetwork/blob/main/docs/MAINNET-CAPACITY.md.

#### La apertura

Ningún bloque después del 1 puede tener una hora anterior a la apertura. Los
nodos arman el bloque 2 desde 30 minutos antes y lo fechan en la apertura, así
nadie puede fechar el arranque hacia atrás para minar bloques baratos. Minar
antes de hora solo adelanta la cadena respecto del horario, y la dificultad
sube. Si llegan muchos mineros juntos, los bloques salen más rápido durante una
o dos horas, hasta que la ASERT alcanza: eso adelanta el calendario, no suma
monedas.

#### El premine, de frente

El bloque 1 paga un premine de 5.000.000 ZOKA, el 21,7 % del tope de
23.000.000. Es la tesorería del proyecto, en tres billeteras:

- **Desarrollo, 2.500.000:** 500.000 al lanzar, para el trabajo y sus costos;
  los otros 2.000.000 salen en 24 tramos mensuales de 83.333,33.
- **Liquidez, 1.500.000:** mercados en exchanges.
- **Comunidad, 1.000.000:** recompensas por fallas, becas y contribuidores.

El bloque 1 le paga todo a Desarrollo. En los primeros bloques después de la
apertura, tres pagos mueven 1.500.000 a Liquidez, 1.000.000 a Comunidad y
500.000 a la billetera de operaciones del equipo, que paga el trabajo y no se
publica.

Las tres billeteras de la tesorería publican su clave de vista completa en la
página Tesorería: https://explorer.zoka.network/treasury. Ahí, o pegando una clave en tu
propia billetera, cualquiera ve cuánto tiene cada una y cada moneda que sale.
En la mainnet la clave de vista completa lleva la clave de nullifiers, así que
ve cada gasto, aunque el pago no haya dejado nada para ella. Una clave de vista
no deja gastar. El calendario de Desarrollo es un
compromiso que publicamos, no una regla que imponga la red: las claves de
vista son la forma de controlarlo. El circulante deja afuera lo que tiene la
tesorería: https://api.zoka.network/supply/circulating.

#### Los checkpoints, de frente

Los checkpoints los firma el equipo. Un checkpoint dice cuál es el bloque
canónico a una altura, y los nodos no siguen una rama que lo contradiga,
aunque tenga más trabajo. Al lanzar hay tres claves del equipo, en la PC del
equipo y en dos servidores, y un checkpoint vale con dos de ellas. No pueden
crear monedas, gastar fondos de nadie ni volver válido un bloque inválido:
cada nodo sigue validando cada bloque.

Dentro de los seis meses, tres operadores de afuera del equipo suman sus
claves, y desde ahí un checkpoint pide cuatro de seis: ni el equipo ni los de
afuera alcanzan solos. El cambio llega a una altura anunciada de antemano. A
medida que crezca la cadena, los checkpoints del equipo se retiran, con un
criterio público.

#### No se reinicia nunca

La mainnet no se reinicia. Cada cambio es una actualización de red a una
altura anunciada, probada antes en Zoka Quantic Testnet, que sigue andando
para eso. Las monedas de la testnet nunca pasan a la mainnet.

#### Para empezar

Versión [VERSIÓN]. Una app por red: desde hoy, ZSilent y ZKAPriv son las de la
mainnet, y las de la testnet se llaman ZSilent Testnet y ZKAPriv Testnet.

- **ZSilent**, la billetera con su propio nodo y un servidor Stratum para
  XMRig (Windows): [ENLACES: ZSilent]
- **ZKAPriv**, la billetera de Android que arma cada prueba en el teléfono:
  [ENLACES: ZKAPriv]
- **Minero CLI**, el nodo, una billetera y los scripts de XMRig (Windows,
  Linux): [ENLACES: minero CLI]
- **Billetera web**, sin instalar nada: https://app.zoka.network
- **ZokaScan**, el explorador y la página Tesorería: https://explorer.zoka.network
- **API pública:** https://api.zoka.network

#### Minar

Miná con XMRig a través de tu propio nodo, o en el pool oficial sin custodia:
cada bloque que encuentra les paga a sus mineros en su propia coinbase, y su
comisión es del 1 %, que va a una billetera del pool con la clave de vista
publicada. Su página es https://pool.zoka.network, y XMRig apunta a
`stratum.pool.zoka.network:4444`.

#### Verificá antes de abrir

Cada release publica `SHA256SUMS.txt` y `SHA256SUMS.txt.sig`, una firma hecha
con la clave de releases de Zoka, Ed25519 y ML-DSA-65 a la vez. Su huella:

```text
61c2afa5 67d79ad5 c43a89c5 82656f55 ffc888a5 4ac06ddc 8445dece 63ed5c99
```

Comprobala con `zoka release verify SHA256SUMS.txt`, o con OpenSSL 3.5 sin
ningún programa de Zoka: https://github.com/zoka-network/zokanetwork/blob/main/docs/release-verification.md.

#### Exchanges

El kit para exchanges es el probado en la testnet, con `--network mainnet`. Las
direcciones de depósito son direcciones `ZQ…` comunes con el código del cliente
adentro, y el servidor de billetera nunca paga dos veces un retiro:
https://github.com/zoka-network/zokanetwork/blob/main/docs/EXCHANGE-INTEGRATION.md#9-on-the-mainnet.

#### Fallas

¿Encontraste una vulnerabilidad? Escribí a zokanetwork@proton.me en vez de
abrir un issue público. Las recompensas llegan a 50.000 ZOKA por una falla
crítica y se pagan desde la billetera Comunidad, así que cualquiera ve lo que
se pagó. Reglas y montos: https://github.com/zoka-network/zokanetwork/blob/main/SECURITY.md#rewards.

Verify what is true. Reveal nothing else.

— Natosh Zoka, core dev @ ZokaNetwork

---

## Castellano · versión para Discord

**Zoka Quantic Mainnet abrió · [HORA DE APERTURA UTC]**
Pagos privados por defecto, con un pool privado postcuántico: pruebas STARK, X-Wing, ML-DSA. Moneda: **ZOKA**.

Bloque 1: `[HASH DEL BLOQUE 1]`
• 23M ZOKA como máximo · bloques de 2 minutos · XMRig (rx/0) · dificultad desde 16 bits, ASERT
• Direcciones `ZQ…`, de 63 caracteres · hasta 16 pagos por bloque

**El premine, de frente:** 5M ZOKA en el bloque 1 (21,7 %), la tesorería del proyecto: Desarrollo 2,5M (500.000 al lanzar y después 83.333,33 por mes durante 24 meses), Liquidez 1,5M, Comunidad 1M. Sus claves de vista son públicas en la página Tesorería: https://explorer.zoka.network/treasury
**Los checkpoints son del equipo:** 2 de 3 claves del equipo al lanzar, 4 de 6 con tres operadores de afuera dentro de los 6 meses, y se retiran a medida que crece la cadena.

Descargas [VERSIÓN] (ZSilent, ZKAPriv, minero CLI, billetera web): https://zoka.network
Verificá: `zoka release verify SHA256SUMS.txt` · clave 61c2afa5…63ed5c99
Pool sin custodia, comisión del 1 %: https://pool.zoka.network · `stratum.pool.zoka.network:4444`
Las monedas de la testnet nunca pasan a la mainnet.

---

## Aviso de la fecha (T−7)

Una semana antes del día L. El marcador es el mismo que en el anuncio:
`[HORA DE APERTURA UTC]`, que en este aviso también lleva el día de la semana.
No hay hash ni versiones: salen el día L.

### English

**Zoka Quantic Mainnet opens on [HORA DE APERTURA UTC]**
The date is set. Block 1, the premine, is mined a few hours before the opening and its hash goes into the release binaries; no block after it can carry a time earlier than the opening, so nobody can start early.
• ZOKA · 23M at most · 2-minute blocks · RandomX with XMRig · private payments in a post-quantum pool (STARK, X-Wing, ML-DSA)
• On the day: ZSilent, ZKAPriv, the CLI miner, the web wallet at https://app.zoka.network, ZokaScan at https://explorer.zoka.network and the pool at https://pool.zoka.network (`stratum.pool.zoka.network:4444`)
• Verify every download: `zoka release verify SHA256SUMS.txt` · key 61c2afa5…63ed5c99
• Exchanges: the kit is ready, https://github.com/zoka-network/zokanetwork/blob/main/docs/EXCHANGE-INTEGRATION.md#9-on-the-mainnet · zokanetwork@proton.me
Zoka Quantic Testnet keeps running. Testnet coins never become mainnet coins.

### Castellano

**Zoka Quantic Mainnet abre el [HORA DE APERTURA UTC]**
La fecha está fijada. El bloque 1, el del premine, se mina unas horas antes de la apertura y su hash va adentro de los binarios de la release; ningún bloque después puede tener una hora anterior a la apertura, así que nadie arranca antes.
• ZOKA · 23M como máximo · bloques de 2 minutos · RandomX con XMRig · pagos privados en un pool postcuántico (STARK, X-Wing, ML-DSA)
• Ese día: ZSilent, ZKAPriv, el minero CLI, la billetera web en https://app.zoka.network, ZokaScan en https://explorer.zoka.network y el pool en https://pool.zoka.network (`stratum.pool.zoka.network:4444`)
• Verificá cada descarga: `zoka release verify SHA256SUMS.txt` · clave 61c2afa5…63ed5c99
• Exchanges: el kit está listo, https://github.com/zoka-network/zokanetwork/blob/main/docs/EXCHANGE-INTEGRATION.md#9-on-the-mainnet · zokanetwork@proton.me
Zoka Quantic Testnet sigue andando. Las monedas de la testnet nunca pasan a la mainnet.
