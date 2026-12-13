// Starlight's route data, narrowed to the page's topic (tab): the previous
// and next links stay inside the topic's group, as the sidebar does
// (src/components/TopicSidebar.astro). The sidebar itself is left whole: the
// print book reads every topic from it.
import { defineRouteMiddleware } from "@astrojs/starlight/route-data";
import { inTopic } from "./print/topics";
import { topicOfRoute } from "./components/topic";

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const topic = topicOfRoute(route);
  const base = import.meta.env.BASE_URL;
  const { prev, next } = route.pagination;
  if (prev && !inTopic(route.sidebar, topic, prev.href, base)) route.pagination.prev = undefined;
  if (next && !inTopic(route.sidebar, topic, next.href, base)) route.pagination.next = undefined;
});
