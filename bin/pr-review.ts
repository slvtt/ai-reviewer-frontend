#!/usr/bin/env bun
import pc from "picocolors";
import { parseArgs } from "../src/cli/args.ts";
import { getDiff } from "../src/git/diff.ts";
import { loadContext } from "../src/context/loader.ts";
import { buildSystemPrompt, buildUserPrompt } from "../src/ai/prompt.ts";
import { runReview } from "../src/ai/client.ts";
import { runReviewGroq } from "../src/ai/groq-client.ts";
import { renderTerminal } from "../src/output/terminal.ts";
import { saveMarkdown } from "../src/output/markdown.ts";

async function main() {
  const opts = parseArgs();

  const context = await loadContext();

  const diffOptions = {
    staged: opts.staged,
    base: opts.base,
    from: opts.from,
    to: opts.to,
  };

  let diffResult: Awaited<ReturnType<typeof getDiff>>;
  try {
    diffResult = await getDiff(diffOptions, context.config);
  } catch (err) {
    console.error(pc.red(`\nError: ${(err as Error).message}`));
    process.exit(1);
  }

  const { diff, truncated, diffRange } = diffResult;

  if (truncated) {
    console.warn(
      pc.yellow(`[!] Diff was truncated to ${context.config.maxDiffLines} lines. Use --no-save or increase maxDiffLines in .review/config.json.`)
    );
  }

  // --dry-run: print prompt and exit
  if (opts.dryRun) {
    console.log(pc.bold("\n=== System Prompt ===\n"));
    console.log(buildSystemPrompt());
    console.log(pc.bold("\n=== User Prompt ===\n"));
    console.log(buildUserPrompt(diff, context));
    process.exit(0);
  }

  // Run review via selected provider
  let result: Awaited<ReturnType<typeof runReview>>;
  try {
    result = opts.provider === "groq"
      ? await runReviewGroq(diff, context, { model: opts.model, verbose: opts.verbose })
      : await runReview(diff, context, { model: opts.model, verbose: opts.verbose });
  } catch (err) {
    console.error(pc.red(`\nError: ${(err as Error).message}`));
    process.exit(1);
  }

  // Render terminal output
  console.log();
  renderTerminal(result, diffRange);

  // Save markdown report
  const shouldSave = opts.save && (context.config.autoSave ?? true);
  if (shouldSave) {
    try {
      const savedPath = await saveMarkdown(
        result,
        diffRange,
        context.config.outputDir,
        opts.output
      );
      console.log(pc.gray(`Report saved: ${savedPath}`));
    } catch (err) {
      console.warn(pc.yellow(`[!] Could not save report: ${(err as Error).message}`));
    }
  }
}

main();