// Tamil is the default language. Product and category names come from the database in both languages.
export type Lang = 'ta' | 'en';
export const pickName = (row: { name_ta?: string | null; name_en: string }, lang: Lang) =>
  lang === 'ta' && row.name_ta ? row.name_ta : row.name_en;
export const pickTitle = (row: { title_ta?: string | null; title_en?: string | null }, lang: Lang) =>
  (lang === 'ta' ? row.title_ta || row.title_en : row.title_en || row.title_ta) ?? '';

export const strings = {
  ta: {
    searchHint: 'பால், அரிசி, maggi… தேடுங்கள்', add: 'சேர்', cart: 'கூடை', home: 'முகப்பு', categories: 'வகைகள்',
    showingFor: 'இதற்கான முடிவுகள்', noResults: 'இது இப்போது இல்லை', askShop: 'கடையிடம் கேளுங்கள்', asked: 'கடைக்கு அனுப்பப்பட்டது',
    similar: 'இதே போன்றவை', together: 'இதனுடன் வாங்குபவை', unavailable: 'இருப்பு இல்லை', freeDeliveryGap: 'இலவச டெலிவரிக்கு இன்னும்',
    freeDelivery: 'இலவச டெலிவரி', deliveryFee: 'டெலிவரி கட்டணம்', subtotal: 'பொருட்கள்', total: 'மொத்தம்', savings: 'MRP-ஐ விட சேமிப்பு',
    minOrder: 'குறைந்தபட்ச ஆர்டர்', checkout: 'ஆர்டர் செய்', slotToday: 'இன்று', slotTomorrow: 'நாளை', orderWithin: 'நிமிடத்தில் ஆர்டர் செய்தால்',
    emptyCart: 'கூடை காலியாக உள்ளது', addMore: 'சேர்க்கலாம்', youMayNeed: 'இதுவும் தேவைப்படலாம்', cod: 'பணம் அல்லது UPI டெலிவரியின் போது',
    sort: { popular: 'பிரபலம்', price_low: 'விலை ↑', price_high: 'விலை ↓', discount: 'தள்ளுபடி', new: 'புதியவை' },
  },
  en: {
    searchHint: 'Search paal, rice, maggi…', add: 'ADD', cart: 'Cart', home: 'Home', categories: 'Categories',
    showingFor: 'Showing results for', noResults: 'We don’t have this yet', askShop: 'Ask the shop to stock it', asked: 'Sent to the shop',
    similar: 'Similar items', together: 'Often bought together', unavailable: 'Out of stock', freeDeliveryGap: 'Add for free delivery',
    freeDelivery: 'Free delivery', deliveryFee: 'Delivery fee', subtotal: 'Items', total: 'To pay', savings: 'Saved vs MRP',
    minOrder: 'Minimum order', checkout: 'Place order', slotToday: 'Today', slotTomorrow: 'Tomorrow', orderWithin: 'min left to order for',
    emptyCart: 'Your cart is empty', addMore: 'Add more', youMayNeed: 'You may also need', cod: 'Pay cash or UPI on delivery',
    sort: { popular: 'Popular', price_low: 'Price ↑', price_high: 'Price ↓', discount: 'Discount', new: 'New' },
  },
} as const;
export type Strings = (typeof strings)['en'];
export const t = (lang: Lang): Strings => strings[lang] as unknown as Strings;
