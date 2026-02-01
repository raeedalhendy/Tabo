// src/screens/admin/FeaturedAds.js
import React, { useEffect, useState, useContext } from 'react';
import {
  View, Text, FlatList, Image, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert, RefreshControl,
  Dimensions
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../../Hooks/AuthProvider';

const IMAGE_BASE_URL = 'https://7stars-events.com/storage';
const { width } = Dimensions.get('window');
const numColumns = 2;
const cardMargin = 8;
const cardWidth = (width - 20 - cardMargin * 2 * numColumns) / numColumns;

export default function FeaturedAdsScreen({ navigation }) {
  const { Token } = useContext(AuthContext);

  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    fetchFeatured();
  }, [Token]);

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

  const normalize = (items) => {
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

  const fetchFeatured = async () => {
    setLoading(true);
    try {
      // endpoint public featured (home used /api/featured)
      const resp = await axios.get('https://7stars-events.com/api/featured', {
        headers: {
          Accept: 'application/json',
          ...(Token ? { Authorization: `Bearer ${Token}` } : {})
        }
      });

      if (!resp || !resp.data) throw new Error('تعذر جلب الإعلانات المميزة');

      // response can be paginated or raw array
      let items = [];
      if (Array.isArray(resp.data)) items = resp.data;
      else if (Array.isArray(resp.data.data)) items = resp.data.data;
      else if (Array.isArray(resp.data.ads)) items = resp.data.ads;
      else items = [];

      setAds(normalize(items));
    } catch (err) {
      console.warn('fetchFeatured error', err);
      Alert.alert('خطأ', err.response?.data?.message || err.message || 'فشل جلب الإعلانات المميزة');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchFeatured();
  };

  // Toggle featured with PATCH; if PATCH fails, fallback to POST with _method=PATCH
  const toggleFeatured = async (adId, targetState) => {
    if (togglingId) return;
    setTogglingId(adId);

    const url = `https://7stars-events.com/api/admin/ads/${adId}/featured`;
    const payload = { featured: !!targetState };

    try {
      // try real PATCH first
      await axios.patch(url, payload, {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(Token ? { Authorization: `Bearer ${Token}` } : {})
        }
      });
    } catch (patchErr) {
      console.warn('PATCH failed, trying POST override', patchErr?.message || patchErr);
      try {
        // fallback: send as multipart/form-data with _method override
        const form = new FormData();
        form.append('_method', 'PATCH');
        form.append('featured', targetState ? '1' : '0');

        await axios.post(url, form, {
          headers: {
            Accept: 'application/json',
            'Content-Type': 'multipart/form-data',
            ...(Token ? { Authorization: `Bearer ${Token}` } : {})
          }
        });
      } catch (postErr) {
        console.error('Both PATCH and fallback POST failed', postErr);
        Alert.alert('خطأ', postErr.response?.data?.message || postErr.message || 'فشل تحديث حالة التمييز');
        setTogglingId(null);
        return;
      }
    }

    // if request succeeded: update UI
    setAds(prev => {
      // if we just un-featured (targetState === false) remove from featured-only list
      if (!targetState) {
        return prev.filter(a => a.id !== adId);
      }
      // if we set featured true, update the item if present
      return prev.map(a => a.id === adId ? { ...a, featured: !!targetState } : a);
    });

    Alert.alert('نجاح', targetState ? 'تم تمييز الإعلان كمميز' : 'تم إزالة تمييز الإعلان');
    setTogglingId(null);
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
          onPress={(e) => { e.stopPropagation && e.stopPropagation(); toggleFeatured(item.id, !item.featured); }}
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
      <FlatList
        data={ads}
        renderItem={renderCard}
        keyExtractor={(item) => String(item.id ?? Math.random())}
        numColumns={numColumns}
        columnWrapperStyle={styles.row}
        contentContainerStyle={{ padding: 10 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={{ fontFamily: 'Cairo-Regular', color: '#666' }}>لا توجد إعلانات مميزة حالياً</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', direction: 'rtl',paddingTop: 20  },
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
  }
});
