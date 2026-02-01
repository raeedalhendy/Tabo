// FeaturedAdsScreen.jsx
import React, { useEffect, useState, useContext, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Alert,
  ScrollView,
  RefreshControl
} from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../../Hooks/AuthProvider';
import { AdsContext } from '../../Hooks/AdsContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');
const IMAGE_BASE_URL = 'https://7stars-events.com/storage';

export default function FeaturedAdsScreenHome({ navigation }) {
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const { Token } = useContext(AuthContext);
  const { ads: contextAds = [], setAds: setContextAds } = useContext(AdsContext);

  const getImageUri = (item) => {
    if (!item || !Array.isArray(item.images) || item.images.length === 0) return null;
    const first = item.images[0];
    if (!first) return null;
    if (first.path) return `${IMAGE_BASE_URL}/${first.path}`;
    if (first.url) return first.url;
    if (first.uri) return first.uri;
    if (typeof first === 'string') return first.startsWith('http') ? first : `${IMAGE_BASE_URL}/${first}`;
    return null;
  };

  const fetchFeatured = async () => {
    setLoading(true);
    setError(null);
    try {
      const tokenFromStorage = await AsyncStorage?.getItem?.('Token');
      const authToken = Token || tokenFromStorage || null;
      const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};

      const res = await axios.get('https://7stars-events.com/api/featured', { headers });
      const data = res.data?.data ?? res.data ?? [];
      // flatten in case API returns grouped object
      const list = Array.isArray(data) ? data : [];
      setFeatured(list);

      // optionally merge with context ads (so optimistic ads show up everywhere)
      try {
        const merged = (() => {
          const map = new Map();
          (contextAds || []).forEach(a => { if (a?.id) map.set(String(a.id), a); });
          (list || []).forEach(a => { if (a?.id && !map.has(String(a.id))) map.set(String(a.id), a); });
          return Array.from(map.values());
        })();
        if (setContextAds) setContextAds(merged);
      } catch (e) { /* ignore */ }
    } catch (err) {
      console.error('fetchFeatured error', err);
      setError('تعذر جلب الإعلانات المميزة');
      Alert.alert('خطأ', 'تعذر جلب الإعلانات المميزة');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFeatured();
  }, [Token]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchFeatured();
  };

  const renderItem = ({ item }) => {
    const imageUri = getImageUri(item);
    return (
      <TouchableOpacity style={styles.adCard} activeOpacity={0.85} onPress={() => navigation.navigate('AdDetails', { adId: item.id })}>
        {imageUri ? <Image source={{ uri: imageUri }} style={styles.adImage} /> : <View style={[styles.adImage, styles.placeholder]}><Text style={styles.placeholderText}>لا توجد صورة</Text></View>}
        <View style={styles.adBody}>
          <Text style={styles.adTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.adArea} numberOfLines={1}>{item.area?.name_ar ?? ''}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#007A3d" />
          <Text style={styles.backText}>رجوع</Text>
        </TouchableOpacity>
        <Text style={styles.screenTitle}>الإعلانات المميزة</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#007A3d" /></View>
      ) : error ? (
        <View style={styles.center}><Text style={styles.errorText}>{error}</Text></View>
      ) : (
        <FlatList
          data={featured}
          keyExtractor={(item) => String(item.id ?? Math.random())}
          renderItem={renderItem}
          numColumns={2}
          columnWrapperStyle={{ justifyContent: 'space-between', paddingHorizontal: 12 }}
          contentContainerStyle={{ paddingVertical: 12, paddingBottom: 80 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={() => <Text style={{ textAlign: 'center', color: '#666' }}>لا توجد إعلانات مميزة حالياً</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', direction: 'rtl',paddingLeft: 8, paddingRight: 8,   },
  header: { height: 64, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', },
  backBtn: { flexDirection: 'row', alignItems: 'center' },
  backText: { color: '#007A3d', fontFamily: 'Cairo-SemiBold', marginRight: 6 },
  screenTitle: { fontSize: 18, fontFamily: 'Cairo-Bold', color: '#0f172a' },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: 'red' },

  adCard: { width: (width * 0.46) - 8, marginBottom: 12, borderWidth: 1, borderColor: '#eee', borderRadius: 10, overflow: 'hidden', backgroundColor: '#fff' },
  adImage: { width: '100%', height: width * 0.34, backgroundColor: '#eee' },
  adBody: { padding: 8 },
  adTitle: { fontFamily: 'Cairo-Bold', color: '#0f172a', fontSize: 14 },
  adPrice: { marginTop: 6, fontFamily: 'Cairo-Bold', color: '#007A3d' },

  placeholder: { justifyContent: 'center', alignItems: 'center' },
  placeholderText: { color: '#666' },
    adArea: { marginTop: 6, fontFamily: 'Cairo-Regular', color: '#64748b', fontSize: 12 },

});
