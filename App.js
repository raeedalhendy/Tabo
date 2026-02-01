// App.js
import React, { useEffect, useState } from 'react';
import * as Font from 'expo-font';
import {
  View,
  ActivityIndicator,
  Modal,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  StatusBar,
} from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import * as Updates from 'expo-updates';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// --- Tabo app screens / providers ---
import SplashScreen from './screen/SplashScreen';
import TabNavigator from './navigation/TabNavigator';
import LoginScreen from './screen/Auth/LogIn';
import SignupScreen from './screen/Auth/Signup';
import { AuthProvider } from './Hooks/AuthProvider';
import PropertyForm from './screen/AddProperty/PropertyForm';
import AdDetailsScreen from './screen/Ad/AdDetails';
import CategoryAdsScreen from './screen/Ad/CategoryAds';
import EditAdScreen from './screen/AddProperty/EditAd';
import SearchScreen from './screen/Search/Search';
import AdminPanel from './screen/Admin/AdminPanel';
import CategoriesScreen from './screen/Admin/Categories';
import PlacesScreen from './screen/Admin/Places';
import GovernoratesScreen from './screen/Admin/Governorates';
import Offers from './screen/Offers/Offers';
import AllAdsScreen from './screen/Admin/AllAds';
import FeaturedAdsScreen from './screen/Admin/FeaturedAds';
import { AdsProvider } from './Hooks/AdsContext';
import FeaturedAdsScreenHome from './screen/FeaturedAds/FeaturedAds';
import PackagesScreen from './screen/Admin/Package';
import FavoritesScreen from './screen/Favorites/Favorites';

import { LogoTransitionProvider } from './Hooks/LogoTransitionContext';
import GlobalLogoAnimator from './Hooks/GlobalLogoAnimator';

// --- Mazar navigator (no NavigationContainer inside it) ---
import MazarNavigator from './mazarena/navigation/StackNavigator';

// Welcome screen (the picker between apps)
import WelcomeScreen from './screen/WelcomePage';

// optional copilot provider
let CopilotProvider = null;
try {
  const cp = require('react-native-copilot');
  CopilotProvider = cp?.CopilotProvider || cp?.default?.CopilotProvider || null;
} catch (e) {
  CopilotProvider = null;
}

const Stack = createNativeStackNavigator();
const LAST_SEEN_UPDATE_KEY = 'lastSeenUpdateId_v1';
export const navigationRef = createNavigationContainerRef();

// Tabo status bar color:
const STATUS_BAR_BG = '#007A3d';
const STATUS_BAR_STYLE = 'light-content';
const updateMessage = 'يوجد تحديث جديد للتطبيق';

// ColoredStatusBar now uses safe-area insets to compute the exact top inset height
const ColoredStatusBar = ({ backgroundColor, barStyle = 'dark-content' }) => {
  const insets = useSafeAreaInsets();
  // prefer inset.top (works for notch devices), fallback to StatusBar.currentHeight, else 0
  const height = (insets && insets.top) ? insets.top : (StatusBar.currentHeight || 0);

  // Use translucent: true so the status bar overlays the view, then draw a View of exact height.
  return (
    <>
      <StatusBar backgroundColor={backgroundColor} barStyle={barStyle} translucent />
      {/* On iOS safe-area will usually be handled by SafeAreaView; on Android we rely on inset.top */}
      <View style={{ height, backgroundColor, width: '100%' }} />
    </>
  );
};

export default function App() {
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  // track current TOP-LEVEL route name
  const [activeTopRoute, setActiveTopRoute] = useState('WelcomeScreen');

  useEffect(() => {
    (async () => {
      try {
        await Font.loadAsync({
          'Cairo-Regular': require('./assets/fonts/Cairo-Regular.ttf'),
          'Cairo-Bold': require('./assets/fonts/Cairo-Bold.ttf'),
          'Cairo-SemiBold': require('./assets/fonts/Cairo-SemiBold.ttf'),
        });
      } catch (e) {
        console.warn('Font load failed', e);
      } finally {
        setFontsLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        if (!fontsLoaded) return;
        const currentUpdateId = Updates.updateId;
        if (!currentUpdateId) return;
        const lastSeen = await AsyncStorage.getItem(LAST_SEEN_UPDATE_KEY);
        if (lastSeen !== currentUpdateId) {
          setShowUpdateModal(true);
        }
      } catch (err) {
        console.warn('update-notice error:', err);
      }
    })();
  }, [fontsLoaded]);

  const handleDismissModal = async () => {
    try {
      const currentUpdateId = Updates.updateId;
      if (currentUpdateId) {
        await AsyncStorage.setItem(LAST_SEEN_UPDATE_KEY, currentUpdateId);
      }
    } catch (e) {
      console.warn('Failed to save last seen update id', e);
    } finally {
      setShowUpdateModal(false);
    }
  };

  if (!fontsLoaded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={STATUS_BAR_BG} />
      </View>
    );
  }

  // HELPER: return TOP-LEVEL route name (do NOT dive into nested route.state)
  const getTopLevelRouteName = (state) => {
    if (!state || !state.routes || state.index == null) return null;
    return state.routes[state.index].name;
  };

  const NavigationArea = (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        const rootState = navigationRef.getRootState?.() || navigationRef.getState?.();
        const name = rootState ? getTopLevelRouteName(rootState) : (navigationRef.getCurrentRoute()?.name || 'WelcomeScreen');
        setActiveTopRoute(name);
      }}
      onStateChange={(state) => {
        const name = getTopLevelRouteName(state) || 'WelcomeScreen';
        setActiveTopRoute(name);
      }}
    >
      <Stack.Navigator initialRouteName="WelcomeScreen" screenOptions={{ headerShown: false }}>
        {/* root welcome that picks which app */}
        <Stack.Screen name="WelcomeScreen" component={WelcomeScreen} />

        {/* Tabo app screens */}
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Signup" component={SignupScreen} />
        <Stack.Screen name="PropertyForm" component={PropertyForm} />
        <Stack.Screen name="AdDetails" component={AdDetailsScreen} />
        <Stack.Screen name="EditAd" component={EditAdScreen} />
        <Stack.Screen name="CategoryAds" component={CategoryAdsScreen} />
        <Stack.Screen name="Search" component={SearchScreen} />
        <Stack.Screen name="Offers" component={Offers} />
        <Stack.Screen name="AdminPanel" component={AdminPanel} />
        <Stack.Screen name="Categories" component={CategoriesScreen} />
        <Stack.Screen name="Places" component={PlacesScreen} />
        <Stack.Screen name="Governorate" component={GovernoratesScreen} />
        <Stack.Screen name="AllAds" component={AllAdsScreen} />
        <Stack.Screen name="FeaturedAds" component={FeaturedAdsScreen} />
        <Stack.Screen name="Package" component={PackagesScreen} />
        <Stack.Screen name="FeaturedAdsHome" component={FeaturedAdsScreenHome} />
        <Stack.Screen name="Favorites" component={FavoritesScreen} />
        <Stack.Screen name="Main" component={TabNavigator} />

        {/* --- Mazar nested navigator --- */}
        <Stack.Screen name="Mazarena" component={MazarNavigator} />
      </Stack.Navigator>
    </NavigationContainer>
  );

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AdsProvider>
          <LogoTransitionProvider>
            <View style={{ flex: 1 }}>
              {/* SHOW the colored StatusBar ONLY when NOT inside Mazarena.
                  We check the TOP-LEVEL route name so nested screens inside Mazarena
                  won't accidentally trigger the Tabo green bar. */}
              {activeTopRoute !== 'Mazarena' && (
                <ColoredStatusBar backgroundColor={STATUS_BAR_BG} barStyle={STATUS_BAR_STYLE} />
              )}

              <SafeAreaView style={styles.safeArea} edges={['right', 'bottom', 'left']}>
                {/* Note: we excluded 'top' because ColoredStatusBar already renders top inset */}
                <Modal visible={showUpdateModal} animationType="fade" transparent onRequestClose={handleDismissModal}>
                  <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                      <Text style={styles.modalTitle}>تحديث جديد</Text>
                      <Text style={styles.modalText}>{updateMessage}</Text>
                      <View style={styles.modalButtons}>
                        <TouchableOpacity style={[styles.btn, styles.btnSecondary]} onPress={handleDismissModal}>
                          <Text style={[styles.btnText, { color: '#333' }]}>حسناً</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </Modal>

                {CopilotProvider ? <CopilotProvider>{NavigationArea}</CopilotProvider> : NavigationArea}

                <GlobalLogoAnimator logoSource={require('./assets/logo2.png')} />
              </SafeAreaView>
            </View>
          </LogoTransitionProvider>
        </AdsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Cairo-Bold',
    marginBottom: 6,
    color: '#111',
  },
  modalText: {
    fontSize: 15,
    fontFamily: 'Cairo-Regular',
    color: '#333',
    marginBottom: 14,
    lineHeight: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  btn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    minWidth: 90,
    alignItems: 'center',
  },
  btnPrimary: { backgroundColor: '#fff' },
  btnSecondary: { backgroundColor: '#f1f1f1' },
  btnText: { color: '#007A3d', fontFamily: 'Cairo-SemiBold' },
});
