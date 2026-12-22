# PokéClicker 0.10.26 : version publiée par ses auteurs, figée sur un commit. Rien n'est copié dans ce dépôt.
FROM node:22-alpine AS poke
ARG POKE_COMMIT=f89273636070501da575c70d2a080372fbb63402
RUN mkdir /tmp/p && wget -qO- https://codeload.github.com/pokeclicker/pokeclicker/tar.gz/$POKE_COMMIT | tar -xz -C /tmp/p \
  && mv /tmp/p/*/docs /poke && test -s /poke/index.html

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=poke /poke ./poke
COPY . .
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
CMD ["node", "server.js"]
