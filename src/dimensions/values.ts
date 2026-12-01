// The figures of the dimensions measured on single values: completeness,
// validity and uniqueness. Made-up values only.

import { pct, type Figure, type Lang } from "../chart-kit/index";
import { text, W } from "../chart-kit/base";
import {
  cell,
  drawing,
  empty,
  formula,
  grid,
  legendOf,
  oneMinus,
  pick,
  share,
  type Mark,
  type Text,
} from "./kit";

const EMAILS = ["a@x.co", "b@y.co", "", "c@z.co", "d@x.co", "", "e@y.co", "f@z.co", "g@x.co", "h@y.co"];

export function completeness(lang: Lang): Figure {
  const cells = EMAILS.map((v) => ({
    value: v || empty(lang),
    mark: (v ? "ok" : "bad") as Mark,
  }));
  const missing = cells.filter((c) => c.mark === "bad").length;
  const result = share(lang, missing, cells.length);
  const alt = pick(lang, [
    `Diez registros de un campo de correo; dos están vacíos. Completitud: ${result}.`,
    `Ten records of an e-mail field; two are empty. Completeness: ${result}.`,
  ]);
  return {
    title: pick(lang, ["Completitud de un campo", "Completeness of a field"]),
    note: pick(lang, [
      "Diez registros del campo correo: la medida es la proporción de vacíos (cuanto más baja, mejor).",
      "Ten records of the e-mail field: the measure is the share of empty ones (the lower, the better).",
    ]),
    plot: {
      svg: drawing(170, alt, grid(lang, cells) + formula(152, result)),
      legend: legendOf(lang, ["ok", "bad"], {
        ok: ["Diligenciado", "Filled in"],
        bad: ["Vacío o nulo", "Empty or null"],
      }),
      table: {
        head: [pick(lang, ["Registro", "Record"]), pick(lang, ["Correo", "E-mail"])],
        rows: cells.map((c, i) => [String(i + 1), c.value]),
      },
    },
  };
}

interface Kind {
  name: Text;
  /** Five sample values, and whether each is valid. */
  values: [string, boolean][];
}

const KINDS: Kind[] = [
  {
    name: ["Documento", "Document"],
    values: [["10203040", true], ["1020 3041", false], ["55678899", true], ["99887766", true], ["12345678", true]],
  },
  {
    name: ["Nombre", "Name"],
    values: [["Ana Ruiz", true], ["Luis#Gil", false], ["Eva Paz", true], ["Juan Sol", true], ["Rosa M@r", false]],
  },
  {
    name: ["Teléfono", "Phone"],
    values: [["3001234567", true], ["300123", false], ["3109876543", true], ["", false], ["3115550000", true]],
  },
  {
    name: ["Correo", "E-mail"],
    values: [["ana@x.co", true], ["luis.x.co", false], ["eva@y.org", true], ["", false], ["rosa@z.co", true]],
  },
  {
    name: ["Fecha", "Date"],
    values: [["2024-03-01", true], ["1890-01-01", false], ["2023-11-20", true], ["2031-05-05", false], ["2022-07-15", true]],
  },
  {
    name: ["Monto", "Amount"],
    values: [["1200000", true], ["N/A", false], ["350000", true], ["98000", true], ["45000", true]],
  },
];

export function validity(lang: Lang): Figure {
  const w = 82;
  const h = 30;
  const x0 = 112;
  let body = "";
  const rows: string[][] = [];
  KINDS.forEach((k, r) => {
    const y = 8 + r * (h + 10);
    const name = pick(lang, k.name);
    body += text("viz-lbl", x0 - 10, y + h / 2, name, "end");
    k.values.forEach(([v, ok], i) => {
      body += cell(x0 + i * (w + 6), y, w, h, v || empty(lang), ok ? "ok" : "bad");
    });
    const good = k.values.filter(([, ok]) => ok).length;
    body += text("viz-val", W - 8, y + h / 2, pct(lang, good / k.values.length), "end", ` font-weight="600"`);
    rows.push([name, ...k.values.map(([v, ok]) => `${v || empty(lang)} ${ok ? "✓" : "✗"}`), pct(lang, good / k.values.length)]);
  });
  const alt = pick(lang, [
    "Cinco valores de ejemplo por tipo de campo, marcados válidos o no válidos, con el porcentaje válido de cada tipo.",
    "Five sample values per kind of field, marked valid or not, with each kind's valid share.",
  ]);
  return {
    title: pick(lang, ["Validez por tipo de campo", "Validity by kind of field"]),
    note: pick(lang, [
      "Un documento con espacio, un nombre con carácter especial, un teléfono sin 10 dígitos, un correo sin @, una fecha fuera de rango y un monto no numérico no son válidos; un valor vacío tampoco.",
      "A document with a space, a name with a special character, a phone without 10 digits, an e-mail without @, a date out of range and a non-numeric amount are not valid; nor is an empty value.",
    ]),
    plot: {
      svg: drawing(8 + KINDS.length * (h + 10), alt, body),
      legend: legendOf(lang, ["ok", "bad"], { ok: ["Válido", "Valid"], bad: ["No válido", "Not valid"] }),
      table: {
        head: [pick(lang, ["Tipo", "Kind"]), "1", "2", "3", "4", "5", pick(lang, ["Válidos", "Valid"])],
        rows,
      },
    },
  };
}

const DOCUMENTS = ["1001", "1002", "1003", "1002", "1004", "1005", "1003", "1006", "1002", "1007"];

export function uniqueness(lang: Lang): Figure {
  const seen = new Set<string>();
  const repeated = new Set(DOCUMENTS.filter((d, i) => DOCUMENTS.indexOf(d) !== i));
  const cells = DOCUMENTS.map((d) => {
    const first = !seen.has(d);
    seen.add(d);
    const mark: Mark = !first ? "bad" : repeated.has(d) ? "first" : "ok";
    return { value: d, mark };
  });
  const dups = cells.filter((c) => c.mark === "bad").length;
  const result = oneMinus(lang, dups, cells.length);
  const alt = pick(lang, [
    `Diez números de documento; 1002 aparece tres veces y 1003 dos. Tres registros repiten un valor ya visto. Unicidad: ${result}.`,
    `Ten document numbers; 1002 appears three times and 1003 twice. Three records repeat a value already seen. Uniqueness: ${result}.`,
  ]);
  return {
    title: pick(lang, ["Unicidad de un identificador", "Uniqueness of an identifier"]),
    note: pick(lang, [
      "Aquí cada repetición después de la primera aparición cuenta como duplicado.",
      "Here each repetition after the first appearance counts as a duplicate.",
    ]),
    plot: {
      svg: drawing(170, alt, grid(lang, cells) + formula(152, result)),
      legend: legendOf(lang, ["ok", "first", "bad"], {
        ok: ["Único", "Unique"],
        bad: ["Duplicado", "Duplicate"],
      }),
      table: {
        head: [pick(lang, ["Registro", "Record"]), pick(lang, ["Documento", "Document"]), ""],
        rows: cells.map((c, i) => [
          String(i + 1),
          c.value,
          c.mark === "bad" ? pick(lang, ["duplicado", "duplicate"]) : "",
        ]),
      },
    },
  };
}
