// MapScreen.js
import React, { useEffect, useState, useRef, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Alert,
  TouchableOpacity
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE, Callout } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from '../../Hooks/AuthProvider';

export default function MapScreen() {
  const navigation = useNavigation();
  const mapRef = useRef(null);
  const { Token: ctxToken } = useContext(AuthContext) ?? {};

  const [ads, setAds] = useState([]); // normalized ads with lat/lng
  const [loading, setLoading] = useState(true);

  // Helper: try to extract numeric lat/lng from various shapes
  const getCoordsFromAd = (obj) => {
    if (!obj) return { lat: undefined, lng: undefined };

    let lat = obj.latitude ?? obj.lat ?? obj.latitud ?? obj._norm_latitude ?? obj.Latitude ?? obj.Lat;
    let lng = obj.longitude ?? obj.lng ?? obj.lon ?? obj.long ?? obj._norm_longitude ?? obj.Longitude ?? obj.Lng;

    // nested location object
    if ((!lat || !lng) && obj.location) {
      lat = lat ?? obj.location.latitude ?? obj.location.lat;
      lng = lng ?? obj.location.longitude ?? obj.location.lng ?? obj.location.lon;
      if ((!lat || !lng) && Array.isArray(obj.location.coordinates)) {
        const c = obj.location.coordinates;
        if (c.length >= 2) {
          // geojson usually [lng, lat]
          const a = Number(c[0]), b = Number(c[1]);
          // try to decide order by plausible ranges
          if (Math.abs(a) <= 90 && Math.abs(b) <= 180) { lat = a; lng = b; }
          else { lng = a; lat = b; }
        }
      }
    }

    // top-level coordinates array
    if ((!lat || !lng) && Array.isArray(obj.coordinates)) {
      const c = obj.coordinates;
      if (c.length >= 2) {
        const a = Number(c[0]), b = Number(c[1]);
        if (Math.abs(a) <= 90 && Math.abs(b) <= 180) { lat = a; lng = b; }
        else { lng = a; lat = b; }
      }
    }

    // try parse "lat, lng" in address or coordinates string
    const tryParseFromString = (s) => {
      if (!s || typeof s !== 'string') return null;
      // accept formats like "lat, lng" possibly with extra spaces
      const parts = s.split(',').map(p => p.trim());
      if (parts.length >= 2) {
        const a = Number(parts[0]);
        const b = Number(parts[1]);
        if (Number.isFinite(a) && Number.isFinite(b)) return { a, b };
      }
      return null;
    };

    if ((!lat || !lng) && typeof obj.address === 'string') {
      const p = tryParseFromString(obj.address);
      if (p) { lat = lat ?? p.a; lng = lng ?? p.b; }
    }
    if ((!lat || !lng) && typeof obj.coordinates === 'string') {
      const p = tryParseFromString(obj.coordinates);
      if (p) { lat = lat ?? p.a; lng = lng ?? p.b; }
    }

    // coerce to Number
    lat = lat !== undefined && lat !== null ? Number(lat) : undefined;
    lng = lng !== undefined && lng !== null ? Number(lng) : undefined;

    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    return { lat: undefined, lng: undefined };
  };

  // helper to extract ads array from various response shapes (including categories that contain ads arrays)
  const extractAdsFromResponse = (resData) => {
    if (!resData) return [];

    // If it's already an array of ads (flat)
    if (Array.isArray(resData)) {
      // check if elements are categories with .ads
      const looksLikeCategory = resData.every(item => item && typeof item === 'object' && Array.isArray(item.ads));
      if (looksLikeCategory) {
        // flatten all .ads arrays
        return resData.flatMap(cat => (Array.isArray(cat.ads) ? cat.ads : []));
      }

      // else assume it's an array of ads already
      return resData;
    }

    // If object with common containers:
    if (resData.data && Array.isArray(resData.data)) return resData.data;
    if (resData.ads && Array.isArray(resData.ads)) return resData.ads;
    if (resData.results && Array.isArray(resData.results)) return resData.results;

    // deep fallback: if data.data is array-of-categories
    if (resData.data && Array.isArray(resData.data)) {
      const arr = resData.data;
      const cats = arr.filter(x => x && Array.isArray(x.ads));
      if (cats.length > 0) return cats.flatMap(c => c.ads);
    }

    // nothing found
    return [];
  };

  useEffect(() => {
    let mounted = true;

    const fetchAds = async () => {
      setLoading(true);
      try {
        // Try to get token: first from context, then from AsyncStorage
        let token = ctxToken;
        if (!token) {
          token = await AsyncStorage.getItem('Token') || await AsyncStorage.getItem('token') || null;
        }

        const headers = {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        };

        const res = await axios.get('https://7stars-events.com/api/ads', { headers });

        // guard: server might return HTML error page
        if (typeof res.data === 'string' && res.data.trim().startsWith('<')) {
          throw new Error('Server returned HTML instead of JSON — check endpoint/auth.');
        }

        // extract possible ads from many shapes
        let items = extractAdsFromResponse(res.data);

        // If extraction returned categories (each with .ads), our helper already flattened.
        // In some cases the API returns categories array (each category has .ads): handled.

        if (!mounted) return;

        // normalize and filter ads that have numeric coords
        const normalized = items.map(it => {
          const { lat, lng } = getCoordsFromAd(it);
          return {
            raw: it,
            id: it.id ?? it.ad_id ?? it._id ?? null,
            title: it.title ?? it.name ?? it.ad_title ?? 'بدون عنوان',
            address: it.address ?? it.location_name ?? '',
            image: (Array.isArray(it.images) && it.images[0]) || it.image || null,
            lat,
            lng
          };
        }).filter(a => Number.isFinite(a.lat) && Number.isFinite(a.lng));

        // If still empty, try deeper: sometimes API returns categories array and ads inside each category.ads,
        // but our extractAdsFromResponse should have handled it. For safety, attempt extra flatten:
        if (normalized.length === 0 && Array.isArray(res.data)) {
          const flat = [];
          res.data.forEach(cat => {
            if (cat && Array.isArray(cat.ads)) {
              cat.ads.forEach(ad => flat.push(ad));
            }
          });
          const normalized2 = flat.map(it => {
            const { lat, lng } = getCoordsFromAd(it);
            return {
              raw: it,
              id: it.id ?? it.ad_id ?? it._id ?? null,
              title: it.title ?? it.name ?? it.ad_title ?? 'بدون عنوان',
              address: it.address ?? it.location_name ?? '',
              image: (Array.isArray(it.images) && it.images[0]) || it.image || null,
              lat,
              lng
            };
          }).filter(a => Number.isFinite(a.lat) && Number.isFinite(a.lng));
          if (normalized2.length > 0) {
            setAds(normalized2);
          } else {
            setAds(normalized);
          }
        } else {
          setAds(normalized);
        }

        // fit map to markers if any
        const finalList = (normalized.length > 0) ? normalized : (ads.length > 0 ? ads : []);
        const toFit = (normalized.length > 0) ? normalized : (Array.isArray(finalList) ? finalList : []);
        if (toFit.length > 0 && mapRef.current) {
          const coords = toFit.map(a => ({ latitude: a.lat, longitude: a.lng }));
          setTimeout(() => {
            try {
              mapRef.current.fitToCoordinates(coords, {
                edgePadding: { top: 80, right: 80, bottom: 180, left: 80 },
                animated: true
              });
            } catch (e) {
              // fallback: animate to first
              try {
                mapRef.current.animateToRegion({
                  latitude: coords[0].latitude,
                  longitude: coords[0].longitude,
                  latitudeDelta: 0.1,
                  longitudeDelta: 0.1
                }, 600);
              } catch (_) {}
            }
          }, 300);
        }
      } catch (err) {
        console.log('Error fetching ads:', err);
        Alert.alert('خطأ', err.message || 'تعذر جلب الإعلانات — تأكد من الاتصال و endpoint');
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchAds();
    return () => { mounted = false; };
  }, [ctxToken]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007A3d" />
        <Text style={{ marginTop: 8 }}>جاري تحميل الإعلانات...</Text>
      </View>
    );
  }

  if (ads.length === 0) {
    return (
      <View style={styles.center}>
        <Text>لا توجد إعلانات تحتوي إحداثيات لعرضها على الخريطة.</Text>
      </View>
    );
  }

  // initial region: center on first ad (fitToCoordinates already attempted)
  const initialRegion = {
    latitude: ads[0].lat,
    longitude: ads[0].lng,
    latitudeDelta: 0.1,
    longitudeDelta: 0.1
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        style={styles.map}
        initialRegion={initialRegion}
      >
        {ads.map(ad => (
          <Marker
            key={ad.id ?? `${ad.lat}-${ad.lng}`}
            coordinate={{ latitude: ad.lat, longitude: ad.lng }}
          >
            <Ionicons name="location-sharp" size={34} color="#007A3d" />
            <Callout tooltip>
              <TouchableOpacity
                style={styles.calloutContainer}
                onPress={() => {
                  if (ad.id) navigation.navigate('AdDetailsScreen', { adId: ad.id });
                  else Alert.alert('معلومة', 'لا يوجد معرف لهذا الإعلان');
                }}
              >
                <Text style={styles.calloutTitle}>{ad.title}</Text>
                {ad.address ? <Text style={styles.calloutAddress}>{ad.address}</Text> : null}
                <Text style={styles.calloutHint}>اضغط لعرض التفاصيل</Text>
              </TouchableOpacity>
            </Callout>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  calloutContainer: { width: 200, padding: 8, backgroundColor: '#fff', borderRadius: 8, alignItems: 'center' },
  calloutTitle: { fontWeight: '700', color: '#0f172a', marginBottom: 4, textAlign: 'center' },
  calloutAddress: { color: '#475569', fontSize: 13, textAlign: 'center' },
  calloutHint: { marginTop: 6, color: '#007A3d', fontSize: 12 }
});
