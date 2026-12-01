// One explanatory figure per quality dimension, for the page on how each
// dimension is measured (guide/quality-dimensions): each works its formula
// out on a few made-up records, never any organisation's data.

import type { Figure, Lang } from "../chart-kit/index";
import { accuracy, consistency, timeliness } from "./financial";
import { completeness, uniqueness, validity } from "./values";

const FIGURES: Record<string, (lang: Lang) => Figure> = {
  completeness,
  validity,
  uniqueness,
  accuracy,
  consistency,
  timeliness,
};

/** Every dimension with a figure. */
export const DIMENSIONS = Object.keys(FIGURES);

export function dimensionFigure(name: string, lang: Lang): Figure {
  const make = FIGURES[name];
  if (!make) throw new Error(`No dimension figure named "${name}"`);
  return make(lang);
}
