# Premios de la Season 1

Quien ganó entra a `https://zoka.network/#bounty/claim`, pone el código que
recibió por correo y la dirección de su billetera, confirma y el premio le
llega en minutos. `rewards.py` hace esos pagos: corre en el VPS 1, al lado
del nodo de la mainnet, y la página le habla por
`https://api.zoka.network/rewards/`.

- **Ventana:** del bloque 5.000 de la mainnet al 20.000. Lo no reclamado
  queda en la billetera y vuelve a Comunidad.
- **Billetera aparte:** tiene solo el total de los premios más las
  comisiones. La de Comunidad nunca está en el servidor.
- **Un código paga una sola vez.** El servicio guarda solo el SHA-256 de cada
  código, con su monto. Un código usado muestra dónde está su pago.
- **Si se corta en medio de un pago**, al volver busca el pago en la
  billetera. Paga de nuevo solo si nunca salió o si venció sin entrar en un
  bloque.
- **Se frena solo** si la billetera muestra una salida que no es de ningún
  premio (por ejemplo, si se perdió la base). Lo dice en su registro.
- **Dice desde el primer día si puede pagar.** Mira su billetera al arrancar y
  una vez por hora (cada 5 minutos si algo está mal), y compara lo que tiene
  con lo que falta pagar.
- **Avisa si se atrasa.** `delayed` pasa a `true` con alguien esperando y 45
  minutos sin que salga ni entre un pago, o si en ese tiempo no podría pagar
  aunque nadie espere. La página se lo dice al ganador.

## Ponerlo en marcha (después del día L)

1. En el VPS 1, como root, crear la contraseña y la billetera con el binario
   de la mainnet. Las 24 palabras quedan en un archivo que solo lee root:
   guardarlas fuera del VPS y borrarlo.
   ```sh
   umask 077
   openssl rand -base64 24 > /root/rewards.password
   zoka-mainnet quantic-pq-wallet new --network mainnet --dir /var/lib/zoka-rewards --name rewards --password-file /root/rewards.password --json > /root/rewards.new.json
   zoka-mainnet quantic-pq-wallet publish-address --network mainnet --dir /var/lib/zoka-rewards --name rewards --password-file /root/rewards.password --json
   ```
   El último la publica y muestra su dirección corta (`ZQ…`, 63 letras).
2. Desde Comunidad, después del bloque 62, mandarle a esa dirección, en un
   solo envío, el total de los premios y 1 ZOKA para comisiones (cada pago
   cuesta 0,0002).
3. Copiar a una carpeta del VPS `rewards.py`, `zoka-rewards.service`,
   `instalar-vps1.sh` y `hashes.json` (los códigos en claro nunca salen de la
   PC), y correr `bash instalar-vps1.sh`. Se niega si el ensayo sigue
   encendido. Tiene que terminar con «the wallet is ready»: si dice «OJO:
   todavía no puede pagar los premios», la línea de arriba dice por qué. Se
   puede correr de nuevo: los códigos cargados quedan como están.
4. Con `MAINNET_LIVE` en `true`, la página pregunta al servicio. Antes de eso
   muestra el formulario apagado y no consulta nada.

## Manejarlo

```sh
runuser -u zoka-rewards -- python3 /opt/zoka-rewards/rewards.py summary   # cuántos y cuánto, por estado, y la billetera
runuser -u zoka-rewards -- touch /var/lib/zoka-rewards/paused             # pausa: ni reclamos ni pagos
rm /var/lib/zoka-rewards/paused                                           # sigue
journalctl -u zoka-rewards -f
```

El registro no guarda IP ni códigos. Nunca restaurar una copia vieja de
`rewards.sqlite` ni de la billetera sin mirar antes los pagos hechos.

- **El saldo se mira con `summary`.** El motor corrido a mano como root deja
  archivos que el servicio no puede abrir, y los pagos se frenan. Si pasó,
  `systemctl restart zoka-rewards` los recupera.
- **Reiniciar el servicio no corta un pago:** termina el que está haciendo.
- **Antes de reiniciar el nodo, la pausa.** Un pago que la billetera ya anotó
  y el nodo no llegó a recibir espera a vencer (unos 80 minutos), y la fila
  espera con él. No se pierde ni se paga dos veces.

## Rutas

| Ruta | Qué hace |
| --- | --- |
| `GET /rewards/status` | `state` (`before`, `open`, `closed`, `paused`, `unavailable`), `height`, `opens_at`, `closes_at`, `delayed`. |
| `POST /rewards/check` | `{code, address}`: el monto y la dirección, sin gastar el código. Con un código usado, su pago. |
| `POST /rewards/claim` | `{code, address}`: toma el código y pone el pago en la cola. |

Solo desde `https://zoka.network`; 20 pedidos por minuto y 10 códigos
equivocados por hora por IP.

## Pruebas

```sh
cd rewards && python -B test_rewards.py
```

## Ensayo en la testnet

`ensayo-testnet.sh` pone en el VPS 1 el mismo servicio, con el mismo
instalador y la misma regla del túnel, contra la testnet. La billetera, la
base y los códigos son del ensayo. Se niega si la mainnet ya está en marcha.

1. Códigos de prueba: `workers/bounty/tools/codigos.mjs` con una lista
   inventada, y su `hashes.json` al lado de los demás archivos. Nunca el real.
2. En el VPS, `bash ensayo-testnet.sh billetera`, y mandarle los ZKA.
3. La página, en una dirección aparte: compilar con
   `VITE_REWARDS_API=https://api.zoka.network/rewards` y subirla con
   `wrangler pages deploy … --branch canje-testnet`.
4. `bash ensayo-testnet.sh instalar <abre> <cierra> https://canje-testnet.zokaweb.pages.dev`,
   con dos bloques de la testnet.
5. Al terminar, `bash ensayo-testnet.sh quitar`.
