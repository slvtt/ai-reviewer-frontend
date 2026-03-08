import Groq from "groq-sdk";
import type { ReviewResult } from "../types.ts";
import { buildSystemPrompt, buildUserPrompt } from "./prompt.ts";
import { parseReviewResult } from "./parse.ts";
import type { ProjectContext } from "../types.ts";

const DEFAULT_MODEL = "groq/compound";

function makeSpinner() {
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  let i = 0;
  const interval = setInterval(() => {
    process.stdout.write(`\r${frames[i++ % frames.length]}  Reviewing with Groq...`);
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

export async function runReviewGroq(
  diff: string,
  context: ProjectContext,
  options: RunReviewOptions = {}
): Promise<ReviewResult> {
  const apiKey = process.env["GROQ_API_KEY"];
  if (!apiKey) {
    throw new Error(
      "GROQ_API_KEY is not set. Add it to your .env file or export it in your shell.\nGet a free key at https://console.groq.com"
    );
  }

  const client = new Groq({ apiKey });
  const model = options.model ?? DEFAULT_MODEL;

  const systemPrompt = buildSystemPrompt();
  const userPrompt = buildUserPrompt(diff, context);

  const spinner = makeSpinner();

  let fullText = "";

  try {
    const stream = await client.chat.completions.create({
      model,
      temperature: 0,
      max_tokens: 4096,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content ?? "";
      fullText += delta;
    }
  } finally {
    spinner.stop();
  }

  if (options.verbose) {
    console.log(`Model used: ${model}`);
  }

  return parseReviewResult(fullText, "Groq");
}