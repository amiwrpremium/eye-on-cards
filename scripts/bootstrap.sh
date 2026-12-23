#!/usr/bin/env bash
# Installs the latest version of every tool used to work on Eye on Cards,
# with the package manager that suits this machine, then the project's
# dependencies, git hooks and test browsers.
#
#   make bootstrap            install or upgrade everything
#   DRY_RUN=1 make bootstrap  only print what would run
#
# macOS: Homebrew. Linux: Homebrew if present, else each tool's official
# installer into ~/.local/bin. Windows (Git Bash): Scoop, else use WSL.
set -euo pipefail

BIN_DIR="${HOME}/.local/bin"

log() { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!!\033[0m %s\n' "$*" >&2; }

# Runs a command, or only prints it when DRY_RUN is set.
run() {
  if [[ -n "${DRY_RUN:-}" ]]; then
    printf '    %s\n' "$*"
  else
    "$@"
  fi
}

has() { command -v "$1" > /dev/null 2>&1; }

# Homebrew formulae, as "formula" or "tap/formula".
BREW_TOOLS=(
  oven-sh/bun/bun
  lefthook
  gh
  gitleaks
  actionlint
  zizmor
  osv-scanner
  trufflehog
  semgrep
  shellcheck
  trivy
  typos-cli
  lychee
  oxipng
  uv
  hadolint
  grype
)

install_with_brew() {
  run brew update
  local formula
  for formula in "${BREW_TOOLS[@]}"; do
    # Bun installed with its own installer updates itself; don't add a second copy.
    if [[ "${formula}" == */bun ]] && has bun && ! brew list --formula bun > /dev/null 2>&1; then
      log "Upgrading bun"
      run bun upgrade
      continue
    fi
    # The same for uv, which its own installer may have put in ~/.local/bin.
    if [[ "${formula}" == uv ]] && has uv && ! brew list --formula uv > /dev/null 2>&1; then
      log "Upgrading uv"
      run uv self update
      continue
    fi
    if brew list --formula "${formula##*/}" > /dev/null 2>&1; then
      log "Upgrading ${formula##*/}"
      run brew upgrade "${formula}" || warn "${formula##*/} is already the latest"
    else
      log "Installing ${formula##*/}"
      run brew install "${formula}"
    fi
  done
}

# Latest release asset of a GitHub repository whose name matches a pattern.
latest_asset_url() {
  local repo="$1" pattern="$2"
  curl -fsSL "https://api.github.com/repos/${repo}/releases/latest" |
    grep -o '"browser_download_url": *"[^"]*"' |
    cut -d '"' -f 4 |
    grep -E "${pattern}" |
    head -n 1
}

install_release_binary() {
  local name="$1" repo="$2" pattern="$3"
  log "Installing ${name} (latest release of ${repo})"
  local url
  url="$(latest_asset_url "${repo}" "${pattern}")"
  if [[ -z "${url}" ]]; then
    warn "No ${name} download found for this machine"
    return
  fi
  local temporary
  temporary="$(mktemp -d)"
  run curl -fsSL -o "${temporary}/download" "${url}"
  case "${url}" in
    *.tar.gz | *.tgz) run tar -xzf "${temporary}/download" -C "${temporary}" ;;
    *.tar.xz) run tar -xJf "${temporary}/download" -C "${temporary}" ;;
    *.zip) run unzip -q "${temporary}/download" -d "${temporary}" ;;
    *) run mv "${temporary}/download" "${temporary}/${name}" ;;
  esac
  # Some archives keep the program in a folder of their own.
  local program
  program="$(find "${temporary}" -type f -name "${name}" | head -n 1)"
  run install -m 0755 "${program:-${temporary}/${name}}" "${BIN_DIR}/${name}"
  rm -rf "${temporary}"
}

install_on_linux() {
  local arch
  case "$(uname -m)" in
    x86_64 | amd64) arch="(amd64|x86_64|x64)" ;;
    aarch64 | arm64) arch="(arm64|aarch64)" ;;
    *) arch="$(uname -m)" ;;
  esac
  run mkdir -p "${BIN_DIR}"

  log "Installing Bun"
  if [[ -n "${DRY_RUN:-}" ]]; then
    run "curl -fsSL https://bun.sh/install | bash"
  else
    curl -fsSL https://bun.sh/install | bash
  fi

  install_release_binary lefthook evilmartians/lefthook "lefthook_.*_Linux_${arch}$"
  install_release_binary gh cli/cli "gh_.*_linux_${arch}\\.tar\\.gz$"
  install_release_binary gitleaks gitleaks/gitleaks "gitleaks_.*_linux_${arch}\\.tar\\.gz$"
  install_release_binary actionlint rhysd/actionlint "actionlint_.*_linux_${arch}\\.tar\\.gz$"
  install_release_binary osv-scanner google/osv-scanner "osv-scanner_linux_${arch}$"
  install_release_binary trufflehog trufflesecurity/trufflehog "trufflehog_.*_linux_${arch}\\.tar\\.gz$"
  install_release_binary trivy aquasecurity/trivy "trivy_.*_Linux-(64bit|ARM64)\\.tar\\.gz$"
  install_release_binary shellcheck koalaman/shellcheck "shellcheck-v.*\\.linux\\.$(uname -m)\\.tar\\.gz$"
  install_release_binary typos crate-ci/typos "typos-v.*-${arch}-unknown-linux-musl\\.tar\\.gz$"
  install_release_binary lychee lycheeverse/lychee "lychee-${arch}-unknown-linux-musl\\.tar\\.gz$"
  install_release_binary oxipng oxipng/oxipng "oxipng-.*-${arch}-unknown-linux-musl\\.tar\\.gz$"
  install_release_binary hadolint hadolint/hadolint "hadolint-linux-${arch}$"
  install_release_binary grype anchore/grype "grype_.*_linux_${arch}\\.tar\\.gz$"

  # Python tools: uv keeps them isolated and up to date.
  if ! has uv; then
    log "Installing uv"
    if [[ -n "${DRY_RUN:-}" ]]; then
      run "curl -LsSf https://astral.sh/uv/install.sh | sh"
    else
      curl -LsSf https://astral.sh/uv/install.sh | sh
    fi
  fi
  log "Installing zizmor and semgrep"
  run uv tool install --upgrade zizmor
  run uv tool install --upgrade semgrep
}

install_on_windows() {
  if ! has scoop; then
    warn "Install Scoop (https://scoop.sh) or run this in WSL, then try again."
    exit 1
  fi
  run scoop update
  local tool
  for tool in bun lefthook gh gitleaks actionlint shellcheck trivy typos lychee oxipng hadolint grype; do
    log "Installing or upgrading ${tool}"
    run scoop install "${tool}" || run scoop update "${tool}"
  done
  log "Installing zizmor and semgrep"
  run scoop install uv || true
  run uv tool install --upgrade zizmor
  run uv tool install --upgrade semgrep
  warn "osv-scanner and trufflehog: download them from their GitHub releases pages."
}

install_tools() {
  case "$(uname -s)" in
    Darwin)
      if ! has brew; then
        warn "Install Homebrew first: https://brew.sh"
        exit 1
      fi
      install_with_brew
      ;;
    Linux)
      if has brew; then install_with_brew; else install_on_linux; fi
      ;;
    MINGW* | MSYS* | CYGWIN*) install_on_windows ;;
    *)
      warn "Unsupported system: $(uname -s)"
      exit 1
      ;;
  esac
}

install_project() {
  log "Installing project dependencies and git hooks"
  run bun install
  log "Installing the browsers for browser tests"
  if [[ "$(uname -s)" == "Linux" ]]; then
    run bunx playwright install --with-deps
  else
    run bunx playwright install
  fi
}

main() {
  install_tools
  if [[ -z "${DRY_RUN:-}" && ":${PATH}:" != *":${BIN_DIR}:"* && -d "${BIN_DIR}" ]]; then
    warn "Add ${BIN_DIR} to your PATH so the tools are found."
  fi
  install_project
  if ! has docker; then
    warn "Docker isn't installed. Only the make docker-* commands need it: https://docs.docker.com/get-docker/"
  fi
  log "Done. Run 'make' to see every command."
}

main "$@"
