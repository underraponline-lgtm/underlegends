# El grabador en Railway: Node 22 + ffmpeg (para mezclar y partir). Ver index.js.
# 📺 fonts-dejavu-core: la letra de la placa del directo cuando todavía no hay VS (directo.js `placa()`), ~1 MB
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY *.js ./
# las frases de la prueba de micro (voz/hacer_voz.py): Piper no viaja, sólo lo que hizo
COPY voz/*.ogg ./voz/
# los beats (voz/hacer_beat.py) y su lista, con el crédito de cada beatmaker
COPY voz/beats/ ./voz/beats/
CMD ["node", "index.js"]
