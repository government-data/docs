#!/usr/bin/env node
// Every Markdown image of a page reaches its built page, run by ci.yml and
// pages.yml after each build (both targets):
//
//   node scripts/check-images.mjs <dist>
//
// For each page under src/content/docs/ (.md, .mdx), the images written in
// Markdown (`![alt](src)`, `![alt][ref]`, the alt on one line or several)
// are counted, outside code and HTML comments, and the built page's
// <main> must hold at least as many <img>. A page the target leaves out
// (the public site's EXCLUDED_FROM_PUBLIC) is not built and not checked.
// It fails, naming the page, when an image is lost on the way to the HTML,
// whatever the cause in the Markdown pipeline.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** The Markdown images of a page's source: `![…](…)` and `![…][…]`, the alt
 * possibly over several lines, not in fenced or inline code nor in an HTML
 * comment. */
export function markdownImages(source) {
  const body = source
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[^\n]*$/gm, "")
    .replace(/(`+)[^`]*?\1/g, "");
  return (body.match(/!\[[^\]]*\]\s?[([]/g) ?? []).length;
}

/** The images in a built page's main content. */
export function builtImages(html) {
  const start = html.indexOf("<main");
  const end = html.indexOf("</main>", start);
  if (start < 0 || end < 0) return 0;
  return (html.slice(start, end).match(/<img\b/g) ?? []).length;
}

/** The built page of a source file (`guide/a.md` → `guide/a/index.html`). */
export function builtPathOf(file) {
  const id = file
    .split(sep)
    .join("/")
    .replace(/\.(md|mdx)$/, "")
    .replace(/(^|\/)index$/, "");
  return id ? `${id}/index.html` : "index.html";
}

function sources(dir) {
  return readdirSync(dir, { recursive: true })
    .map(String)
    .filter((f) => /\.mdx?$/.test(f))
    .sort();
}

function main(dist) {
  const docs = fileURLToPath(new URL("../src/content/docs/", import.meta.url));
  let failed = 0;
  let checked = 0;
  for (const file of sources(docs)) {
    const wanted = markdownImages(readFileSync(join(docs, file), "utf8"));
    if (!wanted) continue;
    const built = join(dist, builtPathOf(file));
    if (!existsSync(built)) continue;
    checked += 1;
    const found = builtImages(readFileSync(built, "utf8"));
    if (found < wanted) {
      console.error(
        `::error file=src/content/docs/${file.split(sep).join("/")}::${wanted} Markdown image(s), ${found} in ${relative(process.cwd(), built)}`,
      );
      failed = 1;
    }
  }
  console.log(`check-images: ${checked} page(s) with images checked`);
  process.exit(failed);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dist = process.argv[2];
  if (!dist) {
    console.error("usage: node scripts/check-images.mjs <dist>");
    process.exit(2);
  }
  main(dist);
}
