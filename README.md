# pr-review

AI-powered code review CLI. Reads git diff, loads your project rules and architecture docs, sends everything to Claude or Groq, and outputs a structured review in the terminal + saves a markdown report.

## Install

```bash
bun install
```

## Usage

```bash
# Review last commit (default)
bun run start

# Review staged changes
bun run start --staged

# Review vs base branch
bun run start --base main

# Review between commits
bun run start --from HEAD~3 --to HEAD

# Print prompt without calling API (no tokens spent)
bun run start --dry-run

# Use Groq instead of Claude (free tier)
bun run start --provider groq

# Use specific model
bun run start --provider groq --model qwen/qwen3-32b

# Skip saving markdown report
bun run start --no-save

# Show token usage
bun run start --verbose
```

## Config files (place in the project you're reviewing)

| File | Purpose |
|------|---------|
| `ARCHITECTURE.md` | Tech stack, folder conventions, naming rules |
| `.review/rules.md` | Project-specific review rules with severity levels |
| `.review/config.json` | Model, maxDiffLines, skipPaths, extraGuides |

If `.review/rules.md` is missing, Vue style guide is used as default.

### `.review/config.json`

```json
{
  "model": "claude-sonnet-4-6",
  "maxDiffLines": 3000,
  "skipPaths": ["**/*.lock", "**/dist/**"],
  "outputDir": ".review/reports",
  "autoSave": true,
  "extraGuides": [
    "https://raw.githubusercontent.com/vuejs/docs/main/src/guide/best-practices/accessibility.md"
  ]
}
```

## Environment

```bash
# Claude (Anthropic)
ANTHROPIC_API_KEY=sk-ant-...

# Groq (free tier)
GROQ_API_KEY=gsk_...
```

Add to `.env` in the project root or export in `~/.zshrc`.

## Example output

See [examples/review-example.md](examples/review-example.md) for a sample review report.

## Build single binary

```bash
bun run build
# → dist/pr-review
```