// Combined status checks link here, so the URL must stay stable.
export const GET = async (_request: Request, { params }: RouteContext<"/commits/[commitSha]">) => {
  const { commitSha } = await params;

  return new Response(null, {
    status: 307,
    headers: { location: `/builds?${new URLSearchParams({ commit: commitSha })}` },
  });
};
