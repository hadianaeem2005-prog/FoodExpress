const DEFAULT_API_BASE =
  typeof window !== "undefined" &&
  !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
    ? window.location.origin
    : "http://localhost/FoodExpress";

const RAW_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE;

export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

let csrfToken = "";

export function setCsrfToken(token) {
  if (typeof token === "string" && token.trim() !== "") {
    csrfToken = token.trim();
  }
}

export function getCsrfToken() {
  return csrfToken;
}

async function ensureCsrfToken() {
  if (csrfToken) return csrfToken;
  const response = await fetch(`${API_BASE_URL}/me.php`, {
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));
  if (data?.csrf_token) {
    setCsrfToken(data.csrf_token);
  }
  return csrfToken;
}

export async function apiFetch(path, options = {}) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${cleanPath}`;
  const method = (options.method || "GET").toUpperCase();
  const isMutating = ["POST", "PATCH", "PUT", "DELETE"].includes(method);

  if (isMutating && !csrfToken) {
    await ensureCsrfToken().catch(() => "");
  }

  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(isMutating && csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
    ...(options.headers || {}),
  };

  let response = await fetch(url, {
    credentials: "include",
    ...options,
    headers,
  });

  let data = await response.json().catch(() => ({}));

  // Retry once if session/CSRF token rotated (e.g., server restart)
  if (
    response.status === 403 &&
    isMutating &&
    typeof data?.error === "string" &&
    data.error.toLowerCase().includes("csrf")
  ) {
    csrfToken = "";
    const freshToken = await ensureCsrfToken().catch(() => "");
    if (freshToken) {
      response = await fetch(url, {
        credentials: "include",
        ...options,
        headers: {
          ...headers,
          "X-CSRF-Token": freshToken,
        },
      });
      data = await response.json().catch(() => ({}));
    }
  }

  if (data?.csrf_token) {
    setCsrfToken(data.csrf_token);
  }

  if (!response.ok) {
    const message =
      data?.error || data?.message || `Request failed (${response.status})`;
    const err = new Error(message);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}
