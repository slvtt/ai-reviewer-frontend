import Anthropic from "@anthropic-ai/sdk";
import type { ReviewResult } from "../types.ts";
import { buildSystemPrompt, buildUserPrompt } from "./prompt.ts";
import { parseReviewResult } from "./parse.ts";
import type { ProjectContext } from "../types.ts";

const DEFAULT_MODEL = "claude-sonnet-4-6";

function makeSpinner() {
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  let i = 0;
  const interval = setInterval(() => {
    process.stdout.write(`\r${frames[i++ % frames.length]}  Reviewing with Claude...`);
  }, 80);
  return {
    stop() {
      clearInterval(interval);
      process.stdout.write("\r\x1b[K");
    },
  };
}

export interface RunReviewOptions {
  model?: string;
  verbose?: boolean;
}

export async function runReview(
  diff: string,
  context: ProjectContext,
  options: RunReviewOptions = {}
): Promise<ReviewResult> {
  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Add it to your .env file or export it in your shell."
    );
  }

  const client = new Anthropic({ apiKey });
  const model = options.model ?? context.config.model ?? DEFAULT_MODEL;

  const systemPrompt = buildSystemPrompt();
  const userPrompt = buildUserPrompt(diff, context);

  const spinner = makeSpinner();

  let fullText = "";
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    const stream = client.messages.stream({
      model,
      max_tokens: 4096,
      temperature: 0,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    });

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        fullText += event.delta.text;
      }
      if (event.type === "message_delta" && event.usage) {
        outputTokens = event.usage.output_tokens;
      }
      if (event.type === "message_start" && event.message.usage) {
        inputTokens = event.message.usage.input_tokens;
      }
    }
  } finally {
    spinner.stop();
  }

  if (options.verbose) {
    console.log(`Tokens used: ${inputTokens} in / ${outputTokens} out`);
  }

  return parseReviewResult(fullText, "Claude");
}