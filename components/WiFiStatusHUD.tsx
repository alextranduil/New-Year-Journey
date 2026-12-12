import React, { useState } from 'react';
import { InputMode, WiFiTelemetry } from '../types';
import {
  setWiFiSimulation,
  getWiFiSimulation,
  recalibrateWiFiBaseline,
  setSelectedPersonIds,
  toggleSelectedPersonId,
  setHumanOnlyMode,
} from '../services/wifiService';
import {
  Wifi,
  Radio,
  Camera,
  Cpu,
  Activity,
  RefreshCw,
  Box,
  Maximize2,
  X,
  Lock,
  Users,
  ShieldCheck,
  ShieldAlert,
  Router,
} from 'lucide-react';
import Room3DMap, { RoomSensorLayout } from './Room3DMap';

interface WiFiStatusHUDProps {
  mode: InputMode;
  onModeChange: (newMode: InputMode) => void;
  telemetry: WiFiTelemetry;
}

export const WiFiStatusHUD: React.FC<WiFiStatusHUDProps> = ({
  mode,
  onModeChange,
  telemetry,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFullModal, setIsFullModal] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const [sensorLayout, setSensorLayout] = useState<RoomSensorLayout>('LEFT_RIGHT');
  const isSim = getWiFiSimulation();
  const relic = telemetry.relic;

  const cycleMode = () => {
    if (mode === 'HYBRID') onModeChange('WIFI_ONLY');
    else if (mode === 'WIFI_ONLY') onModeChange('CAMERA_ONLY');
    else onModeChange('HYBRID');
  };

  const toggleSimulation = () => {
    setWiFiSimulation(!isSim);
  };

  const toggleSensorLayout = () => {
    setSensorLayout((prev) => (prev === 'LEFT_RIGHT' ? 'FRONT_BACK' : 'LEFT_RIGHT'));
  };

  const handleCalibrate = async () => {
    setCalibrating(true);
    await recalibrateWiFiBaseline();
    setTimeout(() => setCalibrating(false), 1600);
  };

  const handleToggleHumanOnly = () => {
    setHumanOnlyMode(!telemetry.humanOnly);
  };

  const selIds = telemetry.selectedPersonIds || [];

  return (
    <>
      <div className="absolute top-20 left-4 z-40 flex flex-col gap-2 font-mono select-none">
        {/* Quick Mode & Status Bar */}
        <div className="flex items-center gap-2 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-full border border-slate-700 shadow-xl text-xs text-slate-200">
          <button
            onClick={cycleMode}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold transition-all ${
              mode === 'HYBRID'
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md'
                : mode === 'WIFI_ONLY'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md'
                : 'bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow-md'
            }`}
            title="Click to cycle input mode"
          >
            {mode === 'HYBRID' && <Cpu size={14} />}
            {mode === 'WIFI_ONLY' && <Wifi size={14} />}
            {mode === 'CAMERA_ONLY' && <Camera size={14} />}
            <span>{mode.replace('_', ' ')}</span>
          </button>

          {/* ESP32 Relic Live Crystal Pill */}
          <div
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] ${
              relic?.connected
                ? 'bg-amber-950/90 text-amber-200 border-amber-500/70'
                : 'bg-slate-800/80 text-slate-400 border-slate-700'
            }`}
            title="ESP32 Crystal of Midnight Relic (BOOT + Touch1 + Touch2, or Space / A / D)"
          >
            <span>🪄 {relic?.connected ? 'Relic' : 'Keys'}</span>
            <span
              className={`px-1 rounded font-bold ${
                relic?.boot ? 'bg-amber-400 text-slate-950' : 'bg-slate-900/80 text-slate-500'
              }`}
            >
              BOOT
            </span>
            <span
              className={`px-1 rounded font-bold ${
                relic?.touch1 ? 'bg-cyan-400 text-slate-950' : 'bg-slate-900/80 text-slate-500'
              }`}
            >
              T1
            </span>
            <span
              className={`px-1 rounded font-bold ${
                relic?.touch2 ? 'bg-fuchsia-400 text-slate-950' : 'bg-slate-900/80 text-slate-500'
              }`}
            >
              T2
            </span>
          </div>

          {/* WiFi Status & 3D Map Toggle Pill */}
          <button
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md cursor-pointer ${
              telemetry.rejectedObject
                ? 'bg-amber-950 text-amber-300 border border-amber-700'
                : telemetry.connected
                ? telemetry.isSimulated
                  ? 'bg-blue-950 text-blue-300 border border-blue-800'
                  : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                : 'bg-rose-950 text-rose-300 border border-rose-800'
            }`}
            onClick={() => setIsExpanded(!isExpanded)}
            title="Click to toggle 3D Room Map"
          >
            <Radio size={12} className={telemetry.connected ? 'animate-pulse' : ''} />
            <span>
              {telemetry.rejectedObject
                ? 'Object Ignored'
                : telemetry.connected
                ? telemetry.isSimulated
                  ? `Sim (${telemetry.trackedPersons.length}/${telemetry.persons.length}P)`
                  : `ESP32 · ${telemetry.fps} FPS`
                : 'CSI Offline'}
            </span>
            <Box size={11} className="opacity-75" />
          </button>

          {/* Simulation Mode Toggle Button */}
          <button
            onClick={toggleSimulation}
            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
              isSim
                ? 'bg-cyan-600 text-white hover:bg-cyan-500'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
            }`}
            title="Toggle built-in 3-person 3D simulation"
          >
            {isSim ? 'Sim: ON' : 'Sim: OFF'}
          </button>
        </div>

        {/* Expanded Interactive 3D Room Map, Router Button, Calibrate & Live Data Inspector */}
        {isExpanded && mode !== 'CAMERA_ONLY' && (
          <div className="bg-slate-900/95 backdrop-blur-lg border border-slate-700/80 p-3 rounded-xl shadow-2xl text-xs w-80 animate-fade-in">
            <div className="flex justify-between items-center mb-2 pb-1 border-b border-slate-800 text-slate-300">
              <span className="font-bold flex items-center gap-1.5 text-cyan-400">
                <Box size={13} /> 3D Live Map
                {telemetry.ageMs != null && telemetry.connected && (
                  <span className="text-[9px] text-slate-400 font-normal">
                    {Math.round(telemetry.ageMs)}ms
                  </span>
                )}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleToggleHumanOnly}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                    telemetry.humanOnly
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                  title="Filter out non-human mechanical objects (3D printer, fan, vibrations)"
                >
                  {telemetry.rejectedObject ? (
                    <ShieldAlert size={10} className="text-amber-400" />
                  ) : (
                    <ShieldCheck size={10} />
                  )}
                  <span>{telemetry.humanOnly ? 'Human' : 'All'}</span>
                </button>
                <button
                  onClick={() => setIsFullModal(true)}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                  title="Open Full-Room 3D Group Selector"
                >
                  <Maximize2 size={11} />
                </button>
              </div>
            </div>

            {/* Live Data Source Transparency Strip */}
            <div
              className={`mb-2 px-2 py-1.5 rounded-lg border text-[10px] leading-tight ${
                telemetry.sourceType === 'esp32_udp'
                  ? 'bg-emerald-950/50 border-emerald-800/80 text-emerald-200'
                  : telemetry.sourceType === 'simulator'
                  ? 'bg-blue-950/60 border-blue-800/80 text-blue-200'
                  : 'bg-rose-950/50 border-rose-800/80 text-rose-200'
              }`}
            >
              <div className="font-bold flex items-center justify-between">
                <span>DATA: {telemetry.dataSourceLabel}</span>
                <span>{telemetry.calibrated ? '✓ Zeroed' : 'Uncalibrated'}</span>
              </div>
              <div className="text-[9px] opacity-80 mt-0.5 flex flex-wrap justify-between gap-x-2">
                <span>AP: {telemetry.apName || 'TP-LINK_A70C08'}</span>
                <span>RSSI: {telemetry.rssiDbm != null ? `${Math.round(telemetry.rssiDbm)}dBm` : '--'}</span>
                <span>Pkts: {telemetry.packetsReceived}</span>
              </div>
              {telemetry.rawVariance != null && (
                <div className="text-[9px] opacity-75 mt-0.5 flex justify-between">
                  <span>
                    Var: {telemetry.rawVariance.toFixed(4)} / Flr:{' '}
                    {(telemetry.noiseFloor ?? 0).toFixed(4)}
                  </span>
                  <span>
                    HumanBand:{' '}
                    {telemetry.humanBandRatio != null
                      ? `${Math.round(telemetry.humanBandRatio * 100)}%`
                      : '--'}
                  </span>
                </div>
              )}
            </div>

            {/* Prominent Action Row: CALIBRATE + ROUTER PLACEMENT BUTTON */}
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              <button
                onClick={handleCalibrate}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] shadow transition-colors"
                title="Stand still for 2 seconds and click to calibrate your room baseline"
              >
                <RefreshCw size={12} className={calibrating ? 'animate-spin' : ''} />
                <span>{calibrating ? 'Calibrating...' : 'Calibrate'}</span>
              </button>
              <button
                onClick={toggleSensorLayout}
                className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-emerald-900/80 hover:bg-emerald-800 text-emerald-200 border border-emerald-600/70 font-bold text-[11px] transition-colors"
                title="Click to switch Router ↔ ESP32 room placement (Left/Right vs Front/Back)"
              >
                <Router size={12} />
                <span>{sensorLayout === 'LEFT_RIGHT' ? 'AP: L ↔ R' : 'AP: F ↔ B'}</span>
              </button>
            </div>

            {/* Object Rejection Banner */}
            {telemetry.rejectedObject && (
              <div className="mb-2 px-2 py-1 rounded bg-amber-950/90 border border-amber-700/80 text-[10px] text-amber-200">
                🤖 Filtered non-human motion: {telemetry.rejectionReason || 'Mechanical object'}
              </div>
            )}

            {/* Interactive 3D Perspective Map (with clickable Router, ESP32 & Person nodes) */}
            <div className="mb-2">
              <Room3DMap
                persons={telemetry.persons}
                selectedPersonIds={selIds}
                motionEnergy={telemetry.movementScore}
                connected={telemetry.connected}
                apName={telemetry.apName || 'TP-LINK_A70C08'}
                dataSourceLabel={telemetry.dataSourceLabel}
                rssiDbm={telemetry.rssiDbm}
                layout={sensorLayout}
                onTogglePerson={toggleSelectedPersonId}
                onRouterClick={toggleSensorLayout}
                width={290}
                height={170}
              />
            </div>

            {/* Multi-Person Target Lock Selector */}
            <div className="mb-2">
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                <span className="flex items-center gap-1">
                  <Users size={10} /> Select Player(s) in Room
                </span>
                {selIds.length > 0 && (
                  <span className="text-amber-400 flex items-center gap-0.5">
                    <Lock size={9} /> {selIds.map((id) => `P${id}`).join('+')}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setSelectedPersonIds([])}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                    selIds.length === 0
                      ? 'bg-cyan-600/80 text-white border-cyan-400'
                      : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  Auto
                </button>
                {telemetry.persons.map((p) => {
                  const isLocked = selIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => toggleSelectedPersonId(p.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                        isLocked
                          ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {isLocked ? '★ ' : ''}P{p.id}
                    </button>
                  );
                })}
                {telemetry.persons.length > 1 && (
                  <button
                    onClick={() => setSelectedPersonIds(telemetry.persons.map((p) => p.id))}
                    className="px-2 py-0.5 rounded text-[10px] font-bold border bg-slate-800 text-cyan-300 border-slate-700 hover:bg-slate-700"
                    title="Track all detected people simultaneously"
                  >
                    All ({telemetry.persons.length})
                  </button>
                )}
                {telemetry.persons.length === 0 && (
                  <span className="text-[10px] text-slate-500 italic">No persons yet</span>
                )}
              </div>
            </div>

            {/* Live 3D Axis Bars */}
            <div className="grid grid-cols-3 gap-1.5 mb-2 text-[10px]">
              <div className="bg-slate-950/90 rounded p-1.5 border border-slate-800">
                <div className="flex justify-between text-rose-400">
                  <span>X L/R</span>
                  <span>{telemetry.roomX.toFixed(2)}</span>
                </div>
                <div className="h-1 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-rose-400"
                    style={{ width: `${((telemetry.roomX + 1) / 2) * 100}%` }}
                  />
                </div>
              </div>

              <div className="bg-slate-950/90 rounded p-1.5 border border-slate-800">
                <div className="flex justify-between text-emerald-400">
                  <span>Y UP</span>
                  <span>{Math.round(telemetry.roomY * 100)}%</span>
                </div>
                <div className="h-1 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${telemetry.roomY * 100}%` }}
                  />
                </div>
              </div>

              <div className="bg-slate-950/90 rounded p-1.5 border border-slate-800">
                <div className="flex justify-between text-sky-400">
                  <span>Z DEP</span>
                  <span>{Math.round(telemetry.roomZ * 100)}%</span>
                </div>
                <div className="h-1 bg-slate-800 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: `${telemetry.roomZ * 100}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Instant Human Motion Energy Meter */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-slate-400">
                <span className="flex items-center gap-1">
                  <Activity size={10} /> Human Motion
                </span>
                <span>{Math.round(telemetry.movementScore * 100)}%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-amber-400"
                  style={{ width: `${Math.min(100, telemetry.movementScore * 100)}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Full-Room 3D Group Picker Modal */}
      {isFullModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-mono">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl p-5">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-cyan-400 flex items-center gap-2">
                  <Box size={18} /> Full 3D Room · Router & Multi-Person Control
                </h3>
                <p className="text-xs text-slate-400">
                  Source: <span className="text-emerald-300">{telemetry.dataSourceLabel}</span> ·
                  Click Router/ESP32 to flip layout · Click Person(s) to lock
                </p>
              </div>
              <button
                onClick={() => setIsFullModal(false)}
                className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white"
              >
                <X size={18} />
              </button>
            </div>

            <Room3DMap
              persons={telemetry.persons}
              selectedPersonIds={selIds}
              motionEnergy={telemetry.movementScore}
              connected={telemetry.connected}
              apName={telemetry.apName || 'TP-LINK_A70C08'}
              dataSourceLabel={telemetry.dataSourceLabel}
              rssiDbm={telemetry.rssiDbm}
              layout={sensorLayout}
              onTogglePerson={toggleSelectedPersonId}
              onRouterClick={toggleSensorLayout}
              width={640}
              height={360}
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setSelectedPersonIds([])}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    selIds.length === 0
                      ? 'bg-cyan-600 text-white border-cyan-400'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  Auto
                </button>
                {telemetry.persons.map((p) => {
                  const isLocked = selIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => toggleSelectedPersonId(p.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
                        isLocked
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {isLocked && <Lock size={12} />}
                      <span>
                        P{p.id} ({p.position[0].toFixed(1)}, {p.position[1].toFixed(1)},{' '}
                        {p.position[2].toFixed(1)}m)
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={toggleSensorLayout}
                  className="px-3 py-1.5 rounded-lg bg-emerald-900/80 hover:bg-emerald-800 text-xs text-emerald-200 border border-emerald-600/70 flex items-center gap-1.5 font-bold"
                >
                  <Router size={13} />
                  <span>{sensorLayout === 'LEFT_RIGHT' ? 'Router: L ↔ R' : 'Router: F ↔ B'}</span>
                </button>
                <button
                  onClick={handleToggleHumanOnly}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
                    telemetry.humanOnly
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  <ShieldCheck size={13} />
                  <span>{telemetry.humanOnly ? 'Human: ON' : 'Human: OFF'}</span>
                </button>
                <button
                  onClick={handleCalibrate}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs text-white font-bold flex items-center gap-1.5 shadow"
                >
                  <RefreshCw size={12} className={calibrating ? 'animate-spin' : ''} />
                  <span>{calibrating ? 'Calibrating...' : 'Calibrate Baseline'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default WiFiStatusHUD;
