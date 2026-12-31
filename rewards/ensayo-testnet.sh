#!/usr/bin/env bash
# Rehearses the claims on the testnet, on VPS 1, as root, from the folder this
# file is in: the service, the unit and the installer of the mainnet with only
# the network, the names and the blocks changed. The wallet, the database, the
# user and the password are the rehearsal's own (zoka-rewards-ensayo).
#   bash ensayo-testnet.sh billetera                       makes the test wallet and prints its address
#   bash ensayo-testnet.sh instalar OPENS CLOSES ORIGIN    ORIGIN: the test page, https://…
#   bash ensayo-testnet.sh quitar                          stops it and takes its rule out of the tunnel
# It needs rewards.py, zoka-rewards.service, instalar-vps1.sh and a hashes.json
# of test codes next to it. Never the real one.
set -euo pipefail
SRC=$(cd "$(dirname "$0")" && pwd)
NAME=${ENSAYO:-zoka-rewards-ensayo}
DATA=/var/lib/$NAME
PASSWORD=/root/rewards-ensayo.password
TUNNEL=/etc/cloudflared/mainnet.yml
WALLET=(/usr/local/bin/zoka quantic-pq-wallet)

names() { sed -e "s#zoka-rewards#$NAME#g" -e "s#/root/rewards.password#$PASSWORD#g" "$1"; }

case "${1:-}" in
billetera)
    [ -s "$PASSWORD" ] || (umask 077; openssl rand -base64 24 >"$PASSWORD")
    install -d -m 0700 "$DATA"
    [ -s "$DATA/wallets/rewards.json" ] || (umask 077; "${WALLET[@]}" new --network testnet --dir "$DATA" --name rewards --password-file "$PASSWORD" --json >"/root/$NAME.new.json")
    "${WALLET[@]}" address --network testnet --dir "$DATA" --name rewards --password-file "$PASSWORD" --json | tail -1
    ;;
instalar)
    OPENS=${2:?opens-at} CLOSES=${3:?closes-at} ORIGIN=${4:?origin}
    if systemctl is-active --quiet zoka-rewards || systemctl is-active --quiet zoka-mainnet; then
        echo "la mainnet ya está en marcha: acá no se ensaya"; exit 1
    fi
    COPY=$(mktemp -d "/root/$NAME.XXXXXX")
    cp "$SRC/rewards.py" "$SRC/hashes.json" "$COPY/"
    names "$SRC/zoka-rewards.service" | sed \
        -e "s#zoka-mainnet.service#zoka-seed.service#" \
        -e "s#--network mainnet --zoka /usr/local/bin/zoka-mainnet --api http://127.0.0.1:9240#--network testnet --zoka /usr/local/bin/zoka --api http://127.0.0.1:9190#" \
        -e "s#--opens-at 5000 --closes-at 20000#--opens-at $OPENS --closes-at $CLOSES --origin $ORIGIN#" >"$COPY/$NAME.service"
    names "$SRC/instalar-vps1.sh" | sed \
        -e "/zoka-mainnet-ensayo/d" \
        -e "s#is-active --quiet zoka-mainnet ||#is-active --quiet zoka-seed ||#" >"$COPY/instalar-vps1.sh"
    if grep -nE -- "--network mainnet|zoka-mainnet |:9240|opens-at 5000" "$COPY/$NAME.service"; then
        echo "la unidad cambió y el ensayo no la supo adaptar"; exit 1
    fi
    bash "$COPY/instalar-vps1.sh"
    ;;
quitar)
    systemctl disable --now "$NAME" || true
    rm -f "/etc/systemd/system/$NAME.service"
    systemctl daemon-reload
    python3 - "$TUNNEL" <<'PY'
import re, sys
path = sys.argv[1]
text = open(path).read()
rule = re.compile(r"  - hostname: \S+\n    path: \^/rewards/\n    service: \S+\n    originRequest:\n      connectTimeout: 10s\n")
open(path, "w").write(rule.sub("", text))
PY
    grep -q '/rewards/' "$TUNNEL" && { echo "la regla sigue en $TUNNEL"; exit 1; }
    cloudflared tunnel --config "$TUNNEL" ingress validate
    systemctl restart zoka-mainnet-tunnel
    echo "Ensayo quitado. Quedan $DATA y $PASSWORD: la billetera puede tener saldo de prueba."
    ;;
*)
    sed -n '2,12p' "$0"; exit 2
    ;;
esac
