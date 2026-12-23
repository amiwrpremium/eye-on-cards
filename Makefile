# Every command for working on Eye on Cards. Run `make` to list them.
# Each target runs a script from package.json, so `bun run <script>` works too.

BUN ?= bun
OUTPUT := dist coverage junit.xml reports .stryker-tmp playwright-report test-results blob-report .lighthouseci

.DEFAULT_GOAL := help

## Setup

.PHONY: bootstrap
bootstrap: ## Install the latest bun, lefthook, gh and security tools for this OS, then everything else
	bash scripts/bootstrap.sh

.PHONY: bootstrap-dry-run
bootstrap-dry-run: ## Show what bootstrap would install, without changing anything
	DRY_RUN=1 bash scripts/bootstrap.sh

.PHONY: install
install: ## Install dependencies and the git hooks
	$(BUN) install

.PHONY: browsers
browsers: ## Download the browsers the browser tests use
	$(BUN)x playwright install

.PHONY: setup
setup: install browsers ## First-time setup: dependencies, git hooks and test browsers

## GitHub

.PHONY: github
github: ## Apply repository settings, branch and tag rules, Pages and labels with gh api
	$(BUN) run github

.PHONY: github-dry-run
github-dry-run: ## Show the gh api calls make github would make
	DRY_RUN=1 $(BUN) run github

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
icons: ## Redraw the app icons and the top bar's logo from assets/app-icon.png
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

.PHONY: mutation
mutation: ## Mutation-test the game rules and round logic with Stryker
	$(BUN) run test:mutation

.PHONY: lighthouse
lighthouse: build ## Audit the production build with Lighthouse (needs Chrome)
	$(BUN)x @lhci/cli@0.18.0 autorun --config=./lighthouserc.json

## Check

.PHONY: lint
lint: lint-js lint-css lint-md lint-shell spelling typos links schemas hadolint editorconfig unused types licenses ## Run every linter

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

.PHONY: lint-shell
lint-shell: ## Lint shell scripts with ShellCheck
	$(BUN) run lint:shell

.PHONY: spelling
spelling: ## Check spelling
	$(BUN) run lint:spelling

.PHONY: typos
typos: ## Catch common misspellings with typos (a second check beside cspell)
	typos

.PHONY: links
links: ## Check links and anchors within the repository's Markdown
	lychee --offline $$(git ls-files '*.md')

.PHONY: links-web
links-web: ## Check every link in the Markdown, links to other sites included
	lychee $$(git ls-files '*.md')

.PHONY: schemas
schemas: ## Check every config file against its JSON Schema
	bash scripts/check-schemas.sh

.PHONY: editorconfig
editorconfig: ## Check every file against .editorconfig
	$(BUN) run lint:editorconfig

.PHONY: unused
unused: ## Find unused files, exports and dependencies
	$(BUN) run lint:unused

.PHONY: types
types: ## Require every value outside tests to have a real type (no any)
	$(BUN) run lint:types

.PHONY: licenses
licenses: ## Allow only permissive licenses in shipped dependencies, and no GPL anywhere
	$(BUN) run lint:licenses

.PHONY: audit
audit: ## Check dependencies for known vulnerabilities with bun audit
	$(BUN) run lint:audit

.PHONY: html
html: build ## Validate the built pages with html-validate
	$(BUN) run lint:html

.PHONY: hadolint
hadolint: ## Lint the Dockerfile with hadolint
	hadolint Dockerfile

.PHONY: security
security: ## Scan for secrets, vulnerable dependencies and risky workflows with the tools bootstrap installs
	gitleaks git --redact --no-banner
	osv-scanner scan source --recursive .
	trivy fs --quiet --scanners vuln,secret,misconfig --skip-dirs .stryker-tmp --exit-code 1 .
	zizmor --offline .github/workflows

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
check: typos links schemas hadolint ## Run every check CI runs except the browser tests and Docker
	$(BUN) run check

.PHONY: ci
ci: check e2e ## Run every check CI runs, browser tests included

## Docker (an optional image for self-hosting; see docs/self-hosting.md)

IMAGE ?= eye-on-cards:local
DOCKER_URL = http://localhost:$(or $(EYE_ON_CARDS_PORT),8080)

.PHONY: docker-build
docker-build: ## Build the Docker image, the app served by nginx, as eye-on-cards:local
	docker build --tag $(IMAGE) .

.PHONY: up
up: ## Build the image and start it with Docker Compose on http://localhost:8080
	docker compose up --detach --build --wait

.PHONY: down
down: ## Stop the Docker Compose service
	docker compose down

.PHONY: logs
logs: ## Follow the nginx log of the Docker Compose service
	docker compose logs --follow

.PHONY: docker-test
docker-test: ## Start the image with Compose, check its pages and security headers, then stop it
	docker compose up --detach --build --wait
	bash scripts/docker-smoke.sh $(DOCKER_URL); status=$$?; docker compose down; exit $$status

.PHONY: docker-e2e
docker-e2e: ## Start the image with Compose, run the Chromium browser tests on it, then stop it
	docker compose up --detach --build --wait
	E2E_BASE_URL=$(DOCKER_URL)/ $(BUN)x playwright test --project=chromium; status=$$?; docker compose down; exit $$status

.PHONY: docker-lint
docker-lint: hadolint ## Lint the Dockerfile and check the Compose file
	docker compose config --quiet

.PHONY: docker-scan
docker-scan: docker-build ## Scan the image for vulnerabilities with Trivy and Grype
	trivy image --quiet --ignore-unfixed --severity HIGH,CRITICAL --exit-code 1 $(IMAGE)
	grype $(IMAGE) --only-fixed --fail-on high

## Monitoring (optional: Prometheus, Loki, Tempo and Grafana; nothing about visitors is kept)

MONITORING = docker compose -f compose.yaml -f compose.monitoring.yaml
GRAFANA_URL = http://localhost:$(or $(GRAFANA_PORT),3001)

monitoring/grafana/admin.env:
	@umask 077 && printf 'GF_SECURITY_ADMIN_PASSWORD=%s\n' "$$(openssl rand -hex 24)" > $@
	@echo "Created $@ with a random Grafana admin password."

.PHONY: monitoring
monitoring: monitoring/grafana/admin.env ## Start the app with monitoring; Grafana on http://localhost:3001
	$(MONITORING) up --detach --build --wait
	@echo "App: $(DOCKER_URL)  Grafana: $(GRAFANA_URL), user admin, password in monitoring/grafana/admin.env"

.PHONY: monitoring-down
monitoring-down: ## Stop the app and the monitoring services, keeping their data
	$(MONITORING) down

.PHONY: monitoring-reset
monitoring-reset: ## Stop everything and delete the stored metrics, logs, traces and Grafana data
	$(MONITORING) down --volumes

.PHONY: monitoring-test
monitoring-test: monitoring/grafana/admin.env ## Start everything, check data arrives and nothing personal is kept, then stop
	$(MONITORING) up --detach --build --wait
	bash scripts/monitoring-smoke.sh $(DOCKER_URL) $(GRAFANA_URL); status=$$?; $(MONITORING) down --volumes; exit $$status

.PHONY: monitoring-lint
monitoring-lint: monitoring/grafana/admin.env ## Check the Prometheus, Loki and Alloy configs with their own tools
	$(MONITORING) run --rm --no-deps --entrypoint promtool prometheus check config /etc/prometheus/prometheus.yml
	$(MONITORING) run --rm --no-deps loki -config.file=/etc/loki/loki.yaml -verify-config
	$(MONITORING) run --rm --no-deps --entrypoint /bin/alloy alloy validate /etc/alloy/config.alloy
	$(MONITORING) run --rm --no-deps --entrypoint /bin/alloy alloy fmt /etc/alloy/config.alloy | diff -u monitoring/alloy/config.alloy -

## Clean

.PHONY: clean
clean: ## Delete build and test output
	rm -rf $(OUTPUT)

## Help

.PHONY: help
help: ## List every command
	@awk 'BEGIN { FS = ":.*## " } \
		/^## / { printf "\n%s\n", substr($$0, 4) } \
		/^[a-z0-9-]+:.*## / { printf "  \033[36m%-19s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)
	@echo
