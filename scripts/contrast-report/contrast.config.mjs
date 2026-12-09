export default {
  title: 'A11y Road token contrast',

  // Paths are relative to this config file.
  stylesheet: '../../apps/a11y-road/src/app/global.css',
  outputDir: '../../docs/contrast-report',

  // Each selector names a block of custom properties in the stylesheet.
  themes: {
    light: ':root',
    dark: ':root.dark',
  },

  // Flag passes less than this far above the minimum. Strict mode fails on them.
  warningMargin: 0.25,

  // [foreground token, background token, minimum ratio]
  // A null minimum records a decorative pairing without grading it.
  pairs: [
    ['foreground', 'background', 4.5],
    ['muted-foreground', 'muted', 4.5],
    ['primary-foreground', 'primary', 4.5],
    ['destructive-foreground', 'destructive', 4.5],
    ['sidebar-foreground', 'sidebar-background', 4.5],
    ['sidebar-primary-foreground', 'sidebar-primary', 4.5],
    ['sidebar-accent-foreground', 'sidebar-accent', 4.5],
    ['input', 'background', 3],
    ['ring', 'background', 3],
    ['sidebar-ring', 'sidebar-background', 3],
    ['border', 'background', null],
    ['sidebar-border', 'sidebar-background', null],
  ],
};
