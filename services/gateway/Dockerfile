FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY services/gateway/package.json ./services/gateway/

# Install dependencies
RUN npm install

# Copy source code
COPY packages/shared ./packages/shared
COPY services/gateway ./services/gateway
COPY tsconfig.json ./

# Build shared package
WORKDIR /app/packages/shared
RUN npm run build

# Build gateway service
WORKDIR /app/services/gateway
RUN npm run build

# Production stage
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY services/gateway/package.json ./services/gateway/

# Install production dependencies only
RUN npm install --production

# Copy built files
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/services/gateway/dist ./services/gateway/dist

# Create logs directory
RUN mkdir -p logs

WORKDIR /app/services/gateway

EXPOSE 4000

CMD ["node", "dist/index.js"]
