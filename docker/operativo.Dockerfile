# syntax=docker/dockerfile:1.7

FROM node:22.12.0-alpine3.20 AS api-build
WORKDIR /project
COPY viggo-server-api-OPERATIVA/package.json viggo-server-api-OPERATIVA/package-lock.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc,required=true npm ci
COPY viggo-server-api-OPERATIVA/tsconfig.json viggo-server-api-OPERATIVA/prisma.config.ts ./
COPY viggo-server-api-OPERATIVA/prisma ./prisma
COPY viggo-server-api-OPERATIVA/src ./src
RUN npm run build

FROM node:22.12.0-alpine3.20 AS web-build
WORKDIR /project
COPY viggo-web-OPERATIVA/package.json viggo-web-OPERATIVA/package-lock.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc,required=true npm ci
COPY viggo-web-OPERATIVA/index.html ./
COPY viggo-web-OPERATIVA/tsconfig.json viggo-web-OPERATIVA/tsconfig.app.json viggo-web-OPERATIVA/tsconfig.node.json viggo-web-OPERATIVA/vite.config.ts ./
COPY viggo-web-OPERATIVA/public ./public
COPY viggo-web-OPERATIVA/src ./src
COPY viggo-server-api-OPERATIVA/docker/operativo-web.env ./.env.prod
RUN npm run build

FROM node:22.12.0-alpine3.20 AS runtime
WORKDIR /project
RUN apk add --no-cache docker-cli docker-cli-compose
ENV NODE_ENV=production \
    APP_ENV=prod \
    WEB_DIST_PATH=/project/web

COPY viggo-server-api-OPERATIVA/package.json viggo-server-api-OPERATIVA/package-lock.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc,required=true \
    npm ci --omit=dev && npm cache clean --force
COPY --from=api-build /project/dist ./dist
COPY viggo-server-api-OPERATIVA/prisma.config.ts ./
COPY viggo-server-api-OPERATIVA/prisma ./prisma
COPY viggo-server-api-OPERATIVA/src/public ./public
COPY --from=web-build /project/dist ./web
COPY --chmod=755 viggo-server-api-OPERATIVA/docker/operativo-start.sh /usr/local/bin/operativo-start

EXPOSE 8080
CMD ["operativo-start"]
