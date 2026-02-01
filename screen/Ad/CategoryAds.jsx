// File: screens/CategoryAdsScreen.jsx
import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  RefreshControl,
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import useFavorites from '../Favorites/useFavorites'; // تأكد مسار الهوك صحيح

const { width } = Dimensions.get('window');
const IMAGE_BASE_URL = 'https://7stars-events.com/storage';

export default function CategoryAdsScreen({ route, navigation }) {
  const { categoryId, categoryName } = route.params;
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // axios instance without global auth defaults
  const clientNoAuth = axios.create();

  // favorites hook
  const {
    favorites,
    favLoadingIds,
    fetchFavoritesFromApi,
    isFavorited,
    toggleFavorite,
  } = useFavorites({ navigation });

  // helper: sort by created_at desc, fallback to id desc
  const sortByCreatedAtDesc = (a, b) => {
    const ta = a?.created_at ?? a?.createdAt ?? null;
    const tb = b?.created_at ?? b?.createdAt ?? null;
    const na = ta ? new Date(String(ta)).getTime() : null;
    const nb = tb ? new Date(String(tb)).getTime() : null;
    if (na !== null && nb !== null) return nb - na;
    const ida = Number(a?.id ?? a?.ad_id ?? a?._id ?? 0);
    const idb = Number(b?.id ?? b?.ad_id ?? b?._id ?? 0);
    return idb - ida;
  };

  // fetch favorites once (best-effort)
  useEffect(() => {
    (async () => {
      try {
        await fetchFavoritesFromApi();
      } catch (e) {
        console.warn('fetchFavoritesFromApi failed in CategoryAdsScreen', e);
      }
    })();
  }, [fetchFavoritesFromApi]);

  // fetchAds supports abort signal and "silent" mode
  const fetchAds = useCallback(
    async (signal, { silent = false } = {}) => {
      // if not silent show loader
      if (!silent) setLoading(true);

      const url = `https://7stars-events.com/api/categories_home/${categoryId}`;

      try {
        const resp = await clientNoAuth.get(url, { signal });
        // try to support different response shapes
        let data = resp?.data;
        if (!Array.isArray(data)) {
          // sometimes API returns { data: [...] } or { ads: [...] }
          data = resp?.data?.data ?? resp?.data?.ads ?? [];
        }
        if (!Array.isArray(data)) data = [];

        // sort for consistent order
        data.sort(sortByCreatedAtDesc);

        setAds(data);
        setError(null);
      } catch (err) {
        // if request was canceled, do nothing
        const isCanceled =
          (axios.isCancel && axios.isCancel(err)) ||
          err?.code === 'ERR_CANCELED' ||
          (err?.message && err.message.toLowerCase().includes('canceled'));

        if (isCanceled) {
          // do not update UI on cancel
          return;
        }

        console.error('fetchAds error', err);
        setError('تعذر جلب الإعلانات');
        Alert.alert('خطأ', 'تعذر جلب الإعلانات من الخادم');
      } finally {
        if (!silent) setLoading(false);
        // always stop refreshing spinner
        setRefreshing(false);
      }
    },
    [categoryId]
  );

  useEffect(() => {
    navigation.setOptions({ headerShown: false });
    const controller = new AbortController();

    const isFirstLoad = ads.length === 0;
    // silent = !isFirstLoad  => show loader on first load, silent on subsequent loads
    fetchAds(controller.signal, { silent: !isFirstLoad });

    return () => {
      try {
        controller.abort();
      } catch (e) {}
    };
    // intentionally not adding `ads` to deps to avoid loop
  }, [categoryId, fetchAds, navigation]);

  // sync ads when favorites change
  useEffect(() => {
    if (!favorites) return;
    setAds((prev) =>
      (prev || []).map((a) => {
        if (!a || (a.id == null && a.ad_id == null && a._id == null)) return a;
        const id = String(a.id ?? a.ad_id ?? a._id);
        return { ...a, is_favorite: favorites.has(id) };
      })
    );
  }, [favorites]);

  const onRefresh = () => {
    setRefreshing(true);
    const controller = new AbortController();
    fetchAds(controller.signal, { silent: false });
  };

  // optimistic toggle favorite
  const onToggleFavorite = async (ad) => {
    if (!ad || (ad.id == null && ad.ad_id == null && ad._id == null)) return;
    const adId = String(ad.id ?? ad.ad_id ?? ad._id);

    setAds((prev) =>
      (prev || []).map((a) => {
        const id = String(a.id ?? a.ad_id ?? a._id ?? Math.random());
        if (id !== adId) return a;
        return { ...a, is_favorite: !a.is_favorite };
      })
    );

    try {
      await toggleFavorite({ id: adId });
    } catch (err) {
      // rollback based on authoritative favorites set
      setAds((prev) =>
        (prev || []).map((a) => {
          const id = String(a.id ?? a.ad_id ?? a._id ?? Math.random());
          return { ...a, is_favorite: (favorites && favorites.has(id)) || false };
        })
      );
    }
  };

  const safeImageUri = (item) => {
    if (!item) return null;
    const first = Array.isArray(item.images) && item.images.length > 0 ? item.images[0] : null;
    if (!first) {
      if (item.image) return item.image.startsWith('http') ? item.image : `${IMAGE_BASE_URL}/${item.image}`;
      return null;
    }
    if (typeof first === 'string') return first.startsWith('http') ? first : `${IMAGE_BASE_URL}/${first}`;
    if (first.path) return first.path.startsWith('http') ? first.path : `${IMAGE_BASE_URL}/${first.path}`;
    if (first.url) return first.url;
    if (first.uri) return first.uri;
    return null;
  };

  // ===== دوال كشف العملة وتهيئة السعر (SYP / USD / EUR) =====
  const detectCurrency = (adObj = {}, priceStr = '') => {
    const possibleFields = [
      adObj?.currency,
      adObj?.currency_code,
      adObj?.price_currency,
      adObj?.currencyCode,
      adObj?.currency_name,
      adObj?.priceCurrency,
    ];

    for (const f of possibleFields) {
      if (!f) continue;
      const v = String(f).trim().toUpperCase();
      if (v.includes('USD') || v === 'USD' || v.includes('$') || v.includes('دولار')) return 'USD';
      if (v.includes('SYP') || v.includes('L.S') || v.includes('ل.س') || v.includes('سورية') || v.includes('س.ل')) return 'SYP';
      if (v.includes('EUR') || v.includes('€')) return 'EUR';
    }

    const s = String(priceStr || '').trim();
    if (s.includes('$') || /USD/i.test(s) || /US\s?DOLLAR/i.test(s) || /دولار/i.test(s)) return 'USD';
    if (s.includes('ل.س') || s.includes('ل س') || /SYP/i.test(s) || /سورية/i.test(s) || /ليرة/i.test(s)) return 'SYP';
    if (s.includes('€') || /EUR/i.test(s)) return 'EUR';

    return null;
  };

  const formatNumberWithCommas = (num, locale = 'en-US', maximumFractionDigits = 0) => {
    try {
      return Intl.NumberFormat(locale, { maximumFractionDigits }).format(num);
    } catch (e) {
      return Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
  };

  const formatPrice = (price, adObj = {}) => {
    if (price === undefined || price === null || price === '') return '';

    const rawStr = String(price);
    const numParsed = Number(rawStr.replace(/[^\d.-]/g, ''));
    const currencyDetected = detectCurrency(adObj, rawStr);

    if (!Number.isFinite(numParsed)) {
      // لا نستطيع تحويل إلى رقم — رجّع النص مع تنظيف خفيف
      return rawStr.replace(/\s+/g, ' ').trim();
    }

    // حسب العملة المكتشفة
    if (currencyDetected === 'USD') {
      try {
        return Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
          numParsed
        );
      } catch (e) {
        return '$' + formatNumberWithCommas(numParsed, 'en-US');
      }
    }

    if (currencyDetected === 'SYP') {
      // Intl قد لا يوفر تنسيق محلي دائمًا لليرة السورية — نعرض العدد مع فواصل + لاحقة "ل.س"
      return formatNumberWithCommas(numParsed, 'en-US') + ' ل.س';
    }

    if (currencyDetected === 'EUR') {
      try {
        return Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(
          numParsed
        );
      } catch (e) {
        return formatNumberWithCommas(numParsed) + ' €';
      }
    }

    // افتراضي: رقم مفصول بدون عملة
    return formatNumberWithCommas(numParsed);
  };

  const renderItem = ({ item }) => {
    const imageUri = safeImageUri(item);
    const idStr = String(item?.id ?? item?.ad_id ?? item?._id ?? Math.random());
    const loadingFav = favLoadingIds && favLoadingIds.has(idStr);

    const favorited = (item.is_favorite || (favorites && favorites.has(idStr)) || isFavorited(item));

    return (
      <TouchableOpacity
        style={styles.adCard}
        activeOpacity={0.88}
        onPress={() => navigation.navigate('AdDetails', { adId: item.id ?? item.ad_id ?? item._id })}
      >
        <View style={styles.imageWrap}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.adImage} />
          ) : (
            <View style={[styles.adImage, styles.placeholder]}>
              <Text style={styles.placeholderText}>لا توجد صورة</Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.favOverlay}
            onPress={() => onToggleFavorite(item)}
            onLongPress={() => navigation.navigate('Favorites')}
            disabled={loadingFav}
          >
            {loadingFav ? (
              <ActivityIndicator size="small" color="#007A3d" />
            ) : (
              <Ionicons name={favorited ? 'heart' : 'heart-outline'} size={24} color={'red'} />
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.adBody}>
          <Text style={styles.adTitle} numberOfLines={1}>{item.title ?? 'بدون عنوان'}</Text>
          <Text style={styles.adPrice}>{formatPrice(item.price, item)}</Text>
          <Text style={styles.adArea} numberOfLines={1}>{item.area?.name_ar ?? ''}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007A3d" />
      </View>
    );
  }

  if (error && !refreshing) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#007A3d" />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>{categoryName}</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={ads}
        keyExtractor={(item, index) => String(item.id ?? item.ad_id ?? item._id ?? index)}
        renderItem={renderItem}
        numColumns={2}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={() => (
          <View style={{ padding: 30 }}>
            <Text style={{ textAlign: 'center', color: '#666' }}>لا توجد إعلانات في هذه الفئة حالياً</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', direction: 'rtl' },
  header: { height: 64, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 40, alignItems: 'center', justifyContent: 'center' },
  screenTitle: { fontSize: 18, fontFamily: 'Cairo-Bold', color: '#0f172a' },

  listContent: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 80 },
  columnWrapper: { justifyContent: 'space-between', marginBottom: 12 },

  adCard: {
    width: (width * 0.46) - 8,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,122,61,0.06)',
    elevation: 2,
    marginBottom: 8,
  },

  imageWrap: { position: 'relative', width: '100%' },
  adImage: { width: '100%', height: width * 0.34, backgroundColor: '#eee' },

  favOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'transparent',
    zIndex: 5,
    padding: 2,
  },

  adBody: { padding: 8 },
  adTitle: { fontFamily: 'Cairo-Bold', fontSize: 14, color: '#0f172a' },
  adPrice: { marginTop: 6, fontFamily: 'Cairo-Bold', color: '#007A3d' },
  adArea: { marginTop: 6, fontFamily: 'Cairo-Regular', color: '#64748b', fontSize: 12 },

  placeholder: { justifyContent: 'center', alignItems: 'center' },
  placeholderText: { color: '#666', fontFamily: 'Cairo-Regular' },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: 'red', fontFamily: 'Cairo-Bold' },
});
