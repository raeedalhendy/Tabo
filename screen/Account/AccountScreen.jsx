// screens/AccountScreen.js
import React, { useEffect, useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  FlatList,
  Image,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../../Hooks/AuthProvider';

import { fetchWithRetries, getTokenFromStorage } from '../../api'; // <-- adjust path as needed

const { width } = Dimensions.get('window');
const IMAGE_BASE_URL = 'https://7stars-events.com/storage/';

export default function AccountScreen({ navigation }) {
  const { logout, isSuperAdmin } = useContext(AuthContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ads, setAds] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');

  // holds ids currently being marked as sold (for showing spinner / disabling)
  const [sellingIds, setSellingIds] = useState([]);

  useEffect(() => {
    let mounted = true;

    const fetchMyAds = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await getTokenFromStorage();
        const data = await fetchWithRetries('/api/my-ads', { method: 'GET', token, timeout: 2000, retries: 2, backoff: 600 });

        // normalise response — could be array or { data: [...] } or { ads: [...] }
        let list = [];
        if (Array.isArray(data)) list = data;
        else if (Array.isArray(data.data)) list = data.data;
        else if (Array.isArray(data.ads)) list = data.ads;
        else if (Array.isArray(data.results)) list = data.results;
        else if (data && typeof data === 'object') {
          // try top-level values
          for (const k of Object.keys(data)) {
            if (Array.isArray(data[k])) { list = data[k]; break; }
          }
        }

        if (mounted) {
          setAds(list);
        }
      } catch (err) {
        console.error('Fetch my ads error:', err);
        setError('تعذر جلب إعلاناتي');
        // show friendlier message
        Alert.alert('خطأ', err.message?.includes('non-JSON') ? 'الخادم لم يرجع بيانات صحيحة. حاول لاحقاً.' : 'تعذر جلب إعلاناتك. تأكد من اتصال الإنترنت.');
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchMyAds();

    return () => { mounted = false; };
  }, []);

  const handleLogout = async () => {
    Alert.alert(
      'تسجيل الخروج',
      'هل أنت متأكد من أنك تريد تسجيل الخروج؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'تسجيل الخروج',
          style: 'destructive',
          onPress: async () => {
            try {
              // clear token stored locally
              await getTokenFromStorage(); // (optional) ensure we read before removing
              // remove token
              await AsyncStorage.removeItem?.('Token');
            } catch (err) {
              // ignore
            }
            logout();
            navigation.replace('Main');
          },
        },
      ],
      { cancelable: true }
    );
  };

  const formatPrice = (price) => {
    const num = Number(price);
    if (isNaN(num)) return price ?? '';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  const markAdAsSold = async (ad) => {
    if (!ad || !ad.id) return;
    Alert.alert(
      'تأكيد',
      'هل أنت متأكد أن هذا الإعلان تم بيعه؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'نعم، تم البيع',
          onPress: async () => {
            try {
              setSellingIds(prev => [...prev, ad.id]);
              const token = await getTokenFromStorage();
              // use fetchWithRetries to POST
              await fetchWithRetries(`/api/ads/${encodeURIComponent(String(ad.id))}/sold`, { method: 'POST', token, timeout: 10000, retries: 1, backoff: 300 });
              setAds(prev => prev.map(a => (a.id === ad.id ? { ...a, status: 'sold' } : a)));
              Alert.alert('تم', 'تم وسم الإعلان كمبيع.');
            } catch (err) {
              console.error('Error marking ad sold:', err);
              Alert.alert('خطأ', 'تعذر تعديل حالة الإعلان. حاول لاحقًا.');
            } finally {
              setSellingIds(prev => prev.filter(id => id !== ad.id));
            }
          },
          style: 'destructive'
        }
      ],
      { cancelable: true }
    );
  };

  const renderAdItem = ({ item }) => {
    const imagePath = Array.isArray(item.images) && item.images.length > 0
      ? item.images[0].path
      : null;
    const imageUri = imagePath ? `${IMAGE_BASE_URL}${imagePath}` : (item.image ? item.image : null);

    const isSelling = sellingIds.includes(item.id);
    const isSold = String(item.status ?? '').toLowerCase() === 'sold';

    return (
      <TouchableOpacity
        style={styles.adCard}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('AdDetails', { adId: item.id })}
      >
        <View style={{ width: width * 0.3 }}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.adImage} />
          ) : (
            <View style={[styles.adImage, styles.placeholder]}>
              <Text style={styles.placeholderText}>لا توجد صورة</Text>
            </View>
          )}

          <View style={styles.soldWrapper}>
            {isSold ? (
              <View style={styles.soldBadge}>
                <Ionicons name="checkmark-done" size={14} color="#fff" />
                <Text style={styles.soldBadgeText}>تم البيع</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.soldButton}
                activeOpacity={0.8}
                onPress={() => markAdAsSold(item)}
                disabled={isSelling}
              >
                {isSelling ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.soldButtonText}>تم البيع؟</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.adInfo}>
          <Text style={styles.adTitle} numberOfLines={1}>{item.title ?? 'بدون عنوان'}</Text>
          <Text style={styles.adPrice}>{formatPrice(item.price)}</Text>
          <Text style={styles.adArea}>{item.area?.name_ar ?? ''}</Text>
          <TouchableOpacity
            style={styles.editButtonCenter}
            onPress={() => navigation.navigate('EditAd', { adId: item.id })}
          >
            <Ionicons name="pencil-outline" size={20} color="#007A3d" />
            <Text style={styles.editText}>تعديل</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const filteredAds = Array.isArray(ads) ? ads.filter(ad => (ad.status ?? 'pending') === statusFilter) : [];

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007A3d" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {isSuperAdmin && (
            <TouchableOpacity
              style={[{paddingLeft:16}]}
              onPress={() => navigation.navigate('AdminPanel')}
            >
              <Ionicons name="settings-outline" size={30} color="#007A3d" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity onPress={handleLogout} style={[{paddingRight:16}]}>
          <Ionicons name="log-out-outline" size={30} color="#ff4757" />
        </TouchableOpacity>
      </View>

      <Text style={styles.headerTitle}>إعلاناتي</Text>

      <View style={styles.tabsContainer}>
        {['pending', 'active', 'sold'].map(status => (
          <TouchableOpacity
            key={status}
            style={[styles.tab, statusFilter === status && styles.activeTab]}
            onPress={() => setStatusFilter(status)}
          >
            <Text style={[styles.tabText, statusFilter === status && styles.activeTabText]}>
              {status === 'pending' ? 'معلقة' : status === 'active' ? 'نشطة' : 'مباعة'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : (
        <FlatList
          data={filteredAds}
          keyExtractor={item => String(item.id ?? item._id ?? Math.random())}
          renderItem={renderAdItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<Text style={styles.emptyText}>لا توجد إعلانات في هذه الحالة</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // ... same styles as your original file (omitted here for brevity)
  container: { flex: 1, backgroundColor: '#fff', paddingLeft: 8, paddingRight: 8,  direction: 'rtl' },
  headerContainer: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  headerTitle: { fontSize: 20, fontFamily: 'Cairo-Bold', color: '#333', textAlign: 'center', marginBottom: 15 },
  logoutButton: { flexDirection: 'row-reverse', alignItems: 'center' },
  logoutText: { color: '#dc3545', fontFamily: 'Cairo-Bold', marginRight: 6, fontSize: 14 },
  tabsContainer: { flexDirection: 'row-reverse', justifyContent: 'space-around', marginBottom: 15 },
  tab: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#f0f0f0' },
  activeTab: { backgroundColor: '#007A3d' },
  tabText: { fontFamily: 'Cairo-Bold', fontSize: 14, color: '#555' },
  activeTabText: { color: '#fff' },
  list: { paddingBottom: 20 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { textAlign: 'center', marginTop: 20, fontFamily: 'Cairo-Regular', color: '#555' },
  errorText: { color: 'red', fontFamily: 'Cairo-Bold', textAlign: 'center' },
  adCard: { flexDirection: 'row', marginBottom: 15, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, overflow: 'hidden', elevation: 2, alignItems: 'center', padding: 10 },
  adImage: { width: width * 0.3, height: width * 0.3, backgroundColor: '#eee' },
  placeholder: { justifyContent: 'center', alignItems: 'center' },
  placeholderText: { color: '#666', fontFamily: 'Cairo-Regular' },
  adInfo: { flex: 1, paddingHorizontal: 10, justifyContent: 'center' },
  adTitle: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#333' },
  adPrice: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#007A3d' },
  adArea: { fontSize: 14, fontFamily: 'Cairo-Regular', color: '#555' },
  editButtonCenter: { flexDirection: 'row-reverse', alignItems: 'center', borderRadius: 20 },
  editText: { fontFamily: 'Cairo-Bold', marginRight: 6, color: '#007A3d' },
  soldWrapper: { position: 'absolute', top: 8, right: 8 },
  soldButton: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#007A3d', paddingVertical: 3, paddingHorizontal: 4, borderRadius: 6 },
  soldButtonText: { color: '#fff', fontFamily: 'Cairo-Bold', marginRight: 6, fontSize: 12 },
  soldBadge: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#6b7280', paddingVertical: 6, paddingHorizontal: 8, borderRadius: 18 },
  soldBadgeText: { color: '#fff', fontFamily: 'Cairo-Bold', marginRight: 6, fontSize: 12 },
});
