# Fixly — Project Description

*(Copy this into the required Google Doc. Fill in your name, repo link,
deployed link, and demo video link before submitting.)*

**Track:** Theme 8 — AI for Societal Good
**Team / Author:** [your name]
**Deployed link:** [your Vercel URL]
**GitHub repo:** [your public repo URL]
**Demo video:** [your video link]

## Problem Statement

Most websites fail basic accessibility checks — missing alt text,
unlabeled form fields, keyboard traps, broken heading structure — not
because developers don't care, but because accessibility auditing tools
today only *report* problems and leave the fixing to a human who often
doesn't have the WCAG spec memorized. That gap between "here's what's
wrong" and "here's the fix" is where most accessibility debt survives.

## Solution

Fixly is an agentic accessibility auditor that closes that gap. Instead
of producing a static report, it runs a visible three-step agent loop:

1. **Plan** — scans pasted HTML against 8 WCAG 2.1 success criteria and
   reasons about each violation found.
2. **Fix** — applies safe, deterministic repairs automatically (alt
   text, ARIA labels, language attributes, keyboard roles, de-duplicated
   ids).
3. **Review** — re-scans its own fixed output to confirm the repairs
   actually resolved the issues, and honestly flags anything that needs
   a human judgment call (real contrast ratios, heading restructuring)
   rather than pretending to fix it.

This plan → act → self-review structure is the core "agentic" behavior
the hackathon is judging for — not a single autocomplete-style
suggestion, but a pipeline that checks its own work.

## Technical Stack

- React 18 + Vite (client-side only, no backend)
- Custom DOM-analysis engine (`src/agent.js`) using the native
  `DOMParser` API — no external accessibility library
- Deployed as a static site (Vercel), no credentials required to access

## Use of Codex

[Describe here how you used Codex during the build — e.g. "Used Codex
to scaffold the rule engine, iterate on WCAG rule coverage, and
self-review generated fixes against edge cases like fragment vs.
full-document HTML input." Be specific about planning/multi-step/review
usage, since that's 15% of the score.]

## What makes it different

Most accessibility tools stop at detection. Fixly closes the loop by
fixing what it safely can and being transparent about what it can't —
which is also a more honest, trustworthy model for what an "agent"
should do: act where it's confident, defer where it isn't.
