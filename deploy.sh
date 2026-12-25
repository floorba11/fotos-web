#!/usr/bin/env bash
# Läuft auf dem Server in ~/fotos-web: Website starten und beim Caddy des Portals (~/unihockey) eintragen.
# Wird von der GitHub Action aufgerufen, geht aber auch von Hand: bash deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

[ -f .env ] || { echo ".env fehlt – Vorlage: env.example"; exit 1; }
set -a; . ./.env; set +a
[ -n "${DOMAIN:-}" ] || { echo "DOMAIN fehlt in .env"; exit 1; }
docker network inspect web >/dev/null 2>&1 || { echo "Netzwerk 'web' fehlt – zuerst das Portal in ~/unihockey starten"; exit 1; }
docker ps --format '{{.Names}}' | grep -qx immich_server || echo "Hinweis: Immich (immich_server) läuft nicht – die Seite zeigt dann nur eine Fehlerseite."

[ -d "${PORTRAITS_SOURCE:-/mnt/fotos/_Portraits}" ] || { echo "Porträt-Ordner fehlt: ${PORTRAITS_SOURCE:-/mnt/fotos/_Portraits} anlegen (Storage Box eingehängt?)"; exit 1; }

# Adresse von Immich für die Links in der Aufräumhilfe: steht schon in ~/fotos/.env (früher FOTOS_DOMAIN)
if [ -z "${IMMICH_DOMAIN:-}" ] && [ -r ../fotos/.env ]; then
  IMMICH_DOMAIN="$(set +u; . ../fotos/.env; printf '%s' "${IMMICH_DOMAIN:-${FOTOS_DOMAIN:-}}")" || true
fi
export IMMICH_DOMAIN="${IMMICH_DOMAIN:-}"

docker compose up -d --remove-orphans

# Caddy des Portals bedient die Domain und liest ~/unihockey/sites/*.caddy
mkdir -p ../unihockey/sites
cat > ../unihockey/sites/fotos-web.caddy <<CADDY
$DOMAIN {
	encode zstd gzip
	# HSTS: Browser verbinden sich ein Jahr lang nur noch per HTTPS
	header Strict-Transport-Security "max-age=31536000; includeSubDomains"
	reverse_proxy fotos_web:3000 {
		# ZIP-Downloads sofort weiterreichen, nicht puffern
		flush_interval -1
	}
}
CADDY
(cd ../unihockey && docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile)
echo "Foto-Website läuft: https://$DOMAIN"
