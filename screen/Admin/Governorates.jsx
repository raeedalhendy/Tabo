// src/screens/admin/GovernoratesScreen.js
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

export default function GovernoratesScreen() {
  const { Token } = useContext(AuthContext);

  const [items, setItems] = useState([]); // قائمة المحافظات
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentNameAr, setCurrentNameAr] = useState('');
  const [currentNameEn, setCurrentNameEn] = useState('');
  const [currentId, setCurrentId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const LIST_URL = 'https://7stars-events.com/api/admin/governorates';
  const POST_URL = 'https://7stars-events.com/api/admin/governorates';
  const PUT_BASE = 'https://7stars-events.com/api/admin/governorates/'; // append id

  const buildHeaders = () => ({
    Accept: 'application/json',
    'Content-Type': 'multipart/form-data',
    ...(Token ? { Authorization: `Bearer ${Token}` } : {}),
  });

  const fetchList = async () => {
    try {
      if (!refreshing) setLoading(true);
      const headers = { Accept: 'application/json', ...(Token ? { Authorization: `Bearer ${Token}` } : {}) };
      const res = await axios.get(LIST_URL, { headers });

      // API قد يرجع { governorates: [...] } أو مصفوفة مباشرة أو data
      const raw = Array.isArray(res.data) ? res.data : (res.data?.governorates ?? res.data?.data ?? []);
      const normalized = raw.map(g => ({
        id: g.id,
        name_ar: g.name_ar ?? g.name ?? '',
        name_en: g.name_en ?? g.name_en ?? '',
      }));
      setItems(normalized);
    } catch (err) {
      console.log('fetch governorates error', err.response || err.message || err);
      Alert.alert('خطأ', 'تعذر جلب المحافظات');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAddModal = () => {
    setIsEditing(false);
    setCurrentNameAr('');
    setCurrentNameEn('');
    setCurrentId(null);
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setIsEditing(true);
    setCurrentNameAr(item.name_ar ?? '');
    setCurrentNameEn(item.name_en ?? '');
    setCurrentId(item.id ?? null);
    setModalVisible(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalVisible(false);
    setCurrentNameAr('');
    setCurrentNameEn('');
    setCurrentId(null);
    setIsEditing(false);
  };

  const handleSubmit = async () => {
    const name_ar = (currentNameAr || '').trim();
    const name_en = (currentNameEn || '').trim();

    if (!name_ar) {
      Alert.alert('خطأ', 'ادخل الاسم بالعربية');
      return;
    }

    setSubmitting(true);
    try {
      const headers = buildHeaders();
      const formData = new FormData();
      formData.append('name_ar', name_ar);
      formData.append('name_en', name_en);

      if (isEditing && currentId != null) {
        // محاكاة PUT
        formData.append('_method', 'PUT');
        const url = `${PUT_BASE}${currentId}`;
        const res = await axios.post(url, formData, { headers });

        const ret = res.data?.governorate ?? res.data ?? null;
        if (ret && ret.id) {
          setItems(prev => prev.map(p => (p.id === ret.id ? { id: ret.id, name_ar: ret.name_ar ?? name_ar, name_en: ret.name_en ?? name_en } : p)));
        } else {
          // fallback: تحديث محلي
          setItems(prev => prev.map(p => (p.id === currentId ? { ...p, name_ar, name_en } : p)));
        }
        Alert.alert('نجاح', 'تم تحديث المحافظة');
      } else {
        // إضافة
        const res = await axios.post(POST_URL, formData, { headers });
        const ret = res.data?.governorate ?? res.data ?? null;
        const newItem = ret && ret.id
          ? { id: ret.id, name_ar: ret.name_ar ?? name_ar, name_en: ret.name_en ?? name_en }
          : { id: Date.now(), name_ar, name_en };

        setItems(prev => [newItem, ...prev]);
        Alert.alert('نجاح', 'تم إضافة المحافظة');
      }

      closeModal();
    } catch (err) {
      console.error('submit governorate error', err.response || err.message || err);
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
    fetchList();
  };

  const renderItem = ({ item }) => (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        <Text style={styles.nameText} numberOfLines={1}>{item.name_ar}</Text>
        <Text style={styles.metaText}>EN: {item.name_en || '—'}</Text>
      </View>
      <View style={styles.rowRight}>
        <TouchableOpacity style={styles.editBtn} onPress={() => openEditModal(item)}>
          <Ionicons name="pencil-outline" size={18} color="#007A3d" />
          <Text style={styles.editText}>تعديل</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>إدارة المحافظات</Text>
        <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
          <Ionicons name="add-circle" size={22} color="#fff" />
          <Text style={styles.addButtonText}>إضافة محافظة</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#007A3d" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={items.length === 0 && styles.emptyContainer}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          ListEmptyComponent={<Text style={styles.emptyText}>لا توجد محافظات حتى الآن</Text>}
        />
      )}

      <Modal visible={modalVisible} animationType="fade" transparent onRequestClose={closeModal}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalWrapper}>
          <ScrollView contentContainerStyle={styles.modalBackdrop} keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{isEditing ? 'تعديل المحافظة' : 'إضافة محافظة جديدة'}</Text>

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
  container: { flex: 1, backgroundColor: '#fff', padding: 15,  direction: 'rtl',paddingTop: 20  },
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

  modalActions: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 12 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { color: '#fff', fontFamily: 'Cairo-Bold' },
});
