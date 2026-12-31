import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import JapanTempleBell from './JapanTempleBell';
import JapanSobaOmikuji from './JapanSobaOmikuji';
import JapanOsechiBento from './JapanOsechiBento';
import PhilippinesMediaNoche from './PhilippinesMediaNoche';
import PhilippinesMidnightJump from './PhilippinesMidnightJump';
import ChinaJiaozi from './ChinaJiaozi';
import ChinaSpringFestival from './ChinaSpringFestival';
import ChinaHongbaoFish from './ChinaHongbaoFish';
import KoreaTteokguk from './KoreaTteokguk';
import KoreaSebaeBow from './KoreaSebaeBow';
import KoreaSeollalYutnori from './KoreaSeollalYutnori';
import VietnamFiveFruitTray from './VietnamFiveFruitTray';
import VietnamTetCarp from './VietnamTetCarp';
import BaliOgohOgoh from './BaliOgohOgoh';
import BaliNyepiMic from './BaliNyepiMic';
import IranHaftSin from './IranHaftSin';
import IranBonfireJump from './IranBonfireJump';
import KazakhstanNauryz from './KazakhstanNauryz';
import UzbekistanHashar from './UzbekistanHashar';
import UzbekistanSumalak from './UzbekistanSumalak';
import IndiaUgadiPachadi from './IndiaUgadiPachadi';
import IndiaVishuKani from './IndiaVishuKani';
import IndiaGudiHoist from './IndiaGudiHoist';
import ThailandSongkran from './ThailandSongkran';
import ThailandSandPagoda from './ThailandSandPagoda';

export const BESPOKE_ASIA_TRADITIONS: Record<string, React.FC<BespokeTraditionProps>> = {
  japan_joya_no_kane: JapanTempleBell,
  japan_omikuji_soba: JapanSobaOmikuji,
  japan_osechi_bento: JapanOsechiBento,
  philippines_12_round_fruits: PhilippinesMediaNoche,
  philippines_midnight_jump: PhilippinesMidnightJump,
  china_jiaozi_coin: ChinaJiaozi,
  china_fu_lantern_dragon: ChinaSpringFestival,
  china_hongbao_fish: ChinaHongbaoFish,
  korea_tteokguk: KoreaTteokguk,
  korea_sebae_bow: KoreaSebaeBow,
  korea_sebae_yutnori: KoreaSeollalYutnori,
  vietnam_five_fruit_tray: VietnamFiveFruitTray,
  vietnam_carp_dragons: VietnamTetCarp,
  bali_ogoh_ogoh: BaliOgohOgoh,
  bali_nyepi_stillness: BaliNyepiMic,
  iran_bonfire_jump: IranBonfireJump,
  iran_haft_sin: IranHaftSin,
  kazakhstan_nauryz_kozhe: KazakhstanNauryz,
  uzbekistan_hashar_sapling: UzbekistanHashar,
  uzbekistan_sumalak_stir: UzbekistanSumalak,
  india_six_flavors: IndiaUgadiPachadi,
  india_vishu_kani_tray: IndiaVishuKani,
  india_gudi_bhangra: IndiaGudiHoist,
  thailand_songkran_water: ThailandSongkran,
  thailand_sand_pagoda: ThailandSandPagoda,
};
