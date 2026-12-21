import type { ApiError } from "@/types";
import { dispatch } from "@/local/dispatch";
import { HttpError } from "@/local/http";

interface RequestConfig {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

async function request<T>(
  method: string,
  url: string,
  data?: unknown,
  config?: RequestConfig,
): Promise<T> {
  // Everything now runs locally in the browser: no network, no FastAPI backend.
  // Keep the async/ApiError contract so callers don't need to change.
  await Promise.resolve();
  if (config?.signal?.aborted) {
    return Promise.reject({ status: 0, message: "Request aborted" } satisfies ApiError);
  }
  try {
    return dispatch(method, url, data) as T;
  } catch (error) {
    if (error instanceof HttpError) {
      const apiError: ApiError = {
        status: error.status,
        message: typeof error.detail === "string" ? error.detail : `HTTP ${error.status}`,
        detail: error.detail as ApiError["detail"],
      };
      return Promise.reject(apiError);
    }
    console.error(error);
    const apiError: ApiError = {
      status: 500,
      message: error instanceof Error ? error.message : "Internal error",
    };
    return Promise.reject(apiError);
  }
}

export async function get<T>(url: string, config?: RequestConfig): Promise<T> {
  return request<T>("GET", url, undefined, config);
}

export async function post<T>(
  url: string,
  data?: unknown,
  config?: RequestConfig,
): Promise<T> {
  return request<T>("POST", url, data, config);
}

export async function put<T>(
  url: string,
  data?: unknown,
  config?: RequestConfig,
): Promise<T> {
  return request<T>("PUT", url, data, config);
}

export async function patch<T>(
  url: string,
  data?: unknown,
  config?: RequestConfig,
): Promise<T> {
  return request<T>("PATCH", url, data, config);
}

export async function del<T>(url: string, config?: RequestConfig): Promise<T> {
  return request<T>("DELETE", url, undefined, config);
}

// Maintains backward compatibility for existing default import usage
const apiClient = {
  get,
  post,
  put,
  patch,
  del,
};

export default apiClient;
