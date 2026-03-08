import type { ProjectContext, ReviewConfig } from "../types.ts";

const CONFIG_DEFAULTS: ReviewConfig = {
  model: "claude-sonnet-4-6",
  maxDiffLines: 3000,
  skipPaths: [],
  outputDir: ".review/reports",
  autoSave: true,
  extraGuides: [],
};

async function readFileIfExists(path: string): Promise<string | undefined> {
  const file = Bun.file(path);
  if (await file.exists()) {
    return file.text();
  }
  return undefined;
}

async function fetchUrl(url: string): Promise<string | undefined> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`[warn] Failed to fetch ${url}: ${res.status} ${res.statusText}`);
      return undefined;
    }
    return res.text();
  } catch (err) {
    console.warn(`[warn] Could not fetch ${url}: ${(err as Error).message}`);
    return undefined;
  }
}

async function loadConfig(cwd: string): Promise<ReviewConfig> {
  const raw = await readFileIfExists(`${cwd}/.review/config.json`);
  if (!raw) return CONFIG_DEFAULTS;

  try {
    const parsed = JSON.parse(raw) as Partial<ReviewConfig>;
    return { ...CONFIG_DEFAULTS, ...parsed };
  } catch {
    console.warn("[warn] .review/config.json is invalid JSON, using defaults.");
    return CONFIG_DEFAULTS;
  }
}

async function loadRules(cwd: string, rulesUrl?: string): Promise<string | undefined> {
  // Local rules take priority
  const local = await readFileIfExists(`${cwd}/.review/rules.md`);
  if (local) return local;

  // Load remote rules only if explicitly set in config
  if (rulesUrl) {
    const remote = await fetchUrl(rulesUrl);
    if (remote) {
      console.log(`[info] No .review/rules.md found, using remote rules: ${rulesUrl}`);
    }
    return remote;
  }

  return undefined;
}

async function loadExtraGuides(urls: string[]): Promise<string | undefined> {
  if (urls.length === 0) return undefined;

  const results = await Promise.all(urls.map(fetchUrl));
  const loaded = results.filter((r): r is string => r !== undefined);

  if (loaded.length === 0) return undefined;
  return loaded.join("\n\n---\n\n");
}

export async function loadContext(cwd: string = process.cwd()): Promise<ProjectContext> {
  const config = await loadConfig(cwd);

  const [architecture, rules, extraGuides] = await Promise.all([
    readFileIfExists(`${cwd}/ARCHITECTURE.md`),
    loadRules(cwd, config.rulesUrl),
    loadExtraGuides(config.extraGuides ?? []),
  ]);

  return { architecture, rules, extraGuides, config };
}