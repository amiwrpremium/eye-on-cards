/**
 * Applies the repository's GitHub settings with `gh api`. Safe to run again:
 * every step sets the desired state instead of adding to it.
 *
 *   make github            apply everything to the current repository
 *   DRY_RUN=1 make github  only print the calls
 *
 * Needs the GitHub CLI signed in as a repository admin.
 */
import packageJson from '../package.json' with { type: 'json' };

const isDryRun = (process.env['DRY_RUN'] ?? '') !== '';

/** Required checks: job names from the CI, Lint, CodeQL, Docker and Pull request workflows. */
export const REQUIRED_CHECKS = [
  'CI passed',
  'Lint',
  'Analyze (javascript-typescript)',
  'Analyze (actions)',
  'Dockerfile and Compose file',
  'Docker image works (amd64)',
  'Docker image works (arm64)',
  'Title follows Conventional Commits',
] as const;

/** GitHub's role id for repository admins. */
const ADMIN_ROLE_ID = 5;

export const LABELS: readonly { name: string; color: string; description: string }[] = [
  { name: 'dependencies', color: '0366d6', description: 'Dependency updates' },
  { name: 'security', color: 'b60205', description: 'Security fixes and alerts' },
  { name: 'major', color: 'd93f0b', description: 'Major version update; needs review' },
  { name: 'game rules', color: '5319e7', description: 'Changes to src/domain' },
  { name: 'ui', color: '1d76db', description: 'Screens, components and styles' },
  { name: 'offline', color: '0e8a16', description: 'Service worker and app files' },
  { name: 'tests', color: 'fbca04', description: 'Unit and browser tests' },
  { name: 'ci', color: '000000', description: 'GitHub Actions workflows' },
  { name: 'docs', color: '0075ca', description: 'Documentation' },
  { name: 'build', color: 'c5def5', description: 'Build and tooling scripts' },
  { name: 'bug', color: 'd73a4a', description: "Something doesn't work" },
  { name: 'enhancement', color: 'a2eeef', description: 'New feature or request' },
  { name: 'accessibility', color: '7057ff', description: 'Hard to use with assistive tech' },
  { name: 'question', color: 'd876e3', description: 'Asking how something works' },
];

/** What the repository is about, so people looking for these find it. GitHub allows 20. */
export const TOPICS = [
  'pwa',
  'card-games',
  'memory-training',
  'bun',
  'preact',
  'typescript',
  'cards',
  'playing-cards',
  'card-memory',
  'card-counting',
  'blackjack',
  'poker',
  'gin-rummy',
  'casino',
  'memory-game',
  'brain-training',
  'concentration',
  'offline-first',
  'game',
];

/**
 * Network errors that come before the request reaches GitHub, as when a proxy
 * stalls, so sending the same request again can't apply it twice.
 */
const DROPPED_CONNECTION = /TLS handshake timeout|proxyconnect|dial tcp|connection refused/u;
const ATTEMPTS = 4;
const RETRY_DELAY_MS = 3000;

interface GhResult {
  readonly output: string;
  readonly errors: string;
  readonly code: number;
}

async function runGh(parameters: readonly string[], body: unknown): Promise<GhResult> {
  const process = Bun.spawn(['gh', ...parameters], {
    stdin: body === undefined ? 'ignore' : new Blob([JSON.stringify(body)]),
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [output, errors, code] = await Promise.all([
    new Response(process.stdout).text(),
    new Response(process.stderr).text(),
    process.exited,
  ]);
  return { output, errors, code };
}

async function gh(parameters: readonly string[], body?: unknown): Promise<string> {
  const input = body === undefined ? '' : ` <<< ${JSON.stringify(body)}`;
  const printable = `gh ${parameters.join(' ')}${input}`;
  if (isDryRun) {
    console.log(`    ${printable}`);
    return '';
  }
  let result = await runGh(parameters, body);
  for (
    let attempt = 2;
    attempt <= ATTEMPTS && result.code !== 0 && DROPPED_CONNECTION.test(result.errors);
    attempt += 1
  ) {
    console.log(`    The connection to GitHub dropped; trying again (${attempt} of ${ATTEMPTS})`);
    await Bun.sleep(RETRY_DELAY_MS);
    result = await runGh(parameters, body);
  }
  if (result.code !== 0) {
    throw new Error(`${printable}\n${result.errors}`);
  }
  return result.output;
}

async function api(method: string, path: string, body?: unknown): Promise<string> {
  const parameters = ['api', '--method', method, path, '-H', 'X-GitHub-Api-Version: 2022-11-28'];
  return body === undefined ? gh(parameters) : gh([...parameters, '--input', '-'], body);
}

const ESCAPE = '\u{1B}';
const ARROW = `${ESCAPE}[1;34m==>${ESCAPE}[0m`;

function step(title: string): void {
  console.log(`${ARROW} ${title}`);
}

async function repositoryName(): Promise<string> {
  if (isDryRun) {
    return new URL(packageJson.repository.url.replace(/^git\+/, '')).pathname
      .replace(/^\//, '')
      .replace(/\.git$/, '');
  }
  const output = await gh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']);
  return output.trim();
}

/** Creates the ruleset, or replaces the one with the same name. */
async function applyRuleset(
  repository: string,
  ruleset: Readonly<Record<string, unknown>> & { readonly name: string },
): Promise<void> {
  const existing = isDryRun ? '' : await api('GET', `repos/${repository}/rulesets`);
  const match =
    existing === ''
      ? undefined
      : (JSON.parse(existing) as { id: number; name: string }[]).find(
          (candidate) => candidate.name === ruleset.name,
        );
  await (match === undefined
    ? api('POST', `repos/${repository}/rulesets`, ruleset)
    : api('PUT', `repos/${repository}/rulesets/${match.id}`, ruleset));
}

async function main(): Promise<void> {
  const repository = await repositoryName();
  console.log(`${isDryRun ? 'Would set up' : 'Setting up'} ${repository}`);

  // Feature pull requests are rebased, so their small commits reach master one
  // by one; bots' pull requests are squashed into a single commit.
  step('Repository: rebase or squash merges, auto-merge, tidy branches, description and homepage');
  await api('PATCH', `repos/${repository}`, {
    description: packageJson.description,
    homepage: packageJson.homepage,
    default_branch: 'master',
    has_wiki: false,
    has_projects: false,
    allow_squash_merge: true,
    allow_merge_commit: false,
    allow_rebase_merge: true,
    allow_auto_merge: true,
    allow_update_branch: true,
    delete_branch_on_merge: true,
    squash_merge_commit_title: 'PR_TITLE',
    squash_merge_commit_message: 'PR_BODY',
    security_and_analysis: {
      secret_scanning: { status: 'enabled' },
      secret_scanning_push_protection: { status: 'enabled' },
    },
  });
  await api('PUT', `repos/${repository}/topics`, { names: TOPICS });

  step('Security: Dependabot alerts and private vulnerability reporting');
  await api('PUT', `repos/${repository}/vulnerability-alerts`);
  await api('PUT', `repos/${repository}/private-vulnerability-reporting`);

  step('Actions: read-only token by default; may open pull requests for releases');
  await api('PUT', `repos/${repository}/actions/permissions/workflow`, {
    default_workflow_permissions: 'read',
    can_approve_pull_request_reviews: true,
  });

  step('GitHub Pages: deploy from GitHub Actions');
  const pages = { build_type: 'workflow' };
  try {
    await api('POST', `repos/${repository}/pages`, pages);
  } catch {
    await api('PUT', `repos/${repository}/pages`, pages);
  }

  step(
    'Branch rules for master: pull requests, required checks, linear history; admins may bypass',
  );
  await applyRuleset(repository, {
    name: 'Protect master',
    target: 'branch',
    enforcement: 'active',
    conditions: { ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] } },
    bypass_actors: [
      { actor_id: ADMIN_ROLE_ID, actor_type: 'RepositoryRole', bypass_mode: 'always' },
    ],
    rules: [
      { type: 'deletion' },
      { type: 'non_fast_forward' },
      { type: 'required_linear_history' },
      {
        type: 'pull_request',
        parameters: {
          required_approving_review_count: 0,
          dismiss_stale_reviews_on_push: true,
          require_code_owner_review: false,
          require_last_push_approval: false,
          required_review_thread_resolution: true,
          allowed_merge_methods: ['rebase', 'squash'],
        },
      },
      {
        type: 'required_status_checks',
        parameters: {
          strict_required_status_checks_policy: false,
          required_status_checks: REQUIRED_CHECKS.map((context) => ({ context })),
        },
      },
    ],
  });

  // Releases tag with RELEASE_PLEASE_TOKEN, which acts as the owner, an admin. A personal
  // repository can't exempt the GitHub Actions app itself, only an organization can.
  step('Tag rules for v*: only admins and releases create tags; none can be moved or deleted');
  await applyRuleset(repository, {
    name: 'Protect release tags',
    target: 'tag',
    enforcement: 'active',
    conditions: { ref_name: { include: ['refs/tags/v*'], exclude: [] } },
    bypass_actors: [
      { actor_id: ADMIN_ROLE_ID, actor_type: 'RepositoryRole', bypass_mode: 'always' },
    ],
    rules: [{ type: 'creation' }, { type: 'update' }, { type: 'deletion' }],
  });

  step('Labels used by the labeler, Renovate and issue templates');
  for (const label of LABELS) {
    await gh([
      'label',
      'create',
      label.name,
      '--repo',
      repository,
      '--color',
      label.color,
      '--description',
      label.description,
      '--force',
    ]);
  }

  console.log(isDryRun ? 'Dry run: nothing was changed.' : 'Done.');
}

if (import.meta.main) {
  await main();
}
