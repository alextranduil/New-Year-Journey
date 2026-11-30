import React, { useState } from 'react';
import { InputMode, WiFiTelemetry } from '../types';
import { setWiFiSimulation, getWiFiSimulation } from '../services/wifiService';
import { Wifi, Radio, Camera, Cpu, Activity, RefreshCw } from 'lucide-react';

interface WiFiStatusHUDProps {
  mode: InputMode;
  onModeChange: (newMode: InputMode) => void;
  telemetry: WiFiTelemetry;
}

export const WiFiStatusHUD: React.FC<WiFiStatusHUDProps> = ({
  mode,
  onModeChange,
  telemetry
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isSim = getWiFiSimulation();

  const cycleMode = () => {
    if (mode === 'HYBRID') onModeChange('WIFI_ONLY');
    else if (mode === 'WIFI_ONLY') onModeChange('CAMERA_ONLY');
    else onModeChange('HYBRID');
  };

  const toggleSimulation = () => {
    setWiFiSimulation(!isSim);
  };

  return (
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

        {/* WiFi Status Pill */}
        <div
          className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md cursor-pointer ${
            telemetry.connected
              ? telemetry.isSimulated
                ? 'bg-blue-950 text-blue-300 border border-blue-800'
                : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
              : 'bg-rose-950 text-rose-300 border border-rose-800'
          }`}
          onClick={() => setIsExpanded(!isExpanded)}
          title="Click to toggle radar details"
        >
          <Radio size={12} className={telemetry.connected ? 'animate-pulse' : ''} />
          <span>
            {telemetry.connected
              ? telemetry.isSimulated
                ? 'CSI Virtual'
                : `${telemetry.persons.length} Person(s) (${telemetry.fps} FPS)`
              : 'CSI Offline'}
          </span>
        </div>

        {/* Simulation Mode Toggle Button */}
        <button
          onClick={toggleSimulation}
          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
            isSim
              ? 'bg-cyan-600 text-white hover:bg-cyan-500'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
          title="Toggle built-in simulated WiFi CSI frames"
        >
          {isSim ? 'Sim: ON' : 'Sim: OFF'}
        </button>
      </div>

      {/* Expanded WiFi Radar & Diagnostics Card */}
      {isExpanded && (
        <div className="bg-slate-900/95 backdrop-blur-lg border border-slate-700/80 p-3 rounded-xl shadow-2xl text-xs w-64 animate-fade-in">
          <div className="flex justify-between items-center mb-2 pb-1 border-b border-slate-800 text-slate-300">
            <span className="font-bold flex items-center gap-1 text-cyan-400">
              <Wifi size={13} /> WiFi 3D Radar
            </span>
            <span className="text-[10px] text-slate-400">{telemetry.channelQuality || 'N/A'}</span>
          </div>

          {/* 2D Room Radar */}
          <div className="relative w-full h-32 bg-slate-950 rounded-lg border border-slate-800 overflow-hidden flex items-center justify-center mb-2">
            {/* Grid Lines */}
            <div className="absolute inset-0 grid grid-cols-4 grid-rows-4 opacity-20 pointer-events-none">
              {Array.from({ length: 16 }).map((_, i) => (
                <div key={i} className="border border-cyan-500" />
              ))}
            </div>

            {/* Room Boundary Labels */}
            <span className="absolute bottom-1 left-2 text-[9px] text-slate-600">Left</span>
            <span className="absolute bottom-1 right-2 text-[9px] text-slate-600">Right</span>
            <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] text-slate-600">Deep (Z)</span>

            {/* Tracked Player Node */}
            <div
              className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-cyan-400 shadow-[0_0_12px_#38bdf8] flex items-center justify-center transition-all duration-100"
              style={{
                left: `${((telemetry.roomX + 1) / 2) * 100}%`,
                top: `${(1 - telemetry.roomZ) * 100}%`
              }}
            >
              <div className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />
            </div>
          </div>

          {/* Motion Energy Meter */}
          <div className="space-y-1 mb-2">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                <Activity size={10} /> Motion Energy (RF Variance)
              </span>
              <span>{Math.round(telemetry.movementScore * 100)}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-150"
                style={{ width: `${Math.min(100, telemetry.movementScore * 100)}%` }}
              />
            </div>
          </div>

          <div className="text-[10px] text-slate-400 flex justify-between">
            <span>Pos X: {telemetry.roomX.toFixed(2)}</span>
            <span>Depth Z: {telemetry.roomZ.toFixed(2)}</span>
            <span>SNR: {telemetry.snrDb ? `${Math.round(telemetry.snrDb)}dB` : 'N/A'}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default WiFiStatusHUD;
