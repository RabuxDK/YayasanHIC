FROM oven/bun:1-alpine

WORKDIR /app

COPY package.json bun.lock* ./
RUN bun install --production --frozen-lockfile || bun install --production

COPY drizzle.config.ts tsconfig.json ./
COPY src ./src

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4100
ENV DATABASE_PATH=/data/rapot.sqlite
ENV COOKIE_SECURE=true

VOLUME ["/data"]
EXPOSE 4100

CMD ["bun", "src/index.ts"]
