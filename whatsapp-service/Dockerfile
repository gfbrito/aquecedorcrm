FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

# Create sessions directory
RUN mkdir -p /sessions

CMD ["node", "src/index.js"]
