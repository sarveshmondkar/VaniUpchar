// WCAG contrast check for the theme tokens in src/index.css, light and dark.
// Run: node scripts/check-contrast.mjs  (exits 1 if any pair is below its minimum; CI runs it).
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");

function tokens(selector) {
  const block = css.match(new RegExp(`${selector.replace(".", "\\.")}\\s*{([^}]*)}`))[1];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g)].map(([, name, h, s, l]) => [name, [+h, +s / 100, +l / 100]]));
}

function rgb([h, s, l]) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

// `tint` mixes a colour over a background, for classes like bg-warning/10.
const mix = (fg, bg, alpha) => fg.map((c, i) => c * alpha + bg[i] * (1 - alpha));
const luminance = (c) => {
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [text, background, minimum, tint of background over card?]
// 4.5 = normal text (WCAG AA). 3 = large/bold text and UI parts (headings, badges, icons).
const PAIRS = [
  ["foreground", "background", 4.5],
  ["card-foreground", "card", 4.5],
  ["popover-foreground", "popover", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["muted-foreground", "muted", 4.5],
  ["primary", "background", 4.5], // links and page titles
  ["primary", "card", 4.5],
  ["primary-foreground", "primary", 4.5], // buttons
  ["secondary-foreground", "secondary", 4.5],
  ["accent-foreground", "accent", 3], // bold badge / button text
  ["destructive", "card", 4.5],
  ["destructive-foreground", "destructive", 4.5],
  ["success", "card", 4.5],
  ["success-foreground", "success", 4.5],
  ["warning-foreground", "warning", 4.5],
  ["foreground", "warning", 4.5, 0.1], // text inside bg-warning/10 notices
  ["primary", "warning", 4.5, 0.1], // headings inside those notices
  ["success", "success", 4.5, 0.1], // text-success on bg-success/10
  ["warning", "card", 4.5], // warning text (status labels, notices)
  ["info", "card", 4.5],
  ["foreground", "destructive", 4.5, 0.08], // text in error notices
  ["accent-foreground", "accent", 4.5], // unread counts
];

let failures = 0;
for (const [theme, selector] of [["light", ":root"], ["dark", ".dark"]]) {
  const t = tokens(selector);
  for (const [fg, bg, min, tint] of PAIRS) {
    const back = tint ? mix(rgb(t[bg]), rgb(t.card), tint) : rgb(t[bg]);
    const r = ratio(rgb(t[fg]), back);
    const ok = r >= min;
    if (!ok) failures += 1;
    console.log(`${ok ? "ok  " : "FAIL"} ${theme.padEnd(5)} ${fg} on ${tint ? `${bg}/${tint * 100}` : bg}: ${r.toFixed(2)} (min ${min})`);
  }
}
if (failures) {
  console.error(`\n${failures} colour pair(s) below WCAG AA`);
  process.exit(1);
}
