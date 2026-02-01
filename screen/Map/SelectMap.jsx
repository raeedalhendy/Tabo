// src/screens/Map/Map.js
import React, { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, Dimensions, TouchableOpacity, Text, Alert, ActivityIndicator } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';

const { width, height } = Dimensions.get('window');
const ASPECT_RATIO = width / height;
const LATITUDE_DELTA = 0.01;
const LONGITUDE_DELTA = LATITUDE_DELTA * ASPECT_RATIO;

export default function SelectMap({ onLocationSelected, initialLocation }) {
  const mapRef = useRef(null);

  const initialRegion = {
    latitude: initialLocation?.latitude || 33.5138,
    longitude: initialLocation?.longitude || 36.2765,
    latitudeDelta: LATITUDE_DELTA,
    longitudeDelta: LONGITUDE_DELTA,
  };

  const [hasPermission, setHasPermission] = useState(null);
  const [mapRegion, setMapRegion] = useState(initialRegion);
  const [marker, setMarker] = useState({
    latitude: initialRegion.latitude,
    longitude: initialRegion.longitude,
  });
  const [loadingPermission, setLoadingPermission] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          setHasPermission(true);
          // try to get current location to center map (optional)
          try {
            const loc = await Location.getCurrentPositionAsync({});
            const lat = loc.coords.latitude;
            const lng = loc.coords.longitude;
            setMapRegion(r => ({ ...r, latitude: lat, longitude: lng }));
            setMarker({ latitude: lat, longitude: lng });
          } catch (e) {
            // ignore if cannot get current pos
          }
        } else {
          setHasPermission(false);
          Alert.alert(
            'لم يتم منح الإذن',
            'يجب السماح بالوصول إلى موقعك لعرض هذه الصفحة.'
          );
        }
      } catch (e) {
        console.error('Error while requesting location permission:', e);
        setHasPermission(false);
      } finally {
        setLoadingPermission(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (initialLocation && initialLocation.latitude && initialLocation.longitude) {
      const { latitude, longitude } = initialLocation;
      setMarker({ latitude, longitude });
      setMapRegion({
        latitude,
        longitude,
        latitudeDelta: LATITUDE_DELTA,
        longitudeDelta: LONGITUDE_DELTA
      });
      // animate map
      setTimeout(() => {
        mapRef.current?.animateToRegion({
          latitude,
          longitude,
          latitudeDelta: LATITUDE_DELTA,
          longitudeDelta: LONGITUDE_DELTA
        }, 300);
      }, 200);
    }
  }, [initialLocation]);

  if (loadingPermission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#3F86A0" />
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>
          يرجى مراجعة إعدادات التطبيق والسماح بالوصول إلى الموقع.
        </Text>
      </View>
    );
  }

  const handleMapPress = (e) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setMarker({ latitude, longitude });
    // centering not mandatory
    mapRef.current?.animateToRegion({
      latitude, longitude, latitudeDelta: LATITUDE_DELTA, longitudeDelta: LONGITUDE_DELTA
    }, 300);
  };

  const confirmLocation = () => {
    // نمرر منMap = true لتعرف الصفحة المادّة أن الإحداثيات جاءت من الخريطة
    onLocationSelected?.({ latitude: marker.latitude, longitude: marker.longitude }, { fromMap: true });
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={mapRegion}
        onPress={handleMapPress}
        onRegionChangeComplete={(r) => setMapRegion(r)}
        showsUserLocation
        provider={MapView.PROVIDER_GOOGLE}
      >
        <Marker coordinate={{ latitude: marker.latitude, longitude: marker.longitude }} />
      </MapView>
      <View style={styles.buttonsRow}>
        <TouchableOpacity style={styles.confirmBtn} onPress={confirmLocation}>
          <Text style={styles.buttonText}>تأكيد الموقع</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = {
  container: {
    width: '100%',
    height: 300,
    marginBottom: 15,
    position: 'relative',
  },
  map: {
    flex: 1,
  },
  buttonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#007A3d',
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '600' },
  center: { width: '100%', height: 300, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: 'red', fontSize: 16, paddingHorizontal: 20, textAlign: 'center' }
};
