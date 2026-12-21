import { CountryTradition, LanguageCode } from '../types';
import countriesEn from './countries.en.json';
import countriesRu from './countries.ru.json';

export const COUNTRIES_EN: CountryTradition[] = countriesEn as CountryTradition[];
export const COUNTRIES_RU: CountryTradition[] = countriesRu as CountryTradition[];

// Default integrated dataset: English version first
export const COUNTRIES: CountryTradition[] = COUNTRIES_EN;

export const getCountriesByLanguage = (lang: LanguageCode = 'en'): CountryTradition[] =>
  lang === 'ru' ? COUNTRIES_RU : COUNTRIES_EN;
