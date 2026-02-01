// api/index.js
// helper network utilities: getTokenFromStorage, fetchWithRetries, createClient (axios)
// Uses fetch for robust parsing + AbortController support.

import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const BASE = 'https://7stars-events.com';
const DEFAULT_TIMEOUT = 10000; // ms

export async function getTokenFromStorage() {
  try {
    const t = await AsyncStorage.getItem('Token');
    return t || null;
  } catch (e) {
    console.warn('getTokenFromStorage error', e);
    return null;
  }
}

/**
 * fetchWithRetries using fetch() so we can use AbortController easily.
 * - retries only on network-level failures (no 4xx/5xx)
 * - safe JSON parsing: if content-type is html/text, include snippet in error
 * - supports timeout via internal AbortController
 */
export async function fetchWithRetries(path, { method = 'GET', params = null, body = null, token = null, signal = null, timeout = DEFAULT_TIMEOUT, retries = 2, backoff = 500 } = {}) {
  const url = (path.startsWith('http') ? path : `${BASE}${path.startsWith('/') ? '' : '/'}${path}`);

  const makeUrlWithParams = (u, p) => {
    if (!p) return u;
    const qs = Object.entries(p).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
    return u + (u.includes('?') ? '&' : '?') + qs;
  };

  let attempt = 0;
  while (true) {
    attempt += 1;
    const controller = new AbortController();
    const mergedSignal = signal || controller.signal;

    // timeout
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
      const headers = { Accept: 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (body && !(body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
      }

      const resp = await fetch(makeUrlWithParams(url, params), {
        method,
        headers,
        body: body && !(body instanceof FormData) ? JSON.stringify(body) : body,
        signal: mergedSignal,
      });

      clearTimeout(timer);

      const ct = resp.headers.get('content-type') || '';
      let data;
      if (ct.includes('application/json')) {
        data = await resp.json();
      } else {
        // try text then attempt JSON parse if looks like JSON, otherwise treat as HTML/text error
        const text = await resp.text();
        // quick check if text begins with { or [ or " — try parse
        const trimmed = text.trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('"')) {
          try { data = JSON.parse(trimmed); }
          catch (e) {
            throw new Error(`Invalid JSON response (couldn't parse) — first 200 chars: ${trimmed.slice(0, 200)}`);
          }
        } else {
          // server returned HTML or plain text — surface helpful message
          const snippet = trimmed.slice(0, 400);
          const status = resp.status;
          throw new Error(`Server returned non-JSON response (status ${status}). Response snippet: ${snippet}`);
        }
      }

      if (!resp.ok) {
        // create meaningful error
        const serverMsg = (data && (data.message || data.error)) ? (data.message || data.error) : JSON.stringify(data).slice(0, 300);
        const err = new Error(`Request failed with status ${resp.status}: ${serverMsg}`);
        err.status = resp.status;
        err.response = data;
        throw err;
      }

      return data;
    } catch (err) {
      clearTimeout(timer);
      // abort error thrown by controller
      const isAbort = err.name === 'AbortError' || (err.message && err.message.toLowerCase().includes('aborted'));
      const isNetwork = err.message && (err.message.toLowerCase().includes('network request failed') || err.message.toLowerCase().includes('network request failed') || err.message.toLowerCase().includes('failed to fetch') || err.message.toLowerCase().includes('network error') || isAbort);

      // if last attempt or it's a true HTTP error (has status) -> throw
      if (attempt > retries || (err.status && typeof err.status === 'number')) {
        // augment message for clarity
        err.attempts = attempt;
        throw err;
      }

      // otherwise retry only on network/abort-like errors
      if (!isNetwork) {
        err.attempts = attempt;
        throw err;
      }

      // backoff then retry
      await new Promise(res => setTimeout(res, backoff * attempt));
      // continue loop to retry
    }
  }
}

/**
 * createClient returns configured axios instance — keep for backward compatibility.
 * axios will still be used in other places if desired.
 */
export function createClient(token = null) {
  const instance = axios.create({
    baseURL: BASE,
    timeout: DEFAULT_TIMEOUT,
    headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });

  // interceptor to give clearer message when server returns HTML
  instance.interceptors.response.use(
    resp => resp,
    err => {
      if (err?.response && typeof err.response.data === 'string' && err.response.data.trim().startsWith('<')) {
        err.message = `Server returned HTML (status ${err?.response?.status}). This often means the server responded with an error page or maintenance page.`;
      }
      return Promise.reject(err);
    }
  );

  return instance;
}
