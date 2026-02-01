// ./screen/WelcomePage.js
import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableWithoutFeedback,
  Animated,
  Dimensions,
  StatusBar,
  SafeAreaView,
  Platform,
  ImageBackground,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useFonts } from 'expo-font';

const { width, height } = Dimensions.get('window');
const LOGO_SIZE = Math.min(160, width * 0.28);

export default function WelcomeScreen() {
  const navigation = useNavigation();
  const scaleLeft = useRef(new Animated.Value(1)).current; // مزارعنا
  const scaleRight = useRef(new Animated.Value(1)).current; // طابو

  // تحميل الخطوط المخصصة (ضع المسارات كما في مشروعك)
  const [fontsLoaded] = useFonts({
    'Cairo-Regular': require('../assets/fonts/Cairo-Regular.ttf'),
    'Cairo-Bold': require('../assets/fonts/Cairo-Bold.ttf'),
    'Cairo-SemiBold': require('../assets/fonts/Cairo-SemiBold.ttf'),
  });

  const animateAndNavigate = (which) => {
    const anim = which === 'left' ? scaleLeft : scaleRight;
    Animated.sequence([
      Animated.timing(anim, { toValue: 0.96, duration: 100, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 1.04, duration: 160, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start(() => {
      if (which === 'left') {
        console.log('navigate -> Mazarena / HomePage');
        navigation.navigate('Mazarena', { screen: 'SplashMaz' });
      } else {
        navigation.navigate('Splash');
      }
    });
  };

  if (!fontsLoaded) {
    // بدنا نظهر سبينر بسيط أثناء تحميل الخطوط
    return (
      <View style={[styles.fullScreen, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.fullScreen}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      {/* Header جميل في أعلى الصفحة - خلفية مستديرة ومتدرجة للنص */}
      <View style={styles.headerOuter} pointerEvents="none">
        <LinearGradient
          colors={['rgba(249, 252, 250, 0.98)', 'rgba(238, 249, 244, 0.9)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.headerBg}
        >
          <Text style={styles.headerTitle}>اختر التطبيق</Text>
          <Text style={styles.headerSubtitle}>اختر التطبيق الذي تريد فتحه</Text>
        </LinearGradient>
      </View>

      <SafeAreaView style={styles.safe}>
        {/* قسم الشاشة عمودياً نصف ونصف */}
        <View style={styles.splitRow}>
          {/* LEFT PANEL - مزارعنا */}
          <TouchableWithoutFeedback
            onPress={() => animateAndNavigate('left')}
            accessibilityLabel="فتح تطبيق مزارعنا"
            accessibilityRole="button"
          >
            <Animated.View style={[styles.panel, { transform: [{ scale: scaleLeft }] }]}>
              {/* ضع هنا سكرين‌شوت التطبيق الخاص بمزارعنا - عدّل المسار حسب مكان الصورة */}
              <ImageBackground
                source={require('../assets/screenmaz.jpg')}
                style={styles.bgImage}
                resizeMode="cover"
                blurRadius={3} // بلور خفيف كما طلبت
              >
                <LinearGradient colors={['rgba(255,255,255,0.06)', 'rgba(11,79,58,0.10)']} style={styles.gradient} />
                <View style={styles.contentWrap} pointerEvents="none">
                  <Image source={require('../mazarena/assets/image2.png')} style={styles.logo} resizeMode="contain" />
                  <Text style={styles.logoLabel}>مزارعنا</Text>
                </View>
              </ImageBackground>
            </Animated.View>
          </TouchableWithoutFeedback>

          {/* RIGHT PANEL - طابو */}
          <TouchableWithoutFeedback
            onPress={() => animateAndNavigate('right')}
            accessibilityLabel="فتح تطبيق طابو"
            accessibilityRole="button"
          >
            <Animated.View style={[styles.panel, styles.panelRight, { transform: [{ scale: scaleRight }] }]}>
              {/* ضع هنا سكرين‌شوت التطبيق الخاص بطابو - عدّل المسار حسب مكان الصورة */}
              <ImageBackground
                source={require('../assets/screentabo.jpg')}
                style={styles.bgImage}
                resizeMode="cover"
                blurRadius={3}
              >
                <LinearGradient colors={['rgba(255,255,255,0.06)', 'rgba(23,57,43,0.06)']} style={styles.gradient} />
                <View style={styles.contentWrap} pointerEvents="none">
                  <Image source={require('../assets/logo2.png')} style={styles.logo} resizeMode="contain" />
                  <Text style={styles.logoLabel}>طابو</Text>
                </View>
              </ImageBackground>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>

      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fullScreen: { flex: 1, backgroundColor: '#ffffffff', direction: 'rtl' },
  safe: { flex: 1 },

  // header
  headerOuter: {
    position: 'absolute',
    top:5,
    left: 12,
    right: 12,
    zIndex: 20,
    alignItems: 'center',
  },
  headerBg: {
    width: '100%',
    paddingVertical: 3,
    borderRadius: 6,
    alignItems: 'center',
    backgroundColor:"#ffffffff" 
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Cairo-Bold',
    color: '#063e2f',
  },
  headerSubtitle: {
    marginTop: 4,
    fontSize: 12,
    fontFamily: 'Cairo-Regular',
    color: '#3F86A0',
  },

  splitRow: { flex: 1, flexDirection: 'row' },
  panel: {
    flex: 1,
    height: '100%',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  panelRight: {
    // فاصل بسيط بين النصفين
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(0,0,0,0.06)',
  },
  bgImage: {
    ...StyleSheet.absoluteFillObject,
    width: undefined,
    height: undefined,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },
  contentWrap: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  logo: {
    width: LOGO_SIZE * 0.9,
    height: LOGO_SIZE * 0.9,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 1)',
    padding: 8,
  },
  logoLabel: {
    marginTop: 12,
    fontSize: 16,
    fontFamily: 'Cairo-Bold',
    color: '#063e2f',
    textShadowColor: 'rgba(0,0,0,0.12)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
});
