import React, { useEffect, useState, useContext, useRef } from 'react';
import {
  View, Text, FlatList, Image, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert, RefreshControl,
  Dimensions, TextInput, Keyboard
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../../Hooks/AuthProvider';

const IMAGE_BASE_URL = 'https://7stars-events.com/storage';
const { width } = Dimensions.get('window');
const numColumns = 2;
const cardMargin = 8;
const cardWidth = (width - 20 - cardMargin * 2 * numColumns) / numColumns;

export default function AllAdsScreen({ navigation }) {
  const { Token } = useContext(AuthContext);

  const [ads, setAds] = useState([]); // full list (normalized)
  const [displayedAds, setDisplayedAds] = useState([]); // filtered list shown in FlatList
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  // search state
  const [query, setQuery] = useState('');
  const debounceRef = useRef(null);

  useEffect(() => {
    fetchAds();
  }, [Token]);

  // whenever ads change, reset displayedAds (and reapply current query)
  useEffect(() => {
    applyFilter(query, ads);
  }, [ads]);

  const buildImageUrl = (img) => {
    if (!img) return null;
    if (typeof img === 'string') {
      if (img.startsWith('http')) return img;
      return `${IMAGE_BASE_URL}/${img.replace(/^\/+/, '')}`;
    }
    if (img.url && typeof img.url === 'string') {
      return img.url.startsWith('http') ? img.url : `${IMAGE_BASE_URL}/${img.url.replace(/^\/+/, '')}`;
    }
    if (img.path && typeof img.path === 'string') {
      return img.path.startsWith('http') ? img.path : `${IMAGE_BASE_URL}/${img.path.replace(/^\/+/, '')}`;
    }
    return null;
  };

  const normalizeFromAdsArray = (items) => {
    return items.map(it => {
      let images = it.images ?? it.photos ?? it.images_list ?? [];
      if (!Array.isArray(images)) images = [];

      const firstImg = images.length > 0 ? (images[0].path ?? images[0].url ?? images[0]) : null;
      const first = buildImageUrl(firstImg);

      return {
        id: it.id ?? it.ad_id ?? null,
        title: it.title ?? it.name ?? '',
        area_name: it.area?.name_ar ?? it.area_name ?? '',
        price: it.price ?? '',
        featured: Boolean(it.featured ?? it.is_featured ?? it.featured_flag ?? 0),
        image: first,
        raw: it
      };
    });
  };

  const fetchAds = async () => {
    setLoading(true);
    try {
      const resp = await axios.get('https://7stars-events.com/api/ads', {
        headers: {
          Accept: 'application/json',
          ...(Token ? { Authorization: `Bearer ${Token}` } : {})
        }
      });

      if (!resp || resp.status >= 400) throw new Error('تعذر جلب الإعلانات');

      const payload = resp.data;

      let items = [];

      if (Array.isArray(payload) && payload.length > 0 && payload[0]?.ads) {
        payload.forEach(cat => {
          if (Array.isArray(cat.ads)) {
            items.push(...cat.ads);
          }
        });
      } else if (Array.isArray(payload)) {
        items = payload;
      } else if (Array.isArray(payload.data)) {
        items = payload.data;
      } else if (Array.isArray(payload.ads)) {
        items = payload.ads;
      } else {
        items = [];
      }

      const normalized = normalizeFromAdsArray(items);
      setAds(normalized);
      setDisplayedAds(normalized); // initially show all
    } catch (err) {
      console.warn('fetchAds error', err);
      Alert.alert('خطأ', err.response?.data?.message || err.message || 'فشل جلب الإعلانات');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchAds();
  };

  const toggleFeatured = async (adId, targetState, adTitle) => {
    if (togglingId) return;
    setTogglingId(adId);

    try {
      const url = `https://7stars-events.com/api/admin/ads/${adId}/featured`;
      const payload = {
        featured: !!targetState,
        title: adTitle ?? '',
        _method: 'PATCH'
      };

      await axios.post(url, payload, {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(Token ? { Authorization: `Bearer ${Token}` } : {})
        }
      });

      setAds(prev => prev.map(a => a.id === adId ? { ...a, featured: !!targetState } : a));
      setDisplayedAds(prev => prev.map(a => a.id === adId ? { ...a, featured: !!targetState } : a));
      Alert.alert('نجاح', targetState ? 'تم تمييز الإعلان كمميز' : 'تم إزالة التمييز عن الإعلان');
    } catch (err) {
      console.warn('toggleFeatured error', err);
      Alert.alert('خطأ', err.response?.data?.message || err.message || 'فشل تحديث حالة التمييز');
    } finally {
      setTogglingId(null);
    }
  };

  const applyFilter = (q, sourceList = ads) => {
    if (!q || q.trim() === '') {
      setDisplayedAds(sourceList);
      return;
    }
    const lower = q.trim().toLowerCase();
    const filtered = sourceList.filter(item => {
      const t = (item.title ?? '').toString().toLowerCase();
      return t.includes(lower);
    });
    setDisplayedAds(filtered);
  };

  // debounce query updates
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      applyFilter(query);
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  const clearQuery = () => {
    setQuery('');
    Keyboard.dismiss();
    applyFilter('');
  };

  const renderCard = ({ item }) => {
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('AdDetails', { adId: item.id })}
      >
        <TouchableOpacity
          style={styles.starBtn}
          onPress={(e) => {
            if (e && e.stopPropagation) e.stopPropagation();
            toggleFeatured(item.id, !item.featured, item.title);
          }}
          disabled={togglingId === item.id}
        >
          <Ionicons
            name={item.featured ? 'star' : 'star-outline'}
            size={20}
            color={item.featured ? '#ffd700' : '#fff'}
          />
        </TouchableOpacity>

        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.noImage]}>
            <Text style={styles.noImageText}>لا صورة</Text>
          </View>
        )}

        <View style={styles.cardBody}>
          <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.area} numberOfLines={1}>{item.area_name}</Text>
          <Text style={styles.price} numberOfLines={1}>{item.price}</Text>
        </View>

        {togglingId === item.id && (
          <View style={styles.overlay}>
            <ActivityIndicator size="small" color="#007A3d" />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color="#007A3d" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search bar */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={20} style={styles.searchIcon} />
        <TextInput
          placeholder="ابحث بالاسم..."
          placeholderTextColor="#999"
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
          returnKeyType="search"
          onSubmitEditing={() => applyFilter(query)}
          clearButtonMode="never"
        />
        {query ? (
          <TouchableOpacity onPress={clearQuery} style={styles.clearBtn}>
            <Ionicons name="close" size={18} color="#666" />
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={displayedAds}
        renderItem={renderCard}
        keyExtractor={(item) => String(item.id ?? Math.random())}
        numColumns={numColumns}
        columnWrapperStyle={styles.row}
        contentContainerStyle={{ padding: 10 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={{ fontFamily: 'Cairo-Regular', color: '#666' }}>
              لا توجد إعلانات حالياً
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', direction: 'rtl', paddingTop: 20 },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  row: { justifyContent: 'space-between', marginBottom: 12 },
  card: {
    width: cardWidth,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#eee',
    backgroundColor: '#fff',
    position: 'relative',
  },
  image: { width: '100%', height: cardWidth * 0.65, backgroundColor: '#f5f5f5' },
  noImage: { justifyContent: 'center', alignItems: 'center' },
  noImageText: { color: '#999', fontFamily: 'Cairo-Regular' },

  starBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 5,
    backgroundColor: 'rgba(0,0,0,0.38)',
    padding: 6,
    borderRadius: 20,
  },

  cardBody: { padding: 8, minHeight: 70 },
  title: { fontFamily: 'Cairo-Bold', fontSize: 13, color: '#222' },
  area: { fontFamily: 'Cairo-Regular', fontSize: 12, color: '#666', marginTop: 6 },
  price: { fontFamily: 'Cairo-Bold', fontSize: 13, color: '#007A3d', marginTop: 6 },

  empty: { padding: 20, alignItems: 'center' },

  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8
  },

  // search styles
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
    marginBottom: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#eee',
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    height: 42,
  },
  searchIcon: { marginLeft: 6, color: '#666' },
  searchInput: {
    flex: 1,
    fontFamily: 'Cairo-Regular',
    fontSize: 14,
    paddingVertical: 6,
    textAlign: 'right'
  },
  clearBtn: { padding: 6 }
});
