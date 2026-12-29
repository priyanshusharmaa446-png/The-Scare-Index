export function apiFetch(input, options = {}) {
  return fetch(input, { ...options, credentials: 'include' });
}

export async function readApiJson(response) {
  const body = await response.text();
  if (!body.trim()) {
    throw new Error(
      `The backend returned an empty response (HTTP ${response.status}). Check that the backend is running.`,
    );
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new Error(
      `The backend returned invalid JSON (HTTP ${response.status}). Check the backend logs.`,
    );
  }
}
