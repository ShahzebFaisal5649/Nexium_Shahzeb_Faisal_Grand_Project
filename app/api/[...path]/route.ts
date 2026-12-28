import { handle } from "@/lib/server/router";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const serve = (request: Request) => handle(request);
export { serve as GET, serve as POST, serve as PATCH, serve as DELETE };
