const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

let csrfTokenStore = '';

export function setCsrfToken(token) {
  csrfTokenStore = token || '';
}

export function getApiBaseUrl() {
  return API_BASE;
}

export class ApiError extends Error {
  constructor(status, code, message, details = [], data = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.data = data;
  }
}

export async function apiRequest(path, { method = 'GET', body = null, headers = {} } = {}) {
  const upperMethod = method.toUpperCase();
  const reqHeaders = {
    ...headers,
  };

  if (body !== null && !(body instanceof FormData)) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod) && csrfTokenStore) {
    reqHeaders['X-CSRF-Token'] = csrfTokenStore;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: upperMethod,
    credentials: 'include',
    headers: reqHeaders,
    body: body !== null ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/pdf') || contentType.includes('text/csv')) {
    if (!response.ok) {
      throw new ApiError(response.status, 'DOWNLOAD_FAILED', 'Unable to download requested file.');
    }
    return response.blob();
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 503) {
    throw new ApiError(
      response.status,
      payload?.error?.code || 'REQUEST_FAILED',
      payload?.message || 'Request failed.',
      payload?.error?.details || [],
      payload?.data || null
    );
  }

  // Note: 503 from verification endpoints still carries structured VERIFICATION_UNAVAILABLE payload
  if (response.status === 503 && payload?.data?.verificationStatus === 'VERIFICATION_UNAVAILABLE') {
    return payload;
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code || 'SERVICE_UNAVAILABLE',
      payload?.message || 'Service is currently unavailable.',
      payload?.error?.details || [],
      payload?.data || null
    );
  }

  return payload;
}

export const api = {
  get: (path) => apiRequest(path, { method: 'GET' }),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  put: (path, body) => apiRequest(path, { method: 'PUT', body }),
  patch: (path, body) => apiRequest(path, { method: 'PATCH', body }),
  delete: (path) => apiRequest(path, { method: 'DELETE' }),
};
