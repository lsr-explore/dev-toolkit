# Token contrast report

> **Purpose** — Check named color-token pairs in light and dark themes and generate Markdown and JSON reports.
> **Deps** — Node 24, no npm dependencies.
> **Copy to** — Copy the generator, config, and ratio helper together to `scripts/reports/`.
> **Use when** — You want a repeatable contrast check for design tokens your UI uses together.

This snippet adapts the [A11y Road generator](https://github.com/lsr-explore/a11y-road/blob/main/scripts/reports/contrast-report.mjs).
The sample config uses A11y Road's stylesheet and pairings.

## Adapt it to your project

1. Copy `contrast-report.mjs`, `contrast.config.mjs`, and `contrast.ts` together to
   `scripts/reports/`.
2. Set the stylesheet and output directory in `contrast.config.mjs`. Paths resolve relative
   to the config. Set each theme to the exact selector of a token block, such as `:root.dark`.
   The parser reads bare HSL channels such as `221 39% 11%` and same-theme aliases such as
   `var(--foreground)`.
3. Set your pairs, minimum ratios, and strict-mode warning margin in the config. Write token
   names without the leading `--`. A `null` minimum records a decorative pairing without
   grading it.
4. Add these entries to the destination project's package scripts.

```json
{
  "contrast:report": "node scripts/reports/contrast-report.mjs",
  "contrast:check": "node scripts/reports/contrast-report.mjs --check",
  "contrast:check:strict": "node scripts/reports/contrast-report.mjs --check --strict"
}
```

Run `pnpm contrast:report` to generate `docs/contrast-report/contrast.md` and `contrast.json`.
Run `pnpm contrast:check` in CI to fail on insufficient contrast or missing or stale reports.
Strict mode also fails on passes within 0.25:1 of their target. Use browser checks for rendered
states, gradients, and colors outside the configured matrix.

The report fingerprints the stylesheet, config, generator, and helper. If you move the helper
to a shared `lib/` directory, update both its import and its `import.meta.resolve` reference
in the generator.
