import React, { useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const TOKENS = [
  {
    id: 'coal',
    icon: '🪨',
    en: 'Coal',
    ru: 'Уголёк',
    meaningEn: 'May your hearth stay warm all winter long.',
    meaningRu: 'Пусть ваш очаг всегда хранит тепло.',
  },
  {
    id: 'shortbread',
    icon: '🍪',
    en: 'Shortbread / Black Bun',
    ru: 'Песочное печенье / кекс',
    meaningEn: 'May your table never lack good food.',
    meaningRu: 'Пусть на столе весь год будет вдоволь угощений.',
  },
  {
    id: 'salt',
    icon: '🧂',
    en: 'Salt',
    ru: 'Щепотка соли',
    meaningEn: 'May life always have flavor and preservation.',
    meaningRu: 'Пусть жизнь всегда хранит вкус и достаток.',
  },
  {
    id: 'coin',
    icon: '🪙',
    en: 'Silver Coin',
    ru: 'Серебряная монетка',
    meaningEn: 'May prosperity and generosity enter your home.',
    meaningRu: 'Пусть в дом придут благополучие и щедрость.',
  },
  {
    id: 'cheer',
    icon: '☕',
    en: 'Warm Drink / Cheer',
    ru: 'Согревающий напиток',
    meaningEn: 'May warmth and good company fill every room.',
    meaningRu: 'Пусть в доме всегда царят радость и гостеприимство.',
  },
];

const ROOMS = [
  { id: 'hearth', icon: '🔥', en: 'Fireplace Hearth (Redding Ashes)', ru: 'Камин (вымести старую золу)' },
  { id: 'kitchen', icon: '🍞', en: 'Kitchen & Pantry', ru: 'Кухня и кладовая' },
  { id: 'hall', icon: '🛋️', en: 'Main Living Hall', ru: 'Гостиная' },
  { id: 'threshold', icon: '🚪', en: 'Front Doorway (Juniper Saining)', ru: 'Порог дома (можжевельник)' },
];

const ScotlandHogmanay: React.FC<BespokeTraditionProps> = ({
  tradition,
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const isRedding = tradition.id === 'scotland_redding_sweep';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  // First-Footing State
  const [backDoorOpened, setBackDoorOpened] = useState(false);
  const [firstFooterId, setFirstFooterId] = useState<number>(activePlayers[0].id);
  const [selectedTokens, setSelectedTokens] = useState<string[]>(['coal', 'shortbread']);
  const [entered, setEntered] = useState(false);

  // Redding & Saining State
  const [cleanedRooms, setCleanedRooms] = useState<string[]>([]);
  const [fireballLit, setFireballLit] = useState(false);

  const toggleToken = (id: string) => {
    playChime(1);
    setSelectedTokens((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleRoomClean = (roomId: string) => {
    if (cleanedRooms.includes(roomId)) return;
    playChime(cleanedRooms.length + 1);
    setCleanedRooms((prev) => [...prev, roomId]);
  };

  const handleFinish = () => {
    playFireworkBoom();
    const chosen = activePlayers.find((p) => p.id === firstFooterId) || activePlayers[0];
    if (playMode === 'collaborative') {
      const msg = isRedding
        ? isRu
          ? '✨ Дом очищен от прошлогодней золы и благословлён можжевельником — с ярким Хогманаем!'
          : '✨ The house is redded spotless and sained clockwise with juniper—Happy Hogmanay!'
        : isRu
        ? `🚪 ${chosen.name} первым(ой) переступил(а) порог с дарами Хогманая — тёплого очага и щедрого года!`
        : `🚪 ${chosen.name} crossed the threshold as First-Footer bearing Hogmanay gifts—warm hearth & good cheer!`;
      onComplete(undefined, msg);
    } else {
      const results = activePlayers.map((p) => ({
        id: p.id,
        name: p.name,
        score: isRedding ? 100 : p.id === firstFooterId ? 120 : 90,
      }));
      onComplete(results);
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b1b2b] via-[#10263a] to-[#06111c]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-sky-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
            🏴󠁧󠁢󠁳󠁣󠁴󠁿 {isRu ? 'Шотландия · Хогманай' : 'Scotland · Hogmanay'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">{tradition.title}</h2>
        </div>

        {isRedding ? (
          <div className="space-y-5">
            <p className="text-sm text-slate-200 leading-relaxed">
              {isRu
                ? 'Пройдите по часовой стрелке через все 4 зоны дома: сначала выметите старую золу из камина (реддинг), затем благословите каждую комнату можжевельником (сейнинг) и зажгите огненный шар Стоунхейвена!'
                : 'Move clockwise through all 4 parts of the home: sweep old ashes from the hearth (redding), bless each room with juniper smoke (saining), then light the Stonehaven harbor fireball!'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ROOMS.map((room, i) => {
                const done = cleanedRooms.includes(room.id);
                const isNext = cleanedRooms.length === i;
                return (
                  <button
                    key={room.id}
                    type="button"
                    disabled={!isNext && !done}
                    onClick={() => handleRoomClean(room.id)}
                    className={`p-4 rounded-2xl border text-left transition-all flex items-center gap-3 ${
                      done
                        ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100'
                        : isNext
                        ? 'bg-amber-500/20 border-amber-400 text-white hover:bg-amber-500/30'
                        : 'bg-slate-950/60 border-slate-800 text-slate-500'
                    }`}
                  >
                    <span className="text-3xl">{done ? '✨' : room.icon}</span>
                    <div>
                      <div className="text-xs font-mono text-amber-300">
                        {isRu ? `Шаг ${i + 1} (по часовой)` : `Step ${i + 1} (Clockwise)`}
                      </div>
                      <div className="font-bold text-sm">{isRu ? room.ru : room.en}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {cleanedRooms.length === ROOMS.length && (
              <div className="text-center space-y-3 pt-2">
                {!fireballLit ? (
                  <Button
                    onClick={() => {
                      playFireworkBoom();
                      setFireballLit(true);
                    }}
                    className="text-lg px-8 py-3.5"
                  >
                    🔥 {isRu ? 'Зажечь огненный шар Стоунхейвена!' : 'Ignite the Stonehaven Fireball!'}
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <div className="text-4xl animate-bounce">🔥🌊✨</div>
                    <p className="text-emerald-300 font-semibold">
                      {isRu
                        ? 'Старая зола выметена, дом очищен, а огненный шар осветил гавань!'
                        : 'Old ashes swept, every room sained, and the Stonehaven fireball lights the harbor!'}
                    </p>
                    <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                      {isRu ? 'Завершить Хогманай →' : 'Complete Hogmanay →'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {!backDoorOpened ? (
              <div className="text-center space-y-4 py-3">
                <div className="text-5xl">🚪❄️</div>
                <p className="text-base text-slate-200 max-w-xl mx-auto">
                  {isRu
                    ? 'Шаг 1: Прямо перед полуночью шотландцы приоткрывают заднюю дверь дома, чтобы выпустить уходящий год.'
                    : 'Step 1: Just before midnight, Scottish households crack open the back door to let the old year depart.'}
                </p>
                <Button
                  onClick={() => {
                    playChime(2);
                    setBackDoorOpened(true);
                  }}
                  className="text-lg px-8 py-3.5"
                >
                  🚪 {isRu ? 'Открыть заднюю дверь и отпустить старый год' : 'Open Back Door to Let the Old Year Out'}
                </Button>
              </div>
            ) : !entered ? (
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold mb-2">
                    {isRu ? 'Шаг 2: Кто станет «Первым гостем» (First-Footer)?' : 'Step 2: Choose who will be the First-Footer:'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activePlayers.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setFirstFooterId(p.id)}
                        className={`px-4 py-2 rounded-full text-sm font-bold border transition-all ${
                          firstFooterId === p.id
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-mono uppercase tracking-wider text-sky-400 font-bold mb-2">
                    {isRu ? 'Шаг 3: Соберите символические дары (первый гость не входит с пустыми руками!):' : 'Step 3: Pack symbolic gifts (a First-Footer never arrives empty-handed!):'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {TOKENS.map((tok) => {
                      const picked = selectedTokens.includes(tok.id);
                      return (
                        <button
                          key={tok.id}
                          type="button"
                          onClick={() => toggleToken(tok.id)}
                          className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all ${
                            picked
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          <span className="text-2xl">{tok.icon}</span>
                          <div>
                            <div className="font-bold text-sm">{isRu ? tok.ru : tok.en}</div>
                            <div className="text-xs opacity-80">{isRu ? tok.meaningRu : tok.meaningEn}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="text-center pt-1">
                  <Button
                    disabled={selectedTokens.length === 0}
                    onClick={() => {
                      playChime(3);
                      setEntered(true);
                    }}
                    className="text-lg px-9 py-3.5"
                  >
                    🚪 {isRu ? 'Постучать и переступить порог!' : 'Knock & Cross the Threshold!'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center space-y-4">
                <div className="text-5xl">🤝🎶🔥</div>
                <h3 className="text-2xl font-christmas gold-text">
                  {isRu ? 'Скрестите руки и спойте вместе «Auld Lang Syne»!' : 'Cross Arms & Sing “Auld Lang Syne” Together!'}
                </h3>
                <div className="bg-slate-950/80 border border-amber-400/30 rounded-2xl p-4 text-sm italic text-amber-100 space-y-1">
                  <p>“Should auld acquaintance be forgot, and never brought to mind?</p>
                  <p>Should auld acquaintance be forgot, and auld lang syne!</p>
                  <p>For auld lang syne, my dear, for auld lang syne,</p>
                  <p>We’ll tak a cup o’ kindness yet, for auld lang syne.”</p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {TOKENS.filter((t) => selectedTokens.includes(t.id)).map((tok) => (
                    <span
                      key={tok.id}
                      className="px-3 py-1 rounded-full bg-emerald-950 border border-emerald-500/50 text-emerald-200 text-xs font-bold"
                    >
                      {tok.icon} {isRu ? tok.meaningRu : tok.meaningEn}
                    </span>
                  ))}
                </div>
                <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                  {isRu ? 'Принять благословение Хогманая →' : 'Receive the Hogmanay Blessing →'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ScotlandHogmanay;
