import React from 'react';
import { getCountryFlagDataUrl } from '../utils/flagRenderer';

interface CountryFlagProps {
  countryId: string;
  countryName?: string;
  className?: string;
}

export const CountryFlag: React.FC<CountryFlagProps> = ({
  countryId,
  countryName,
  className = 'w-8 h-5',
}) => {
  return (
    <img
      src={getCountryFlagDataUrl(countryId)}
      alt={countryName ? `${countryName} flag` : `${countryId} flag`}
      draggable={false}
      className={`inline-block rounded-[4px] object-cover border border-white/25 shadow-sm shrink-0 ${className}`}
    />
  );
};

export default CountryFlag;
