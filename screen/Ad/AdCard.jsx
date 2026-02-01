// components/AdCard.js
import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { resolveImageUri } from '../../Hooks/image';

export default function AdCard({
  ad,
  onPress,
  onToggleFavorite,
  isFavorited,
  small = false,
  containerStyle = {}, // قبول ستايل خارجي للتحكّم بعرض البطاقة
}) {
  const imageUri =
    Array.isArray(ad?.images) && ad.images.length > 0
      ? resolveImageUri(ad.images[0])
      : resolveImageUri(ad.image);

  // بيانات الموقع (محافظة / منطقة)
  const governorate =
    ad?.area_home?.governorate?.name_ar ||
    ad?.area?.governorate?.name_ar ||
    ad?.area?.governorate_name ||
    ad?.governorate?.name_ar ||
    ad?.governorate_name ||
    ad?.governorate ||
    null;

  const area =
    ad?.area_home?.name_ar ||
    ad?.area?.name_ar ||
    ad?.area?.name ||
    ad?.area_name ||
    null;

  // المشاهدات — نحاول قراءة كل الأسماء الممكنة للحقل ثم fallback إلى 0
  const viewsCount = (() => {
    const candidates = [
      ad?.views,
      ad?.view,
      ad?.views_count,
      ad?.viewsCount,
      ad?.views_number,
      ad?.view_count,
      ad?.meta?.views,
      ad?.stats?.views,
    ];
    for (const c of candidates) {
      if (c === undefined || c === null) continue;
      const n = Number(c);
      if (Number.isFinite(n)) return n;
      const parsed = parseInt(String(c).replace(/[^0-9]/g, ''), 10);
      if (!Number.isNaN(parsed)) return parsed;
    }
    return 0;
  })();

  // ======= دوال كشف العملة وتهيئة السعر =======
  const detectCurrency = (adObj = {}, priceStr = '') => {
    const possibleFields = [
      adObj?.currency,
      adObj?.currency_code,
      adObj?.price_currency,
      adObj?.currencyCode,
      adObj?.currency_name,
      adObj?.priceCurrency,
    ];

    for (const f of possibleFields) {
      if (!f) continue;
      const v = String(f).trim().toUpperCase();
      if (v.includes('USD') || v === 'USD' || v.includes('$') || v.includes('دولار')) return 'USD';
      if (
        v.includes('SYP') ||
        v.includes('L.S') ||
        v.includes('ل.س') ||
        v.includes('سورية') ||
        v.includes('س.ل') ||
        v.includes('SYP')
      )
        return 'SYP';
      if (v.includes('EUR') || v.includes('€')) return 'EUR';
    }

    const s = String(priceStr || '').trim();
    if (s.includes('$') || /USD/i.test(s) || /US\s?DOLLAR/i.test(s) || /دولار/i.test(s)) return 'USD';
    if (s.includes('ل.س') || s.includes('ل س') || /SYP/i.test(s) || /سورية/i.test(s) || /ليرة/i.test(s)) return 'SYP';
    if (s.includes('€') || /EUR/i.test(s)) return 'EUR';

    return null;
  };

  const formatNumberWithCommas = (num, locale = 'en-US', maximumFractionDigits = 0) => {
    try {
      return Intl.NumberFormat(locale, { maximumFractionDigits }).format(num);
    } catch (e) {
      return Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
  };

  const formatPrice = (price, adObj = {}) => {
    if (price === undefined || price === null || price === '') return '';

    const rawStr = String(price);
    const numParsed = Number(rawStr.toString().replace(/[^\d.-]/g, ''));
    const currencyDetected = detectCurrency(adObj, rawStr);

    if (!Number.isFinite(numParsed)) {
      // لا نستطيع تحويل إلى رقم — رجّع النص مع تنظيف خفيف
      return rawStr.replace(/\s+/g, ' ').trim();
    }

    // حسب العملة المعروفة
    if (currencyDetected === 'USD') {
      try {
        return Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
          numParsed
        );
      } catch (e) {
        return '$' + formatNumberWithCommas(numParsed, 'en-US');
      }
    }

    if (currencyDetected === 'SYP') {
      // Intl قد لا يوفر تنسيق محلي مناسب دائمًا، لذا نعرض عدد مفصول + لاحقة ل.س
      return formatNumberWithCommas(numParsed, 'en-US') + ' ل.س';
    }

    if (currencyDetected === 'EUR') {
      try {
        // صيغة أوروبية شائعة
        return Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(
          numParsed
        );
      } catch (e) {
        return formatNumberWithCommas(numParsed) + ' €';
      }
    }

    // افتراضي: رقم مفصول بدون عملة
    return formatNumberWithCommas(numParsed);
  };

  // ======= تنسيق التاريخ (افتراضي: YYYY-MM-DD) =======
  const formatDate = (dateInput) => {
    if (!dateInput) return null;
    try {
      const d = new Date(dateInput);
      if (Number.isNaN(d.getTime())) return String(dateInput).slice(0, 10);
      // اخترت تنسيق ISO قصير YYYY-MM-DD — غيّره إذا تفضّل تنسيق آخر
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    } catch (e) {
      return String(dateInput).slice(0, 10);
    }
  };

  const createdAt = ad?.created_at ? formatDate(ad.created_at) : null;

  return (
    <TouchableOpacity
      style={[styles.card, small && styles.cardSmall, containerStyle]}
      activeOpacity={0.85}
      onPress={() => onPress?.(ad)}
    >
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={[styles.cardImage, small && styles.cardImageSmall]} />
      ) : (
        <View style={[styles.cardImage, styles.cardPlaceholder]}>
          <Ionicons name="image" size={48} color="#007A3d" />
        </View>
      )}

      <TouchableOpacity style={styles.fav} onPress={() => onToggleFavorite?.(ad)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', width: '95%', justifyContent: 'space-between' }}>
          <Ionicons name={isFavorited ? 'heart' : 'heart-outline'} size={26} color={isFavorited ? 'red' : 'red'} />
          <View style={styles.viewsBadge}>
            <Ionicons name="eye" size={18} color="#fff" />
            <Text style={styles.viewsText}>{viewsCount}</Text>
          </View>
        </View>
      </TouchableOpacity>

      <View style={styles.body}>
        {(governorate || area) && (
          <View style={styles.locationBox}>
            <Ionicons name="location-sharp" size={16} color="#007A3d" style={{ marginRight: 6 }} />
            {governorate ? <Text style={styles.locationText}>{governorate}</Text> : null}
            {area ? <Text style={[styles.locationText, governorate ? { marginLeft: 6 } : null]}>- {area}</Text> : null}
          </View>
        )}

        <View
          style={[
            {
              flexDirection: 'row',
              alignItems: 'center',
              width: '100%',
              gap: 10, // RN doesn't support gap — kept for idea; remove if causing lint warnings
              justifyContent: 'center',
              flexWrap: 'wrap',
            },
          ]}
        >
          <Text numberOfLines={2} style={styles.title}>
            {ad.title ?? ad.name ?? 'بدون عنوان'}
          </Text>

          {ad.price ? <Text style={styles.price}>{formatPrice(ad.price, ad)}</Text> : null}
        </View>

        {createdAt ? <Text style={styles.date}>{createdAt}</Text> : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  // نحافظ على عرض افتراضي لكن يمكن تجاوزه بواسطة containerStyle الخارجي
  card: {
    width: 220,
    backgroundColor: '#fff',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#007a3d4a',
    marginRight: 12,
  },
  cardSmall: {
    width: 250,
  },

  cardImage: {
    width: '100%',
    height: 150,
    backgroundColor: '#eee',
  },
  cardImageSmall: {
    height: 180,
  },
  cardPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e6f6ee',
  },

  fav: {
    position: 'absolute',
    top: 10,
    right: 14,
    backgroundColor: 'transparent',
    zIndex: 5,
  },

  body: {
    paddingVertical: 5,
    alignItems: 'center',
  },

  locationBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: 13,
    fontFamily: 'Cairo-Bold',
    color: '#007A3d',
  },

  title: {
    fontSize: 14,
    color: '#0f172a',
    fontFamily: 'Cairo-Regular',
    textAlign: 'center',
    flexShrink: 1,
  },

  price: {
    fontSize: 14,
    color: '#007A3d',
    fontFamily: 'Cairo-Bold',
    textAlign: 'center',
    marginBottom: 5,
  },

  date: {
    fontSize: 12,
    color: '#6b7280',
    fontFamily: 'Cairo-Regular',
    textAlign: 'center',
  },

  // minimal styles for views badge
  viewsBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#007A3d',
    borderWidth: 0.6,
    borderColor: 'rgba(255,255,255,0.25)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
    // gap: 4 // RN older versions ignore gap — comment left intentionally
  },
  viewsText: {
    fontSize: 13,
    fontFamily: 'Cairo-Bold',
    color: '#fff',
    marginLeft: 6, // spacing between icon and number (since we used row-reverse)
  },
});
