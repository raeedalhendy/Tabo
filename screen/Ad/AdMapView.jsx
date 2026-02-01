// AdLocationView.js
import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, Platform, Linking, ActivityIndicator, Dimensions
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';

export default function AdMapView({
  address = '',
  latitude = null,
  longitude = null,
  mapHeight = 360,
}) {
  const { width, height } = Dimensions.get('window');
  const aspect = width / height;

  // normalize incoming coords
  const latNum = (latitude !== null && latitude !== '' && latitude !== undefined) ? Number(latitude) : null;
  const lngNum = (longitude !== null && longitude !== '' && longitude !== undefined) ? Number(longitude) : null;
  const hasCoords = Number.isFinite(latNum) && Number.isFinite(lngNum);

  const mapRefInline = useRef(null);
  const mapRefModal = useRef(null);

  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [mapReadyInline, setMapReadyInline] = useState(false);
  const [mapReadyModal, setMapReadyModal] = useState(false);

  // small helper: detect if address string looks like "lat,lng"
  const isLatLngString = (s) => {
    if (!s || typeof s !== 'string') return false;
    return /^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/.test(s);
  };

  // compute sensible deltas
  const initialRegion = useMemo(() => {
    if (!hasCoords) return null;
    const latitudeDelta = 0.01 * (aspect < 1 ? 1 / aspect : 1);
    const longitudeDelta = 0.01 * (aspect > 1 ? aspect : 1);
    return {
      latitude: latNum,
      longitude: lngNum,
      latitudeDelta,
      longitudeDelta,
    };
  }, [latNum, lngNum, aspect, hasCoords]);

  useEffect(() => {
    // debug log
    console.log('AdMapView coords ->', latNum, lngNum, 'hasCoords:', hasCoords);
    // try animate inline map if ready
    if (initialRegion && mapRefInline.current && mapReadyInline && mapRefInline.current.animateToRegion) {
      try { mapRefInline.current.animateToRegion(initialRegion, 500); } catch (e) {}
    }
    if (initialRegion && mapRefModal.current && mapReadyModal && mapRefModal.current.animateToRegion) {
      try { mapRefModal.current.animateToRegion(initialRegion, 500); } catch (e) {}
    }
  }, [initialRegion, latNum, lngNum, hasCoords, mapReadyInline, mapReadyModal]);

  const openExternalMaps = async () => {
    if (hasCoords) {
      const lat = latNum, lng = lngNum;
      if (Platform.OS === 'ios') {
        const url = `http://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(address || `${lat},${lng}`)}`;
        return Linking.openURL(url);
      } else {
        const url = `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(address || 'Location')})`;
        try { return Linking.openURL(url); } catch {
          const web = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
          return Linking.openURL(web);
        }
      }
    } else if (address && address.trim() !== '') {
      const q = encodeURIComponent(address);
      const web = `https://www.google.com/maps/search/?api=1&query=${q}`;
      return Linking.openURL(web);
    }
  };

  return (
    <View style={styles.container}>
      {hasCoords && initialRegion ? (
        <>
          <View style={[styles.mapBox, { height: mapHeight }]}>
            <MapView
              ref={mapRefInline}
              key={`inline-${latNum}-${lngNum}`}
              provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
              style={styles.map}
              initialRegion={initialRegion}
              onMapReady={() => setMapReadyInline(true)}
              showsUserLocation={false}
            >
              <Marker coordinate={{ latitude: latNum, longitude: lngNum }} />
            </MapView>

            <View style={styles.fabContainer}>
              <TouchableOpacity style={styles.fab} onPress={openExternalMaps}>
                <Text style={styles.fabText}>افتح بالخارطة</Text>
                <Ionicons name="map-outline" size={18} color="#fff" />
              </TouchableOpacity>

              <TouchableOpacity style={[styles.fab, styles.fabSmall]} onPress={() => setMapModalVisible(true)}>
                <Ionicons name="expand-outline" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={{ flex: 1 }}>
              {address ? (
                <Text style={styles.addressText} numberOfLines={2}>{address}</Text>
              ) : (
                <Text style={styles.coordsText}>إحداثيات: {latNum.toFixed(6)}, {lngNum.toFixed(6)}</Text>
              )}
            </View>

            <TouchableOpacity style={styles.openInlineBtn} onPress={openExternalMaps}>
              <Ionicons name="open-outline" size={18} color="#007A3d" />
            </TouchableOpacity>
          </View>
        </>
      ) : (
        // no coords
        <View style={styles.noCoordsBox}>
          {address && address.trim() !== '' ? (
            isLatLngString(address) ? (
              // address is "lat,lng" string -> show like before with open button
              <>
                <View style={styles.detailGroup}>
                  <Text style={styles.detailLabel}>الإحداثيات</Text>
                  <Text style={styles.detailValue}>{address}</Text>
                </View>
                <View style={styles.row}>
                  <TouchableOpacity style={styles.openBtn} onPress={openExternalMaps}>
                    <Ionicons name="map-outline" size={18} color="#fff" />
                    <Text style={styles.openBtnText}>افتح في الخرائط</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              // manual text address -> styled like description/detail cards, no open button
              <>
                <View style={styles.detailGroup}>
                  <Text style={styles.detailLabel}>العنوان</Text>
                  <Text style={styles.detailValue}>{address}</Text>
                </View>
              </>
            )
          ) : (
            <Text style={styles.noData}>لم يتم إضافة موقع لهذا الإعلان.</Text>
          )}
        </View>
      )}

      <Modal visible={mapModalVisible} animationType="slide" onRequestClose={() => setMapModalVisible(false)}>
        <View style={{ flex: 1 }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setMapModalVisible(false)} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseText}>إغلاق</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={openExternalMaps} style={styles.modalOpenExternal}>
              <Ionicons name="open-outline" size={26} color="#007A3d" />
            </TouchableOpacity>
          </View>

          {initialRegion ? (
            <MapView
              ref={mapRefModal}
              key={`modal-${latNum}-${lngNum}`}
              provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
              style={{ flex: 1 }}
              initialRegion={initialRegion}
              onMapReady={() => {
                setMapReadyModal(true);
                try { mapRefModal.current?.animateToRegion(initialRegion, 400); } catch (e) {}
              }}
              showsUserLocation={false}
            >
              <Marker coordinate={{ latitude: latNum, longitude: lngNum }} />
            </MapView>
          ) : (
            <View style={styles.centerModal}><Text>لا توجد إحداثيات لعرض الخريطة.</Text></View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', direction: "rtl" },
  mapBox: {
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#eee',
    marginBottom: 8,
  },
  map: { flex: 1 },
  loadingOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addressText: { flex: 1, color: '#222', fontFamily: 'Cairo-Regular', marginRight: 8 },
  coordsText: { color: '#333' },

  // Floating buttons
  fabContainer: { position: 'absolute', left: 12, top: 12, flexDirection: 'column', alignItems: 'flex-end', gap: 8 },
  fab: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#007A3d', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, marginBottom: 8 },
  fabSmall: { paddingHorizontal: 8, paddingVertical: 8, width: 44, justifyContent: 'center' },
  fabText: { color: '#fff', marginLeft: 8, fontWeight: '600' },

  openInlineBtn: { padding: 8 },
  rowButtons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { padding: 8, marginRight: 6 },
  openBtn: { flexDirection: 'row', backgroundColor: '#007A3d', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  openBtnText: { color: '#fff', marginLeft: 8, fontWeight: '600' },


  // reuse detail/description styles (match AdDetailsScreen)
  detailGroup: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 122, 61, 0.3)'
  },
  detailLabel: {
    fontSize: 16,
    fontFamily: 'Cairo-Bold',
    color: '#068746ff',
    marginBottom: 6,
  },
  detailValue: {
    fontSize: 14,
    fontFamily: 'Cairo-SemiBold',
    color: '#475569',
    lineHeight: 20,
  },

  manualHint: { marginTop: 6, color: '#666', fontSize: 13 },

  modalHeader: {paddingTop:20,  flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, },
  modalCloseBtn: {},
  modalCloseText: { color: '#007A3d', fontFamily: 'CairoBold' , fontSize: 20 },
  modalOpenExternal: { padding: 6, },

  centerModal: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  noData: { color: '#666' },
  row: { flexDirection: 'row' }
});
