import { DetectedInput, GestureType, InputMode, RelicState, TrackedPlayerPoint, WiFiTelemetry } from '../types';
import { getMergedRelicState } from './wifiService';

let previousMovementScore = 0;
let lastActionTriggerMs = 0;
let lastRelicTapCount = -1;
let lastRelicDoubleCount = -1;

/**
 * Real-Time Sensor Fusion with ESP32 Relic Controller (BOOT + Touch1 + Touch2),
 * Human-Only CSI Gate, Freshness Check, and Multi-Person Support.
 */
export const fuseSensors = (
  camInput: DetectedInput | null,
  wifiTelemetry: WiFiTelemetry,
  mode: InputMode
): DetectedInput => {
  const now = Date.now();
  const mergedRelic = getMergedRelicState(wifiTelemetry.relic);
  if (lastRelicTapCount < 0) lastRelicTapCount = mergedRelic.tapCount;
  if (lastRelicDoubleCount < 0) lastRelicDoubleCount = mergedRelic.doubleCount;

  const bootTap = mergedRelic.tapCount > lastRelicTapCount;
  const bootDouble = mergedRelic.doubleCount > lastRelicDoubleCount;
  lastRelicTapCount = mergedRelic.tapCount;
  lastRelicDoubleCount = mergedRelic.doubleCount;

  const relic: RelicState = {
    ...mergedRelic,
    bootTap,
    bootDouble,
  };

  const isCameraActive = Boolean(camInput && (camInput.landmarks?.length > 0 || camInput.faceLandmarks));
  const isFreshWiFi =
    wifiTelemetry.isSimulated || (now - wifiTelemetry.lastUpdated < 350 && (wifiTelemetry.ageMs ?? 0) < 350);
  const isHumanValid = !wifiTelemetry.humanOnly || (!wifiTelemetry.rejectedObject && wifiTelemetry.isHuman);
  const isWiFiActive =
    wifiTelemetry.connected &&
    isFreshWiFi &&
    (wifiTelemetry.trackedPersons.length > 0 || wifiTelemetry.isSimulated);

  // Instant human-verified motion (zero if stale or mechanical object!)
  const liveWiFiMotion = isWiFiActive && isHumanValid ? wifiTelemetry.movementScore : 0;

  // Real-time rising-edge burst detection (prevents old actions from repeating forever)
  const movementDelta = Math.max(0, liveWiFiMotion - previousMovementScore);
  previousMovementScore = liveWiFiMotion;
  const cooldownReady = now - lastActionTriggerMs > 160;
  const wifiActionBurst =
    isWiFiActive &&
    isHumanValid &&
    cooldownReady &&
    (movementDelta > 0.18 || liveWiFiMotion > 0.62);

  if (wifiActionBurst) {
    lastActionTriggerMs = now;
  }

  let effectiveX = 0;
  let effectiveY = 0.5;
  let effectiveZ = 0.5;
  let mouthOpen = false;
  let actionTriggered = false;
  let motionEnergy = 0;
  let gestures: GestureType[] = [GestureType.NONE, GestureType.NONE];
  let rawLandmarks: any = [];
  let faceLandmarks: any = undefined;
  let trackedPlayers: TrackedPlayerPoint[] = [];

  const camHandY =
    camInput?.landmarks && camInput.landmarks.length > 0 && camInput.landmarks[0]?.[8]
      ? Math.max(0, Math.min(1, 1 - camInput.landmarks[0][8].y))
      : undefined;

  const buildWiFiPlayers = (): TrackedPlayerPoint[] => {
    if (!isWiFiActive) return [];
    return wifiTelemetry.trackedPersons.map((p) => {
      const pHumanOk = !wifiTelemetry.humanOnly || (!p.rejectedObject && p.isHuman !== false);
      const pMotion = pHumanOk ? (p.motion ?? liveWiFiMotion) : 0;
      const pZ = p.roomZ ?? 0.5;
      return {
        id: p.id,
        x: p.roomX ?? 0,
        y: p.roomY ?? 0.5,
        z: pZ,
        motion: pMotion,
        action: pHumanOk && (pMotion > 0.55 || pZ < 0.34),
      };
    });
  };

  switch (mode) {
    case 'WIFI_ONLY': {
      effectiveX = wifiTelemetry.roomX;
      effectiveY = wifiTelemetry.roomY;
      effectiveZ = wifiTelemetry.roomZ;
      motionEnergy = liveWiFiMotion;
      actionTriggered = wifiActionBurst || (isWiFiActive && isHumanValid && wifiTelemetry.roomZ < 0.34);
      trackedPlayers = buildWiFiPlayers();

      if (liveWiFiMotion > 0.48) {
        gestures = [GestureType.OPEN_PALM, GestureType.OPEN_PALM];
      } else if (liveWiFiMotion > 0.18) {
        gestures = [GestureType.POINTING, GestureType.NONE];
      } else {
        gestures = [GestureType.CLOSED_FIST, GestureType.NONE];
      }

      mouthOpen = isWiFiActive && isHumanValid && (wifiTelemetry.roomZ < 0.35 || wifiActionBurst);
      break;
    }

    case 'CAMERA_ONLY': {
      if (camInput) {
        effectiveX = camInput.headX ?? 0;
        effectiveY = camHandY ?? 0.5;
        effectiveZ = 0.5;
        mouthOpen = !!camInput.mouthOpen;
        gestures = camInput.gestures || [GestureType.NONE, GestureType.NONE];
        rawLandmarks = camInput.landmarks || [];
        faceLandmarks = camInput.faceLandmarks;

        actionTriggered = gestures.some(
          (g) =>
            g === GestureType.POINTING ||
            g === GestureType.CLOSED_FIST ||
            g === GestureType.GUN ||
            g === GestureType.THUMB_UP
        );
        motionEnergy = gestures.some((g) => g !== GestureType.NONE) ? 0.7 : 0.1;
      }
      break;
    }

    case 'HYBRID':
    default: {
      if (isCameraActive && camInput?.headX !== undefined) {
        effectiveX = isWiFiActive
          ? camInput.headX * 0.6 + wifiTelemetry.roomX * 0.4
          : camInput.headX;
      } else if (isWiFiActive) {
        effectiveX = wifiTelemetry.roomX;
      }

      if (camHandY !== undefined) {
        effectiveY = isWiFiActive ? camHandY * 0.65 + wifiTelemetry.roomY * 0.35 : camHandY;
      } else if (isWiFiActive) {
        effectiveY = wifiTelemetry.roomY;
      }

      effectiveZ = isWiFiActive ? wifiTelemetry.roomZ : 0.5;
      trackedPlayers = buildWiFiPlayers();

      if (camInput && camInput.gestures) {
        gestures = camInput.gestures;
        rawLandmarks = camInput.landmarks;
        faceLandmarks = camInput.faceLandmarks;
      }

      mouthOpen =
        (camInput?.mouthOpen ?? false) || (isWiFiActive && isHumanValid && wifiTelemetry.roomZ < 0.34);

      const hasCameraAction = gestures.some(
        (g) =>
          g === GestureType.POINTING ||
          g === GestureType.CLOSED_FIST ||
          g === GestureType.GUN ||
          g === GestureType.THUMB_UP
      );
      actionTriggered =
        hasCameraAction ||
        (isWiFiActive && isHumanValid && (wifiActionBurst || wifiTelemetry.roomZ < 0.34));

      const camEnergy = hasCameraAction ? 0.5 : 0.0;
      motionEnergy = Math.min(1.0, camEnergy + liveWiFiMotion);
      break;
    }
  }

  // ESP32 Relic BOOT button always boosts instant action & motion
  if (relic.boot || relic.bootTap || relic.touch2) {
    actionTriggered = true;
  }
  if (relic.bootTap) {
    motionEnergy = Math.max(motionEnergy, 0.85);
  }

  return {
    gestures,
    landmarks: rawLandmarks,
    faceLandmarks,
    headX: effectiveX,
    mouthOpen: mouthOpen || relic.boot,
    wifi: wifiTelemetry,
    relic,
    activeMode: mode,
    effectiveX,
    effectiveY,
    effectiveZ,
    trackedPlayers,
    actionTriggered,
    motionEnergy,
  };
};
