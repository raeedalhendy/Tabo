import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// شاشة "عروضنا" — متوافقة من ناحية الخطوط والألوان مع بقية التطبيق

export default function OffersScreen() {
  // رقم التواصل الآن ثابت (غير قابل للتعديل)
  const phone = '+963969477454';

  // مصفوفة العروض — حذفنا عرض الدرون وخفّضنا الأسعار لتناسب السوق المحلي
  const [offers] = useState([
    {
      id: 'r1',
      title: 'ريل واحد + ستوري',
      description: 'إنتاج ريل قصير بمونتاج احترافي + ستوري ترويجية. مناسب للإعلانات السريعة.',
      price: '8',
      note: 'مثالي للعقارات الصغيرة أو المشاركة السريعة.',
      popular: false,
    },
    {
      id: 'r4',
      title: '4 ريلز لشهر كامل + ستوري لكل ريل',
      description: 'سلسلة محتوى لشهر كامل — تفاعل مستمر ومتابعة للجمهور.',
      price: '35',
      note: 'توفير جدول نشر احترافي ومتابعة بسيطة.',
      popular: true,
    },
    {
      id: 'p3',
      title: '8 ستوري + 4 ريلز',
      description: 'باقة متوازنة لزيادة الظهور خلال الشهر مع مونتاج سريع.',
      price: '50',
      note: 'تغطي أكثر من خاصية عرض للعقار.',
      popular: false,
    },

    // إضافات جديدة مغرية مع أسعار أقل
    {
      id: 'photo1',
      title: 'تصوير احترافي + 2 ريلز',
      description: 'تصوير احترافي للعقار (صور داخلية وخارجية) + تحرير 2 ريلز قصيرة.',
      price: '80',
      originalPrice: '110',
      note: 'خصم للمجموعات — جودة عالية لعرض احترافي.',
      popular: true,
      limited: true, // عرض محدود
    },
    {
      id: 'featuredBoost',
      title: 'تعزيز الإعلان — Featured Listing',
      description: 'نشر مميز لعرضك على صفحاتنا وقنوات التواصل لزيادة ظهور الإعلان.',
      price: '20',
      note: 'زيادة الظهور لمدة أسبوع.',
      popular: true,
    },
    {
      id: 'socialMonthly',
      title: 'إدارة وسائل التواصل (شهري)',
      description: 'نشر 8 منشورات + 4 ستوريز + 2 ريلز شهريًا مع متابعة أساسية للرسائل.',
      price: '80',
      note: 'حل شامل لمن يريد تسويق مستمر.',
      popular: false,
    },
    {
      id: 'combo',
      title: 'باقة تميز (تصوير + فيديو + ريلز)',
      description: 'حزمة متكاملة: تصوير احترافي، فيديو جولة داخلية، 3 ريلز مروّجة.',
      price: '180',
      originalPrice: '230',
      note: 'أفضل قيمة — باقة كاملة لتسريع البيع/التأجير.',
      popular: true,
      limited: true,
    },
    {
      id: 'quickPromo',
      title: 'عرض سريع — خصم 15% لأول 10 حجوزات',
      description: 'احصل على خصم فوري على أي باقة عند الحجز الآن (يطبق تلقائياً).',
      price: 'متغير',
      note: 'اتصل أو ارسل رسالة لمعرفة السعر بعد الخصم.',
      popular: false,
      limited: true,
    },
  ]);

  const cleanDigits = (raw) => (raw || '').replace(/[^0-9]/g, '');

  const onCall = () => {
    const digits = cleanDigits(phone);
    if (!digits) {
      Alert.alert('تنبيه', 'الرجاء إضافة رقم صالح للتواصل.');
      return;
    }
    const telUrl = `tel:${digits}`;
    Linking.openURL(telUrl).catch(() => {
      Alert.alert('خطأ', 'تعذر فتح تطبيق الاتصال على هذا الجهاز.');
    });
  };

  const onWhatsAppWithMessage = (message) => {
    const digits = cleanDigits(phone);
    if (!digits) {
      Alert.alert('تنبيه', 'الرجاء إضافة رقم صالح للواتساب.');
      return;
    }
    // wa.me يتطلب الرقم بصيغة دولية بدون "+"
    const waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    Linking.openURL(waUrl).catch(() => {
      Alert.alert('خطأ', 'تعذر فتح واتساب على هذا الجهاز.');
    });
  };

  // الآن: عند اختيار باقة، نفتح واتساب مع رسالة جاهزة تُحدِّد الباقة والسعر
  const onBook = (offer) => {
    let priceText = offer.price;
    if (offer.originalPrice && offer.price !== 'متغير') {
      priceText = `${offer.price} (بعد خصم من ${offer.originalPrice})`;
    }

    const limitedNote = offer.limited ? '\n\nملاحظة: هذا عرض محدود — سارع بالحجز.' : '';
    const message = `مرحباً، أود حجز العرض التالي:\n\n${offer.title}\nالسعر: ${priceText}\n\n${offer.note || ''}${limitedNote}\n\nالاسم: \nالهاتف: `;
    onWhatsAppWithMessage(message);
  };

  const renderOffer = ({ item }) => {
    // حساب نسبة الخصم إن وُجدت أسعار أصلية وعددية
    let discountText = null;
    if (item.originalPrice && item.price && item.price !== 'متغير') {
      const orig = Number(item.originalPrice);
      const nowp = Number(item.price);
      if (!isNaN(orig) && !isNaN(nowp) && orig > nowp) {
        const pct = Math.round(((orig - nowp) / orig) * 100);
        discountText = `خصم ${pct}%`;
      }
    }

    return (
      <View style={[styles.card, item.popular ? styles.cardPopular : null]}>
        <View style={styles.cardHeader}>
          <Ionicons name="pricetag" size={20} color={stylesVars.primary} />
          <Text style={styles.cardTitle}>{item.title}</Text>

          {/* شارات */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {item.popular ? (
              <View style={styles.badgePopular}>
                <Text style={styles.badgeText}>شائع</Text>
              </View>
            ) : null}

            {item.limited ? (
              <View style={styles.badgeLimited}>
                <Text style={styles.badgeText}>عرض محدود</Text>
              </View>
            ) : null}

            {discountText ? (
              <View style={styles.badgeDiscount}>
                <Text style={styles.badgeText}>{discountText}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <Text style={styles.cardDesc}>{item.description}</Text>

        <View style={styles.cardFooter}>
          <View>
            {/* سعر أصلي مخطوط إن وجد */}
            {item.originalPrice && item.price && item.price !== 'متغير' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.priceText}>${item.price}</Text>
                <Text style={styles.originalPrice}>${item.originalPrice}</Text>
              </View>
            ) : (
              <Text style={styles.priceText}>
                {item.price === 'متغير' ? item.price : `$${item.price}`}
              </Text>
            )}

            <Text style={styles.noteText}>{item.note}</Text>
          </View>

          <TouchableOpacity style={styles.bookBtn} onPress={() => onBook(item)}>
            <Text style={styles.bookBtnText}>احجز الآن</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.contactRow}>
        <View style={{ flex: 1 }}>
          {/* رقم ثابت للعرض */}
          <View style={styles.phoneRow}>
            <Text style={styles.phoneText}>{phone}</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', marginLeft: 8 }}>
          <TouchableOpacity style={styles.callBtn} onPress={onCall}>
            <Ionicons name="call" size={18} color="#fff" />
            <Text style={styles.callBtnText}>اتصال</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.whatsappBtn}
            onPress={() =>
              onWhatsAppWithMessage(
                'مرحباً، أود الاستفسار عن عروضكم. الرجاء التواصل معي.'
              )
            }
          >
            <Ionicons name="logo-whatsapp" size={18} color="#fff" />
            <Text style={styles.whatsappBtnText}>واتساب</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.sectionTitle}>عروضنا للخدمات — اختر ما يناسبك</Text>

      <FlatList
        data={offers}
        keyExtractor={(i) => i.id}
        renderItem={renderOffer}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

// ألوان ومتغيرات بسيطة متوافقة مع باقي التطبيق
const stylesVars = {
  primary: '#007A3d', // اللون الأخضر الأساسي
  accent: '#007A3d',
  bg: '#fff',
  text: '#222',
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stylesVars.bg, paddingLeft: 16, paddingRight: 16, direction: 'rtl' },

  contactRow: { flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 14 },
  contactLabel: { fontFamily: 'Cairo-Bold', fontSize: 14, color: stylesVars.text, marginBottom: 6 },

  phoneRow: { flexDirection: 'row-reverse', alignItems: 'center' },
  phoneText: { fontFamily: 'Cairo-Regular', fontSize: 16, color: stylesVars.primary },

  editRow: { flexDirection: 'row-reverse', alignItems: 'center' },
  phoneInput: { borderWidth: 1, borderColor: '#eee', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, minWidth: 160, fontFamily: 'Cairo-Regular' },
  saveBtn: { backgroundColor: stylesVars.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, marginLeft: 8 },
  saveBtnText: { color: '#fff', fontFamily: 'Cairo-Bold' },

  callBtn: { backgroundColor: stylesVars.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, marginLeft: 8, flexDirection: 'row', alignItems: 'center' },
  callBtnText: { color: '#fff', marginLeft: 6, fontFamily: 'Cairo-Bold' },

  whatsappBtn: { backgroundColor: '#25D366', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, marginLeft: 8, flexDirection: 'row', alignItems: 'center' },
  whatsappBtnText: { color: '#fff', marginLeft: 6, fontFamily: 'Cairo-Bold' },

  sectionTitle: { fontFamily: 'Cairo-Bold', fontSize: 18, marginBottom: 10, color: stylesVars.text },

  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: stylesVars.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardPopular: {
    borderColor: '#ffb300',
    shadowOpacity: 0.12,
  },
  cardHeader: { flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 8, justifyContent: 'space-between' },
  cardTitle: { fontFamily: 'Cairo-Bold', fontSize: 14, marginRight: 8, color: stylesVars.text, flex: 1 },
  cardDesc: { fontFamily: 'Cairo-Regular', fontSize: 13, color: '#555', marginBottom: 10 },

  cardFooter: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  priceText: { fontFamily: 'Cairo-Bold', fontSize: 16, color: stylesVars.primary },
  originalPrice: { fontFamily: 'Cairo-Regular', fontSize: 12, color: '#999', textDecorationLine: 'line-through', marginLeft: 8 },

  noteText: { fontFamily: 'Cairo-Regular', fontSize: 12, color: '#777' },

  bookBtn: { backgroundColor: stylesVars.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  bookBtnText: { fontFamily: 'Cairo-Bold', color: '#fff' },

  /* Badges */
  badgePopular: { backgroundColor: '#ffb300', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginLeft: 6 },
  badgeLimited: { backgroundColor: '#e53935', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginLeft: 6 },
  badgeDiscount: { backgroundColor: '#007A3d', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginLeft: 6 },
  badgeText: { color: '#fff', fontFamily: 'Cairo-Bold', fontSize: 11 },
});
