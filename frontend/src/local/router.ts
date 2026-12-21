import { HttpError, type Ctx, type Handler } from "./http";

/**
 * Tiny FastAPI-style router. Routes are matched in registration order
 * (first match wins), exactly like FastAPI/Starlette.
 *
 * Patterns use `{name}` for a string segment and `{name:int}` for an integer
 * segment (non-numeric input -> 422, like FastAPI's int path validation).
 * Trailing slashes are ignored on both patterns and requests.
 */
interface Route {
  method: string;
  segments: { literal?: string; name?: string; int?: boolean }[];
  handler: Handler;
}

const routes: Route[] = [];

const split = (path: string) => path.split("/").filter((s) => s.length > 0);

export function route(method: string, pattern: string, handler: Handler): void {
  const segments = split(pattern).map((seg) => {
    const m = /^\{(\w+)(?::(int))?\}$/.exec(seg);
    return m ? { name: m[1], int: m[2] === "int" } : { literal: seg };
  });
  routes.push({ method: method.toUpperCase(), segments, handler });
}

/** Register all routes of a module under a prefix (like include_router). */
export function router(prefix: string) {
  const p = (pattern: string) => `${prefix}/${pattern}`;
  return {
    get: (pattern: string, h: Handler) => route("GET", p(pattern), h),
    post: (pattern: string, h: Handler) => route("POST", p(pattern), h),
    put: (pattern: string, h: Handler) => route("PUT", p(pattern), h),
    patch: (pattern: string, h: Handler) => route("PATCH", p(pattern), h),
    delete: (pattern: string, h: Handler) => route("DELETE", p(pattern), h),
  };
}

export function matchRoute(
  method: string,
  pathname: string,
): { handler: Handler; params: Ctx["params"] } | null {
  const parts = split(pathname);
  let pathMatched = false;
  for (const r of routes) {
    if (r.segments.length !== parts.length) continue;
    const params: Ctx["params"] = {};
    let ok = true;
    for (let i = 0; i < parts.length; i++) {
      const seg = r.segments[i];
      if (seg.literal !== undefined) {
        if (seg.literal !== parts[i]) {
          ok = false;
          break;
        }
      } else if (seg.int) {
        if (!/^-?\d+$/.test(parts[i])) {
          ok = false;
          break;
        }
        params[seg.name!] = parseInt(parts[i], 10);
      } else {
        params[seg.name!] = decodeURIComponent(parts[i]);
      }
    }
    if (!ok) continue;
    pathMatched = true;
    if (r.method === method) return { handler: r.handler, params };
  }
  if (pathMatched) throw new HttpError(405, "Method Not Allowed");
  return null;
}
