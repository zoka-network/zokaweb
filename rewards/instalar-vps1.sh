#!/usr/bin/env bash
# Installs the rewards service on VPS 1 (the mainnet explorer node), as root,
# from the folder this file is in, once the mainnet is running. Expects, made
# before (README.md):
#   /var/lib/zoka-rewards/wallets/rewards.json   the wallet
#   /root/rewards.password                       its password (root only)
#   hashes.json, next to this file               the codes' SHA-256 and amounts
# It touches neither the node nor its data. The tunnel of api.zoka.network
# gets one rule more, for /rewards/; its old config is kept.
# It can be run again: rewards already loaded stay as they are.
set -euo pipefail
SRC=$(cd "$(dirname "$0")" && pwd)
DATA=/var/lib/zoka-rewards
TUNNEL=/etc/cloudflared/mainnet.yml
HOST=api.zoka.network

for f in "$DATA/wallets/rewards.json" /root/rewards.password "$SRC/rewards.py" "$SRC/zoka-rewards.service" "$SRC/hashes.json" "$TUNNEL"; do
    [ -s "$f" ] || { echo "Falta $f"; exit 1; }
done
# The rehearsal chain answers on the same port before launch day.
systemctl is-active --quiet zoka-mainnet || { echo "zoka-mainnet no está en marcha: esto se instala después del día L"; exit 1; }
if systemctl is-active --quiet zoka-mainnet-ensayo; then echo "el ensayo sigue encendido: apagalo antes"; exit 1; fi

id zoka-rewards >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --no-create-home --shell /usr/sbin/nologin zoka-rewards
install -d -m 0755 /opt/zoka-rewards
install -m 0644 "$SRC/rewards.py" /opt/zoka-rewards/rewards.py
chown -R zoka-rewards:zoka-rewards "$DATA"
chmod 0700 "$DATA"
chmod 0600 /root/rewards.password

# The codes go in as the service's own user, so the database is its own.
runuser -u zoka-rewards -- python3 /opt/zoka-rewards/rewards.py load /dev/stdin --data "$DATA" < "$SRC/hashes.json"

install -m 0644 "$SRC/zoka-rewards.service" /etc/systemd/system/zoka-rewards.service
systemctl daemon-reload
systemctl enable zoka-rewards
SINCE=$(date '+%Y-%m-%d %H:%M:%S')
systemctl restart zoka-rewards
sleep 3
systemctl is-active zoka-rewards
curl -s --max-time 10 http://127.0.0.1:9310/rewards/status; echo
echo "== la billetera (la primera lectura puede tardar un minuto y medio)"
WALLET=
for _ in $(seq 1 60); do
    # Run again with claims in line, it pays before it says it is ready.
    WALLET=$(journalctl -u zoka-rewards -o cat --no-pager --since "$SINCE" | grep -m1 -E "the wallet is ready|waiting: |: sent " || true)
    [ -z "$WALLET" ] || break
    sleep 3
done
echo "${WALLET:-sigue leyendo: mirá journalctl -u zoka-rewards}"
case "$WALLET" in *"waiting: "*) echo "OJO: todavía no puede pagar los premios" ;; esac

if ! grep -q 'path: \^/rewards/' "$TUNNEL"; then
    cp -a "$TUNNEL" "$TUNNEL.antes-rewards-$(date +%Y%m%d-%H%M%S)"
    python3 - "$TUNNEL" "$HOST" <<'PY'
import sys
path, host = sys.argv[1:]
text = open(path).read()
rule = f"  - hostname: {host}\n"
block = (rule + "    path: ^/rewards/\n"
         "    service: http://127.0.0.1:9310\n"
         "    originRequest:\n"
         "      connectTimeout: 10s\n")
assert text.count(rule) == 1, "unexpected tunnel config"
open(path, "w").write(text.replace(rule, block + rule, 1))
PY
fi
cloudflared tunnel --config "$TUNNEL" ingress validate
cloudflared tunnel --config "$TUNNEL" ingress rule "https://$HOST/rewards/status"
cloudflared tunnel --config "$TUNNEL" ingress rule "https://$HOST/status"
systemctl restart zoka-mainnet-tunnel
sleep 8
echo "== desde afuera"
curl -s --max-time 15 "https://$HOST/rewards/status"; echo
curl -s --max-time 15 -o /dev/null -w "$HOST/status: %{http_code}\n" "https://$HOST/status"
echo "Servicio de premios instalado."
