import { defineCollection } from "astro:content";
import { docsLoader } from "@astrojs/starlight/loaders";
import { docsSchema } from "@astrojs/starlight/schema";
import {
  absoluteLinks,
  EXCLUDED_FROM_PUBLIC,
  isExcluded,
  PUBLIC_HOMES,
  publicUrlOf,
  targetOf,
} from "./target";

// Starlight's loader, less the pages the public site leaves out
// (src/target/index.ts); the installation keeps every page. The public site
// also gets its home pages (PUBLIC_HOMES): a copy of the platform's page at
// `/` and `/es/`, its links made absolute, with a canonical link to the
// page it copies, instead of a redirect GitHub Pages shows as a blank page.
const starlightDocs = docsLoader();
const isPublic = targetOf(process.env.DOCS_TARGET) === "public";
const excluded = isPublic ? EXCLUDED_FROM_PUBLIC : [];
const loader: typeof starlightDocs = {
  ...starlightDocs,
  load: async (context) => {
    await starlightDocs.load(context);
    for (const id of context.store.keys()) if (isExcluded(id, excluded)) context.store.delete(id);
    if (!isPublic) return;
    const site = publicUrlOf(process.env.DOCS_PUBLIC_URL);
    for (const [home, from] of Object.entries(PUBLIC_HOMES)) {
      const page = context.store.get(from);
      if (!page?.rendered) throw new Error(`the public home ${home} needs ${from}, rendered (.md)`);
      const path = `/${from}/`;
      const data = page.data as { head?: unknown[] };
      context.store.set({
        ...page,
        id: home,
        digest: `${page.digest ?? ""}:${home}`,
        data: {
          ...page.data,
          head: [
            ...(data.head ?? []),
            { tag: "link", attrs: { rel: "canonical", href: `${site}${path}` } },
          ],
        },
        rendered: { ...page.rendered, html: absoluteLinks(page.rendered.html, path) },
      });
    }
  },
};

export const collections = {
  docs: defineCollection({ loader, schema: docsSchema() }),
};
