// SignupScreen.jsx
import React, { useState, useContext } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, SafeAreaView, ActivityIndicator, Platform, KeyboardAvoidingView, ScrollView } from 'react-native';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../../Hooks/AuthProvider';

export default function SignupScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn } = useContext(AuthContext);
  const [showPassword, setShowPassword] = useState(false); // <-- حالة إظهار/إخفاء الباسورد

  const handleSignup = async () => {
    if (!email || !password || !name) {
      Alert.alert('خطأ', 'يرجى ملء جميع الحقول');
      return;
    }
    setLoading(true);
    try {
      const response = await axios.post('https://7stars-events.com/api/register', {
        name,
        email,
        password,
      });
      const { token } = response.data || {};
      
      // استخدم signIn من AuthContext
      if (token) await signIn(token);
      
      Alert.alert('نجح', 'تم إنشاء الحساب بنجاح');
      navigation.replace('Main');
    } catch (error) {
      console.error(error);
      const message = error.response?.data?.message || 'حدث خطأ أثناء إنشاء الحساب';
      Alert.alert('خطأ', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            disabled={loading}
          >
            <Ionicons name="arrow-back" size={24} color="#007A3d" />
            <Text style={styles.backText}>رجوع</Text>
          </TouchableOpacity>

          <View style={styles.formContainer}>
            <Text style={styles.title}>إنشاء حساب جديد</Text>
            <Text style={styles.subtitle}>انضم إلينا الآن</Text>

            {/* Username Field */}
            <View style={styles.inputContainer}>
              <View style={styles.labelContainer}>
                <Ionicons name="person-outline" size={20} color="#007A3d" style={styles.labelIcon} />
                <Text style={styles.label}>اسم المستخدم</Text>
              </View>
              <View style={styles.inputWrapper}>
                <Ionicons name="person-outline" size={20} color="#666" style={styles.icon} />
                <TextInput
                  style={styles.input}
                  placeholder="أدخل اسم المستخدم"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="none"
                  textAlign="right"
                  editable={!loading}
                  placeholderTextColor="#6a6868ff"
                  selectionColor="#000"
                />
              </View>
            </View>

            {/* Email Field */}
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
                  editable={!loading}
                  placeholderTextColor="#6a6868ff"
                  selectionColor="#000"
                />
              </View>
            </View>

            {/* Password Field */}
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
                  secureTextEntry={!showPassword} // <-- هنا
                  autoCapitalize="none"
                  textAlign="right"
                  editable={!loading}
                  placeholderTextColor="#6a6868ff"
                  selectionColor="#000"
                />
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

            {/* Signup Button */}
            <TouchableOpacity
              style={[styles.signupButton, loading && styles.disabledButton]}
              onPress={handleSignup}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.signupButtonText}>إنشاء حساب</Text>
              }
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    direction: 'rtl',
  },
  scrollContainer: {
    flexGrow: 1,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 30,
  },
  backText: {
    fontSize: 16,
    color: '#007A3d',
    fontFamily: 'Cairo-SemiBold',
    marginRight: 5,
  },
  formContainer: {
    flex: 1,
    padding: 30,
    paddingTop: 0,
  },
  title: {
    fontSize: 24,
    color: 'black',
    marginBottom: 8,
    fontFamily: 'Cairo-Bold',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
    fontFamily: 'Cairo-SemiBold',
  },
  inputContainer: { marginBottom: 20 },
  labelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
    justifyContent: 'flex-end',
  },
  labelIcon: { marginLeft: 5 },
  label: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#333' },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: '#ddd',
    borderRadius: 12, backgroundColor: '#f8f9fa',
    paddingHorizontal: 10
  },
  icon: { marginLeft: 10 },
  toggleIcon: { marginLeft: 8 },
  input: {
    flex: 1,
    height: 48,
    fontSize: 16,
    fontFamily: 'Cairo-Regular',
    color:"black",
    textAlign: 'right'
  },
  signupButton: {
    backgroundColor: '#007A3d',
    borderRadius: 12,
    paddingVertical: 15,
    marginTop: 10,
    marginBottom: 15,
  },
  disabledButton: { opacity: 0.6 },
  signupButtonText: {
    color: '#fff',
    fontFamily: 'Cairo-Bold',
    textAlign: 'center',
  },
});
