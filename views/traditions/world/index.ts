import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import IslamicHilalSighting from './IslamicHilalSighting';
import IslamicMuharram from './IslamicMuharram';
import IsraelApplesHoney from './IsraelApplesHoney';
import IsraelTashlich from './IsraelTashlich';
import IsraelShofar from './IsraelShofar';
import NewZealandMatariki from './NewZealandMatariki';
import EthiopiaEnkutatash from './EthiopiaEnkutatash';
import EthiopiaBunaCoffee from './EthiopiaBunaCoffee';
import EgyptCopticNayrouz from './EgyptCopticNayrouz';
import SouthAfricaParasol from './SouthAfricaParasol';
import SouthAfricaKlopse from './SouthAfricaKlopse';
import AustraliaHarbourPicnic from './AustraliaHarbourPicnic';
import AustraliaSydneyHarbour from './AustraliaSydneyHarbour';

export const BESPOKE_WORLD_TRADITIONS: Record<string, React.FC<BespokeTraditionProps>> = {
  islamic_hilal_sighting: IslamicHilalSighting,
  islamic_crescent_lanterns: IslamicMuharram,
  israel_apples_honey_shofar: IsraelApplesHoney,
  israel_tashlich_water: IsraelTashlich,
  israel_shofar_call: IsraelShofar,
  nz_matariki_stars: NewZealandMatariki,
  ethiopia_adey_abeba: EthiopiaEnkutatash,
  ethiopia_buna_coffee: EthiopiaBunaCoffee,
  egypt_red_dates: EgyptCopticNayrouz,
  south_africa_parasol_twirl: SouthAfricaParasol,
  south_africa_klopse_parade: SouthAfricaKlopse,
  australia_harbour_picnic: AustraliaHarbourPicnic,
  australia_harbour_fireworks: AustraliaSydneyHarbour,
};
