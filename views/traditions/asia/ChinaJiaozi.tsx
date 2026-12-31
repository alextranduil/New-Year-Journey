import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import ZoomToEatEngine, { ZoomEatTheme } from '../ZoomToEatEngine';

const JIAOZI_THEME: ZoomEatTheme = {
  dishType: 'platter_items',
  dishNameEn: 'Jiǎozi Dumplings — Steaming Bamboo Steamer',
  dishNameRu: 'Пельмени Цзяоцзы — поиск счастливой монетки',
  pieceLabelEn: 'Jiǎozi dumpling',
  pieceLabelRu: 'пельмень цзяоцзы',
  pieceEmoji: '🥟',
  treasureEmoji: '🪙',
  treasureNameEn: 'Lucky Wealth Coin',
  treasureNameRu: 'Счастливую монетку богатства',
  fortuneEn:
    '🪙 Xīnnián Kuàilè! {player} discovered the lucky coin folded inside the Jiǎozi—wishing prosperity, unity, and good fortune all year!',
  fortuneRu:
    '🪙 Синьнянь куайлэ! {player} нашёл(шла) счастливую монетку в пельмене цзяоцзы — богатства, согласия и удачи в новом году!',
  bgGradient: 'bg-gradient-to-b from-[#23090a] via-[#3a0f12] to-[#140506]',
  platterBg: 'radial-gradient(circle, #d97706 0%, #92400e 65%, #78350f 100%)',
  accentHex: '#facc15',
  bitesToFinish: 3,
};

const ChinaJiaozi: React.FC<BespokeTraditionProps> = (props) => {
  return <ZoomToEatEngine {...props} themeConfig={JIAOZI_THEME} />;
};

export default ChinaJiaozi;
