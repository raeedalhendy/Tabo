import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const AuthContext = createContext({});

export function AuthProvider({ children }) {
  // نحافظ على اسم المتغير Token كما في مشروعك لتقليل التغيير
  const [Token, setUserToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  // عند بدء التطبيق نحمّل التوكن والمستخدم وعلم السوبر أدمين من التخزين
  useEffect(() => {
    const load = async () => {
      try {
        const entries = await AsyncStorage.multiGet(['Token', 'user', 'isSuperAdmin']);
        // entries -> [["Token", token],["user", userStr], ["isSuperAdmin", 'true']] 
        const tokenEntry = entries.find(e => e[0] === 'Token')?.[1];
        const userEntry = entries.find(e => e[0] === 'user')?.[1];
        const isSuperEntry = entries.find(e => e[0] === 'isSuperAdmin')?.[1];

        if (tokenEntry) setUserToken(tokenEntry);
        if (userEntry) {
          try { setUser(JSON.parse(userEntry)); } catch (e) { console.log('parse user error', e); }
        }
        setIsSuperAdmin(isSuperEntry === 'true');
      } catch (e) {
        console.log('AuthContext: failed to load auth state', e);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  // signIn يقبل التوكن وكائن المستخدم (اختياري)
  const signIn = async (token, userObj = null) => {
    try {
      if (!token) throw new Error('token is required');

      await AsyncStorage.setItem('Token', token);
      setUserToken(token);

      if (userObj) {
        await AsyncStorage.setItem('user', JSON.stringify(userObj));
        setUser(userObj);
        const superFlag = userObj?.role === 'super_admin';
        await AsyncStorage.setItem('isSuperAdmin', superFlag ? 'true' : 'false');
        setIsSuperAdmin(superFlag);
      } else {
        // إذا لم يبعث الخادم بيانات المستخدم نحذف أي بيانات سابقة
        await AsyncStorage.removeItem('user');
        await AsyncStorage.setItem('isSuperAdmin', 'false');
        setUser(null);
        setIsSuperAdmin(false);
      }
    } catch (e) {
      console.log('AuthContext.signIn error', e);
      throw e; // إعادة الرمي مفيد للشاشة التي تستدعي لتستطيع عرض رسالة خطأ
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.multiRemove(['Token', 'user', 'isSuperAdmin']);
      setUserToken(null);
      setUser(null);
      setIsSuperAdmin(false);
    } catch (e) {
      console.log('AuthContext.logout error', e);
    }
  };

  return (
    <AuthContext.Provider value={{ Token, user, isSuperAdmin, loading, signIn, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;

