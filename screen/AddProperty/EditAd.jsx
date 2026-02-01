// src/screens/Ads/EditAdScreen.js
import React, { useEffect, useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback,
  Image,
  Linking
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { AuthContext } from '../../Hooks/AuthProvider';
import SelectMap from '../Map/SelectMap';

const IMAGE_BASE_URL = 'https://7stars-events.com/storage/';

export default function EditAdScreen({ route, navigation }) {
  const { adId } = route.params;
  const { Token } = useContext(AuthContext);

  const [loading, setLoading] = useState(true);
  const [areas, setAreas] = useState([]);
  const [governorates, setGovernorates] = useState([]);
  const [selectedGov, setSelectedGov] = useState(null);
  const [selectedArea, setSelectedArea] = useState(null);

  // toggle between manual input vs map
  const [useMap, setUseMap] = useState(false);
  const [location, setLocation] = useState(null); // { latitude, longitude }

  const [form, setForm] = useState({
    area_id: '',
    title: '',
    address: '',
    description: '',
    price: '',
    currency: 'SYP', // new: currency selection (SYP or USD)
    contact_info: '',
    listing_type: '',
    floor: '',
    rooms: '',
    space: '',
    bearings: '',
    taboo: '',
    images: [],
    latitude: '',
    longitude: '',
    url: '' // <-- added URL field
  });
  const [submitting, setSubmitting] = useState(false);

  const [deletedImages, setDeletedImages] = useState([]);

  const typeMap = {
    'عن طريق التطبيق': 'through_us',
    'عن طريق المالك': 'by_owner'
  };
  const labelMap = {
    title: 'عنوان الإعلان',
    address: 'الموقع',
    description: 'وصف إضافي',
    price: 'السعر',
    contact_info: 'معلومات التواصل',
    floor: 'الطابق',
    rooms: 'عدد الغرف',
    space: 'المساحة (م²)',
    bearings: 'الاتجاه',
    taboo: 'حالة سند الملكية (الطابو)'
  };
  const bearingsOptions = [
    'شمال','جنوب','شرق','غرب','شمالي شرقي','شمالي غربي','جنوبي شرقي','جنوبي غربي'
  ];
  const tabooOptions = [
    { label: 'طابو أخضر', value: 'طابو أخضر' },
    { label: 'حكم محكمة', value: 'حكم محكمة' },
    { label: 'كاتب بالعدل', value: 'كاتب بالعدل' },
    { label: 'لا يوجد', value: 'لا يوجد' }
  ];

  const floors = ['0','1','2','3','4','5','6','7','8','9','10'];
  const roomsCount = ['1','2','3','4','5','6','7','8','9','10'];

  const parseLatLngFromString = (s) => {
    if (!s || typeof s !== 'string') return null;
    const m = s.match(/(-?\d+(\.\d+)?)[^\d\-.,]*[,; ]+[^\d\-.,]*(-?\d+(\.\d+)?)/);
    if (!m) return null;
    const a = Number(m[1]);
    const b = Number(m[3]);
    if (Number.isFinite(a) && Number.isFinite(b)) return { latitude: a, longitude: b };
    return null;
  };

  const parsePriceAndCurrency = (raw) => {
    if (raw === undefined || raw === null) return { amount: null, currency: null, rawString: '' };
    const s = String(raw).trim();

    if (/\$/.test(s)) {
      const m = s.match(/([\d\.,]+)/);
      const num = m ? parseFloat(m[1].replace(/,/g, '')) : NaN;
      return { amount: Number.isFinite(num) ? num : null, currency: 'USD', rawString: s };
    }

    if (/USD/i.test(s)) {
      const m = s.match(/([\d\.,]+)/);
      const num = m ? parseFloat(m[1].replace(/,/g, '')) : NaN;
      return { amount: Number.isFinite(num) ? num : null, currency: 'USD', rawString: s };
    }

    if (/SYP|ل\.?س|ليره|ليرة|ل س|ل\. س/i.test(s)) {
      const m = s.match(/([\d\.,]+)/);
      const num = m ? parseFloat(m[1].replace(/,/g, '')) : NaN;
      return { amount: Number.isFinite(num) ? num : null, currency: 'SYP', rawString: s };
    }

    const m = s.match(/^-?[\d\.,]+/);
    if (m) {
      const num = parseFloat(m[0].replace(/,/g, ''));
      return { amount: Number.isFinite(num) ? num : null, currency: null, rawString: s };
    }

    return { amount: null, currency: null, rawString: s };
  };

  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('الصلاحيات', 'نحتاج صلاحية الوصول للصور');
      }
    })();

    (async () => {
      setLoading(true);
      try {
        // fetch areas
        const resAreas = await axios.get('https://7stars-events.com/api/areas_home', {
          headers: { Authorization: `Bearer ${Token}` }
        });
        const list = Array.isArray(resAreas.data.areas) ? resAreas.data.areas : [];
        setAreas(list);
        const mapGov = {};
        list.forEach(a => {
          const g = a.governorate;
          if (g && !mapGov[g.id]) mapGov[g.id] = { id: g.id, name_ar: g.name_ar };
        });
        setGovernorates(Object.values(mapGov));
      } catch (e) {
        console.log('areas load error', e);
        Alert.alert('خطأ', 'تعذر جلب المحافظات/المناطق');
      }

      try {
        const token = await AsyncStorage.getItem('Token') || Token;
        const { data } = await axios.get(`https://7stars-events.com/api/ads/${adId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        const existingImages = Array.isArray(data.images)
          ? data.images.map(img => {
              const id = img.id ?? img.image_id ?? null;
              const path = img.path ?? img.url ?? img; // fallback if string
              return id ? { id, path } : { path };
            })
          : [];

        let lat = data.latitude ?? data.lat ?? data.latitud ?? data._norm_latitude ?? undefined;
        let lng = data.longitude ?? data.lng ?? data.lon ?? data._norm_longitude ?? undefined;

        if ((!lat || !lng) && (data.address && typeof data.address === 'string')) {
          const parsed = parseLatLngFromString(data.address);
          if (parsed) {
            lat = parsed.latitude;
            lng = parsed.longitude;
          }
        }

        const hasCoords = lat !== undefined && lat !== null && lng !== undefined && lng !== null;
        if (hasCoords) {
          setLocation({ latitude: Number(lat), longitude: Number(lng) });
        } else {
          const parsed2 = parseLatLngFromString(data.address);
          if (parsed2) {
            setLocation({ latitude: parsed2.latitude, longitude: parsed2.longitude });
          }
        }

        const parsedPrice = parsePriceAndCurrency(data.price ?? data.price_raw ?? data.price_string ?? '');
        const priceValue = parsedPrice.amount !== null ? String(Math.round(parsedPrice.amount)) : (data.price ? String(data.price) : '');

        let contactValue = '';
        if (typeof data.contact_info === 'string' && data.contact_info.trim()) contactValue = data.contact_info.trim();
        else if (Array.isArray(data.contact_info) && data.contact_info.length) contactValue = data.contact_info.join(',');
        else if (data.contact) contactValue = String(data.contact);
        else if (data.phone) contactValue = String(data.phone);
        else if (data.mobile) contactValue = String(data.mobile);

        setForm({
          area_id: data.area_id ?? '',
          title: data.title ?? '',
          address: data.address ?? '',
          description: data.description ?? '',
          price: priceValue,
          currency: parsedPrice.currency ?? 'SYP',
          contact_info: contactValue ?? '',
          listing_type: data.listing_type ?? '',
          floor: data.floor != null ? String(data.floor) : '',
          rooms: data.rooms != null ? String(data.rooms) : '',
          space: data.space != null ? String(data.space) : '',
          bearings: data.bearings ?? '',
          taboo: data.Taboo ?? '',
          images: existingImages,
          latitude: (lat !== undefined && lat !== null) ? String(lat) : '',
          longitude: (lng !== undefined && lng !== null) ? String(lng) : '',
          url: data.url ?? '' // <-- load url from server if present
        });

        setSelectedGov(data.area?.governorate_id ?? null);
        setSelectedArea(data.area_id ?? null);

        const parsedFromAddress = parseLatLngFromString(data.address);
        const shouldOpenMap = (lat !== undefined && lng !== undefined && lat !== null && lng !== null) || !!parsedFromAddress;
        setUseMap(Boolean(shouldOpenMap));
      } catch (e) {
        console.log('fetch ad error', e);
        Alert.alert('خطأ', 'تعذر جلب بيانات الإعلان');
      } finally {
        setLoading(false);
      }
    })();
  }, [adId, Token]);

  const handleChange = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const getImageUri = (item) => {
    if (!item) return null;
    if (item.uri) return item.uri;
    if (item.path && (item.path.startsWith('http') || item.path.startsWith('https'))) return item.path;
    if (item.path) {
      let p = item.path;
      if (p.includes('storage/')) p = p.split('storage/').pop();
      p = p.replace(/^\/+/, '');
      return `${IMAGE_BASE_URL}${p}`;
    }
    return null;
  };

  const removeImageAt = (index) => {
    setForm(prev => {
      const images = [...prev.images];
      const removed = images.splice(index, 1)[0];
      if (removed) {
        const identifier = removed.id ?? removed.path ?? null;
        if (identifier) {
          setDeletedImages(prev => (prev.includes(identifier) ? prev : [...prev, identifier]));
        }
      }
      return { ...prev, images };
    });
  };

  const pickImages = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 1
      });
      if (!result.canceled && Array.isArray(result.assets)) {
        const comps = await Promise.all(
          result.assets.map(a =>
            ImageManipulator.manipulateAsync(a.uri, [], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG })
          )
        );
        setForm(prev => ( {
          ...prev,
          images: [...prev.images, ...comps.map(c => ({ uri: c.uri }))]
        } ));
      }
    } catch (e) {
      console.log('pickImages error', e);
      Alert.alert('خطأ', 'تعذر اختيار الصور');
    }
  };

  const onLocationSelected = ({ latitude, longitude }, { fromMap = true } = {}) => {
    if (!latitude || !longitude) return;
    const latStr = String(Number(latitude));
    const lngStr = String(Number(longitude));
    setLocation({ latitude: Number(latitude), longitude: Number(longitude) });
    handleChange('latitude', latStr);
    handleChange('longitude', lngStr);

    if (fromMap) {
      handleChange('address', `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`);
    }
  };

  const goBackAndRefresh = () => {
    try {
      const state = navigation.getState();
      const routes = state.routes;
      const idx = state.index;
      if (idx > 0) {
        const prev = routes[idx - 1];
        navigation.navigate(prev.name, { ...(prev.params || {}), refresh: Date.now() });
      } else {
        navigation.goBack();
      }
    } catch (e) {
      navigation.goBack();
    }
  };

  const isLikelyWebPage = (u) => {
    if (!u || typeof u !== 'string') return false;
    return /^https?:\/\//i.test(u);
  };

  const openExternal = async (u) => {
    if (!u) return;
    try {
      const can = await Linking.canOpenURL(u);
      if (can) await Linking.openURL(u);
      else Alert.alert('لا يمكن فتح الرابط', 'الرابط غير صالح أو لا يمكن فتحه على هذا الجهاز.');
    } catch (e) {
      Alert.alert('خطأ', 'تعذّر فتح الرابط الخارجي.');
    }
  };

  const handleSubmit = async () => {
    for (const field of ['title','description','price','contact_info','listing_type','floor','rooms','space','bearings','taboo']) {
      if (!form[field]) {
        Alert.alert('خطأ', `يرجى ملء حقل ${labelMap[field] ?? field}`);
        return;
      }
    }
    if (!selectedGov) { Alert.alert('خطأ', 'اختر المحافظة'); return; }
    if (!selectedArea) { Alert.alert('خطأ', 'اختر المنطقة'); return; }

    setSubmitting(true);
    try {
      const token = await AsyncStorage.getItem('Token') || Token;
      const formData = new FormData();
      formData.append('_method', 'PUT');
      formData.append('area_id', selectedArea);
      formData.append('title', form.title);
      formData.append('address', form.address);
      formData.append('description', form.description);

      const priceString = `${form.price} ${form.currency}`;
      formData.append('price', priceString);

      const contactToSend = typeof form.contact_info === 'string' ? form.contact_info.trim() : String(form.contact_info);
      formData.append('contact_info', contactToSend);

      formData.append('listing_type', form.listing_type);
      formData.append('floor', form.floor);
      formData.append('rooms', form.rooms);
      formData.append('space', form.space);
      formData.append('bearings', form.bearings);
      formData.append('Taboo', form.taboo);

      // include URL field (simple trim)
      if (form.url && String(form.url).trim() !== '') {
        formData.append('url', String(form.url).trim());
      } else {
        // ensure we send empty string if user cleared it (backend might want to clear stored url)
        formData.append('url', '');
      }

      if (form.latitude) formData.append('latitude', form.latitude);
      if (form.longitude) formData.append('longitude', form.longitude);

      let newImageIndex = 0;
      form.images.forEach((image) => {
        if (image.uri) {
          const uri = Platform.OS === 'android' ? image.uri : image.uri.replace('file://', '');
          formData.append('images[]', { uri, name: `img_new_${newImageIndex}.jpg`, type: 'image/jpeg' });
          newImageIndex++;
        }
      });

      form.images.forEach((image) => {
        if (image.id) {
          formData.append('existing_images[]', image.id);
        } else if (image.path) {
          formData.append('existing_images[]', image.path);
        }
      });

      deletedImages.forEach(identifier => {
        formData.append('deleted_images[]', identifier);
      });

      console.log('Submitting: ', {
        area_id: selectedArea, title: form.title, address: form.address,
        priceString, latitude: form.latitude, longitude: form.longitude,
        existing: form.images.filter(i => i.id || i.path).map(i => i.id ?? i.path),
        newCount: form.images.filter(i => i.uri).length,
        deleted: deletedImages,
        contact: contactToSend,
        url: form.url
      });

      await axios.post(
        `https://7stars-events.com/api/ads/${adId}`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      Alert.alert('نجاح', 'تم تحديث الإعلان');
      goBackAndRefresh();
    } catch (err) {
      console.error('Update error:', err.response || err.message || err);
      Alert.alert('خطأ', err.response?.data?.message || err.message || 'فشل أثناء تحديث الإعلان');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007A3d" />
      </View>
    );
  }

  const filteredAreas = areas.filter(a => a.governorate_id === selectedGov);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            disabled={loading}
          >
            <Ionicons name="arrow-back" size={24} color="#007A3d" />
            <Text style={styles.backText}>رجوع</Text>
          </TouchableOpacity>

          <Text style={styles.heading}>تعديل إعلان: {form.title}</Text>

          {/* المحافظة */}
          <Text style={styles.label}>المحافظة الحالية</Text>
          {selectedGov && (
            <Text style={styles.currentText}>
              {governorates.find(g => g.id === selectedGov)?.name_ar}
            </Text>
          )}
          <Text style={styles.label}>اختر المحافظة</Text>
          <View style={styles.selectContainer}>
            {governorates.map(g => (
              <TouchableOpacity
                key={g.id}
                style={[styles.selectItem, selectedGov === g.id && styles.selected]}
                onPress={() => { setSelectedGov(g.id); setSelectedArea(null); handleChange('area_id',''); }}
              >
                <Text style={styles.selectText}>{g.name_ar}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* المنطقة */}
          {selectedGov && (
            <>
              <Text style={styles.label}>المنطقة الحالية</Text>
              {selectedArea && <Text style={styles.currentText}>{areas.find(a => a.id === selectedArea)?.name_ar}</Text>}
              <Text style={styles.label}>اختر المنطقة</Text>
              <View style={styles.selectContainer}>
                {filteredAreas.map(a => (
                  <TouchableOpacity key={a.id} style={[styles.selectItem, selectedArea === a.id && styles.selected]} onPress={() => { setSelectedArea(a.id); handleChange('area_id', a.id); }}>
                    <Text style={styles.selectText}>{a.name_ar}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* toggle manual / map */}
          <Text style={styles.label}>طريقة إدخال الموقع</Text>
          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[styles.toggleBtn, !useMap && styles.toggleActive]}
              onPress={() => setUseMap(false)}
            >
              <Text style={[styles.toggleText, !useMap && styles.toggleTextActive]}>يدوي</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, useMap && styles.toggleActive]}
              onPress={() => setUseMap(true)}
            >
              <Text style={[styles.toggleText, useMap && styles.toggleTextActive]}>على الخريطة</Text>
            </TouchableOpacity>
          </View>

          {/* الموقع (يدوي) أو الخريطة */}
          {!useMap ? (
            <View>
              <Text style={styles.label}>الموقع (عنوان / إحداثيات)</Text>
              <TextInput
                style={styles.input}
                value={form.address}
                onChangeText={t => handleChange('address', t)}
                placeholder="أدخل الموقع يدوٍ (مثال: دمشق، شارع ما...)"
                placeholderTextColor="#6a6868ff"
              />
              {form.address ? (
                <Text style={styles.coordText}>
                  {parseLatLngFromString(form.address) ? `اكتشاف إحداثيات: ${parseLatLngFromString(form.address).latitude.toFixed(6)}, ${parseLatLngFromString(form.address).longitude.toFixed(6)}` : ''}
                </Text>
              ) : null}
            </View>
          ) : (
            <View>
              <Text style={styles.label}>اختر الموقع على الخريطة</Text>
              <SelectMap onLocationSelected={onLocationSelected} initialLocation={location} />
              <TextInput
                style={styles.input}
                value={form.address}
                onChangeText={t => handleChange('address', t)}
                placeholder="العنوان سيُملأ تلقائيًا بعد اختيار الموقع"
                placeholderTextColor="#6a6868ff"
              />
              {location && (
                <Text style={styles.coordText}>
                  إحداثيات: {Number(location.latitude).toFixed(6)}, {Number(location.longitude).toFixed(6)}
                </Text>
              )}
            </View>
          )}

          {/* باقي الحقول */}
          {['title','description','contact_info','space'].map(f => (
            <View key={f} style={styles.inputGroup}>
              <Text style={styles.label}>{labelMap[f]}</Text>
              <TextInput
                style={[styles.input, f === 'description' && { height: 100 }]}
                value={form[f]}
                onChangeText={t => handleChange(f, t)}
                placeholder={labelMap[f]}
                keyboardType={f === 'contact_info' ? 'phone-pad' : (f === 'space' ? 'numeric' : 'default')}
                multiline={f === 'description'}
                placeholderTextColor="#6a6868ff"
              />
            </View>
          ))}

          {/* URL input (new) */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>رابط فيديو / ميديا (اختياري)</Text>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center' }}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={form.url}
                onChangeText={t => handleChange('url', t)}
                placeholder="أدخل رابط إنستاغرام، فيسبوك، يوتيوب أو رابط ملف فيديو مباشر"
                autoCapitalize="none"
                keyboardType="url"
                placeholderTextColor="#6a6868ff"
              />
              <TouchableOpacity
                onPress={() => {
                  if (!form.url || !isLikelyWebPage(form.url)) {
                    Alert.alert('رابط غير صالح', 'لا يوجد رابط صالح لفتحه.');
                    return;
                  }
                  openExternal(form.url);
                }}
                style={{ marginLeft: 8, padding: 8, backgroundColor: '#007A3d', borderRadius: 8 }}
              >
                <Ionicons name="open-outline" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
            <Text style={{ fontFamily: 'Cairo-Regular', color: '#666', marginTop: 6 }}>
              ضع رابط مشاركة من إنستاغرام/فيسبوك/يوتيوب أو رابط ملف فيديو مباشر (mp4) — هذا الحقل اختياري.
            </Text>
          </View>

          {/* السعر + عملة */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{labelMap.price}</Text>
            <TextInput
              style={styles.input}
              value={form.price}
              onChangeText={t => handleChange('price', t.replace(/[^0-9]/g, ''))}
              placeholder="أدخل السعر (أرقام فقط)"
              keyboardType="numeric"
              placeholderTextColor="#6a6868ff"
            />
            <View style={styles.currencyRow}>
              <TouchableOpacity
                style={[styles.currencyBtn, form.currency === 'SYP' && styles.currencySelected]}
                onPress={() => handleChange('currency', 'SYP')}
              >
                <Text style={[styles.currencyText, form.currency === 'SYP' && styles.currencyTextSelected]}>ل.س</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.currencyBtn, form.currency === 'USD' && styles.currencySelected]}
                onPress={() => handleChange('currency', 'USD')}
              >
                <Text style={[styles.currencyText, form.currency === 'USD' && styles.currencyTextSelected]}>دولار</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* الطابق */}
          <Text style={styles.label}>الطابق</Text>
          <View style={styles.selectContainer}>
            {floors.map(n => {
              const label = n === '0' ? 'أرضي' : n;
              return (
                <TouchableOpacity
                  key={n}
                  style={[styles.selectItem, form.floor === n && styles.selected]}
                  onPress={() => handleChange('floor', n)}
                >
                  <Text style={styles.selectText}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* الغرف */}
          <Text style={styles.label}>عدد الغرف</Text>
          <View style={styles.selectContainer}>
            {roomsCount.map(n => (
              <TouchableOpacity
                key={n}
                style={[styles.selectItem, form.rooms === n && styles.selected]}
                onPress={() => handleChange('rooms', n)}
              >
                <Text style={styles.selectText}>{n}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>الاتجاه</Text>
          <View style={styles.selectContainer}>
            {bearingsOptions.map(dir => (
              <TouchableOpacity key={dir} style={[styles.selectItem, form.bearings === dir && styles.selected]} onPress={() => handleChange('bearings', dir)}>
                <Text style={styles.selectText}>{dir}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>نوع الإعلان</Text>
          <View style={styles.selectContainer}>
            {Object.keys(typeMap).map(labelKey => (
              <TouchableOpacity key={labelKey} style={[styles.selectItem, form.listing_type === typeMap[labelKey] && styles.selected]} onPress={() => handleChange('listing_type', typeMap[labelKey])}>
                <Text style={styles.selectText}>{labelKey}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>{labelMap.taboo}</Text>
          <View style={styles.selectContainer}>
            {tabooOptions.map(opt => (
              <TouchableOpacity key={opt.value} style={[styles.selectItem, form.taboo === opt.value && styles.selected]} onPress={() => handleChange('taboo', opt.value)}>
                <Text style={styles.selectText}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>الصور</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesPreview}>
            {form.images.map((item, i) => {
              const imageUri = getImageUri(item);
              return (
                <View key={i} style={{ marginRight: 8, position: 'relative' }}>
                  {imageUri ? (
                    <Image source={{ uri: imageUri }} style={styles.imageThumb} resizeMode="cover" />
                  ) : (
                    <View style={[styles.imageThumb, styles.placeholder]}>
                      <Text style={styles.placeholderText}>لا توجد صورة</Text>
                    </View>
                  )}
                  <TouchableOpacity style={styles.removeImageBtn} onPress={() => removeImageAt(i)}>
                    <Ionicons name="close-circle" size={20} color="#ff4757" />
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>

          <TouchableOpacity style={styles.imageButton} onPress={pickImages}>
            <Ionicons name="images" size={20} color="#fff" />
            <Text style={styles.imageButtonText}>اختر صور</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={submitting}>
            <Text style={styles.buttonText}>{submitting ? 'جاري التحديث...' : 'تحديث الإعلان'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, paddingLeft: 8, paddingRight: 8,  paddingBottom:30, backgroundColor: '#fff',  direction: 'rtl' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  heading: { fontSize: 18, fontFamily: 'Cairo-Bold', marginBottom: 15, color: '#007A3d' },
  label: { fontSize: 14, fontFamily: 'Cairo-Bold', marginVertical: 5, color: '#007A3d' },
  currentText: { fontSize: 14, fontFamily: 'Cairo-Regular', marginBottom: 10, color: '#555' },
  selectContainer: { flexDirection: 'row-reverse', flexWrap: 'wrap' },
  selectItem: { padding: 10, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, margin: 5 },
  selected: { borderColor: '#007A3d', backgroundColor: '#e6f4ea' },
  selectText: { fontFamily: 'Cairo-Regular' },
  inputGroup: { marginVertical: 8 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, fontFamily: 'Cairo-Regular', textAlignVertical: 'top' ,},
  imageButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#007A3d', padding: 10, borderRadius: 8, marginVertical: 10 },
  imageButtonText: { color: '#fff', fontFamily: 'Cairo-Bold', marginLeft: 5 },
  imagesPreview: { flexDirection: 'row', marginVertical: 5 },
  imageThumb: { width: 70, height: 80, borderRadius: 4, marginTop: 5 },
  placeholder: { backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center' },
  placeholderText: { fontSize: 12, color: '#999' },
  button: { backgroundColor: '#007A3d', padding: 15, borderRadius: 8, marginTop: 20 },
  buttonText: { color: '#fff', fontFamily: 'Cairo-Bold', textAlign: 'center' },
  removeImageBtn: { position: 'absolute', top: 0, right: 0, zIndex: 10, backgroundColor: 'transparent' },

  toggleContainer: { flexDirection: 'row-reverse', marginBottom: 10 },
  toggleBtn: { paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, marginLeft: 8 },
  toggleActive: { backgroundColor: '#007A3d', borderColor: '#007A3d' },
  toggleText: { fontFamily: 'Cairo-Bold', color: '#333' },
  toggleTextActive: { color: '#fff' },

  coordText: { fontSize: 12, fontFamily: 'Cairo-Regular', color: '#555', marginTop: 4 },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom:20,
  },
  backText: {
    fontSize: 16,
    color: '#007A3d',
    fontFamily: 'Cairo-SemiBold',
    marginRight: 5,
  },

  /* currency styles */
  currencyRow: { flexDirection: 'row-reverse', marginTop: 8   },
  currencyBtn: { paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, marginLeft: 8 },
  currencySelected: { backgroundColor: '#007A3d', borderColor: '#007A3d' },
  currencyText: { fontFamily: 'Cairo-Regular', color: '#333' },
  currencyTextSelected: { color: '#fff' },
});
