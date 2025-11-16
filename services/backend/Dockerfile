FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY services/backend/package.json ./services/backend/

# Install dependencies
RUN npm install

# Copy source code
COPY packages/shared ./packages/shared
COPY services/backend ./services/backend
COPY tsconfig.json ./

# Build shared package
WORKDIR /app/packages/shared
RUN npm run build

# Build backend service
WORKDIR /app/services/backend
RUN npm run build

# Production stage
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY services/backend/package.json ./services/backend/

# Install production dependencies only
RUN npm install --production

# Copy built files
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/services/backend/dist ./services/backend/dist

# Create logs directory
RUN mkdir -p logs

WORKDIR /app/services/backend

EXPOSE 4001

CMD ["node", "dist/index.js"]
