import { auth } from "@/lib/auth/auth";

const serve = (request: Request) => auth.handler(request);

export const GET = serve;
export const POST = serve;
export const PUT = serve;
export const PATCH = serve;
export const DELETE = serve;
