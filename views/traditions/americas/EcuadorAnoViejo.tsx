import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const EcuadorAnoViejo: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [slips, setSlips] = useState<{ author: string; text: string }[]>([]);
  const [authorIdx, setAuthorIdx] = useState(0);
  const [draft, setDraft] = useState('');
  const [testamento, setTestamento] = useState('');
  const [burned, setBurned] = useState(false);

  const addSlip = () => {
    if (!draft.trim()) return;
    playChime(2);
    const author = activePlayers[authorIdx]?.name || 'Traveler';
    setSlips((prev) => [...prev, { author, text: draft.trim() }]);
    setDraft('');
    setAuthorIdx((i) => (i + 1) % activePlayers.length);
  };

  const igniteMonigote = () => {
    playFireworkBoom();
    setBurned(true);
  };

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🔥 ¡Feliz Año Nuevo! Все записки старого года сгорели в костре Año Viejo — свежий старт для ${names}!`
          : `🔥 ¡Feliz Año Nuevo! Every old-year note burned away in the Año Viejo bonfire—a fresh start for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 100 + slips.length * 5 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#210d08] via-[#36150a] to-[#0f0604]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-orange-500/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-orange-400">
            🇪🇨 {isRu ? 'Эквадор · Año Viejo и Monigotes' : 'Ecuador · Año Viejo & Monigotes'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? 'Завещание уходящего года и костёр Año Viejo' : 'Stuff the Año Viejo & Read the Testamento'}
          </h2>
        </div>

        {!burned ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-200 leading-relaxed">
              {isRu
                ? 'В Эквадоре куклу старого года (monigote) набивают газетами и записками о неприятностях уходящего года, зачитывают шутливое «завещание» (testamento) и сжигают в полночь!'
                : 'In Ecuador, families stuff the Año Viejo effigy (monigote) with newspapers and slips of past-year frustrations, read a humorous rhyming testamento (“last will”), and burn it at midnight!'}
            </p>

            {/* Add paper slips */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="text-xs font-mono uppercase text-amber-400 font-bold">
                {isRu
                  ? `Записка от ${activePlayers[authorIdx]?.name} — что оставить в прошлом году?`
                  : `Paper slip from ${activePlayers[authorIdx]?.name} — what do you leave behind?`}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addSlip()}
                  placeholder={isRu ? 'Например: опоздания, скучные неудачи, тревоги…' : 'e.g., missed alarms, awkward fails, stress…'}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-orange-400"
                />
                <button
                  type="button"
                  onClick={addSlip}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                >
                  + {isRu ? 'В куклу' : 'Stuff In'}
                </button>
              </div>

              {slips.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {slips.map((s, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-full bg-orange-950/70 border border-orange-500/40 text-orange-200 text-xs"
                    >
                      📝 {s.author}: “{s.text}”
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Optional humorous Testamento line */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
              <label className="block text-xs font-mono uppercase text-orange-300 font-bold mb-1.5">
                {isRu ? 'Шутливое «завещание» старого года (Testamento · по желанию):' : 'Humorous “Last Will” (Testamento · optional):'}
              </label>
              <input
                type="text"
                value={testamento}
                onChange={(e) => setTestamento(e.target.value)}
                placeholder={isRu ? '«Я, уходящий год, завещаю вам больше смеха и меньше будильников…»' : '“I, the outgoing year, hereby leave you more laughter and fewer Mondays…”'}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-orange-400"
              />
            </div>

            <div className="text-center pt-1">
              <Button onClick={igniteMonigote} className="text-xl px-10 py-4">
                🔥 {isRu ? 'Поджечь Año Viejo в полночь!' : 'Light the Midnight Año Viejo Bonfire!'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-4 py-3">
            <div className="text-7xl animate-pulse">🔥✨🎆</div>
            <h3 className="text-3xl font-christmas gold-text">¡Adiós Año Viejo!</h3>
            {testamento.trim() && (
              <p className="italic text-amber-200 bg-slate-950/70 border border-amber-500/30 rounded-2xl p-4 max-w-xl mx-auto">
                “{testamento.trim()}”
              </p>
            )}
            <p className="text-sm text-slate-200">
              {slips.length > 0
                ? isRu
                  ? `Все ${slips.length} записок прошлого года превратились в золотые искры!`
                  : `All ${slips.length} old-year paper slips have turned into rising golden sparks!`
                : isRu
                ? 'Старый год торжественно провожён — впереди чистый лист!'
                : 'The old year has been dramatically farewelled—a clean slate begins!'}
            </p>
            <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
              {isRu ? 'Встретить Новый год →' : 'Welcome the New Year →'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default EcuadorAnoViejo;
