import React from 'react';
import { RelicState } from '../types';
import { Camera, RefreshCw, Wifi, WifiOff } from 'lucide-react';

interface RelicStatusBarProps {
  relic: RelicState;
  cameras: MediaDeviceInfo[];
  selectedCameraId: string;
  onSelectCamera: (deviceId: string) => void;
  onRefreshCameras?: () => void;
}

export const RelicStatusBar: React.FC<RelicStatusBarProps> = ({
  relic,
  cameras,
  selectedCameraId,
  onSelectCamera,
  onRefreshCameras,
}) => {
  return (
    <div className="absolute top-20 left-4 z-40 flex flex-wrap items-center gap-2 font-mono select-none">
      {/* Simple ESP32 Connected / Disconnected Indicator */}
      <div
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur-md shadow-lg text-xs font-bold ${
          relic.connected
            ? 'bg-emerald-950/90 border-emerald-500/70 text-emerald-200'
            : 'bg-slate-900/90 border-slate-700 text-slate-400'
        }`}
        title={
          relic.connected
            ? `ESP32 Relic Connected (${relic.senderIp || 'Wi-Fi'})`
            : 'ESP32 Disconnected — run npm run relic:server or use Keyboard (Space / A / D)'
        }
      >
        {relic.connected ? (
          <Wifi size={14} className="text-emerald-400" />
        ) : (
          <WifiOff size={14} className="text-slate-500" />
        )}
        <span>{relic.connected ? 'ESP32 Connected' : 'ESP32 Disconnected'}</span>

        {relic.connected && (
          <div className="flex items-center gap-1 ml-1">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] ${
                relic.boot ? 'bg-amber-400 text-slate-950' : 'bg-slate-900/80 text-slate-400'
              }`}
            >
              BOOT
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] ${
                relic.touch1 ? 'bg-cyan-400 text-slate-950' : 'bg-slate-900/80 text-slate-400'
              }`}
            >
              T1
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] ${
                relic.touch2 ? 'bg-fuchsia-400 text-slate-950' : 'bg-slate-900/80 text-slate-400'
              }`}
            >
              T2
            </span>
          </div>
        )}
      </div>

      {/* Camera Device Selector */}
      {(cameras.length > 0 || onRefreshCameras) && (
        <div className="flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md px-2.5 py-1 rounded-full border border-slate-700 shadow-lg text-xs text-slate-200">
          <Camera size={13} className="text-amber-400 shrink-0" />
          {cameras.length > 0 ? (
            <select
              value={selectedCameraId}
              onChange={(e) => onSelectCamera(e.target.value)}
              aria-label="Select camera device"
              className="bg-transparent text-xs text-slate-100 outline-none cursor-pointer max-w-[190px] truncate"
            >
              {cameras.map((cam, idx) => (
                <option key={cam.deviceId} value={cam.deviceId} className="bg-slate-900 text-white">
                  {cam.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-slate-400 text-xs">No camera</span>
          )}
          {onRefreshCameras && (
            <button
              type="button"
              onClick={onRefreshCameras}
              title="Rescan cameras"
              className="p-0.5 text-amber-300 hover:text-amber-200 transition-colors"
            >
              <RefreshCw size={12} />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default RelicStatusBar;
