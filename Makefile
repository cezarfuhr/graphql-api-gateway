.PHONY: help install dev build test lint format clean docker-up docker-down db-setup db-migrate db-seed db-studio

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-20s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install dependencies
	npm install

dev: ## Start all services in development mode
	npm run dev

build: ## Build all services
	npm run build

test: ## Run tests
	npm test

test-coverage: ## Run tests with coverage
	npm test -- --coverage

lint: ## Run linter
	npm run lint

format: ## Format code
	npm run format

clean: ## Clean build artifacts and dependencies
	rm -rf node_modules
	rm -rf packages/*/node_modules
	rm -rf services/*/node_modules
	rm -rf packages/*/dist
	rm -rf services/*/dist
	rm -rf coverage

# Docker commands
docker-up: ## Start all services with Docker Compose
	docker-compose up -d

docker-down: ## Stop all services
	docker-compose down

docker-logs: ## View Docker logs
	docker-compose logs -f

docker-build: ## Build Docker images
	docker-compose build

docker-rebuild: ## Rebuild and restart all services
	docker-compose down
	docker-compose build --no-cache
	docker-compose up -d

# Database commands
db-setup: ## Setup database (generate Prisma client and run migrations)
	npm run db:generate --workspace=@shared/utils
	npm run db:migrate --workspace=@shared/utils

db-migrate: ## Run database migrations
	npm run db:migrate --workspace=@shared/utils

db-push: ## Push database schema (dev only)
	npm run db:push --workspace=@shared/utils

db-seed: ## Seed database with initial data
	npm run db:seed --workspace=@shared/utils

db-studio: ## Open Prisma Studio
	npm run db:studio --workspace=@shared/utils

db-reset: ## Reset database and reseed
	npm run db:push --workspace=@shared/utils -- --force-reset
	npm run db:seed --workspace=@shared/utils

# Development helpers
dev-redis: ## Start Redis in Docker for development
	docker run -d -p 6379:6379 --name graphql-redis redis:7-alpine

dev-postgres: ## Start PostgreSQL in Docker for development
	docker run -d -p 5432:5432 --name graphql-postgres \
		-e POSTGRES_USER=graphql \
		-e POSTGRES_PASSWORD=graphql_password \
		-e POSTGRES_DB=graphql_gateway \
		postgres:16-alpine

stop-dev-services: ## Stop development Redis and PostgreSQL
	docker stop graphql-redis graphql-postgres || true
	docker rm graphql-redis graphql-postgres || true

# CI/CD
ci: lint test build ## Run CI pipeline locally

# Production
prod-setup: install build db-setup ## Setup for production

# Monitoring
metrics: ## View Prometheus metrics
	@echo "Prometheus: http://localhost:9090"
	@echo "Grafana: http://localhost:3000 (admin/admin)"

health: ## Check health of all services
	@echo "Checking health of services..."
	@curl -s http://localhost:4000/health | jq || echo "Gateway is down"
	@curl -s http://localhost:4001/health | jq || echo "Backend is down"
	@curl -s http://localhost:4002/health | jq || echo "Frontend is down"
