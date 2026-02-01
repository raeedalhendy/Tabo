// ../screen/Favorites/FavoritesScreen.js
import React, { useContext, useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  Image,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Dimensions,
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../../Hooks/AuthProvider';
import { resolveImageUri } from '../../Hooks/image';

const { width } = Dimensions.get('window');
const HORIZONTAL_PADDING = 24;
const GAP = 12;
const NUM_COLUMNS = 2;
const CARD_WIDTH = Math.floor(
  (width - HORIZONTAL_PADDING - GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS
);

export default function FavoritesScreen({ navigation }) {
  const { Token } = useContext(AuthContext);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchFavorites();
    return () => {
      mountedRef.current = false;
    };
  }, [Token]);

  const normalizeListFromResponse = (resData) => {
    if (!resData) return [];
    if (Array.isArray(resData)) return resData;
    if (Array.isArray(resData.data)) return resData.data;
    if (Array.isArray(resData.favorites)) return resData.favorites;
    if (Array.isArray(resData.results)) return resData.results;
    if (Array.isArray(resData.ads)) return resData.ads;
    if (resData.data && Array.isArray(resData.data.favorites))
      return resData.data.favorites;
    for (const key of Object.keys(resData)) {
      if (Array.isArray(resData[key])) return resData[key];
    }
    return [];
  };

  const fetchFavorites = async () => {
    if (!Token) {
      setFavorites([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const client = axios.create();
      const res = await client.get('https://7stars-events.com/api/favorites', {
        headers: { Authorization: `Bearer ${Token}` },
      });

      const list = normalizeListFromResponse(res.data);

      const mapped = list
        .map((it) => {
          const id =
            it.id ??
            it.ad_id ??
            it.favorite_id ??
            (it.ad && (it.ad.id ?? null)) ??
            null;

          const adObj = it.ad ?? it;

          const title = adObj?.title ?? adObj?.name ?? 'بدون عنوان';

          // صورة مرشّحة
          const imageCandidate =
            Array.isArray(adObj?.images) && adObj.images.length > 0
              ? adObj.images[0]
              : adObj?.first_image ?? adObj?.image ?? null;
          const imageUrl = resolveImageUri(imageCandidate);

          // سعر مرشح — نحاول قراءة الحقول الشائعة
          const priceCandidate =
            adObj?.price ??
            adObj?.price_amount ??
            adObj?.priceValue ??
            adObj?.price?.amount ??
            adObj?.amount ??
            null;

          // اسم المنطقة (نُبقي نفس قواعد البحث اللي قبل)
          const areaName =
            adObj?.area?.name_ar ||
            adObj?.area?.name ||
            adObj?.area_name ||
            adObj?.area_name_ar ||
            '';

          return { raw: it, id, title, imageUrl, price: priceCandidate, areaName, adObj };
        })
        .filter((x) => x.id !== null);

      if (mountedRef.current) setFavorites(mapped);
    } catch (err) {
      console.error('fetchFavorites error:', err?.response ?? err.message ?? err);
      if (err?.response?.status === 401) {
        Alert.alert('غير مصرح', 'الرجاء تسجيل الدخول لعرض المفضلات.');
      } else {
        Alert.alert('خطأ', 'تعذر جلب المفضلات. حاول لاحقاً.');
      }
      if (mountedRef.current) setFavorites([]);
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  const onRefresh = () => {
    if (!Token) return;
    setRefreshing(true);
    fetchFavorites();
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
      // إذا لم نتمكن من تحويله لرقم، أعد النص المنظف
      return rawStr.replace(/\s+/g, ' ').trim();
    }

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

  const handleDelete = async (adId) => {
    try {
      const client = axios.create();

      // تجهيز formData لحذف (Laravel style)
      const formData = new FormData();
      formData.append('_method', 'delete');

      await client.post(
        `https://7stars-events.com/api/favorites/${adId}`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${Token}`,
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      // إزالة من الواجهة
      setFavorites((prev) => prev.filter((item) => item.id !== adId));
    } catch (err) {
      console.error('deleteFavorite error:', err?.response ?? err.message ?? err);
      Alert.alert('خطأ', 'تعذر حذف الإعلان من المفضلة.');
    }
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="heart-outline" size={48} color="#94a3b8" />
        <Text style={styles.emptyText}>
          {Token ? 'لا توجد عناصر في المفضلة حتى الآن.' : 'سجّل الدخول لعرض المفضلات.'}
        </Text>
        {!Token ? (
          <TouchableOpacity
            style={styles.loginBtn}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.loginBtnText}>تسجيل الدخول</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => navigation.push('AdDetails', { adId: item.id })}
      >
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={styles.cardImage} />
        ) : (
          <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
            <Ionicons name="image" size={28} color="#007A3d" />
          </View>
        )}
        <View style={styles.cardBody}>
          <Text numberOfLines={2} style={styles.cardTitle}>
            {item.title}
          </Text>

          {/* اسم المنطقة تحت العنوان بنفس الستايلات السابقة */}
          {item.areaName ? (
            <Text numberOfLines={1} style={styles.cardArea}>
              {item.areaName}
            </Text>
          ) : null}

          {/* السعر بعد التنسيق */}
          {item.price ? (
            <Text style={styles.cardPrice}>{formatPrice(item.price, item.adObj)}</Text>
          ) : null}
        </View>
      </TouchableOpacity>

      {/* زر الحذف */}
      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={() =>
          Alert.alert('تأكيد', 'هل تريد إزالة هذا الإعلان من المفضلة؟', [
            { text: 'إلغاء', style: 'cancel' },
            { text: 'نعم', onPress: () => handleDelete(item.id) },
          ])
        }
      >
        <Ionicons name="trash-outline" size={20} color="red" />
      </TouchableOpacity>
    </View>
  );

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007A3d" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={favorites}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        numColumns={NUM_COLUMNS}
        columnWrapperStyle={styles.columnWrapper}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={
          favorites.length === 0
            ? { flex: 1 }
            : {
                paddingHorizontal: HORIZONTAL_PADDING / 2,
                paddingTop: 12,
                paddingBottom: 24,
              }
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#007A3d']}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fffe', direction: 'rtl' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  columnWrapper: { justifyContent: 'space-between', marginBottom: GAP },
  card: {
    width: CARD_WIDTH,
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,122,61,0.06)',
    elevation: 2,
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: CARD_WIDTH * 0.65,
    resizeMode: 'cover',
    backgroundColor: '#eee',
  },
  cardImagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e6f6ee',
  },
  cardBody: { padding: 10 },
  cardTitle: { fontSize: 14, fontFamily: 'Cairo-Bold', color: '#0f172a', textAlign: 'center' },

  // اسم المنطقة — نفس ستايل adArea في الشاشات الأخرى
  cardArea: {
    marginTop: 6,
    fontFamily: 'Cairo-Regular',
    color: '#64748b',
    fontSize: 12,
    textAlign: 'center',
  },

  cardPrice: {
    marginTop: 6,
    fontSize: 13,
    fontFamily: 'Cairo-Bold',
    color: '#007A3d',
    textAlign: 'center',
  },
  deleteBtn: {
    position: 'absolute',
    top: 8,
    left: 8,
    padding: 6,
    borderRadius: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  loginBtn: {
    marginTop: 16,
    backgroundColor: '#007A3d',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  loginBtnText: { color: '#fff', fontFamily: 'Cairo-Bold' },
});
