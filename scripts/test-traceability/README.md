# Test traceability report

> **Purpose** — Map user flows and test categories to Vitest and Playwright declarations.
> **Deps** — Node 24. Running selected tests also requires pnpm and the project's test runners.
> **Copy to** — Copy the generator to `scripts/reports/` and the sample inputs to `docs/test-traceability-reports/`.
> **Use when** — You want specs and acceptance criteria to have visible links to the tests that cover them.

This is the [A11y Road generator](https://github.com/lsr-explore/a11y-road/blob/main/scripts/reports/traceability-report.mjs).
The included flow catalog and untagged baseline are reference inputs from that project.

## Adapt it to your project

1. Copy `traceability-report.mjs` to `scripts/reports/` and copy `flows.json` and
   `untagged-baseline.json` to `docs/test-traceability-reports/`. Replace the sample flows,
   surfaces, and category expectations with yours. Set the baseline counts to your existing
   untagged declarations by package, or use an empty baseline for a suite that starts fully tagged.
2. Update `collectFiles` to scan your test directories. If you use `--run`, adapt its
   workspace roots and runner commands to your test configs.
3. Add annotations using your catalog's flow IDs and categories. The source parser assumes
   consistent two-space indentation for nesting and the Playwright annotation shape shown below.
4. Add these entries to your package scripts and run them from the destination project root.

```json
{
  "traceability:report": "node scripts/reports/traceability-report.mjs",
  "traceability:check": "node scripts/reports/traceability-report.mjs --check",
  "traceability:fix": "node scripts/reports/traceability-report.mjs --fix",
  "traceability:run": "node scripts/reports/traceability-report.mjs --run"
}
```

## Annotate and report

Place a comment above a Vitest test or describe block.

```ts
// @trace flow=clinic.booking category=a11y
```

Use Playwright's native `annotation` field on a test declaration.

```ts
annotation: [
  { type: 'flow', description: 'clinic.booking' },
  { type: 'category', description: 'functionality' },
]
```

Run `pnpm traceability:report` to generate Markdown, JSON, and per-flow pages. Use
`pnpm traceability:check` to validate catalog references and the untagged baseline without
executing the suite. The report counts source declarations. Use the test runners for pass
results and line coverage.

`pnpm traceability:fix` rewrites supported category aliases and lowers the baseline as
declarations gain annotations. `pnpm traceability:run --flow clinic.booking` runs files
that contain matching declarations. You can also select by `--category`.

For a spec-driven workflow, define stable flow IDs while writing acceptance criteria,
reference those IDs from tests, and review the generated flow report for missing evidence.
