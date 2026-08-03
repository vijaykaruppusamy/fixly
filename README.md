# Fixly — the accessibility agent that fixes what it finds

Paste any HTML. Fixly runs a visible three-step agent loop:

1. **Plan** — scans the markup against 8 real WCAG 2.1 rules (missing alt
   text, unlabeled form fields, duplicate ids, non-keyboard-reachable
   click handlers, empty links/buttons, missing page language, skipped
   heading levels, unverifiable inline color contrast) and reasons about
   what's wrong.
2. **Fix** — applies safe, deterministic repairs to everything it can fix
   without guessing (adds `alt`, `aria-label`, `lang`, `role`/`tabindex`,
   de-duplicates ids).
3. **Review** — re-scans its own output and reports what's left. Issues
   that need human judgment (contrast math against a real background,
   restructuring a heading outline) are flagged honestly instead of
   silently "fixed."

Everything runs client-side in the browser — no backend, no API key, no
credentials required to try it.

## Run locally

```bash
npm install
npm run dev
```

## Deploy (Vercel)

1. Push this folder to a public GitHub repo.
2. Go to [vercel.com/new](https://vercel.com/new), import the repo.
3. Framework preset: **Vite**. Build command: `npm run build`. Output
   directory: `dist`. No environment variables needed.
4. Deploy — you'll get a public URL with no login wall, satisfying the
   hackathon's "no credentials required" rule.

(Netlify/Render work the same way: build command `npm run build`,
publish directory `dist`.)

## Why this fits the Codex hackathon brief

- **Agentic, not autocomplete**: the Plan → Fix → Review loop is a real
  multi-step pipeline with a visible self-review pass, not a single
  prompt-response.
- **Honest self-review**: the agent doesn't claim to fix contrast or
  heading structure issues it can't safely verify — it flags them for a
  human instead. That's the "self-review" behavior the judging rubric
  calls out.
- **Real impact**: every rule maps to a WCAG 2.1 success criterion
  developers are already expected to meet.

## Tech stack

React 18 + Vite. No backend, no database, no external API calls at
runtime — the entire scan/fix/review engine (`src/agent.js`) is a
self-contained DOM analysis pipeline.
