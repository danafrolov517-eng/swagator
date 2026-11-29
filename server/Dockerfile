FROM node:22-slim

WORKDIR /app

COPY package*.json ./
RUN npm install --no-audit --no-fund

COPY . .

EXPOSE 8080

# Схема в этом образе должна быть Postgres-варианта:
#   scripts/use-db.sh postgres
CMD ["sh", "-c", "npx prisma db push --skip-generate && npx prisma generate && npm run start"]
