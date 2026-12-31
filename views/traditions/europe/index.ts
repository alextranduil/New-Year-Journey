import React from 'react';
import { BespokeTraditionProps } from './types';
import SpainPuertaDelSol from './SpainPuertaDelSol';
import ScotlandTidyRoom3D from './ScotlandTidyRoom3D';
import ScotlandMidnightDoors from './ScotlandMidnightDoors';
import ScotlandGiftBasket from './ScotlandGiftBasket';
import DenmarkNytarsaften from './DenmarkNytarsaften';
import GermanyBerliner from './GermanyBerliner';
import GermanyWachsgiessen from './GermanyWachsgiessen';
import ItalySanSilvestro from './ItalySanSilvestro';
import GreeceVasilopita from './GreeceVasilopita';
import GreecePodariko from './GreecePodariko';
import UkraineShchedryi from './UkraineShchedryi';
import RomaniaUrsulSorcova from './RomaniaUrsulSorcova';
import EstoniaFeast from './EstoniaFeast';
import NetherlandsOudEnNieuw from './NetherlandsOudEnNieuw';

export const BESPOKE_EUROPE_TRADITIONS: Record<string, React.FC<BespokeTraditionProps>> = {
  spain_twelve_grapes: SpainPuertaDelSol,
  scotland_redding_sweep: ScotlandTidyRoom3D,
  scotland_midnight_door: ScotlandMidnightDoors,
  scotland_first_footing: ScotlandGiftBasket,
  denmark_chair_jump: DenmarkNytarsaften,
  denmark_lucky_plates: DenmarkNytarsaften,
  germany_berliner_prank: GermanyBerliner,
  germany_wax_shadows: GermanyWachsgiessen,
  italy_twelve_lentils: ItalySanSilvestro,
  greece_vasilopita: GreeceVasilopita,
  greece_podariko_pomegranate: GreecePodariko,
  ukraine_zasivannia: UkraineShchedryi,
  romania_bear_dance: RomaniaUrsulSorcova,
  estonia_lucky_meals: EstoniaFeast,
  netherlands_polar_plunge: NetherlandsOudEnNieuw,
};
