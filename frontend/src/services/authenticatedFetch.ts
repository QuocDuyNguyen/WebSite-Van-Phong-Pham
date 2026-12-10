type TokenGetter = () => Promise<string | null>;
let getSessionToken: TokenGetter = async () => null;

export function setSessionTokenGetter(getter: TokenGetter) {
  getSessionToken = getter;
}

export async function authenticatedFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.delete('Authorization');
  const token = await getSessionToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
