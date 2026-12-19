FROM node:20-alpine AS build

WORKDIR /app

ENV DATABASE_URL="postgresql://chibi:chibi@postgres:5432/chibi"

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine

WORKDIR /app

ENV DATABASE_URL="postgresql://chibi:chibi@postgres:5432/chibi"

COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev

COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/src/generated ./src/generated
COPY --from=build /app/dist ./dist

EXPOSE 3100

CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
