FROM node:22-alpine

ENV NODE_ENV=production

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY *.js ./

EXPOSE 8080

CMD ["node", "index.js"]
