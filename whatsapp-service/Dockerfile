FROM node:22-slim
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY tsconfig.json ./
COPY src ./src
# Saved WhatsApp links live here; mount a persistent volume at this path.
ENV DATA_DIR=/data
ENV PORT=8787
EXPOSE 8787
CMD ["npm", "start"]
