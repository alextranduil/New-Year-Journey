import { DetectedInput, GestureType, InputMode, WiFiTelemetry } from '../types';

let previousMovementScore = 0;

/**
 * Fuse Camera and WiFi inputs according to the selected mode
 */
export const fuseSensors = (
  camInput: DetectedInput | null,
  wifiTelemetry: WiFiTelemetry,
  mode: InputMode
): DetectedInput => {
  const isCameraActive = camInput && (camInput.landmarks?.length > 0 || camInput.faceLandmarks);
  const isWiFiActive = wifiTelemetry.connected && (wifiTelemetry.persons.length > 0 || wifiTelemetry.isSimulated);

  // Compute WiFi burst (sudden movement change indicates an intentional action/gesture)
  const movementDelta = Math.max(0, wifiTelemetry.movementScore - previousMovementScore);
  previousMovementScore = wifiTelemetry.movementScore;
  const wifiActionBurst = wifiTelemetry.movementScore > 0.6 || movementDelta > 0.25;

  let effectiveX = 0;
  let effectiveY = 0.5;
  let effectiveZ = 0.5;
  let mouthOpen = false;
  let actionTriggered = false;
  let motionEnergy = 0;
  let gestures: GestureType[] = [GestureType.NONE, GestureType.NONE];
  let rawLandmarks: any = [];
  let faceLandmarks: any = undefined;

  const camHandY =
    camInput?.landmarks && camInput.landmarks.length > 0 && camInput.landmarks[0]?.[8]
      ? Math.max(0, Math.min(1, 1 - camInput.landmarks[0][8].y))
      : undefined;

  switch (mode) {
    case 'WIFI_ONLY': {
      effectiveX = wifiTelemetry.roomX;
      effectiveY = wifiTelemetry.roomY;
      effectiveZ = wifiTelemetry.roomZ;
      motionEnergy = wifiTelemetry.movementScore;
      actionTriggered = wifiActionBurst || wifiTelemetry.roomZ < 0.35;

      // In WiFi-only mode, simulate gestures based on RF dynamics:
      // High motion energy simulates waving/palms; stillness simulates fist
      if (wifiTelemetry.movementScore > 0.5) {
        gestures = [GestureType.OPEN_PALM, GestureType.OPEN_PALM];
      } else if (wifiTelemetry.movementScore > 0.2) {
        gestures = [GestureType.POINTING, GestureType.NONE];
      } else {
        gestures = [GestureType.CLOSED_FIST, GestureType.NONE];
      }

      // Stepping forward into near RF zone (roomZ < 0.35) acts as mouthOpen/reach action
      mouthOpen = wifiTelemetry.roomZ < 0.35 || wifiActionBurst;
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

        // Action trigger based on active gestures
        actionTriggered = gestures.some(g => 
          g === GestureType.POINTING || 
          g === GestureType.CLOSED_FIST || 
          g === GestureType.GUN || 
          g === GestureType.THUMB_UP
        );
        motionEnergy = gestures.some(g => g !== GestureType.NONE) ? 0.7 : 0.1;
      }
      break;
    }

    case 'HYBRID':
    default: {
      // Sensor fusion across full 3D space (X, Y, Z):
      if (isCameraActive && camInput?.headX !== undefined) {
        effectiveX = isWiFiActive
          ? (camInput.headX * 0.6) + (wifiTelemetry.roomX * 0.4)
          : camInput.headX;
      } else if (isWiFiActive) {
        effectiveX = wifiTelemetry.roomX;
      }

      if (camHandY !== undefined) {
        effectiveY = isWiFiActive
          ? (camHandY * 0.65) + (wifiTelemetry.roomY * 0.35)
          : camHandY;
      } else if (isWiFiActive) {
        effectiveY = wifiTelemetry.roomY;
      }

      effectiveZ = isWiFiActive ? wifiTelemetry.roomZ : 0.5;

      // 2. Gestures:
      // High-precision finger gestures from Camera
      if (camInput && camInput.gestures) {
        gestures = camInput.gestures;
        rawLandmarks = camInput.landmarks;
        faceLandmarks = camInput.faceLandmarks;
      }

      // 3. Mouth / Action:
      // Triggered if camera sees mouth open OR if player does a rapid WiFi physical movement
      mouthOpen = (camInput?.mouthOpen ?? false) || (isWiFiActive && wifiTelemetry.roomZ < 0.35);

      const hasCameraAction = gestures.some(g => 
        g === GestureType.POINTING || 
        g === GestureType.CLOSED_FIST || 
        g === GestureType.GUN || 
        g === GestureType.THUMB_UP
      );
      actionTriggered = hasCameraAction || (isWiFiActive && (wifiActionBurst || wifiTelemetry.roomZ < 0.35));

      // 4. Motion Energy:
      // Boosted by WiFi Doppler shift & RF variance
      const camEnergy = hasCameraAction ? 0.5 : 0.1;
      const wifiEnergy = isWiFiActive ? wifiTelemetry.movementScore : 0;
      motionEnergy = Math.min(1.0, camEnergy + wifiEnergy);
      break;
    }
  }

  return {
    gestures,
    landmarks: rawLandmarks,
    faceLandmarks,
    headX: effectiveX,
    mouthOpen,
    wifi: wifiTelemetry,
    activeMode: mode,
    effectiveX,
    effectiveY,
    effectiveZ,
    actionTriggered,
    motionEnergy
  };
};
