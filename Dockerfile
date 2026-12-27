FROM node:20-alpine AS dependencies
WORKDIR /repo
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
COPY apps/api-server/package.json ./apps/api-server/
COPY apps/admin-web/package.json ./apps/admin-web/
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM dependencies AS api-builder
COPY apps/api-server ./apps/api-server
RUN npm -w @rt-billing/api-server run prisma:generate
RUN npm -w @rt-billing/api-server run build

FROM dependencies AS web-builder
ARG NEXT_PUBLIC_API_URL
ARG ALLOW_LOCAL_API=false
ARG NEXT_PUBLIC_SITE_URL
ARG INDEX_PUBLIC_SITE=false
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_DEMO_MODE=false
ENV NEXT_TELEMETRY_DISABLED=1
COPY apps/admin-web ./apps/admin-web
RUN npm -w @rt-billing/admin-web run build

FROM node:20-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl && mkdir /data && chown node:node /data
COPY --from=api-builder /repo/node_modules ./node_modules
COPY --from=api-builder /repo/apps/api-server/package.json ./apps/api-server/
COPY --from=api-builder /repo/apps/api-server/tsconfig.json ./apps/api-server/
COPY --from=api-builder /repo/apps/api-server/prisma ./apps/api-server/prisma
COPY --from=api-builder /repo/apps/api-server/dist ./apps/api-server/dist
WORKDIR /app/apps/api-server
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 CMD node -e "fetch('http://127.0.0.1:3001/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "node /app/node_modules/prisma/build/index.js migrate deploy && exec node dist/index.js"]

FROM nginx:1.27-alpine AS web
COPY --from=web-builder /repo/apps/admin-web/out /usr/share/nginx/html
COPY apps/admin-web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=5s --retries=5 CMD wget -q -O /dev/null http://127.0.0.1/login/
CMD ["nginx", "-g", "daemon off;"]
