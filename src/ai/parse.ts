import type { ReviewResult } from "../types.ts";

export function parseReviewResult(raw: string, provider = "LLM"): ReviewResult {
  const cleaned = raw.replace(/^```(?:json)?\n?/m, "").replace(/\n?```$/m, "").trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`${provider} returned invalid JSON:\n${raw.slice(0, 300)}`);
  }

  const r = parsed as Partial<ReviewResult>;

  if (typeof r.summary !== "string" || typeof r.score !== "number" || !Array.isArray(r.files)) {
    throw new Error(`${provider} response is missing required fields (summary, score, files).`);
  }

  // Fill in defaults for optional fields to prevent runtime errors in rendering
  return {
    summary: r.summary,
    score: Math.max(0, Math.min(100, r.score)),
    stats: {
      critical: r.stats?.critical ?? 0,
      warnings: r.stats?.warnings ?? 0,
      suggestions: r.stats?.suggestions ?? 0,
      praises: r.stats?.praises ?? 0,
    },
    files: r.files.map((f) => ({
      path: f.path ?? "unknown",
      issues: Array.isArray(f.issues) ? f.issues : [],
    })),
    generalComments: Array.isArray(r.generalComments) ? r.generalComments : [],
  };
}