# Сборка: node + pnpm → статические файлы. Запуск: nginx.
FROM node:22-alpine AS builder

WORKDIR /app

# Отключаем интерактивные вопросы corepack (CI/сборка в контейнере).
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

# Сначала манифесты — слой зависимостей кэшируется отдельно.
# pnpm-workspace.yaml нужен: в нём allowBuilds для esbuild.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80