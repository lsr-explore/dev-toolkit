#!/usr/bin/env node
// Port of Art Loupe's token matrix, source fingerprint, and read-only check workflow.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve as resolvePath, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrastRatio, hslToRgb } from './contrast.ts';
import config from './contrast.config.mjs';

const configPath = fileURLToPath(import.meta.resolve('./contrast.config.mjs'));
const helperPath = fileURLToPath(import.meta.resolve('./contrast.ts'));
const configDir = dirname(configPath);
const read = (file) => readFileSync(file, 'utf8');
const displayPath = (file) => relative(configDir, file).split(sep).join('/');
const digest = (value) => createHash('sha256').update(value).digest('hex');

const main = (args) => {
  const stylesheet = resolvePath(configDir, config.stylesheet);
  const outDir = resolvePath(configDir, config.outputDir);
  const rows = measureThemes(stylesheet, config);
  const provenance = fingerprintInputs(stylesheet);
  const report = buildReports(config.title, rows, provenance, outDir);

  if (args.includes('--check')) {
    process.exitCode = checkReports(report, rows, args.includes('--strict'));
  } else {
    writeReports(outDir, report.files);
  }
  console.log(`contrast: ${report.summary}`);
};

const fingerprintInputs = (stylesheet) => {
  const inputs = [stylesheet, configPath, helperPath, import.meta.filename].map((file) => ({
    path: displayPath(file),
    sha256: digest(readFileSync(file)),
  }));
  return {
    generated_by: displayPath(import.meta.filename),
    inputs_fingerprint: digest(inputs.map(({ path, sha256 }) => path + ':' + sha256).join('\n')),
    inputs,
  };
};

const readTokens = (css, stylesheet, theme, selector) => {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const block = css.match(new RegExp(`(?:^|[{}])\\s*${escapedSelector}\\s*\\{([^}]+)\\}`))?.[1];
  if (!block) {
    throw new Error(
      `Theme "${theme}" has no token block matching "${selector}" in ${displayPath(stylesheet)}.`,
    );
  }
  return new Map(
    [...block.matchAll(/--([\w-]+)\s*:\s*([^;]+)(?:;|$)/g)].map(([, name, value]) => [
      name,
      value.trim(),
    ]),
  );
};

const parseHslToken = (name, value) => {
  const match =
    /^(-?(?:\d+(?:\.\d+)?|\.\d+))\s+((?:\d+(?:\.\d+)?|\.\d+))%\s+((?:\d+(?:\.\d+)?|\.\d+))%$/.exec(
      value,
    );
  if (!match) throw new Error(`Unsupported HSL token --${name}: ${value}`);
  const [, hue, saturation, lightness] = match.map(Number);
  if (!Number.isFinite(hue) || saturation > 100 || lightness > 100) {
    throw new Error(`Out-of-range HSL token --${name}: ${value}`);
  }
  return hslToRgb(hue, saturation, lightness);
};

const resolveToken = (tokens, name, seen = new Set()) => {
  if (seen.has(name)) throw new Error(`Circular token alias: --${name}`);
  const value = tokens.get(name);
  if (!value) throw new Error(`Missing color token: --${name}`);
  const alias = /^var\(--([\w-]+)\)$/.exec(value);
  return alias
    ? resolveToken(tokens, alias[1], new Set([...seen, name]))
    : parseHslToken(name, value);
};

const measurePair = (mode, tokens, foreground, background, target) => {
  const pair = `${mode} --${foreground} on --${background}`;
  if (target !== null && (!Number.isFinite(target) || target < 1 || target > 21)) {
    throw new Error(`${pair}: expected a minimum ratio between 1 and 21 or null, got ${target}.`);
  }
  try {
    return [resolveToken(tokens, foreground), resolveToken(tokens, background)];
  } catch (error) {
    throw new Error(`${pair}: ${error.message}`);
  }
};

const describeColor = ({ red, green, blue }) => {
  const rgb = { red: Math.round(red), green: Math.round(green), blue: Math.round(blue) };
  const hex =
    '#' +
    Object.values(rgb)
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('');
  return { hex, rgb };
};

const formatColor = ({ hex, rgb }) => `\`${hex}\` / \`rgb(${Object.values(rgb).join(', ')})\``;

const measureThemes = (stylesheet, { themes, pairs, warningMargin }) => {
  if (!Number.isFinite(warningMargin) || warningMargin < 0) {
    throw new Error('warningMargin must be a nonnegative number.');
  }
  const css = read(stylesheet).replace(/\/\*[\s\S]*?\*\//g, '');
  return Object.entries(themes).flatMap(([mode, selector]) => {
    const tokens = readTokens(css, stylesheet, mode, selector);
    return pairs.map(([foreground, background, target]) => {
      const [foregroundRgb, backgroundRgb] = measurePair(
        mode,
        tokens,
        foreground,
        background,
        target,
      );
      const ratio = contrastRatio(foregroundRgb, backgroundRgb);
      const status =
        target === null
          ? 'unbarred'
          : ratio < target
            ? 'error'
            : ratio < target + warningMargin
              ? 'warning'
              : 'pass';
      return {
        mode,
        foreground,
        foregroundColor: describeColor(foregroundRgb),
        background,
        backgroundColor: describeColor(backgroundRgb),
        ratio,
        target,
        status,
      };
    });
  });
};

const buildReports = (title, rows, provenance, outDir) => {
  const counts = Object.fromEntries(
    ['pass', 'warning', 'error', 'unbarred'].map((status) => [
      status,
      rows.filter((row) => row.status === status).length,
    ]),
  );
  const summary = `${counts.pass} pass, ${counts.warning} warning, ${counts.error} error, ${counts.unbarred} unbarred`;
  const reportedRows = rows.map((row) => ({ ...row, ratio: Number(row.ratio.toFixed(8)) }));
  return {
    counts,
    summary,
    files: [
      [
        join(outDir, 'contrast.json'),
        JSON.stringify({ provenance, counts, rows: reportedRows }, null, 2) + '\n',
      ],
      [
        join(outDir, 'contrast.md'),
        renderMarkdown(title, rows, summary, provenance.inputs_fingerprint),
      ],
    ],
  };
};

const renderMarkdown = (title, rows, summary, fingerprint) =>
  [
    `# ${title}`,
    '',
    'Generated by `pnpm contrast:report` from the configured theme tokens.',
    '',
    summary + '.',
    '',
    `Inputs fingerprint: \`${fingerprint}\`.`,
    '',
    'Unbarred means the report records the ratio without a minimum WCAG contrast target for that',
    'decorative pairing. The result does not count as a pass or failure.',
    '',
    'Hex and RGB values show the nearest 8-bit sRGB colors. The ratios use the original, unrounded',
    'values derived from the theme tokens.',
    '',
    '| Mode | Foreground | Foreground color | Background | Background color | Ratio | Target | Result |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map(
      ({ mode, foreground, foregroundColor, background, backgroundColor, ratio, target, status }) =>
        `| ${mode} | \`--${foreground}\` | ${formatColor(foregroundColor)} | \`--${background}\` | ${formatColor(backgroundColor)} | ${(Math.floor(ratio * 100) / 100).toFixed(2)}:1 | ${target === null ? '—' : target + ':1'} | ${status} |`,
    ),
    '',
    'The matrix measures configured token pairs. Rendered layouts, custom example colors,',
    'and visual states outside these pairs require browser checks.',
    '',
  ].join('\n');

const checkReports = ({ counts, files }, rows, strict) => {
  for (const row of rows.filter(({ status }) => status === 'error' || status === 'warning')) {
    console.log(
      `${row.status}: ${row.mode} --${row.foreground} on --${row.background} (${row.ratio.toFixed(4)}:1, target ${row.target}:1)`,
    );
  }
  let stale = false;
  for (const [file, contents] of files) {
    if (!existsSync(file) || read(file) !== contents) {
      console.warn(`${displayPath(file)} is missing or stale. Run pnpm contrast:report.`);
      stale = true;
    }
  }
  return stale || counts.error > 0 || (strict && counts.warning > 0) ? 1 : 0;
};

const writeReports = (outDir, files) => {
  mkdirSync(outDir, { recursive: true });
  for (const [file, contents] of files) {
    writeFileSync(file, contents);
  }
};

main(process.argv.slice(2));
