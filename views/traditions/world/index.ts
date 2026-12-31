import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import IslamicMuharram from './IslamicMuharram';
import IsraelRoshHashanah from './IsraelRoshHashanah';
import NewZealandMatariki from './NewZealandMatariki';
import EthiopiaEnkutatash from './EthiopiaEnkutatash';
import EgyptCopticNayrouz from './EgyptCopticNayrouz';
import SouthAfricaKlopse from './SouthAfricaKlopse';
import AustraliaHarbourPicnic from './AustraliaHarbourPicnic';
import AustraliaSydneyHarbour from './AustraliaSydneyHarbour';

export const BESPOKE_WORLD_TRADITIONS: Record<string, React.FC<BespokeTraditionProps>> = {
  islamic_crescent_lanterns: IslamicMuharram,
  israel_apples_honey_shofar: IsraelRoshHashanah,
  nz_matariki_stars: NewZealandMatariki,
  ethiopia_adey_abeba: EthiopiaEnkutatash,
  egypt_red_dates: EgyptCopticNayrouz,
  south_africa_klopse_parade: SouthAfricaKlopse,
  australia_harbour_picnic: AustraliaHarbourPicnic,
  australia_harbour_fireworks: AustraliaSydneyHarbour,
};
