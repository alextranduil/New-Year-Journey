import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import MemoryListSelectEngine, { MemoryListConfig } from '../MemoryListSelectEngine';

const JAPAN_OSECHI_CONFIG: MemoryListConfig = {
  countryFlag: '🇯🇵',
  headerEn: 'Japan · Osechi Bento Box',
  headerRu: 'Япония · Бенто Осэти-рёри',
  listTitleEn: 'Memorize the 5 Osechi Bento Dishes!',
  listTitleRu: 'Запомните 5 блюд бенто Осэти-рёри!',
  listSubtitleEn: 'Remember these 5 auspicious dishes — pack ONLY them into the lacquered box once the list hides!',
  listSubtitleRu: 'Запомните эти 5 праздничных блюд — сложите в коробочку ТОЛЬКО их!',
  playPromptEn: 'Pack ONLY the 5 remembered Osechi dishes into the red jubako bento box in the center!',
  playPromptRu: 'Сложите в лакированную коробочку в центре ТОЛЬКО 5 запомненных блюд Осэти!',
  vesselIcon: '🍱',
  vesselLabelEn: 'Jubako Box',
  vesselLabelRu: 'Коробочка дзюбако',
  doneIcons: '🍱✨🇯🇵',
  doneTitleEn: 'Osechi Bento Complete!',
  doneTitleRu: 'Осэти-рёри собран!',
  doneDescEn: 'You packed all 5 authentic Osechi dishes without mistake—wishing health, wealth, longevity, wisdom, and family joy!',
  doneDescRu: 'Все 5 традиционных блюд Осэти-рёри безошибочно собраны — здоровья, мудрости и долголетия в новом году!',
  blessingEn: (names) => `🍱✨ Authentic Osechi jubako bento box remembered & packed for ${names}!`,
  blessingRu: (names) => `🍱✨ Праздничный бенто Осэти-рёри безошибочно собран для ${names}!`,
  bgGradient: 'bg-gradient-to-b from-[#1f0a0e] via-[#361117] to-[#120508]',
  accentBorder: 'border-amber-400/60',
  accentText: 'text-amber-300',
  vesselClasses: 'bg-gradient-to-br from-red-900 via-red-950 to-black border-amber-400/80',
  items: [
    // 5 Authentic Osechi dishes (plain EN/RU names)
    { id: 'beans', icon: '🫘', valid: true, en: 'Black Beans', ru: 'Чёрные бобы' },
    { id: 'chestnut', icon: '🌰', valid: true, en: 'Sweet Chestnuts', ru: 'Сладкие каштаны' },
    { id: 'shrimp', icon: '🍤', valid: true, en: 'Shrimp', ru: 'Креветка' },
    { id: 'omelet', icon: '🍥', valid: true, en: 'Sweet Omelet', ru: 'Сладкий омлет' },
    { id: 'roe', icon: '🍣', valid: true, en: 'Herring Roe', ru: 'Икра' },
    // 7 Unrelated decoys
    { id: 'd_burger', icon: '🍔', valid: false, en: 'Burger', ru: 'Бургер' },
    { id: 'd_fries', icon: '🍟', valid: false, en: 'French Fries', ru: 'Картофель фри' },
    { id: 'd_taco', icon: '🌮', valid: false, en: 'Taco', ru: 'Тако' },
    { id: 'd_cupcake', icon: '🧁', valid: false, en: 'Cupcake', ru: 'Кекс' },
    { id: 'd_popcorn', icon: '🍿', valid: false, en: 'Popcorn', ru: 'Попкорн' },
    { id: 'd_hotdog', icon: '🌭', valid: false, en: 'Hot Dog', ru: 'Хот-дог' },
    { id: 'd_croissant', icon: '🥐', valid: false, en: 'Croissant', ru: 'Круассан' },
  ],
};

const JapanOsechiBento: React.FC<BespokeTraditionProps> = (props) => (
  <MemoryListSelectEngine {...props} config={JAPAN_OSECHI_CONFIG} />
);

export default JapanOsechiBento;
