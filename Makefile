# Every command for working on Eye on Cards. Run `make` to list them.
# Each target runs a script from package.json, so `bun run <script>` works too.

BUN ?= bun
OUTPUT := dist coverage playwright-report test-results blob-report .lighthouseci

.DEFAULT_GOAL := help

## Setup

.PHONY: install
install: ## Install dependencies and the git hooks
	$(BUN) install

.PHONY: browsers
browsers: ## Download the browsers the browser tests use
	$(BUN)x playwright install

.PHONY: setup
setup: install browsers ## First-time setup: dependencies, git hooks and test browsers

## Develop

.PHONY: dev
dev: ## Start the dev server with hot reload on http://localhost:3000
	$(BUN) run dev

.PHONY: build
build: ## Build for production into dist/
	$(BUN) run build

.PHONY: preview
preview: build ## Build, then serve dist/ under /eye-on-cards/ like GitHub Pages
	$(BUN) run preview

.PHONY: icons
icons: ## Redraw the app icons in public/icons
	$(BUN) run icons

.PHONY: screenshots
screenshots: ## Redraw the screenshots in docs/screenshots
	$(BUN) run screenshots

## Test

.PHONY: test
test: ## Run the unit tests
	$(BUN) run test

.PHONY: coverage
coverage: ## Run the unit tests; fail below 100% line and function coverage
	$(BUN) run test:coverage

.PHONY: e2e
e2e: ## Run the browser tests in all five browser setups
	$(BUN) run test:e2e

.PHONY: e2e-ui
e2e-ui: ## Open the browser tests in Playwright's interactive UI
	$(BUN) run test:e2e:ui

.PHONY: lighthouse
lighthouse: build ## Audit the production build with Lighthouse (needs Chrome)
	$(BUN)x @lhci/cli@0.18.0 autorun --config=./lighthouserc.json

## Check

.PHONY: lint
lint: lint-js lint-css lint-md spelling editorconfig unused ## Run every linter

.PHONY: lint-js
lint-js: ## Lint TypeScript and JavaScript with ESLint
	$(BUN) run lint

.PHONY: lint-fix
lint-fix: ## Fix what ESLint can fix by itself
	$(BUN) run lint:fix

.PHONY: lint-css
lint-css: ## Lint CSS with Stylelint
	$(BUN) run lint:css

.PHONY: lint-md
lint-md: ## Lint Markdown
	$(BUN) run lint:md

.PHONY: spelling
spelling: ## Check spelling
	$(BUN) run lint:spelling

.PHONY: editorconfig
editorconfig: ## Check every file against .editorconfig
	$(BUN) run lint:editorconfig

.PHONY: unused
unused: ## Find unused files, exports and dependencies
	$(BUN) run lint:unused

.PHONY: format
format: ## Format every file with Prettier
	$(BUN) run format

.PHONY: format-check
format-check: ## Check formatting without changing files
	$(BUN) run format:check

.PHONY: typecheck
typecheck: ## Type-check the app and the service worker
	$(BUN) run typecheck

.PHONY: size
size: build ## Build, then check the size budgets
	$(BUN) run size

.PHONY: check
check: ## Run every check CI runs except the browser tests
	$(BUN) run check

.PHONY: ci
ci: check e2e ## Run every check CI runs, browser tests included

## Clean

.PHONY: clean
clean: ## Delete build and test output
	rm -rf $(OUTPUT)

## Help

.PHONY: help
help: ## List every command
	@awk 'BEGIN { FS = ":.*## " } \
		/^## / { printf "\n%s\n", substr($$0, 4) } \
		/^[a-z0-9-]+:.*## / { printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)
	@echo
