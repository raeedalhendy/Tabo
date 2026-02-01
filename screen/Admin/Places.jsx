// src/screens/admin/PlacesScreen.js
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
  ScrollView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import { AuthContext } from '../../Hooks/AuthProvider';

export default function PlacesScreen() {
  const { Token } = useContext(AuthContext);

  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // governorates
  const [governorates, setGovernorates] = useState([]);
  const [govLoading, setGovLoading] = useState(true);
  const [selectedGovernorateId, setSelectedGovernorateId] = useState(null);

  // modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentNameAr, setCurrentNameAr] = useState('');
  const [currentNameEn, setCurrentNameEn] = useState('');
  const [currentGovernorateId, setCurrentGovernorateId] = useState('');
  const [currentId, setCurrentId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showGovernoratePicker, setShowGovernoratePicker] = useState(false);

  // endpoints
  const LIST_URL = 'https://7stars-events.com/api/admin/areas';
  const POST_URL = 'https://7stars-events.com/api/admin/areas';
  const PUT_BASE = 'https://7stars-events.com/api/admin/areas/'; // append id
  const GOV_LIST = 'https://7stars-events.com/api/admin/governorates';

  const buildHeaders = () => ({
    Accept: 'application/json',
    'Content-Type': 'multipart/form-data',
    ...(Token ? { Authorization: `Bearer ${Token}` } : {}),
  });

  const fetchGovernorates = async () => {
    try {
      setGovLoading(true);
      const headers = { Accept: 'application/json', ...(Token ? { Authorization: `Bearer ${Token}` } : {}) };
      const res = await axios.get(GOV_LIST, { headers });
      const data = Array.isArray(res.data) ? res.data : (res.data?.governorates ?? res.data ?? []);
      const normalized = data.map(g => ({ id: g.id, name_ar: g.name_ar ?? g.name ?? '', name_en: g.name_en ?? g.name_en ?? '' }));
      setGovernorates(normalized);
    } catch (err) {
      console.log('fetch governorates error', err.response || err.message || err);
      Alert.alert('خطأ', 'تعذر جلب المحافظات');
    } finally {
      setGovLoading(false);
    }
  };

  const fetchPlaces = async (govId = null) => {
    try {
      if (!refreshing) setLoading(true);
      const headers = { Accept: 'application/json', ...(Token ? { Authorization: `Bearer ${Token}` } : {}) };

      // حاول جلب الأماكن مع باراميتر governorate_id أولاً (إن دعمت الـ API ذلك)
      const params = govId ? { governorate_id: govId } : {};
      let res;

      try {
        res = await axios.get(LIST_URL, { headers, params });
      } catch (e) {
        // في حال رفض الخادم للـ params حاول جلب الكل ثم فلتر محلياً
        console.log('areas request with params failed, falling back to full list', e.response || e.message || e);
        res = await axios.get(LIST_URL, { headers });
      }

      const data = Array.isArray(res.data) ? res.data : (res.data?.areas ?? res.data?.data ?? []);
      const normalized = data.map(p => ({
        id: p.id,
        name_ar: p.name_ar ?? p.name ?? '',
        name_en: p.name_en ?? p.name_en ?? '',
        governorate_id: p.governorate_id ?? (p.governorate?.id ?? null)
      }));

      // إذا جلبنا كل الأماكن وطلبنا فلترة محلية
      const final = govId ? normalized.filter(p => String(p.governorate_id) === String(govId)) : normalized;
      setPlaces(final);
    } catch (err) {
      console.log('fetch places error', err.response || err.message || err);
      Alert.alert('خطأ', 'تعذر جلب الأماكن');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    // جلب المحافظات أولاً
    fetchGovernorates();
    // ثم الأماكن كلها (أو نعرض المحافظات فقط حتى يضغط المستخدم)
    fetchPlaces();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAddModal = () => {
    setIsEditing(false);
    setCurrentNameAr('');
    setCurrentNameEn('');
    setCurrentGovernorateId('');
    setCurrentId(null);
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setIsEditing(true);
    setCurrentNameAr(item.name_ar ?? '');
    setCurrentNameEn(item.name_en ?? '');
    setCurrentGovernorateId(String(item.governorate_id ?? ''));
    setCurrentId(item.id ?? null);
    setModalVisible(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalVisible(false);
    setCurrentNameAr('');
    setCurrentNameEn('');
    setCurrentGovernorateId('');
    setCurrentId(null);
    setIsEditing(false);
    setShowGovernoratePicker(false);
  };

  const handleSubmit = async () => {
    const name_ar = (currentNameAr || '').trim();
    const name_en = (currentNameEn || '').trim();
    const governorate_id = (currentGovernorateId || '').trim();

    if (!name_ar) {
      Alert.alert('خطأ', 'ادخل الاسم بالعربية');
      return;
    }
    if (!governorate_id) {
      Alert.alert('خطأ', 'اختر محافظة');
      return;
    }

    setSubmitting(true);
    try {
      const headers = buildHeaders();
      const formData = new FormData();
      formData.append('name_ar', name_ar);
      formData.append('name_en', name_en);
      formData.append('governorate_id', governorate_id);

      if (isEditing && currentId != null) {
        formData.append('_method', 'PUT');
        const url = `${PUT_BASE}${currentId}`;

        const res = await axios.post(url, formData, { headers });
        const returned = res.data?.area ?? res.data ?? null;
        if (returned && returned.id) {
          setPlaces(prev => prev.map(p => (p.id === returned.id ? {
            id: returned.id,
            name_ar: returned.name_ar ?? returned.name ?? '',
            governorate_id: returned.governorate_id ?? (returned.governorate?.id ?? p.governorate_id)
          } : p)));
        } else {
          setPlaces(prev => prev.map(p => p.id === currentId ? { ...p, name_ar, governorate_id } : p));
        }

        Alert.alert('نجاح', 'تم تحديث المكان');
      } else {
        const res = await axios.post(POST_URL, formData, { headers });
        const returned = res.data?.area ?? res.data ?? null;
        const newItem = returned && returned.id
          ? { id: returned.id, name_ar: returned.name_ar ?? returned.name ?? '', governorate_id: returned.governorate_id ?? (returned.governorate?.id ?? null) }
          : { id: Date.now(), name_ar, governorate_id };

        setPlaces(prev => [newItem, ...prev]);
        Alert.alert('نجاح', 'تم إضافة المكان');
      }

      closeModal();
    } catch (err) {
      console.error('submit place error', err.response || err.message || err);
      const message = err.response?.data?.message
        || (err.response?.data?.errors ? JSON.stringify(err.response.data.errors) : null)
        || err.message
        || 'فشل أثناء الاتصال بالخادم';
      Alert.alert('خطأ', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    if (selectedGovernorateId) fetchPlaces(selectedGovernorateId);
    else fetchPlaces();
  };

  const onGovernoratePress = (govId) => {
    // عند الضغط على محافظة نعينها ونجيب أماكنها
    if (String(selectedGovernorateId) === String(govId)) {
      // إلغاء التحديد
      setSelectedGovernorateId(null);
      fetchPlaces();
    } else {
      setSelectedGovernorateId(govId);
      fetchPlaces(govId);
    }
  };

  const renderPlaceItem = ({ item }) => (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        <Text style={styles.nameText} numberOfLines={1}>{item.name_ar}</Text>
        <Text style={styles.metaText}>معرف المحافظة: {String(item.governorate_id ?? '—')}</Text>
      </View>
      <View style={styles.rowRight}>
        <TouchableOpacity style={styles.editBtn} onPress={() => openEditModal(item)}>
          <Ionicons name="pencil-outline" size={18} color="#007A3d" />
          <Text style={styles.editText}>تعديل</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderGovernorateCard = ({ item }) => (
    <TouchableOpacity style={[styles.govCard, String(selectedGovernorateId) === String(item.id) ? styles.govCardActive : null]} onPress={() => onGovernoratePress(item.id)}>
      <Text style={[styles.govText, String(selectedGovernorateId) === String(item.id) ? styles.govTextActive : null]} numberOfLines={1}>{item.name_ar}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>إدارة الأماكن</Text>
        <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
          <Ionicons name="add-circle" size={22} color="#fff" />
          <Text style={styles.addButtonText}>إضافة مكان</Text>
        </TouchableOpacity>
      </View>

      {/* المحافظات - شريط أفقي */}
      <View style={{ marginBottom: 12 }}>
        {govLoading ? (
          <ActivityIndicator size="small" color="#007A3d" />
        ) : (
          <FlatList
            data={governorates}
            horizontal
            keyExtractor={(item) => String(item.id)}
            renderItem={renderGovernorateCard}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 6 }}
          />
        )}
      </View>

      {/* محتوى رئيسي: إما قائمة المحافظات (اذا لم يتم اختيار محافظة) أو قائمة الأماكن لتلك المحافظة */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#007A3d" />
        </View>
      ) : (
        selectedGovernorateId == null ? (
          // عرض المحافظات بشكل قائمة رأسية (لمن يريد أن يرى كل المحافظات) - هنا نستخدم same governorates data
          <FlatList
            data={governorates}
            keyExtractor={(item) => `gov-${item.id}`}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.row} onPress={() => onGovernoratePress(item.id)}>
                <View style={styles.rowLeft}>
                  <Text style={styles.nameText}>{item.name_ar}</Text>
                </View>
                <View style={styles.rowRight} />
              </TouchableOpacity>
            )}
            contentContainerStyle={governorates.length === 0 && styles.emptyContainer}
            ListEmptyComponent={<Text style={styles.emptyText}>لا توجد محافظات حتى الآن</Text>}
            onRefresh={fetchGovernorates}
            refreshing={govLoading}
          />
        ) : (
          <FlatList
            data={places}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderPlaceItem}
            contentContainerStyle={places.length === 0 && styles.emptyContainer}
            onRefresh={handleRefresh}
            refreshing={refreshing}
            ListEmptyComponent={<Text style={styles.emptyText}>لا توجد أماكن لهذه المحافظة</Text>}
          />
        )
      )}

      {/* Modal for add/edit */}
      <Modal visible={modalVisible} animationType="fade" transparent onRequestClose={closeModal}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalWrapper}>
          <ScrollView contentContainerStyle={styles.modalBackdrop} keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{isEditing ? 'تعديل المكان' : 'إضافة مكان جديد'}</Text>

              <Text style={styles.inputLabel}>الاسم (بالعربية)</Text>
              <TextInput
                value={currentNameAr}
                onChangeText={setCurrentNameAr}
                placeholder="ادخل الاسم بالعربية"
                style={styles.modalInput}
                autoFocus
                textAlign="right"
              />

              <Text style={[styles.inputLabel, { marginTop: 10 }]}>الاسم (بالإنجليزية) — اختياري</Text>
              <TextInput
                value={currentNameEn}
                onChangeText={setCurrentNameEn}
                placeholder="Enter name in English"
                style={styles.modalInput}
                textAlign="right"
              />

              <Text style={[styles.inputLabel, { marginTop: 10 }]}>المحافظة</Text>

              {/* selector simple: اضغط لفتح لائحة المحافظات داخل نفس المودال */}
              <TouchableOpacity style={[styles.modalInput, { justifyContent: 'center' }]} onPress={() => setShowGovernoratePicker(v => !v)}>
                <Text style={{ textAlign: 'right', fontFamily: 'Cairo-Regular' }}>{
                  currentGovernorateId ? (governorates.find(g => String(g.id) === String(currentGovernorateId))?.name_ar ?? currentGovernorateId) : 'اختر محافظة'
                }</Text>
              </TouchableOpacity>

              {showGovernoratePicker && (
                <View style={{ maxHeight: 200, marginTop: 8 }}>
                  <ScrollView>
                    {governorates.map(g => (
                      <TouchableOpacity key={`picker-${g.id}`} style={styles.govPickerItem} onPress={() => { setCurrentGovernorateId(String(g.id)); setShowGovernoratePicker(false); }}>
                        <Text style={styles.govPickerText}>{g.name_ar}</Text>
                      </TouchableOpacity>
                    ))}
                    {governorates.length === 0 && <Text style={{ textAlign: 'center', marginTop: 8 }}>لا توجد محافظات</Text>}
                  </ScrollView>
                </View>
              )}

              <View style={styles.modalActions}>
                <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd' }]} onPress={closeModal} disabled={submitting}>
                  <Text style={[styles.modalBtnText, { color: '#333' }]}>إلغاء</Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#007A3d' }]} onPress={handleSubmit} disabled={submitting}>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 15,  direction: 'rtl' ,paddingTop: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerTitle: { fontSize: 20, fontFamily: 'Cairo-Bold', color: '#333' },
  addButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#007A3d', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  addButtonText: { color: '#fff', fontFamily: 'Cairo-Bold', marginRight: 6 },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { textAlign: 'center', fontFamily: 'Cairo-Regular', color: '#555', marginTop: 20 },

  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderWidth: 1, borderColor: '#eee', borderRadius: 10, marginBottom: 10, backgroundColor: '#fff' },
  rowLeft: { flex: 1, paddingLeft: 8 },
  rowRight: { width: 100, alignItems: 'flex-start' },
  nameText: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#333' },
  metaText: { fontSize: 12, fontFamily: 'Cairo-Regular', color: '#666', marginTop: 4 },

  editBtn: { flexDirection: 'row', alignItems: 'center' },
  editText: { fontFamily: 'Cairo-Bold', color: '#007A3d', marginRight: 6 },

  modalWrapper: { flex: 1 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16 },
  modalTitle: { fontSize: 18, fontFamily: 'Cairo-Bold', color: '#007A3d', marginBottom: 10, textAlign: 'center' },
  inputLabel: { fontFamily: 'Cairo-Bold', color: '#007A3d', marginBottom: 6 },
  modalInput: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, fontFamily: 'Cairo-Regular', textAlign: 'right' },

  modalActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { color: '#fff', fontFamily: 'Cairo-Bold' },

  // governorates UI
  govCard: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#eee', marginHorizontal: 6, backgroundColor: '#fff' },
  govCardActive: { backgroundColor: '#007A3d', borderColor: '#007A3d' },
  govText: { fontFamily: 'Cairo-Bold', color: '#333' },
  govTextActive: { color: '#fff' },

  govPickerItem: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  govPickerText: { textAlign: 'right', fontFamily: 'Cairo-Regular' }
});
