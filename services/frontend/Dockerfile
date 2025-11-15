FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY services/frontend/package.json ./services/frontend/

# Install dependencies
RUN npm install

# Copy source code
COPY packages/shared ./packages/shared
COPY services/frontend ./services/frontend
COPY tsconfig.json ./

# Build shared package
WORKDIR /app/packages/shared
RUN npm run build

# Build frontend service
WORKDIR /app/services/frontend
RUN npm run build

# Production stage
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY services/frontend/package.json ./services/frontend/

# Install production dependencies only
RUN npm install --production

# Copy built files
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/services/frontend/dist ./services/frontend/dist

# Create logs directory
RUN mkdir -p logs

WORKDIR /app/services/frontend

EXPOSE 4002

CMD ["node", "dist/index.js"]
