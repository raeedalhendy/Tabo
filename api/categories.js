// // api/categories.js
// import axios from 'axios';
// import { getTokenFromStorage } from './index';

// const BASE = 'https://7stars-events.com';

// // Axios instance with JSON Content-Type by default
// const axiosInstance = axios.create({
//   baseURL: BASE,
//   timeout: 15000, // 15s - رفع بسيط للتعامل مع استجابات أبطأ
//   headers: {
//     Accept: 'application/json',
//     'Content-Type': 'application/json'
//   }
// });

// // Helper: do GET with retries (only retry on network errors or 5xx)
// async function doGetWithRetries(path, { token = null, signal = null, timeout = 15000 } = {}, { retries = 2, backoff = 500 } = {}) {
//   let attempt = 0;
//   const url = path.startsWith('http') ? path : path; // keep supporting absolute if passed
//   const baseHeaders = { Accept: 'application/json', 'Content-Type': 'application/json' };
//   if (token) baseHeaders.Authorization = `Bearer ${token}`;

//   while (attempt <= retries) {
//     try {
//       const resp = await axiosInstance.get(url, { headers: baseHeaders, signal, timeout });

//       // Guard: server returned HTML (error page) instead of JSON
//       const ct = String(resp.headers?.['content-type'] ?? '').toLowerCase();
//       if (!ct.includes('application/json') && typeof resp.data === 'string' && resp.data.trim().startsWith('<')) {
//         const snippet = resp.data.trim().slice(0, 400).replace(/\s+/g, ' ');
//         const err = new Error(`Server returned HTML instead of JSON (status ${resp.status})`);
//         err._htmlSnippet = snippet;
//         err._status = resp.status;
//         throw err;
//       }

//       // OK: return parsed data (axios already parsed JSON into resp.data)
//       return resp.data ?? resp;
//     } catch (err) {
//       // classify error
//       const status = err?.response?.status;
//       const isNetwork = !err?.response;
//       const is5xx = status >= 500 && status < 600;

//       attempt += 1;

//       // If we've exhausted retries or it's a client error (4xx) -> rethrow
//       if (attempt > retries || (!isNetwork && !is5xx)) {
//         throw err;
//       }

//       // otherwise wait (exponential-ish) and retry
//       await new Promise(res => setTimeout(res, backoff * attempt));
//     }
//   }

//   // fallback (shouldn't reach)
//   throw new Error('doGetWithRetries exhausted');
// }

// /**
//  * getCategoryAds:
//  * - accepts categoryId
//  * - uses axios with retries
//  * - supports passing signal for AbortController
//  * - ensures we ask for JSON (Content-Type header)
//  */
// export async function getCategoryAds(categoryId, token = null, { signal } = {}) {
//   if (!categoryId) return [];
//   const tk = token || (await getTokenFromStorage()).catch(() => null);
//   const path = `/api/categories_home/${encodeURIComponent(String(categoryId))}`;

//   try {
//     const data = await doGetWithRetries(path, { token: tk, signal, timeout: 15000 }, { retries: 2, backoff: 600 });

//     // normalize: response can be array or object with ads/data
//     if (!data) return [];
//     if (Array.isArray(data)) return data;
//     if (Array.isArray(data.ads)) return data.ads;
//     if (Array.isArray(data.data)) return data.data;
//     if (Array.isArray(data.results)) return data.results;
//     if (data && data.data && Array.isArray(data.data.ads)) return data.data.ads;

//     for (const k of ['ads', 'data', 'results', 'items']) {
//       if (Array.isArray(data[k])) return data[k];
//     }

//     // nothing found
//     return [];
//   } catch (err) {
//     // helpful debug logging but do not crash app
//     console.warn('getCategoryAds error', {
//       categoryId,
//       message: err?.message || String(err),
//       status: err?.response?.status,
//       contentType: err?.response?.headers?.['content-type'],
//       htmlSnippet: err?._htmlSnippet ? String(err._htmlSnippet).slice(0, 300) : undefined
//     });

//     // If the error is HTML snippet, you might want to notify backend team.
//     // Return empty array as safe fallback so UI remains responsive.
//     return [];
//   }
// }
