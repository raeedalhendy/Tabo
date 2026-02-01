// screen/Search/Search.js
import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, StyleSheet, KeyboardAvoidingView,
  Platform, TouchableWithoutFeedback, Keyboard, ActivityIndicator,
  FlatList, Image, Alert, Dimensions, SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../../Hooks/AuthProvider';
import axios from 'axios';

// copilot
import { CopilotStep, walkthroughable } from 'react-native-copilot';

const WalkthroughableTextInput = walkthroughable(TextInput);
const WalkthroughableTouchableOpacity = walkthroughable(TouchableOpacity);
const WalkthroughableView = walkthroughable(View);

const IMAGE_BASE_URL = 'https://7stars-events.com/storage';

const initialFilters = {
  category_id: '',
  governorate_id: '',
  area_id: '',
  price: '',    // kept as string (numbers only will be enforced)
  currency: '', // default currency
  floor: '',
  rooms: '',
  space: '',
  bearings: '',
  taboo: '',
};

export default function SearchScreen({ navigation }) {
  const { Token } = useContext(AuthContext);
  const scrollRef = useRef(null);
  const flatListRef = useRef(null);

  const [filters, setFilters] = useState({ ...initialFilters });

  // new: categories
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);

  const [areas, setAreas] = useState([]);
  const [governorates, setGovernorates] = useState([]);
  const [selectedGov, setSelectedGov] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);
  const [searchError, setSearchError] = useState(null);
  const [showResults, setShowResults] = useState(false);

  const windowWidth = Dimensions.get('window').width;

  const BUTTON_HEIGHT = 56;
  const BOTTOM_SPACING = Platform.OS === 'ios' ? 20 : 12;
  const CONTENT_PADDING_BOTTOM = BUTTON_HEIGHT + BOTTOM_SPACING + 16; // safe padding so content not hidden by button

  const bearingsOptions = [
    'شمال','جنوب','شرق','غرب',
    'شمالي شرقي','شمالي غربي',
    'جنوبي شرقي','جنوبي غربي',
  ];

  const tabooOptions = [
    { label: 'طابو أخضر', value: 'طابو أخضر' },
    { label: 'حكم محكمة', value: 'حكم محكمة' },
    { label: 'كاتب بالعدل', value: 'كاتب بالعدل' },

    { label: 'لا يوجد', value: 'لا يوجد' }
  ];

  const floors = ['0','1','2','3','4','5','6','7','8'];
  const roomsCount = ['1','2','3','4','5','6','7','8'];

  const fieldLabels = { price: 'السعر', space: 'المساحة (م²)' };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setAreas([]);
        setGovernorates([]);
        setCategories([]);

        const clientNoAuth = axios.create();

        const [areasRes, categoriesRes] = await Promise.all([
          clientNoAuth.get('https://7stars-events.com/api/areas_home'),
          clientNoAuth.get('https://7stars-events.com/api/categories_home'),
        ]);

        const rawAreas = areasRes?.data ?? areasRes;
        let areasArray = [];
        if (Array.isArray(rawAreas)) {
          areasArray = rawAreas;
        } else if (Array.isArray(rawAreas.data)) {
          areasArray = rawAreas.data;
        } else if (Array.isArray(rawAreas.areas)) {
          areasArray = rawAreas.areas;
        } else {
          const maybe = rawAreas.data?.areas ?? rawAreas.data?.results ?? [];
          areasArray = Array.isArray(maybe) ? maybe : [];
        }

        setAreas(areasArray);

        const mapGov = {};
        areasArray.forEach(a => {
          let g = a.governorate ?? a.governorate_data ?? a.governorateInfo ?? null;
          if (!g && (a.governorate_id || a.governorate_name || a.governorate_name_ar)) {
            g = {
              id: a.governorate_id ?? (a.governorate_id === 0 ? 0 : undefined),
              name_ar: a.governorate_name_ar ?? a.governorate_name ?? a.governorate_name,
            };
          }
          if (g && (g.id !== undefined && g.id !== null)) {
            const key = String(g.id);
            if (!mapGov[key]) {
              mapGov[key] = {
                id: g.id,
                name_ar: g.name_ar ?? g.name ?? g.title ?? `محافظة ${g.id}`,
              };
            }
          }
        });

        const govList = Object.values(mapGov);
        govList.sort((a, b) => String(a.name_ar).localeCompare(String(b.name_ar), 'ar'));
        setGovernorates(govList);

        const rawCats = categoriesRes?.data ?? categoriesRes;
        let catArray = [];
        if (Array.isArray(rawCats)) {
          catArray = rawCats;
        } else if (Array.isArray(rawCats.data)) {
          catArray = rawCats.data;
        } else if (Array.isArray(rawCats.categories)) {
          catArray = rawCats.categories;
        } else {
          const maybe = rawCats.data?.results ?? rawCats.results ?? [];
          catArray = Array.isArray(maybe) ? maybe : [];
        }
        setCategories(catArray);
      } catch (err) {
        console.warn('fetch areas/categories error', err);
        setAreas([]);
        setGovernorates([]);
        setCategories([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleChange = (key, value) => {
    // if updating price: sanitize to digits only but keep string type
    if (key === 'price') {
      const digitsOnly = String(value ?? '').replace(/[^0-9\-+]/g, '');
      setFilters(prev => ({ ...prev, [key]: digitsOnly }));
    } else {
      setFilters(prev => ({ ...prev, [key]: value }));
    }
  };

  const toggleField = (key, value) => {
    setFilters(prev => {
      const current = prev[key];
      if (String(current) === String(value)) return { ...prev, [key]: '' };
      return { ...prev, [key]: value };
    });
  };

  const toggleGovernorate = (govId) => {
    if (selectedGov === govId) {
      setSelectedGov(null);
      setFilters(prev => ({ ...prev, governorate_id: '', area_id: '' }));
    } else {
      setSelectedGov(govId);
      setFilters(prev => ({ ...prev, governorate_id: govId, area_id: '' }));
    }
  };

  const toggleArea = (areaId) => {
    setFilters(prev => {
      const current = prev.area_id;
      if (String(current) === String(areaId)) return { ...prev, area_id: '' };
      return { ...prev, area_id: areaId };
    });
  };

  const toggleCategory = (catId) => {
    if (selectedCategory === catId) {
      setSelectedCategory(null);
      setFilters(prev => ({ ...prev, category_id: '' }));
    } else {
      setSelectedCategory(catId);
      setFilters(prev => ({ ...prev, category_id: catId }));
    }
  };

  const buildSearchPayload = () => {
    const payload = {};
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== null && v !== undefined && String(v).trim() !== '') {
        if (k === 'taboo') {
          payload['Taboo'] = String(v).trim();
          payload['taboo'] = String(v).trim();
        } else {
          if ((k === 'category_id' || k === 'governorate_id' || k === 'area_id') && !isNaN(Number(v))) {
            payload[k] = Number(v);
          } else {
            payload[k] = v;
          }
        }
      }
    });
    return payload;
  };

 const handleSearch = async () => {
  // check: must have at least one filter selected
  const hasAnyFilterSelected = () => {
    const keys = Object.keys(initialFilters);
    for (const k of keys) {
      const v = filters[k];
      if (v !== null && v !== undefined && String(v).trim() !== '') return true;
    }
    if (selectedCategory) return true;
    if (selectedGov) return true;
    return false;
  };

  if (!hasAnyFilterSelected()) {
    Alert.alert('اختر طريقة للبحث', 'الرجاء تحديد فلتر واحد على الأقل للبحث.');
    return;
  }

  // NEW: require currency selection ONLY if user provided a price
  if (filters.price && (!filters.currency || String(filters.currency).trim() === '')) {
    Alert.alert('اختر العملة', 'أدخل عملة البحث لأنك أدخلت سعرًا. الرجاء اختيار: ليرة سورية أو دولار.');
    return;
  }

  setSearchError(null);
  setResults([]);
  setSearching(true);
  setShowResults(true);

  try {
    const params = buildSearchPayload();

    if (filters.category_id) {
      const catNum = Number(filters.category_id);
      params.category_id = catNum;
      params.category = catNum;
    }
    if (filters.governorate_id) {
      const govNum = Number(filters.governorate_id);
      params.governorate_id = govNum;
      params.governorate = govNum;
    }

    if (filters.price) params.price = filters.price;
    if (filters.currency) params.currency = filters.currency;

    console.log('Final search params ->', params);

    const resp = await axios.get('https://7stars-events.com/api/search_home', {
      params,
      headers: { Accept: 'application/json', ...(Token ? { Authorization: `Bearer ${Token}` } : {}) },
    });

    const data = resp.data ?? {};
    let items = Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : (data.results ?? []));

    // ---------- existing local filters ----------
    if (filters.governorate_id && !filters.area_id) {
      const govId = Number(filters.governorate_id);
      items = items.filter(it => {
        const area = it.area;
        if (!area) return false;
        const candidate = (area.governorate_id ?? area.governorate?.id ?? area.governorate?.governorate_id);
        return candidate !== undefined && candidate !== null && Number(candidate) === govId;
      });
    }

    if (filters.bearings) {
      const b = String(filters.bearings).trim();
      items = items.filter(it => {
        const candidate = (it.bearings ?? it.bearing ?? it.direction ?? it.attributes?.bearings ?? '');
        if (!candidate) return false;
        return String(candidate).trim() === b;
      });
    }

    if (filters.taboo) {
      const t = String(filters.taboo).trim();
      items = items.filter(it => {
        const candidate = (it.Taboo ?? it.taboo ?? it.taboo_status ?? it.tabooStatus ?? '');
        if (!candidate) return false;
        return String(candidate).trim() === t;
      });
    }

    if (filters.category_id) {
      const catIdNum = Number(filters.category_id);
      items = items.filter(it => {
        const candidate = (it.category_id ?? it.category?.id ?? it.category_id);
        if (candidate === undefined || candidate === null) return false;
        return Number(candidate) === catIdNum;
      });
    }

    // ---------- price client-side filtering (STRICT currency match, no conversion) ----------
    if (filters.price) {
      const raw = String(filters.price).trim();
      let minPrice = null;
      let maxPrice = null;
      let exactPrice = null;

      if (raw.includes('-')) {
        const parts = raw.split('-').map(p => Number(String(p).replace(/[^0-9]/g, ''))).filter(n => Number.isFinite(n));
        if (parts.length === 2) {
          minPrice = Math.min(parts[0], parts[1]);
          maxPrice = Math.max(parts[0], parts[1]);
        } else if (parts.length === 1) {
          maxPrice = parts[0];
        }
      } else if (raw.endsWith('+')) {
        const n = Number(raw.replace(/[^0-9]/g, ''));
        if (Number.isFinite(n)) minPrice = n;
      } else {
        const n = Number(raw.replace(/[^0-9]/g, ''));
        if (Number.isFinite(n)) exactPrice = n;
      }

      const extractPrice = (it) => {
        const candidates = [
          it.price, it.Price, it.price_value, it.price_amount, it.price_amount_value,
          it.attributes?.price, it.attributes?.price_value,
          it.meta?.price, it.amount, it.value, it.price?.amount, it.price?.value,
          it.total, it.cost
        ];

        for (const c of candidates) {
          if (c === null || c === undefined) continue;
          if (typeof c === 'number' && Number.isFinite(c)) return c;
          if (typeof c === 'string') {
            const m = c.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
            if (m) {
              const num = Number(m[0]);
              if (Number.isFinite(num)) return num;
            }
            continue;
          }
          if (typeof c === 'object') {
            const possible = c.value ?? c.amount ?? c.price ?? c.price_value ?? c.total ?? c.cost;
            if (possible !== undefined && possible !== null) {
              const s = String(possible).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
              if (s) {
                const num = Number(s[0]);
                if (Number.isFinite(num)) return num;
              }
            }
          }
        }

        try {
          const joined = JSON.stringify(it);
          const m = joined && joined.match(/([0-9]{1,3}(?:[,\s][0-9]{3})*(?:\.[0-9]+)?)/);
          if (m) {
            const cleaned = m[1].replace(/[,\s]/g, '');
            const num = Number(cleaned);
            if (Number.isFinite(num)) return num;
          }
        } catch (e) { /* ignore */ }

        return null;
      };

      const extractCurrency = (it) => {
        const cc = it.currency ?? it.Currency ?? it.price_currency ?? it.attributes?.currency ?? it.meta?.currency;
        if (cc) {
          const c = String(cc).trim().toUpperCase();
          if (c.includes('USD') || c.includes('$') || c.includes('دولار')) return 'USD';
          if (c.includes('SYP') || c.includes('ل.س') || c.includes('ليرة') || c.includes('ل. س')) return 'SYP';
          return c;
        }

        const priceTextCandidates = [
          it.price, it.Price, it.price_string, it.price_text, it.attributes?.price_text, it.meta?.price_text
        ];
        for (const p of priceTextCandidates) {
          if (!p) continue;
          const s = String(p).toUpperCase();
          if (s.includes('USD') || s.includes('$') || s.includes('دولار')) return 'USD';
          if (s.includes('SYP') || s.includes('ل.س') || s.includes('ليرة') || s.includes('ل. س')) return 'SYP';
        }

        return null;
      };

      items = items.filter(it => {
        const adPrice = extractPrice(it);
        if (adPrice === null) return false;

        const adCurr = extractCurrency(it);

        // strict currency match if user selected currency
        if (filters.currency) {
          const userCurr = String(filters.currency).toUpperCase();
          if (!adCurr) return false;
          if (String(adCurr).toUpperCase() !== userCurr) return false;
        }

        if (exactPrice !== null) {
          return Number(adPrice) === Number(exactPrice);
        }
        if (minPrice !== null && maxPrice !== null) {
          return adPrice >= minPrice && adPrice <= maxPrice;
        }
        if (minPrice !== null) {
          return adPrice >= minPrice;
        }
        if (maxPrice !== null) {
          return adPrice <= maxPrice;
        }
        return true;
      });
    }
    // ---------- end price filtering ----------
    
    // set final results
    setResults(items);
    setTimeout(() => { flatListRef.current?.scrollToOffset?.({ offset: 0, animated: true }); }, 50);
  } catch (err) {
    console.warn('search error (axios)', err);
    const message = err?.response?.data?.message || err?.response?.data?.error || err?.message || String(err);
    setSearchError(message);
    Alert.alert('خطأ في البحث', message);
  } finally {
    setSearching(false);
  }
};


  const handleNewSearch = () => {
    setFilters({ ...initialFilters });
    setSelectedGov(null);
    setSelectedCategory(null);
    setResults([]);
    setSearchError(null);
    setShowResults(false);
    setTimeout(() => scrollRef.current?.scrollTo?.({ y: 0, animated: true }), 100);
  };

  const filteredAreas = selectedGov
    ? areas.filter(a => (a.governorate_id === selectedGov || (a.governorate && a.governorate.id === selectedGov)))
    : [];

  const renderAdItem = ({ item }) => {
    const imagePath = Array.isArray(item.images) && item.images.length > 0 ? item.images[0].path : null;
    const imageUri = imagePath ? `${IMAGE_BASE_URL}/${imagePath}` : (Array.isArray(item.images) && item.images[0]?.uri ? item.images[0].uri : null);
    return (
      <TouchableOpacity
        style={styles.gridCard}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('AdDetails', { adId: item.id })}
      >
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.gridImage} />
        ) : (
          <View style={[styles.gridImage, styles.placeholder]}>
            <Text style={styles.placeholderText}>لا توجد صورة</Text>
          </View>
        )}

        <View style={{ paddingVertical: 8 }}>
          <Text style={styles.resultTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.resultMeta} numberOfLines={1}>{item.area?.name_ar ?? ''}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) return (<View style={styles.center}><ActivityIndicator size="large" color="#007A3d" /></View>);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#ffffff' }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <SafeAreaView style={{ flex: 1 }}>
          {showResults ? (
            <View style={{ flex: 1, backgroundColor: '#ffffff' }}>
              <FlatList
                ref={flatListRef}
                data={results}
                keyExtractor={(item) => String(item.id ?? Math.random())}
                renderItem={renderAdItem}
                ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
                contentContainerStyle={{ padding: 20, paddingBottom: CONTENT_PADDING_BOTTOM }}
                keyboardShouldPersistTaps="handled"
                ListHeaderComponent={() => (
                  <View style={{ marginBottom: 8 }}>
                    <View style={styles.resultsHeader}>
                      <TouchableOpacity style={styles.backSmall} onPress={handleNewSearch}>
                        <Ionicons name="arrow-back" size={20} color="#007A3d" />
                        <Text style={styles.backText}>رجوع</Text>
                      </TouchableOpacity>
                      <Text style={styles.heading}>نتائج البحث ({results.length})</Text>
                    </View>

                    {searching && (
                      <View style={{ paddingVertical: 10, alignItems: 'center' }}>
                        <ActivityIndicator size="small" color="#007A3d" />
                        <Text style={styles.infoText}>جاري البحث...</Text>
                      </View>
                    )}

                  </View>
                )}
                numColumns={2}
                columnWrapperStyle={{ justifyContent: 'space-between', marginBottom: 12 }}
              />

              {!searching && results.length === 0 && (
                <View style={styles.emptyOverlayContainer} pointerEvents="box-none">
                  <View style={styles.emptyOverlayCard}>
                    <Ionicons name="search-outline" size={48} color="#007A3d" style={{ marginBottom: 8 }} />
                    <Text style={styles.emptyTitle}>لم يتم العثور على نتائج</Text>
                    <Text style={styles.emptyMessage}>عذراً، لا توجد إعلانات تطابق الفلاتر الحالية.</Text>

                    <View style={{ flexDirection: 'row-reverse', marginTop: 16, gap: 12 }}>
                      <TouchableOpacity style={[styles.button, { marginLeft: 8 }]} onPress={() => setShowResults(false)}>
                        <Text style={styles.buttonText}>تعديل الفلاتر</Text>
                      </TouchableOpacity>

                      <TouchableOpacity style={[styles.button, { backgroundColor: '#e0e0e0' }]} onPress={handleNewSearch}>
                        <Text style={[styles.buttonText, { color: '#333' }]}>بحث جديد</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}

              {!searching && searchError ? (
                <View style={styles.errorBanner}>
                  <Text style={{ color: '#fff', fontFamily: 'Cairo-SemiBold' }}>حدث خطأ أثناء البحث: {searchError}</Text>
                </View>
              ) : null}
            </View>
          ) : (
            <ScrollView
              ref={scrollRef}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[styles.container, { paddingBottom: CONTENT_PADDING_BOTTOM }]}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.heading}>بحث عقارات</Text>

              <Text style={styles.label}>اختر الفئة</Text>
              <View style={styles.selectContainer}>
                {categories.length === 0 ? (
                  <Text style={styles.infoText}>لا توجد فئات</Text>
                ) : (
                  categories.map(cat => (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.selectItem, String(filters.category_id) === String(cat.id) && styles.selected]}
                      onPress={() => toggleCategory(cat.id)}
                    >
                      <Text style={styles.selectText}>{cat.name_ar ?? cat.name ?? cat.title ?? `فئة ${cat.id}`}</Text>
                    </TouchableOpacity>
                  ))
                )}
              </View>

              <Text style={styles.label}>اختر المحافظة</Text>
              <View style={styles.selectContainer}>
                {governorates.length === 0 ? <Text style={styles.infoText}>لا توجد محافظات متاحة</Text> : governorates.map(g => (
                  <TouchableOpacity key={g.id} style={[styles.selectItem, selectedGov === g.id && styles.selected]} onPress={() => toggleGovernorate(g.id)}>
                    <Text style={styles.selectText}>{g.name_ar}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {selectedGov && (
                <>
                  <Text style={styles.label}>اختر المنطقة</Text>
                  <View style={styles.selectContainer}>
                    {filteredAreas.length === 0 ? <Text style={styles.infoText}>لا توجد مناطق في هذه المحافظة</Text> : filteredAreas.map(a => (
                      <TouchableOpacity key={a.id} style={[styles.selectItem, String(filters.area_id) === String(a.id) && styles.selected]} onPress={() => toggleArea(a.id)}>
                        <Text style={styles.selectText}>{a.name_ar}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              {/* PRICE field (string numeric-only) + currency selector below */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{fieldLabels.price}</Text>

                {/* Copilot step: price input */}
                <CopilotStep text="أدخل السعر المراد البحث به. يمكنك كتابة رقم واحد أو نطاق مثل 50000-100000 أو 100000+." order={4} name="search_price">
                  <WalkthroughableTextInput
                    placeholderTextColor="#6a6868ff"
                    style={styles.input}
                    value={filters.price}
                    onChangeText={t => handleChange('price', t)}
                    placeholder={`أدخل ${fieldLabels.price} (أرقام فقط)`}
                    keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
                  />
                </CopilotStep>

                <Text style={{ fontFamily: 'Cairo-Regular', color: '#666', marginTop: 8 }}>اختر العملة</Text>

                {/* Copilot step: currency row */}
                <CopilotStep text="اختر العملة المستخدمة للسعر (بدون تحويل العملات)." order={5} name="search_currency">
                  <WalkthroughableView style={styles.currencyRow}>
                    <TouchableOpacity
                      style={[
                        styles.currencyBtn,
                        filters.currency === 'SYP' && styles.currencySelected
                      ]}
                      onPress={() =>
                        handleChange('currency', filters.currency === 'SYP' ? '' : 'SYP')
                      }
                    >
                      <Text
                        style={[
                          styles.currencyText,
                          filters.currency === 'SYP' && styles.currencyTextSelected
                        ]}
                      >
                        ليرة سورية
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.currencyBtn,
                        filters.currency === 'USD' && styles.currencySelected
                      ]}
                      onPress={() =>
                        handleChange('currency', filters.currency === 'USD' ? '' : 'USD')
                      }
                    >
                      <Text
                        style={[
                          styles.currencyText,
                          filters.currency === 'USD' && styles.currencyTextSelected
                        ]}
                      >
                        دولار
                      </Text>
                    </TouchableOpacity>
                  </WalkthroughableView>
                </CopilotStep>

{!filters.currency && (
  <Text
    style={{
      color: '#666',
      fontFamily: 'Cairo-Regular',
      marginTop: 6,
      textAlign: 'center'
    }}
  >
    لم يتم اختيار عملة بعد
  </Text>
)}

              </View>

              {['space'].map(field => (
                <View key={field} style={styles.inputGroup}>
                  <Text style={styles.label}>{fieldLabels[field]}</Text>
                  <TextInput placeholderTextColor="#6a6868ff" style={styles.input} value={filters[field]} onChangeText={t => handleChange(field, t)} placeholder={`أدخل ${fieldLabels[field]}`} keyboardType="numeric" />
                </View>
              ))}

              <Text style={styles.label}>الطابق</Text>
              <View style={styles.selectContainer}>
                {floors.map(num => {
                  const label = num === '0' ? 'أرضي' : num;
                  return (
                    <TouchableOpacity key={num} style={[styles.selectItem, filters.floor === num && styles.selected]} onPress={() => toggleField('floor', num)}>
                      <Text style={styles.selectText}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>عدد الغرف</Text>
              <View style={styles.selectContainer}>
                {roomsCount.map(num => (
                  <TouchableOpacity key={num} style={[styles.selectItem, filters.rooms === num && styles.selected]} onPress={() => toggleField('rooms', num)}>
                    <Text style={styles.selectText}>{num}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>الاتجاه</Text>
              <View style={styles.selectContainer}>
                {bearingsOptions.map(dir => (
                  <TouchableOpacity key={dir} style={[styles.selectItem, filters.bearings === dir && styles.selected]} onPress={() => toggleField('bearings', dir)}>
                    <Text style={styles.selectText}>{dir}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>حالة الطابو</Text>
              <View style={styles.selectContainer}>
                {tabooOptions.map(opt => (
                  <TouchableOpacity key={opt.value} style={[styles.selectItem, filters.taboo === opt.value && styles.selected]} onPress={() => toggleField('taboo', opt.value)}>
                    <Text style={styles.selectText}>{opt.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {filters.taboo ? <Text style={styles.infoText}>مختار: {tabooOptions.find(o => o.value === filters.taboo)?.label}</Text> : null}

            </ScrollView>
          )}

          {/* Fixed bottom search button (always visible) */}
          <View style={[styles.fixedButtonWrap, { height: BUTTON_HEIGHT + BOTTOM_SPACING }]}>
            {/* Copilot step: search button */}
            <CopilotStep text="اضغط هنا لبدء البحث باستخدام الفلاتر المختارة." order={6} name="search_button">
              <WalkthroughableTouchableOpacity
                activeOpacity={0.9}
                style={[styles.fixedButton, searching && { opacity: 0.8 }]}
                onPress={handleSearch}
                disabled={searching}
              >
                {searching ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{showResults ? 'ابحث مرة أخرى' : 'ابحث'}</Text>}
              </WalkthroughableTouchableOpacity>
            </CopilotStep>
          </View>
        </SafeAreaView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {paddingLeft: 8, paddingRight: 8, direction: 'rtl', backgroundColor: '#ffffff',  },
  heading: { fontSize: 18, fontFamily: 'Cairo-Bold',  color: 'black' , textAlign: 'center' },
  label: { fontSize: 14, fontFamily: 'Cairo-Bold', marginVertical: 5, color: '#007A3d' },
  inputGroup: { marginVertical: 8 },
  input: { borderWidth: 1, borderColor: '#eee', borderRadius: 10, padding: 12, fontFamily: 'Cairo-Regular' , color:'black', backgroundColor: '#fff' },

  /* currency */
  currencyRow: { flexDirection: 'row-reverse', marginTop: 10, gap: 10 },
  currencyBtn: {
    flex: 1,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  currencySelected: {
    borderColor: '#007A3d',
    backgroundColor: '#e9f6ef',
    elevation: 2,
  },
  currencyText: { fontFamily: 'Cairo-Regular', color: '#333' },
  currencyTextSelected: { fontFamily: 'Cairo-Bold', color: '#007A3d' },

  /* grid-style selects */
  selectContainer: { flexDirection: 'row-reverse', flexWrap: 'wrap', marginBottom: 12, justifyContent: 'space-between' },
  selectItem: { width: '48%', paddingVertical: 12, paddingHorizontal: 10, borderWidth: 1, borderColor: '#eee', borderRadius: 10, marginBottom: 8, alignItems: 'center', backgroundColor: '#fff' },
  selected: { borderColor: '#007A3d', backgroundColor: '#e9f6ef', shadowColor: '#007A3d', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  selectText: { fontFamily: 'Cairo-Regular', color: '#000', textAlign: 'center' },
  infoText: { fontFamily: 'Cairo-Regular', color: '#555', textAlign: 'right', marginBottom: 10 },
  placeholderText: { color: '#666', fontFamily: 'Cairo-Regular' },

  // button
  button: { backgroundColor: '#007A3d', padding: 12, borderRadius: 10, marginTop: 6, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontFamily: 'Cairo-Bold', textAlign: 'center', fontSize: 15 },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center'  },
  resultsHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  backSmall: { flexDirection: 'row-reverse', alignItems: 'center' },
  backText: { fontFamily: 'Cairo-SemiBold', color: '#007A3d', marginRight: 6 },

  /* grid result card */
  gridCard: { width: '48%', backgroundColor: '#fff', borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#f0f0f0', elevation: 2 },
  gridImage: { width: '100%', height: 120, backgroundColor: '#f6f6f6' },
  resultTitle: { fontFamily: 'Cairo-Bold', fontSize: 14, paddingHorizontal: 8, paddingTop: 8 },
  resultMeta: { fontFamily: 'Cairo-Regular', fontSize: 12, color: '#666', paddingHorizontal: 8, paddingBottom: 8 },

  /* ---------- Empty overlay (alert-like) ---------- */
  emptyOverlayContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  emptyOverlayCard: {
    width: '86%',
    backgroundColor: '#fff',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  emptyTitle: { fontFamily: 'Cairo-Bold', fontSize: 18, marginTop: 6, color: '#222' },
  emptyMessage: { fontFamily: 'Cairo-Regular', fontSize: 14, color: '#666', textAlign: 'center', marginTop: 6 },

  /* error banner */
  errorBanner: { position: 'absolute', top: 8, left: 12, right: 12, padding: 10, backgroundColor: '#d32f2f', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },

  /* fixed bottom button */
  fixedButtonWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 0,
    zIndex: 999,
    paddingBottom: Platform.OS === 'ios' ? 8 : 12,
  },
  fixedButton: {
    height: 56,
    backgroundColor: '#007A3d',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
});
