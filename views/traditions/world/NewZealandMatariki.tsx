import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface MatarikiStar {
  id: number;
  name: string;
  meaningEn: string;
  meaningRu: string;
  x: number;
  y: number;
}

const MATARIKI_STARS: MatarikiStar[] = [
  { id: 0, name: 'Matariki', meaningEn: 'Reflection & Gathering', meaningRu: 'Единство и обновление', x: 50, y: 46 },
  { id: 1, name: 'Pōhutukawa', meaningEn: 'Remembrance of Loved Ones', meaningRu: 'Память о близких', x: 35, y: 36 },
  { id: 2, name: 'Tupuānuku', meaningEn: 'Food from the Earth', meaningRu: 'Дары земли', x: 26, y: 52 },
  { id: 3, name: 'Tupuārangi', meaningEn: 'Gifts from the Sky & Trees', meaningRu: 'Дары неба и лесов', x: 36, y: 66 },
  { id: 4, name: 'Waitī', meaningEn: 'Freshwater Rivers & Lakes', meaningRu: 'Пресные реки и озёра', x: 52, y: 68 },
  { id: 5, name: 'Waitā', meaningEn: 'Ocean & Sea Life', meaningRu: 'Океан и море', x: 66, y: 64 },
  { id: 6, name: 'Waipunarangi', meaningEn: 'Spring Rains', meaningRu: 'Весенние дожди', x: 74, y: 48 },
  { id: 7, name: 'Ururangi', meaningEn: 'Gentle Winds', meaningRu: 'Добрые ветры', x: 64, y: 34 },
  { id: 8, name: 'Hiwa-i-te-rangi', meaningEn: 'Wishes for the Year Ahead', meaningRu: 'Мечты о будущем годе', x: 50, y: 30 },
];

const NewZealandMatariki: React.FC<BespokeTraditionProps> = ({
  players,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onSaveNote,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }],
    [players, isRu]
  );

  const [litIds, setLitIds] = useState<number[]>([]);
  const [wishesByStar, setWishesByStar] = useState<Record<number, string>>({});
  const [pendingStar, setPendingStar] = useState<MatarikiStar | null>(null);
  const [wishDraft, setWishDraft] = useState('');
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const litRef = useRef(litIds);
  const pendingRef = useRef(pendingStar);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { litRef.current = litIds; }, [litIds]);
  useEffect(() => { pendingRef.current = pendingStar; }, [pendingStar]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const done = litIds.length >= MATARIKI_STARS.length && !pendingStar;

  const openStarWish = (star: MatarikiStar) => {
    if (litRef.current.includes(star.id) || pendingRef.current) return;
    const next = [...litRef.current, star.id];
    litRef.current = next;
    setLitIds(next);
    pendingRef.current = star;
    setPendingStar(star);
    setWishDraft('');
    playScoreDing();
    playChime(next.length % 4);
  };

  const submitWish = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pendingStar) return;
    const text = wishDraft.trim();
    if (text) {
      setWishesByStar((prev) => ({ ...prev, [pendingStar.id]: text }));
      onSaveNote?.({
        label: `🌟 ${pendingStar.name}`,
        text,
      });
    }
    const isFinal = litRef.current.length >= MATARIKI_STARS.length;
    pendingRef.current = null;
    setPendingStar(null);
    setWishDraft('');
    if (isFinal) {
      window.setTimeout(() => playFireworkBoom(), 220);
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // Pause star scanning while the Wish Modal is open or all 9 stars are lit!
      if (isPausedRef.current || pendingRef.current || litRef.current.length >= MATARIKI_STARS.length) {
        return;
      }

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;
      let rawX = allowPtr ? mouseRef.current.x : smoothX;
      let rawY = allowPtr ? mouseRef.current.y : smoothY;
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        rawX = 1 - inp.landmarks[0][9].x;
        rawY = inp.landmarks[0][9].y;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;
      const px = smoothX * 100;
      const py = smoothY * 100;

      if (visible) {
        const hit = MATARIKI_STARS.find(
          (s) => !litRef.current.includes(s.id) && Math.hypot(px - s.x, py - s.y) < 8
        );
        if (hit) {
          openStarWish(hit);
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `✨🌌 Mānawatia a Matariki! Все 9 звёзд Матарики зажжены с личными пожеланиями на небе Новой Зеландии для ${names}!`
        : `✨🌌 Mānawatia a Matariki! All 9 Matariki stars shine with heartfelt New Year wishes over Aotearoa for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/55' : 'bg-gradient-to-b from-[#040818] via-[#0c1a3a] to-[#172554]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
            🇳🇿 {isRu ? `Новая Зеландия · 9 звёзд Матарики (${litIds.length}/9)` : `New Zealand · 9 Stars of Matariki (${litIds.length}/9)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Зажигайте рукой каждую из 9 звёзд Матарики на небе и записывайте для неё своё новогоднее желание!'
              : 'Touch and light each of the 9 Matariki stars with your hand—a wish window opens for every star!'}
          </div>
        </div>
      </div>

      {/* Constellation Connecting Lines SVG */}
      <svg className="pointer-events-none absolute inset-0 w-full h-full z-10">
        {litIds.map((id, idx) => {
          if (idx === 0) return null;
          const prev = MATARIKI_STARS[litIds[idx - 1]];
          const curr = MATARIKI_STARS[id];
          return (
            <line
              key={`${prev.id}-${curr.id}`}
              x1={`${prev.x}%`}
              y1={`${prev.y}%`}
              x2={`${curr.x}%`}
              y2={`${curr.y}%`}
              stroke="rgba(125, 211, 252, 0.7)"
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />
          );
        })}
      </svg>

      {/* 9 Rising Matariki Stars */}
      {MATARIKI_STARS.map((star) => {
        const lit = litIds.includes(star.id);
        const wish = wishesByStar[star.id];
        return (
          <div
            key={star.id}
            onClick={() => allowPointerKeyboard && openStarWish(star)}
            className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center ${
              allowPointerKeyboard && !lit ? 'cursor-pointer' : 'pointer-events-none'
            }`}
            style={{ left: `${star.x}%`, top: `${star.y}%` }}
          >
            <div
              className={`rounded-full flex items-center justify-center transition-all duration-300 ${
                lit
                  ? 'w-14 h-14 bg-sky-300/30 border-2 border-amber-200 shadow-[0_0_28px_rgba(125,211,252,0.95)] text-3xl scale-110'
                  : 'w-10 h-10 bg-slate-800/70 border border-sky-400/50 text-lg opacity-80 animate-pulse'
              }`}
            >
              {lit ? '🌟' : '✦'}
            </div>
            {lit && (
              <div className="mt-1 flex flex-col items-center max-w-[140px]">
                <span className="px-2 py-0.5 rounded-full bg-slate-950/90 text-[10px] font-bold text-sky-200 whitespace-nowrap">
                  {star.name}
                </span>
                {wish && (
                  <span className="mt-0.5 px-2 py-0.5 rounded-lg bg-amber-950/90 border border-amber-400/50 text-[10px] text-amber-100 truncate max-w-[140px]">
                    ✨ {wish}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* PER-STAR WISH MODAL */}
      {pendingStar && (
        <div className="fixed inset-0 z-50 bg-slate-950/82 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in-up">
          <form
            onSubmit={submitWish}
            className="max-w-md w-full bg-gradient-to-b from-indigo-950 to-slate-950 border-2 border-sky-300 rounded-3xl p-6 text-center shadow-2xl space-y-4"
          >
            <div className="text-5xl">🌟</div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
                {isRu ? `Звезда ${litIds.length} из 9` : `Star ${litIds.length} of 9`}
              </div>
              <h3 className="text-2xl sm:text-3xl font-christmas gold-text mt-0.5">
                {pendingStar.name}
              </h3>
              <p className="text-xs sm:text-sm text-sky-200 mt-1">
                {isRu ? pendingStar.meaningRu : pendingStar.meaningEn}
              </p>
            </div>

            <div className="text-left space-y-1.5">
              <label className="text-xs font-bold text-amber-200">
                ✨ {isRu ? 'Напишите желание для этой звезды:' : 'Write a wish for this star:'}
              </label>
              <textarea
                autoFocus
                rows={3}
                value={wishDraft}
                onChange={(e) => setWishDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    submitWish();
                  }
                }}
                placeholder={
                  isRu
                    ? 'Например: крепкого здоровья всей семье, новых путешествий, мира...'
                    : 'e.g. Health for our family, new adventures, peace and kindness...'
                }
                className="w-full rounded-2xl bg-slate-900/95 border-2 border-sky-400/60 focus:border-amber-300 outline-none px-4 py-3 text-sm text-white placeholder-slate-400 resize-none"
              />
            </div>

            <div className="flex gap-2.5">
              <Button type="submit" className="flex-1 py-3 text-base">
                ✨ {isRu ? 'Сохранить желание' : 'Send Wish to Star'}
              </Button>
              <button
                type="button"
                onClick={() => submitWish()}
                className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-300"
              >
                {isRu ? 'Пропустить' : 'Skip'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Hand Telescope Cursor */}
      {cursorUI.visible && !done && !pendingStar && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-14 h-14 rounded-full border-2 border-sky-300 bg-sky-400/20 flex items-center justify-center text-2xl shadow-lg">
            🔭
          </div>
        </div>
      )}

      {/* FINAL CELEBRATION + SKY OF WISHES SUMMARY */}
      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-lg w-full max-h-[85vh] flex flex-col bg-gradient-to-b from-indigo-950 to-slate-950 border-2 border-sky-300 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">✨🌌🇳🇿</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Mānawatia a Matariki!' : 'Mānawatia a Matariki!'}
            </h3>
            <p className="text-xs sm:text-sm text-sky-100">
              {isRu
                ? 'Все 9 звёзд Матарики сияют с вашими пожеланиями на новый год:'
                : 'All 9 Matariki stars shine brightly with your wishes for the year ahead:'}
            </p>
            <div className="flex-1 overflow-y-auto space-y-1.5 text-left pr-1">
              {MATARIKI_STARS.map((s) => (
                <div
                  key={s.id}
                  className="px-3.5 py-2 rounded-xl bg-slate-900/85 border border-sky-500/35 text-xs flex flex-col"
                >
                  <span className="font-bold text-sky-300">
                    🌟 {s.name} · <span className="text-slate-400 font-normal">{isRu ? s.meaningRu : s.meaningEn}</span>
                  </span>
                  <span className="text-amber-100 mt-0.5">
                    {wishesByStar[s.id]
                      ? `“${wishesByStar[s.id]}”`
                      : isRu
                      ? '(Пожелание произнесено вслух ✨)'
                      : '(Wish spoken aloud ✨)'}
                  </span>
                </div>
              ))}
            </div>
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewZealandMatariki;
