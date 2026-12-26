import React, { useEffect, useRef, useState } from 'react';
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
} from '../../types';
import { TURN_EATING_THEMES } from './traditionConfigs';
import { UI_STRINGS } from '../../utils/i18n';
import {
  playChime,
  playFireworkBoom,
  playHitFail,
  playPerfectParry,
  playScoreDing,
} from '../../services/soundService';
import Button from '../../components/Button';
import { Trophy, Sparkles, Timer, Utensils } from 'lucide-react';

const TURN_EATING_RU: Record<
  string,
  { platterTitle: string; pieceName: string; treasureName: string; prankName?: string }
> = {
  greece_vasilopita: {
    platterTitle: 'Новогодний пирог Василопита',
    pieceName: 'Кусочек',
    treasureName: 'Счастливая монетка Флури',
  },
  china_jiaozi_coin: {
    platterTitle: 'Полночное блюдо с пельменями Цзяоцзы',
    pieceName: 'Пельмень',
    treasureName: 'Золотая монетка удачи',
  },
  us_hoppin_john: {
    platterTitle: 'Горшочек удачи Хоппин-Джон',
    pieceName: 'Порция',
    treasureName: 'Счастливый пенни',
  },
  uzbekistan_sumalak_stir: {
    platterTitle: 'Казан праздничного Сумаляка',
    pieceName: 'Пиала',
    treasureName: 'Счастливый орешек',
  },
  germany_berliner_prank: {
    platterTitle: 'Поднос с берлинскими пончиками',
    pieceName: 'Пончик',
    treasureName: 'Сладкий джем удачи',
    prankName: 'Сюрприз с горчицей!',
  },
};

interface TurnEatingTraditionProps {
  country: CountryTradition;
  tradition: TraditionItem;
  players: PlayerProfile[];
  playMode: PlayMode;
  hardwareMode: InputHardwareMode;
  arBgEnabled: boolean;
  theme: ThemeMode;
  lang: LanguageCode;
  isPaused: boolean;
  detectedInputRef: React.MutableRefObject<DetectedInput | null>;
  onComplete: (results?: PlayerResult[], blessingText?: string) => void;
}

interface PieceSlot {
  index: number;
  eatenByPlayerId: number | null;
  eatenByName: string | null;
  hasTreasure: boolean;
  hasPrank: boolean;
}

interface TurnRecord {
  playerId: number;
  playerName: string;
  timeSec: number;
  speedPoints: number;
  foundTreasure: boolean;
  gotPrank: boolean;
}

const TurnEatingTradition: React.FC<TurnEatingTraditionProps> = ({
  country,
  tradition,
  players,
  playMode,
  hardwareMode,
  arBgEnabled,
  theme,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isLight = theme === 'light';
  const isRu = lang === 'ru';
  const t = UI_STRINGS[lang];
  const baseCfg = TURN_EATING_THEMES[tradition.id] || TURN_EATING_THEMES.greece_vasilopita;
  const ruMeta = isRu ? TURN_EATING_RU[tradition.id] : undefined;
  const cfg = ruMeta
    ? {
        ...baseCfg,
        platterTitle: ruMeta.platterTitle,
        pieceName: ruMeta.pieceName,
        treasureName: ruMeta.treasureName,
        prankName: ruMeta.prankName ?? baseCfg.prankName,
      }
    : baseCfg;
  const activePlayers =
    players.length > 0
      ? players
      : [{ id: 0, name: 'Traveler 1', totalScore: 0, locationScores: {} }];

  // In Competitive Mode with >=2 players, match slice count to player count so every player gets 1 timed turn
  // and someone is guaranteed to uncover the hidden coin/treasure at the end!
  // In Collaborative Mode (or solo), give a generous platter so players take turns until the coin is discovered.
  const isScoredMode = playMode !== 'collaborative';
  const totalPieces =
    isScoredMode && activePlayers.length >= 2
      ? activePlayers.length
      : Math.min(10, Math.max(activePlayers.length * 2, 6));

  const [pieces, setPieces] = useState<PieceSlot[]>(() => {
    const treasureIdx = Math.floor(Math.random() * totalPieces);
    let prankIdx = -1;
    if (cfg.prankName && totalPieces >= 2) {
      do {
        prankIdx = Math.floor(Math.random() * totalPieces);
      } while (prankIdx === treasureIdx);
    }
    return Array.from({ length: totalPieces }, (_, i) => ({
      index: i,
      eatenByPlayerId: null,
      eatenByName: null,
      hasTreasure: i === treasureIdx,
      hasPrank: i === prankIdx,
    }));
  });

  const [turnPlayerIdx, setTurnPlayerIdx] = useState(0);
  const [step, setStep] = useState<'PICK' | 'EAT' | 'REVEAL'>('PICK');
  const [pickedPieceIdx, setPickedPieceIdx] = useState<number | null>(null);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(0);
  const [bitesDone, setBitesDone] = useState(0);
  const [mouthOpenNow, setMouthOpenNow] = useState(false);
  const [mouthRatio, setMouthRatio] = useState(0);
  const [turnElapsedMs, setTurnElapsedMs] = useState(0);
  const [records, setRecords] = useState<TurnRecord[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [treasureFinderName, setTreasureFinderName] = useState<string>(activePlayers[0].name);

  const turnStartRef = useRef<number>(performance.now());
  const wasMouthOpenRef = useRef<boolean>(false);
  const lastBiteAtRef = useRef<number>(0);
  const lastRelicMoveRef = useRef<number>(0);
  const stepRef = useRef(step);
  const pausedRef = useRef(isPaused);
  const bitesRef = useRef(bitesDone);
  const piecesRef = useRef(pieces);
  const pickedRef = useRef(pickedPieceIdx);
  const highlightedRef = useRef(highlightedIdx);
  const turnIdxRef = useRef(turnPlayerIdx);
  const recordsRef = useRef(records);

  useEffect(() => { stepRef.current = step; }, [step]);
  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { bitesRef.current = bitesDone; }, [bitesDone]);
  useEffect(() => { piecesRef.current = pieces; }, [pieces]);
  useEffect(() => { pickedRef.current = pickedPieceIdx; }, [pickedPieceIdx]);
  useEffect(() => { highlightedRef.current = highlightedIdx; }, [highlightedIdx]);
  useEffect(() => { turnIdxRef.current = turnPlayerIdx; }, [turnPlayerIdx]);
  useEffect(() => { recordsRef.current = records; }, [records]);

  const currentPlayer = activePlayers[turnPlayerIdx % activePlayers.length];

  // Auto-select first available piece for ESP32/keyboard highlighting
  const getAvailableIndices = (list: PieceSlot[]) =>
    list.filter((p) => p.eatenByPlayerId === null).map((p) => p.index);

  const handlePickPiece = (idx: number) => {
    if (stepRef.current !== 'PICK') return;
    const slot = piecesRef.current[idx];
    if (!slot || slot.eatenByPlayerId !== null) return;
    playChime(3);
    setPickedPieceIdx(idx);
    setBitesDone(0);
    bitesRef.current = 0;
    wasMouthOpenRef.current = false;
    turnStartRef.current = performance.now();
    setTurnElapsedMs(0);
    setStep('EAT');
  };

  const finishEatingCurrentPiece = () => {
    const idx = pickedRef.current;
    if (idx === null) return;
    const player = activePlayers[turnIdxRef.current % activePlayers.length];
    const elapsedSec = Math.max(0.4, (performance.now() - turnStartRef.current) / 1000);
    const slot = piecesRef.current[idx];
    const speedPoints = Math.max(30, Math.round(130 - elapsedSec * 8));

    const updatedPieces = piecesRef.current.map((p) =>
      p.index === idx
        ? { ...p, eatenByPlayerId: player.id, eatenByName: player.name }
        : p
    );
    setPieces(updatedPieces);
    piecesRef.current = updatedPieces;

    const newRec: TurnRecord = {
      playerId: player.id,
      playerName: player.name,
      timeSec: Number(elapsedSec.toFixed(1)),
      speedPoints,
      foundTreasure: slot.hasTreasure,
      gotPrank: slot.hasPrank,
    };
    const nextRecords = [...recordsRef.current, newRec];
    setRecords(nextRecords);
    recordsRef.current = nextRecords;

    if (slot.hasPrank && cfg.prankName) {
      playHitFail();
      setToastMsg(
        isRu
          ? `${cfg.prankEmoji} Ой! ${player.name} попался ${cfg.prankName}`
          : `${cfg.prankEmoji} Oh no! ${player.name} bit into the ${cfg.prankName}`
      );
      setTimeout(() => setToastMsg(null), 2600);
    }

    if (slot.hasTreasure) {
      setTreasureFinderName(player.name);
      if (playMode === 'collaborative') {
        // Collaborative Mode: Immediate joyous reveal!
        playFireworkBoom();
        setStep('REVEAL');
        return;
      } else {
        // Competitive Mode: keep secret until EVERY player finishes their timed slice, OR finish if all players done!
        playScoreDing();
        setToastMsg(
          isRu
            ? `✨ ${player.name} справился(ась) за ${newRec.timeSec}с! (+${speedPoints} очк.)`
            : `✨ ${player.name} finished in ${newRec.timeSec}s! (+${speedPoints} speed pts)`
        );
        setTimeout(() => setToastMsg(null), 2200);
      }
    } else {
      playScoreDing();
      if (playMode !== 'collaborative') {
        setToastMsg(
          isRu
            ? `⚡ ${player.name} справился(ась) за ${newRec.timeSec}с! (+${speedPoints} очк.)`
            : `⚡ ${player.name} finished in ${newRec.timeSec}s! (+${speedPoints} speed pts)`
        );
      } else {
        setToastMsg(
          isRu
            ? `😋 Вкусно! Здесь нет сюрприза — следующий ход!`
            : `😋 Delicious ${cfg.pieceName.toLowerCase()}! No ${cfg.treasureName.toLowerCase()} here — next turn!`
        );
      }
      setTimeout(() => setToastMsg(null), 2200);
    }

    const remaining = getAvailableIndices(updatedPieces);

    // End conditions:
    // - Competitive: once every player has had 1 timed turn (or no pieces remain) -> Reveal who had the hidden coin!
    // - Collaborative: continue rotating turns until someone discovers the coin (or platter empty)
    const allCompetitivePlayersDone =
      isScoredMode &&
      (nextRecords.length >= activePlayers.length || remaining.length === 0);

    if (allCompetitivePlayersDone || remaining.length === 0) {
      playFireworkBoom();
      setStep('REVEAL');
      return;
    }

    setTurnPlayerIdx((prev) => (prev + 1) % activePlayers.length);
    setPickedPieceIdx(null);
    setHighlightedIdx(remaining[0]);
    setStep('PICK');
  };

  const triggerOneBite = () => {
    if (stepRef.current !== 'EAT' || pausedRef.current) return;
    const now = performance.now();
    if (now - lastBiteAtRef.current < 240) return;
    lastBiteAtRef.current = now;

    const nextBites = bitesRef.current + 1;
    bitesRef.current = nextBites;
    setBitesDone(nextBites);
    playChime(Math.min(5, nextBites));

    if (nextBites >= cfg.bitesPerPiece) {
      finishEatingCurrentPiece();
    }
  };

  // Real-time Face Mouth Scan + ESP32 Relic polling loop
  useEffect(() => {
    let raf = 0;

    const tick = () => {
      if (!pausedRef.current) {
        const inp = detectedInputRef.current;
        const isOpen = Boolean(inp?.mouthOpen);
        setMouthOpenNow(isOpen);
        setMouthRatio(Math.min(1, (inp?.mouthRatio ?? 0) * 2.4));

        if (stepRef.current === 'EAT') {
          if (isScoredMode) {
            setTurnElapsedMs(performance.now() - turnStartRef.current);
          }

          // Detect full Open -> Close chew cycle (or crisp mouth open transition)
          if (isOpen && !wasMouthOpenRef.current) {
            wasMouthOpenRef.current = true;
          } else if (!isOpen && wasMouthOpenRef.current) {
            wasMouthOpenRef.current = false;
            triggerOneBite();
          }

          // Optional ESP32 BOOT assist when ESP32 mode is enabled
          if (hardwareMode === 'camera_esp32' && inp?.relic?.bootTap) {
            triggerOneBite();
          }
        } else if (stepRef.current === 'PICK' && hardwareMode === 'camera_esp32' && inp?.relic) {
          const avail = getAvailableIndices(piecesRef.current);
          if (avail.length > 0) {
            const now = performance.now();
            if ((inp.relic.touch1 || inp.relic.touch2) && now - lastRelicMoveRef.current > 350) {
              lastRelicMoveRef.current = now;
              const curPos = Math.max(0, avail.indexOf(highlightedRef.current));
              const delta = inp.relic.touch2 ? 1 : -1;
              const nextIdx = avail[(curPos + delta + avail.length) % avail.length];
              setHighlightedIdx(nextIdx);
              playChime(1);
            }
            if (inp.relic.bootTap) {
              const target = avail.includes(highlightedRef.current)
                ? highlightedRef.current
                : avail[0];
              handlePickPiece(target);
            }
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [hardwareMode, playMode]);

  // Keyboard accessibility (Space = chomp / confirm, Left/Right = highlight slice)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (stepRef.current === 'EAT') {
          triggerOneBite();
        } else if (stepRef.current === 'PICK') {
          const avail = getAvailableIndices(piecesRef.current);
          if (avail.length > 0) {
            const target = avail.includes(highlightedRef.current)
              ? highlightedRef.current
              : avail[0];
            handlePickPiece(target);
          }
        }
      } else if (stepRef.current === 'PICK' && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) {
        const avail = getAvailableIndices(piecesRef.current);
        if (avail.length > 0) {
          const curPos = Math.max(0, avail.indexOf(highlightedRef.current));
          const delta = e.code === 'ArrowRight' ? 1 : -1;
          setHighlightedIdx(avail[(curPos + delta + avail.length) % avail.length]);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleFinishReveal = () => {
    if (isScoredMode) {
      const results: PlayerResult[] = activePlayers.map((p) => {
        const pRecs = records.filter((r) => r.playerId === p.id);
        const score = pRecs.reduce(
          (sum, r) => sum + r.speedPoints + (r.foundTreasure ? cfg.treasureBonus : 0),
          0
        );
        return { id: p.id, name: p.name, score };
      });
      onComplete(results);
    } else {
      const blessing = tradition.blessingTemplate.replace('{player}', treasureFinderName);
      onComplete(undefined, blessing);
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center ${
        arBgEnabled && step === 'EAT' ? 'justify-end pb-8' : 'justify-center'
      } px-6 md:px-14 py-20 overflow-y-auto`}
      style={{
        background: arBgEnabled
          ? 'linear-gradient(180deg, rgba(2,6,23,0.58) 0%, rgba(2,6,23,0.18) 45%, rgba(2,6,23,0.68) 100%)'
          : isLight
          ? 'linear-gradient(160deg, #fffbeb 0%, #fef3c7 50%, #e0f2fe 100%)'
          : `linear-gradient(160deg, ${cfg.bgGradient[0]} 0%, ${cfg.bgGradient[1]} 100%)`,
      }}
    >
      {/* Floating Toast Notification */}
      {toastMsg && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-slate-950/95 border border-amber-400 text-amber-200 font-bold text-sm shadow-2xl animate-fade-in-up">
          {toastMsg}
        </div>
      )}

      {/* PHASE 1: PICK A SLICE / PIECE */}
      {step === 'PICK' && (
        <div className="max-w-4xl w-full text-center space-y-6 animate-fade-in-up">
          <div>
            <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-300 text-xs font-mono mb-2">
              <Utensils size={14} />
              <span>{cfg.platterTitle}</span>
            </div>
            <h2
              className={`text-3xl md:text-5xl font-christmas ${
                isLight ? 'text-amber-800' : 'gold-text'
              }`}
            >
              {currentPlayer.name} · {t.turnPickPrefix} {cfg.pieceName}!
            </h2>
            <p className={`text-sm mt-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              {playMode !== 'collaborative'
                ? isRu
                  ? `Съешьте свой ${cfg.pieceName.toLowerCase()} как можно быстрее — кто найдёт «${cfg.treasureName}», получит +${cfg.treasureBonus} бонусных очков в финале!`
                  : `Cut & eat your ${cfg.pieceName.toLowerCase()} as fast as you can — whoever gets the hidden ${cfg.treasureName} wins +${cfg.treasureBonus} bonus points at the end!`
                : isRu
                ? `Без таймера и очков! Выбирайте по очереди, пока кто-нибудь не найдёт «${cfg.treasureName}»!`
                : `No timer, no points! Choose a ${cfg.pieceName.toLowerCase()} and eat it until someone uncovers the ${cfg.treasureName}!`}
            </p>
          </div>

          {/* Interactive Platter / Cake Grid */}
          {cfg.platterStyle === 'round_cake' ? (
            <div className="relative mx-auto w-[340px] h-[340px] md:w-[400px] md:h-[400px] rounded-full bg-gradient-to-br from-amber-300 via-orange-400 to-amber-600 p-4 shadow-[0_0_50px_rgba(245,158,11,0.45)] border-8 border-amber-200/80 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-20 h-20 rounded-full bg-amber-100/90 border-2 border-amber-500 flex items-center justify-center font-christmas text-amber-900 font-bold text-2xl shadow">
                  2027
                </div>
              </div>
              {pieces.map((slot, idx) => {
                const angle = (idx / pieces.length) * Math.PI * 2 - Math.PI / 2;
                const r = 122;
                const cx = 50 + Math.cos(angle) * (r / 2);
                const cy = 50 + Math.sin(angle) * (r / 2);
                const eaten = slot.eatenByPlayerId !== null;
                const isHl = highlightedIdx === idx && !eaten;
                return (
                  <button
                    key={idx}
                    disabled={eaten}
                    onClick={() => handlePickPiece(idx)}
                    style={{ left: `${cx}%`, top: `${cy}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-20 h-20 md:w-24 md:h-24 rounded-full flex flex-col items-center justify-center transition-all border-2 ${
                      eaten
                        ? 'bg-slate-900/45 border-slate-500/40 text-slate-300 cursor-not-allowed scale-90'
                        : isHl
                        ? 'bg-white text-amber-900 border-amber-500 scale-110 shadow-[0_0_25px_rgba(255,255,255,0.9)]'
                        : 'bg-amber-50/95 hover:bg-white text-amber-950 border-amber-400 hover:scale-110 shadow-lg cursor-pointer'
                    }`}
                  >
                    <span className="text-2xl">{eaten ? '🍽️' : cfg.pieceEmoji}</span>
                    <span className="text-[11px] font-bold leading-tight mt-0.5 truncate max-w-[76px]">
                      {eaten ? slot.eatenByName : `${cfg.pieceName} #${idx + 1}`}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-w-2xl mx-auto">
              {pieces.map((slot, idx) => {
                const eaten = slot.eatenByPlayerId !== null;
                const isHl = highlightedIdx === idx && !eaten;
                return (
                  <button
                    key={idx}
                    disabled={eaten}
                    onClick={() => handlePickPiece(idx)}
                    className={`p-4 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                      eaten
                        ? 'bg-slate-900/40 border-slate-700/60 text-slate-400 cursor-not-allowed opacity-60'
                        : isHl
                        ? 'bg-amber-500/30 border-amber-300 scale-105 shadow-xl text-white'
                        : isLight
                        ? 'bg-white hover:bg-amber-50 border-amber-300 text-slate-900 shadow hover:scale-105'
                        : 'bg-slate-900/80 hover:bg-slate-800 border-amber-500/40 text-white hover:scale-105'
                    }`}
                  >
                    <span className="text-4xl">{eaten ? '🍽️' : cfg.pieceEmoji}</span>
                    <span className="text-sm font-bold">
                      {eaten ? slot.eatenByName : `${cfg.pieceName} #${idx + 1}`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <p className={`text-xs font-mono ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            {t.clickPieceHint}
            {hardwareMode === 'camera_esp32' ? ' · ESP32 T1/T2 + BOOT' : ''}
          </p>
        </div>
      )}

      {/* PHASE 2: EAT YOUR PIECE WITH OPEN/CLOSE MOUTH CAMERA SCAN */}
      {step === 'EAT' && (
        <div className="max-w-2xl w-full text-center space-y-6 animate-fade-in-up">
          <div className="flex items-center justify-center gap-3">
            <span className="px-4 py-1.5 rounded-full bg-amber-500 text-slate-950 font-bold text-sm">
              {currentPlayer.name} · {cfg.pieceName} #{(pickedPieceIdx ?? 0) + 1}
            </span>
            {playMode !== 'collaborative' && (
              <span className="px-4 py-1.5 rounded-full bg-slate-900 border border-amber-400 text-amber-300 font-mono font-bold text-sm flex items-center gap-1.5">
                <Timer size={15} />
                {(turnElapsedMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>

          <h2
            className={`text-3xl md:text-5xl font-christmas ${
              isLight ? 'text-amber-800' : 'gold-text'
            }`}
          >
            {t.openCloseMouthTitle}
          </h2>

          {/* Animated Piece shrinking with each bite */}
          <div
            className={`mx-auto ${arBgEnabled ? 'p-5 backdrop-blur-md' : 'p-8'} rounded-3xl border shadow-2xl space-y-4 ${
              arBgEnabled
                ? 'bg-slate-950/65 border-amber-400/60 text-white'
                : isLight
                ? 'bg-white border-amber-300'
                : 'bg-slate-950/75 border-amber-500/40'
            }`}
          >
            <div className="flex items-center justify-center gap-8">
              <div
                className="text-8xl transition-transform duration-200 select-none"
                style={{
                  transform: `scale(${Math.max(0.45, 1 - (bitesDone / cfg.bitesPerPiece) * 0.55)})`,
                }}
              >
                {cfg.pieceEmoji}
              </div>

              <div className="text-7xl select-none transition-transform duration-150">
                {mouthOpenNow ? '😮' : '😋'}
              </div>
            </div>

            {/* Bite Progress Bar */}
            <div>
              <div className="flex justify-between text-xs font-mono mb-1.5">
                <span className={isLight ? 'text-slate-600' : 'text-slate-300'}>
                  {t.bitesEaten}: {bitesDone} / {cfg.bitesPerPiece}
                </span>
                <span className={mouthOpenNow ? 'text-emerald-500 font-bold' : 'text-amber-500'}>
                  {mouthOpenNow ? t.mouthOpenCloseNow : t.openMouthWide}
                </span>
              </div>
              <div className="h-5 rounded-full bg-slate-800 overflow-hidden border border-slate-600">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-200"
                  style={{ width: `${(bitesDone / cfg.bitesPerPiece) * 100}%` }}
                />
              </div>
            </div>

            {/* Live Face Mouth Sensor Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span>{t.mouthSensor}</span>
                <span>{Math.round(mouthRatio * 100)}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    mouthOpenNow ? 'bg-emerald-400' : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.min(100, Math.round(mouthRatio * 100))}%` }}
                />
              </div>
            </div>

            <div className="pt-2">
              <Button onClick={triggerOneBite} className="px-8 py-3 text-lg">
                {t.chompBite} (Space{hardwareMode === 'camera_esp32' ? ' / ESP32 BOOT' : ''})
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 3: GRAND REVEAL (COMPETITIVE SCORES + COIN BONUS OR COLLABORATIVE BLESSING) */}
      {step === 'REVEAL' && (
        <div className="max-w-2xl w-full text-center space-y-6 animate-fade-in-up">
          <div className="text-7xl animate-bounce">{cfg.treasureEmoji}</div>

          <h2
            className={`text-4xl md:text-5xl font-christmas ${
              isLight ? 'text-amber-800' : 'gold-text'
            }`}
          >
            {treasureFinderName} {t.foundTreasurePrefix} {cfg.treasureName}!
          </h2>

          {playMode !== 'collaborative' ? (
            <div
              className={`rounded-3xl border p-6 shadow-2xl space-y-4 ${
                isLight ? 'bg-white border-amber-300' : 'bg-slate-950/85 border-amber-400/50'
              }`}
            >
              <div className="flex items-center justify-center gap-2 text-amber-400 font-bold text-sm uppercase tracking-wider">
                <Trophy size={16} />
                <span>{t.speedBonusResults}</span>
              </div>

              <div className="space-y-2">
                {records
                  .slice()
                  .sort(
                    (a, b) =>
                      b.speedPoints +
                      (b.foundTreasure ? cfg.treasureBonus : 0) -
                      (a.speedPoints + (a.foundTreasure ? cfg.treasureBonus : 0))
                  )
                  .map((rec, i) => {
                    const total = rec.speedPoints + (rec.foundTreasure ? cfg.treasureBonus : 0);
                    return (
                      <div
                        key={`${rec.playerId}-${i}`}
                        className={`flex items-center justify-between px-4 py-3 rounded-xl border ${
                          rec.foundTreasure
                            ? isLight
                              ? 'bg-amber-50 border-amber-400'
                              : 'bg-amber-500/20 border-amber-400'
                            : isLight
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 text-left">
                          <span className="font-mono text-slate-400 font-bold">#{i + 1}</span>
                          <div>
                            <div className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {rec.playerName}{' '}
                              {rec.foundTreasure && (
                                <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold">
                                  {cfg.treasureEmoji} +{cfg.treasureBonus}{' '}
                                  {isRu ? 'БОНУС!' : 'COIN BONUS!'}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400 font-mono">
                              {isRu
                                ? `Время: ${rec.timeSec}с · Скорость: +${rec.speedPoints}`
                                : `Time: ${rec.timeSec}s · Speed: +${rec.speedPoints} pts`}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono text-2xl font-bold text-amber-500">
                          +{total}
                        </div>
                      </div>
                    );
                  })}
              </div>

              <Button onClick={handleFinishReveal} className="w-full text-xl py-4">
                {t.saveScoresBtn}
              </Button>
            </div>
          ) : (
            <div
              className={`rounded-3xl border p-8 shadow-2xl space-y-5 ${
                isLight ? 'bg-white border-emerald-300' : 'bg-slate-950/85 border-emerald-400/50'
              }`}
            >
              <div className="inline-flex items-center gap-2 text-emerald-500 font-bold text-xs uppercase tracking-widest">
                <Sparkles size={15} />
                <span>
                  {country.name} · {t.newYearFortune}
                </span>
              </div>
              <p
                className={`text-xl md:text-2xl leading-relaxed ${
                  isLight ? 'text-slate-800' : 'text-emerald-100'
                }`}
              >
                {tradition.blessingTemplate.replace('{player}', treasureFinderName)}
              </p>
              <Button onClick={handleFinishReveal} className="w-full text-xl py-4">
                {t.finishTraditionBtn}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TurnEatingTradition;
