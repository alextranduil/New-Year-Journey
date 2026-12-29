import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const YUT_NAMES = [
  { steps: 1, en: 'Do (Pig · 1 step)', ru: 'До (1 шаг)' },
  { steps: 2, en: 'Gae (Dog · 2 steps)', ru: 'Кэ (2 шага)' },
  { steps: 3, en: 'Geol (Sheep · 3 steps)', ru: 'Коль (3 шага)' },
  { steps: 4, en: 'Yut (Cow · 4 steps + Bonus Toss!)', ru: 'Ют (4 шага + доп. бросок!)' },
  { steps: 5, en: 'Mo (Horse · 5 steps + Bonus Toss!)', ru: 'Мо (5 шагов + доп. бросок!)' },
];

const BOARD_LEN = 12; // Streamlined square Yutnori track for crisp party rounds

const KoreaSeollalYutnori: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [bowed, setBowed] = useState(false);
  const [positions, setPositions] = useState<Record<number, number>>(() =>
    Object.fromEntries(activePlayers.map((p) => [p.id, 0]))
  );
  const [turnIdx, setTurnIdx] = useState(0);
  const [lastSticks, setLastSticks] = useState<boolean[]>([true, false, false, false]); // true = flat side up
  const [lastCall, setLastCall] = useState('');
  const [winner, setWinner] = useState<string | null>(null);

  const currentPlayer = activePlayers[turnIdx] || activePlayers[0];

  const tossYut = () => {
    if (winner) return;
    const sticks = Array.from({ length: 4 }, () => Math.random() < 0.55);
    const flatCount = sticks.filter(Boolean).length;
    // In real Yutnori: 1 flat=Do(1), 2=Gae(2), 3=Geol(3), 4=Yut(4), 0=Mo(5)
    const steps = flatCount === 0 ? 5 : flatCount;
    const info = YUT_NAMES[steps - 1];
    setLastSticks(sticks);
    setLastCall(`${currentPlayer.name}: ${isRu ? info.ru : info.en}`);
    playChime(steps >= 4 ? 4 : 2);

    const nextPos = Math.min(BOARD_LEN, (positions[currentPlayer.id] || 0) + steps);
    const nextPositions = { ...positions, [currentPlayer.id]: nextPos };
    setPositions(nextPositions);

    if (nextPos >= BOARD_LEN) {
      playFireworkBoom();
      setWinner(currentPlayer.name);
      return;
    }

    // Authentic rule: Yut (4) or Mo (5) grants an extra toss!
    if (steps < 4) {
      setTurnIdx((turnIdx + 1) % activePlayers.length);
    }
  };

  const handleFinish = () => {
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🥢 Saehae Bok Mani Badeuseyo! ${winner || activePlayers[0].name} завершил(а) круг в Юннори — обильных благословений всем!`
          : `🥢 Saehae Bok Mani Badeuseyo! ${winner || activePlayers[0].name} completed the Yutnori loop—abundant Seollal blessings!`
      );
    } else {
      onComplete(
        activePlayers.map((p) => ({
          id: p.id,
          name: p.name,
          score: (positions[p.id] || 0) * 10 + (p.name === winner ? 40 : 0),
        }))
      );
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b1830] via-[#1b1f3b] to-[#1a0b17]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-sky-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
            🇰🇷 {isRu ? 'Южная Корея · Соллаль (Себэ и Юннори)' : 'South Korea · Seollal (Sebae & Yutnori)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {!bowed
              ? isRu
                ? '1. Поклон уважения Себэ (Sebae)'
                : '1. Formal Bow of Respect (Sebae)'
              : isRu
              ? '2. Народная игра Юннори (4 палочки)'
              : '2. Traditional Yutnori (4-Stick Board Game)'}
          </h2>
        </div>

        {!bowed ? (
          <div className="text-center space-y-4 py-2">
            <div className="text-6xl">🙇‍♂️🧧🍲</div>
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'На Соллаль младшие совершают глубокий поклон Себэ старшим со словами «Сэхэ пок мани падысеё!» («Примите много новогодних благословений!»), получают себэттон и делят суп ттоккук.'
                : 'On Seollal morning, younger family members perform the deep Sebae bow wishing elders “Saehae Bok Mani Badeuseyo!” (“Receive many New Year blessings!”) before playing Yutnori.'}
            </p>
            <Button
              onClick={() => {
                playChime(3);
                setBowed(true);
              }}
              className="text-lg px-9 py-3.5"
            >
              🙇 {isRu ? 'Сэхэ пок мани падысеё! Начать Юннори →' : 'Saehae Bok Mani Badeuseyo! Play Yutnori →'}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 4 Wooden Yut Sticks Display */}
            <div className="flex justify-center gap-3">
              {lastSticks.map((flat, i) => (
                <div
                  key={i}
                  className={`w-10 h-20 rounded-xl border-2 flex items-center justify-center font-bold text-lg shadow-lg transition-all ${
                    flat
                      ? 'bg-amber-200 border-amber-500 text-amber-950'
                      : 'bg-amber-800 border-amber-600 text-amber-200'
                  }`}
                >
                  {flat ? '✕' : '◯'}
                </div>
              ))}
            </div>

            {lastCall && (
              <div className="text-center text-sm font-bold text-amber-300 bg-slate-950/75 border border-amber-400/30 rounded-xl py-2 px-4">
                {lastCall}
              </div>
            )}

            {/* Track Progress per Player */}
            <div className="space-y-2">
              {activePlayers.map((p, idx) => {
                const pos = positions[p.id] || 0;
                const isTurn = !winner && idx === turnIdx;
                return (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border flex items-center gap-3 ${
                      isTurn ? 'bg-sky-950/60 border-sky-400' : 'bg-slate-950/70 border-slate-800'
                    }`}
                  >
                    <div className="w-28 font-bold text-sm truncate">{p.name}</div>
                    <div className="flex-1 grid grid-cols-12 gap-1">
                      {Array.from({ length: BOARD_LEN }, (_, s) => (
                        <div
                          key={s}
                          className={`h-4 rounded-sm ${
                            s < pos
                              ? 'bg-amber-400'
                              : s === pos - 1
                              ? 'bg-emerald-400'
                              : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-xs font-mono text-amber-300 w-10 text-right">
                      {pos}/{BOARD_LEN}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="text-center pt-1">
              {!winner ? (
                <Button onClick={tossYut} className="text-lg px-9 py-3.5">
                  🥢 {isRu ? `${currentPlayer.name} — Бросить палочки Ют!` : `${currentPlayer.name} — Toss the 4 Yut Sticks!`}
                </Button>
              ) : (
                <div className="space-y-3">
                  <div className="text-2xl font-christmas gold-text">
                    🎉 {winner} {isRu ? 'выигрывает партию в Юннори!' : 'wins the Yutnori board!'}
                  </div>
                  <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                    {isRu ? 'Завершить Соллаль →' : 'Complete Seollal →'}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default KoreaSeollalYutnori;
