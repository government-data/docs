// The two outputs of the guide, from the same source (quality-sdk decision
// 0010), chosen by DOCS_TARGET at build time:
//
// - `installation` (the default): the guide inside every installation, at
//   /docs/, behind its sign-in, with the app's menu; served by the image.
// - `public`: the public site, at the root of DOCS_PUBLIC_URL, with
//   Starlight's own theme and language selectors; served by GitHub Pages.
//
// Pure: no I/O, so the config, the content collection and the tests share it.

export type Target = "installation" | "public";

/** The target named by DOCS_TARGET; unset is the installation's. */
export function targetOf(value: string | undefined): Target {
  if (value === undefined || value === "" || value === "installation") return "installation";
  if (value === "public") return "public";
  throw new Error(`DOCS_TARGET must be "installation" or "public", not "${value}"`);
}

/** The public site's URL (Astro's `site`), from DOCS_PUBLIC_URL: required. */
export function publicUrlOf(value: string | undefined): string {
  if (!value) throw new Error("DOCS_TARGET=public needs DOCS_PUBLIC_URL (https://…)");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash)
    throw new Error(`DOCS_PUBLIC_URL must be an https origin, not "${value}"`);
  return url.origin;
}

/**
 * The GitHub organisation the public site's header links to, from
 * DOCS_ORG_URL: required, and only `https://github.com/<org>`. The
 * organisation's name lives in that repository variable alone, so a rename
 * of the organisation changes no file.
 */
export function orgUrlOf(value: string | undefined): string {
  if (!value) throw new Error("DOCS_TARGET=public needs DOCS_ORG_URL (https://github.com/<org>)");
  const match = /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/?$/.exec(value);
  if (!match) throw new Error(`DOCS_ORG_URL must be https://github.com/<org>, not "${value}"`);
  return `https://github.com/${match[1]}`;
}

/**
 * The pages the public site leaves out, by id in the default locale; their
 * translations go with them. The installation keeps every page. A page
 * listed here leaves the sidebar, the printed book and the sitemap, and
 * links to it from other pages become plain text (src/target/unlink.ts).
 */
export const EXCLUDED_FROM_PUBLIC: readonly string[] = [
  // Not yet ruled for the public site.
  "guide/sector-colombia-finance",
];

/** Whether an entry id (`guide/x` or `es/guide/x`) is one of `excluded`. */
export function isExcluded(id: string, excluded: readonly string[]): boolean {
  const bare = id.replace(/^es\//, "");
  return excluded.includes(bare);
}

/** The guide's CSP for the public site's `<meta>` tag: the one nginx sends
 * in the installation (infra/headers.inc) without `frame-ancestors`, which
 * a `<meta>` cannot set. */
export const PUBLIC_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

/** A sidebar entry as written in astro.config.mjs. */
export type SidebarItem = string | { items?: SidebarItem[]; [key: string]: unknown };

/** The sidebar without the excluded pages, and without a group left empty. */
export function sidebarWithout(
  sidebar: readonly SidebarItem[],
  excluded: readonly string[],
): SidebarItem[] {
  return sidebar.flatMap((item): SidebarItem[] => {
    if (typeof item === "string") return isExcluded(item, excluded) ? [] : [item];
    if (!item.items) return [item];
    const items = sidebarWithout(item.items, excluded);
    return items.length ? [{ ...item, items }] : [];
  });
}

/**
 * The public site's home pages, by id, and the page each one shows. GitHub
 * Pages has no server-side redirects: a redirect from `/` is a blank page
 * with a meta refresh, seen until the next page loads. So the public site's
 * `/` and `/es/` show the platform's page itself, with a canonical link to
 * its own address (src/content.config.ts). The installation keeps the
 * redirect, which its nginx answers with a 302. The ids are Starlight's:
 * `index` for the root's home, the locale alone (`es`) for a locale's.
 */
export const PUBLIC_HOMES: Readonly<Record<string, string>> = {
  index: "guide/platform",
  es: "es/guide/platform",
};

/**
 * `html` with each relative `href` (`../x/`, `./y/`) made absolute as seen
 * from `pagePath` (`/guide/platform/`): the page's links keep their targets
 * when it is shown at another address.
 */
export function absoluteLinks(html: string, pagePath: string): string {
  return html.replace(/\bhref="(\.{1,2}\/[^"]*)"/g, (_, href: string) => {
    const url = new URL(href, `https://site.invalid${pagePath}`);
    return `href="${url.pathname}${url.search}${url.hash}"`;
  });
}
