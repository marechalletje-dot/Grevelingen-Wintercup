#!/bin/sh
# Wintercup banenkaart als Signal K-webapp op de Raspberry Pi installeren of bijwerken.
# Op de Pi (met internet), als de gebruiker onder wie Signal K draait:
#   curl -fsSL https://marechalletje-dot.github.io/Grevelingen-Wintercup/signalk/install.sh | sh
# Daarna (alleen de eerste keer) Signal K herstarten:  sudo systemctl restart signalk
# De app staat dan op http://<pi>:3000/wintercup-banenkaart/ en in de Signal K-beheerpagina onder Webapps.
# Bijwerken = hetzelfde commando opnieuw; alleen gewijzigde bestanden worden gedownload.
set -eu
BASE="${WC_BASE:-https://marechalletje-dot.github.io/Grevelingen-Wintercup}"
SKDIR="${SIGNALK_DIR:-$HOME/.signalk}"
APP=wintercup-banenkaart
DIR="$SKDIR/$APP"
[ -d "$SKDIR" ] || { echo "Map $SKDIR niet gevonden. Draait Signal K onder deze gebruiker? Geef anders SIGNALK_DIR=/pad/naar/.signalk mee." >&2; exit 1; }
command -v curl >/dev/null || { echo "curl ontbreekt (sudo apt install curl)." >&2; exit 1; }
TMP="$DIR.new"; rm -rf "$TMP"; mkdir -p "$TMP/public"
echo "Downloaden van $BASE ..."
curl -fsSL "$BASE/signalk/package.json" -o "$TMP/package.json"
curl -fsSL "$BASE/signalk/files.txt" -o "$TMP/files.txt"
n=0
while IFS= read -r f; do
  [ -n "$f" ] || continue
  mkdir -p "$TMP/public/$(dirname "$f")"
  # bestanden met een hash in de naam veranderen nooit: overnemen uit de vorige installatie
  if echo "$f" | grep -Eq '\.[0-9a-f]{8}\.[a-z]+$' && [ -f "$DIR/public/$f" ]; then cp "$DIR/public/$f" "$TMP/public/$f"
  else curl -fsSL "$BASE/$f" -o "$TMP/public/$f"; n=$((n+1)); fi
done < "$TMP/files.txt"
rm -rf "$DIR.old"; [ -d "$DIR" ] && mv "$DIR" "$DIR.old"; mv "$TMP" "$DIR"; rm -rf "$DIR.old"
echo "$n bestanden gedownload."
# als lokaal pakket registreren (eenmalig): ~/.signalk/package.json krijgt "file:$APP", node_modules/$APP wordt een link
if [ ! -e "$SKDIR/node_modules/$APP/package.json" ] || ! grep -q "\"$APP\"" "$SKDIR/package.json" 2>/dev/null; then
  command -v npm >/dev/null || { echo "npm ontbreekt; dat hoort bij Signal K. Installatie niet afgerond." >&2; exit 1; }
  (cd "$SKDIR" && npm install --no-audit --no-fund --save "./$APP")
  echo "Eerste installatie: herstart Signal K (sudo systemctl restart signalk)."
fi
V=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$DIR/package.json" | head -1)
echo "Klaar: Wintercup banenkaart $V. Open http://$(hostname -I 2>/dev/null | cut -d' ' -f1):3000/$APP/"
