import { describe, expect, it } from "vitest";
import { bookOf, pagesOf, type SidebarEntry } from "./order";
import { hashOf, inTopic, sidebarOf, topicOf, topicsOf } from "./topics";

const link = (label: string, href: string): SidebarEntry => ({ type: "link", label, href });
const group = (label: string, entries: SidebarEntry[]): SidebarEntry => ({
  type: "group",
  label,
  entries,
});

// A sidebar shaped like the site's, in Spanish: one group per product.
const sidebar: SidebarEntry[] = [
  group("Plataforma", [
    link("Plataforma", "/docs/es/guide/platform/"),
    group("Administración", [link("Acceso", "/docs/es/guide/manage-access/")]),
  ]),
  group("Calidad", [
    group("Método", [link("Metodología", "/docs/es/guide/methodology/")]),
    link("Conceptos", "/docs/es/guide/concepts/"),
  ]),
  group("Vacío", [link("Fuera", "https://example.org/")]),
  group("Orquestador", [
    link("Orquestador", "/docs/es/guide/stack/orchestrator/"),
    group("Trino", [link("Trino", "/docs/es/guide/stack/trino/")]),
  ]),
  link("Descargar PDF", "/docs/es/print/"),
];

describe("the topics", () => {
  it("are the top-level groups holding a page, each to its first page", () => {
    expect(topicsOf(sidebar, "/docs/")).toEqual([
      { label: "Plataforma", href: "/docs/es/guide/platform/", index: 0 },
      { label: "Calidad", href: "/docs/es/guide/methodology/", index: 1 },
      { label: "Orquestador", href: "/docs/es/guide/stack/orchestrator/", index: 3 },
    ]);
  });

  it("give a page the group that holds it, at any depth", () => {
    expect(topicOf(sidebar, ["es/guide/manage-access"], "/docs/")).toBe(0);
    expect(topicOf(sidebar, ["es/guide/methodology"], "/docs/")).toBe(1);
    expect(topicOf(sidebar, ["es/guide/stack/orchestrator"], "/docs/")).toBe(3);
    // Trino's pages are a group inside the orchestrator's: its tab.
    expect(topicOf(sidebar, ["es/guide/stack/trino"], "/docs/")).toBe(3);
  });

  it("give no topic to the print page nor to a page out of the sidebar", () => {
    expect(topicOf(sidebar, ["es/print"], "/docs/")).toBeNull();
    expect(topicOf(sidebar, ["es/guide/unknown"], "/docs/")).toBeNull();
  });

  it("follow the page a copy shows (the public home)", () => {
    expect(topicOf(sidebar, ["es", "es/guide/platform"], "/")).toBeNull();
    const atRoot = sidebar.map((e) =>
      e.type === "group"
        ? {
            ...e,
            entries: e.entries.map((x) =>
              x.type === "link" ? { ...x, href: x.href.replace("/docs/", "/") } : x,
            ),
          }
        : e,
    );
    expect(topicOf(atRoot, ["es", "es/guide/platform"], "/")).toBe(0);
  });
});

describe("the sidebar of a topic", () => {
  it("draws that group's entries, then the PDF link", () => {
    const drawn = sidebarOf(sidebar, 1);
    expect(drawn.map((e) => e.label)).toEqual(["Método", "Conceptos", "Descargar PDF"]);
  });

  it("draws every group, folded, without a topic", () => {
    const drawn = sidebarOf(sidebar, null);
    expect(drawn).toHaveLength(sidebar.length);
    expect(drawn.filter((e) => e.type === "group").every((e) => "collapsed" in e && e.collapsed)).toBe(
      true,
    );
  });

  it("draws a nested group inside its topic (Trino in the orchestrator's)", () => {
    const drawn = sidebarOf(sidebar, 3);
    expect(drawn.map((e) => e.label)).toEqual(["Orquestador", "Trino", "Descargar PDF"]);
    expect(inTopic(sidebar, 3, "/docs/es/guide/stack/trino/", "/docs/")).toBe(true);
  });

  it("keeps prev/next within the topic", () => {
    expect(inTopic(sidebar, 1, "/docs/es/guide/concepts/", "/docs/")).toBe(true);
    expect(inTopic(sidebar, 1, "/docs/es/guide/manage-access/", "/docs/")).toBe(false);
    expect(inTopic(sidebar, null, "/docs/es/guide/manage-access/", "/docs/")).toBe(true);
  });

  it("is keyed per topic", () => {
    expect(hashOf(sidebarOf(sidebar, 0))).not.toBe(hashOf(sidebarOf(sidebar, 1)));
    expect(hashOf(sidebarOf(sidebar, 0))).toMatch(/^[0-9a-z]{7,}$/);
  });
});

describe("the print book", () => {
  it("still holds every topic's pages: it reads the whole sidebar", () => {
    const ids = pagesOf(bookOf(sidebar, "/docs/", (id) => id !== "es/print")).map((p) => p.id);
    expect(ids).toEqual([
      "es/guide/platform",
      "es/guide/manage-access",
      "es/guide/methodology",
      "es/guide/concepts",
      "es/guide/stack/orchestrator",
      "es/guide/stack/trino",
    ]);
  });
});
