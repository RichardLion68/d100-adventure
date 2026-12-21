/**
 * Minimal stand-ins for FastAPI's HTTPException and request context.
 * The local "API" throws HttpError; the client turns it into an ApiError.
 */
export class HttpError extends Error {
  status: number;
  detail: unknown;
  constructor(status: number, detail: unknown) {
    super(typeof detail === "string" ? detail : `HTTP ${status}`);
    this.status = status;
    this.detail = detail;
  }
}

export interface Ctx {
  /** Path params. `{id:int}` params are already converted to numbers. */
  params: Record<string, string | number>;
  /** Query string params (FastAPI query params), e.g. ?limit=20 */
  query: URLSearchParams;
  /** Parsed JSON request body (undefined when no body was sent). */
  body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export type Handler = (ctx: Ctx) => unknown;
