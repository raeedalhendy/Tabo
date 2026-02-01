// components/MapAdsView.js
import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

/**
 * MapAdsView props:
 *  - ads: array of ads
 *  - getCoordinates: function(ad) => { latitude, longitude } | null
 *  - onMarkerPress: function(ad)
 */
export default function MapAdsView({ ads = [], getCoordinates, onMarkerPress }) {
  const mapRef = useRef(null);
  const coords = (ads.map(a => getCoordinates(a)).filter(Boolean));

  useEffect(() => {
    if (!mapRef.current || coords.length === 0) return;
    try {
      mapRef.current.fitToCoordinates(coords, {
        edgePadding: { top: 80, right: 80, bottom: 80, left: 80 },
        animated: true,
      });
    } catch (e) {
      console.warn('fitToCoordinates failed', e);
    }
  }, [coords.length]);

  if (coords.length === 0) {
    return <View style={styles.noCoords}><Text style={{ color: '#666' }}>لا توجد إحداثيات لعرضها على الخريطة</Text></View>;
  }

  const first = coords[0];

  return (
    <MapView
      ref={mapRef}
      style={styles.map}
      initialRegion={{
        latitude: first.latitude ?? 31.95,
        longitude: first.longitude ?? 35.90,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
      }}
      showsUserLocation={false}
      showsMyLocationButton={false}
    >
      {ads.map(ad => {
        const c = getCoordinates(ad);
        if (!c) return null;
        const key = `m-${ad.id ?? Math.random()}`;
        const pinColor = ad._featured ? '#007A3d' : '#FF7F50';
        return <Marker key={key} coordinate={{ latitude: Number(c.latitude), longitude: Number(c.longitude) }} pinColor={pinColor} onPress={() => onMarkerPress?.(ad)} />;
      })}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1, height: 320 },
  noCoords: { height: 320, alignItems: 'center', justifyContent: 'center' },
});
