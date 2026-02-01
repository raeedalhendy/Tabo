// /Hooks/LogoTransitionContext.js
import React, { createContext, useState, useRef, useCallback } from 'react';

export const LogoTransitionContext = createContext({
  startLayout: null,
  targetLayout: null,
  hasAnimated: false,
  startTransition: (layout) => {},
  registerTarget: (layout) => {},
  markAnimated: () => {},
  clear: () => {},
});

export function LogoTransitionProvider({ children }) {
  const [startLayout, setStartLayout] = useState(null);
  const [targetLayout, setTargetLayout] = useState(null);
  const [hasAnimated, setHasAnimated] = useState(false);
  const pendingRef = useRef(false);

  const startTransition = useCallback((layout) => {
    setStartLayout(layout);
    pendingRef.current = true;
    setTargetLayout(null);
    // Reset hasAnimated to false only when a new explicit transition requested
    setHasAnimated(false);
  }, []);

  const registerTarget = useCallback((layout) => {
    if (!pendingRef.current) return;
    setTargetLayout(layout);
    pendingRef.current = false;
  }, []);

  const markAnimated = useCallback(() => {
    setHasAnimated(true);
  }, []);

  const clear = useCallback(() => {
    setStartLayout(null);
    setTargetLayout(null);
    pendingRef.current = false;
    // do NOT clear hasAnimated here — we want it to persist until next startTransition
  }, []);

  return (
    <LogoTransitionContext.Provider value={{
      startLayout,
      targetLayout,
      hasAnimated,
      startTransition,
      registerTarget,
      markAnimated,
      clear,
    }}>
      {children}
    </LogoTransitionContext.Provider>
  );
}
