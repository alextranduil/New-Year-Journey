import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import JapanOshogatsu from './JapanOshogatsu';
import PhilippinesMediaNoche from './PhilippinesMediaNoche';
import ChinaJiaozi from './ChinaJiaozi';
import ChinaSpringFestival from './ChinaSpringFestival';
import ChinaHongbaoFish from './ChinaHongbaoFish';
import KoreaSeollalYutnori from './KoreaSeollalYutnori';
import VietnamTetCarp from './VietnamTetCarp';
import BaliNyepiMic from './BaliNyepiMic';
import IranNowruz from './IranNowruz';
import KazakhstanNauryz from './KazakhstanNauryz';
import UzbekistanHashar from './UzbekistanHashar';
import UzbekistanSumalak from './UzbekistanSumalak';
import IndiaNewYear from './IndiaNewYear';
import ThailandSongkran from './ThailandSongkran';

export const BESPOKE_ASIA_TRADITIONS: Record<string, React.FC<BespokeTraditionProps>> = {
  japan_joya_no_kane: JapanOshogatsu,
  japan_omikuji_soba: JapanOshogatsu,
  philippines_12_round_fruits: PhilippinesMediaNoche,
  china_jiaozi_coin: ChinaJiaozi,
  china_fu_lantern_dragon: ChinaSpringFestival,
  china_hongbao_fish: ChinaHongbaoFish,
  korea_sebae_yutnori: KoreaSeollalYutnori,
  vietnam_carp_dragons: VietnamTetCarp,
  bali_nyepi_stillness: BaliNyepiMic,
  iran_bonfire_jump: IranNowruz,
  iran_haft_sin: IranNowruz,
  kazakhstan_nauryz_kozhe: KazakhstanNauryz,
  uzbekistan_hashar_sapling: UzbekistanHashar,
  uzbekistan_sumalak_stir: UzbekistanSumalak,
  india_six_flavors: IndiaNewYear,
  india_gudi_bhangra: IndiaNewYear,
  thailand_songkran_water: ThailandSongkran,
};
