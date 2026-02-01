// Hooks/categoryApi.js
import axios from 'axios';

/**
 * دالة مساعدة GET مع retries بسيطة
 */
const sleep = ms => new Promise(res => setTimeout(res, ms));
const getWithRetries = async (url, headers = {}, retries = 3, delay = 1000) => {
  let lastErr = null;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const resp = await axios.get(url, { headers, timeout: 12000 });
      return resp;
    } catch (err) {
      lastErr = err;
      console.warn(`getWithRetries ${url} failed attempt ${attempt}:`, err?.message ?? err);
      if (attempt < retries) await sleep(delay * attempt);
    }
  }
  console.warn(`getWithRetries all attempts failed for ${url}:`, lastErr?.message ?? lastErr);
  return null;
};

/**
 * جلب الفئات من endpoint الخاص بـ categories_home.
 * يعيد مصفوفة الفئات أو [] عند الفشل.
 *
 * @param {string|null} authToken
 * @returns {Promise<Array>}
 */
export async function getHomeCategories(authToken = null) {
  const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
  try {
    const resp = await getWithRetries('https://7stars-events.com/api/categories_home', headers, 3, 1000);
    if (!resp) return [];
    const cr = resp?.data;
    let categoriesData = [];
    if (Array.isArray(cr)) categoriesData = cr;
    else if (Array.isArray(cr?.categories)) categoriesData = cr.categories;
    else if (Array.isArray(cr?.data)) categoriesData = cr.data;
    else if (Array.isArray(cr?.items)) categoriesData = cr.items;
    else categoriesData = [];
    return categoriesData;
  } catch (err) {
    console.warn('getHomeCategories failed (final):', err?.message ?? err);
    return [];
  }
}

export default { getHomeCategories };
