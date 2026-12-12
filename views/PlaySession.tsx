import React, { useState, useEffect, useRef } from 'react';
import { LocationData, GameSettings, PlayerResult, DetectedInput, PlayerProfile, GestureType, RelicState } from '../types';
import { initializeVision, detectWebcam } from '../services/visionService';
import {
  startRelicTracking,
  stopRelicTracking,
  subscribeRelic,
  getRelicSnapshot,
  consumeRelicFrame,
} from '../services/relicService';
import { isSoundMuted, setSoundMuted, playChime } from '../services/soundService';
import MiniGameEngine from './MiniGameEngine';
import Button from '../components/Button';
import RelicStatusBar from '../components/RelicStatusBar';
import { X, Pause, Play, Volume2, VolumeX, Camera, RefreshCw } from 'lucide-react';

const CAMERA_STORAGE_KEY = 'nyj_camera_device_id';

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
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(isSoundMuted());

  // Camera device selector state
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [isScanningCameras, setIsScanningCameras] = useState(false);
  const [selectedCameraId, setSelectedCameraId] = useState<string>(
    () => localStorage.getItem(CAMERA_STORAGE_KEY) || ''
  );

  // Simple ESP32 Relic connection & button status
  const [relicState, setRelicState] = useState<RelicState>(getRelicSnapshot());

  const phaseRef = useRef(phase);
  const scoresRef = useRef<number[]>(new Array(players.length).fill(0));
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const detectedRef = useRef<DetectedInput | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    scoresRef.current = scores;
  }, [scores]);

  // Start ESP32 Relic listener (SSE + Keyboard fallback)
  useEffect(() => {
    startRelicTracking();
    const unsub = subscribeRelic((st) => setRelicState(st));
    return () => {
      unsub();
      stopRelicTracking();
    };
  }, []);

  const refreshCameraList = async (activeStream?: MediaStream | null) => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = all.filter((d) => d.kind === 'videoinput');
      setCameras(videoDevices);

      const activeTrackId = activeStream?.getVideoTracks()[0]?.getSettings()?.deviceId;
      setSelectedCameraId((prev) => {
        if (prev && videoDevices.some((d) => d.deviceId === prev)) return prev;
        if (activeTrackId && videoDevices.some((d) => d.deviceId === activeTrackId)) {
          return activeTrackId;
        }
        return videoDevices[0]?.deviceId || '';
      });
    } catch {
      // ignore enumeration errors
    }
  };

  const openCameraStream = async (deviceId?: string) => {
    // Stop previous camera stream cleanly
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
        // Virtual cameras like OmniCam may use custom aspect/resolutions — retry with deviceId only
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: deviceId } },
          });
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
      videoRef.current.onloadedmetadata = () => {
        videoRef.current?.play().catch(() => {});
      };
    }
    setCameraError(null);
    await refreshCameraList(stream);
  };

  const handleRescanCameras = async () => {
    setIsScanningCameras(true);
    try {
      await refreshCameraList(streamRef.current);
    } finally {
      setTimeout(() => setIsScanningCameras(false), 350);
    }
  };

  const handleSelectCamera = async (deviceId: string) => {
    setSelectedCameraId(deviceId);
    localStorage.setItem(CAMERA_STORAGE_KEY, deviceId);
    try {
      await openCameraStream(deviceId);
    } catch (e) {
      console.error('Camera switch failed:', e);
      setCameraError('Could not switch to the selected camera. Try another device.');
    }
  };

  // Initialize MediaPipe Vision, Camera stream, and detection loop
  useEffect(() => {
    let isCancelled = false;

    const startDetectionLoop = () => {
      const loop = () => {
        const relic = consumeRelicFrame();
        let cam: DetectedInput = {
          gestures: [GestureType.NONE, GestureType.NONE],
          landmarks: [],
          headX: 0,
          mouthOpen: false,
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

        // Allow ESP32 BOOT button to also act as mouthOpen/action trigger in existing games
        if (relic.boot) {
          cam.mouthOpen = true;
        }

        detectedRef.current = cam;

        // Hands-free start: tapping ESP32 BOOT button (or Space) starts the turn!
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
        if (isCancelled) return;
        await openCameraStream(localStorage.getItem(CAMERA_STORAGE_KEY) || undefined);
        if (!isCancelled) {
          setPhase('READY');
        }
      } catch (e) {
        console.warn('Camera setup failed:', e);
        if (!isCancelled) {
          setCameraError('Camera unavailable — allow camera access or pick another camera device.');
          setPhase('READY');
        }
      } finally {
        if (!isCancelled) {
          startDetectionLoop();
        }
      }
    };

    setup();

    const onDeviceChange = () => refreshCameraList(streamRef.current);
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);

    return () => {
      isCancelled = true;
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Timer Logic
  useEffect(() => {
    let interval: any;
    if (phase === 'PLAYING') {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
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
        setCurrentPlayerIdx((prev) => prev + 1);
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
      score: s,
    }));
    onFinish(results);
  };

  const updateScore = (points: number) => {
    setScores((prev) => {
      const next = [...prev];
      next[currentPlayerIdx] = next[currentPlayerIdx] + points;
      return next;
    });
  };

  const togglePause = () => {
    setPhase((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
  };

  const currentPlayerName = players[currentPlayerIdx].name;
  const totalScore = scores.reduce((sum, s) => sum + s, 0);

  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col select-none">
      {/* Hidden Video Feed (Used for MediaPipe CV) */}
      <video ref={videoRef} className="absolute opacity-0 pointer-events-none" playsInline muted />

      {/* Top Bar */}
      <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-50 bg-gradient-to-b from-black/80 to-transparent">
        <div className="flex items-center gap-4">
          <div className="bg-amber-600 text-white font-bold px-4 py-1 rounded-full border border-amber-400">
            {currentPlayerName}
          </div>
          <div className="text-2xl font-fantasy text-white">
            {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:
            {String(timeLeft % 60).padStart(2, '0')}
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
            title={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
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

      {/* Minimal ESP32 Connection Indicator & Camera Device Selector */}
      <RelicStatusBar
        relic={relicState}
        cameras={cameras}
        selectedCameraId={selectedCameraId}
        onSelectCamera={handleSelectCamera}
        onRefreshCameras={handleRescanCameras}
      />

      {/* Main Game Area */}
      <div className="relative flex-1 bg-slate-900 overflow-hidden">
        {phase === 'LOADING' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
            <div className="w-16 h-16 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="font-fantasy text-xl">Summoning Holiday Magic...</p>
          </div>
        )}

        {phase === 'INTERMISSION' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-40 text-white animate-fade-in-up">
            <h2 className="text-4xl font-christmas mb-2 text-slate-300">Switching Turns</h2>
            <div className="text-xl text-slate-400 mb-4">Pass the ESP32 Relic to</div>
            <div className="text-5xl font-fantasy text-amber-400 mb-8">
              {players[currentPlayerIdx + 1]?.name}
            </div>
            <div className="w-64 h-2 bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full bg-amber-500 animate-[width_5s_linear]" style={{ width: '100%' }} />
            </div>
          </div>
        )}

        {phase === 'READY' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 z-40 p-4">
            <h2 className="text-5xl font-christmas text-white mb-2 drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">
              {currentPlayerName}
            </h2>
            <p className="text-xl text-amber-200 mb-4 font-fantasy">Are you ready?</p>

            {cameraError && (
              <div className="mb-4 px-4 py-2 rounded-lg bg-rose-950/90 border border-rose-700 text-rose-200 text-xs max-w-md text-center">
                {cameraError}
              </div>
            )}

            {/* Quick Camera Selector right on the Ready Screen */}
            <div className="mb-5 flex items-center gap-2 bg-slate-900/90 px-4 py-2 rounded-full border border-slate-700 text-sm">
              <Camera size={16} className="text-amber-400 shrink-0" />
              <span className="text-slate-400 text-xs">Camera:</span>
              {cameras.length > 0 ? (
                <select
                  value={selectedCameraId}
                  onChange={(e) => handleSelectCamera(e.target.value)}
                  className="bg-transparent text-white text-xs font-mono outline-none cursor-pointer"
                >
                  {cameras.map((cam, idx) => (
                    <option key={cam.deviceId} value={cam.deviceId} className="bg-slate-900 text-white">
                      {cam.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-slate-400 text-xs font-mono">No cameras detected</span>
              )}
              <button
                type="button"
                onClick={handleRescanCameras}
                title="Rescan cameras (pick up OmniCam / OBS / USB webcams)"
                className="ml-1 flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs border border-slate-600 transition-colors"
              >
                <RefreshCw size={12} className={isScanningCameras ? 'animate-spin' : ''} />
                <span>Rescan</span>
              </button>
            </div>

            <Button
              onClick={() => {
                playChime(2);
                setPhase('PLAYING');
              }}
              className="text-2xl px-12 py-6"
            >
              START
            </Button>

            <p className="mt-3 text-xs text-amber-300/90 font-mono">
              🪄 Tap ESP32 <strong>BOOT</strong> (or press <strong>Space</strong>) to start hands-free!
            </p>

            <div className="mt-6 bg-black/50 px-6 py-3 rounded-lg border border-white/10 text-center max-w-xl">
              <p className="text-sm text-slate-400 uppercase tracking-widest mb-1">Controls &amp; Relic Hint</p>
              <p className="text-lg text-white">{location.gestureHint}</p>
              <p className="text-xs text-cyan-300 mt-1">
                ESP32 Relic: BOOT (Main) · GPIO14 (T1 / A) · GPIO27 (T2 / D) · Keyboard: Space / A / D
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

      {/* On-screen fail-safe */}
      {phase === 'PLAYING' && (
        <div className="absolute bottom-4 right-4 z-40 opacity-60 hover:opacity-100 transition-opacity">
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
