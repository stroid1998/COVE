FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma/
RUN npm config set fetch-retries 5 && npm config set fetch-retry-mintimeout 20000 && npm ci --omit=dev
RUN npx --yes prisma generate
COPY dist ./dist/
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD wget -qO- http://localhost:4000/livez || exit 1
CMD ["node", "dist/index.js"]
