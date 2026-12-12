// The guide's topics (tabs): the sidebar's top-level groups, one per product
// (Platform, Installation & updates, Quality Data, Lake, …). Each page
// belongs to the topic whose group holds it; the sidebar shows that group
// alone and the strip of tabs (src/components/TopicTabs.astro) marks it.
//
// The sidebar Starlight resolves stays whole: the print book
// (src/print/order.ts) reads every topic from it. Only what is drawn is
// narrowed, here. Pure: it takes the sidebar and returns what to draw.
import { idOf, type SidebarEntry } from "./order";

/** A tab: the label of its group, the first page in it, its place in the sidebar. */
export interface Topic {
  label: string;
  href: string;
  index: number;
}

type Link = Extract<SidebarEntry, { type: "link" }>;
type Group = Extract<SidebarEntry, { type: "group" }>;

/** The first link of a group that is a page of the site (under `base`), depth first. */
function firstPage(entries: readonly SidebarEntry[], base: string): Link | undefined {
  for (const entry of entries) {
    if (entry.type === "link") {
      if (idOf(entry.href, base) !== null) return entry;
    } else {
      const found = firstPage(entry.entries, base);
      if (found) return found;
    }
  }
  return undefined;
}

/** Whether a group holds, at any depth, a link to one of `ids`. */
function holds(entries: readonly SidebarEntry[], ids: readonly string[], base: string): boolean {
  return entries.some((entry) => {
    if (entry.type === "group") return holds(entry.entries, ids, base);
    const id = idOf(entry.href, base);
    return id !== null && ids.includes(id);
  });
}

/** The tabs of a sidebar: its top-level groups that hold a page, in order. */
export function topicsOf(sidebar: readonly SidebarEntry[], base: string): Topic[] {
  return sidebar.flatMap((entry, index): Topic[] => {
    if (entry.type !== "group") return [];
    const first = firstPage(entry.entries, base);
    return first ? [{ label: entry.label, href: first.href, index }] : [];
  });
}

/**
 * The place in the sidebar of the topic a page belongs to, or null when no
 * group holds it (the print page, a page left out of the sidebar). `ids` are
 * the page's entry ids (`es/guide/x`): its own, and the page it shows when it
 * is a copy (the public site's home shows the platform's page).
 */
export function topicOf(
  sidebar: readonly SidebarEntry[],
  ids: readonly string[],
  base: string,
): number | null {
  const index = sidebar.findIndex(
    (entry) => entry.type === "group" && holds(entry.entries, ids, base),
  );
  return index === -1 ? null : index;
}

/**
 * What the sidebar draws for a page of `topic`: that group's entries, then
 * the top-level links (the PDF download). Without a topic, every group,
 * folded, and the links: the whole guide at a glance.
 */
export function sidebarOf<E extends SidebarEntry>(
  sidebar: readonly E[],
  topic: number | null,
): E[] {
  const links = sidebar.filter((entry) => entry.type === "link");
  if (topic === null)
    return sidebar.map((entry) => (entry.type === "group" ? { ...entry, collapsed: true } : entry));
  const group = sidebar[topic];
  if (!group || group.type !== "group") return [...sidebar];
  return [...((group as Group).entries as E[]), ...links];
}

/** Whether a page (by its href) is in the topic's group; true without a topic. */
export function inTopic(
  sidebar: readonly SidebarEntry[],
  topic: number | null,
  href: string,
  base: string,
): boolean {
  if (topic === null) return true;
  const group = sidebar[topic];
  const id = idOf(href, base);
  return group?.type === "group" && id !== null && holds(group.entries, [id], base);
}

/** A short digest of what the sidebar draws, so its folded/open state is kept per topic. */
export function hashOf(entries: readonly SidebarEntry[]): string {
  const identity = (list: readonly SidebarEntry[]): string =>
    list
      .map((e) => (e.type === "group" ? e.label + identity(e.entries) : e.label + e.href))
      .join("");
  const text = identity(entries);
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(36).padStart(7, "0");
}
