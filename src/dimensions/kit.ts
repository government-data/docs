// What the quality dimensions' figures share (figures.ts): a few made-up
// records drawn as cells, marked as counting for or against the dimension,
// and the formula worked out under them. Static SVG in the charts' own
// styles (chart-kit, charts.css), so they follow the site's theme.

import { esc, pct, type Lang } from "../chart-kit/index";
import { r1, text, W } from "../chart-kit/base";

export type Text = [es: string, en: string];
export const pick = (lang: Lang, t: Text) => (lang === "es" ? t[0] : t[1]);

/** How a cell counts: for the dimension, against it, or the first of a
 * repeated value (uniqueness). */
export type Mark = "ok" | "bad" | "first";

const COLOR: Record<Mark, string> = {
  ok: "var(--viz-s1)",
  bad: "var(--viz-neg)",
  first: "var(--viz-warn)",
};

export const LEGEND_TEXT: Record<Mark, Text> = {
  ok: ["Cuenta a favor", "Counts for it"],
  bad: ["Cuenta en contra", "Counts against it"],
  first: ["Primera aparición", "First appearance"],
};

/** The legend of the marks a figure uses. */
export function legendOf(lang: Lang, marks: Mark[], texts: Partial<Record<Mark, Text>> = {}) {
  return marks.map((m) => ({ label: pick(lang, texts[m] ?? LEGEND_TEXT[m]), color: COLOR[m] }));
}

/** The value an empty cell shows. */
export const empty = (lang: Lang) => pick(lang, ["(vacío)", "(empty)"]);

/** A cell: a tinted box with its value; a bad one is drawn with a heavier,
 * dashed border too, so it does not depend on telling colors apart. */
export function cell(x: number, y: number, w: number, h: number, value: string, mark: Mark): string {
  const c = COLOR[mark];
  const dash = mark === "bad" ? ` stroke-dasharray="4 2"` : "";
  const sw = mark === "ok" ? 1 : 2;
  return (
    `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="5" fill="${c}" ` +
    `fill-opacity="0.14" stroke="${c}" stroke-width="${sw}"${dash}/>` +
    text("viz-val", x + w / 2, y + h / 2, value, "middle")
  );
}

/** The drawing, with its accessible name. */
export function drawing(height: number, alt: string, body: string): string {
  return (
    `<svg class="viz-svg" viewBox="0 0 ${W} ${r1(height)}" role="img" aria-label="${esc(alt)}" ` +
    `preserveAspectRatio="xMidYMid meet"><title>${esc(alt)}</title>${body}</svg>`
  );
}

/** A line of the worked formula, centred under the drawing. */
export function formula(y: number, s: string): string {
  return text("viz-val", W / 2, y, s, "middle", ` font-size="14" font-weight="600"`);
}

/** `1 − bad/total = x %`, in the page's language. */
export function oneMinus(lang: Lang, bad: number, total: number): string {
  return `1 − ${bad}/${total} = ${pct(lang, 1 - bad / total)}`;
}

/** `good/total = x %`. */
export function share(lang: Lang, good: number, total: number): string {
  return `${good}/${total} = ${pct(lang, good / total)}`;
}

/** Ten records as two rows of five cells, each with its number above. */
export function grid(lang: Lang, cells: { value: string; mark: Mark }[]): string {
  const w = 112;
  const h = 36;
  const gap = 8;
  const x0 = (W - (5 * w + 4 * gap)) / 2;
  const record = pick(lang, ["Registro", "Record"]);
  return cells
    .map((c, i) => {
      const x = x0 + (i % 5) * (w + gap);
      const y = 22 + Math.floor(i / 5) * (h + 30);
      return text("viz-ax", x + w / 2, y - 10, `${record} ${i + 1}`, "middle") + cell(x, y, w, h, c.value, c.mark);
    })
    .join("");
}
