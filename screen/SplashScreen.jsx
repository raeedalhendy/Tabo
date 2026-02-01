// /screen/SplashScreen.js
import React, { useEffect, useRef, useContext } from 'react';
import { View, Image, StyleSheet, findNodeHandle, UIManager, Platform } from 'react-native';
import { LogoTransitionContext } from '../Hooks/LogoTransitionContext';

export default function SplashScreen({ navigation }) {
  const logoRef = useRef(null); // this is the small logo overlay we will measure
  const { startTransition } = useContext(LogoTransitionContext);

  // robust measure helper (works with measureInWindow or UIManager fallback)
  const measureNode = (ref, cb) => {
    if (!ref) return cb && cb(null);
    if (ref.measureInWindow) {
      try {
        ref.measureInWindow((x, y, width, height) => cb && cb({ x, y, width, height }));
        return;
      } catch (e) { /* fall through */ }
    }
    const handle = findNodeHandle(ref);
    if (!handle) return cb && cb(null);
    if (Platform.OS === 'android' && UIManager.measure) {
      UIManager.measure(handle, (x, y, width, height, pageX, pageY) => {
        cb && cb({ x: pageX, y: pageY, width, height });
      });
    } else if (UIManager.measureInWindow) {
      UIManager.measureInWindow(handle, (x, y, width, height) => cb && cb({ x, y, width, height }));
    } else {
      cb && cb(null);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      // measure the small logo view (not the full-screen background)
      if (logoRef.current) {
        measureNode(logoRef.current, (layout) => {
          if (layout) {
            // send exact logo coordinates as start of transition
            startTransition(layout);
          }
          navigation.replace('Main');
        });
      } else {
        navigation.replace('Main');
      }
    }, 3500);

    return () => clearTimeout(timeout);
  }, []);

  return (
    <View style={styles.container}>
      {/* background artwork (full-screen splash) */}
      <Image
        source={require('../assets/welcome.png')}
        style={styles.background}
        resizeMode="cover"
      />

      {/* separate logo placed at the same visual spot as in the splash artwork.
          adjust 'top' and size to match exactly where the logo appears inside welcome.png */}
      <Image
        ref={logoRef}
        source={require('../assets/logo3.png')}
        style={styles.logoOverlay}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  background: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    zIndex: 1,
  },

  // <-- adjust these values so the small logo sits exactly where it appears inside welcome.png
  logoOverlay: {
    position: 'absolute',
    alignSelf: 'center', // center horizontally
    // tweak top/width/height to match the logo visible in welcome.png
    top: 117,        // try 60-100 depending on your image (adjust until matches)
    width: 200,     // logo width in px
    height: 200, 
    right:85   // logo height in px
  },
});
