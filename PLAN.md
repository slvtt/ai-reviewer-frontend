# Plan: pr-review CLI Tool

## Context

Build an open-source alternative to CodeRabbit — a CLI tool that reads git diff from the current project, loads project architecture docs and review rules, sends everything to Claude API, and outputs a structured code review in the terminal + saves a markdown report.

User wants to run `pr-review` inside any project to get AI-powered code review based on that project's specific rules and architecture.

---

## Stack

**Runtime: Bun** — native TypeScript, fast startup, single binary compile.

**Key dependencies:**
- `@anthropic-ai/sdk` — Claude API with streaming
- `commander` — CLI arg parsing
- `picocolors` — terminal colors (zero-dep)

**API Key:** `ANTHROPIC_API_KEY` env var (auto-loaded from `.env`)

**Default model:** `claude-sonnet-4-6`

---

## Project Structure

```
pr-review/
├── bin/
│   └── pr-review.ts          # Entry point, shebang, top-level wiring
├── src/
│   ├── cli/
│   │   └── args.ts           # Commander config, flag parsing
│   ├── git/
│   │   └── diff.ts           # git diff logic
│   ├── context/
│   │   └── loader.ts         # reads ARCHITECTURE.md + .review/rules.md
│   ├── ai/
│   │   ├── client.ts         # Anthropic SDK streaming wrapper
│   │   └── prompt.ts         # system + user prompt builders
│   ├── output/
│   │   ├── terminal.ts       # pretty terminal renderer
│   │   └── markdown.ts       # markdown report writer
│   └── types.ts              # ReviewResult, Issue, Severity types
├── package.json
└── tsconfig.json
```

---

## CLI Interface

```bash
# Default: review HEAD~1..HEAD
pr-review

# Review staged changes
pr-review --staged

# Review vs base branch
pr-review --base main

# Review between commits
pr-review --from HEAD~3 --to HEAD

# Skip saving markdown
pr-review --no-save

# Output file path
pr-review --output ./my-review.md

# Use different model
pr-review --model claude-opus-4-6

# Print prompt without calling API
pr-review --dry-run

# Show token usage
pr-review --verbose
```

---

## Config Files (placed in the project being reviewed)

### `ARCHITECTURE.md` (project root)
Free-form markdown: tech stack, folder conventions, state management, naming rules, etc.

### `.review/rules.md`
Focused review rules with severity levels:
```markdown
# Review Rules

## Must Check
- No direct fetch() in UI components (use service layer)
- All async functions have error handling

## Forbidden Patterns
- `any` type is not allowed
- `console.log` must not be committed
- Inline styles are forbidden

## Severity Levels
- CRITICAL: Must fix before merge
- WARNING: Should fix, tech debt
- SUGGESTION: Nice to have
- PRAISE: Worth noting
```

### `.review/config.json` (optional)
```json
{
  "model": "claude-sonnet-4-6",
  "maxDiffLines": 3000,
  "skipPaths": ["**/*.lock", "**/dist/**"],
  "outputDir": ".review/reports",
  "autoSave": true
}
```

---

## Claude Prompt Strategy

**Why JSON output:** Deterministic parsing; markdown from LLM is brittle.

**System prompt** instructs Claude to return strict JSON:
```json
{
  "summary": "2-3 sentence assessment",
  "score": 0-100,
  "stats": { "critical": N, "warnings": N, "suggestions": N, "praises": N },
  "files": [
    {
      "path": "src/components/Button.tsx",
      "issues": [
        {
          "severity": "CRITICAL|WARNING|SUGGESTION|PRAISE",
          "line": 42,
          "code": "offending snippet",
          "message": "clear explanation",
          "fix": "concrete code fix"
        }
      ]
    }
  ],
  "generalComments": ["..."]
}
```

**User prompt** assembles:
1. `## Project Architecture` — contents of ARCHITECTURE.md
2. `## Review Rules` — contents of .review/rules.md
3. `## Git Diff` — filtered diff

**Diff filtering:** strip lock files, node_modules, dist, binary files, generated files before sending.

**Temperature: 0** — deterministic reviews.

**Streaming:** buffer full JSON before rendering, show spinner during generation.

---

## Terminal Output

```
╔══════════════════════════════════╗
║  pr-review  |  HEAD~1..HEAD      ║
╚══════════════════════════════════╝

Summary: Added UserCard with data fetching. 2 critical issues found.
Score: 74/100  ■■■■■■■□□□
Stats: 2 CRITICAL | 3 WARNINGS | 5 SUGGESTIONS | 1 PRAISE

── src/components/UserCard.tsx ──────────────────

  [CRITICAL] Line 23
  Code:  const data = await fetch('/api/user/' + id)
  Issue: Direct fetch() in component violates architecture rules.
  Fix:   const data = await userApi.getUser(id)

  [WARNING] Line 41
  Code:  style={{ marginTop: '16px' }}
  Issue: Inline styles forbidden. Use Tailwind classes.
  Fix:   className="mt-4"

General Comments:
  • Consider extracting loading skeleton to shared component

Report saved: .review/reports/2026-03-06-2303.md
```

---

## Implementation Order

### Phase 1: Scaffold + Git
1. `bun init`, configure `package.json` with `bin` field
2. `src/git/diff.ts` — `getDiff(options)` using `Bun.spawn(["git", "diff", ...])`
3. `src/cli/args.ts` — Commander with all flags
4. `bin/pr-review.ts` — wire args + diff, `--dry-run` prints diff and exits

### Phase 2: Context Loader
5. `src/context/loader.ts` — reads ARCHITECTURE.md, `.review/rules.md`, `.review/config.json`
6. Graceful fallback if files don't exist

### Phase 3: Claude Integration
7. `src/ai/prompt.ts` — `buildSystemPrompt()` + `buildUserPrompt(diff, context)`
8. `src/ai/client.ts` — streaming wrapper, buffer JSON, friendly error messages

### Phase 4: Output Rendering
9. `src/types.ts` — `ReviewResult`, `FileReview`, `Issue`, `Severity`
10. `src/output/terminal.ts` — color-coded by severity, score bar, box drawing
11. `src/output/markdown.ts` — GFM tables, fenced code blocks, write to file

### Phase 5: Polish
12. Handle edge cases: no git repo, empty diff, no API key, diff too large, network timeout
13. `bun build --compile` for single binary
14. README with install instructions + config templates

---

## Key Files to Create

| File | Purpose |
|------|---------|
| `bin/pr-review.ts` | Entry point |
| `src/git/diff.ts` | git diff capture + filtering |
| `src/ai/prompt.ts` | Prompt construction (highest leverage) |
| `src/ai/client.ts` | Anthropic streaming wrapper |
| `src/output/terminal.ts` | Terminal renderer |
| `src/output/markdown.ts` | Markdown report writer |
| `src/context/loader.ts` | Config/docs loader |
| `src/types.ts` | Shared types |

---

## Verification

1. Run `pr-review --dry-run` in a project with staged changes — should print assembled prompt
2. Run `pr-review --staged` — should call Claude and print formatted review
3. Run `pr-review --base main` — should diff against main branch
4. Check `.review/reports/` for generated markdown report
5. Test edge cases: no ARCHITECTURE.md, empty diff, missing API key

---

## MVP vs Future

**MVP:** All CLI flags, ARCHITECTURE.md + .review/rules.md context, terminal + markdown output.

**Post-MVP:**
- `pr-review init` to scaffold config templates
- GitHub Actions integration (post review as PR comment)
- Caching (skip API if diff unchanged)
- `--interactive` mode (step through issues)
- Multiple AI provider support (groq, claude ai)
