import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import MemoryListSelectEngine, { MemoryListConfig } from '../MemoryListSelectEngine';

// No Persian-S letter hints on products — ONLY plain EN/RU names!
const IRAN_CONFIG: MemoryListConfig = {
  countryFlag: '🇮🇷',
  headerEn: 'Iran · Haft-Sin Table',
  headerRu: 'Иран · Стол Хафт-Син',
  listTitleEn: 'Memorize the 7 Haft-Sin Items!',
  listTitleRu: 'Запомните 7 символов Хафт-Син!',
  listSubtitleEn: 'Remember these 7 traditional products — the list will hide when you start!',
  listSubtitleRu: 'Запомните эти 7 традиционных продуктов — список скроется после старта!',
  playPromptEn: 'Drag ONLY the 7 remembered Haft-Sin products onto the sofreh cloth in the center!',
  playPromptRu: 'Перенесите на скатерть в центре ТОЛЬКО 7 запомненных продуктов Хафт-Син!',
  vesselIcon: '🧺',
  vesselLabelEn: 'Haft-Sin Cloth',
  vesselLabelRu: 'Скатерть софре',
  doneIcons: '🌱🍎🇮🇷',
  doneTitleEn: 'Nowruz Mobarak!',
  doneTitleRu: 'Навруз муборак!',
  doneDescEn: 'You remembered and placed all 7 traditional Haft-Sin spring symbols without a single mistake!',
  doneDescRu: 'Вы запомнили и безошибочно собрали все 7 весенних символов стола Хафт-Син!',
  blessingEn: (names) => `🌱🍎 Nowruz Mobarak! All 7 traditional Haft-Sin symbols remembered & arranged for ${names}!`,
  blessingRu: (names) => `🌱🍎 Навруз муборак! Все 7 символов стола Хафт-Син безошибочно собраны для ${names}!`,
  bgGradient: 'bg-gradient-to-b from-[#0b2620] via-[#133b30] to-[#081a15]',
  accentBorder: 'border-emerald-400/60',
  accentText: 'text-emerald-300',
  vesselClasses: 'bg-gradient-to-br from-teal-800 via-emerald-900 to-teal-950 border-amber-400/80',
  items: [
    // 7 Authentic Haft-Sin items (plain EN/RU names, NO letter hints!)
    { id: 'sprouts', icon: '🌱', valid: true, en: 'Wheat Sprouts', ru: 'Ростки пшеницы' },
    { id: 'pudding', icon: '🍮', valid: true, en: 'Sweet Pudding', ru: 'Сладкий пудинг' },
    { id: 'oleaster', icon: '🫒', valid: true, en: 'Oleaster Fruit', ru: 'Плоды лоха' },
    { id: 'garlic', icon: '🧄', valid: true, en: 'Garlic', ru: 'Чеснок' },
    { id: 'apple', icon: '🍎', valid: true, en: 'Red Apple', ru: 'Красное яблоко' },
    { id: 'sumac', icon: '🫐', valid: true, en: 'Sumac Berries', ru: 'Ягоды сумаха' },
    { id: 'vinegar', icon: '🍶', valid: true, en: 'Vinegar', ru: 'Уксус' },
    // 7 Unrelated non-S products
    { id: 'd_pizza', icon: '🍕', valid: false, en: 'Pizza', ru: 'Пицца' },
    { id: 'd_cupcake', icon: '🧁', valid: false, en: 'Cupcake', ru: 'Кекс' },
    { id: 'd_burger', icon: '🍔', valid: false, en: 'Burger', ru: 'Бургер' },
    { id: 'd_banana', icon: '🍌', valid: false, en: 'Banana', ru: 'Банан' },
    { id: 'd_cheese', icon: '🧀', valid: false, en: 'Cheese', ru: 'Сыр' },
    { id: 'd_croissant', icon: '🥐', valid: false, en: 'Croissant', ru: 'Круассан' },
    { id: 'd_carrot', icon: '🥕', valid: false, en: 'Carrot', ru: 'Морковь' },
  ],
};

const IranHaftSin: React.FC<BespokeTraditionProps> = (props) => (
  <MemoryListSelectEngine {...props} config={IRAN_CONFIG} />
);

export default IranHaftSin;
