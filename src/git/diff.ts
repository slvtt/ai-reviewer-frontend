import type { DiffOptions, ReviewConfig } from "../types.ts";

const DEFAULT_SKIP_PATTERNS = [
  /\.lock$/,
  /package-lock\.json$/,
  /yarn\.lock$/,
  /bun\.lockb$/,
  /node_modules\//,
  /\/dist\//,
  /\/build\//,
  /\/\.next\//,
  /\/coverage\//,
  /\.min\.(js|css)$/,
  /\.map$/,
  /__generated__\//,
  /\.snap$/,
];

function buildDiffArgs(options: DiffOptions): string[] {
  // Returns only the arguments after "git diff"
  if (options.staged) return ["--staged"];
  if (options.base) return [options.base];
  if (options.from && options.to) return [options.from, options.to];
  return ["HEAD~1..HEAD"];
}

function shouldSkipFile(filePath: string, extraPatterns: string[] = []): boolean {
  for (const pattern of DEFAULT_SKIP_PATTERNS) {
    if (pattern.test(filePath)) return true;
  }
  for (const glob of extraPatterns) {
    const regex = new RegExp(
      glob.replace(/\./g, "\\.").replace(/\*\*/g, ".*").replace(/\*/g, "[^/]*")
    );
    if (regex.test(filePath)) return true;
  }
  return false;
}

function filterDiff(raw: string, skipPaths: string[] = []): string {
  const sections = raw.split(/(?=^diff --git )/m);
  const filtered: string[] = [];

  for (const section of sections) {
    if (!section.trim()) continue;

    const match = section.match(/^diff --git a\/(.*?) b\//m);
    if (!match) {
      filtered.push(section);
      continue;
    }

    const filePath = match[1] ?? "";
    if (!shouldSkipFile(filePath, skipPaths)) {
      filtered.push(section);
    }
  }

  return filtered.join("");
}

function truncateDiff(diff: string, maxLines: number): { diff: string; truncated: boolean } {
  const lines = diff.split("\n");
  if (lines.length <= maxLines) {
    return { diff, truncated: false };
  }
  return {
    diff: lines.slice(0, maxLines).join("\n") + "\n... [diff truncated due to size limit]",
    truncated: true,
  };
}

export interface GetDiffResult {
  diff: string;
  truncated: boolean;
  diffRange: string;
}

export async function getDiff(
  options: DiffOptions,
  config: ReviewConfig = {}
): Promise<GetDiffResult> {
  // [P2] Validate --from/--to: require both or neither
  if ((options.from && !options.to) || (!options.from && options.to)) {
    throw new Error("--from and --to must be used together. Example: --from HEAD~3 --to HEAD");
  }

  const maxLines = config.maxDiffLines ?? 3000;
  const skipPaths = config.skipPaths ?? [];

  // Check we're in a git repo
  const checkResult = await Bun.$`git rev-parse --git-dir`.quiet().nothrow();
  if (checkResult.exitCode !== 0) {
    throw new Error("Not a git repository. Run pr-review from inside a git project.");
  }

  // [P1] Fixed: pass diff args individually via Bun.spawn to avoid array-to-string coercion
  const diffArgs = buildDiffArgs(options);
  const proc = Bun.spawn(["git", "diff", ...diffArgs], {
    stdout: "pipe",
    stderr: "pipe",
  });
  await proc.exited;

  if (proc.exitCode !== 0) {
    const stderr = await new Response(proc.stderr).text();
    const msg = stderr.trim();
    if (msg.includes("unknown revision") || msg.includes("ambiguous argument")) {
      throw new Error(
        `Git error: ${msg}\nTip: use --staged for staged changes or --base <branch> to compare branches.`
      );
    }
    throw new Error(`Git error: ${msg}`);
  }

  const raw = await new Response(proc.stdout).text();

  if (!raw.trim()) {
    throw new Error("Nothing to review — diff is empty.");
  }

  const filtered = filterDiff(raw, skipPaths);

  if (!filtered.trim()) {
    throw new Error("Nothing to review — all changed files were filtered out (locks, dist, etc.).");
  }

  const { diff, truncated } = truncateDiff(filtered, maxLines);

  let diffRange = "HEAD~1..HEAD";
  if (options.staged) diffRange = "staged changes";
  else if (options.base) diffRange = `${options.base}..HEAD`;
  else if (options.from && options.to) diffRange = `${options.from}..${options.to}`;

  return { diff, truncated, diffRange };
}