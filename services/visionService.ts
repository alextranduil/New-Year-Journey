import { GestureType, DetectedInput } from '../types';
import {
  FilesetResolver,
  HandLandmarker,
  FaceLandmarker,
  PoseLandmarker,
} from '@mediapipe/tasks-vision';
import { createEmptyRelicState } from './relicService';

let handLandmarker: HandLandmarker | null = null;
let faceLandmarker: FaceLandmarker | null = null;
let poseLandmarker: PoseLandmarker | null = null;
let lastVideoTime = -1;
let initPromise: Promise<void> | null = null;

export const initializeVision = async () => {
  if (handLandmarker && faceLandmarker && poseLandmarker) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm'
      );

      if (!handLandmarker) {
        handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 4, // Supports 2-player 4-hand cooperative traditions
        });
      }

      if (!faceLandmarker) {
        faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'GPU',
          },
          outputFaceBlendshapes: true,
          runningMode: 'VIDEO',
          numFaces: 1,
        });
      }

      if (!poseLandmarker) {
        try {
          poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
              delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            numPoses: 2, // Supports 1-person and 2-person full-body pose/jump traditions
          });
        } catch (poseErr) {
          console.warn('PoseLandmarker optional load failed; continuing with hands + face:', poseErr);
        }
      }

      console.log('Vision models loaded (Hands x4, Face, Full-Body Pose x2)');
    } catch (error) {
      console.error('Failed to load vision models', error);
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
};

// Keep last valid detection so frames between identical video timestamps don't flicker to empty
let lastDetection: DetectedInput | null = null;

export const detectWebcam = (video: HTMLVideoElement): DetectedInput => {
  const empty: DetectedInput = {
    gestures: [GestureType.NONE, GestureType.NONE],
    landmarks: [],
    poses: [],
    headX: 0,
    mouthOpen: false,
    mouthRatio: 0,
    relic: createEmptyRelicState(),
  };

  if ((!handLandmarker && !faceLandmarker && !poseLandmarker) || !video.videoWidth) {
    return empty;
  }

  if (video.currentTime === lastVideoTime && lastDetection) {
    return {
      ...lastDetection,
      relic: createEmptyRelicState(),
    };
  }

  lastVideoTime = video.currentTime;
  const now = performance.now();
  const result: DetectedInput = { ...empty, gestures: [], landmarks: [], poses: [] };

  // 1. Hand Detection (up to 4 hands)
  if (handLandmarker) {
    try {
      const handResults = handLandmarker.detectForVideo(video, now);
      if (handResults.landmarks && handResults.landmarks.length > 0) {
        result.landmarks = handResults.landmarks;
        result.gestures = handResults.landmarks.map((hand: any[]) => classifyHandGesture(hand));
      }
    } catch {
      // ignore occasional timestamp jitter
    }
  }

  // 2. Face Detection (mouth open/close + headX, normalized by face height so distance doesn't break detection!)
  if (faceLandmarker) {
    try {
      const faceResults = faceLandmarker.detectForVideo(video, now);
      if (faceResults.faceLandmarks && faceResults.faceLandmarks.length > 0) {
        const fl = faceResults.faceLandmarks[0];
        result.faceLandmarks = fl;

        const nose = fl[1];
        result.headX = (nose.x - 0.5) * 2;

        // Normalize inner-lip opening (13..14) against face height (forehead 10 .. chin 152)
        // so both close-up laptop webcams AND 2.5m OmniCam work reliably for kids & adults!
        const upperLip = fl[13];
        const lowerLip = fl[14];
        const forehead = fl[10];
        const chin = fl[152];
        const faceH = Math.max(0.06, Math.hypot(chin.x - forehead.x, chin.y - forehead.y));
        const lipGap = Math.hypot(lowerLip.x - upperLip.x, lowerLip.y - upperLip.y);
        const ratio = lipGap / faceH;

        // Also check MediaPipe jawOpen blendshape if available (even more accurate!)
        const jawShape = faceResults.faceBlendshapes?.[0]?.categories?.find(
          (c) => c.categoryName === 'jawOpen'
        );
        const jawScore = jawShape?.score ?? 0;

        result.mouthRatio = Math.max(ratio, jawScore);
        result.mouthOpen = jawScore > 0.28 || ratio > 0.085;
      }
    } catch {
      // ignore occasional timestamp jitter
    }
  }

  // 3. Full-Body Pose Detection (up to 2 bodies)
  if (poseLandmarker) {
    try {
      const poseResults = poseLandmarker.detectForVideo(video, now);
      if (poseResults.landmarks && poseResults.landmarks.length > 0) {
        result.poses = poseResults.landmarks;
      }
    } catch {
      // ignore occasional timestamp jitter
    }
  }

  lastDetection = result;
  return result;
};

// Heuristic hand gesture classifier
const classifyHandGesture = (landmarks: any[]): GestureType => {
  const indexExt = landmarks[8].y < landmarks[6].y;
  const middleExt = landmarks[12].y < landmarks[10].y;
  const ringExt = landmarks[16].y < landmarks[14].y;
  const pinkyExt = landmarks[20].y < landmarks[18].y;
  const thumbExt = Math.abs(landmarks[4].x - landmarks[2].x) > 0.05;

  let extendedCount = 0;
  if (indexExt) extendedCount++;
  if (middleExt) extendedCount++;
  if (ringExt) extendedCount++;
  if (pinkyExt) extendedCount++;

  if (extendedCount === 4 && thumbExt) return GestureType.OPEN_PALM;
  if (extendedCount === 0) return GestureType.CLOSED_FIST;
  if (indexExt && !middleExt && !ringExt && !pinkyExt) return GestureType.POINTING;
  if (indexExt && middleExt && !ringExt && !pinkyExt) return GestureType.VICTORY;
  if (!indexExt && !middleExt && !ringExt && !pinkyExt && thumbExt) return GestureType.THUMB_UP;
  if (indexExt && !middleExt && !ringExt && !pinkyExt && thumbExt) return GestureType.GUN;

  const distIndexThumb = Math.hypot(
    landmarks[8].x - landmarks[4].x,
    landmarks[8].y - landmarks[4].y
  );
  if (distIndexThumb < 0.05 && middleExt && ringExt) return GestureType.OK_SIGN;

  return GestureType.NONE;
};
