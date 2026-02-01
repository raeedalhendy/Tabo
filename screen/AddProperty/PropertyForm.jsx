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
  Linking,
  Modal,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { AuthContext } from '../../Hooks/AuthProvider';
import SelectMap from '../Map/SelectMap'; // تأكد المسار إذا مكان المكوّن مختلف
import { AdsContext } from '../../Hooks/AdsContext'; // عدّل المسار حسب مشروعك

export default function PropertyForm({ route, navigation }) {
  const { categoryId, categoryName } = route.params || {};
  const { Token } = useContext(AuthContext);
  const { addAd, refreshAds } = useContext(AdsContext); // استخدم addAd لتحديث الواجهة فوراً

  // Loading state
  const [areas, setAreas] = useState([]);
  const [governorates, setGovernorates] = useState([]);
  const [selectedGov, setSelectedGov] = useState(null);
  const [loading, setLoading] = useState(true);

  // Form fields (مضاف url هنا)
  const [form, setForm] = useState({
    area_id: '',
    title: '',
    address: '',
    description: '',
    price: '',        // الرقم فقط
    currency: 'SYP',  // 'SYP' أو 'USD' — الافتراضي ليرة سورية
    contact_info: '',
    listing_type: '',
    floor: '',
    rooms: '',
    space: '',
    bearings: '',
    images: [],
    latitude: '',
    longitude: '',
    taboo: '', // المستخدم يختار القيمة
    url: '',   // <-- الحقل الجديد: رابط فيديو/ميديا (فيسبوك/انستا/يوتيوب...)
  });
  const [submitting, setSubmitting] = useState(false);
  const [location, setLocation] = useState(null);

  // toggle between manual input vs map
  const [useMap, setUseMap] = useState(false);

  // Listing info modal state
  const [showListingInfoModal, setShowListingInfoModal] = useState(false);
  const [listingInfoType, setListingInfoType] = useState(null); // 'through_us' | 'by_owner'

  // Maps for labels and types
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
    taboo: 'حالة سند الملكية (الطابو)',
    url: 'رابط خارجي (فيديو/ميديا)'
  };

  const tabooOptions = [
    { label: 'طابو أخضر', value: 'طابو أخضر' },
    { label: 'حكم محكمة', value: 'حكم محكمة' },
    { label: 'كاتب بالعدل', value: 'كاتب بالعدل' },
    { label: 'لا يوجد', value: 'لا يوجد' }
  ];

  const bearingsOptions = ['شمال','جنوب','شرق','غرب','شمالي شرقي','شمالي غربي','جنوبي شرقي','جنوبي غربي'];
  const floors = ['0','1','2','3','4','5','6','7','8','9','10'];
  const roomsCount = ['1','2','3','4','5','6','7','8','9','10'];

  // Fetch areas and governorates
  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('الصلاحيات', 'نحتاج صلاحية الوصول للصور');
      }
    })();
    (async () => {
      try {
        const res = await fetch('https://7stars-events.com/api/areas_home', {
          headers: { Authorization: `Bearer ${Token}` }
        });
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const json = await res.json();
        const data = Array.isArray(json.areas) ? json.areas : [];
        setAreas(data);
        const mapGov = {};
        data.forEach(a => {
          const g = a.governorate;
          if (g && !mapGov[g.id]) mapGov[g.id] = { id: g.id, name_ar: g.name_ar };
        });
        setGovernorates(Object.values(mapGov));
      } catch (err) {
        Alert.alert('خطأ', 'تعذر جلب المحافظات/المناطق');
      } finally {
        setLoading(false);
      }
    })();
  }, [Token]);

  const handleChange = (key, value) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const pickImages = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 1
      });
      if (!result.canceled) {
        const compressed = await Promise.all(
          result.assets.map(asset =>
            ImageManipulator.manipulateAsync(asset.uri, [], { compress: 0.5, format: ImageManipulator.SaveFormat.JPEG })
          )
        );
        setForm(prev => ({ ...prev, images: compressed }));
      }
    } catch (e) {
      console.warn('pickImages error', e);
      Alert.alert('خطأ', 'تعذر اختيار الصور');
    }
  };

  // helper to detect plus-code-ish strings
  const isPlusCode = (s) => {
    if (!s || typeof s !== 'string') return false;
    return /\+/.test(s) && /^[A-Z0-9\+]+$/i.test(s);
  };

  // onLocationSelected now принимает 2nd param: options { fromMap }
  const onLocationSelected = async ({ latitude, longitude }, { fromMap = false } = {}) => {
    try {
      // احفظ الإحداثيات دائماً كـ string
      setLocation({ latitude, longitude });
      handleChange('latitude', String(latitude));
      handleChange('longitude', String(longitude));

      console.log('PropertyForm.onLocationSelected ->', latitude, longitude, { fromMap });

      if (fromMap) {
        handleChange('address', `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`);
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        handleChange('address', `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`);
        return;
      }

      const places = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (places && places.length > 0) {
        const p = places[0];
        const parts = [];
        if (p.name && !isPlusCode(p.name)) parts.push(p.name);
        if (p.street && !isPlusCode(p.street)) parts.push(p.street);
        if (p.city && !isPlusCode(p.city)) parts.push(p.city);
        if (p.region && !isPlusCode(p.region)) parts.push(p.region);

        const finalAddress = parts.join(', ') || `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`;
        handleChange('address', finalAddress);

        const cityOrRegion = (p.city || p.region || '').trim();
        if (cityOrRegion) {
          const matched = areas.find(a => a.name_ar?.includes(cityOrRegion));
          if (matched) {
            handleChange('area_id', matched.id);
            setSelectedGov(matched.governorate?.id || matched.governorate_id || null);
          }
        }
      } else {
        handleChange('address', `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`);
      }
    } catch (err) {
      console.warn('reverseGeocode error', err);
      handleChange('address', `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`);
    }
  };

  const handleSubmit = async () => {
    // تحقق من جميع الحقول الإلزامية
    for (let key of ['area_id','title','description','price','contact_info','listing_type','floor','rooms','space','bearings','taboo']) {
      if (!form[key]) {
        return Alert.alert('خطأ', `يرجى ملء حقل ${labelMap[key]}`);
      }
    }

    // تأكد من اختيار العملة أيضاً
    if (!form.currency) {
      return Alert.alert('خطأ', 'يرجى اختيار العملة (ليرة سورية أو دولار)');
    }

    setSubmitting(true);
    try {
      const data = new FormData();
      
      // إضافة الحقول واحد واحد
      data.append('area_id', String(form.area_id));
      data.append('title', form.title);
      data.append('address', form.address);
      data.append('description', form.description);

      // append price as string: "12345 SYP" or "12345 USD"
      const priceString = `${form.price} ${form.currency}`;
      data.append('price', priceString);

      data.append('contact_info', form.contact_info);

      data.append('listing_type', form.listing_type);
      data.append('floor', form.floor);
      data.append('rooms', form.rooms);
      data.append('space', form.space);
      data.append('bearings', form.bearings);
      data.append('Taboo', form.taboo);
      data.append('latitude', String(form.latitude));
      data.append('longitude', String(form.longitude));
      data.append('category_id', String(categoryId));

      // append url field (اختياري)
      if (form.url) {
        data.append('url', form.url);
      }

      console.log('Form Data (preview):', {
        area_id: form.area_id,
        title: form.title,
        address: form.address,
        description: form.description,
        price: priceString,
        contact_info: form.contact_info,
        listing_type: form.listing_type,
        floor: form.floor,
        rooms: form.rooms,
        space: form.space,
        bearings: form.bearings,
        taboo: form.taboo,
        latitude: form.latitude,
        longitude: form.longitude,
        category_id: categoryId,
        url: form.url,
        images_count: form.images.length
      });

      // إضافة الصور
      form.images.forEach((img, idx) => {
        const uri = Platform.OS === 'android' ? img.uri : img.uri.replace('file://', '');
        data.append('images[]', { uri, name: `photo_${idx}.jpg`, type: 'image/jpeg' });
      });

      console.log('Sending taboo:', form.taboo, 'priceString:', priceString);

      const res = await fetch('https://7stars-events.com/api/ads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${Token}`, Accept: 'application/json' },
        body: data
      });

      let resJson = {};
      try {
        resJson = await res.json();
      } catch (e) {
        console.warn('Failed parsing JSON response', e);
      }

      if (!res.ok) {
        const msg = resJson.message || resJson.error || `HTTP ${res.status}`;
        throw new Error(msg);
      }

      // بناء اعلان محدث — نحاول استخدام ما أرجعه السيرفر أولاً
      const createdAdFromServer = resJson.ad || resJson.data || resJson;
      let createdAd = null;

      if (createdAdFromServer && (createdAdFromServer.id || createdAdFromServer.title)) {
        createdAd = createdAdFromServer;
      } else {
        createdAd = {
          id: createdAdFromServer?.id || Date.now(),
          title: form.title,
          address: form.address,
          price: priceString,
          images: form.images.map(i => i.uri || i),
          area_id: form.area_id,
          latitude: form.latitude,
          longitude: form.longitude,
          listing_type: form.listing_type,
          url: form.url, // <-- include url in optimistic ad
        };
      }

      // أضف الإعلان إلى الـ Context ليرسم Home فورًا (optimistic)
      try {
        addAd(createdAd);
      } catch (e) {
        console.warn('addAd error', e);
      }

      Alert.alert('نجاح', 'تم إضافة الإعلان بنجاح');

      // اذهب إلى الشاشة الرئيسية التي تعرض الإعلانات (Home)
      navigation.navigate('Main');

    } catch (err) {
      console.warn('Submit error', err);
      Alert.alert('خطأ في الشبكة', err.message || String(err));
      console.log('Error details:', err);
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

  const filteredAreas = selectedGov
    ? areas.filter(a => a.governorate_id === selectedGov)
    : [];

  const openUrl = async (url) => {
    try {
      const ok = await Linking.canOpenURL(url);
      if (ok) await Linking.openURL(url);
      else Alert.alert('رابط غير صالح', 'لا يمكن فتح الرابط الموجود');
    } catch (e) {
      Alert.alert('خطأ', 'تعذر فتح الرابط');
    }
  };

  const renderListingInfo = (type) => {
    if (type === 'through_us') {
      return {
        title: "عن طريق التطبيق — شرح",
        body: `عند اختيار "عن طريق التطبيق" سيُضاف الإعلان باستخدام رقم مُمثِّل/أصحاب التطبيق، وسيتم تمرير عمليات التواصل عبرنا (فريق التطبيق). هذا يعني أننا نكون وسيطًا في التواصل بين البائع والمشتري. في حال تمت عملية البيع، يطبق التطبيق نسبة عمولة حسب سياسة التطبيق. إذا رغبت أن يكون التواصل مباشراً بينك وبين المشتري (بدون وسيط أو عمولة)، يرجى اختيار "عن طريق المالك".`
      };
    }
    if (type === 'by_owner') {
      return {
        title: "عن طريق المالك — شرح",
        body: `عند اختيار "عن طريق المالك" سيكون الإعلان مُقدَّمًا بواسطة المالك نفسه (ببيانات التواصل التي أدخلتها). التطبيق لن يتدخل بالتواصل أو بالتفاوض؛ أي اتفاق بين المعلن والمشتري يتم مباشرةً بين الطرفين دون عمولة من التطبيق.`
      };
    }
    return { title: '', body: '' };
  };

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
            disabled={loading}>
            <Ionicons name="arrow-back" size={24} color="#007A3d" />
            <Text style={styles.backText}>رجوع</Text>
          </TouchableOpacity>

          <Text style={styles.heading}>إضافة إعلان في: {categoryName}</Text>

          {/* اختيار المحافظة */}
          <Text style={styles.label}>اختر المحافظة</Text>
          <View style={styles.selectContainer}>
            {governorates.map(g => (
              <TouchableOpacity
                key={g.id}
                style={[styles.selectItem, selectedGov === g.id && styles.selected]}
                onPress={() => {
                  setSelectedGov(g.id);
                  handleChange('area_id', '');
                }}
              >
                <Text style={styles.selectText}>{g.name_ar}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* اختيار المنطقة */}
          {selectedGov && (
            <>
              <Text style={styles.label}>اختر المنطقة</Text>
              <View style={styles.selectContainer}>
                {filteredAreas.map(a => (
                  <TouchableOpacity
                    key={a.id}
                    style={[styles.selectItem, form.area_id === a.id && styles.selected]}
                    onPress={() => handleChange('area_id', a.id)}
                  >
                    <Text style={styles.selectText}>{a.name_ar}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* طريقة إدخال الموقع */}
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

          {/* مدخل الموقع أو الخريطة */}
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

          {/* مدخلات نصية */}
          {['title','description','contact_info'].map(f => (
            <View key={f} style={styles.inputGroup}>
              <Text style={styles.label}>{labelMap[f]}</Text>
              <TextInput
                style={[styles.input, f === 'description' && styles.textArea]}
                value={form[f]}
                onChangeText={t => handleChange(f, t)}
                placeholder={`أدخل ${labelMap[f]}`}
                multiline={f === 'description'}
                keyboardType={f === 'contact_info' ? 'phone-pad' : 'default'}
                placeholderTextColor="#6a6868ff"
              />
            </View>
          ))}

          {/* السعر + اختيار العملة */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{labelMap.price}</Text>
            <TextInput
              style={styles.input}
              value={form.price}
              onChangeText={t => handleChange('price', t.replace(/[^0-9]/g, ''))} // ارقام فقط
              placeholder={`أدخل ${labelMap.price}`}
              keyboardType="numeric"
            />
            <View style={styles.currencyRow}>
              <TouchableOpacity
                style={[styles.currencyBtn, form.currency === 'SYP' && styles.currencySelected]}
                onPress={() => handleChange('currency', 'SYP')}
              >
                <Text style={[styles.currencyText, form.currency === 'SYP' && styles.currencyTextSelected]}>ليرة سورية</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.currencyBtn, form.currency === 'USD' && styles.currencySelected]}
                onPress={() => handleChange('currency', 'USD')}
              >
                <Text style={[styles.currencyText, form.currency === 'USD' && styles.currencyTextSelected]}>دولار</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* اختيارات الطابق والغرف والمساحة والاتجاه*/}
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

          <Text style={styles.label}>عدد الغرف</Text>
          <View style={styles.selectContainer}>
            {roomsCount.map(n => (
              <TouchableOpacity key={n} style={[styles.selectItem, form.rooms === n && styles.selected]} onPress={() => handleChange('rooms', n)}>
                <Text style={styles.selectText}>{n}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>{labelMap.space}</Text>
          <TextInput style={styles.input} value={form.space} onChangeText={t => handleChange('space', t)} placeholder={`أدخل ${labelMap.space}`} keyboardType="numeric" />
          <Text style={styles.label}>الاتجاه</Text>
          <View style={styles.selectContainer}>
            {bearingsOptions.map(d => (
              <TouchableOpacity key={d} style={[styles.selectItem, form.bearings === d && styles.selected]} onPress={() => handleChange('bearings', d)}>
                <Text style={styles.selectText}>{d}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* نوع الإعلان وطابو */}
          <Text style={styles.label}>نوع الإعلان</Text>
          <View style={styles.selectContainer}>
            {Object.entries(typeMap).map(([lab, val]) => (
              <TouchableOpacity
                key={val}
                style={[styles.selectItem, form.listing_type === val && styles.selected]}
                onPress={() => {
                  handleChange('listing_type', val);
                  setListingInfoType(val);
                  setShowListingInfoModal(true);
                }}
              >
                <Text style={styles.selectText}>{lab}</Text>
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
          {form.taboo ? <Text style={styles.infoText}>مختار: {tabooOptions.find(o => o.value === form.taboo).label}</Text> : null}

          {/* NEW: URL input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{labelMap.url}</Text>
            <TextInput
              style={styles.input}
              value={form.url}
              onChangeText={t => handleChange('url', t.trim())}
              placeholder="https://... (فيسبوك / انستاغرام / يوتيوب أو رابط محتوى آخر)"
              keyboardType="url"
              autoCapitalize="none"
              placeholderTextColor="#6a6868ff"
            />
            {form.url ? (
              <TouchableOpacity style={{ marginTop: 8 }} onPress={() => openUrl(form.url)}>
                <Text style={{ color: '#007A3d', textDecorationLine: 'underline' }}>
                  افتح الرابط: {form.url.length > 80 ? `${form.url.slice(0,80)}...` : form.url}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* إضافة صور */}
          <TouchableOpacity style={styles.imageButton} onPress={pickImages}>
            <Ionicons name="images" size={20} color="#fff" />
            <Text style={styles.imageButtonText}>إضافة صور</Text>
          </TouchableOpacity>
          <View style={styles.imagesPreview}>
            {form.images.map((img, i) => <Image key={i} source={{ uri: img.uri }} style={styles.imageThumb} />)}
          </View>

          {/* زر الإرسال */}
          <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={submitting}>
            <Text style={styles.buttonText}>{submitting ? 'جاري الإرسال...' : 'إرسال الإعلان'}</Text>
          </TouchableOpacity>

          {/* Listing Info Modal */}
          <Modal
            visible={showListingInfoModal}
            animationType="fade"
            transparent
            onRequestClose={() => setShowListingInfoModal(false)}
          >
            <View style={styles.modalBackdrop}>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitle}>{renderListingInfo(listingInfoType).title}</Text>
                <ScrollView style={{ maxHeight: 240 }}>
                  <Text style={styles.modalBody}>{renderListingInfo(listingInfoType).body}</Text>
                </ScrollView>
                <View style={styles.modalButtonsRow}>
                  <Pressable style={styles.modalButton} onPress={() => setShowListingInfoModal(false)}>
                    <Text style={styles.modalButtonText}>فهمت</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { paddingLeft: 8, paddingRight: 8, paddingBottom:30,  direction: 'rtl', backgroundColor: '#fff', },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  heading: { fontSize: 18, fontFamily: 'Cairo-Bold', marginBottom: 15, color: '#007A3d' },
  label: { fontSize: 14, fontFamily: 'Cairo-Bold', marginVertical: 5, color: '#007A3d' },
  infoText: { fontSize: 14, fontFamily: 'Cairo-Regular', color: '#555', marginBottom: 10, textAlign: 'right' },
  coordText: { fontSize: 12, fontFamily: 'Cairo-Regular', color: '#555', marginTop: 4 },
  selectContainer: { flexDirection: 'row-reverse', flexWrap: 'wrap', marginBottom: 10 },
  selectItem: { padding: 10, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, margin: 5 },
  selected: { borderColor: '#007A3d', backgroundColor: '#e6f4ea' },
  selectText: { fontFamily: 'Cairo-Regular', color: '#000' },
  inputGroup: { marginVertical: 8 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, fontFamily: 'Cairo-Regular' },
  textArea: { height: 100 },
  toggleContainer: { flexDirection: 'row-reverse', marginBottom: 10 },
  toggleBtn: { paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, marginLeft: 8 },
  toggleActive: { backgroundColor: '#007A3d', borderColor: '#007A3d' },
  toggleText: { fontFamily: 'Cairo-Bold', color: '#333' },
  toggleTextActive: { color: '#fff' },
  imageButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#007A3d', padding: 10, borderRadius: 8, marginVertical: 10 },
  imageButtonText: { color: '#fff', fontFamily: 'Cairo-Bold', marginLeft: 5 },
  imagesPreview: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 5 },
  imageThumb: { width: 60, height: 60, borderRadius: 4, margin: 5 },
  button: { backgroundColor: '#007A3d', padding: 15, borderRadius: 8, marginTop: 20 },
  buttonText: { color: '#fff', fontFamily: 'Cairo-Bold', textAlign: 'center' },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom:20
  },
  backText: {
    fontSize: 16,
    color: '#007A3d',
    fontFamily: 'Cairo-SemiBold',
    marginRight: 5,
  },

  /* currency styles */
  currencyRow: { flexDirection: 'row-reverse', marginTop: 8 },
  currencyBtn: { paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, marginLeft: 8 },
  currencySelected: { backgroundColor: '#007A3d', borderColor: '#007A3d' },
  currencyText: { fontFamily: 'Cairo-Regular', color: '#333' },
  currencyTextSelected: { color: '#fff' },

  /* modal styles */
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20, },
  modalContent: { backgroundColor: '#fff', borderRadius: 12, padding: 16, maxHeight: '80%' },
  modalTitle: { fontSize: 16, fontFamily: 'Cairo-Bold', color: '#007A3d', marginBottom: 8, },
  modalBody: { fontSize: 14, fontFamily: 'Cairo-Regular', color: '#333', },
  modalButtonsRow: { flexDirection: 'row-reverse', justifyContent: 'flex-start', marginTop: 12 },
  modalButton: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#007A3d' },
  modalButtonText: { color: '#fff', fontFamily: 'Cairo-Bold' }
});
