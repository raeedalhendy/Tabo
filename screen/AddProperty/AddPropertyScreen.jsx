import React, { useEffect, useState, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../../Hooks/AuthProvider'; // 👈 تأكد من المسار الصحيح

export default function AddPropertyScreen({ navigation }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { Token } = useContext(AuthContext); // 👈 جبت التوكن

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await axios.get('https://7stars-events.com/api/categories_home');
        const data = response.data.categories;
        setCategories(data);
      } catch (err) {
        console.error(err);
        setError('تعذر جلب الفئات');
        Alert.alert('خطأ', 'تعذر جلب الفئات من الخادم');
      } finally {
        setLoading(false);
      }
    };
    fetchCategories();
  }, []);

  const handleSelect = (category) => {
    if (!Token) {
      Alert.alert(
        'تسجيل الدخول مطلوب',
        'يجب تسجيل الدخول أولاً لإضافة عقار',
        [
          { text: 'إلغاء', style: 'cancel' },
          {
            text: 'تسجيل الدخول',
            onPress: () => navigation.navigate('Login'),
          },
        ]
      );
      return; // ⛔ ما يروح عالصفحة
    }

    navigation.navigate('PropertyForm', {
      categoryId: category.id,
      categoryName: category.name_ar,
    });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007A3d" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>اختر الفئة</Text>
      <FlatList
        showsVerticalScrollIndicator={false}
        data={categories}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.item} onPress={() => handleSelect(item)}>
            <Text style={styles.itemText}>{item.name_ar}</Text>
            <Ionicons name="chevron-forward" size={20} color="#007A3d" />
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingLeft: 8, paddingRight: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { fontSize: 20, fontFamily: 'Cairo-Bold', textAlign: 'center', marginBottom: 10 },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10 },
  itemText: { fontSize: 16, fontFamily: 'Cairo-Bold', color: "#007A3d" },
  separator: { height: 1, backgroundColor: '#ddd', marginHorizontal: 15 },
  errorText: { color: 'red', fontFamily: 'Cairo-Bold' },
});
