import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import MemoryListSelectEngine, { MemoryListConfig } from '../MemoryListSelectEngine';

const UGADI_CONFIG: MemoryListConfig = {
  countryFlag: '🇮🇳',
  headerEn: 'India · Ugadi Pachadi (6 Flavors)',
  headerRu: 'Индия · Угади Пачади (6 вкусов)',
  listTitleEn: 'Memorize the 6 Ugadi Pachadi Ingredients!',
  listTitleRu: 'Запомните 6 ингредиентов Угади Пачади!',
  listSubtitleEn: 'Remember these 6 symbolic tastes of life — pick ONLY them after the list hides!',
  listSubtitleRu: 'Запомните 6 символических вкусов жизни — выберите ТОЛЬКО их после скрытия списка!',
  playPromptEn: 'Drop ONLY the 6 remembered Ugadi Pachadi ingredients into the brass bowl!',
  playPromptRu: 'Добавьте в латунную чашу в центре ТОЛЬКО 6 запомненных ингредиентов Угади Пачади!',
  vesselIcon: '🥣',
  vesselLabelEn: 'Brass Bowl',
  vesselLabelRu: 'Латунная чаша',
  doneIcons: '🥣✨🇮🇳',
  doneTitleEn: 'Happy Ugadi!',
  doneTitleRu: 'Счастливого Угади!',
  doneDescEn: 'You remembered all 6 flavors of Ugadi Pachadi—embracing joy, surprise, courage, and balance in the new year!',
  doneDescRu: 'Все 6 вкусов Угади Пачади безошибочно собраны — пусть новый год принесёт гармонию и радость!',
  blessingEn: (names) => `🥣✨ All 6 Ugadi Pachadi flavors remembered & mixed for ${names}!`,
  blessingRu: (names) => `🥣✨ Все 6 вкусов Угади Пачади безошибочно собраны для ${names}!`,
  bgGradient: 'bg-gradient-to-b from-[#2b1408] via-[#4a220c] to-[#1a0b04]',
  accentBorder: 'border-amber-400/60',
  accentText: 'text-amber-300',
  vesselClasses: 'bg-gradient-to-b from-amber-500 via-amber-700 to-amber-950 border-yellow-200',
  items: [
    // 6 Authentic Ugadi Pachadi items (plain names, no hints)
    { id: 'jaggery', icon: '🍯', valid: true, en: 'Jaggery', ru: 'Пальмовый сахар' },
    { id: 'neem', icon: '🌿', valid: true, en: 'Neem Blossoms', ru: 'Цветки нима' },
    { id: 'mango', icon: '🥭', valid: true, en: 'Raw Mango', ru: 'Зелёный манго' },
    { id: 'tamarind', icon: '🍋', valid: true, en: 'Tamarind', ru: 'Тамаринд' },
    { id: 'chili', icon: '🌶️', valid: true, en: 'Chili', ru: 'Чили' },
    { id: 'salt', icon: '🧂', valid: true, en: 'Salt', ru: 'Соль' },
    // 6 Unrelated decoys
    { id: 'd_pizza', icon: '🍕', valid: false, en: 'Pizza', ru: 'Пицца' },
    { id: 'd_cheese', icon: '🧀', valid: false, en: 'Cheese', ru: 'Сыр' },
    { id: 'd_ice', icon: '🍦', valid: false, en: 'Ice Cream', ru: 'Мороженое' },
    { id: 'd_bread', icon: '🥖', valid: false, en: 'Bread', ru: 'Хлеб' },
    { id: 'd_grapes', icon: '🍇', valid: false, en: 'Grapes', ru: 'Виноград' },
    { id: 'd_cookie', icon: '🍪', valid: false, en: 'Cookie', ru: 'Печенье' },
  ],
};

const IndiaUgadiPachadi: React.FC<BespokeTraditionProps> = (props) => (
  <MemoryListSelectEngine {...props} config={UGADI_CONFIG} />
);

export default IndiaUgadiPachadi;
