import React from 'react';
import { BespokeTraditionProps } from './types';
import ZoomToEatEngine, { ZoomEatTheme } from '../ZoomToEatEngine';

const BERLINER_THEME: ZoomEatTheme = {
  dishType: 'platter_items',
  dishNameEn: 'Berliner Pfannkuchen — Secret Mustard Prank',
  dishNameRu: 'Пончики берлинеры — тайный розыгрыш с горчицей',
  pieceLabelEn: 'Berliner doughnut',
  pieceLabelRu: 'пончик берлинер',
  pieceEmoji: '🍩',
  treasureEmoji: '🟡',
  treasureNameEn: 'Playful Mustard-Filled Berliner!',
  treasureNameRu: 'Пончик с весёлой горчицей!',
  fortuneEn:
    '🟡 Frohes Neues Jahr! {player} bit straight into the sneaky mustard Berliner—which in Germany means extra laughter and bright luck all year!',
  fortuneRu:
    '🟡 Frohes Neues Jahr! {player} откусил(а) тот самый пончик с горчицей — в Германии это сулит самый весёлый и удачный год!',
  bgGradient: 'bg-gradient-to-b from-[#1e1510] via-[#312116] to-[#120c08]',
  platterBg: 'radial-gradient(circle, #78350f 0%, #451a03 100%)',
  accentHex: '#facc15',
  bitesToFinish: 4,
};

const GermanyBerliner: React.FC<BespokeTraditionProps> = (props) => {
  return <ZoomToEatEngine {...props} themeConfig={BERLINER_THEME} />;
};

export default GermanyBerliner;
