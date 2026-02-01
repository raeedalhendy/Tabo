// src/screens/admin/PackagesScreen.js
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

export default function PackagesScreen() {
  const { Token } = useContext(AuthContext);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [currentName, setCurrentName] = useState('');
  const [currentDuration, setCurrentDuration] = useState('');
  const [currentMaxActive, setCurrentMaxActive] = useState('');
  const [currentPrice, setCurrentPrice] = useState('');
  const [currentId, setCurrentId] = useState(null);

  const [submitting, setSubmitting] = useState(false);

  const LIST_URL = 'https://7stars-events.com/api/admin/packages';
  const POST_URL = 'https://7stars-events.com/api/admin/packages';
  const PUT_BASE = 'https://7stars-events.com/api/admin/packages/'; // append id

  const fetchList = async () => {
    try {
      if (!refreshing) setLoading(true);
      const headers = { Accept: 'application/json', ...(Token ? { Authorization: `Bearer ${Token}` } : {}) };
      const res = await axios.get(LIST_URL, { headers });

      const raw = Array.isArray(res.data) ? res.data : (res.data?.packages ?? res.data?.data ?? []);
      const normalized = raw.map(p => ({
        id: p.id,
        name: p.name ?? '',
        duration_days: p.duration_days ?? '',
        max_active_days: p.max_active_days ?? '',
        price: p.price ?? '',
      }));
      setItems(normalized);
    } catch (err) {
      console.log('fetch packages error', err.response || err.message || err);
      Alert.alert('خطأ', 'تعذر جلب الباكجات');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchList();
  }, []);

  const openAddModal = () => {
    setIsEditing(false);
    setCurrentName('');
    setCurrentDuration('');
    setCurrentMaxActive('');
    setCurrentPrice('');
    setCurrentId(null);
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setIsEditing(true);
    setCurrentName(item.name ?? '');
    setCurrentDuration(item.duration_days ? String(item.duration_days) : '');
    setCurrentMaxActive(item.max_active_days ? String(item.max_active_days) : '');
    setCurrentPrice(item.price ? String(item.price) : '');
    setCurrentId(item.id ?? null);
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    const name = (currentName || '').trim();
    const duration_days = (currentDuration || '').trim();
    const max_active_days = (currentMaxActive || '').trim();
    const price = (currentPrice || '').trim();

    if (!name) {
      Alert.alert('خطأ', 'ادخل اسم الباكج');
      return;
    }
    if (!duration_days) {
      Alert.alert('خطأ', 'ادخل مدة الباكج');
      return;
    }
    if (!max_active_days) {
      Alert.alert('خطأ', 'ادخل الحد الأقصى لأيام التفعيل');
      return;
    }
    if (!price) {
      Alert.alert('خطأ', 'ادخل السعر');
      return;
    }

    setSubmitting(true);
    try {
      const headers = {
        Accept: 'application/json',
        'Content-Type': 'multipart/form-data',
        ...(Token ? { Authorization: `Bearer ${Token}` } : {}),
      };

      const formData = new FormData();
      formData.append('name', name);
      formData.append('duration_days', duration_days);
      formData.append('max_active_days', max_active_days);
      formData.append('price', price);

      if (isEditing && currentId != null) {
        formData.append('_method', 'PUT');
        const url = `${PUT_BASE}${currentId}`;
        const res = await axios.post(url, formData, { headers });
        const ret = res.data?.package ?? res.data ?? null;

        if (ret && ret.id) {
          setItems(prev =>
            prev.map(p =>
              p.id === ret.id ? ret : p
            )
          );
        }
        Alert.alert('نجاح', 'تم تحديث الباكج');
      } else {
        const res = await axios.post(POST_URL, formData, { headers });
        const ret = res.data?.package ?? res.data ?? null;
        const newItem = ret && ret.id ? ret : { id: Date.now(), name, duration_days, max_active_days, price };

        setItems(prev => [newItem, ...prev]);
        Alert.alert('نجاح', 'تم إضافة الباكج');
      }

      setModalVisible(false);
    } catch (err) {
      console.error('submit package error', err.response || err.message || err);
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
        <Text style={styles.nameText}>{item.name}</Text>
        <Text style={styles.metaText}>المدة: {item.duration_days} يوم</Text>
        <Text style={styles.metaText}>الحد الأقصى: {item.max_active_days} يوم</Text>
        <Text style={styles.metaText}>السعر: {item.price}</Text>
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
        <Text style={styles.headerTitle}>إدارة الباكجات</Text>
        <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
          <Ionicons name="add-circle" size={22} color="#fff" />
          <Text style={styles.addButtonText}>إضافة باكج</Text>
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
          ListEmptyComponent={<Text style={styles.emptyText}>لا توجد باكجات حتى الآن</Text>}
        />
      )}

      <Modal visible={modalVisible} animationType="fade" transparent onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalWrapper}>
          <ScrollView contentContainerStyle={styles.modalBackdrop} keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{isEditing ? 'تعديل الباكج' : 'إضافة باكج جديد'}</Text>

              <Text style={styles.inputLabel}>اسم الباكج</Text>
              <TextInput
                value={currentName}
                onChangeText={setCurrentName}
                placeholder="ادخل اسم الباكج"
                style={styles.modalInput}
                textAlign="right"
              />

              <Text style={[styles.inputLabel, { marginTop: 10 }]}>المدة (أيام)</Text>
              <TextInput
                value={currentDuration}
                onChangeText={setCurrentDuration}
                placeholder="ادخل عدد الأيام"
                keyboardType="numeric"
                style={styles.modalInput}
                textAlign="right"
              />

              <Text style={[styles.inputLabel, { marginTop: 10 }]}>الحد الأقصى لأيام التفعيل</Text>
              <TextInput
                value={currentMaxActive}
                onChangeText={setCurrentMaxActive}
                placeholder="ادخل الحد الأقصى"
                keyboardType="numeric"
                style={styles.modalInput}
                textAlign="right"
              />

              <Text style={[styles.inputLabel, { marginTop: 10 }]}>السعر</Text>
              <TextInput
                value={currentPrice}
                onChangeText={setCurrentPrice}
                placeholder="ادخل السعر"
                keyboardType="numeric"
                style={styles.modalInput}
                textAlign="right"
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd' }]}
                  onPress={() => setModalVisible(false)}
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 15, direction: 'rtl',paddingTop: 20  },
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
