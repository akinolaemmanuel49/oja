.PHONY: help install dev dev-app dev-storefront dev-admin dev-backend build build-app build-storefront build-admin lint lint-app lint-storefront lint-admin test test-backend migrate migrate-down docker-migrate docker-up docker-down check

SHELL := /bin/bash
UV ?= uv
NPM ?= npm
BACKEND_DIR := oja-backend

.DEFAULT_GOAL := help

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'

install: ## Install frontend workspace and backend Python dependencies
	$(NPM) run install:all
	cd $(BACKEND_DIR) && $(UV) sync

dev: ## Start backend, merchant app, storefront, and admin dev servers concurrently
	@trap 'kill 0' INT TERM EXIT; \
	$(MAKE) dev-backend & \
	$(MAKE) dev-app & \
	$(MAKE) dev-storefront & \
	$(MAKE) dev-admin & \
	wait

dev-app: ## Start merchant dashboard dev server (port 5173)
	$(NPM) run dev --workspace=oja-app -- --port 5173

dev-storefront: ## Start public storefront dev server (port 5174)
	$(NPM) run dev --workspace=oja-storefront -- --port 5174

dev-admin: ## Start platform admin dev server (port 5175)
	$(NPM) run dev --workspace=oja-admin -- --port 5175

define HOST_DB_ENV
eval "$$(cd $(BACKEND_DIR) && $(UV) run python -c "import os, re, shlex; from dotenv import dotenv_values; env = {**dotenv_values('../.env'), **dotenv_values('.env')}; lines = []; [lines.append(f'export {k}={shlex.quote(re.sub(r\"@db(?=[/:?]|$$)\", \"@localhost\", v))}') for k in ('DATABASE_URL','DATABASE_URL_MIGRATION') if (v := os.environ.get(k) or env.get(k))]; print('\n'.join(lines))")"
endef

dev-backend: ## Start FastAPI backend dev server (port 8000)
	@$(HOST_DB_ENV) && cd $(BACKEND_DIR) && $(UV) run fastapi dev src/main.py --host 0.0.0.0 --port 8000

build: build-app build-storefront build-admin ## Typecheck and build all frontend apps

build-app: ## Typecheck and build oja-app
	$(NPM) run build:app

build-storefront: ## Typecheck and build oja-storefront
	$(NPM) run build:storefront

build-admin: ## Typecheck and build oja-admin
	$(NPM) run build:admin

lint: lint-app lint-storefront lint-admin ## Lint all frontend apps

lint-app: ## Lint oja-app
	$(NPM) run lint:app

lint-storefront: ## Lint oja-storefront
	$(NPM) run lint:storefront

lint-admin: ## Lint oja-admin
	$(NPM) run lint:admin

test: test-backend ## Run all test suites

test-backend: ## Compile-check and run backend unit tests
	cd $(BACKEND_DIR) && $(UV) run python -m compileall -q src && $(UV) run python -m unittest discover -s tests -v

migrate: ## Apply pending Alembic database migrations (rewrites Docker @db: host to @localhost: on host)
	@$(HOST_DB_ENV) && cd $(BACKEND_DIR) && $(UV) run alembic upgrade head

migrate-down: ## Roll back the latest Alembic migration by 1 revision
	@$(HOST_DB_ENV) && cd $(BACKEND_DIR) && $(UV) run alembic downgrade -1

docker-migrate: ## Apply pending Alembic migrations inside the running api container
	docker compose exec api alembic upgrade head

docker-up: ## Build and start all Docker Compose services
	docker compose up --build -d

docker-down: ## Stop all Docker Compose services
	docker compose down

check: lint build test ## Run full lint, build, and test verification
