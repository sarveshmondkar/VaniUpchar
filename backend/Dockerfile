FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json ./
# Dev dependencies are kept: the Prisma CLI is needed to apply migrations at startup.
RUN npm ci

COPY . .
# prisma.config.js reads DATABASE_URL; generating the client does not connect to it.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate

ENV NODE_ENV=production
EXPOSE 9082
# SEED_DEMO=true loads the demo institute (idempotent) on every start, for a public demo.
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$SEED_DEMO\" = true ]; then node prisma/seed.js || echo \"demo seed failed\"; fi && node src/server.js"]
