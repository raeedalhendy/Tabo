// hooks/useFavorites.js
import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

/**
 * useFavorites hook
 * @param {Object} params
 *  - Token: auth token from AuthContext
 *  - setContextAds: function to update AdsContext (optional)
 *  - setFeaturedAds: setter to update featuredAds state in screen (optional)
 *  - setCategories: setter to update categories state in screen (optional)
 *  - navigation: navigation object (optional) - used to navigate to Login if not auth
 */
export default function useFavorites({ Token, setContextAds, setFeaturedAds, setCategories, navigation } = {}) {
  const mountedRef = useRef(true);
  const [favorites, setFavorites] = useState(() => new Set());
  const [favLoadingIds, setFavLoadingIds] = useState(() => new Set());

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const extractAdIdFromFavoriteItem = (it) => {
    if (!it) return null;
    if (it.ad && (it.ad.id || it.ad.ad_id)) return it.ad.id ?? it.ad.ad_id;
    if (it.ad_id) return it.ad_id;
    if (it.adId) return it.adId;
    if (it.id && (it.title || it.name || it.images || it.price)) return it.id;
    if (it.favouritable_id) return it.favouritable_id;
    if (it.favouriteable_id) return it.favouriteable_id;
    if (it.item_id) return it.item_id;
    if (it.favoriteable_id) return it.favoriteable_id;
    return null;
  };

  const normalizeFavoritesList = (data) => {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.data)) return data.data;
    if (Array.isArray(data.favorites)) return data.favorites;
    if (Array.isArray(data.results)) return data.results;
    if (Array.isArray(data.ads)) return data.ads;
    if (data.data && Array.isArray(data.data.favorites)) return data.data.favorites;
    const arrKey = Object.keys(data).find(k => Array.isArray(data[k]));
    if (arrKey) return data[arrKey];
    return [];
  };

  const fetchFavoritesFromApi = useCallback(async () => {
    try {
      const tokenFromStorage = await AsyncStorage.getItem('Token');
      const authToken = Token || tokenFromStorage || null;
      if (!authToken) {
        // clear favorites when logged out
        if (mountedRef.current) setFavorites(new Set());
        if (setContextAds) setContextAds(prev => (prev || []).map(a => ({ ...a, is_favorite: false })));
        return null;
      }

      const res = await axios.get('https://7stars-events.com/api/favorites', {
        headers: { Authorization: `Bearer ${authToken}`, Accept: 'application/json' },
        timeout: 10000,
      });

      const list = normalizeFavoritesList(res?.data);
      const ids = list.map(it => {
        if (it && it.id && (it.title || it.name || it.images || it.price)) return String(it.id);
        const extracted = extractAdIdFromFavoriteItem(it);
        return extracted ? String(extracted) : null;
      }).filter(Boolean);

      const idsSet = new Set(ids);
      if (mountedRef.current) setFavorites(idsSet);

      // sync to provided setters if given
      if (setContextAds) {
        setContextAds(prev => (prev || []).map(a => {
          if (!a || a.id == null) return a;
          return { ...a, is_favorite: idsSet.has(String(a.id)) };
        }));
      }
      if (setFeaturedAds) {
        setFeaturedAds(prev => (prev || []).map(a => ({ ...a, is_favorite: idsSet.has(String(a.id)) })));
      }
      if (setCategories) {
        setCategories(prev => (prev || []).map(cat => {
          const ads = Array.isArray(cat.ads) ? cat.ads.map(ad => ({ ...ad, is_favorite: idsSet.has(String(ad.id)) })) : cat.ads;
          return { ...cat, ads };
        }));
      }

      return idsSet;
    } catch (err) {
      console.warn('fetchFavoritesFromApi error', err?.response?.data ?? err?.message ?? err);
      return null;
    }
  }, [Token, setContextAds, setFeaturedAds, setCategories]);

  const isFavorited = useCallback((ad) => {
    if (!ad || !ad.id) return false;
    return favorites.has(String(ad.id));
  }, [favorites]);

  const toggleFavorite = useCallback(async (ad) => {
    if (!ad || !ad.id) return;
    const adId = String(ad.id);

    const tokenFromStorage = await AsyncStorage.getItem('Token');
    const authToken = Token || tokenFromStorage || null;
    if (!authToken) {
      // prompt login
      Alert.alert(
        'يتطلب تسجيل الدخول',
        'يرجى تسجيل الدخول لإضافة أو إزالة الإعلانات من المفضلة.',
        [
          { text: 'إلغاء', style: 'cancel' },
          { text: 'تسجيل الدخول', onPress: () => navigation?.navigate?.('Login') }
        ]
      );
      return;
    }

    const currentlyFav = favorites.has(adId);

    // optimistic update
    if (mountedRef.current) {
      setFavorites(prev => {
        const next = new Set(prev);
        if (currentlyFav) next.delete(adId); else next.add(adId);
        return next;
      });
    }

    // mark loading
    if (mountedRef.current) setFavLoadingIds(prev => new Set([...Array.from(prev), adId]));

    try {
      const headers = { Authorization: `Bearer ${authToken}`, 'Accept': 'application/json' };
      const url = `https://7stars-events.com/api/favorites/${adId}`;

      if (!currentlyFav) {
        await axios.post(url, null, { headers });
      } else {
        await axios.post(url, { _method: 'DELETE' }, { headers });
      }

      // after success, refresh authoritative favorites list
      await fetchFavoritesFromApi();

    } catch (err) {
      // revert optimistic
      if (mountedRef.current) {
        setFavorites(prev => {
          const next = new Set(prev);
          if (currentlyFav) next.add(adId); else next.delete(adId);
          return next;
        });
      }

      const msg = err.response?.data?.message || err.message || 'تعذر تحديث المفضلة. حاول مرة أخرى.';
      Alert.alert('خطأ', msg);
      console.warn('toggleFavorite error', err);
    } finally {
      if (mountedRef.current) {
        setFavLoadingIds(prev => {
          const next = new Set(prev);
          next.delete(adId);
          return next;
        });
      }
    }
  }, [Token, favorites, fetchFavoritesFromApi, navigation]);

  // expose API
  return {
    favorites,
    favLoadingIds,
    fetchFavoritesFromApi,
    isFavorited,
    toggleFavorite,
    setFavorites, // exposed in case caller wants direct set
  };
}
