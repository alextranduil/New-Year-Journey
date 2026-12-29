import React, { useEffect, useRef, useState } from 'react';
import {
  CountryTradition,
  DetectedInput,
  GestureType,
  InputHardwareMode,
  LanguageCode,
  PlayMode,
  PlayerProfile,
  PlayerResult,
  RelicState,
  ThemeMode,
  TraditionItem,
} from '../types';
import { UI_STRINGS } from '../utils/i18n';
import { initializeVision, detectWebcam } from '../services/visionService';
import {
  startRelicTracking,
  stopRelicTracking,
  subscribeRelic,
  getRelicSnapshot,
  consumeRelicFrame,
} from '../services/relicService';
import { isSoundMuted, setSoundMuted, playChime, playFireworkBoom } from '../services/soundService';
import { CANVAS_TRADITION_THEMES } from './traditions/traditionConfigs';
import RealCutEatingTradition from './traditions/RealCutEatingTradition';
import ThreeSpainGrapes from './traditions/ThreeSpainGrapes';
import ThreeWorldEngine from './traditions/ThreeWorldEngine';
import CountryFlag from '../components/CountryFlag';
import Button from '../components/Button';
import {
  Camera,
  Cpu,
  Pause,
  Play,
  RefreshCw,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  CheckCircle2,
} from 'lucide-react';

const CAMERA_STORAGE_KEY = 'nyj_camera_device_id';
const AR_BG_STORAGE_KEY = 'nyj_ar_bg_v1';

interface TraditionSessionProps {
  country: CountryTradition;
  tradition: TraditionItem;
  players: PlayerProfile[];
  playMode: PlayMode;
  hardwareMode: InputHardwareMode;
  onChangeHardwareMode: (mode: InputHardwareMode) => void;
  theme: ThemeMode;
  lang: LanguageCode;
  onFinish: (results?: PlayerResult[], blessingText?: string) => void;
  onExit: () => void;
}

const TraditionSession: React.FC<TraditionSessionProps> = ({
  country,
  tradition,
  players,
  playMode,
  hardwareMode,
  onChangeHardwareMode,
  theme,
  lang,
  onFinish,
  onExit,
}) => {
  const isLight = theme === 'light';
  const t = UI_STRINGS[lang];
  const isTurnEating =
    tradition.mechanic === 'vasilopita_coin_bread' ||
    tradition.mechanic === 'turn_mouth_surprise';
  const isThreeSpain = tradition.id === 'spain_twelve_grapes';
  const isScoredMode = playMode !== 'collaborative';
  const activePlayers =
    players.length > 0
      ? players
      : [{ id: 0, name: 'Traveler 1', totalScore: 0, locationScores: {} }];

  const canvasCfg = CANVAS_TRADITION_THEMES[tradition.id];
  const turnDurationSec = canvasCfg?.durationSec ?? 35;

  const [phase, setPhase] = useState<'LOADING' | 'READY' | 'PLAYING' | 'PAUSED' | 'INTERMISSION'>('LOADING');
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(turnDurationSec);
  const [scores, setScores] = useState<number[]>(() => activePlayers.map(() => 0));
  const [progress, setProgress] = useState<{ done: number; goal: number }>({
    done: 0,
    goal: canvasCfg?.targetGoal ?? 10,
  });
  const [muted, setMuted] = useState<boolean>(isSoundMuted());
  const [arBgEnabled, setArBgEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AR_BG_STORAGE_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [isScanningCameras, setIsScanningCameras] = useState(false);
  const [selectedCameraId, setSelectedCameraId] = useState<string>(
    () => localStorage.getItem(CAMERA_STORAGE_KEY) || ''
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [relicState, setRelicState] = useState<RelicState>(getRelicSnapshot());

  const videoRef = useRef<HTMLVideoElement>(null);
  const pipVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectedRef = useRef<DetectedInput | null>(null);
  const rafRef = useRef<number>(0);
  const phaseRef = useRef(phase);
  const scoresRef = useRef(scores);
  const currentIdxRef = useRef(currentPlayerIdx);
  const timeLeftRef = useRef(timeLeft);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { scoresRef.current = scores; }, [scores]);
  useEffect(() => { currentIdxRef.current = currentPlayerIdx; }, [currentPlayerIdx]);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);

  const handleSetHardwareMode = (mode: InputHardwareMode) => {
    onChangeHardwareMode(mode);
  };

  const handleToggleArBg = (enabled: boolean) => {
    setArBgEnabled(enabled);
    try {
      localStorage.setItem(AR_BG_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore
    }
  };

  // Only start ESP32 SSE polling when Camera + ESP32 mode is selected
  useEffect(() => {
    if (hardwareMode !== 'camera_esp32') {
      stopRelicTracking();
      return;
    }
    startRelicTracking();
    const unsub = subscribeRelic((st) => setRelicState(st));
    return () => {
      unsub();
      stopRelicTracking();
    };
  }, [hardwareMode]);

  const refreshCameraList = async (activeStream?: MediaStream | null) => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = all.filter((d) => d.kind === 'videoinput');
      setCameras(videoDevices);
      const activeTrackId = activeStream?.getVideoTracks()[0]?.getSettings()?.deviceId;
      setSelectedCameraId((prev) => {
        if (prev && videoDevices.some((d) => d.deviceId === prev)) return prev;
        if (activeTrackId && videoDevices.some((d) => d.deviceId === activeTrackId)) return activeTrackId;
        return videoDevices[0]?.deviceId || '';
      });
    } catch {
      // ignore
    }
  };

  const openCameraStream = async (deviceId?: string) => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    let stream: MediaStream;
    try {
      const videoConstraint: MediaTrackConstraints = deviceId
        ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
        : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' };
      stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint });
    } catch {
      if (deviceId) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: deviceId } } });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
    }

    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.onloadedmetadata = () => videoRef.current?.play().catch(() => {});
    }
    if (pipVideoRef.current) {
      pipVideoRef.current.srcObject = stream;
      pipVideoRef.current.onloadedmetadata = () => pipVideoRef.current?.play().catch(() => {});
    }
    setCameraError(null);
    await refreshCameraList(stream);
  };

  const handleSelectCamera = async (deviceId: string) => {
    setSelectedCameraId(deviceId);
    localStorage.setItem(CAMERA_STORAGE_KEY, deviceId);
    try {
      await openCameraStream(deviceId);
    } catch {
      setCameraError('Could not switch to that camera. Try another device.');
    }
  };

  const handleRescanCameras = async () => {
    setIsScanningCameras(true);
    try {
      await refreshCameraList(streamRef.current);
    } finally {
      setTimeout(() => setIsScanningCameras(false), 350);
    }
  };

  // Re-attach live stream to Three.js AR/PIP video element for ALL 42 traditions!
  useEffect(() => {
    if (phase === 'PLAYING' && pipVideoRef.current && streamRef.current) {
      pipVideoRef.current.srcObject = streamRef.current;
      pipVideoRef.current.play().catch(() => {});
    }
  }, [phase, arBgEnabled, currentPlayerIdx]);

  // Vision init & detection loop
  useEffect(() => {
    let cancelled = false;

    const startLoop = () => {
      const loop = () => {
        const relic = consumeRelicFrame();
        let cam: DetectedInput = {
          gestures: [GestureType.NONE, GestureType.NONE],
          landmarks: [],
          poses: [],
          headX: 0,
          mouthOpen: false,
          mouthRatio: 0,
          relic,
        };
        if (
          videoRef.current &&
          !videoRef.current.paused &&
          !videoRef.current.ended &&
          videoRef.current.videoWidth > 0
        ) {
          cam = detectWebcam(videoRef.current);
          cam.relic = relic;
        }
        detectedRef.current = cam;

        if (phaseRef.current === 'READY' && relic.bootTap) {
          playChime(2);
          setPhase('PLAYING');
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      loop();
    };

    const setup = async () => {
      try {
        await initializeVision();
        if (cancelled) return;
        await openCameraStream(localStorage.getItem(CAMERA_STORAGE_KEY) || undefined);
        if (!cancelled) setPhase('READY');
      } catch {
        if (!cancelled) {
          setCameraError(t.cameraErrorText);
          setPhase('READY');
        }
      } finally {
        if (!cancelled) startLoop();
      }
    };

    setup();

    const onDeviceChange = () => refreshCameraList(streamRef.current);
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);

    return () => {
      cancelled = true;
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Competitive / Team Co-op Turn Timer (Collaborative has NO timer!)
  useEffect(() => {
    if (isTurnEating || !isScoredMode || phase !== 'PLAYING') return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleCanvasTurnComplete(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, isTurnEating, isScoredMode]);

  const handleCanvasTurnComplete = (clearedEarly: boolean) => {
    const idx = currentIdxRef.current;
    // Speed bonus if cleared before timer ran out in Competitive / Team mode!
    const nextScores = [...scoresRef.current];
    if (isScoredMode && clearedEarly) {
      const speedBonus = Math.max(15, timeLeftRef.current * 2);
      nextScores[idx] = (nextScores[idx] || 0) + speedBonus;
      setScores(nextScores);
      scoresRef.current = nextScores;
    }

    if (!isScoredMode) {
      // Collaborative / Informational Mode: whole group finishes together!
      const names = activePlayers.map((p) => p.name).join(' & ');
      const blessing = tradition.blessingTemplate.replace('{player}', names);
      onFinish(undefined, blessing);
      return;
    }

    // Competitive / Team Co-op: rotate to next player or team!
    if (idx < activePlayers.length - 1) {
      setPhase('INTERMISSION');
      setTimeout(() => {
        setCurrentPlayerIdx(idx + 1);
        setTimeLeft(turnDurationSec);
        setPhase('READY');
      }, 2800);
    } else {
      const results: PlayerResult[] = activePlayers.map((p, i) => ({
        id: p.id,
        name: p.name,
        score: nextScores[i] || 0,
      }));
      onFinish(results);
    }
  };

  const currentPlayer = activePlayers[currentPlayerIdx] || activePlayers[0];

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col select-none ${
        isLight ? 'bg-slate-100 text-slate-900' : 'bg-black text-white'
      }`}
    >
      {/* Hidden Vision Source Video */}
      <video ref={videoRef} className="absolute opacity-0 pointer-events-none" playsInline muted />

      {/* Top HUD Bar */}
      <div className="absolute top-0 left-0 right-0 px-4 py-3 flex flex-wrap justify-between items-center gap-2 z-50 bg-gradient-to-b from-black/85 via-black/55 to-transparent text-white">
        <div className="flex items-center gap-3">
          <CountryFlag countryId={country.id} countryName={country.name} className="w-9 h-6" />
          <div className="bg-amber-500 text-slate-950 font-bold px-3.5 py-1 rounded-full text-sm">
            {playMode === 'collaborative'
              ? t.everyoneTogether
              : currentPlayer.name}
            {currentPlayer.members?.length ? ` (${currentPlayer.members.join(', ')})` : ''}
          </div>
          {!isTurnEating && isScoredMode && (
            <div className="text-xl font-mono font-bold text-amber-300">
              {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:
              {String(timeLeft % 60).padStart(2, '0')}
            </div>
          )}
          {!isTurnEating && isScoredMode && (
            <div className="text-sm font-mono bg-slate-900/90 px-3 py-1 rounded-full border border-amber-400/50 text-amber-200">
              {t.scoreLabel}: {scores[currentPlayerIdx] || 0}
            </div>
          )}
          {!isTurnEating && (
            <div className="text-xs font-mono bg-slate-900/80 px-3 py-1 rounded-full border border-sky-400/40 text-sky-200">
              {t.progressLabel}: {progress.done} / {progress.goal}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Background Mode: Full-Screen AR Camera vs Classic */}
          <div className="flex items-center bg-slate-900/90 p-0.5 rounded-full border border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => handleToggleArBg(true)}
              className={`px-2.5 py-1 rounded-full font-bold transition-colors ${
                arBgEnabled
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
              title={t.arCameraLabel}
            >
              {t.arCameraLabel}
            </button>
            <button
              type="button"
              onClick={() => handleToggleArBg(false)}
              className={`px-2.5 py-1 rounded-full font-bold transition-colors ${
                !arBgEnabled
                  ? 'bg-indigo-500 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
              title={t.classicBgLabel}
            >
              {t.classicBgLabel}
            </button>
          </div>

          {/* Hardware Option: Camera Only vs Camera + ESP32 */}
          <div className="flex items-center bg-slate-900/90 p-0.5 rounded-full border border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => handleSetHardwareMode('camera_only')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full font-bold transition-colors ${
                hardwareMode === 'camera_only'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
              title={t.cameraOnlyFull}
            >
              <Camera size={12} />
              <span>{t.cameraOnly}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetHardwareMode('camera_esp32')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full font-bold transition-colors ${
                hardwareMode === 'camera_esp32'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
              title={t.cameraEsp32Full}
            >
              <Cpu size={12} />
              <span>{t.plusEsp32}</span>
            </button>
          </div>

          {/* ESP32 Connected Indicator (only when +ESP32 is active) */}
          {hardwareMode === 'camera_esp32' && (
            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-bold ${
                relicState.connected
                  ? 'bg-emerald-950/90 border-emerald-500 text-emerald-300'
                  : 'bg-slate-900/90 border-slate-700 text-slate-400'
              }`}
            >
              {relicState.connected ? <Wifi size={13} /> : <WifiOff size={13} />}
              <span>{relicState.connected ? 'ESP32 ON' : 'ESP32 OFF'}</span>
            </div>
          )}

          {/* Collaborative quick finish button */}
          {!isScoredMode && !isTurnEating && phase === 'PLAYING' && (
            <button
              type="button"
              onClick={() => {
                playFireworkBoom();
                handleCanvasTurnComplete(true);
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              <CheckCircle2 size={14} />
              <span>{t.finishBtn}</span>
            </button>
          )}

          <button
            onClick={() => {
              const next = !muted;
              setMuted(next);
              setSoundMuted(next);
            }}
            className="p-2 bg-slate-800/90 rounded-full text-white hover:bg-slate-700"
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          {phase === 'PLAYING' || phase === 'PAUSED' ? (
            <button
              onClick={() => setPhase((p) => (p === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
              className="p-2 bg-slate-800/90 rounded-full text-white hover:bg-slate-700"
            >
              {phase === 'PAUSED' ? <Play size={18} /> : <Pause size={18} />}
            </button>
          ) : null}

          <button
            onClick={onExit}
            className="p-2 bg-rose-900/90 rounded-full text-white hover:bg-rose-800"
            title="Exit to Globe"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative flex-1 overflow-hidden">
        {phase === 'LOADING' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 text-white">
            <div className="w-16 h-16 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="font-fantasy text-xl">
              {country.name} · {t.preparingScanner}
            </p>
          </div>
        )}

        {phase === 'INTERMISSION' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 z-40 text-white text-center p-6 animate-fade-in-up">
            <div className="text-5xl mb-3">{tradition.icon}</div>
            <h2 className="text-3xl font-christmas text-slate-300 mb-2">{t.nextTurn}</h2>
            <div className="text-5xl font-fantasy text-amber-400">
              {activePlayers[currentPlayerIdx + 1]?.name}
            </div>
            {activePlayers[currentPlayerIdx + 1]?.members?.length ? (
              <p className="text-sky-300 mt-2 font-mono">
                {t.teamPrefix} {activePlayers[currentPlayerIdx + 1].members?.join(' · ')}
              </p>
            ) : null}
          </div>
        )}

        {phase === 'READY' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/88 z-40 p-6 text-center text-white">
            <div className="text-6xl mb-2">{tradition.icon}</div>
            <h2 className="text-4xl md:text-5xl font-christmas gold-text mb-1">
              {isTurnEating || playMode === 'collaborative'
                ? tradition.title
                : `${currentPlayer.name} — ${t.areYouReady}`}
            </h2>
            {currentPlayer.members?.length && playMode === 'team_coop' && !isTurnEating ? (
              <p className="text-sky-300 text-sm font-mono mb-3">
                {t.stepUpTogether} {currentPlayer.members.join(' · ')}
              </p>
            ) : (
              <p className="text-slate-300 text-sm mb-4 max-w-xl">
                {hardwareMode === 'camera_esp32'
                  ? tradition.esp32Description || tradition.description
                  : tradition.description}
              </p>
            )}

            {cameraError && (
              <div className="mb-4 px-4 py-2 rounded-xl bg-rose-950 border border-rose-700 text-rose-200 text-xs max-w-md">
                {cameraError}
              </div>
            )}

            {/* Camera Device Selector + Rescan */}
            <div className="mb-4 flex flex-wrap items-center justify-center gap-2 bg-slate-900 px-4 py-2 rounded-full border border-slate-700 text-xs">
              <Camera size={15} className="text-amber-400 shrink-0" />
              <span className="text-slate-400">{t.cameraLabel}</span>
              {cameras.length > 0 ? (
                <select
                  value={selectedCameraId}
                  onChange={(e) => handleSelectCamera(e.target.value)}
                  className="bg-transparent text-white font-mono outline-none cursor-pointer max-w-[240px]"
                >
                  {cameras.map((cam, idx) => (
                    <option key={cam.deviceId} value={cam.deviceId} className="bg-slate-900 text-white">
                      {cam.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-slate-400 font-mono">{t.noCamerasDetected}</span>
              )}
              <button
                type="button"
                onClick={handleRescanCameras}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-600"
              >
                <RefreshCw size={12} className={isScanningCameras ? 'animate-spin' : ''} />
                <span>{t.rescanBtn}</span>
              </button>
            </div>

            {/* Hardware Option Quick Selector */}
            <div className="mb-6 flex items-center gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => handleSetHardwareMode('camera_only')}
                className={`px-4 py-2 rounded-xl font-bold transition-all ${
                  hardwareMode === 'camera_only'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.cameraOnlyFull}
              </button>
              <button
                type="button"
                onClick={() => handleSetHardwareMode('camera_esp32')}
                className={`px-4 py-2 rounded-xl font-bold transition-all ${
                  hardwareMode === 'camera_esp32'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.cameraEsp32Full}
              </button>
            </div>

            <Button
              onClick={() => {
                playChime(2);
                setPhase('PLAYING');
              }}
              className="text-2xl px-14 py-5"
            >
              {t.startTraditionBtn}
            </Button>
          </div>
        )}

        {(phase === 'PLAYING' || phase === 'PAUSED') && isTurnEating && (
          <>
            {/* Full-Screen AR Camera Background when AR Cam is ON */}
            {arBgEnabled && (
              <video
                ref={pipVideoRef}
                className="fixed inset-0 w-full h-full object-cover -scale-x-100 z-0 pointer-events-none"
                playsInline
                muted
              />
            )}
            <div className="relative z-10 w-full h-full">
              <RealCutEatingTradition
                country={country}
                tradition={tradition}
                players={activePlayers}
                playMode={playMode}
                hardwareMode={hardwareMode}
                arBgEnabled={arBgEnabled}
                theme={theme}
                lang={lang}
                isPaused={phase === 'PAUSED'}
                detectedInputRef={detectedRef}
                videoElement={videoRef.current}
                onComplete={(results, blessing) => onFinish(results, blessing)}
              />
            </div>
            {/* Compact PIP Camera Preview only in Classic background mode */}
            {!arBgEnabled && (
              <div className="fixed top-20 right-3 z-40 w-[14%] min-w-[140px] max-w-[220px] rounded-xl overflow-hidden border-2 border-amber-400 shadow-xl bg-black">
                <video
                  ref={pipVideoRef}
                  className="w-full h-auto block -scale-x-100"
                  playsInline
                  muted
                />
              </div>
            )}
          </>
        )}

        {(phase === 'PLAYING' || phase === 'PAUSED') && isThreeSpain && (
          <>
            {arBgEnabled && (
              <video
                ref={pipVideoRef}
                className="fixed inset-0 w-full h-full object-cover -scale-x-100 z-0 pointer-events-none"
                playsInline
                muted
              />
            )}
            <div className="relative z-10 w-full h-full">
              <ThreeSpainGrapes
                key={`${tradition.id}-${currentPlayerIdx}`}
                country={country}
                tradition={tradition}
                playMode={playMode}
                arBgEnabled={arBgEnabled}
                lang={lang}
                isPaused={phase === 'PAUSED'}
                detectedInputRef={detectedRef}
                videoElement={videoRef.current}
                onScore={(pts) => {
                  setScores((prev) => {
                    const next = [...prev];
                    next[currentPlayerIdx] = (next[currentPlayerIdx] || 0) + pts;
                    return next;
                  });
                }}
                onProgress={(done, goal) => setProgress({ done, goal })}
                onGoalComplete={() => handleCanvasTurnComplete(true)}
              />
            </div>
            {!arBgEnabled && (
              <div className="fixed top-20 right-3 z-40 w-[14%] min-w-[140px] max-w-[220px] rounded-xl overflow-hidden border-2 border-amber-400 shadow-xl bg-black">
                <video
                  ref={pipVideoRef}
                  className="w-full h-auto block -scale-x-100"
                  playsInline
                  muted
                />
              </div>
            )}
          </>
        )}

        {(phase === 'PLAYING' || phase === 'PAUSED') && !isTurnEating && !isThreeSpain && (
          <>
            {arBgEnabled && (
              <video
                ref={pipVideoRef}
                className="fixed inset-0 w-full h-full object-cover -scale-x-100 z-0 pointer-events-none"
                playsInline
                muted
              />
            )}
            <div className="relative z-10 w-full h-full">
              <ThreeWorldEngine
                key={`${tradition.id}-${currentPlayerIdx}`}
                country={country}
                tradition={tradition}
                playMode={playMode}
                hardwareMode={hardwareMode}
                arBgEnabled={arBgEnabled}
                lang={lang}
                isPaused={phase === 'PAUSED'}
                detectedInputRef={detectedRef}
                videoElement={videoRef.current}
                onScore={(pts) => {
                  setScores((prev) => {
                    const next = [...prev];
                    next[currentPlayerIdx] = (next[currentPlayerIdx] || 0) + pts;
                    return next;
                  });
                }}
                onProgress={(done, goal) => setProgress({ done, goal })}
                onGoalComplete={() => handleCanvasTurnComplete(true)}
              />
            </div>
            {!arBgEnabled && (
              <div className="fixed top-20 right-3 z-40 w-[14%] min-w-[140px] max-w-[220px] rounded-xl overflow-hidden border-2 border-amber-400 shadow-xl bg-black">
                <video
                  ref={pipVideoRef}
                  className="w-full h-auto block -scale-x-100"
                  playsInline
                  muted
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default TraditionSession;
