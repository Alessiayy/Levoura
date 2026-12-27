let csrfToken = sessionStorage.getItem("levoura_csrf") || "";

export function setCsrfToken(value) {
  csrfToken = value || "";

  if (value) {
    sessionStorage.setItem("levoura_csrf", value);
  } else {
    sessionStorage.removeItem("levoura_csrf");
  }
}

export async function request(path, { method = "GET", body, headers = {} } = {}) {
  const isFormData = body instanceof FormData;

  const response = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: {
      ...(body && !isFormData ? { "content-type": "application/json" } : {}),
      ...(csrfToken ? { "x-csrf-token": csrfToken } : {}),
      ...headers,
    },
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
  });

  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.error?.message || `Request failed (${response.status})`);
  }

  if (data?.csrfToken) {
    setCsrfToken(data.csrfToken);
  }

  return data;
}

export const auth = {
  login: (body) =>
    request("/auth/login", {
      method: "POST",
      body,
    }),

  register: (body) =>
    request("/auth/register", {
      method: "POST",
      body,
    }),

  logout: () =>
    request("/auth/logout", {
      method: "POST",
    }),
};
