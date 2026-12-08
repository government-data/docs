import { describe, expect, it } from "vitest";
import { builtImages, builtPathOf, markdownImages } from "./check-images.mjs";

describe("markdownImages", () => {
  it("counts images whose alt is on one line or several", () => {
    const md = [
      "---",
      "title: ![not](an image)",
      "---",
      "![one line](a.webp)",
      "",
      "![two",
      "lines](b.webp)",
      "",
      "1. Step:",
      "",
      "   ![in a",
      "   list][ref]",
      "",
      "[ref]: c.webp",
    ].join("\n");
    expect(markdownImages(md)).toBe(3);
  });

  it("leaves out code and comments", () => {
    const md = [
      "```md",
      "![in a fence](a.webp)",
      "```",
      "`![inline](b.webp)`",
      "<!-- ![commented](c.webp) -->",
      "![kept](d.webp)",
    ].join("\n");
    expect(markdownImages(md)).toBe(1);
  });
});

describe("builtImages", () => {
  it("counts the images inside <main> only", () => {
    const html = '<header><img src="logo.svg"></header><main><p><img alt="a\nb" src="x"></p></main>';
    expect(builtImages(html)).toBe(1);
  });
});

describe("builtPathOf", () => {
  it("maps a source to its built page", () => {
    expect(builtPathOf("guide/logs-and-alerts.md")).toBe("guide/logs-and-alerts/index.html");
    expect(builtPathOf("es/guide/stack/overview.mdx")).toBe("es/guide/stack/overview/index.html");
    expect(builtPathOf("index.mdx")).toBe("index.html");
  });
});
