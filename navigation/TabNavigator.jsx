// navigation/TabNavigator.js
import React, { useEffect, useState, useContext, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Alert,
  Modal,
  ScrollView,
  Platform,
  StatusBar,
  findNodeHandle,
  UIManager,
  Linking,
  ActionSheetIOS,
} from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { Ionicons } from '@expo/vector-icons';
import * as Font from 'expo-font';

import HomeScreen from '../screen/Home/HomeScreen';
import AddPropertyScreen from '../screen/AddProperty/AddPropertyScreen';
import LoginScreen from '../screen/Auth/LogIn';
import AccountScreen from '../screen/Account/AccountScreen';
import SearchScreen from '../screen/Search/Search';
import Offers from '../screen/Offers/Offers';

import { AuthContext } from '../Hooks/AuthProvider';
import { LogoTransitionContext } from '../Hooks/LogoTransitionContext';

const Tab = createMaterialTopTabNavigator();

const CONTACT_PHONE = '+963969477454';
const CONTACT_EMAIL = 'raeed.alhendy4@gmail.com';

/**
 * Robust measure helper: accepts a ref (component instance) and returns layout in window coordinates:
 * { x, y, width, height } via callback.
 */
const measureNode = (ref, cb) => {
  if (!ref) return cb && cb(null);
  // prefer measureInWindow on the ref instance
  if (ref.measureInWindow) {
    try {
      ref.measureInWindow((x, y, width, height) => cb && cb({ x, y, width, height }));
      return;
    } catch (e) {
      // fallback to UIManager
    }
  }
  const handle = findNodeHandle(ref);
  if (!handle) return cb && cb(null);

  if (Platform.OS === 'android' && UIManager.measure) {
    // UIManager.measure returns: x, y, width, height, pageX, pageY
    UIManager.measure(handle, (x, y, width, height, pageX, pageY) => {
      cb && cb({ x: pageX, y: pageY, width, height });
    });
  } else if (UIManager.measureInWindow) {
    UIManager.measureInWindow(handle, (x, y, width, height) => cb && cb({ x, y, width, height }));
  } else {
    cb && cb(null);
  }
};

// Component for the Top Navigation Bar
function TopNavBar({ onMenuPress, onInfoPress, onFavPress }) {
  const headerLogoRef = useRef(null);
  const { registerTarget, hasAnimated, startLayout } = useContext(LogoTransitionContext);

  useEffect(() => {
    // wait a bit to ensure header layout finished, then measure and register
    // increased delay to 180ms to be robust on slower devices
    const t = setTimeout(() => {
      if (headerLogoRef.current) {
        measureNode(headerLogoRef.current, (layout) => {
          if (layout) {
            registerTarget(layout);
          }
        });
      }
    }, 180);
    return () => clearTimeout(t);
  }, [registerTarget]);

  // show logo only after the transition finished OR when there was no startTransition request
  const showLogo = hasAnimated || startLayout === null;

  return (
    <View style={styles.headerContainer}>
      {/* Render the Image always (so we can measure it). Control visibility via opacity.
          This avoids headerLogoRef being null when we need to register the target. */}
      <Image
        ref={headerLogoRef}
        source={require('../assets/logo2.png')}
        style={[
          styles.logo,
          { opacity: showLogo ? 1 : 0 } // hide visually until animation finished
        ]}
        resizeMode="contain"
      />

      <View style={{ flex: 1 }} />

      {/* Favorite icon */}
      <TouchableOpacity style={styles.infoBtn} onPress={onFavPress}>
        <Ionicons name="heart-outline" size={30} color="#007A3d" />
      </TouchableOpacity>

      {/* Info icon */}
      <TouchableOpacity style={styles.infoBtn} onPress={onInfoPress}>
        <Ionicons name="information-circle-outline" size={30} color="#007A3d" />
      </TouchableOpacity>
    </View>
  );
}

export default function TabNavigator({ navigation }) {
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const { Token, loading } = useContext(AuthContext);

  // state for About modal
  const [showAbout, setShowAbout] = useState(false);

  useEffect(() => {
    async function loadFonts() {
      await Font.loadAsync({
        'Cairo-Bold': require('../assets/fonts/Cairo-Bold.ttf'),
        'Cairo-Regular': require('../assets/fonts/Cairo-Regular.ttf'),
        'Cairo-SemiBold': require('../assets/fonts/Cairo-Regular.ttf'),
      });
      setFontsLoaded(true);
    }
    loadFonts();
  }, []);

  if (!fontsLoaded || loading) {
    return null;
  }

  // ---- Contact helpers ----
  const openPhone = async (phone) => {
    try {
      const url = `tel:${phone}`;
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('تعذر فتح تطبيق الاتصال');
      }
    } catch (err) {
      Alert.alert('خطأ', 'تعذر إجراء المكالمة.');
    }
  };

  const openWhatsApp = async (phone) => {
    try {
      // حاول فتح تطبيق واتساب أولاً
      const appUrl = `whatsapp://send?phone=${phone}`;
      const webUrl = `https://api.whatsapp.com/send?phone=${phone}`;
      const canOpen = await Linking.canOpenURL(appUrl);
      if (canOpen) {
        await Linking.openURL(appUrl);
      } else {
        // افتح رابط الويب (سيفتح التطبيق إن أمكن أو صفحة ويب)
        await Linking.openURL(webUrl);
      }
    } catch (err) {
      Alert.alert('خطأ', 'تعذر فتح واتساب.');
    }
  };

  const openEmail = async (email) => {
    try {
      // حاول فتح تطبيق Gmail أولاً (إن كان موجود)
      const gmailScheme = `googlegmail://co?to=${encodeURIComponent(email)}`;
      const canOpenGmail = await Linking.canOpenURL('googlegmail://');
      if (canOpenGmail) {
        await Linking.openURL(gmailScheme);
        return;
      }
      // خلاف ذلك افتح mailto:
      const subject = encodeURIComponent('استفسار من التطبيق');
      const body = encodeURIComponent('');
      const mailUrl = `mailto:${email}?subject=${subject}&body=${body}`;
      const supported = await Linking.canOpenURL(mailUrl);
      if (supported) {
        await Linking.openURL(mailUrl);
      } else {
        Alert.alert('تعذر فتح تطبيق البريد الإلكتروني');
      }
    } catch (err) {
      Alert.alert('خطأ', 'تعذر فتح البريد الإلكتروني.');
    }
  };

  const handleContactOptions = () => {
    const options = ['مكالمة', 'واتساب', 'إيميل', 'إلغاء'];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          cancelButtonIndex: 3,
          userInterfaceStyle: 'light',
        },
        (buttonIndex) => {
          switch (buttonIndex) {
            case 0:
              openPhone(CONTACT_PHONE);
              break;
            case 1:
              openWhatsApp(CONTACT_PHONE);
              break;
            case 2:
              openEmail(CONTACT_EMAIL);
              break;
            default:
              break;
          }
        }
      );
    } else {
      // Android: استخدم Alert مع أزرار
      Alert.alert(
        'تواصل معنا',
        `اختر طريقة التواصل مع ${CONTACT_PHONE}`,
        [
          { text: 'مكالمة', onPress: () => openPhone(CONTACT_PHONE) },
          { text: 'واتساب', onPress: () => openWhatsApp(CONTACT_PHONE) },
          { text: 'إيميل', onPress: () => openEmail(CONTACT_EMAIL) },
          { text: 'إلغاء', style: 'cancel' },
        ],
        { cancelable: true }
      );
    }
  };

  // ---- end contact helpers ----

  return (
    <View style={styles.container}>
      {/* Top nav: always visible */}
      <TopNavBar
        onMenuPress={() => navigation.toggleDrawer?.()}
        onInfoPress={() => setShowAbout(true)}
        onFavPress={() => {
          if (!Token) {
            Alert.alert(
              'تسجيل الدخول مطلوب',
              'يجب تسجيل الدخول أولاً لمشاهدة المفضلة',
              [
                { text: 'إلغاء', style: 'cancel' },
                {
                  text: 'تسجيل الدخول',
                  onPress: () => navigation.navigate('Login')
                }
              ]
            );
          } else {
            navigation.navigate('Favorites');
          }
        }}
      />

      {/* About Modal */}
      <Modal
        visible={showAbout}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowAbout(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>من نحن</Text>
              <TouchableOpacity onPress={() => setShowAbout(false)}>
                <Ionicons name="close" size={22} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              <Text style={styles.modalText}>
                نحن فريق برمجي نحول الأفكار إلى تطبيقات ومواقع. هذا التطبيق مخصّص لعرض وإدارة الإعلانات العقارية بطريقة بسيطة وسريعة.
              </Text>

              <Text style={[styles.modalText, { marginTop: 10, fontFamily: 'Cairo-Bold' }]}>
                تواصل معنا
              </Text>

              <Text style={styles.modalText}>هاتف / واتساب: {CONTACT_PHONE}</Text>

              {/* اجعل الايميل قابل للضغط لفتح الجيميل/البريد */}
              <TouchableOpacity onPress={() => openEmail(CONTACT_EMAIL)}>
                <Text style={[styles.modalText, { textDecorationLine: 'underline' }]}>
                  إيميل: {CONTACT_EMAIL}
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
                <TouchableOpacity
                  style={[styles.modalCloseButton, { marginLeft: 8, width: "40%" }]}
                  onPress={handleContactOptions}
                >
                  <Text style={styles.modalCloseButtonText}>اتصل بنا</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalCloseButton, { backgroundColor: '#ccc', width: "40%" }]}
                  onPress={() => setShowAbout(false)}
                >
                  <Text style={[styles.modalCloseButtonText, { color: '#333' }]}>اغلق</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Tabs */}
      <Tab.Navigator
        initialRouteName="Home"
        tabBarPosition="bottom"
        screenOptions={({ route }) => ({
          headerShown: false,
          swipeEnabled: true,
          tabBarShowIcon: true,
          tabBarActiveTintColor: '#007A3d',
          tabBarInactiveTintColor: '#007A3d',
          tabBarIndicatorStyle: { backgroundColor: '#ffffffff', height: 0 },
          tabBarLabelStyle: {
            fontFamily: 'Cairo-Bold',
            fontSize: 12,
          },

          tabBarIcon: ({ color, focused }) => {
            let iconName;
            switch (route.name) {
              case 'Home':
                iconName = focused ? 'home' : 'home-outline';
                break;
              case 'AddProperty':
                iconName = focused ? 'add-circle' : 'add-circle-outline';
                break;
              case 'Search':
                iconName = focused ? 'search' : 'search-outline';
                break;
              case 'Offers':
                iconName = focused ? 'pricetag' : 'pricetag-outline';
                break;
              case 'Account':
                iconName = focused ? 'person' : 'person-outline';
                break;
              default:
                iconName = 'ellipse';
            }
            const iconSize = 24;
            return <Ionicons name={iconName} size={iconSize} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'الرئيسية', tabBarLabel: 'الرئيسية' }} />
        <Tab.Screen name="Search" component={SearchScreen} options={{ title: 'بحث', tabBarLabel: 'بحث' }} />
        <Tab.Screen
          name="AddProperty"
          component={AddPropertyScreen}
          options={{ title: 'إضافة عقار', tabBarLabel: 'إضافة' }}
          listeners={{
            tabPress: (e) => {
              if (!Token) {
                e.preventDefault();
                Alert.alert(
                  'تسجيل الدخول مطلوب',
                  'يجب تسجيل الدخول أولاً لإضافة عقار',
                  [
                    { text: 'إلغاء', style: 'cancel' },
                    {
                      text: 'تسجيل الدخول',
                      onPress: () => navigation.navigate('Login')
                    }
                  ]
                );
              }
            },
          }}
        />
        <Tab.Screen name="Account" component={Token ? AccountScreen : LoginScreen} options={{ title: 'حسابي', tabBarLabel: 'حسابي' }} />
        <Tab.Screen name="Offers" component={Offers} options={{ title: 'عروضنا', tabBarLabel: 'عروضنا' }} />
      </Tab.Navigator>
    </View>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', direction: "rtl" },
  headerContainer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 10,
    backgroundColor: '#ffffff',
    elevation: 4,
    paddingBottom: 4,
    paddingTop: 4,
  },
  logo: {
    width: 50,
    height: 50,
    paddingLeft:70,
  },
  menuBtn: {
    padding: 6,
    marginLeft: 8,
  },
  infoBtn: {
    padding: 6,
    marginRight: 8,
  },

  /* Modal styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  modalContainer: {
    width: '100%',
    maxWidth: 760,
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    direction: "rtl"
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#eee'
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Cairo-Bold',
    color: '#007A3d'
  },
  modalBody: {
    padding: 16,
  },
  modalText: {
    fontSize: 14,
    fontFamily: 'Cairo-SemiBold',
    color: '#333',
    lineHeight: 20
  },
  modalCloseButton: {
    marginTop: 18,
    backgroundColor: '#007A3d',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center'
  },
  modalCloseButtonText: {
    color: '#fff',
    fontFamily: 'Cairo-Bold'
  }
});
