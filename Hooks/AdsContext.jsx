// src/Context/AdsContext.js
import React, { createContext, useState, useEffect } from 'react';

export const AdsContext = createContext({
  ads: [],
  setAds: () => {},
  addAd: () => {},
  refreshAds: async () => {}
});

export const AdsProvider = ({ children, fetchAdsFn }) => {
  const [ads, setAds] = useState([]);

  // optional: fetch initial ads on mount (if you want)
  useEffect(() => {
    (async () => {
      if (typeof fetchAdsFn === 'function') {
        try {
          const initial = await fetchAdsFn();
          setAds(initial || []);
        } catch (e) {
          console.warn('Failed to fetch initial ads', e);
        }
      }
    })();
  }, [fetchAdsFn]);

  const addAd = (ad) => {
    // ضع الإعلان الجديد في البداية لعرضه فورًا (optimistic)
    setAds(prev => [ad, ...prev]);
  };

  const refreshAds = async () => {
    if (typeof fetchAdsFn === 'function') {
      const fresh = await fetchAdsFn();
      setAds(fresh || []);
    }
  };

  return (
    <AdsContext.Provider value={{ ads, setAds, addAd, refreshAds }}>
      {children}
    </AdsContext.Provider>
  );
};
