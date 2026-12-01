#!/usr/bin/env bash
# 🟠 EL GRABADOR EN ORACLE CLOUD (01/12/2026). La máquina gratis de Oracle (Ampere A1, 2 OCPU / 12 GB, Ubuntu 24.04, ARM)
# corre el MISMO grabador que Railway (grabador/Dockerfile), con disco de sobra (el ENOSPC del 25/11 era el 1 GB de Railway).
#
#   1. una vez, en la máquina:   curl -fsSL https://raw.githubusercontent.com/underraponline-lgtm/underlegends/main/herramientas/oracle/instalar.sh | sudo bash
#   2. las variables:            sudo nano /opt/ul/grabador.env   (pegar las de Railway: Variables → Raw Editor → copiar)
#   3. prender:                  sudo systemctl start ul-grabador
#
# ⚠️ UN SOLO GRABADOR A LA VEZ: con el mismo DISCORD_TOKEN, dos grabadores se pelean las llamadas. Antes del paso 3, apagar
# el servicio del grabador en Railway (Settings → «Remove» no: «Pause»/0 réplicas), y prenderlo de vuelta si Oracle falla.
# ⚠️ Los valores NUNCA pasan por el repo ni por el chat: los pega Dlx en el archivo de la máquina.
# Se pone al día solo (ul-grabador-al-dia.timer, cada 5 min): si cambió `grabador/` en main, reconstruye y reinicia con
# 180 s para terminar (como el `drainingSeconds` de Railway). Igual que en Railway, NO se pushea `grabador/` con un evento
# grabándose o mezclándose.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "correr con sudo"; exit 1; }

REPO=https://github.com/underraponline-lgtm/underlegends.git
DIR=/opt/ul
mkdir -p "$DIR/datos"

echo "📦 docker y git"
apt-get update -qq
apt-get install -y -qq docker.io git >/dev/null
systemctl enable --now docker >/dev/null

echo "⬇️  el repo público (sólo grabador/ hace falta, pero se baja entero: es lo que usa el que se pone al día)"
if [ -d "$DIR/repo/.git" ]; then git -C "$DIR/repo" pull -q --ff-only; else git clone -q --depth 50 "$REPO" "$DIR/repo"; fi

if [ ! -f "$DIR/grabador.env" ]; then
  cat > "$DIR/grabador.env" <<'EOF'
# Pegar acá las variables del grabador de Railway (Variables → Raw Editor), una por renglón: NOMBRE=valor
# CARPETA va fija abajo: el disco de la máquina, no un volumen de Railway
EOF
  chmod 600 "$DIR/grabador.env"
fi

echo "🏗️  la imagen (la misma de Railway, para ARM)"
docker build -q -t ul-grabador "$DIR/repo/grabador" >/dev/null

cat > /usr/local/bin/ul-grabador-correr <<EOF
#!/usr/bin/env bash
exec docker run --rm --name ul-grabador --env-file $DIR/grabador.env -e CARPETA=/data -v $DIR/datos:/data ul-grabador
EOF
chmod +x /usr/local/bin/ul-grabador-correr

cat > /etc/systemd/system/ul-grabador.service <<'EOF'
[Unit]
Description=Grabador de Under Legends (ULAYA)
After=docker.service network-online.target
Requires=docker.service
[Service]
ExecStart=/usr/local/bin/ul-grabador-correr
ExecStop=/usr/bin/docker stop -t 180 ul-grabador
Restart=on-failure
RestartSec=20
TimeoutStopSec=200
[Install]
WantedBy=multi-user.target
EOF

cat > /usr/local/bin/ul-grabador-al-dia <<EOF
#!/usr/bin/env bash
# si cambió grabador/ en main: reconstruye y reinicia (con 180 s para terminar lo que esté haciendo)
set -e
cd $DIR/repo
antes=\$(git rev-parse HEAD:grabador)
git pull -q --ff-only
ahora=\$(git rev-parse HEAD:grabador)
[ "\$antes" = "\$ahora" ] && exit 0
docker build -q -t ul-grabador $DIR/repo/grabador >/dev/null
systemctl restart ul-grabador
echo "grabador al día: \$ahora"
EOF
chmod +x /usr/local/bin/ul-grabador-al-dia

cat > /etc/systemd/system/ul-grabador-al-dia.service <<'EOF'
[Unit]
Description=Pone al día el grabador si cambió en main
[Service]
Type=oneshot
ExecStart=/usr/local/bin/ul-grabador-al-dia
EOF
cat > /etc/systemd/system/ul-grabador-al-dia.timer <<'EOF'
[Unit]
Description=Cada 5 minutos, el grabador al día
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable ul-grabador >/dev/null
systemctl enable --now ul-grabador-al-dia.timer >/dev/null

echo
echo "✅ listo. Falta:"
echo "   1) sudo nano $DIR/grabador.env   (pegar las variables de Railway)"
echo "   2) pausar el grabador en Railway"
echo "   3) sudo systemctl start ul-grabador   y mirar:  sudo journalctl -u ul-grabador -f"
