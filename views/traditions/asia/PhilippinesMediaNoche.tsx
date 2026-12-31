import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import MemoryListSelectEngine, { MemoryListConfig } from '../MemoryListSelectEngine';

const PHILIPPINES_CONFIG: MemoryListConfig = {
  countryFlag: '🇵🇭',
  headerEn: 'The Philippines · 12 Round Fruits',
  headerRu: 'Филиппины · 12 круглых фруктов',
  listTitleEn: 'Memorize the 12 Round Fruits!',
  listTitleRu: 'Запомните 12 круглых фруктов!',
  listSubtitleEn: 'Remember these 12 round fruits for Media Noche — pick ONLY them once the list hides!',
  listSubtitleRu: 'Запомните эти 12 круглых фруктов для стола Media Noche — соберите ТОЛЬКО их!',
  playPromptEn: 'Place ONLY the 12 remembered round fruits into the center bowl (skip unrelated items)!',
  playPromptRu: 'Сложите в чашу в центре ТОЛЬКО 12 запомненных круглых фруктов!',
  vesselIcon: '🧺',
  vesselLabelEn: 'Fruit Bowl',
  vesselLabelRu: 'Фруктовая чаша',
  doneIcons: '🍊🍉🍇🇵🇭',
  doneTitleEn: '12 Round Fruits Ready!',
  doneTitleRu: '12 круглых фруктов собраны!',
  doneDescEn: 'All 12 round fruits shine in your Media Noche centerpiece—bringing prosperity to every month of the year!',
  doneDescRu: 'Все 12 круглых фруктов собраны на столе Media Noche — символ достатка в каждом месяце нового года!',
  blessingEn: (names) => `🍊🍇 All 12 round fruits remembered & arranged for Media Noche—Manigong Bagong Taon to ${names}!`,
  blessingRu: (names) => `🍊🍇 Все 12 круглых фруктов безошибочно собраны для ${names}!`,
  bgGradient: 'bg-gradient-to-b from-[#231407] via-[#3b210b] to-[#170c04]',
  accentBorder: 'border-amber-400/60',
  accentText: 'text-amber-300',
  vesselClasses: 'bg-gradient-to-b from-amber-700 via-amber-900 to-amber-950 border-amber-400',
  items: [
    // 12 Round Fruits
    { id: 'r1', icon: '🍊', valid: true, en: 'Orange', ru: 'Апельсин' },
    { id: 'r2', icon: '🍎', valid: true, en: 'Red Apple', ru: 'Красное яблоко' },
    { id: 'r3', icon: '🍉', valid: true, en: 'Watermelon', ru: 'Арбуз' },
    { id: 'r4', icon: '🍈', valid: true, en: 'Melon', ru: 'Дыня' },
    { id: 'r5', icon: '🍇', valid: true, en: 'Grapes', ru: 'Виноград' },
    { id: 'r6', icon: '🍑', valid: true, en: 'Peach', ru: 'Персик' },
    { id: 'r7', icon: '🍒', valid: true, en: 'Cherries', ru: 'Вишня' },
    { id: 'r8', icon: '🥝', valid: true, en: 'Kiwi', ru: 'Киви' },
    { id: 'r9', icon: '🥥', valid: true, en: 'Coconut', ru: 'Кокос' },
    { id: 'r10', icon: '🍋', valid: true, en: 'Citrus', ru: 'Цитрон' },
    { id: 'r11', icon: '🫐', valid: true, en: 'Blueberries', ru: 'Черника' },
    { id: 'r12', icon: '🍏', valid: true, en: 'Green Apple', ru: 'Зелёное яблоко' },
    // 6 Unrelated Non-Round Decoys
    { id: 'd1', icon: '🍌', valid: false, en: 'Banana', ru: 'Банан' },
    { id: 'd2', icon: '🍍', valid: false, en: 'Pineapple', ru: 'Ананас' },
    { id: 'd3', icon: '🥕', valid: false, en: 'Carrot', ru: 'Морковь' },
    { id: 'd4', icon: '🌽', valid: false, en: 'Corn', ru: 'Кукуруза' },
    { id: 'd5', icon: '🥦', valid: false, en: 'Broccoli', ru: 'Брокколи' },
    { id: 'd6', icon: '🍆', valid: false, en: 'Eggplant', ru: 'Баклажан' },
  ],
};

const PhilippinesMediaNoche: React.FC<BespokeTraditionProps> = (props) => (
  <MemoryListSelectEngine {...props} config={PHILIPPINES_CONFIG} />
);

export default PhilippinesMediaNoche;
