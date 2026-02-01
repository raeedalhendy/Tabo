// src/screens/admin/AdminDashboard.js
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, Platform, StatusBar } from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

// استورد مكوّناتك الحقيقية إن وجدت
import CategoriesScreen from '../Admin/Categories';
import PlacesScreen from './Places';
import GovernoratesScreen from './Governorates';
import AllAdsScreen from './AllAds';
import FeaturedAdsScreen from './FeaturedAds';
import PackagesScreen from './Package';

const Tab = createMaterialTopTabNavigator();

export default function AdminPanel() {
  const navigation = useNavigation();

  const handleBack = () => {
    if (navigation.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
    } else {
      // لو ما في مكان نرجع عليه — غيّر 'Home' لأي route تريده كفallback
      navigation.navigate('Home');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Status bar padding for Android */}

      {/* Header with back button */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={{ top: 8, left: 8, right: 8, bottom: 8 }}>
          <Ionicons name="chevron-back" size={26} color="#007A3d" />
          <Text style={styles.backText}>رجوع</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>لوحة الإدارة</Text>

        {/* مسافة فارغة للحفاظ على التمركز (أو يمكن إضافة أي زر آخر هنا) */}
        <View style={{ width: 56 }} />
      </View>

      {/* Tabs */}
      <Tab.Navigator
        tabBarPosition="bottom"
        initialRouteName="Governorates"
        screenOptions={{
          tabBarStyle: { backgroundColor: '#007A3d', paddingTop: 5, paddingBottom: 5 },
          tabBarActiveTintColor: '#fff',
          tabBarInactiveTintColor: '#c8e6c9',
          tabBarIndicatorStyle: { backgroundColor: '#fff', height: 3 },
          swipeEnabled: true,
          tabBarShowIcon: true,
          tabBarShowLabel: false,
        }}
      >
        <Tab.Screen
          name="Governorates"
          component={GovernoratesScreen}
          options={{
            tabBarIcon: ({ color }) => <Ionicons name="map-outline" size={28} color={color} />,
          }}
        />
        <Tab.Screen
          name="Places"
          component={PlacesScreen}
          options={{
            tabBarIcon: ({ color }) => <Ionicons name="location-outline" size={28} color={color} />,
          }}
        />
        <Tab.Screen
          name="Categories"
          component={CategoriesScreen}
          options={{
            tabBarIcon: ({ color }) => <Ionicons name="albums-outline" size={28} color={color} />,
          }}
        />

        <Tab.Screen
          name="Packages"
          component={PackagesScreen}
          options={{
            tabBarIcon: ({ color }) => <Ionicons name="cube-outline" size={28} color={color} />,
          }}
        />

        <Tab.Screen
          name="FeaturedAds"
          component={FeaturedAdsScreen}
          options={{
            tabBarIcon: ({ color }) => <Ionicons name="star-outline" size={28} color={color} />,
          }}
        />

        <Tab.Screen
          name="AllAds"
          component={AllAdsScreen}
          options={{
            tabBarIcon: ({ color }) => <Ionicons name="list-outline" size={28} color={color} />,
          }}
        />
      </Tab.Navigator>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff', direction: 'rtl' },
  header: {
    height: 56,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomColor: '#eee',
    borderBottomWidth: 1,
    backgroundColor: '#fff',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backText: {
    color: '#007A3d',
    fontFamily: 'Cairo-Bold',
    marginLeft: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: 'Cairo-Bold',
    color: '#333',
  },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff', direction: 'rtl', padding: 10 },
  text: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#333', textAlign: 'center' },
});
