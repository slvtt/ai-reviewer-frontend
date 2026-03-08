import { Command } from "commander";

export interface CliOptions {
  staged: boolean;
  base?: string;
  from?: string;
  to?: string;
  save: boolean;
  output?: string;
  model?: string;
  provider: "anthropic" | "groq";
  dryRun: boolean;
  verbose: boolean;
}

export function parseArgs(): CliOptions {
  const program = new Command();

  program
    .name("pr-review")
    .description("AI-powered code review based on your project rules and architecture")
    .version("0.1.0")
    .option("--staged", "review staged changes", false)
    .option("--base <branch>", "review diff against base branch (e.g. main)")
    .option("--from <ref>", "review from git ref")
    .option("--to <ref>", "review to git ref")
    .option("--no-save", "skip saving markdown report")
    .option("--output <path>", "custom output path for markdown report")
    .option("--model <name>", "model to use (depends on provider)")
    .option("--provider <name>", "AI provider: anthropic or groq (default: anthropic)", "anthropic")
    .option("--dry-run", "print assembled prompt without calling API", false)
    .option("--verbose", "show token usage and extra info", false)
    .parse(process.argv);

  const opts = program.opts();

  return {
    staged: opts["staged"] as boolean,
    base: opts["base"] as string | undefined,
    from: opts["from"] as string | undefined,
    to: opts["to"] as string | undefined,
    save: opts["save"] as boolean,
    output: opts["output"] as string | undefined,
    model: opts["model"] as string | undefined,
    provider: (opts["provider"] as string) === "groq" ? "groq" : "anthropic",
    dryRun: opts["dryRun"] as boolean,
    verbose: opts["verbose"] as boolean,
  };
}