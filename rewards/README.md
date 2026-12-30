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

## Ponerlo en marcha (después del día L)

1. En el VPS 1, crear la billetera con el binario de la mainnet:
   `zoka-mainnet quantic-pq-wallet new --network mainnet --dir /var/lib/zoka-rewards --name rewards --password-file /root/rewards.password`
   (queda en `/var/lib/zoka-rewards/wallets/rewards.json`). El archivo de la
   contraseña va en 0600. Guardar las 24 palabras fuera del VPS.
2. Desde Comunidad, después del bloque 62, mandarle el total de los premios y
   1 ZOKA para comisiones.
3. Copiar a una carpeta del VPS `rewards.py`, `zoka-rewards.service`,
   `instalar-vps1.sh` y `hashes.json` (los códigos en claro nunca salen de la
   PC), y correr `bash instalar-vps1.sh`. Se niega si el ensayo sigue
   encendido.
4. Con `MAINNET_LIVE` en `true`, la página pregunta al servicio. Antes de eso
   muestra el formulario apagado y no consulta nada.

## Manejarlo

```sh
runuser -u zoka-rewards -- python3 /opt/zoka-rewards/rewards.py summary   # cuántos y cuánto, por estado
runuser -u zoka-rewards -- touch /var/lib/zoka-rewards/paused             # pausa: ni reclamos ni pagos
rm /var/lib/zoka-rewards/paused                                           # sigue
journalctl -u zoka-rewards -f
```

El registro no guarda IP ni códigos. Nunca restaurar una copia vieja de
`rewards.sqlite` ni de la billetera sin mirar antes los pagos hechos.

## Rutas

| Ruta | Qué hace |
| --- | --- |
| `GET /rewards/status` | `state` (`before`, `open`, `closed`, `paused`, `unavailable`), `height`, `opens_at`, `closes_at`. |
| `POST /rewards/check` | `{code, address}`: el monto y la dirección, sin gastar el código. Con un código usado, su pago. |
| `POST /rewards/claim` | `{code, address}`: toma el código y pone el pago en la cola. |

Solo desde `https://zoka.network`; 20 pedidos por minuto y 10 códigos
equivocados por hora por IP.

## Pruebas

```sh
cd rewards && python -m unittest test_rewards
```
