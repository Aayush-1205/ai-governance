// Static UI rules: no stray colours, no em dashes, and text contrast in both themes.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const files = ["app", "components", "hooks", "lib", "store"].flatMap((dir) => [...walk(dir)]).filter((f) => /\.(tsx?|css)$/.test(f));
const css = readFileSync("app/globals.css", "utf8");
const problems = [];

const RULES = [
  ["hex colour", /(?<![&\w])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/i],
  ["colour function", /\b(?:rgba?|hsla?|oklch|oklab)\(/i],
  [
    "default Tailwind colour",
    /\b(?:bg|text|border|ring|fill|stroke|outline|from|via|to|accent|shadow|divide|decoration)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/,
  ],
];

for (const file of files) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (line.includes("\u2014")) problems.push(`${file}:${i + 1} em dash`);
      if (file.endsWith("globals.css")) return;
      for (const [name, pattern] of RULES) {
        if (pattern.test(line)) problems.push(`${file}:${i + 1} ${name}: ${line.trim()}`);
      }
    });
}

const tokens = Object.fromEntries(
  [...css.matchAll(/--([\w-]+): light-dark\((#[0-9a-f]{6})[0-9a-f]*, (#[0-9a-f]{6})[0-9a-f]*\);/gi)].map(
    ([, name, light, dark]) => [name, [light, dark]],
  ),
);

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [foreground, background, minimum]: 4.5 for text, 3 for bars and focus rings.
// The resting input border (line-input) is deliberately quieter than 3:1.
const pairs = [];
for (const bg of ["page", "surface", "surface-inset", "sunken", "brand-soft"]) {
  pairs.push(["ink", bg, 4.5], ["ink-muted", bg, 4.5], ["brand", bg, 4.5]);
}
pairs.push(
  ["on-brand", "brand-fill", 4.5],
  ["on-brand", "brand-fill-hover", 4.5],
  ["danger-text", "danger-bg", 4.5],
  ["danger-text", "surface", 4.5],
  ["warn-text", "warn-bg", 4.5],
  ["brand", "track", 3],
  ["line-strong", "surface", 3],
  ["focus", "surface", 3],
  ["focus", "page", 3],
);
for (const level of ["minimal", "low", "medium", "high", "critical"]) {
  pairs.push(
    [`risk-${level}-text`, `risk-${level}-bg`, 4.5],
    [`risk-${level}-fill`, "surface", 3],
    [`risk-${level}-fill`, "track", 3],
  );
}

let lowest = Infinity;
for (const [fg, bg, min] of pairs) {
  if (!tokens[fg] || !tokens[bg]) {
    problems.push(`missing token in pair ${fg} on ${bg}`);
    continue;
  }
  ["light", "dark"].forEach((theme, i) => {
    const value = ratio(tokens[fg][i], tokens[bg][i]);
    if (min === 4.5) lowest = Math.min(lowest, value);
    if (value < min) problems.push(`${theme}: ${fg} on ${bg} is ${value.toFixed(2)}, needs ${min}`);
  });
}

if (problems.length) {
  console.log(problems.join("\n"));
  process.exit(1);
}
console.log(`${files.length} files clean; ${pairs.length} colour pairs pass in light and dark (lowest text ratio ${lowest.toFixed(2)}).`);
