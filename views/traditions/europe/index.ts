import React from 'react';
import { BespokeTraditionProps } from './types';
import SpainPuertaDelSol from './SpainPuertaDelSol';
import ScotlandTidyRoom3D from './ScotlandTidyRoom3D';
import ScotlandMidnightDoors from './ScotlandMidnightDoors';
import ScotlandGiftBasket from './ScotlandGiftBasket';
import DenmarkChairJump from './DenmarkChairJump';
import DenmarkLuckyPlates from './DenmarkLuckyPlates';
import DenmarkKransekage from './DenmarkKransekage';
import GermanyBerliner from './GermanyBerliner';
import GermanyWachsgiessen from './GermanyWachsgiessen';
import ItalySanSilvestro from './ItalySanSilvestro';
import ItalyRedToast from './ItalyRedToast';
import GreeceVasilopita from './GreeceVasilopita';
import GreecePodariko from './GreecePodariko';
import UkraineKutia from './UkraineKutia';
import UkraineShchedryi from './UkraineShchedryi';
import RomaniaSorcova from './RomaniaSorcova';
import RomaniaUrsulSorcova from './RomaniaUrsulSorcova';
import EstoniaFeast from './EstoniaFeast';
import EstoniaWaxCasting from './EstoniaWaxCasting';
import NetherlandsOliebollen from './NetherlandsOliebollen';
import NetherlandsOudEnNieuw from './NetherlandsOudEnNieuw';

export const BESPOKE_EUROPE_TRADITIONS: Record<string, React.FC<BespokeTraditionProps>> = {
  spain_twelve_grapes: SpainPuertaDelSol,
  scotland_redding_sweep: ScotlandTidyRoom3D,
  scotland_midnight_door: ScotlandMidnightDoors,
  scotland_first_footing: ScotlandGiftBasket,
  denmark_chair_jump: DenmarkChairJump,
  denmark_lucky_plates: DenmarkLuckyPlates,
  denmark_kransekage: DenmarkKransekage,
  germany_berliner_prank: GermanyBerliner,
  germany_wax_shadows: GermanyWachsgiessen,
  italy_twelve_lentils: ItalySanSilvestro,
  italy_red_toast: ItalyRedToast,
  greece_vasilopita: GreeceVasilopita,
  greece_podariko_pomegranate: GreecePodariko,
  ukraine_shchedra_kutia: UkraineKutia,
  ukraine_zasivannia: UkraineShchedryi,
  romania_sorcova_wand: RomaniaSorcova,
  romania_bear_dance: RomaniaUrsulSorcova,
  estonia_lucky_meals: EstoniaFeast,
  estonia_wax_casting: EstoniaWaxCasting,
  netherlands_oliebollen: NetherlandsOliebollen,
  netherlands_polar_plunge: NetherlandsOudEnNieuw,
};
