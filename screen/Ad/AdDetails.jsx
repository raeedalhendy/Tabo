// AdDetailsScreen.js
import React, { useContext, useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ActivityIndicator,
  ScrollView,
  Alert,
  FlatList,
  Dimensions,
  Modal,
  TouchableOpacity,
  Linking,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import { AuthContext } from '../../Hooks/AuthProvider';
import AdMapView from '../Ad/AdMapView';
import { Video } from 'expo-av';
import { WebView } from 'react-native-webview';

const IMAGE_BASE_URL = 'https://7stars-events.com/storage';
const { width, height } = Dimensions.get('window');

export default function AdDetailsScreen({ route, navigation }) {
  const { adId } = route.params;
  const [ad, setAd] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { Token } = useContext(AuthContext);
  const flatListRef = useRef(null);

  // video modal state (for direct video files)
  const [videoModalVisible, setVideoModalVisible] = useState(false);
  const [videoUri, setVideoUri] = useState(null);
  const videoRef = useRef(null);

  // web modal state (for social pages / web pages + YouTube embed)
  const [webModalVisible, setWebModalVisible] = useState(false);
  const [webUrl, setWebUrl] = useState(null);
  const [webEmbedHtml, setWebEmbedHtml] = useState(null);

  // recommended
  const [recommended, setRecommended] = useState([]);
  const [recLoading, setRecLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();

    const extractAdFromAny = (data) => {
      if (!data) return null;
      if (data.id && (data.title || data.description || data.user_id || data.price)) return data;
      if (data.ad && (data.ad.id || data.ad.title)) return data.ad;
      if (data.data && data.data.ad) return data.data.ad;
      if (Array.isArray(data.data)) {
        const f = data.data.find(item => item && String(item.id) === String(adId));
        if (f) return f;
        for (const it of data.data) {
          if (it && Array.isArray(it.ads)) {
            const found = it.ads.find(a => String(a.id) === String(adId));
            if (found) return found;
          }
        }
        if (data.data.length > 0 && data.data[0] && (data.data[0].title || data.data[0].description)) return data.data[0];
      }
      if (Array.isArray(data.ads)) {
        const found = data.ads.find(a => String(a.id) === String(adId));
        if (found) return found;
        if (data.ads.length === 1) return data.ads[0];
      }
      if (Array.isArray(data)) {
        const f = data.find(item => item && String(item.id) === String(adId));
        if (f && (f.title || f.description)) return f;
        for (const it of data) {
          if (it && Array.isArray(it.ads)) {
            const found = it.ads.find(a => String(a.id) === String(adId));
            if (found) return found;
          }
        }
        if (data.length > 0 && data[0] && (data[0].title || data[0].description)) return data[0];
      }
      if (data.data && data.data.title) return data.data;
      return null;
    };

    const fetchAd = async () => {
      try {
        if (mounted) setLoading(true);
        const res = await axios.get(`https://7stars-events.com/api/ads_home/${adId}`, {
          signal: controller.signal,
        });

        let adData = extractAdFromAny(res.data) || extractAdFromAny(res.data?.data) || extractAdFromAny(res.data?.ad) || null;

        if (!adData) {
          const r = res.data;
          if (r) {
            if (Array.isArray(r.ads) && r.ads.length > 0) {
              const found = r.ads.find(a => String(a.id) === String(adId));
              adData = found || r.ads[0];
            } else if (Array.isArray(r.data) && r.data.length > 0) {
              for (const c of r.data) {
                if (c && Array.isArray(c.ads)) {
                  const found = c.ads.find(a => String(a.id) === String(adId));
                  if (found) { adData = found; break; }
                }
              }
            }
          }
        }

        if (!adData && res.data && (res.data.title || res.data.description || res.data.user_id || res.data.price)) {
          adData = res.data;
        }

        if (!adData) throw new Error('Could not locate ad in API response');

        const getCoordsFromAd = (obj) => {
          if (!obj) return { lat: undefined, lng: undefined };
          let lat = obj.latitude ?? obj.lat ?? obj.latitud ?? obj.Lat ?? obj.Latitude;
          let lng = obj.longitude ?? obj.lng ?? obj.lon ?? obj.long ?? obj.Lng ?? obj.Longitude;

          if ((!lat || !lng) && obj.location) {
            lat = lat ?? obj.location.latitude ?? obj.location.lat;
            lng = lng ?? obj.location.longitude ?? obj.location.lng ?? obj.location.lon;
            if ((!lat || !lng) && Array.isArray(obj.location.coordinates)) {
              const c = obj.location.coordinates;
              if (c.length >= 2) {
                const maybeLng = Number(c[0]);
                const maybeLat = Number(c[1]);
                if (Number.isFinite(maybeLat) && Number.isFinite(maybeLng)) {
                  lat = lat ?? maybeLat;
                  lng = lng ?? maybeLng;
                }
              }
            }
          }

          if ((!lat || !lng) && Array.isArray(obj.coordinates)) {
            const c = obj.coordinates;
            if (c.length >= 2) {
              const maybeLng = Number(c[0]);
              const maybeLat = Number(c[1]);
              if (Number.isFinite(maybeLat) && Number.isFinite(maybeLng)) {
                lat = lat ?? maybeLat;
                lng = lng ?? maybeLng;
              }
            }
          }

          const parseFromString = (s) => {
            if (!s || typeof s !== 'string') return null;
            const parts = s.split(',').map(p => p.trim());
            if (parts.length >= 2) {
              const a = Number(parts[0]);
              const b = Number(parts[1]);
              if (Number.isFinite(a) && Number.isFinite(b)) return { a, b };
            }
            return null;
          };

          if ((!lat || !lng) && typeof obj.address === 'string') {
            const parsed = parseFromString(obj.address);
            if (parsed) { lat = lat ?? parsed.a; lng = lng ?? parsed.b; }
          }

          if ((!lat || !lng) && typeof obj.coordinates === 'string') {
            const parsed = parseFromString(obj.coordinates);
            if (parsed) { lat = lat ?? parsed.a; lng = lng ?? parsed.b; }
          }

          lat = lat !== undefined && lat !== null ? Number(lat) : undefined;
          lng = lng !== undefined && lng !== null ? Number(lng) : undefined;

          if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
          return { lat: undefined, lng: undefined };
        };

        const { lat, lng } = getCoordsFromAd(adData);
        const adWithCoords = { ...adData, _norm_latitude: lat, _norm_longitude: lng };

        if (mounted) {
          setAd(adWithCoords);
          console.log('Fetched ad object:', adWithCoords);
        }
      } catch (err) {
        if (axios.isCancel?.(err) || err.name === 'CanceledError') return;
        console.error('Fetch ad failed:', err?.response ?? err?.message ?? err);
        const status = err?.response?.status;
        if (status === 403) Alert.alert('غير مسموح', 'هذا الإعلان غير متاح للعرض أو معلق');
        else if (status === 404) Alert.alert('غير موجود', 'لم يتم العثور على الإعلان');
        else Alert.alert('خطأ', 'تعذر تحميل تفاصيل الإعلان');
      } finally {
        if (mounted) setLoading(false);
      }
    };

    if (adId != null) fetchAd();
    else setLoading(false);

    return () => {
      mounted = false;
      try { controller.abort(); } catch (e) { /* ignore */ }
    };
  }, [adId]);

  const resolveImageUri = (image) => {
    if (!image) return null;
    const imagePath = typeof image === 'string' ? image : (image.path ?? image.url ?? null);
    if (!imagePath) return null;
    if (imagePath.startsWith('http')) return imagePath;
    return imagePath.startsWith('/storage')
      ? `${IMAGE_BASE_URL.replace('/storage', '')}${imagePath}`
      : `${IMAGE_BASE_URL}/${imagePath}`;
  };

  const fetchRecommended = async () => {
    setRecLoading(true);
    try {
      const categoryId = ad?.category_id ?? ad?.category?.id ?? ad?.category ?? null;
      let items = [];
      if (categoryId) {
        try {
          const res = await axios.get(`https://7stars-events.com/api/categories_home/${encodeURIComponent(categoryId)}`);
          if (Array.isArray(res.data)) items = res.data.flatMap(x => Array.isArray(x.ads) ? x.ads : []);
          else if (Array.isArray(res.data.data)) items = res.data.data;
          else if (Array.isArray(res.data.ads)) items = res.data.ads;
        } catch (e) { items = []; }
      }
      if (!items || items.length === 0) {
        const resAll = await axios.get('https://7stars-events.com/api/ads_home');
        if (Array.isArray(resAll.data)) {
          const looksLikeCategories = resAll.data.every(it => it && typeof it === 'object' && Array.isArray(it.ads));
          items = looksLikeCategories ? resAll.data.flatMap(cat => cat.ads || []) : resAll.data;
        } else if (Array.isArray(resAll.data.data)) items = resAll.data.data;
        else if (Array.isArray(resAll.data.ads)) items = resAll.data.ads;
      }
      const filteredByCategory = categoryId
        ? items.filter(it => {
            const itCat = it?.category_id ?? it?.category?.id ?? it?.category ?? null;
            return itCat && String(itCat) === String(categoryId);
          })
        : items;

      const candidates = (filteredByCategory.length > 0 ? filteredByCategory : items).filter(it => {
        const id = it.id ?? it.ad_id ?? null;
        return id && String(id) !== String(ad?.id ?? adId);
      });

      if (candidates.length === 0) { setRecommended([]); return; }

      const shuffleArr = (arr) => {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      };
      const shuffled = shuffleArr(candidates);
      const count = Math.min(4, Math.max(3, Math.floor(Math.random() * 2) + 3));
      const sample = shuffled.slice(0, Math.min(count, shuffled.length)).map(it => {
        const imageObj = Array.isArray(it.images) && it.images.length > 0 ? it.images[0] : (it.image ?? null);
        return {
          id: it.id ?? it.ad_id ?? null,
          title: it.title ?? it.name ?? 'بدون عنوان',
          price: it.price ?? '',
          address: it.address ?? (it.area?.name_ar ?? ''),
          imageUrl: resolveImageUri(imageObj)
        };
      });

      setRecommended(sample);
    } catch (err) {
      console.log('fetchRecommended error:', err.response || err);
      setRecommended([]);
    } finally {
      setRecLoading(false);
    }
  };

  useEffect(() => {
    if (!ad) return;
    fetchRecommended();
  }, [ad]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007A3d" />
      </View>
    );
  }
  if (!ad) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>لم يتم العثور على الإعلان</Text>
      </View>
    );
  }

  const images = Array.isArray(ad.images) ? ad.images : [];
  const latToPass = ad._norm_latitude ?? (ad.latitude !== undefined ? Number(ad.latitude) : undefined);
  const lngToPass = ad._norm_longitude ?? (ad.longitude !== undefined ? Number(ad.longitude) : undefined);

  // --- Helpers for media handling ---
  const isDirectVideoUrl = (u) => {
    if (!u || typeof u !== 'string') return false;
    return /\.(mp4|mov|webm|m3u8)(\?.*)?$/i.test(u);
  };

  const isImageUrl = (u) => {
    if (!u || typeof u !== 'string') return false;
    return /\.(jpe?g|png|gif|webp|bmp)(\?.*)?$/i.test(u);
  };

  const isLikelyWebPage = (u) => {
    if (!u || typeof u !== 'string') return false;
    return /^https?:\/\//i.test(u);
  };

  const extractYouTubeId = (url) => {
    if (!url || typeof url !== 'string') return null;
    const patterns = [
      /(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,})/i,
      /(?:youtu\.be\/)([A-Za-z0-9_-]{6,})/i
    ];
    for (const re of patterns) {
      const m = url.match(re);
      if (m && m[1]) return m[1].split('?')[0].split('&')[0];
    }
    try {
      const u = new URL(url);
      const v = u.searchParams.get('v');
      if (v) return v.split('?')[0].split('&')[0];
    } catch (e) {}
    return null;
  };

  const makeYouTubeEmbedHtml = (videoId) => {
    return `
      <!doctype html>
      <html>
        <head>
          <meta name="viewport" content="initial-scale=1.0, maximum-scale=1.0"/>
          <style>body,html{margin:0;padding:0;background:#000;height:100%} .video{position:absolute;top:0;left:0;right:0;bottom:0} iframe{width:100%;height:100%;border:0;}</style>
        </head>
        <body>
          <div class="video">
            <iframe src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&controls=1" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
          </div>
        </body>
      </html>
    `;
  };

  const resolveStorageUrl = (path) => {
    if (!path || typeof path !== 'string') return null;
    if (path.startsWith('http')) return path;
    if (path.startsWith('/storage')) return `${IMAGE_BASE_URL.replace('/storage','')}${path}`;
    if (!path.startsWith('/')) return `${IMAGE_BASE_URL}/${path}`;
    return `${IMAGE_BASE_URL}${path}`;
  };

  const normalizeMediaUrl = (raw) => {
    if (!raw) return null;

    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (!item) continue;
        if (typeof item === 'string') {
          const s = item.trim();
          const maybeFull = s.startsWith('/storage') || s.startsWith('uploads') ? resolveStorageUrl(s) : (s.startsWith('http') ? s : null);
          if (maybeFull) {
            if (isDirectVideoUrl(maybeFull)) return maybeFull;
            if (extractYouTubeId(maybeFull)) return maybeFull;
            if (isLikelyWebPage(maybeFull)) return maybeFull;
            if (!isImageUrl(maybeFull)) return maybeFull;
          }
        } else if (typeof item === 'object') {
          const p = item.path ?? item.url ?? null;
          const resolved = normalizeMediaUrl(p);
          if (resolved) return resolved;
        }
      }
      return null;
    }

    if (typeof raw === 'object') {
      const p = raw.path ?? raw.url ?? raw.link ?? null;
      return normalizeMediaUrl(p);
    }

    if (typeof raw === 'string') {
      const s = raw.trim();
      if (s.startsWith('/storage') || s.startsWith('uploads') || s.match(/^ads\//i)) {
        const full = resolveStorageUrl(s);
        if (isDirectVideoUrl(full)) return full;
        return null;
      }
      if (s.startsWith('http')) {
        if (isImageUrl(s)) return null;
        return s;
      }
      return null;
    }

    return null;
  };

  const openExternal = async (u) => {
    if (!u) return Alert.alert('لا يوجد رابط', 'لا يمكن فتح رابط غير صالح.');
    try {
      const can = await Linking.canOpenURL(u);
      if (can) { await Linking.openURL(u); return true; }
      else { Alert.alert('لا يمكن فتح الرابط', 'الرابط غير صالح أو لا يمكن فتحه على هذا الجهاز.'); return false; }
    } catch (e) { console.warn('openExternal error', e); Alert.alert('خطأ', 'تعذّر فتح الرابط الخارجي.'); return false; }
  };

  // new: open inside app (WebView) or embed; do NOT force open external app for social links
  const openInApp = async (url) => {
    if (!url) return false;
    const ytId = extractYouTubeId(url);
    if (ytId) {
      setWebEmbedHtml(makeYouTubeEmbedHtml(ytId));
      setWebUrl(null);
      setWebModalVisible(true);
      return true;
    }
    // for other pages (facebook/instagram/telegram) open WebView inside app
    if (isLikelyWebPage(url)) {
      setWebUrl(url);
      setWebEmbedHtml(null);
      setWebModalVisible(true);
      return true;
    }
    return false;
  };

  // open media intelligently: direct video => in-app player, youtube => embed, social pages => webview in-app
  const openMedia = async (rawUrl) => {
    if (!rawUrl) {
      Alert.alert('لا يوجد رابط تشغيل', 'لا يوجد رابط صالح لتشغيل الوسائط.');
      return;
    }

    const normalized = normalizeMediaUrl(rawUrl) || rawUrl;
    const url = typeof normalized === 'string' ? normalized : String(normalized ?? '');

    if (isDirectVideoUrl(url)) {
      setVideoUri(url);
      setVideoModalVisible(true);
      return;
    }

    const ytId = extractYouTubeId(url);
    if (ytId) {
      setWebEmbedHtml(makeYouTubeEmbedHtml(ytId));
      setWebUrl(null);
      setWebModalVisible(true);
      return;
    }

    // open everything in-app via WebView when possible (facebook/instagram/telegram/vimeo/dailymotion etc.)
    if (/facebook\.com|fb\.me|instagram\.com|t\.me|telegram\.me|vimeo\.com|dailymotion\.com|^https?:\/\//i.test(url)) {
      const openedInApp = await openInApp(url);
      if (!openedInApp) {
        // fallback to external if WebView couldn't handle it
        openExternal(url);
      }
      return;
    }

    // fallback
    openExternal(url);
  };

  const parsePriceAndCurrency = (raw) => {
    if (raw === undefined || raw === null) return { amount: null, currency: null, rawString: '' };
    const s = String(raw).trim();
    if (/\$/.test(s)) {
      const m = s.match(/([\d\.,]+)/);
      const num = m ? parseFloat(m[1].replace(/,/g, '')) : NaN;
      return { amount: Number.isFinite(num) ? num : null, currency: 'USD', rawString: s };
    }
    if (/USD/i.test(s)) {
      const m = s.match(/([\d\.,]+)/);
      const num = m ? parseFloat(m[1].replace(/,/g, '')) : NaN;
      return { amount: Number.isFinite(num) ? num : null, currency: 'USD', rawString: s };
    }
    if (/SYP|ل\.?س|ليره|ليرة|ل س|ل\. س/i.test(s)) {
      const m = s.match(/([\d\.,]+)/);
      const num = m ? parseFloat(m[1].replace(/,/g, '')) : NaN;
      return { amount: Number.isFinite(num) ? num : null, currency: 'SYP', rawString: s };
    }
    const m = s.match(/^-?[\d\.,]+/);
    if (m) {
      const num = parseFloat(m[0].replace(/,/g, ''));
      return { amount: Number.isFinite(num) ? num : null, currency: null, rawString: s };
    }
    return { amount: null, currency: null, rawString: s };
  };

  const formatPriceDisplay = (priceRaw) => {
    const { amount, currency, rawString } = parsePriceAndCurrency(priceRaw);
    if (amount === null) return rawString;
    const withoutDecimals = Number.isInteger(amount);
    const formattedNumber = withoutDecimals
      ? Math.round(amount).toLocaleString('en-US')
      : amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    if (currency === 'USD') return `$${formattedNumber}`;
    const syFormatted = Math.round(amount).toLocaleString('en-US');
    return `${syFormatted} ل.س`;
  };

  const mediaUrl = normalizeMediaUrl(ad?.url ?? ad?.video ?? ad?.link ?? ad?.youtube ?? ad?.video_url ?? ad?.videoUrl ?? null);

  const contactNumber = ad.contact_info ?? null;
  const makeCall = () => {
    if (!contactNumber || String(contactNumber).trim() === '') {
      Alert.alert('لا يوجد رقم', 'لا يتوفر رقم اتصال من الخادم لعرضه.');
      return;
    }
    const tel = Platform.OS === 'android' ? `tel:${contactNumber}` : `telprompt:${contactNumber}`;
    Linking.openURL(tel).catch(() => {
      Alert.alert('خطأ', 'تعذّر فتح تطبيق الهاتف على هذا الجهاز.');
    });
  };

  const renderModalImage = ({ item, index }) => {
    const imagePath = typeof item === 'string' ? item : item.path;
    const uri = imagePath?.startsWith('/storage')
      ? `${IMAGE_BASE_URL.replace('/storage', '')}${imagePath}`
      : `${IMAGE_BASE_URL}/${imagePath}`;
    return (
      <View style={styles.modalImageContainer}>
        <Image source={{ uri }} style={styles.modalImage} />
      </View>
    );
  };

  const renderImage = ({ item, index }) => {
    const imagePath = typeof item === 'string' ? item : item.path;
    const uri = imagePath?.startsWith('/storage')
      ? `${IMAGE_BASE_URL.replace('/storage', '')}${imagePath}`
      : `${IMAGE_BASE_URL}/${imagePath}`;
    return (
      <TouchableOpacity
        style={styles.imageWrapper}
        onPress={() => {
          setActiveIndex(index);
          setModalVisible(true);
          setTimeout(() => {
            flatListRef.current?.scrollToIndex({ index, animated: false });
          }, 50);
        }}
      >
        <Image source={{ uri }} style={styles.carouselImage} />
        <View style={styles.imageOverlay}>
          <Ionicons name="expand-outline" size={20} color="#fff" />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f8fffe' }}>
      {/* Video modal for direct files */}
      <Modal visible={videoModalVisible} animationType="slide" onRequestClose={() => {
        setVideoModalVisible(false);
        try { videoRef.current?.pauseAsync?.(); } catch(e){}
      }}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          <StatusBar barStyle="light-content" />
          <View style={{ position: 'absolute', top: 40, right: 20, zIndex: 20 }}>
            <TouchableOpacity onPress={() => { setVideoModalVisible(false); try { videoRef.current?.pauseAsync?.(); } catch(e){} }} style={{ backgroundColor: 'rgba(255,255,255,0.12)', padding: 10, borderRadius: 30 }}>
              <Ionicons name="close" size={26} color="#fff" />
            </TouchableOpacity>
          </View>
          {videoUri ? (
            <Video
              ref={videoRef}
              source={{ uri: videoUri }}
              style={{ width: width, height: height }}
              useNativeControls
              resizeMode="contain"
              shouldPlay
              isLooping={false}
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff' }}>لا يوجد فيديو للعرض</Text>
            </View>
          )}
        </View>
      </Modal>

      {/* Web modal for social pages / webpages and YouTube embed */}
      <Modal visible={webModalVisible} animationType="slide" onRequestClose={() => { setWebModalVisible(false); setWebUrl(null); setWebEmbedHtml(null); }}>
        <View style={{ flex: 1 }}>
          <StatusBar barStyle="dark-content" />
          <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderBottomWidth: 1, borderColor: '#eee' }}>
            <TouchableOpacity onPress={() => { setWebModalVisible(false); setWebUrl(null); setWebEmbedHtml(null); }}>
              <Ionicons name="close" size={28} color="#111" />
            </TouchableOpacity>
            <Text numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontFamily: 'Cairo-Bold' }}>{webUrl ?? (webEmbedHtml ? 'YouTube' : '')}</Text>
            <View style={{ width: 32 }} />
          </View>

          {webEmbedHtml ? (
            <WebView
              originWhitelist={['*']}
              source={{ html: webEmbedHtml }}
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              onError={(e) => {
                console.warn('WebView embed error', e.nativeEvent);
                setTimeout(() => {
                  setWebModalVisible(false);
                  if (mediaUrl) openExternal(mediaUrl);
                }, 300);
              }}
              style={{ flex: 1, backgroundColor: '#000' }}
            />
          ) : webUrl ? (
            <WebView
              source={{ uri: webUrl }}
              startInLoadingState
              onError={(syntheticEvent) => {
                const { nativeEvent } = syntheticEvent;
                console.warn('WebView error: ', nativeEvent);
                setTimeout(() => {
                  setWebModalVisible(false);
                  openExternal(webUrl);
                }, 400);
              }}
              onHttpError={(syntheticEvent) => {
                console.warn('WebView http error', syntheticEvent.nativeEvent);
              }}
              style={{ flex: 1 }}
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Text>لا يوجد رابط للعرض</Text>
            </View>
          )}
        </View>
      </Modal>

      {/* Modal for image preview */}
      <Modal visible={modalVisible} transparent={true} animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackground}>
          <View style={styles.modalHeader}>
            <TouchableOpacity style={styles.closeButton} onPress={() => setModalVisible(false)}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.imageCounter}>{activeIndex + 1} / {images.length}</Text>
          </View>

          <FlatList
            ref={flatListRef}
            data={images}
            horizontal
            pagingEnabled
            initialScrollIndex={activeIndex}
            onMomentumScrollEnd={(event) => {
              const newIndex = Math.round(event.nativeEvent.contentOffset.x / width);
              setActiveIndex(newIndex);
            }}
            getItemLayout={(data, i) => ({
              length: width,
              offset: width * i,
              index: i
            })}
            keyExtractor={(img, idx) => img.id?.toString() ?? idx.toString()}
            renderItem={renderModalImage}
            showsHorizontalScrollIndicator={false}
          />

          {images.length > 1 && (
            <View style={styles.dotsContainer}>
              {images.map((_, index) => (
                <TouchableOpacity
                  key={index}
                  style={[styles.dot, index === activeIndex && styles.activeDot]}
                  onPress={() => {
                    setActiveIndex(index);
                    flatListRef.current?.scrollToIndex({ index, animated: true });
                  }}
                />
              ))}
            </View>
          )}
        </View>
      </Modal>

      {/* Main content */}
      <ScrollView contentContainerStyle={styles.container}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          disabled={loading}
        >
          <Ionicons name="arrow-back" size={24} color="#007A3d" />
          <Text style={styles.backText}>رجوع</Text>
        </TouchableOpacity>

        {images.length > 0 && (
          <FlatList
            data={images}
            keyExtractor={(img, idx) => img.id?.toString() ?? idx.toString()}
            renderItem={renderImage}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.carousel}
          />
        )}
        <Text style={styles.title}>{ad.title}</Text>

        {/* URL / Video preview area */}
        {(mediaUrl || ad.url) ? (
          <View style={{ marginBottom: 18 }}>
            <Text style={[styles.detailLabel, { marginBottom: 8 }]}>
              <Ionicons name="play-circle-outline" size={16} color="#007A3d" /> رابط/فيديو
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.videoPreview}
              onPress={() => openMedia(mediaUrl ?? ad.url)}
            >
              <View style={styles.videoThumb}>
                <Ionicons name="play" size={36} color="#fff" />
              </View>
              <View style={styles.videoMeta}>
                {/* تم إخفاء الرابط الفعلي — نعرض رسالة عامة */}
                <Text numberOfLines={1} style={{ fontFamily: 'Cairo-Bold', color: '#0f172a' }}>
                  اضغط للتشغيل
                </Text>
                <Text style={{ marginTop: 6, color: '#64748b', fontFamily: 'Cairo-SemiBold' }}>
                  سيتم فتح المشغل داخل التطبيق
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        ) : null}

        <Text style={styles.price}>
          السعر: {formatPriceDisplay(ad.price)}
        </Text>

        <View style={styles.infoRow}>
          <View style={[{ flexDirection: 'row', justifyContent: 'space-around' }]}>
            <View style={styles.infoBox}>
              <Ionicons name="bed-outline" size={20} color="#007A3d" />
              <Text style={styles.infoValue}>الغرف</Text>
              <Text style={styles.infoLabel}>{ad.rooms}</Text>
            </View>
            <View style={styles.infoBox}>
              <Ionicons name="resize-outline" size={20} color="#007A3d" />
              <Text style={styles.infoValue}>المساحة</Text>
              <Text style={styles.infoLabel}>{ad.space} م²</Text>
            </View>
            <View style={styles.infoBox}>
              <Ionicons name="layers-outline" size={20} color="#007A3d" />
              <Text style={styles.infoValue}>الطابق</Text>
              <Text style={styles.infoLabel}>{ad.floor}</Text>
            </View>
          </View>
        </View>

        

        <View style={[{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 20 }]}>
          {ad.bearings && (
            <View style={styles.detailGroup}>
              <Text style={styles.detailLabel}>
                <Ionicons name="compass-outline" size={16} color="#007A3d" /> الاتجاه
              </Text>
              <Text style={styles.detailValue}>{ad.bearings}</Text>
            </View>
          )}

          {ad.area?.name_ar && (
            <View style={styles.detailGroup}>
              <Text style={styles.detailLabel}>
                <Ionicons name="location-outline" size={16} color="#007A3d" /> المنطقة
              </Text>
              <Text style={styles.detailValue}>{ad.area.name_ar}</Text>
            </View>
          )}

          {ad.Taboo && (
            <View style={styles.detailGroup}>
              <Text style={styles.detailLabel}>
                <Ionicons name="document-outline" size={16} color="#007A3d" /> حالة السند
              </Text>
              <Text style={styles.detailValue}>{ad.Taboo}</Text>
            </View>
          )}
        </View>

        <View style={styles.descriptionBox}>
          <Text style={styles.detailLabel}>
            <Ionicons name="document-text-outline" size={16} color="#007A3d" /> الوصف
          </Text>
          <Text style={styles.description}>{ad.description}</Text>
        </View>

        <View style={[{ marginTop: 30 }]}>
          <AdMapView
            address={ad.address}
            latitude={latToPass}
            longitude={lngToPass}
            mapHeight={300}
          />
        </View>

        <View style={{ marginTop: 20 }}>
          <Text style={styles.recSectionTitle}>عقارات مقترحة</Text>

          {recLoading ? (
            <ActivityIndicator size="small" color="#007A3d" style={{ marginVertical: 10 }} />
          ) : (
            recommended.length === 0 ? (
              <Text style={{ textAlign: 'center', color: '#64748b', marginVertical: 10 }}>لا توجد اقتراحات حالياً</Text>
            ) : (
              <FlatList
                data={recommended}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.recCard}
                    activeOpacity={0.8}
                    onPress={() => { navigation.push('AdDetails', { adId: item.id }); }}
                  >
                    {item.imageUrl ? (
                      <Image source={{ uri: item.imageUrl }} style={styles.recImage} />
                    ) : (
                      <View style={[styles.recImage, { backgroundColor: '#e6f6ee', alignItems: 'center', justifyContent: 'center' }]}>
                        <Ionicons name="home" size={28} color="#007A3d" />
                      </View>
                    )}
                    <View style={styles.recBody}>
                      <Text style={styles.recTitleText} numberOfLines={1}>{item.title}</Text>
                      {item.price ? <Text style={styles.recPrice}>{Number(item.price) ? Number(item.price).toLocaleString() + ' ل.س' : item.price}</Text> : null}
                    </View>
                  </TouchableOpacity>
                )}
              />
            )
          )}
        </View>
      </ScrollView>

      <TouchableOpacity style={styles.callButton} onPress={makeCall}>
        <Ionicons name="call" size={20} color="#fff" />
        <Text style={styles.callButtonText}>اتصل على {ad.contact_info}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingLeft: 8, paddingRight: 8, direction: 'rtl', paddingBottom: 100, backgroundColor: '#fff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fffe' },
  errorText: { fontFamily: 'Cairo-Bold', color: '#e74c3c', fontSize: 16 },
  carousel: { marginBottom: 20 },
  imageWrapper: { position: 'relative', marginRight: 12 },
  carouselImage: { width: width * 0.90, height: width * 0.70, borderRadius: 15, backgroundColor: '#eee' },
  imageOverlay: { position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(0, 122, 61, 0.8)', borderRadius: 20, padding: 8 },

  title: { fontSize: 22, fontFamily: 'Cairo-Bold', color: '#1e293b', marginBottom: 10 },
  price: { fontSize: 20, fontFamily: 'Cairo-Bold', color: '#007A3d', marginBottom: 20 },

  infoRow: { marginBottom: 20 },
  infoBox: { backgroundColor: '#ffffff', padding: 15, borderRadius: 12, alignItems: 'center', width: '30%', borderWidth: 1, borderColor: 'rgba(0, 122, 61, 0.3)' },
  infoLabel: { fontSize: 14, fontFamily: 'Cairo-SemiBold', color: '#64748b', marginTop: 5 },
  infoValue: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#007A3d', marginTop: 2 },

  detailGroup: { marginBottom: 15, backgroundColor: '#ffffff', padding: 15, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0, 122, 61, 0.3)' },
  detailLabel: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#007A3d', marginBottom: 5 },
  detailValue: { fontSize: 14, fontFamily: 'Cairo-SemiBold', color: '#64748b' },

  descriptionBox: { marginTop: 10, padding: 20, backgroundColor: '#ffffff', borderRadius: 15, borderWidth: 1, borderColor: 'rgba(0, 122, 61, 0.3)' },
  description: { fontSize: 15, fontFamily: 'Cairo-SemiBold', color: '#475569', lineHeight: 24 },

  callButton: { position: 'absolute', bottom: 0, width: '100%', backgroundColor: '#007A3d', paddingVertical: 18, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 10 },
  callButtonText: { color: '#fff', fontFamily: 'Cairo-Bold', fontSize: 16, marginRight: 8 },

  modalBackground: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
  modalHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingTop: 50, paddingHorizontal: 20, paddingBottom: 20 },
  closeButton: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 25, width: 50, height: 50, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  imageCounter: { color: '#fff', fontFamily: 'Cairo-Bold', fontSize: 16, backgroundColor: 'rgba(0, 122, 61, 0.8)', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20 },
  modalImageContainer: { width: width, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  modalImage: { width: width - 40, height: height * 0.6, borderRadius: 15, resizeMode: 'contain' },

  dotsContainer: { flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.4)', marginHorizontal: 4 },
  activeDot: { backgroundColor: '#007A3d', width: 12, height: 12, borderRadius: 6, shadowColor: '#007A3d', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.8, shadowRadius: 4, elevation: 5 },

  recSectionTitle: { fontSize: 18, fontFamily: 'Cairo-Bold', color: '#0f172a', marginBottom: 10 },
  recCard: { width: 250, marginRight: 12, borderRadius: 12, overflow: 'hidden', backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(0,122,61,0.08)', elevation: 3 },
  recImage: { width: '100%', height: 170, resizeMode: 'cover', backgroundColor: '#eee' },
  recBody: { padding: 10 },
  recTitleText: { fontSize: 14, fontFamily: 'Cairo-Bold', color: '#0f172a' },
  recPrice: { marginTop: 6, fontSize: 13, fontFamily: 'Cairo-Bold', color: '#007A3d' },
  recAddress: { marginTop: 4, fontSize: 12, fontFamily: 'Cairo-SemiBold', color: '#64748b' },

  backButton: { flexDirection: 'row', alignItems: 'center', paddingBottom:10, paddingTop:20 },
  backText: { fontSize: 16, color: '#007A3d', fontFamily: 'Cairo-SemiBold', marginRight: 5 },

  videoPreview: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: 'rgba(0,122,61,0.08)' },
  videoThumb: { width: 90, height: 70, borderRadius: 8, backgroundColor: 'rgba(0,122,61,0.8)', alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  videoMeta: { flex: 1 }
});
