import React from 'react';
import { BespokeTraditionProps } from './types';
import ZoomToEatEngine, { ZoomEatTheme } from '../ZoomToEatEngine';

const VASILOPITA_THEME: ZoomEatTheme = {
  dishType: 'round_cake',
  dishNameEn: 'Vasilopita — New Year Sweet Bread',
  dishNameRu: 'Василопита — новогодний пирог с монеткой',
  pieceLabelEn: 'slice of Vasilopita',
  pieceLabelRu: 'кусочек Василопиты',
  pieceEmoji: '🍰',
  treasureEmoji: '🪙',
  treasureNameEn: 'Lucky Gold Flouri Coin',
  treasureNameRu: 'Счастливую золотую монетку (Флури)',
  fortuneEn:
    '🪙 Kali Chronia! {player} found the hidden gold Flouri coin inside the Vasilopita—wishing abundant luck, warmth, and joy all year long!',
  fortuneRu:
    '🪙 Кали Хрония! {player} нашёл(шла) счастливую золотую монетку Флури в пироге Василопита — удачи, тепла и радости на весь год!',
  bgGradient: 'bg-gradient-to-b from-[#1a1208] via-[#2c1a0a] to-[#0f0a05]',
  platterBg: 'radial-gradient(circle, #78350f 0%, #451a03 100%)',
  accentHex: '#fbbf24',
  cakeColors: ['#b45309', '#f59e0b', '#fcd34d'],
  bitesToFinish: 4,
};

const GreeceVasilopita: React.FC<BespokeTraditionProps> = (props) => {
  return <ZoomToEatEngine {...props} themeConfig={VASILOPITA_THEME} />;
};

export default GreeceVasilopita;
