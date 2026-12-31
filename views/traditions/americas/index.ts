import React from 'react';
import { BespokeTraditionProps } from '../europe/types';
import BrazilReveillon from './BrazilReveillon';
import BrazilIemanjaFlowers from './BrazilIemanjaFlowers';
import ColombiaCabalas from './ColombiaCabalas';
import ColombiaThreePotatoes from './ColombiaThreePotatoes';
import EcuadorAnoViejo from './EcuadorAnoViejo';
import MexicoEnergySweep from './MexicoEnergySweep';
import MexicoBorreguito from './MexicoBorreguito';
import HaitiSoupJoumou from './HaitiSoupJoumou';
import UsaWatchNightHoppinJohn from './UsaWatchNightHoppinJohn';

export const BESPOKE_AMERICAS_TRADITIONS: Record<string, React.FC<BespokeTraditionProps>> = {
  brazil_seven_waves: BrazilReveillon,
  brazil_iemanja_flowers: BrazilIemanjaFlowers,
  colombia_suitcase_run: ColombiaCabalas,
  colombia_three_potatoes: ColombiaThreePotatoes,
  ecuador_ano_viejo: EcuadorAnoViejo,
  mexico_energy_sweep: MexicoEnergySweep,
  mexico_cabalas_lamb: MexicoBorreguito,
  haiti_soup_joumou: HaitiSoupJoumou,
  us_hoppin_john: UsaWatchNightHoppinJohn,
};
