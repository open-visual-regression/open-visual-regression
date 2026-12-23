import { OpenAPIHandler } from "@orpc/openapi/fetch";

import { serverClient } from "@/lib/router";

const handler = new OpenAPIHandler(serverClient.trustedProxy);

const serve = async (request: Request) => {
  const { matched, response } = await handler.handle(request, { prefix: "/api/auth" });

  if (matched) {
    return response;
  }

  return new Response(null, { status: 404 });
};

export const GET = serve;
