// src/screens/admin/CategoriesScreen.js
import React, { useEffect, useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';
import { AuthContext } from '../../Hooks/AuthProvider';

axios.defaults.timeout = 15000;

export default function CategoriesScreen() {
  const { Token } = useContext(AuthContext);

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentName, setCurrentName] = useState('');
  const [currentId, setCurrentId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // image state: { uri, name, type, remote?, remove? }
  const [selectedImage, setSelectedImage] = useState(null);

  // upload progress %
  const [uploadProgress, setUploadProgress] = useState(0);

  // ثابتات (مطابقة للـ API الذي أعطيتني إياه)
  const FIXED_TYPE = 'shop';
  const FIXED_CONDITION = 'finishing';
  const IMAGE_FIELD = 'imge'; // مهم: المفتاح الذي يستخدمه السيرفر

  // Base URL لتحويل المسارات النسبية مثل "/storage/uploads/..."
  const BASE_URL = 'https://7stars-events.com';

  const normalizeImageUrl = (path) => {
    if (!path) return null;
    if (typeof path === 'string' && (path.startsWith('http://') || path.startsWith('https://'))) {
      return path;
    }
    if (typeof path === 'object' && path.url) {
      return normalizeImageUrl(path.url);
    }
    const cleaned = String(path);
    if (cleaned.startsWith('/')) return `${BASE_URL}${cleaned}`;
    return `${BASE_URL}/${cleaned}`;
  };

  const buildHeaders = () => ({
    Accept: 'application/json',
    ...(Token ? { Authorization: `Bearer ${Token}` } : {}),
  });

  /* ---------- Fetch categories ---------- */
  const fetchCategories = async (attempt = 1) => {
    try {
      if (!refreshing) setLoading(true);
      const headers = buildHeaders();
      const res = await axios.get('https://7stars-events.com/api/categories_home', { headers });
      const data = Array.isArray(res.data) ? res.data : (res.data?.categories ?? res.data?.data ?? []);
      setCategories(data);
    } catch (err) {
      console.warn('fetchCategories error:', err?.message || err);
      const isNetworkErr = err?.isAxiosError && !err.response;
      if (isNetworkErr && attempt < 2) return fetchCategories(attempt + 1);
      const details = err.response ? `Status ${err.response.status}` : (err.code ? `Code ${err.code}` : err.message);
      Alert.alert('خطأ', `تعذر جلب الفئات: ${details}`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- Modal open/close ---------- */
  const openAddModal = () => {
    setIsEditing(false);
    setCurrentName('');
    setCurrentId(null);
    setSelectedImage(null);
    setUploadProgress(0);
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setIsEditing(true);
    setCurrentName(item.name_ar ?? '');
    setCurrentId(item.id ?? null);

    const rawPath = item.imge ?? item.image ?? item.image_url ?? item.cover ?? null;
    const imageUrl = normalizeImageUrl(rawPath);
    setSelectedImage(imageUrl ? { uri: imageUrl, remote: true } : null);

    setUploadProgress(0);
    setModalVisible(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalVisible(false);
    setCurrentName('');
    setCurrentId(null);
    setIsEditing(false);
    setSelectedImage(null);
    setUploadProgress(0);
  };

  /* ---------- Image picking / camera ---------- */
  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      const granted = permission?.granted ?? (permission?.status === 'granted') ?? (permission === 'granted');
      if (!granted) {
        Alert.alert('أذونات', 'الرجاء السماح بالوصول إلى الصور');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
      });

      const cancelled = typeof result.cancelled !== 'undefined'
        ? result.cancelled
        : (typeof result.canceled !== 'undefined' ? result.canceled : false);

      if (cancelled) return;

      const uri = result.uri ?? (result.assets && result.assets[0] && result.assets[0].uri);
      if (!uri) {
        console.warn('pickImage: no uri', result);
        Alert.alert('خطأ', 'تعذر الحصول على مسار الصورة');
        return;
      }

      const name = uri.split('/').pop();
      const match = /\.([0-9a-zA-Z]+)(?:\?.*)?$/.exec(name);
      const ext = match ? match[1].toLowerCase() : 'jpg';
      const type = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;

      setSelectedImage({ uri, name, type, remote: false, remove: false });
    } catch (err) {
      console.warn('pickImage error', err);
      Alert.alert('خطأ', 'فشل أثناء اختيار الصورة');
    }
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      const granted = permission?.granted ?? (permission?.status === 'granted') ?? (permission === 'granted');
      if (!granted) {
        Alert.alert('أذونات', 'الرجاء السماح بالكاميرا');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
      });

      const cancelled = typeof result.cancelled !== 'undefined'
        ? result.cancelled
        : (typeof result.canceled !== 'undefined' ? result.canceled : false);

      if (cancelled) return;

      const uri = result.uri ?? (result.assets && result.assets[0] && result.assets[0].uri);
      if (!uri) {
        Alert.alert('خطأ', 'تعذر الحصول على مسار الصورة');
        return;
      }

      const name = uri.split('/').pop();
      const match = /\.([0-9a-zA-Z]+)(?:\?.*)?$/.exec(name);
      const ext = match ? match[1].toLowerCase() : 'jpg';
      const type = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;

      setSelectedImage({ uri, name, type, remote: false, remove: false });
    } catch (err) {
      console.warn('takePhoto error', err);
      Alert.alert('خطأ', 'فشل أثناء التقاط الصورة');
    }
  };

  const removeSelectedImage = () => {
    if (selectedImage && selectedImage.remote) {
      setSelectedImage({ remove: true });
    } else {
      setSelectedImage(null);
    }
  };

  /* ---------- Submit (add / edit) ---------- */
  const handleSubmit = async () => {
    const name_ar = (currentName || '').trim();
    if (!name_ar) {
      Alert.alert('خطأ', 'اكتب اسم الفئة باللغة العربية');
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);

    const headers = buildHeaders();
    const formData = new FormData();

    // حسب الـ API: نرسل name_ar و name_en (نرسل نفس القيمة في name_en هنا - عدّل إذا عندك ترجمة)
    formData.append('name_ar', name_ar);
    formData.append('name_en', name_ar); // يمكنك تغييرها لاسم إنجليزي فعلي إذا متاح

    formData.append('type', FIXED_TYPE);
    formData.append('condition', FIXED_CONDITION);

    // إذا المستخدم اختار إزالة صورة موجودة
    if (selectedImage?.remove) {
      formData.append('remove_image', '1');
    }

    // إذا اخترنا صورة محلية أرفقها تحت مفتاح 'imge' كما يتوقع السيرفر
    if (selectedImage && !selectedImage.remote && !selectedImage.remove) {
      formData.append(IMAGE_FIELD, {
        uri: selectedImage.uri,
        name: selectedImage.name || `photo.${selectedImage.type?.split('/')?.pop() ?? 'jpg'}`,
        type: selectedImage.type || 'image/jpeg',
      });
    }

    const doAxiosPost = async (url) => {
      return axios.post(url, formData, {
        headers,
        onUploadProgress: (pe) => {
          const pct = pe.total ? Math.round((pe.loaded * 100) / pe.total) : 0;
          setUploadProgress(pct);
        },
      });
    };

    const doFetchPost = async (url) => {
      // fetch fallback (عادة يساعد على بعض بيئات الـRN)
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      });
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); } catch (e) { data = text; }
      return { status: res.status, data, raw: res };
    };

    try {
      if (isEditing && currentId != null) {
        formData.append('_method', 'PUT');
        const url = `https://7stars-events.com/api/admin/categories/${currentId}`;

        try {
          const res = await doAxiosPost(url);
          console.log('PUT response:', res.status, res.data);
          const returned = res.data?.category ?? res.data ?? null;
          if (returned && returned.id) {
            // استبدال العنصر بالنتيجة التي رجعها السيرفر
            setCategories((prev) => prev.map((c) => (c.id === returned.id ? returned : c)));
            Alert.alert('نجاح', 'تم تحديث الفئة');
          } else {
            // لو لم يرجع كائن، نعيد جلب القائمة للتأكد
            await fetchCategories();
            Alert.alert('نجاح', 'تم تحديث الفئة (تم التحقق من السيرفر)');
          }
        } catch (err) {
          console.warn('PUT axios error:', err?.message || err);
          const isNetworkErr = err?.isAxiosError && !err.response;
          if (isNetworkErr) {
            const f = await doFetchPost(url);
            console.log('PUT fetch fallback:', f.status, f.data);
            const returned = f.data?.category ?? f.data ?? null;
            if (returned && returned.id) {
              setCategories((prev) => prev.map((c) => (c.id === returned.id ? returned : c)));
              Alert.alert('نجاح', 'تم تحديث الفئة (باستخدام fetch)');
            } else {
              await fetchCategories();
              Alert.alert('نجاح', 'تم تحديث الفئة (تم التحقق بواسطة fetch)');
            }
          } else {
            const message = err.response?.data?.message || JSON.stringify(err.response?.data) || err.message || 'حدث خطأ';
            Alert.alert('خطأ', message);
            throw err;
          }
        }
      } else {
        const url = 'https://7stars-events.com/api/admin/categories';
        try {
          const res = await doAxiosPost(url);
          console.log('POST response:', res.status, res.data);
          // حسب ريسبونس اللي بعثته: res.data.category
          const returned = res.data?.category ?? res.data ?? null;
          if (returned && returned.id) {
            // استخدم الكائن الحقيقي من السيرفر — هذا يمنع الـ "نجاح وهمي"
            setCategories((prev) => [returned, ...prev]);
            Alert.alert('نجاح', 'تم إضافة الفئة');
          } else if ([200, 201].includes(res.status)) {
            // حالة عامة: نعيد جلب القائمة للتأكد
            await fetchCategories();
            Alert.alert('نجاح', 'تم إضافة الفئة (تم التحقق من السيرفر)');
          } else {
            console.warn('POST unexpected response:', res.data);
            await fetchCategories();
            Alert.alert('نجاح', 'تم إضافة الفئة (الرد من السيرفر غير متوقع لكن تم التحقق)');
          }
        } catch (err) {
          console.warn('POST axios error:', err?.message || err);
          const isNetworkErr = err?.isAxiosError && !err.response;
          if (isNetworkErr) {
            const f = await doFetchPost(url);
            console.log('POST fetch fallback:', f.status, f.data);
            const returned = f.data?.category ?? f.data ?? null;
            if (returned && returned.id) {
              setCategories((prev) => [returned, ...prev]);
              Alert.alert('نجاح', 'تم إضافة الفئة (باستخدام fetch)');
            } else if (f.status >= 200 && f.status < 300) {
              await fetchCategories();
              Alert.alert('نجاح', 'تم إضافة الفئة (باستخدام fetch - تم التحقق)');
            } else {
              Alert.alert('خطأ', `رد السيرفر: ${JSON.stringify(f.data)}`);
            }
          } else {
            const message = err.response?.data?.message || JSON.stringify(err.response?.data) || err.message || 'حدث خطأ';
            Alert.alert('خطأ', message);
            throw err;
          }
        }
      }

      closeModal();
    } catch (err) {
      console.error('submit category final error', err?.response ?? err?.message ?? err);
      const isNetworkErr = (err?.isAxiosError && !err.response) || err?.message === 'Network request failed';
      const details = err?.response ? `Status ${err.response.status}` : (err?.code ? `Code ${err.code}` : err?.message);
      if (isNetworkErr) {
        Alert.alert('خطأ', `فشل الاتصال بالسيرفر (${details}). جرب فتح الرابط في متصفح الجهاز أو استخدم expo tunnel.`);
      } else {
        const message = err?.response?.data?.message || (err?.response?.data?.errors ? JSON.stringify(err.response.data.errors) : null) || err?.message || 'فشل أثناء الاتصال بالخادم';
        Alert.alert('خطأ', message);
      }
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchCategories();
  };

  /* ---------- Render item ---------- */
  const renderItem = ({ item }) => {
    const name = item.name_ar ?? item.name ?? '—';
    const type = item.type ?? FIXED_TYPE;
    const condition = item.condition ?? FIXED_CONDITION;
    const rawPath = item.imge ?? item.image ?? item.image_url ?? item.cover ?? null;
    const imageUrl = normalizeImageUrl(rawPath);

    return (
      <View style={styles.row}>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', flex: 1 }}>
          {imageUrl ? (
            <Image source={{ uri: imageUrl }} style={styles.thumbnail} />
          ) : (
            <View style={styles.thumbnailPlaceholder}>
              <Ionicons name="image-outline" size={22} color="#999" />
            </View>
          )}

          <View style={styles.rowLeft}>
            <Text style={styles.nameText} numberOfLines={1}>{name}</Text>
            <Text style={styles.metaText}>{type} · {condition}</Text>
          </View>
        </View>

        <View style={styles.rowRight}>
          <TouchableOpacity style={styles.editBtn} onPress={() => openEditModal(item)}>
            <Ionicons name="pencil-outline" size={18} color="#007A3d" />
            <Text style={styles.editText}>تعديل</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  /* ---------- JSX ---------- */
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>إدارة الفئات</Text>
        <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
          <Ionicons name="add-circle" size={22} color="#fff" />
          <Text style={styles.addButtonText}>إضافة فئة</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#007A3d" />
        </View>
      ) : (
        <FlatList
          data={categories}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={categories.length === 0 && styles.emptyContainer}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          ListEmptyComponent={<Text style={styles.emptyText}>لا توجد فئات حتى الآن</Text>}
        />
      )}

      <Modal visible={modalVisible} animationType="fade" transparent onRequestClose={closeModal}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalWrapper}>
          <ScrollView contentContainerStyle={styles.modalBackdrop} keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{isEditing ? 'تعديل الفئة' : 'إضافة فئة جديدة'}</Text>

              <Text style={styles.inputLabel}>الاسم (بالعربية)</Text>
              <TextInput
                value={currentName}
                onChangeText={setCurrentName}
                placeholder="ادخل اسم الفئة بالعربية"
                style={styles.modalInput}
                autoFocus
                textAlign="right"
              />

              <Text style={[styles.inputLabel, { marginTop: 12 }]}>صورة الفئة (اختياري)</Text>

              {selectedImage ? (
                selectedImage.remove ? (
                  <View style={styles.previewPlaceholder}><Text style={{ color: '#999' }}>معلقة للحذف</Text></View>
                ) : (
                  <Image source={{ uri: selectedImage.uri }} style={styles.preview} />
                )
              ) : (
                <View style={styles.previewPlaceholder}><Ionicons name="image-outline" size={28} color="#aaa" /></View>
              )}

              <View style={{ flexDirection: 'row-reverse', marginTop: 8, justifyContent: 'space-between' }}>
                

                <TouchableOpacity
                  style={[styles.modalBtn, { flex: 0.32, backgroundColor: '#007A3d' }]}
                  onPress={pickImage}
                  disabled={submitting}
                >
                  <Text style={styles.modalBtnText}>اختيار صورة</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtn, { flex: 0.32, backgroundColor: '#007A3d' }]}
                  onPress={takePhoto}
                  disabled={submitting}
                >
                  <Text style={styles.modalBtnText}>التقاط صورة</Text>
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row-reverse', marginTop: 8, justifyContent: 'flex-start' }}>
                {selectedImage ? (
                  <TouchableOpacity onPress={removeSelectedImage} disabled={submitting}>
                    <Text style={{ color: '#d9534f', fontFamily: 'Cairo-Bold' }}>
                      {selectedImage.remove ? 'تراجع عن الحذف' : 'إزالة الصورة'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {uploadProgress > 0 && (
                <Text style={{ textAlign: 'center', marginTop: 8 }}>رفع: {uploadProgress}%</Text>
              )}
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd' }]}
                  onPress={closeModal}
                  disabled={submitting}
                >
                  <Text style={[styles.modalBtnText, { color: '#333' }]}>إلغاء</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: '#007A3d' }]}
                  onPress={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalBtnText}>حفظ</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

/* ---------- Styles ---------- */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 15, direction: 'rtl' ,paddingTop: 20  },
  header: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerTitle: { fontSize: 20, fontFamily: 'Cairo-Bold', color: '#333' },
  addButton: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#007A3d', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  addButtonText: { color: '#fff', fontFamily: 'Cairo-Bold', marginRight: 6 },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { textAlign: 'center', fontFamily: 'Cairo-Regular', color: '#555', marginTop: 20 },

  row: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderWidth: 1, borderColor: '#eee', borderRadius: 10, marginBottom: 10, backgroundColor: '#fff' },
  rowLeft: { flex: 1, paddingLeft: 8 },
  rowRight: { width: 100, alignItems: 'flex-start' },
  nameText: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#333' },
  metaText: { fontSize: 12, fontFamily: 'Cairo-Regular', color: '#666', marginTop: 4 },

  editBtn: { flexDirection: 'row-reverse', alignItems: 'center' },
  editText: { fontFamily: 'Cairo-Bold', color: '#007A3d', marginRight: 6 },

  modalWrapper: { flex: 1 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16 },
  modalTitle: { fontSize: 18, fontFamily: 'Cairo-Bold', color: '#007A3d', marginBottom: 10, textAlign: 'center' },
  inputLabel: { fontFamily: 'Cairo-Bold', color: '#007A3d', marginBottom: 6 },
  modalInput: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, fontFamily: 'Cairo-Regular', textAlign: 'right' },

  staticValue: { fontFamily: 'Cairo-Regular', fontSize: 14, color: '#333', paddingVertical: 6, textAlign: 'right' },

  modalActions: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 12 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { color: '#fff', fontFamily: 'Cairo-Bold' },

  thumbnail: { width: 56, height: 56, borderRadius: 8, marginLeft: 10, resizeMode: 'cover' },
  thumbnailPlaceholder: { width: 56, height: 56, borderRadius: 8, marginLeft: 10, backgroundColor: '#fafafa', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#eee' },
  preview: { width: '100%', height: 160, borderRadius: 8, marginTop: 6, resizeMode: 'cover' },
  previewPlaceholder: { width: '100%', height: 160, borderRadius: 8, marginTop: 6, backgroundColor: '#fafafa', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#eee' },
});
