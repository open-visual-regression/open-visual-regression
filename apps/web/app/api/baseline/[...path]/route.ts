import { OpenAPIHandler } from "@orpc/openapi/fetch";

import { serverClient } from "@/lib/router";
import { getLoginPath } from "@/lib/utils/redirects";

const handler = new OpenAPIHandler(serverClient.baseline);

const PREFIX = "/api/baseline";
const STORYBOOK_ROOT = /^\/api\/baseline\/[^/]+\/storybook$/;

const serve = async (request: Request) => {
  const { origin, pathname, search } = new URL(request.url);

  // The stable link is `/storybook`, but Storybook loads its assets relative to the page, so
  // it has to be served from `/storybook/index.html`. Storybook's own query string is kept.
  if (STORYBOOK_ROOT.test(pathname)) {
    return new Response(null, {
      status: 302,
      headers: { location: `${pathname}/index.html${search}`, "cache-control": "no-store" },
    });
  }

  // Storybook adds its own query parameters to its files (like `iframe.html?id=...`), which
  // aren't part of the route's input.
  const normalized = search
    ? new Request(origin + pathname, { method: request.method, headers: request.headers })
    : request;

  const { matched, response } = await handler.handle(normalized, { prefix: PREFIX });

  if (!matched) {
    return new Response(null, { status: 404 });
  }

  if (response.status === 401) {
    return new Response(null, {
      status: 302,
      headers: { location: getLoginPath(`${pathname}${search}`) },
    });
  }

  const etag = response.headers.get("etag");

  if (etag && request.headers.get("if-none-match") === etag) {
    await response.body?.cancel();

    return new Response(null, {
      status: 304,
      headers: { etag, "cache-control": response.headers.get("cache-control") ?? "no-cache" },
    });
  }

  return response;
};

export const GET = serve;
