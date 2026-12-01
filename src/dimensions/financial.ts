// The figures of the dimensions measured on financial values and dates:
// accuracy, consistency and timeliness. Made-up values only.

import { num, pct, type Figure, type Lang } from "../chart-kit/index";
import { hbar, r1, text, W } from "../chart-kit/base";
import { cell, drawing, formula, legendOf, pick, type Mark } from "./kit";

const INCOME = [120, 0, 95, 80, 150, 60, 0, 200, 70, 110];
const EXPENSES = [80, 40, 100, 50, 90, 75, 30, 120, 40, 60];

/** `((1 − a/n) + (1 − b/n)) / 2 = x %`. */
function halves(lang: Lang, a: number, b: number, n: number): string {
  const v = (1 - a / n + (1 - b / n)) / 2;
  return `((1 − ${a}/${n}) + (1 − ${b}/${n})) / 2 = ${pct(lang, v)}`;
}

export function accuracy(lang: Lang): Figure {
  const n = INCOME.length;
  const zeroIn = INCOME.map((v) => v === 0);
  const zeroEx = EXPENSES.map((v) => v === 0);
  const below = INCOME.map((v, i) => v < EXPENSES[i]);
  const lines: [string, number[] | boolean[], boolean][] = [
    [pick(lang, ["Ingresos", "Income"]), INCOME, false],
    [pick(lang, ["Egresos", "Expenses"]), EXPENSES, false],
    [pick(lang, ["Ingresos = 0", "Income = 0"]), zeroIn, true],
    [pick(lang, ["Ingresos < egresos", "Income < expenses"]), below, true],
  ];
  const w = 46;
  const h = 28;
  const x0 = 140;
  let body = "";
  for (let i = 0; i < n; i++) body += text("viz-ax", x0 + i * (w + 3) + w / 2, 8, String(i + 1), "middle");
  lines.forEach(([label, values, check], r) => {
    const y = 20 + r * (h + 8);
    body += text("viz-lbl", x0 - 10, y + h / 2, label, "end");
    values.forEach((v, i) => {
      const x = x0 + i * (w + 3);
      if (!check) body += cell(x, y, w, h, String(v), "ok");
      else if (v) body += cell(x, y, w, h, "✗", "bad");
      else body += text("viz-ax", x + w / 2, y + h / 2, "·", "middle");
    });
  });
  const a = zeroIn.filter(Boolean).length;
  const b = below.filter(Boolean).length;
  const c = zeroEx.filter(Boolean).length;
  const inc = halves(lang, a, b, n);
  const exp = halves(lang, c, b, n);
  body += formula(176, `${pick(lang, ["Precisión ingresos", "Income accuracy"])}: ${inc}`);
  body += formula(200, `${pick(lang, ["Precisión egresos", "Expenses accuracy"])}: ${exp}`);
  const alt = pick(lang, [
    `Diez registros con ingresos y egresos. Dos tienen ingresos en cero y cuatro ingresos menores que egresos; ninguno tiene egresos en cero. Precisión de ingresos: ${inc}. Precisión de egresos: ${exp}.`,
    `Ten records with income and expenses. Two have zero income and four have income below expenses; none has zero expenses. Income accuracy: ${inc}. Expenses accuracy: ${exp}.`,
  ]);
  return {
    title: pick(lang, ["Precisión de ingresos y egresos", "Accuracy of income and expenses"]),
    note: pick(lang, [
      "Diez registros (en miles): cada comprobación da una mitad, y las dos se promedian.",
      "Ten records (in thousands): each check gives one half, and the two are averaged.",
    ]),
    plot: {
      svg: drawing(214, alt, body),
      legend: legendOf(lang, ["bad"], { bad: ["Falla la comprobación", "Fails the check"] }),
      table: {
        head: [pick(lang, ["Registro", "Record"]), ...lines.map(([l]) => l)],
        rows: INCOME.map((v, i) => [
          String(i + 1),
          String(v),
          String(EXPENSES[i]),
          zeroIn[i] ? "✗" : "",
          below[i] ? "✗" : "",
        ]),
      },
    },
  };
}

const SET_A = 1000;
const SET_B = 940;

export function consistency(lang: Lang): Figure {
  const x0 = 120;
  const x1 = W - 90;
  const sx = (v: number) => x0 + (v / SET_A) * (x1 - x0);
  const h = 30;
  const label = (s: string) => pick(lang, [`Σ conjunto ${s}`, `Σ set ${s}`]);
  let body = "";
  const bars: [string, number, number][] = [
    [label("A"), SET_A, 14],
    [label("B"), SET_B, 58],
  ];
  for (const [l, v, y] of bars) {
    body += text("viz-lbl", x0 - 10, y + h / 2, l, "end");
    body += `<path fill="var(--viz-s1)" d="${hbar(x0, sx(v), y, h)}"/>`;
    body += text("viz-val", sx(SET_A) + 8, y + h / 2, num(lang, v), "start");
  }
  // The gap: where B falls short of A, under the end of both bars.
  const gy = 58;
  body +=
    `<rect x="${r1(sx(SET_B))}" y="${gy}" width="${r1(sx(SET_A) - sx(SET_B))}" height="${h}" ` +
    `fill="var(--viz-neg)" fill-opacity="0.18" stroke="var(--viz-neg)" stroke-width="2" stroke-dasharray="4 2"/>`;
  const mid = (sx(SET_A) + sx(SET_B)) / 2;
  body += text("viz-val", mid, gy + h + 14, `|A − B| = ${num(lang, SET_A - SET_B)}`, "middle");
  const diff = SET_A - SET_B;
  const result = `1 − |${num(lang, SET_A)} − ${num(lang, SET_B)}| / ${num(lang, SET_A)} = ${pct(lang, 1 - diff / SET_A)}`;
  body += formula(140, result);
  const alt = pick(lang, [
    `La suma de una variable en el conjunto A es ${num(lang, SET_A)} y en el conjunto B ${num(lang, SET_B)}. Consistencia: ${result}.`,
    `A variable sums ${num(lang, SET_A)} in set A and ${num(lang, SET_B)} in set B. Consistency: ${result}.`,
  ]);
  return {
    title: pick(lang, ["Consistencia entre dos conjuntos", "Consistency between two sets"]),
    note: pick(lang, [
      "La misma variable sumada en dos conjuntos que deben coincidir; la diferencia se lee sobre el total de A.",
      "The same variable summed in two sets that must agree; the gap is read against A's total.",
    ]),
    plot: {
      svg: drawing(156, alt, body),
      legend: legendOf(lang, ["ok", "bad"], {
        ok: ["Suma del conjunto", "Sum of the set"],
        bad: ["Diferencia", "Gap"],
      }),
      table: {
        head: [pick(lang, ["Conjunto", "Set"]), pick(lang, ["Suma", "Sum"])],
        rows: [
          ["A", num(lang, SET_A)],
          ["B", num(lang, SET_B)],
          ["|A − B|", num(lang, diff)],
        ],
      },
    },
  };
}

interface Late {
  risk: [es: string, en: string];
  /** Maximum days of the record's risk profile. */
  max: number;
  /** Days since the field's last update, at the calculation date. */
  age: number;
}

const RECORDS: Late[] = [
  { risk: ["alto", "high"], max: 180, age: 120 },
  { risk: ["bajo", "low"], max: 365, age: 410 },
  { risk: ["alto", "high"], max: 180, age: 230 },
  { risk: ["bajo", "low"], max: 365, age: 300 },
  { risk: ["alto", "high"], max: 180, age: 205 },
];
const GRACE = 30;
const SPAN = 450;

export function timeliness(lang: Lang): Figure {
  const x0 = 200;
  const x1 = W - 20;
  const sx = (d: number) => x0 + (d / SPAN) * (x1 - x0);
  const h = 18;
  const top = 10;
  let body = "";
  const rows: string[][] = [];
  RECORDS.forEach((r, i) => {
    const y = top + i * (h + 16);
    const late = r.age > r.max + GRACE;
    const mark: Mark = late ? "bad" : "ok";
    const name = `${pick(lang, ["Registro", "Record"])} ${i + 1} · ${pick(lang, ["riesgo", "risk"])} ${pick(lang, r.risk)}`;
    body += text("viz-lbl", x0 - 10, y + h / 2, name, "end");
    const c = mark === "bad" ? "var(--viz-neg)" : "var(--viz-s1)";
    body += `<path fill="${c}" fill-opacity="${late ? 1 : 0.7}" d="${hbar(x0, sx(r.age), y, h)}"/>`;
    // D (dashed) and D + 30 (solid): the record is late past the second.
    body += `<line class="viz-ref" x1="${r1(sx(r.max))}" x2="${r1(sx(r.max))}" y1="${y - 4}" y2="${y + h + 4}"/>`;
    body += `<line class="viz-limit" x1="${r1(sx(r.max + GRACE))}" x2="${r1(sx(r.max + GRACE))}" y1="${y - 4}" y2="${y + h + 4}"/>`;
    if (late) body += text("viz-val", sx(r.age) + 6, y + h / 2, "✗", "start", ` font-weight="700"`);
    rows.push([
      String(i + 1),
      pick(lang, r.risk),
      String(r.max),
      String(r.max + GRACE),
      String(r.age),
      late ? pick(lang, ["atrasado", "late"]) : "",
    ]);
  });
  const axisY = top + RECORDS.length * (h + 16);
  body += `<line class="viz-base" x1="${x0}" x2="${x1}" y1="${axisY}" y2="${axisY}"/>`;
  for (let d = 0; d <= SPAN; d += 90) body += text("viz-ax", sx(d), axisY + 12, String(d), "middle");
  body += text("viz-ax", x0 - 10, axisY + 12, pick(lang, ["días (d)", "days (d)"]), "end");
  const lateCount = RECORDS.filter((r) => r.age > r.max + GRACE).length;
  const result = `1 − ${lateCount}/${RECORDS.length} = ${pct(lang, 1 - lateCount / RECORDS.length)}`;
  body += formula(axisY + 42, result);
  const alt = pick(lang, [
    `Cinco registros con los días desde su última actualización frente al máximo de su perfil de riesgo más 30 días. Dos lo superan. Oportunidad: ${result}.`,
    `Five records with the days since their last update against their risk profile's maximum plus 30 days. Two exceed it. Timeliness: ${result}.`,
  ]);
  return {
    title: pick(lang, ["Oportunidad por perfil de riesgo", "Timeliness by risk profile"]),
    note: pick(lang, [
      "Cada barra es d, los días desde la última actualización hasta la fecha de cálculo. Línea discontinua: D, el máximo del perfil (alto 180, bajo 365); línea continua: D + 30.",
      "Each bar is d, the days from the last update to the calculation date. Dashed line: D, the profile's maximum (high 180, low 365); solid line: D + 30.",
    ]),
    plot: {
      svg: drawing(axisY + 56, alt, body),
      legend: [
        ...legendOf(lang, ["ok", "bad"], { ok: ["A tiempo", "On time"], bad: ["Atrasado", "Late"] }),
        { label: "D", color: "var(--viz-ink2)", kind: "dash" as const },
        { label: "D + 30", color: "var(--viz-ink2)", kind: "line" as const },
      ],
      table: {
        head: [pick(lang, ["Registro", "Record"]), pick(lang, ["Riesgo", "Risk"]), "D", "D + 30", "d", ""],
        rows,
      },
    },
  };
}
