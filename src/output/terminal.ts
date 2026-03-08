import pc from "picocolors";
import type { ReviewResult, Issue, Severity } from "../types.ts";

const SEVERITY_COLOR: Record<Severity, (s: string) => string> = {
  CRITICAL: pc.red,
  WARNING: pc.yellow,
  SUGGESTION: pc.cyan,
  PRAISE: pc.green,
};

const SEVERITY_LABEL: Record<Severity, string> = {
  CRITICAL: "CRITICAL",
  WARNING: "WARNING ",
  SUGGESTION: "SUGGEST ",
  PRAISE: "PRAISE  ",
};

function scoreBar(score: number): string {
  const filled = Math.round(score / 10);
  const empty = 10 - filled;
  return pc.green("■".repeat(filled)) + pc.gray("□".repeat(empty));
}

function scoreColor(score: number): (s: string) => string {
  if (score >= 80) return pc.green;
  if (score >= 60) return pc.yellow;
  return pc.red;
}

function renderIssue(issue: Issue): void {
  const color = SEVERITY_COLOR[issue.severity];
  const label = SEVERITY_LABEL[issue.severity];

  console.log(`  ${color(`[${label.trim()}]`)}${issue.line ? pc.gray(` Line ${issue.line}`) : ""}`);
  if (issue.code) {
    console.log(`  ${pc.gray("Code:")}  ${pc.white(issue.code)}`);
  }
  console.log(`  ${pc.gray("Issue:")} ${issue.message}`);
  if (issue.fix) {
    console.log(`  ${pc.gray("Fix:")}   ${pc.green(issue.fix)}`);
  }
  console.log();
}

function sectionDivider(label: string): void {
  const width = 60;
  const dashes = "─".repeat(Math.max(0, width - label.length - 3));
  console.log(pc.gray(`\n── ${pc.white(label)} ${dashes}`));
  console.log();
}

export function renderTerminal(result: ReviewResult, diffRange: string): void {
  // Header box
  const title = `  pr-review  |  ${diffRange}  `;
  const border = "═".repeat(title.length);
  console.log(pc.cyan(`╔${border}╗`));
  console.log(pc.cyan("║") + pc.bold(title) + pc.cyan("║"));
  console.log(pc.cyan(`╚${border}╝`));
  console.log();

  // Summary
  console.log(`${pc.bold("Summary:")} ${result.summary}`);
  console.log();

  // Score
  const col = scoreColor(result.score);
  console.log(`${pc.bold("Score:")}   ${col(`${result.score}/100`)}  ${scoreBar(result.score)}`);
  console.log();

  // Stats
  const s = result.stats;
  const statsLine = [
    s.critical > 0 ? pc.red(`${s.critical} CRITICAL`) : null,
    s.warnings > 0 ? pc.yellow(`${s.warnings} WARNINGS`) : null,
    s.suggestions > 0 ? pc.cyan(`${s.suggestions} SUGGESTIONS`) : null,
    s.praises > 0 ? pc.green(`${s.praises} PRAISE`) : null,
  ]
    .filter(Boolean)
    .join(pc.gray(" | "));
  console.log(`${pc.bold("Stats:")}   ${statsLine || pc.gray("no issues found")}`);

  // Files
  for (const file of result.files) {
    if (file.issues.length === 0) continue;
    sectionDivider(file.path);
    for (const issue of file.issues) {
      renderIssue(issue);
    }
  }

  // General comments
  if (result.generalComments.length > 0) {
    sectionDivider("General Comments");
    for (const comment of result.generalComments) {
      console.log(`  ${pc.gray("•")} ${comment}`);
    }
    console.log();
  }
}