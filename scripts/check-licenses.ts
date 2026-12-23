/**
 * Checks the licenses of every installed package: what the app ships must be
 * permissive, and nothing installed, development tools included, may be GPL.
 * Reads node_modules directly, so the check needs no extra dependencies.
 * Run with `bun run lint:licenses`.
 * @module
 */
import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import path from 'node:path';

import { ROOT } from './paths.ts';

/** Licenses allowed in what the app ships. */
const SHIPPED_LICENSES: ReadonlySet<string> = new Set([
  'MIT',
  'ISC',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'OFL-1.1',
  'CC0-1.0',
]);

/** GPL and AGPL in any version or variant; LGPL is allowed in development tools. */
const GPL = /^A?GPL-[23]\.0(?:-only|-or-later|\+)?$/u;

interface PackageJson {
  readonly name?: string;
  readonly version?: string;
  readonly private?: boolean;
  readonly license?: string | { readonly type?: string };
  readonly licenses?: readonly { readonly type?: string }[];
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly optionalDependencies?: Readonly<Record<string, string>>;
}

interface InstalledPackage {
  readonly directory: string;
  readonly id: string;
  readonly license: string;
  readonly manifest: PackageJson;
}

async function readManifest(directory: string): Promise<PackageJson | null> {
  const file = Bun.file(path.join(directory, 'package.json'));
  return (await file.exists()) ? ((await file.json()) as PackageJson) : null;
}

/** The SPDX expression a package declares, or "UNKNOWN". */
function licenseOf(manifest: PackageJson): string {
  const { license, licenses } = manifest;
  if (typeof license === 'string') {
    return license;
  }
  const declared = license?.type ?? licenses?.map((entry) => entry.type).join(' OR ');
  return declared === undefined || declared === '' ? 'UNKNOWN' : declared;
}

/** The choices in an expression such as "(MIT OR Apache-2.0)". */
function alternatives(expression: string): string[] {
  return expression
    .replaceAll(/[()]/gu, '')
    .split(' OR ')
    .map((choice) => choice.trim());
}

/** Every package directory under `modules`, nested node_modules included. */
async function packageDirectories(modules: string): Promise<string[]> {
  let entries: Dirent[];
  try {
    entries = await readdir(modules, { withFileTypes: true });
  } catch {
    // Most packages have no node_modules of their own.
    return [];
  }
  const directories: string[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.') || !(entry.isDirectory() || entry.isSymbolicLink())) {
      continue;
    }
    const directory = path.join(modules, entry.name);
    const found = entry.name.startsWith('@')
      ? await packageDirectories(directory)
      : [directory, ...(await packageDirectories(path.join(directory, 'node_modules')))];
    directories.push(...found);
  }
  return directories;
}

async function installedPackages(): Promise<Map<string, InstalledPackage>> {
  const packages = new Map<string, InstalledPackage>();
  const directories = await packageDirectories(path.join(ROOT, 'node_modules'));
  for (const directory of directories) {
    const manifest = await readManifest(directory);
    if (manifest?.name === undefined || manifest.private === true) {
      continue;
    }
    const id = `${manifest.name}@${manifest.version ?? '?'}`;
    packages.set(directory, { directory, id, license: licenseOf(manifest), manifest });
  }
  return packages;
}

/** Finds `name` the way Node does: in node_modules next to `from`, then in each folder above. */
function resolve(
  name: string,
  from: string,
  packages: ReadonlyMap<string, InstalledPackage>,
): InstalledPackage | undefined {
  for (let directory = from; directory.startsWith(ROOT); directory = path.dirname(directory)) {
    const found = packages.get(path.join(directory, 'node_modules', name));
    if (found !== undefined) {
      return found;
    }
    if (directory === ROOT) {
      break;
    }
  }
  return undefined;
}

/** The packages the app ships: the root's dependencies and theirs, not devDependencies. */
function shippedPackages(
  root: PackageJson,
  packages: ReadonlyMap<string, InstalledPackage>,
): InstalledPackage[] {
  const shipped = new Set<string>();
  const order: InstalledPackage[] = [];
  const queue: { readonly name: string; readonly from: string }[] = Object.keys({
    ...root.dependencies,
    ...root.optionalDependencies,
  }).map((name) => ({ name, from: ROOT }));
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    const found = resolve(next.name, next.from, packages);
    if (found === undefined || shipped.has(found.directory)) {
      continue;
    }
    shipped.add(found.directory);
    order.push(found);
    const { dependencies, optionalDependencies } = found.manifest;
    const names = Object.keys({ ...dependencies, ...optionalDependencies });
    for (const name of names) {
      queue.push({ name, from: found.directory });
    }
  }
  return order;
}

async function main(): Promise<void> {
  const root = await readManifest(ROOT);
  if (root === null) {
    throw new Error('package.json is missing');
  }
  const packages = await installedPackages();
  const installed = Array.from(packages.values(), (found) => found);
  const shipped = shippedPackages(root, packages);
  const problems = [
    ...shipped
      .filter(({ license }) =>
        alternatives(license).every((choice) => !SHIPPED_LICENSES.has(choice)),
      )
      .map(({ id, license }) => `${id} ships with the app under ${license}, which isn't allowed`),
    ...installed
      .filter(({ license }) => alternatives(license).every((choice) => GPL.test(choice)))
      .map(({ id, license }) => `${id} is under ${license}; GPL isn't allowed, even in tools`),
  ];
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
    return;
  }
  const summary = shipped.map(({ id, license }) => `${id} (${license})`).join(', ');
  console.log(`Licenses OK: ${packages.size} packages checked; the app ships ${summary}.`);
}

await main();
