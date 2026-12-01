import { describe, expect, it } from "vitest";
import { figure } from "../chart-kit/index";
import { DIMENSIONS, dimensionFigure } from "./index";

describe("the quality dimensions' figures", () => {
  it("draw one figure for each of the six dimensions", () => {
    expect(DIMENSIONS).toEqual([
      "completeness",
      "validity",
      "uniqueness",
      "accuracy",
      "consistency",
      "timeliness",
    ]);
  });

  it("draw in both languages, named for screen readers, with a table", () => {
    for (const name of DIMENSIONS) {
      for (const lang of ["es", "en"] as const) {
        const f = dimensionFigure(name, lang);
        expect(f.plot.svg, name).toMatch(/<svg[^>]* role="img" aria-label="[^"]+"/);
        expect(f.plot.svg, name).toContain("<title>");
        expect(f.plot.table.rows.length, name).toBeGreaterThan(0);
        for (const row of f.plot.table.rows) expect(row, name).toHaveLength(f.plot.table.head.length);
        expect(figure(lang, f), name).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });

  it("work the formulas out right", () => {
    const svg = (name: string) => dimensionFigure(name, "en").plot.svg;
    expect(svg("completeness")).toContain("2/10 = 20%");
    expect(svg("completeness")).not.toContain("1 − 2/10");
    expect(svg("uniqueness")).toContain("1 − 3/10 = 70%");
    expect(svg("accuracy")).toContain("((1 − 2/10) + (1 − 4/10)) / 2 = 70%");
    expect(svg("accuracy")).toContain("((1 − 0/10) + (1 − 4/10)) / 2 = 80%");
    expect(svg("consistency")).toContain("1 − |1,000 − 940| / 1,000 = 94%");
    expect(svg("timeliness")).toContain("1 − 2/5 = 60%");
    expect(dimensionFigure("completeness", "es").plot.svg).toContain("2/10 = 20 %");
  });

  it("name an unknown figure", () => {
    expect(() => dimensionFigure("precision", "en")).toThrow('No dimension figure named "precision"');
  });
});
