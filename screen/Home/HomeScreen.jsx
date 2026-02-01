// screens/HomeScreen.js
import React, { useEffect, useState, useContext, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  Pressable,
  Image,
  ImageBackground,
  Dimensions,
  Alert,
  Animated,
  Platform,
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';

import { AuthContext } from '../../Hooks/AuthProvider';
import { AdsContext } from '../../Hooks/AdsContext';

import AdCard from '../Ad/AdCard';
import FeaturedCard from '../Ad/FeaturedCard';
import MapAdsView from '../Ad/MapAdsView';
import useFavorites from '../Favorites/useFavorites';
import { resolveImageUri } from '../../Hooks/image';

import { getHomeCategories } from '../../Hooks/categoryApi'; // تابع مفصول للفئات

const { width, height } = Dimensions.get('window');
const BASE_URL = 'https://7stars-events.com';

export default function HomeScreen({ navigation }) {
  const [categories, setCategories] = useState([]);
  const [featuredAds, setFeaturedAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [governoratesMap, setGovernoratesMap] = useState({});
  const { Token } = useContext(AuthContext);
  const { ads: contextAds = [], setAds: setContextAds } = useContext(AdsContext);

  const [selectedAd, setSelectedAd] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  // favorites hook
  const { favorites, favLoadingIds, fetchFavoritesFromApi, isFavorited, toggleFavorite } = useFavorites({
    Token,
    setContextAds,
    setFeaturedAds,
    setCategories,
    navigation,
  });

  // image normalization
  const [failedImages, setFailedImages] = useState({});
  const normalizeImageUrl = (path) => {
    if (!path) return null;
    if (typeof path === 'object' && path !== null) {
      if (path.url) return normalizeImageUrl(path.url);
      if (path.path) return normalizeImageUrl(path.path);
      return null;
    }
    let s = String(path).trim();
    s = s.replace(/\\/g, '/');
    s = s.replace(/^"+|"+$/g, '');
    s = s.replace(/^'+|'+$/g, '');
    if (s.startsWith('http://') || s.startsWith('https://')) return encodeURI(s);
    if (s.startsWith('//')) return `https:${s}`;
    if (!s.startsWith('/')) s = `/${s}`;
    return encodeURI(`${BASE_URL}${s}`);
  };

  /* helpers (coords, merge, sorting) */
  const latLngFromAddressString = (str) => {
    if (!str || typeof str !== 'string') return null;
    const regex = /(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)/;
    const m = str.match(regex);
    if (m) return { latitude: parseFloat(m[1]), longitude: parseFloat(m[2]) };
    return null;
  };
  const tryDecodePlusCode = (addressString) => {
    if (!addressString || typeof addressString !== 'string') return null;
    try {
      const olcPkg = require('open-location-code');
      const OpenLocationCode = olcPkg.OpenLocationCode ?? olcPkg;
      if (!OpenLocationCode || typeof OpenLocationCode.decode !== 'function') return null;
      const plusCodeMatch = addressString.match(/[A-Z0-9]{2,}\+[A-Z0-9]{2,}/i);
      if (!plusCodeMatch) return null;
      const decoded = OpenLocationCode.decode(plusCodeMatch[0]);
      return { latitude: decoded.latitudeCenter, longitude: decoded.longitudeCenter };
    } catch (e) {
      return null;
    }
  };
  const getCoordinates = (item) => {
    if (!item) return null;
    const tryParse = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };
    const latCandidates = [item.latitude, item.lat, item.location?.lat, item.coords?.latitude, item.geo?.lat];
    const lngCandidates = [item.longitude, item.lng, item.location?.lng, item.coords?.longitude, item.geo?.lng];
    let lat = null, lng = null;
    for (const c of latCandidates) { const p = tryParse(c); if (p !== null) { lat = p; break; } }
    for (const c of lngCandidates) { const p = tryParse(c); if (p !== null) { lng = p; break; } }
    if (lat !== null && lng !== null) return { latitude: lat, longitude: lng };
    const fromAddr = latLngFromAddressString(item.address); if (fromAddr) return fromAddr;
    const fromPlus = tryDecodePlusCode(item.address); if (fromPlus) return fromPlus;
    return null;
  };
  const sortByCreatedAtDesc = (a, b) => {
    const ta = a?.created_at ? new Date(String(a.created_at)).getTime() : 0;
    const tb = b?.created_at ? new Date(String(b.created_at)).getTime() : 0;
    return tb - ta;
  };

  const mergeUniqueById = (arrA = [], arrB = []) => {
    const map = new Map();
    const pushItem = (item) => {
      if (!item) return;
      const id = item.id ?? item._id ?? null;
      if (id != null) {
        const key = String(id);
        const existing = map.get(key) || {};
        map.set(key, { ...existing, ...item });
      } else {
        const tempKey = `__noid__${Math.random().toString(36).slice(2)}`;
        map.set(tempKey, item);
      }
    };
    (arrA || []).forEach(pushItem);
    (arrB || []).forEach(pushItem);
    const out = Array.from(map.values());
    out.sort(sortByCreatedAtDesc);
    return out;
  };

  /* GET with retries, returns {data, raw, status, headers, error} */
  const sleep = ms => new Promise(res => setTimeout(res, ms));
  const doGetWithRetries = async (url, headers = {}, retries = 3, delay = 1000) => {
    let lastErr = null;
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const resp = await axios.get(url, {
          headers: { Accept: 'application/json, text/*, */*', ...headers },
          timeout: 12000,
          responseType: 'text',
          validateStatus: () => true,
        });
        const contentType = String(resp.headers?.['content-type'] || '').toLowerCase();
        const text = resp.data;
        console.warn(`doGetWithRetries: ${url} status=${resp.status} content-type=${contentType} attempt=${attempt}`);
        if (typeof text === 'string' && text.trim().startsWith('<')) {
          return { data: null, raw: text, status: resp.status, headers: resp.headers };
        }
        if (contentType.includes('application/json') || contentType.includes('text/json')) {
          try {
            const json = JSON.parse(text);
            return { data: json, raw: text, status: resp.status, headers: resp.headers };
          } catch (e) {
            // fallback to generic parse
          }
        }
        try {
          const json = JSON.parse(text);
          return { data: json, raw: text, status: resp.status, headers: resp.headers };
        } catch (e) {
          return { data: null, raw: text, status: resp.status, headers: resp.headers };
        }
      } catch (err) {
        lastErr = err;
        console.warn(`getWithRetries ${url} failed attempt ${attempt}:`, err?.message ?? err);
        if (attempt < retries) await sleep(delay * attempt);
      }
    }
    console.warn(`GET all attempts failed for ${url}:`, lastErr?.message ?? lastErr);
    return { data: null, error: lastErr };
  };

  /* fetch ads for category using categories_home/{id} first */
  const fetchAdsForCategory = async (catId, headers = {}) => {
    if (catId == null) return [];
    const candidates = [
      `${BASE_URL}/api/categories_home/${catId}`,
      `${BASE_URL}/api/category/${catId}/ads`,
      `${BASE_URL}/api/categories/${catId}/ads`,
      `${BASE_URL}/api/ads?category_id=${catId}`,
      `${BASE_URL}/api/ads?category=${catId}`,
    ];

    for (const url of candidates) {
      try {
        const r = await doGetWithRetries(url, headers, 2, 500);
        console.warn('fetchAdsForCategory try', url, 'status:', r.status);
        let arr = null;
        if (Array.isArray(r.data)) arr = r.data;
        else if (Array.isArray(r.data?.ads)) arr = r.data.ads;
        else if (Array.isArray(r.data?.data)) arr = r.data.data;
        else {
          try {
            const parsed = r.raw ? JSON.parse(r.raw) : null;
            if (Array.isArray(parsed)) arr = parsed;
            else if (Array.isArray(parsed?.ads)) arr = parsed.ads;
            else if (Array.isArray(parsed?.data)) arr = parsed.data;
          } catch (e) {}
        }
        if (!arr && r.data && typeof r.data === 'object' && Array.isArray(r.data.ads)) arr = r.data.ads;
        if (!arr && r.raw) {
          try {
            const parsedRaw = JSON.parse(r.raw);
            if (Array.isArray(parsedRaw.ads)) arr = parsedRaw.ads;
            else if (Array.isArray(parsedRaw.data)) arr = parsedRaw.data;
          } catch (e) {}
        }

        if (Array.isArray(arr) && arr.length > 0) {
          console.warn(`fetchAdsForCategory: got ${arr.length} ads from ${url} for category ${catId}`);
          return arr;
        } else {
          console.warn(`fetchAdsForCategory: no ads from ${url} (status ${r.status})`);
        }
      } catch (e) {
        console.warn('fetchAdsForCategory error for', url, e?.message ?? e);
      }
    }
    return [];
  };

  /* fetchData */
  const fetchData = async () => {
    setLoading(true);
    try {
      const tokenFromStorage = await AsyncStorage.getItem('Token');
      const authToken = Token || tokenFromStorage || null;
      const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};

      console.warn('fetchData: authToken present?', !!authToken);

      // load categories
      let cats = [];
      try {
        const categoriesDataFromApi = await getHomeCategories(authToken);
        if (Array.isArray(categoriesDataFromApi)) cats = categoriesDataFromApi;
        else if (categoriesDataFromApi?.data && Array.isArray(categoriesDataFromApi.data)) cats = categoriesDataFromApi.data;
        else cats = Array.isArray(categoriesDataFromApi) ? categoriesDataFromApi : [];
      } catch (e) {
        console.warn('getHomeCategories failed, will try direct endpoint fetch:', e?.message ?? e);
        const catResp = await doGetWithRetries(`${BASE_URL}/api/categories_home`, headers, 3, 1000);
        console.warn('categories_home status:', catResp.status);
        if (Array.isArray(catResp.data)) cats = catResp.data;
        else if (Array.isArray(catResp.data?.data)) cats = catResp.data.data;
        else {
          try {
            const parsed = catResp.raw ? JSON.parse(catResp.raw) : null;
            if (Array.isArray(parsed)) cats = parsed;
            else if (Array.isArray(parsed?.data)) cats = parsed.data;
            else cats = [];
          } catch (errParse) {
            console.warn('categories fallback parse failed:', errParse?.message ?? errParse);
            cats = [];
          }
        }
      }

      cats = Array.isArray(cats) ? cats : [];
      console.warn('fetchData: loaded categories count:', cats.length);

      // for each category, if no ads -> fetch from categories_home/{id}
      let collectedAds = [];
      for (let i = 0; i < cats.length; i++) {
        const cat = cats[i];
        const existingAds = Array.isArray(cat.ads) ? cat.ads : [];
        if (existingAds.length > 0) {
          collectedAds.push(...existingAds);
          console.warn(`category ${cat.id}: has ${existingAds.length} ads embedded`);
          continue;
        }
        const fetched = await fetchAdsForCategory(cat.id, headers);
        if (Array.isArray(fetched) && fetched.length > 0) {
          cat.ads = fetched;
          collectedAds.push(...fetched);
          console.warn(`category ${cat.id}: fetched ${fetched.length} ads from categories_home/${cat.id}`);
        } else {
          cat.ads = [];
          console.warn(`category ${cat.id}: no ads after fetch attempts`);
        }
      }

      // areas_home (optional) — نجيب خريطة المحافظات قبل الإثراء
      const areasResponse = await doGetWithRetries(`${BASE_URL}/api/areas_home`, headers, 3, 1000);
      const areasPayload = areasResponse.data ?? null;
      let areasArray = [];
      if (Array.isArray(areasPayload)) areasArray = areasPayload;
      else if (Array.isArray(areasPayload?.areas)) areasArray = areasPayload.areas;
      else if (Array.isArray(areasResponse.data?.data)) areasArray = areasResponse.data.data;
      else areasArray = [];

      const govMap = {};
      areasArray.forEach(area => {
        const g = area?.governorate ?? null;
        const govId = (g && (g.id !== undefined && g.id !== null)) ? g.id : (area?.governorate_id ?? undefined);
        const govName = (g && (g.name_ar ?? g.name)) ?? null;
        if (govId !== undefined && govId !== null) {
          const key = String(govId);
          if (!govMap[key]) govMap[key] = govName ?? `محافظة ${govId}`;
        }
      });

      // Helper: enrich an ad object with governorate_name if possible (non-destructive)
      const enrichAdWithGovernorate = (ad) => {
        if (!ad || typeof ad !== 'object') return ad;
        // already set
        if (ad.governorate_name) return ad;
        // attempt common locations for governorate id or object
        const tryGetId = () => {
          if (ad.area_home?.governorate?.id) return ad.area_home.governorate.id;
          if (ad.area?.governorate?.id) return ad.area.governorate.id;
          if (ad.area_home?.governorate_id) return ad.area_home.governorate_id;
          if (ad.area?.governorate_id) return ad.area.governorate_id;
          if (ad.governorate_id) return ad.governorate_id;
          if (ad.governorate?.id) return ad.governorate.id;
          // sometimes governorate is stored as a plain id or name
          if (typeof ad.governorate === 'number' || (typeof ad.governorate === 'string' && /^\d+$/.test(ad.governorate))) return Number(ad.governorate);
          return null;
        };

        const gid = tryGetId();
        if (gid !== null && gid !== undefined) {
          const key = String(gid);
          if (govMap[key]) {
            try { ad.governorate_name = govMap[key]; } catch (e) { /* ignore */ }
          }
        } else {
          // fallback: if ad.area or area_home contains nested governorate name
          const nameFromNested = ad.area_home?.governorate?.name_ar ?? ad.area_home?.governorate?.name ?? ad.area?.governorate?.name_ar ?? ad.area?.governorate?.name;
          if (nameFromNested) ad.governorate_name = nameFromNested;
        }
        return ad;
      };

      // enrich category embedded ads and collectedAds
      if (Array.isArray(cats)) {
        cats.forEach(cat => {
          if (Array.isArray(cat.ads) && cat.ads.length > 0) {
            cat.ads = cat.ads.map(enrichAdWithGovernorate);
          }
        });
      }
      if (Array.isArray(collectedAds) && collectedAds.length > 0) {
        collectedAds = collectedAds.map(enrichAdWithGovernorate);
      }

      // now we can set categories (with enriched ads)
      setCategories(cats);
      console.warn('serverAdsFromCategories count:', collectedAds.length);

      // merge into AdsContext so category ads appear first
      if (setContextAds) {
        setContextAds(prev => {
          const merged = mergeUniqueById(collectedAds, prev || []);
          console.warn('setContextAds after categories -> merged length:', merged.length);
          return merged;
        });
      }

      // featured
      const featuredResponse = await doGetWithRetries(`${BASE_URL}/api/featured_home`, headers, 3, 1000);
      let featuredData = [];
      if (Array.isArray(featuredResponse.data)) featuredData = featuredResponse.data;
      else if (Array.isArray(featuredResponse.data?.data)) featuredData = featuredResponse.data.data;
      else {
        try {
          const parsed = featuredResponse.raw ? JSON.parse(featuredResponse.raw) : null;
          if (Array.isArray(parsed)) featuredData = parsed;
          else if (Array.isArray(parsed?.data)) featuredData = parsed.data;
        } catch (e) {}
      }

      // enrich featuredData with governorate names too
      if (Array.isArray(featuredData) && featuredData.length > 0) {
        featuredData = featuredData.map(enrichAdWithGovernorate);
      }
      setFeaturedAds(Array.isArray(featuredData) ? featuredData : []);
      if (setContextAds) setContextAds(prev => mergeUniqueById(prev || [], featuredData || []));

      setGovernoratesMap(govMap);

      await fetchFavoritesFromApi();
    } catch (err) {
      console.error('Fetch data error:', err);
      Alert.alert('خطأ', 'تعذر جلب البيانات من الخادم — تحقق من الاتصال أو من حالة السيرفر');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, [Token]);
  useFocusEffect(useCallback(() => { if (Token) fetchFavoritesFromApi(); }, [Token]));

  const buildAllAds = useCallback(() => {
    const mapById = new Map();
    for (let i = (contextAds?.length || 0) - 1; i >= 0; i--) {
      const a = contextAds[i];
      if (a?.id != null) mapById.set(String(a.id), { ...a, _fromContext: true });
    }
    for (let i = (featuredAds?.length || 0) - 1; i >= 0; i--) {
      const a = featuredAds[i];
      if (a?.id != null) {
        const existing = mapById.get(String(a.id)) ?? {};
        mapById.set(String(a.id), { ...existing, ...a, _featured: true });
      }
    }
    categories.forEach(cat => {
      const ads = Array.isArray(cat.ads) ? cat.ads : [];
      for (let i = (ads.length || 0) - 1; i >= 0; i--) {
        const ad = ads[i];
        if (ad?.id != null) {
          const existing = mapById.get(String(ad.id)) ?? {};
          mapById.set(String(ad.id), { ...(existing ?? {}), ...ad, _featured: !!(existing?._featured) || false });
        }
      }
    });
    const result = Array.from(mapById.values()).slice().sort(sortByCreatedAtDesc);
    console.warn('buildAllAds -> total:', result.length, 'sample ids:', result.slice(0,6).map(a => a?.id ?? a?._id));
    return result;
  }, [categories, featuredAds, contextAds]);

  const onRefresh = () => { setRefreshing(true); fetchData(); };
  const handleMarkerPress = (ad) => { setSelectedAd(ad); setModalVisible(true); };
  const handleListAdPress = (ad) => { if (showMap) { handleMarkerPress(ad); } else navigation.navigate('AdDetails', { adId: ad.id }); };

  const ModalContent = () => {
    if (!selectedAd) return null;
    const imageUri = resolveImageUri(Array.isArray(selectedAd.images) ? selectedAd.images[0] : selectedAd.image);
    return (
      <View style={{ paddingHorizontal: 16 }}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={{ width: '100%', height: width * 0.5, borderRadius: 8 }} />
        ) : (
          <View style={{ width: '100%', height: width * 0.5, backgroundColor: '#eee', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text>لا توجد صورة</Text></View>
        )}
        <View style={{ paddingTop: 10 }}>
          <Text style={{ fontFamily: 'Cairo-Bold', fontSize: 18 }}>{selectedAd.title}</Text>
          <Text style={{ marginTop: 8, color: '#444' }} numberOfLines={4}>{selectedAd.description ?? 'لا يوجد وصف'}</Text>
          <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 14 }}>
            <TouchableOpacity style={{ backgroundColor: '#007A3d', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8 }} onPress={() => { setModalVisible(false); navigation.navigate('AdDetails', { adId: selectedAd.id }); }}>
              <Text style={{ color: '#fff', fontFamily: 'Cairo-Bold' }}>تفاصيل الإعلان</Text>
            </TouchableOpacity>
            <TouchableOpacity style={{ backgroundColor: '#bbb', padding: 8, borderRadius: 8 }} onPress={() => setModalVisible(false)}>
              <Ionicons name="close" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  if (loading && !refreshing) return <View style={styles.center}><ActivityIndicator size="large" color="#007A3d" /></View>;
  // buildAllAds stays sorted by created_at desc; reverse here so "last pushed to array" appears first in UI
  const allAds = buildAllAds().slice().reverse();

  /* Featured Categories UI */
  const FeaturedCategories = () => {
    const renderCat = ({ item }) => {
      const raw = item.imge ?? item.image ?? item.image_url ?? item.cover ?? null;
      const imageUrl = normalizeImageUrl(raw);
      const failed = imageUrl && failedImages[imageUrl];

      const scale = new Animated.Value(1);
      const onPressIn = () => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true, speed: 20, bounciness: 6 }).start();
      const onPressOut = () => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 6 }).start();

      return (
        <Animated.View style={[styles.catCardWrap, { transform: [{ scale }] }]}>
          <TouchableOpacity
            activeOpacity={0.95}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            onPress={() => navigation.navigate('CategoryAds', { categoryId: item.id, categoryName: item.name_ar })}
            style={styles.catTouchable}
          >
            {imageUrl && !failed ? (
              <ImageBackground
                source={{ uri: imageUrl }}
                style={styles.catImageBg}
                imageStyle={styles.catImage}
                resizeMode="cover"
                onError={(e) => {
                  setFailedImages(prev => ({ ...prev, [imageUrl]: true }));
                }}
              >
                <View style={styles.catOverlay} />
                <View style={styles.catTextWrap}>
                  <Text numberOfLines={2} style={styles.catTitle}>{item.name_ar ?? item.name ?? '—'}</Text>
                </View>
              </ImageBackground>
            ) : (
              <View style={[styles.catImageBg, { backgroundColor: '#f3f3f3', alignItems: 'center', justifyContent: 'center' }]}>
                <Ionicons name="image-outline" size={34} color="#bbb" />
                <Text style={[styles.catTitle, { color: '#666', marginTop: 6 }]}>{item.name_ar ?? item.name ?? '—'}</Text>
              </View>
            )}
          </TouchableOpacity>
        </Animated.View>
      );
    };

    return (
      <View style={styles.featuredCatsSection}>
        <View style={styles.featuredHeader}>
          <Text style={styles.featuredHeading}>الفئات</Text>
        </View>
        <FlatList
          data={categories}
          keyExtractor={(item, index) => (item && (item.id ?? item.name_ar) != null ? String(item.id ?? item.name_ar) : `cat-noid-${index}`)}
          renderItem={renderCat}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingLeft: 6, paddingVertical: 8 }}
          ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
        />
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>العقارات</Text>
        <TouchableOpacity style={styles.headerBtn} onPress={() => setShowMap(s => !s)}>
          <Ionicons name={showMap ? 'list' : 'map'} size={22} color="#fff" />
          <Text style={styles.headerBtnText}>{showMap ? 'قائمة' : 'خريطة'}</Text>
        </TouchableOpacity>
      </View>

      {showMap ? (
        <View style={{ flex: 1 }}>
          <MapAdsView ads={allAds} getCoordinates={getCoordinates} onMarkerPress={handleMarkerPress} />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
          <FeaturedCategories />

          <View style={styles.featuredSection}>
            <View style={styles.featuredHeader}>
              <Text style={styles.featuredHeading}>الإعلانات المميزة</Text>
              <TouchableOpacity style={styles.featuredMoreBtn} onPress={() => navigation.navigate('FeaturedAdsHome')}>
                <Text style={styles.featuredMoreText}>عرض المزيد</Text>
                <Ionicons name="arrow-back" size={16} color="#007A3d" style={[{marginRight:6}]}  />
              </TouchableOpacity>
            </View>

            {/* reverse here so last-added shows first */}
            <FlatList
              data={mergeUniqueById(
                      featuredAds || [],
                      (contextAds || []).filter(a => a._featured || a.featured)
                    ).slice().sort(sortByCreatedAtDesc)}
              horizontal
              keyExtractor={(item, index) => (item && (item.id ?? item._id) != null ? String(item.id ?? item._id) : `feat-noid-${index}`)}
              renderItem={({ item }) => (
                <FeaturedCard
                  ad={item}
                  onPress={handleListAdPress}
                  onToggleFavorite={toggleFavorite}
                  isFavorited={isFavorited(item)}
                />
              )}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingLeft: 6 }}
            />

          </View>

          {categories.map((category, catIndex) => {
            const serverAds = Array.isArray(category.ads) ? category.ads : [];
            const contextForCategory = (contextAds || []).filter(a => String(a.category_id) === String(category.id));
            const mergedAds = mergeUniqueById(contextForCategory, serverAds);

            console.warn(`category ${category.id} serverAds:${serverAds.length} contextForCategory:${contextForCategory.length} merged:${mergedAds.length}`);

            return (
              <View key={String(category.id ?? category.name_ar ?? `cat-${catIndex}`)} style={styles.categorySection}>
                <View style={styles.categoryHeader}>
                  <Text style={styles.categoryTitle}>{category.name_ar}</Text>
                  <TouchableOpacity style={styles.MoreBtn} onPress={() => navigation.navigate('CategoryAds', { categoryId: category.id, categoryName: category.name_ar })}>
                    <Ionicons name="arrow-back" size={16} color="#007A3d" />
                    <Text style={styles.moreButtonText}>عرض المزيد</Text>
                  </TouchableOpacity>
                </View>

                {/* show mergedAds reversed so last added appears first, then limit to 4 */}
                {mergedAds.length > 0 ? (
                  <FlatList
                    data={mergedAds.slice(0, 4)}
                    horizontal
                    keyExtractor={(ad, index) => (ad && (ad.id ?? ad._id) != null ? String(ad.id ?? ad._id) : `ad-noid-${index}`)}
                    renderItem={({ item }) => (
                      <AdCard
                        ad={item}
                        onPress={handleListAdPress}
                        onToggleFavorite={toggleFavorite}
                        isFavorited={isFavorited(item)}
                        small
                      />
                    )}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingLeft: 6 }}
                  />
                ) : <Text style={styles.noAdsText}>لا يوجد إعلانات في هذه الفئة بعد</Text>}
              </View>
            );
          })}
        </ScrollView>
      )}

      <Modal visible={modalVisible} animationType="fade" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.backdrop} onPress={() => setModalVisible(false)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <ModalContent />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const CAT_CARD_W = Math.round(width * 0.42);
const CAT_CARD_H = Math.round(CAT_CARD_W * 0.62);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', direction: 'rtl' },
  header: { height: 64, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', elevation: 2 },
  headerTitle: { fontSize: 20, fontFamily: 'Cairo-Bold' },
  headerBtn: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#007A3d', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  headerBtnText: { color: '#fff', fontFamily: 'Cairo-Bold', marginLeft: 6 },

  list: { padding: 15, paddingTop: 16, backgroundColor: '#fff', paddingBottom: 100 },

  featuredCatsSection: { marginBottom: 18 },
  featuredHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  featuredHeading: { fontSize: 16, fontFamily: 'Cairo-Bold' },
  featuredMoreBtn: { flexDirection: 'row', alignItems: 'center' , gap: 8},
  featuredMoreText: { color: '#007A3d', fontFamily: 'Cairo-Bold' },

  catCardWrap: {
    width: CAT_CARD_W,
    height: CAT_CARD_H,
    borderRadius: 12,
    overflow: Platform.OS === 'android' ? 'hidden' : 'visible',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    backgroundColor: '#fff',
  },
  catTouchable: { flex: 1, borderRadius: 12, overflow: 'hidden' },
  catImageBg: { flex: 1, justifyContent: 'flex-end' },
  catImage: { borderRadius: 12 },
  catOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.28)' },
  catTextWrap: { padding: 10,  },
  catTitle: { color: '#fff', fontFamily: 'Cairo-Bold', fontSize: 12, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },

  featuredSection: { marginBottom: 18 },
  featuredMoreBtn: { flexDirection: 'row', alignItems: 'center'  },
  MoreBtn:{flexDirection: 'row-reverse', alignItems: 'center', gap:4},
  categorySection: { marginBottom: 25 },
  categoryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  categoryTitle: { fontSize: 18, fontFamily: 'Cairo-Bold' },
  moreButtonText: { color: '#007A3d', fontFamily: 'Cairo-Bold', marginRight: 6 },

  noAdsText: { fontFamily: 'Cairo-Regular', color: '#555', textAlign: 'center', paddingVertical: 10 },

  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)' },
  modalSheet: { maxHeight: height * 0.72, backgroundColor: '#fff', borderTopLeftRadius: 14, borderTopRightRadius: 14, paddingBottom: 18 },
  modalHandle: { width: 60, height: 6, backgroundColor: '#ddd', borderRadius: 6, alignSelf: 'center', marginVertical: 8 },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
