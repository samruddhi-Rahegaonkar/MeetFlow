export async function api<T>(path: string, body?: unknown, contentType?: string): Promise<T> {
  const hasBody = body !== undefined;
  const isBlob = body instanceof Blob;
  const response = await fetch(`/api${path}`, {
    method: hasBody ? 'POST' : 'GET',
    headers: {
      ...(localStorage.token && { Authorization: `Bearer ${localStorage.token}` }),
      ...(hasBody && !isBlob && { 'Content-Type': contentType || 'application/json' }),
      ...(hasBody && isBlob && contentType && { 'Content-Type': contentType })
    },
    body: !hasBody ? undefined : isBlob ? body : JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({ error: 'The server returned an invalid response.' }));
  if (!response.ok) {
    if (response.status === 401 && localStorage.token) {
      localStorage.removeItem('token');
      localStorage.removeItem('me');
      window.dispatchEvent(new Event('meetflow:unauthorized'));
    }
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export function signOut() {
  localStorage.removeItem('token');
  localStorage.removeItem('me');
}
