import type { ApiError } from "@/types";

const BASE_URL = "/api";
const DEFAULT_TIMEOUT = 15000;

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
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT);

  try {
    const response = await fetch(`${BASE_URL}${url}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...config?.headers,
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: config?.signal
        ? AbortSignal.any([controller.signal, config.signal])
        : controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorData: Partial<ApiError> = {};
      try {
        errorData = await response.json();
      } catch {
        // Ignore JSON parse errors for error responses
      }

      const apiError: ApiError = {
        status: response.status,
        message: errorData.message ?? response.statusText ?? "Unknown error",
        detail: errorData.detail,
      };

      return Promise.reject(apiError);
    }

    if (response.status === 204 || response.headers.get("content-length") === "0") {
      return undefined as T;
    }
    return await response.json();
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error && error.name === "AbortError") {
      const apiError: ApiError = {
        status: 0,
        message: "Request timed out",
      };
      return Promise.reject(apiError);
    }

    const apiError: ApiError = {
      status: 0,
      message: error instanceof Error ? error.message : "Network error",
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
