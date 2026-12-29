import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import JapanOshogatsu from './JapanOshogatsu';
import PhilippinesMediaNoche from './PhilippinesMediaNoche';
import ChinaSpringFestival from './ChinaSpringFestival';
import KoreaSeollalYutnori from './KoreaSeollalYutnori';
import VietnamTetCarp from './VietnamTetCarp';
import BaliNyepiMic from './BaliNyepiMic';
import IranNowruz from './IranNowruz';
import KazakhstanNauryz from './KazakhstanNauryz';
import UzbekistanSumalak from './UzbekistanSumalak';
import IndiaNewYear from './IndiaNewYear';
import ThailandSongkran from './ThailandSongkran';

export const BESPOKE_ASIA_TRADITIONS: Record<string, React.FC<BespokeTraditionProps>> = {
  japan_joya_no_kane: JapanOshogatsu,
  japan_omikuji_soba: JapanOshogatsu,
  philippines_12_round_fruits: PhilippinesMediaNoche,
  china_fu_lantern_dragon: ChinaSpringFestival,
  korea_sebae_yutnori: KoreaSeollalYutnori,
  vietnam_carp_dragons: VietnamTetCarp,
  bali_nyepi_stillness: BaliNyepiMic,
  iran_bonfire_jump: IranNowruz,
  iran_haft_sin: IranNowruz,
  kazakhstan_nauryz_kozhe: KazakhstanNauryz,
  uzbekistan_sumalak_stir: UzbekistanSumalak,
  india_six_flavors: IndiaNewYear,
  india_gudi_bhangra: IndiaNewYear,
  thailand_songkran_water: ThailandSongkran,
};
