// /components/GlobalLogoAnimator.js
import React, { useEffect, useRef, useContext, useState } from 'react';
import { Animated, Image } from 'react-native';
import { LogoTransitionContext } from '../Hooks/LogoTransitionContext';

export default function GlobalLogoAnimator({ logoSource, defaultDuration = 650 }) {
  const { startLayout, targetLayout, markAnimated, clear } = useContext(LogoTransitionContext);

  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  const [visible, setVisible] = useState(false);
  const [initialPos, setInitialPos] = useState({ left: 0, top: 0, width: 100, height: 100 });

  useEffect(() => {
    if (!startLayout || !targetLayout) return;

    const startCenterX = startLayout.x + startLayout.width / 2;
    const startCenterY = startLayout.y + startLayout.height / 2;
    const targetCenterX = targetLayout.x + targetLayout.width / 2;
    const targetCenterY = targetLayout.y + targetLayout.height / 2;

    const deltaX = targetCenterX - startCenterX;
    const deltaY = targetCenterY - startCenterY;

    const initialLeft = startCenterX - (startLayout.width / 2);
    const initialTop = startCenterY - (startLayout.height / 2);

    setInitialPos({ left: initialLeft, top: initialTop, width: startLayout.width, height: startLayout.height });

    const scaleFactor = (targetLayout.width / startLayout.width) || 1;

    translateX.setValue(0);
    translateY.setValue(0);
    scale.setValue(1);
    opacity.setValue(0);
    setVisible(true);

    // start animation
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(translateX, { toValue: deltaX, duration: defaultDuration, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: deltaY, duration: defaultDuration, useNativeDriver: true }),
        Animated.timing(scale, { toValue: scaleFactor, duration: defaultDuration, useNativeDriver: true }),
      ]),
      Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }),
    ]).start(() => {
      // after animation finished:
      markAnimated();   // notify context that animation happened — header can show logo now
      setVisible(false);
      clear();          // clear start/target (keep hasAnimated)
    });

  }, [startLayout, targetLayout]);

  if (!visible || !startLayout) return null;

  const animatedStyle = {
    position: 'absolute',
    left: initialPos.left,
    top: initialPos.top,
    width: initialPos.width,
    height: initialPos.height,
    transform: [
      { translateX },
      { translateY },
      { scale },
    ],
    opacity,
    zIndex: 9999,
    elevation: 9999,
  };

  return (
    <Animated.View pointerEvents="none" style={animatedStyle}>
      <Image source={logoSource} style={{ width: '100%', height: '100%', resizeMode: 'contain' }} />
    </Animated.View>
  );
}
