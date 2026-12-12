// The topic (tab) of the page Starlight is drawing, for the sidebar, the
// tabs and the prev/next links (src/print/topics.ts holds the rules).
import type { StarlightRouteData } from "@astrojs/starlight/route-data";
import { PUBLIC_HOMES } from "../target";
import { topicOf } from "../print/topics";

/** The page's topic: by its id, or by the page it shows (the public home). */
export function topicOfRoute(route: StarlightRouteData): number | null {
  const own = [route.id, route.entry.id];
  const ids = [...own, ...own.map((id) => PUBLIC_HOMES[id || "index"])].filter(
    (id): id is string => !!id,
  );
  return topicOf(route.sidebar, ids, import.meta.env.BASE_URL);
}
