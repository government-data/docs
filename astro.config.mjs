import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { defineConfig, passthroughImageService } from "astro/config";
import starlight from "@astrojs/starlight";
import { unified } from "@astrojs/markdown-remark";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeTerms from "./src/terms/rehype.ts";
import { terminology } from "./src/terms/index.ts";
import rehypeUnlink from "./src/target/unlink.ts";
import consoleLanguage from "./src/shiki/console.mjs";
import {
  EXCLUDED_FROM_PUBLIC,
  orgUrlOf,
  PUBLIC_CSP,
  publicUrlOf,
  sidebarWithout,
  targetOf,
} from "./src/target/index.ts";

// The terms plugin's sources and data (src/terms/, without its tests and
// tooltip.ts, which runs in the browser). Astro caches the rendered pages
// (node_modules/.astro/data-store.json) and renders them again only when the
// config's options change, not when the plugin's code does; nor does its dev
// server restart when a file the config imports changes. So the digest of
// these files goes with the plugin's options, and the dev server restarts
// when one of them changes.
const termsDir = new URL("./src/terms/", import.meta.url);
const termsSources = readdirSync(termsDir, { recursive: true })
  .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && f !== "tooltip.ts")
  .sort()
  .map((f) => new URL(f, termsDir));
const termsDigest = termsSources
  .reduce((hash, url) => hash.update(readFileSync(url)), createHash("sha256"))
  .digest("hex");

// Two outputs of the same pages (src/target/index.ts), by DOCS_TARGET:
// - installation (the default): the user guide inside every installation,
//   at /docs/, seen only by signed-in users: the installation's edge asks
//   the core before it forwards a request (the module's `auth: forward`).
//   The image in Dockerfile serves the built site.
// - public: the public site at the root of DOCS_PUBLIC_URL (pages.yml),
//   with Starlight's own selectors, a CSP in a <meta> tag (GitHub Pages sends
//   no headers of ours), a sitemap and canonical links (from `site`), and
//   without the pages EXCLUDED_FROM_PUBLIC.
const target = targetOf(process.env.DOCS_TARGET);
const isPublic = target === "public";
const root = isPublic ? "/" : "/docs/";
const excluded = isPublic ? EXCLUDED_FROM_PUBLIC : [];
// As the terms plugin's digest below: the unlink plugin's source goes with
// its options, so a change to it renders the pages again.
const unlinkDigest = createHash("sha256")
  .update(readFileSync(new URL("./src/target/unlink.ts", import.meta.url)))
  .digest("hex");

// The chart example pages (charts/*) moved into the formulas page, each
// chart beside its formula: their old addresses lead to its section.
const MOVED_CHARTS = {
  "how-charts-work": ["1-where-the-charts-come-from", "1-de-dónde-salen-las-gráficas"],
  evolution: ["4-conformity-and-igcd-by-cut", "4-conformidad-e-igcd-por-corte"],
  measurement: ["3-conformity-of-a-rule", "3-conformidad-de-una-regla"],
  clients: ["9-data-condition-by-segment", "9-estado-de-los-datos-por-segmento"],
  "statistical-control": ["12-p-chart-by-group", "12-carta-p-por-grupo"],
  remediation: ["15-priority-and-remediation-queues", "15-prioridad-y-colas-de-remediación"],
};
function movedCharts(base) {
  return Object.fromEntries(
    Object.entries(MOVED_CHARTS).flatMap(([page, [en, es]]) => [
      [`/charts/${page}/`, `${base}guide/formulas/#${en}`],
      [`/es/charts/${page}/`, `${base}es/guide/formulas/#${es}`],
    ]),
  );
}

// The guide's topics: one top-level sidebar group per product, each a tab
// (src/components/TopicTabs.astro); a page shows its topic's sidebar alone
// (src/components/TopicSidebar.astro). The print book reads them all, in
// this order. Grouping only: every page keeps its URL. A new product is one
// more group in TOPICS.
//
// A tab is named as the platform's apps menu names its product, in each
// language, the same name the apps menu and the pages use: Platform,
// Installation & updates, Quality, Lake, Monitoring, Analytics,
// Orchestrator (Trino's pages are a group inside it).

// The platform (the core): what every installation has, whatever runs on it.
const PLATFORM = {
  label: "Platform",
  translations: { es: "Plataforma" },
  items: [
    "guide/platform",
    {
      label: "Administration",
      translations: { es: "Administración" },
      items: [
        "guide/manage-access",
        "guide/permissions",
        "guide/personal-data-and-audit",
        "guide/administer-the-installation",
        "guide/sign-in-with-ldap",
        "guide/sign-in-with-oidc",
      ],
    },
    {
      label: "Architecture",
      translations: { es: "Arquitectura" },
      items: [
        "guide/stack/overview",
        // The architecture played out, step by step.
        "guide/stack/simulation",
        "guide/stack/core",
        "guide/stack/docker-compose",
        "guide/stack/postgresql",
      ],
    },
    {
      label: "Edge and identity",
      translations: { es: "Entrada e identidad" },
      items: ["guide/stack/traefik", "guide/stack/identity", "guide/stack/mtls"],
    },
  ],
};

// Putting the platform on a server, its agent's commands and its updates:
// for whoever supports an installation.
const INSTALLATION = {
  label: "Installation & updates",
  translations: { es: "Instalación y actualizaciones" },
  items: [
    "guide/install",
    // Every module, what it requires and the commands to add or remove one.
    "guide/modules",
    // An entity's configuration repository: the template and the sdk's kit.
    "guide/new-entity-configuration",
    "guide/stack/agent",
    "guide/backups",
    "guide/security-updates",
    "guide/release-origin",
    // The publisher's command line, beside the release guides.
    "guide/stack/qsdk",
    "guide/stack/aws",
  ],
};

// Quality, the data quality application: its own guide.
const QUALITY = {
  label: "Quality",
  translations: { es: "Calidad" },
  items: [
    "guide/overview",
    "guide/concepts",
    {
      label: "Method",
      translations: { es: "Método" },
      items: [
        "guide/methodology",
        "guide/quality-dimensions",
        // Each dashboard chart's example, beside its formula.
        "guide/formulas",
        "guide/indicators",
        "guide/assumptions",
      ],
    },
    {
      label: "Getting started",
      translations: { es: "Primeros pasos" },
      items: [
        "guide/start-admin",
        "guide/start-steward",
        "guide/start-analyst",
        "guide/start-reader",
        "guide/rule-tutorial",
      ],
    },
    {
      label: "Tasks",
      translations: { es: "Tareas" },
      items: [
        {
          label: "Data",
          translations: { es: "Datos" },
          items: [
            "guide/connect-a-source",
            "guide/files-source",
            "guide/load-monitoring",
            "guide/map-a-table",
            "guide/run-cuts",
          ],
        },
        {
          label: "Rules",
          translations: { es: "Reglas" },
          items: [
            "guide/write-a-rule",
            "guide/share-rules",
            "guide/rules-to-main",
            "guide/rule-history",
            "guide/export-import-rules",
          ],
        },
        {
          label: "Results",
          translations: { es: "Resultados" },
          items: ["guide/read-the-dashboard", "guide/work-a-queue"],
        },
      ],
    },
    {
      label: "Reference",
      translations: { es: "Referencia" },
      items: [
        "guide/rule-language",
        "guide/rule-patterns",
        "guide/rule-files",
        "guide/charts",
      ],
    },
    {
      label: "Technology",
      translations: { es: "Tecnología" },
      items: ["guide/stack/quality", "guide/stack/dolt"],
    },
    {
      // A sector's own material, apart from the rest of the guide, which
      // applies to any organisation.
      label: "Optional module",
      translations: { es: "Módulo opcional" },
      items: ["guide/sector-colombia-finance"],
    },
  ],
};

// The lake: its layouts, buckets, access, copies, capacity and failures,
// for whoever runs or reviews an installation's storage, then the two
// technologies under it. guide/lake-copies is a pointer page into this
// group and stays out of the sidebar.
const LAKE = {
  label: "Lake",
  translations: { es: "Lago" },
  items: [
    "guide/lake",
    "guide/lake/layouts",
    "guide/lake/buckets-and-stores",
    "guide/lake/access",
    "guide/lake/console-and-permissions",
    "guide/lake/copies",
    "guide/lake/capacity",
    "guide/lake/pools",
    "guide/lake/backups-and-the-lake",
    "guide/lake/failure-scenarios",
    "guide/lake/reference",
    "guide/lake/older-lakes",
    "guide/stack/rustfs",
    "guide/stack/iceberg",
  ],
};

// Logs, metrics and alerts (Grafana and its stores).
const OBSERVABILITY = {
  label: "Monitoring",
  translations: { es: "Monitorización" },
  items: [
    "guide/logs-and-alerts",
    "guide/stack/grafana",
    "guide/stack/loki",
    "guide/stack/mimir",
    "guide/stack/alloy",
  ],
};

// The dashboards (Superset) and their cache.
const BI = {
  label: "Analytics",
  translations: { es: "Análisis" },
  items: ["guide/stack/superset", "guide/stack/valkey"],
};

// The orchestrator, then the SQL engine its flows run on (Trino has no app
// of its own in the apps menu: it is under the orchestrator's tab).
const ORCHESTRATOR = {
  label: "Orchestrator",
  translations: { es: "Orquestador" },
  items: [
    "guide/stack/orchestrator",
    {
      label: "Trino",
      translations: { es: "Trino" },
      items: ["guide/stack/trino"],
    },
  ],
};

const TOPICS = [PLATFORM, INSTALLATION, QUALITY, LAKE, OBSERVABILITY, BI, ORCHESTRATOR];

export default defineConfig({
  base: isPublic ? "/" : "/docs",
  site: isPublic ? publicUrlOf(process.env.DOCS_PUBLIC_URL) : undefined,
  trailingSlash: "always",
  // The guide's screenshots (src/assets/guide/) are committed already cropped
  // and compressed (WebP): served as they are, with no image library (Sharp)
  // in the build.
  image: { service: passthroughImageService() },
  build: { format: "directory" },
  // No telemetry nor anything external: the installation may have no internet.
  // The formulas are drawn at build time (KaTeX), its fonts bundled.
  telemetry: false,
  // Every known term in the prose shows its meaning on hover (src/terms/):
  // after KaTeX, so the formulas are already drawn and left alone. The terms
  // go as the plugin's options, with its sources' digest (which the plugin
  // ignores), so a change to either renders the pages again.
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [
        rehypeKatex,
        [rehypeTerms, terminology, termsDigest],
        ...(excluded.length ? [[rehypeUnlink, excluded, unlinkDigest]] : []),
      ],
    }),
  },

  // The documentation starts at the platform's page. In the installation
  // `/docs/` and `/docs/es/` redirect to it (its nginx answers them with a
  // 302). The public site shows that page at `/` and `/es/` instead
  // (PUBLIC_HOMES, src/content.config.ts): GitHub Pages has no server-side
  // redirects, and a static one is a blank page until the next one loads.
  // The moved charts stay redirects (old addresses only).
  redirects: {
    ...(isPublic
      ? {}
      : { "/": `${root}guide/platform/`, "/es/": `${root}es/guide/platform/` }),
    ...movedCharts(root),
  },
  integrations: [
    {
      name: "terms-watch",
      hooks: {
        "astro:config:setup": ({ addWatchFile }) =>
          termsSources.forEach((url) => addWatchFile(url)),
      },
    },
    starlight({
      // The platform's name, beside its icon in the header and in the tab.
      title: "Government Data",
      // ```console: the terminal examples, their commands coloured as shell
      // (src/shiki/console.mjs).
      expressiveCode: { shiki: { langs: [consoleLanguage] } },
      logo: { src: "./src/assets/logo.svg" },
      favicon: "/favicon.ico",
      // English at the root (/docs/, or / in public) and Spanish at es/: the
      // app's menu (or, in public, Starlight's selector) links to the
      // language chosen there.
      defaultLocale: "root",
      locales: {
        root: { label: "English", lang: "en" },
        es: { label: "Español", lang: "es" },
      },
      customCss: [
        "katex/dist/katex.min.css",
        "./src/chart-kit/charts.css",
        "./src/styles.css",
      ],
      // In the installation's header, the app's avatar with its menu (go
      // back, where else to go with the account, the theme, the language,
      // sign out) in place of Starlight's theme and language selectors: the
      // documentation is not apart. The public site has no app nor session:
      // Starlight's own selectors.
      components: {
        // In the public header, the released version (v + module.yaml's)
        // before the GitHub link; the installation has no social links.
        // Its theme: light until the reader chooses (Starlight's would follow
        // the system's); the installation's follows the core's shell.
        ...(isPublic
          ? {
              SocialIcons: "./src/components/SocialIcons.astro",
              ThemeProvider: "./src/components/ThemeProvider.astro",
              ThemeSelect: "./src/components/ThemeSelect.astro",
            }
          : {
              ThemeSelect: "./src/components/AppMenu.astro",
              LanguageSelect: "./src/components/Nothing.astro",
            }),
        MarkdownContent: "./src/components/MarkdownContent.astro",
        // The strip of topics (tabs) under the header, and the sidebar of
        // the page's topic alone (src/print/topics.ts).
        Header: "./src/components/Header.astro",
        Sidebar: "./src/components/TopicSidebar.astro",
        // The guide's version under every page, from module.yaml.
        Footer: "./src/components/Footer.astro",
      },
      // The public site's header links to the GitHub organisation, from the
      // repository variable DOCS_ORG_URL (pages.yml): its name is in no file.
      // The installation's header keeps the app's menu alone.
      social: isPublic
        ? [{ icon: "github", label: "GitHub", href: orgUrlOf(process.env.DOCS_ORG_URL) }]
        : [],
      head: isPublic
        ? [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: PUBLIC_CSP } }]
        : [],
      // The guide in topics (tabs), one top-level group per product (TOPICS
      // above): listed here, not by folders, so every page keeps its URL. A
      // page left out of this list does not show in the sidebar. The public
      // site drops the pages it leaves out.
      sidebar: sidebarWithout(
        [
          ...TOPICS,
          // The whole documentation on one page, to print or save as a PDF
          // (print.mdx, src/components/PrintBook.astro): every topic's pages
          // in this order. Shown under every topic's sidebar.
          {
            label: "Download PDF",
            translations: { es: "Descargar PDF" },
            link: "/print/",
          },
        ],
        excluded,
      ),
      // Each page's prev/next links stay inside its topic (src/routeData.ts).
      routeMiddleware: "./src/routeData.ts",
      lastUpdated: false,
      pagination: true,
    }),
  ],
});
