import { useEffect, useState } from 'react';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function readToken() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get('token');
  return token && TOKEN_PATTERN.test(token) ? token : null;
}

/**
 * Reads the one-time token from the URL fragment (#token=...) of an emailed link, then
 * removes it from the address bar so it does not linger in history or get shared.
 */
export function useHashToken() {
  const [token] = useState(readToken);
  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }, []);
  return token;
}
