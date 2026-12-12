import React, { useState, useEffect, useRef } from 'react';
import { LocationData, GameSettings, PlayerResult, DetectedInput, PlayerProfile, InputMode, WiFiTelemetry } from '../types';
import { initializeVision, detectWebcam } from '../services/visionService';
import { startWiFiTracking, stopWiFiTracking, getLatestWiFiTelemetry, subscribeWiFiTelemetry } from '../services/wifiService';
import { fuseSensors } from '../services/sensorFusion';
import { isSoundMuted, setSoundMuted, playChime } from '../services/soundService';
import MiniGameEngine from './MiniGameEngine';
import Button from '../components/Button';
import WiFiStatusHUD from '../components/WiFiStatusHUD';
import { X, Pause, Play, Wifi, Volume2, VolumeX } from 'lucide-react';

interface PlaySessionProps {
  location: LocationData;
  players: PlayerProfile[];
  settings: GameSettings;
  onFinish: (results: PlayerResult[]) => void;
  onExit: () => void;
}

const PlaySession: React.FC<PlaySessionProps> = ({ location, players, settings, onFinish, onExit }) => {
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0);
  const [phase, setPhase] = useState<'LOADING' | 'READY' | 'PLAYING' | 'PAUSED' | 'INTERMISSION'>('LOADING');
  const [timeLeft, setTimeLeft] = useState(settings.durationSeconds);
  const [scores, setScores] = useState<number[]>(new Array(players.length).fill(0));
  const [visionReady, setVisionReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  
  // Multi-modal input mode (Hybrid by default, with WiFi-only and Camera-only options)
  const [inputMode, setInputMode] = useState<InputMode>(settings.inputMode || 'HYBRID');
  const [wifiTelemetry, setWifiTelemetry] = useState<WiFiTelemetry>(getLatestWiFiTelemetry());
  const [muted, setMuted] = useState<boolean>(isSoundMuted());
  const inputModeRef = useRef<InputMode>(inputMode);
  const phaseRef = useRef(phase);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Keep inputModeRef synced with state for loop execution
  useEffect(() => {
    inputModeRef.current = inputMode;
  }, [inputMode]);

  // Ref to hold the latest scores to avoid closure staleness in setInterval
  const scoresRef = useRef<number[]>(new Array(players.length).fill(0));
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const rafRef = useRef<number>(0);
  const detectedRef = useRef<DetectedInput | null>(null);

  // Sync state to ref
  useEffect(() => {
    scoresRef.current = scores;
  }, [scores]);

  // Subscribe to WiFi updates (throttle React HUD re-renders to ~6 Hz to prevent lag;
  // game engine & 3D canvas read live 30 Hz ref directly with zero React overhead!)
  useEffect(() => {
    startWiFiTracking(33);
    let lastUiUpdate = 0;
    const unsubscribe = subscribeWiFiTelemetry((telemetry) => {
      const now = performance.now();
      if (now - lastUiUpdate >= 150) {
        lastUiUpdate = now;
        setWifiTelemetry(telemetry);
      }
    });

    return () => {
      unsubscribe();
      stopWiFiTracking();
    };
  }, []);

  // Initialize Camera and Vision
  useEffect(() => {
    let stream: MediaStream | null = null;
    let isCancelled = false;

    const setupSensors = async () => {
      try {
        await initializeVision();
        if (isCancelled) return;
        setVisionReady(true);
        setPhase('READY');

        // Request webcam only if not strictly in WiFi-only mode
        if (inputModeRef.current !== 'WIFI_ONLY') {
          stream = await navigator.mediaDevices.getUserMedia({ 
            video: { width: 1280, height: 720, facingMode: "user" } 
          });
          
          if (videoRef.current && !isCancelled) {
            videoRef.current.srcObject = stream;
            videoRef.current.onloadedmetadata = () => {
              videoRef.current?.play().catch(e => console.warn("Video play error:", e));
            };
          }
        }
      } catch (e) {
        console.warn("Camera access failed or unavailable:", e);
        if (!isCancelled) {
          // If in Hybrid mode and camera fails, inform player and offer seamless WiFi fallback
          setCameraError("Camera unavailable. You can continue playing seamlessly with WiFi 3D Sensing!");
        }
      } finally {
        if (!isCancelled) {
          startDetectionLoop();
        }
      }
    };

    setupSensors();

    return () => {
      isCancelled = true;
      if (stream) stream.getTracks().forEach(t => t.stop());
      cancelAnimationFrame(rafRef.current!);
    };
  }, []);

  const startDetectionLoop = () => {
    const loop = () => {
      let camResult: DetectedInput | null = null;

      if (
        inputModeRef.current !== 'WIFI_ONLY' &&
        videoRef.current &&
        !videoRef.current.paused &&
        !videoRef.current.ended &&
        videoRef.current.videoWidth > 0
      ) {
        camResult = detectWebcam(videoRef.current);
      }

      const latestWiFi = getLatestWiFiTelemetry();
      const fused = fuseSensors(camResult, latestWiFi, inputModeRef.current);
      detectedRef.current = fused;

      // Hands-free start: tapping ESP32 BOOT button (or Space) starts the turn!
      if (phaseRef.current === 'READY' && fused.relic?.bootTap) {
        playChime(2);
        setPhase('PLAYING');
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    loop();
  };

  // Timer Logic
  useEffect(() => {
    let interval: any;
    if (phase === 'PLAYING') {
      interval = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
             handleTurnEnd();
             return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [phase]);

  const handleTurnEnd = () => {
    if (currentPlayerIdx < players.length - 1) {
      setPhase('INTERMISSION');
      setTimeout(() => {
        setCurrentPlayerIdx(prev => prev + 1);
        setTimeLeft(settings.durationSeconds);
        setPhase('READY');
      }, settings.intermissionSeconds * 1000);
    } else {
      finishSession();
    }
  };

  const finishSession = () => {
    const finalScores = scoresRef.current;
    
    const results: PlayerResult[] = finalScores.map((s, i) => ({
      id: players[i].id,
      name: players[i].name,
      score: s
    }));
    onFinish(results);
  };

  const updateScore = (points: number) => {
    setScores(prev => {
      const next = [...prev];
      next[currentPlayerIdx] = next[currentPlayerIdx] + points;
      return next;
    });
  };

  const togglePause = () => {
    setPhase(prev => prev === 'PLAYING' ? 'PAUSED' : 'PLAYING');
  };

  const switchToWiFiOnly = () => {
    setCameraError(null);
    setInputMode('WIFI_ONLY');
    setPhase('READY');
  };

  const currentPlayerName = players[currentPlayerIdx].name;
  const totalScore = scores.reduce((sum, s) => sum + s, 0);

  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col select-none">
      {/* Hidden Video Feed (Used for CV) */}
      <video ref={videoRef} className="absolute opacity-0 pointer-events-none" playsInline muted />

      {/* Top Bar */}
      <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-50 bg-gradient-to-b from-black/80 to-transparent">
        <div className="flex items-center gap-4">
            <div className="bg-amber-600 text-white font-bold px-4 py-1 rounded-full border border-amber-400">
                {currentPlayerName}
            </div>
            <div className="text-2xl font-fantasy text-white">
                {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}
            </div>
        </div>

        {/* Progress Bar */}
        <div className="flex-1 mx-8 max-w-md hidden md:block">
            <div className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Team Score: {totalScore}</span>
                <span>Goal: {settings.goal}</span>
            </div>
            <div className="h-4 bg-slate-800 rounded-full overflow-hidden border border-slate-600">
                <div 
                    className="h-full bg-gradient-to-r from-green-400 to-green-600 transition-all duration-300"
                    style={{ width: `${Math.min(100, (totalScore / settings.goal) * 100)}%` }}
                />
            </div>
        </div>

        <div className="flex gap-2">
            <button
              onClick={() => {
                const next = !muted;
                setMuted(next);
                setSoundMuted(next);
              }}
              className="p-2 bg-slate-800 rounded-full text-white hover:bg-slate-700"
              title={muted ? 'Unmute Holiday Sound Effects' : 'Mute Holiday Sound Effects'}
            >
                {muted ? <VolumeX size={24} /> : <Volume2 size={24} />}
            </button>
            <button onClick={togglePause} className="p-2 bg-slate-800 rounded-full text-white hover:bg-slate-700">
                {phase === 'PAUSED' ? <Play size={24} /> : <Pause size={24} />}
            </button>
            <button onClick={onExit} className="p-2 bg-red-900/80 rounded-full text-white hover:bg-red-800">
                <X size={24} />
            </button>
        </div>
      </div>

      {/* Real-time WiFi CSI Status and Radar Overlay */}
      <WiFiStatusHUD
        mode={inputMode}
        onModeChange={(newMode) => setInputMode(newMode)}
        telemetry={wifiTelemetry}
      />

      {/* Main Game Area */}
      <div className="relative flex-1 bg-slate-900 overflow-hidden">
        {cameraError && inputMode !== 'WIFI_ONLY' && (
             <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 z-50 text-white p-6 text-center">
                <p className="font-fantasy text-xl text-amber-300 mb-2">{cameraError}</p>
                <p className="text-sm text-slate-400 mb-6 max-w-md">
                  WiFi 3D Sensing tracks your body coordinates, room navigation, and motion energy without needing a camera feed.
                </p>
                <div className="flex gap-4">
                  <Button onClick={switchToWiFiOnly} variant="primary" className="flex items-center gap-2">
                    <Wifi size={18} /> Play with WiFi Sensing
                  </Button>
                  <Button onClick={onExit} variant="secondary">Back to Map</Button>
                </div>
             </div>
        )}

        {phase === 'LOADING' && !cameraError && (
             <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                <div className="w-16 h-16 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="font-fantasy text-xl">Summoning Holiday Magic & RF Sensors...</p>
             </div>
        )}

        {phase === 'INTERMISSION' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-40 text-white animate-fade-in-up">
                <h2 className="text-4xl font-christmas mb-2 text-slate-300">Switching Turns</h2>
                <div className="text-xl text-slate-400 mb-4">Up Next</div>
                <div className="text-5xl font-fantasy text-amber-400 mb-8">{players[currentPlayerIdx + 1]?.name}</div>
                <div className="w-64 h-2 bg-slate-700 rounded-full overflow-hidden">
                     <div className="h-full bg-amber-500 animate-[width_5s_linear]" style={{width: '100%'}}></div>
                </div>
            </div>
        )}

        {phase === 'READY' && (
             <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 z-40">
                <h2 className="text-5xl font-christmas text-white mb-2 drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">
                    {currentPlayerName}
                </h2>
                <p className="text-xl text-amber-200 mb-4 font-fantasy">Are you ready?</p>
                
                <div className="mb-6 flex items-center gap-2 text-sm bg-slate-900/80 px-4 py-1.5 rounded-full border border-slate-700">
                  <span className="text-slate-400">Current Input:</span>
                  <span className="font-bold text-amber-400">
                    {inputMode === 'HYBRID' ? '⚡ Hybrid (Vision + WiFi CSI)' : inputMode === 'WIFI_ONLY' ? '📡 WiFi 3D Sensing' : '📷 Camera Vision'}
                  </span>
                </div>

                <Button onClick={() => { playChime(2); setPhase('PLAYING'); }} className="text-2xl px-12 py-6">
                    START
                </Button>
                <p className="mt-3 text-xs text-amber-300/90 font-mono">
                  🪄 Pass the ESP32 Relic &amp; tap <strong>BOOT</strong> (or press <strong>Space</strong>) to start hands-free!
                </p>
                <div className="mt-6 bg-black/50 px-6 py-3 rounded-lg border border-white/10 text-center max-w-xl">
                    <p className="text-sm text-slate-400 uppercase tracking-widest mb-1">Controls &amp; Relic Hint</p>
                    <p className="text-lg text-white">{location.gestureHint}</p>
                    <p className="text-xs text-cyan-300 mt-1">
                      ESP32 Relic: BOOT (Main) · GPIO14 (Touch1 / A) · GPIO27 (Touch2 / D) · Keyboard: Space / A / D
                    </p>
                </div>
             </div>
        )}

        {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <MiniGameEngine 
                locationId={location.id} 
                isPaused={phase === 'PAUSED'}
                detectedInputRef={detectedRef}
                onScore={(pts) => updateScore(pts)}
                videoElement={videoRef.current}
                pointsPerAction={settings.pointsPerAction}
            />
        )}
      </div>
      
      {/* On-screen fail-safes */}
      {(phase === 'PLAYING') && (
        <div className="absolute bottom-4 right-4 z-40 opacity-60 hover:opacity-100 transition-opacity flex gap-2">
            <button 
                onClick={() => updateScore(settings.pointsPerAction)}
                className="bg-slate-800 text-white text-xs px-2 py-1 rounded border border-slate-600"
            >
                Manual (+{settings.pointsPerAction})
            </button>
        </div>
      )}
    </div>
  );
};

export default PlaySession;
