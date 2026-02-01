// LoginScreen.jsx
import React, { useState, useContext } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, Alert, ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import { AuthContext } from '../../Hooks/AuthProvider';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false); // <-- حالة إظهار/إخفاء الباسورد
  const { signIn } = useContext(AuthContext);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('خطأ', 'يرجى ملء جميع الحقول');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post('https://7stars-events.com/api/login', {
        email,
        password,
      });

      const data = response.data || {};
      const token = data.token || data.access_token || null;
      const user = data.user || data.data?.user || null;

      if (!token) {
        throw new Error('لم يتم استلام توكن من الخادم');
      }

      await signIn(token, user);
      Alert.alert('نجح', 'تم تسجيل الدخول بنجاح');
      navigation.replace('Main');
    } catch (error) {
      console.log('Login error:', error.response || error.message || error);
      const msg = error.response?.data?.message || error.message || 'فشل في تسجيل الدخول';
      Alert.alert('خطأ', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.formContainer}>
        <Text style={styles.title}>تسجيل الدخول</Text>

        {/* البريد الإلكتروني */}
        <View style={styles.inputContainer}>
          <View style={styles.labelContainer}>
            <Ionicons name="mail-outline" size={20} color="#007A3d" style={styles.labelIcon} />
            <Text style={styles.label}>البريد الإلكتروني</Text>
          </View>
          <View style={styles.inputWrapper}>
            <Ionicons name="mail-outline" size={20} color="#666" style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="أدخل بريدك الإلكتروني"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              textAlign="right"
              placeholderTextColor="#6a6868ff"
              selectionColor="#000"
            />
          </View>
        </View>

        {/* كلمة المرور */}
        <View style={styles.inputContainer}>
          <View style={styles.labelContainer}>
            <Ionicons name="lock-closed-outline" size={20} color="#007A3d" style={styles.labelIcon} />
            <Text style={styles.label}>كلمة المرور</Text>
          </View>
          <View style={styles.inputWrapper}>
            <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="أدخل كلمة المرور"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword} // <-- استخدم الحالة هنا
              autoCapitalize="none"
              textAlign="right"
              placeholderTextColor="#6a6868ff"
              selectionColor="#000"
            />
            {/* زر التبديل: قفل مفتوح/مغلق */}
            <TouchableOpacity
              onPress={() => setShowPassword(s => !s)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.toggleIcon}
              accessibilityLabel={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
            >
              <Ionicons name={showPassword ? 'lock-open-outline' : 'lock-closed-outline'} size={20} color="#007A3d" />
            </TouchableOpacity>
          </View>
        </View>

        {/* زر التسجيل */}
        <TouchableOpacity
          style={styles.loginButton}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.loginButtonText}>تسجيل الدخول</Text>
          }
        </TouchableOpacity>

        <Text style={styles.subtitle2}>أو احصل على</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Signup')}
          style={styles.signupButton}
        >
          <Text style={styles.signupButtonText}>حساب جديد</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 , direction:"rtl" },
  formContainer: { flex: 1, backgroundColor: '#fff', padding: 30, paddingTop: 100 },
  title: { fontSize: 22, color: 'black', marginBottom: 8, fontFamily: 'Cairo-Bold' },
  inputContainer: { marginBottom: 20 },
  labelContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  labelIcon: { marginLeft: 5 },
  label: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#333', marginBottom:5 },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: '#ddd',
    borderRadius: 12, backgroundColor: '#f8f9fa',
    paddingHorizontal: 10
  },
  icon: { marginLeft: 10 },
  toggleIcon: { marginLeft: 8 }, // مسافة صغيرة للأيقونة الطرفية
  input: { flex: 1, height: 48, fontSize: 14, fontFamily: 'Cairo-Regular', textAlign: 'right' ,color:"black" },
  loginButton: { backgroundColor: '#007A3d', borderRadius: 12, paddingVertical: 15, marginTop: 10, marginBottom: 15 },
  loginButtonText: { color: '#fff', fontFamily: 'Cairo-Bold', textAlign: 'center' },
  subtitle2:{ fontSize: 16, color: '#666', marginBottom: 10, fontFamily: 'Cairo-SemiBold', textAlign:"center" },
  signupButton: { backgroundColor: 'transparent', borderWidth: 2, borderColor: '#007A3d', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  signupButtonText: { color: '#007A3d', fontFamily: 'Cairo-Bold', textAlign: 'center' },
});
