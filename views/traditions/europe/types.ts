import React from 'react';
import {
  CountryTradition,
  DetectedInput,
  InputHardwareMode,
  LanguageCode,
  PlayMode,
  PlayerProfile,
  PlayerResult,
  ThemeMode,
  TraditionItem,
} from '../../../types';

export interface BespokeTraditionProps {
  country: CountryTradition;
  tradition: TraditionItem;
  players: PlayerProfile[];
  playMode: PlayMode;
  hardwareMode: InputHardwareMode;
  allowPointerKeyboard: boolean;
  arBgEnabled: boolean;
  theme: ThemeMode;
  lang: LanguageCode;
  isPaused: boolean;
  detectedInputRef: React.MutableRefObject<DetectedInput | null>;
  onSaveNote?: (note: { label: string; text: string; playerName?: string }) => void;
  onComplete: (
    results?: PlayerResult[],
    blessingText?: string,
    winnerNames?: string[],
    winnerSummary?: string
  ) => void;
}
