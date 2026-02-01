// components/FeaturedCard.js
import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { resolveImageUri } from '../../Hooks/image';

const { width } = Dimensions.get('window');

export default function FeaturedCard({ ad, onPress, onToggleFavorite, isFavorited }) {
  const uri = Array.isArray(ad?.images) && ad.images.length > 0 
    ? resolveImageUri(ad.images[0]) 
    : resolveImageUri(ad.image);

  return (
    <TouchableOpacity style={styles.container} activeOpacity={0.9} onPress={() => onPress?.(ad)}>
      {uri ? (
        <Image source={{ uri }} style={styles.image} />
      ) : (
        <View style={[styles.image, styles.placeholder]}>
          <Text style={{ color: '#666' }}>لا توجد صورة</Text>
        </View>
      )}

      <View style={styles.badge}>
        <Ionicons name="star" size={18} color="#fff" />
        <Text style={styles.badgeText}>مميز</Text>
      </View>

      <TouchableOpacity style={styles.fav} onPress={() => onToggleFavorite?.(ad)}>
        <Ionicons 
          name={isFavorited ? 'heart' : 'heart-outline'} 
          size={30} 
          color={isFavorited ? 'red' : '#fff'} 
        />
      </TouchableOpacity>

      <View style={styles.location}>
        {ad.area?.governorate?.name_ar ? (
          <Text style={styles.locText}>{ad.area.governorate.name_ar}</Text>
        ) : null}
        {ad.area?.name_ar ? <Text style={styles.locText}>{ad.area.name_ar}</Text> : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { width: width * 0.82, height: width * 0.42, marginRight: 14, borderRadius: 10, overflow: 'hidden' },
  image: { width: '100%', height: '100%', backgroundColor: '#eee' },
  placeholder: { justifyContent: 'center', alignItems: 'center' },

  badge: { 
    position: 'absolute', 
    top: 10, 
    right: 10, 
    backgroundColor: '#007A3d', 
    paddingHorizontal: 8, 
    paddingVertical: 5, 
    borderRadius: 8, 
    flexDirection: 'row', 
    alignItems: 'center' 
  },
  badgeText: { color: '#fff', marginLeft: 6, fontFamily: 'Cairo-Bold' },

  fav: { 
    position: 'absolute', 
    top: 10, 
    left: 10, 
    backgroundColor: 'transparent' // بدون دائرة ولا خلفية
  },

  location: { position: 'absolute', bottom: 12, right: 12, alignItems: 'flex-end' },
  locText: { 
    color: '#fff', 
    fontFamily: 'Cairo-Bold', 
    textShadowColor: 'rgba(0,0,0,0.35)', 
    textShadowOffset: { width: 0, height: 1 }, 
    textShadowRadius: 3 
  },
});
