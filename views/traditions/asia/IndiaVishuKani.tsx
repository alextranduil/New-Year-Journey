import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import MemoryListSelectEngine, { MemoryListConfig } from '../MemoryListSelectEngine';

const VISHU_CONFIG: MemoryListConfig = {
  countryFlag: '🇮🇳',
  headerEn: 'India · Vishu Kani Morning Tray',
  headerRu: 'Индия · Утренний поднос Вишу Кани',
  listTitleEn: 'Memorize the 6 Vishu Kani Tray Items!',
  listTitleRu: 'Запомните 6 предметов подноса Вишу Кани!',
  listSubtitleEn: 'Remember these 6 auspicious morning gifts — choose ONLY them once the list hides!',
  listSubtitleRu: 'Запомните 6 утренних символов — выберите ТОЛЬКО их, когда список скроется!',
  playPromptEn: 'Place ONLY the 6 remembered Vishu Kani objects onto the golden tray in the center!',
  playPromptRu: 'Разложите на золотом подносе в центре ТОЛЬКО 6 запомненных символов Вишу Кани!',
  vesselIcon: '🪞',
  vesselLabelEn: 'Golden Tray',
  vesselLabelRu: 'Золотой поднос',
  doneIcons: '🪞🌼🇮🇳',
  doneTitleEn: 'Radiant Vishu Kani Tray!',
  doneTitleRu: 'Сияющий поднос Вишу Кани!',
  doneDescEn: 'Every auspicious morning object is arranged without mistake—welcoming light, gratitude, and learning!',
  doneDescRu: 'Все 6 счастливых утренних символов собраны на подносе — пусть первый взгляд нового года принесёт свет!',
  blessingEn: (names) => `🪞🌼 Auspicious Vishu Kani morning tray remembered & arranged for ${names}!`,
  blessingRu: (names) => `🪞🌼 Утренний поднос Вишу Кани безошибочно собран для ${names}!`,
  bgGradient: 'bg-gradient-to-b from-[#2b1705] via-[#4a2b09] to-[#1a0f04]',
  accentBorder: 'border-amber-400/60',
  accentText: 'text-amber-300',
  vesselClasses: 'bg-gradient-to-br from-amber-400/80 via-amber-600/80 to-amber-900 border-yellow-200',
  items: [
    // 6 Authentic Vishu Kani items
    { id: 'fruit', icon: '🥭', valid: true, en: 'Fresh Fruit', ru: 'Свежие фрукты' },
    { id: 'marigold', icon: '🌼', valid: true, en: 'Marigolds', ru: 'Бархатцы' },
    { id: 'coins', icon: '🪙', valid: true, en: 'Gold Coins', ru: 'Золотые монеты' },
    { id: 'rice', icon: '🍚', valid: true, en: 'Harvest Rice', ru: 'Рис урожая' },
    { id: 'pen', icon: '🖋️', valid: true, en: 'Fountain Pen', ru: 'Перо знаний' },
    { id: 'mirror', icon: '🪞', valid: true, en: 'Brass Mirror', ru: 'Зеркало' },
    // 6 Unrelated decoys
    { id: 'd_shoe', icon: '👟', valid: false, en: 'Sneaker', ru: 'Кроссовок' },
    { id: 'd_ball', icon: '⚽', valid: false, en: 'Soccer Ball', ru: 'Мяч' },
    { id: 'd_phones', icon: '🎧', valid: false, en: 'Headphones', ru: 'Наушники' },
    { id: 'd_burger', icon: '🍔', valid: false, en: 'Burger', ru: 'Бургер' },
    { id: 'd_umbrella', icon: '☂️', valid: false, en: 'Umbrella', ru: 'Зонт' },
    { id: 'd_scissors', icon: '✂️', valid: false, en: 'Scissors', ru: 'Ножницы' },
  ],
};

const IndiaVishuKani: React.FC<BespokeTraditionProps> = (props) => (
  <MemoryListSelectEngine {...props} config={VISHU_CONFIG} />
);

export default IndiaVishuKani;
