import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import MemoryListSelectEngine, { MemoryListConfig } from '../MemoryListSelectEngine';

const KAZAKHSTAN_CONFIG: MemoryListConfig = {
  countryFlag: '🇰🇿',
  headerEn: 'Kazakhstan · 7-Ingredient Nauryz Kozhe',
  headerRu: 'Казахстан · Суп Наурыз коже (7 продуктов)',
  listTitleEn: 'Memorize the 7 Nauryz Kozhe Ingredients!',
  listTitleRu: 'Запомните 7 продуктов Наурыз коже!',
  listSubtitleEn: 'Study the 7 sacred soup ingredients — once you start, the list hides!',
  listSubtitleRu: 'Запомните 7 священных продуктов для супа — после старта список скроется!',
  playPromptEn: 'Drop ONLY the 7 remembered Nauryz Kozhe ingredients into the kazan in the center!',
  playPromptRu: 'Положите в казан в центре ТОЛЬКО 7 запомненных продуктов Наурыз коже!',
  vesselIcon: '🫕',
  vesselLabelEn: 'Kazan Pot',
  vesselLabelRu: 'Казан',
  doneIcons: '🍲✨🇰🇿',
  doneTitleEn: 'Nauryz Qutty Bolsyn!',
  doneTitleRu: 'Наурыз құтты болсын!',
  doneDescEn: 'All 7 sacred ingredients are simmering in the kazan—wishing hospitality and warmth for seven guests!',
  doneDescRu: 'Все 7 обязательных продуктов собраны в казане — пусть весенний Наурыз коже принесёт достаток!',
  blessingEn: (names) => `🍲🇰🇿 Nauryz Qutty Bolsyn! All 7 sacred Nauryz Kozhe ingredients remembered & cooked for ${names}!`,
  blessingRu: (names) => `🍲🇰🇿 Наурыз құтты болсын! Все 7 священных продуктов Наурыз коже безошибочно собраны для ${names}!`,
  bgGradient: 'bg-gradient-to-b from-[#0a2336] via-[#133b54] to-[#1a140d]',
  accentBorder: 'border-sky-400/60',
  accentText: 'text-sky-300',
  vesselClasses: 'bg-gradient-to-b from-stone-700 via-stone-800 to-black border-amber-400/80',
  items: [
    // 7 Authentic Nauryz Kozhe ingredients
    { id: 'water', icon: '💧', valid: true, en: 'Water', ru: 'Вода' },
    { id: 'meat', icon: '🥩', valid: true, en: 'Meat', ru: 'Мясо' },
    { id: 'salt', icon: '🧂', valid: true, en: 'Salt', ru: 'Соль' },
    { id: 'butter', icon: '🧈', valid: true, en: 'Butter', ru: 'Масло' },
    { id: 'noodles', icon: '🥟', valid: true, en: 'Flour Noodles', ru: 'Мука и лапша' },
    { id: 'grain', icon: '🌾', valid: true, en: 'Grain', ru: 'Зерно' },
    { id: 'ayran', icon: '🥛', valid: true, en: 'Ayran', ru: 'Айран' },
    // 7 Unrelated decoys
    { id: 'd_choco', icon: '🍫', valid: false, en: 'Chocolate', ru: 'Шоколад' },
    { id: 'd_lemon', icon: '🍋', valid: false, en: 'Lemon', ru: 'Лимон' },
    { id: 'd_icecream', icon: '🍦', valid: false, en: 'Ice Cream', ru: 'Мороженое' },
    { id: 'd_berry', icon: '🍓', valid: false, en: 'Strawberry', ru: 'Клубника' },
    { id: 'd_donut', icon: '🍩', valid: false, en: 'Donut', ru: 'Пончик' },
    { id: 'd_coffee', icon: '☕', valid: false, en: 'Coffee', ru: 'Кофе' },
    { id: 'd_pineapple', icon: '🍍', valid: false, en: 'Pineapple', ru: 'Ананас' },
  ],
};

const KazakhstanNauryz: React.FC<BespokeTraditionProps> = (props) => (
  <MemoryListSelectEngine {...props} config={KAZAKHSTAN_CONFIG} />
);

export default KazakhstanNauryz;
