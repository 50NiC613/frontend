import fs from 'fs';
import path from 'path';

const replaceInFile = (filePath, replacements) => {
  let content = fs.readFileSync(filePath, 'utf-8');
  for (const [search, replace] of replacements) {
    content = content.replace(search, replace);
  }
  fs.writeFileSync(filePath, content, 'utf-8');
};

const componentsDir = path.join('frontend', 'src', 'components');
const pagesDir = path.join('frontend', 'src', 'pages');
const stylesDir = path.join('frontend', 'src', 'styles');

// 1. Update Global CSS
const globalCss = `@import "tailwindcss";

@theme {
  --font-sans: "Outfit", sans-serif;
  --font-display: "Space Grotesk", sans-serif;

  --color-background: var(--background);
  --color-foreground: var(--foreground);

  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);

  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);

  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);

  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);

  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);

  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);

  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);

  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);

  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
}

@layer base {
  :root {
    /* Industrial Utilitarian Dark */
    --background: #09090b;
    --foreground: #f8fafc;

    --card: #131316;
    --card-foreground: #f8fafc;

    --popover: #131316;
    --popover-foreground: #f8fafc;

    /* Safety Orange Accent */
    --primary: #f97316;
    --primary-foreground: #000000;

    --secondary: #1e293b;
    --secondary-foreground: #f8fafc;

    --muted: #1e293b;
    --muted-foreground: #94a3b8;

    --accent: #1e293b;
    --accent-foreground: #f8fafc;

    --destructive: #ef4444;
    --destructive-foreground: #f8fafc;

    --border: #27272a;
    --input: #27272a;
    --ring: #f97316;

    --radius: 0.15rem; /* Sharp edges */
  }

  * {
    border-color: var(--border);
  }
  body {
    background-color: var(--background);
    color: var(--foreground);
    font-family: var(--font-sans);
  }
  h1, h2, h3, h4, h5, h6 {
    font-family: var(--font-display);
    letter-spacing: -0.02em;
  }
}
`;
fs.writeFileSync(path.join(stylesDir, 'global.css'), globalCss);

// 2. Update Astro Files
const astroReplacements = [
  [
    /<link href="https:\/\/fonts\.googleapis\.com\/css2\?family=Inter:wght@400;500;600&display=swap" rel="stylesheet">/g,
    '<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">'
  ],
  [
    /<body class="bg-zinc-950 font-sans antialiased text-zinc-100">/g,
    '<body class="bg-background font-sans antialiased text-foreground">'
  ]
];

for (const file of fs.readdirSync(pagesDir)) {
  if (file.endsWith('.astro')) {
    replaceInFile(path.join(pagesDir, file), astroReplacements);
  }
}

// 3. Update Component Files
// A robust set of regex replacements to standardize the Tailwind classes.
const componentReplacements = [
  // Backgrounds
  [/bg-\[\#030712\]|bg-\[\#020617\]|bg-zinc-950|bg-slate-950/g, 'bg-background'],
  [/bg-zinc-900\/40|bg-slate-900\/40|bg-zinc-900\/60|bg-slate-950\/40/g, 'bg-card'],
  [/bg-zinc-900|bg-slate-900/g, 'bg-card'],
  [/bg-zinc-800|bg-slate-800/g, 'bg-secondary'],
  [/bg-zinc-100/g, 'bg-foreground'],

  // Borders
  [/border-white\/5|border-white\/10|border-white\/\[0\.04\]/g, 'border-border'],

  // Text Colors
  [/text-zinc-50|text-zinc-100|text-zinc-200|text-slate-100|text-slate-200/g, 'text-foreground'],
  [/text-zinc-300|text-zinc-400|text-slate-300|text-slate-400/g, 'text-muted-foreground'],
  [/text-zinc-500|text-zinc-600|text-zinc-700|text-slate-500|text-slate-600|text-slate-700/g, 'text-muted-foreground opacity-70'],

  // Primary Accents (replacing blues with primary)
  [/from-blue-600 to-indigo-600|from-blue-500/g, 'from-primary to-primary/80'],
  [/bg-blue-600/g, 'bg-primary'],
  [/bg-blue-500\/10/g, 'bg-primary/10'],
  [/bg-blue-500\/20/g, 'bg-primary/20'],
  [/bg-blue-500\/5/g, 'bg-primary/5'],
  [/text-blue-400|text-blue-500|text-blue-600/g, 'text-primary'],
  [/border-blue-500\/20|border-blue-500\/40|border-blue-500/g, 'border-primary/30'],
  [/shadow-blue-500\/20/g, 'shadow-primary/20'],
  [/ring-blue-500\/40/g, 'ring-primary/40'],

  // Gradients and visual noise (Industrial minimal doesn't need ambient orbs)
  [/<div className="absolute top-\[-15%\] left-\[15%\] w-\[45vw\] h-\[45vw\] bg-blue-500\/5 blur-\[150px\] rounded-full" \/>/g, ''],
  [/<div className="absolute bottom-\[-20%\] right-\[5%\]  w-\[40vw\] h-\[40vw\] bg-purple-500\/5 blur-\[120px\] rounded-full" \/>/g, ''],
  [/<div className="absolute inset-0 bg-\[radial-gradient\(ellipse_at_center,_var\(--tw-gradient-stops\)\)\] from-blue-500\/5 via-transparent to-transparent opacity-50" \/>/g, ''],

  // Rounding (Replace large border radii with smaller ones to match the industrial look)
  [/rounded-2xl|rounded-xl|rounded-full/g, 'rounded-md'],
  [/rounded-lg/g, 'rounded-sm']
];

for (const file of fs.readdirSync(componentsDir)) {
  if (file.endsWith('.tsx')) {
    replaceInFile(path.join(componentsDir, file), componentReplacements);
  }
}

console.log('Refactoring complete.');
