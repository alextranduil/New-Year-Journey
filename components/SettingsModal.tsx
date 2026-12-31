import React, { useEffect, useState } from 'react';
import {
  InputHardwareMode,
  LanguageCode,
  ThemeMode,
} from '../types';
import { UI_STRINGS } from '../utils/i18n';
import { getCountriesByLanguage } from '../data/countries';
import CountryFlag from './CountryFlag';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Cpu,
  Globe2,
  Lightbulb,
  Lock,
  MapPin,
  Moon,
  MousePointer,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeMode;
  lang: LanguageCode;
  kidsMode: boolean;
  allowReplay: boolean;
  showTryItYourself: boolean;
  hardwareMode: InputHardwareMode;
  allowPointerKeyboard: boolean;
  arBgEnabled: boolean;
  inactiveCountryIds: string[];
  canReset?: boolean;
  onToggleTheme: () => void;
  onChangeLang: (lang: LanguageCode) => void;
  onToggleKidsMode: () => void;
  onToggleAllowReplay: () => void;
  onToggleShowTryItYourself: () => void;
  onChangeHardwareMode: (mode: InputHardwareMode) => void;
  onToggleAllowPointerKeyboard: () => void;
  onToggleArBg: (enabled: boolean) => void;
  onToggleCountryActive: (countryId: string) => void;
  onResetGame?: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  theme,
  lang,
  kidsMode,
  allowReplay,
  showTryItYourself,
  hardwareMode,
  allowPointerKeyboard,
  arBgEnabled,
  inactiveCountryIds,
  canReset = false,
  onToggleTheme,
  onChangeLang,
  onToggleKidsMode,
  onToggleAllowReplay,
  onToggleShowTryItYourself,
  onChangeHardwareMode,
  onToggleAllowPointerKeyboard,
  onToggleArBg,
  onToggleCountryActive,
  onResetGame,
}) => {
  const isLight = theme === 'light';
  const isRu = lang === 'ru';
  const t = UI_STRINGS[lang];
  const [countriesOpen, setCountriesOpen] = useState(false);
  const allCountries = getCountriesByLanguage(lang);
  const activeCount = allCountries.filter((c) => !inactiveCountryIds.includes(c.id)).length;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const rowClass = `flex items-center justify-between gap-4 p-3.5 rounded-2xl border ${
    isLight
      ? 'bg-slate-50 border-slate-200'
      : 'bg-slate-950/75 border-slate-800'
  }`;

  const pillGroupClass = `flex items-center p-0.5 rounded-full border text-xs font-bold shrink-0 ${
    isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
  }`;

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in-up ${
        isLight ? 'bg-slate-900/45' : 'bg-black/75'
      }`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-lg max-h-[90vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-900 border-slate-700 text-slate-100'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`px-6 py-4 border-b flex items-center justify-between ${
            isLight
              ? 'bg-slate-50/90 border-slate-200'
              : 'bg-slate-950/60 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Settings
              size={20}
              className={isLight ? 'text-amber-600' : 'text-amber-400'}
            />
            <h2 className="text-xl font-bold">{t.settingsTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-full transition-colors ${
              isLight
                ? 'text-slate-500 hover:bg-slate-200 hover:text-slate-900'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
            aria-label={t.closeBtn}
          >
            <X size={20} />
          </button>
        </div>

        {/* Settings List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 custom-scrollbar">
          {/* 1. Language */}
          <div className={rowClass}>
            <div className="flex items-center gap-3 min-w-0">
              <Globe2
                size={18}
                className={isLight ? 'text-sky-600 shrink-0' : 'text-sky-400 shrink-0'}
              />
              <div className="text-sm font-bold">{t.languageLabel}</div>
            </div>
            <div className={pillGroupClass}>
              {(['en', 'ru'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`px-3.5 py-1.5 rounded-full uppercase transition-colors ${
                    lang === code
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Appearance (Dark / Light) */}
          <div className={rowClass}>
            <div className="flex items-center gap-3 min-w-0">
              {isLight ? (
                <Sun size={18} className="text-amber-600 shrink-0" />
              ) : (
                <Moon size={18} className="text-indigo-400 shrink-0" />
              )}
              <div className="text-sm font-bold">{t.themeLabel}</div>
            </div>
            <div className={pillGroupClass}>
              <button
                type="button"
                onClick={() => isLight && onToggleTheme()}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors ${
                  !isLight
                    ? 'bg-indigo-500 text-white shadow'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Moon size={13} />
                <span>{t.darkShort}</span>
              </button>
              <button
                type="button"
                onClick={() => !isLight && onToggleTheme()}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors ${
                  isLight
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sun size={13} />
                <span>{t.lightShort}</span>
              </button>
            </div>
          </div>

          {/* 3. Kids & Teens Mode (Ages 11-14 — ON by default) */}
          <div className={rowClass}>
            <div className="flex items-start gap-3 min-w-0">
              <BookOpen
                size={18}
                className={`mt-0.5 shrink-0 ${
                  kidsMode
                    ? isLight
                      ? 'text-emerald-600'
                      : 'text-emerald-400'
                    : 'text-slate-400'
                }`}
              />
              <div className="min-w-0">
                <div className="text-sm font-bold">{t.kidsModeTitle}</div>
                <div
                  className={`text-xs mt-0.5 leading-snug ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {kidsMode ? t.kidsModeOnDesc : t.kidsModeOffDesc}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleKidsMode}
              className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
                kidsMode
                  ? 'bg-emerald-500'
                  : isLight
                  ? 'bg-slate-300'
                  : 'bg-slate-700'
              }`}
              aria-label={t.kidsModeTitle}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  kidsMode ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 4. Allow Replay Completed Countries */}
          <div className={rowClass}>
            <div className="flex items-start gap-3 min-w-0">
              {allowReplay ? (
                <RefreshCw
                  size={18}
                  className={`mt-0.5 shrink-0 ${
                    isLight ? 'text-cyan-600' : 'text-cyan-400'
                  }`}
                />
              ) : (
                <Lock
                  size={18}
                  className={`mt-0.5 shrink-0 ${
                    isLight ? 'text-amber-600' : 'text-amber-400'
                  }`}
                />
              )}
              <div className="min-w-0">
                <div className="text-sm font-bold">{t.replayTitle}</div>
                <div
                  className={`text-xs mt-0.5 leading-snug ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {allowReplay ? t.replayOnDesc : t.replayOffDesc}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleAllowReplay}
              className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
                allowReplay
                  ? 'bg-cyan-500'
                  : isLight
                  ? 'bg-slate-300'
                  : 'bg-slate-700'
              }`}
              aria-label={t.replayTitle}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  allowReplay ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 4. Show "Try It Yourself" Tips (Global — OFF by default) */}
          <div className={rowClass}>
            <div className="flex items-start gap-3 min-w-0">
              <Lightbulb
                size={18}
                className={`mt-0.5 shrink-0 ${
                  showTryItYourself
                    ? isLight
                      ? 'text-amber-600'
                      : 'text-amber-400'
                    : 'text-slate-400'
                }`}
              />
              <div className="min-w-0">
                <div className="text-sm font-bold">{t.showTryItTitle}</div>
                <div
                  className={`text-xs mt-0.5 leading-snug ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {t.showTryItDesc}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleShowTryItYourself}
              className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
                showTryItYourself
                  ? 'bg-amber-500'
                  : isLight
                  ? 'bg-slate-300'
                  : 'bg-slate-700'
              }`}
              aria-label={t.showTryItTitle}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  showTryItYourself ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 5. Controls Hardware (Camera Only / + ESP32) */}
          <div className={rowClass}>
            <div className="flex items-center gap-3 min-w-0">
              {hardwareMode === 'camera_esp32' ? (
                <Cpu
                  size={18}
                  className={isLight ? 'text-amber-600 shrink-0' : 'text-amber-400 shrink-0'}
                />
              ) : (
                <Camera
                  size={18}
                  className={isLight ? 'text-sky-600 shrink-0' : 'text-sky-400 shrink-0'}
                />
              )}
              <div className="text-sm font-bold">{t.hardwareLabel}</div>
            </div>
            <div className={pillGroupClass}>
              <button
                type="button"
                onClick={() => onChangeHardwareMode('camera_only')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full transition-colors ${
                  hardwareMode === 'camera_only'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Camera size={12} />
                <span>{t.cameraOnly}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeHardwareMode('camera_esp32')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full transition-colors ${
                  hardwareMode === 'camera_esp32'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Cpu size={12} />
                <span>{t.plusEsp32}</span>
              </button>
            </div>
          </div>

          {/* 6. Mouse, Touchpad & Keyboard Input (OFF by default — Camera Only) */}
          <div className={rowClass}>
            <div className="flex items-start gap-3 min-w-0">
              <MousePointer
                size={18}
                className={`mt-0.5 shrink-0 ${
                  allowPointerKeyboard
                    ? isLight
                      ? 'text-violet-600'
                      : 'text-violet-400'
                    : 'text-slate-400'
                }`}
              />
              <div className="min-w-0">
                <div className="text-sm font-bold">{t.pointerKbTitle}</div>
                <div
                  className={`text-xs mt-0.5 leading-snug ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {allowPointerKeyboard ? t.pointerKbOnDesc : t.pointerKbOffDesc}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleAllowPointerKeyboard}
              className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
                allowPointerKeyboard
                  ? 'bg-violet-500'
                  : isLight
                  ? 'bg-slate-300'
                  : 'bg-slate-700'
              }`}
              aria-label={t.pointerKbTitle}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  allowPointerKeyboard ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 7. Game Background (AR Cam / Classic) */}
          <div className={rowClass}>
            <div className="flex items-center gap-3 min-w-0">
              <Sparkles
                size={18}
                className={isLight ? 'text-emerald-600 shrink-0' : 'text-emerald-400 shrink-0'}
              />
              <div className="text-sm font-bold">{t.cameraBgLabel}</div>
            </div>
            <div className={pillGroupClass}>
              <button
                type="button"
                onClick={() => onToggleArBg(true)}
                className={`px-3 py-1.5 rounded-full transition-colors ${
                  arBgEnabled
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.arCameraLabel}
              </button>
              <button
                type="button"
                onClick={() => onToggleArBg(false)}
                className={`px-3 py-1.5 rounded-full transition-colors ${
                  !arBgEnabled
                    ? 'bg-indigo-500 text-white shadow'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.classicBgLabel}
              </button>
            </div>
          </div>

          {/* 8. Manage Active / Inactive Countries */}
          <div
            className={`rounded-2xl border overflow-hidden ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/75 border-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={() => setCountriesOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 p-3.5 text-left"
            >
              <div className="flex items-start gap-3 min-w-0">
                <MapPin
                  size={18}
                  className={`mt-0.5 shrink-0 ${isLight ? 'text-amber-600' : 'text-amber-400'}`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold">
                    {isRu ? 'Активные страны на глобусе' : 'Active Countries on Globe'}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      isLight ? 'text-slate-600' : 'text-slate-400'
                    }`}
                  >
                    {isRu
                      ? `Включено: ${activeCount} из ${allCountries.length} (неактивные отмечены серым)`
                      : `Enabled: ${activeCount} of ${allCountries.length} (inactive appear gray)`}
                  </div>
                </div>
              </div>
              {countriesOpen ? (
                <ChevronUp size={18} className="text-slate-400 shrink-0" />
              ) : (
                <ChevronDown size={18} className="text-slate-400 shrink-0" />
              )}
            </button>

            {countriesOpen && (
              <div
                className={`px-3.5 pb-3.5 pt-2 border-t max-h-60 overflow-y-auto space-y-1.5 custom-scrollbar ${
                  isLight ? 'border-slate-200' : 'border-slate-800'
                }`}
              >
                {allCountries.map((c) => {
                  const isActive = !inactiveCountryIds.includes(c.id);
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl border transition-colors ${
                        isActive
                          ? isLight
                            ? 'bg-white border-slate-200'
                            : 'bg-slate-900/90 border-slate-700/80'
                          : isLight
                          ? 'bg-slate-200/70 border-slate-300 opacity-70'
                          : 'bg-slate-900/40 border-slate-800 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlag
                          countryId={c.id}
                          countryName={c.name}
                          className={`w-6 h-4 shrink-0 ${isActive ? '' : 'grayscale opacity-60'}`}
                        />
                        <span
                          className={`text-xs font-bold truncate ${
                            isActive
                              ? isLight
                                ? 'text-slate-900'
                                : 'text-white'
                              : 'text-slate-400 line-through'
                          }`}
                        >
                          {c.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleCountryActive(c.id)}
                        className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${
                          isActive
                            ? 'bg-emerald-500'
                            : isLight
                            ? 'bg-slate-400'
                            : 'bg-slate-700'
                        }`}
                        aria-label={c.name}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                            isActive ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 9. Reset Journey (when session exists) */}
          {canReset && onResetGame && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onResetGame();
                }}
                className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl border text-sm font-bold transition-colors ${
                  isLight
                    ? 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-700'
                    : 'bg-rose-950/50 hover:bg-rose-950 border-rose-500/40 text-rose-300'
                }`}
              >
                <RotateCcw size={15} />
                <span>{t.resetBtn}</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className={`px-6 py-3.5 border-t flex justify-end ${
            isLight
              ? 'bg-slate-50/90 border-slate-200'
              : 'bg-slate-950/60 border-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow transition-colors"
          >
            {t.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
