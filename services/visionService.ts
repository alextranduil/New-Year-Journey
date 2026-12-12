import { GestureType, DetectedInput } from '../types';
import { FilesetResolver, HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';

let handLandmarker: HandLandmarker | null = null;
let faceLandmarker: FaceLandmarker | null = null;
let lastVideoTime = -1;

export const initializeVision = async () => {
  if (handLandmarker && faceLandmarker) return;

  try {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm"
    );

    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
        delegate: "GPU"
      },
      runningMode: "VIDEO",
      numHands: 2
    });

    faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
        delegate: "GPU"
      },
      outputFaceBlendshapes: true,
      runningMode: "VIDEO",
      numFaces: 1
    });

    console.log("Vision models loaded");
  } catch (error) {
    console.error("Failed to load vision models", error);
  }
};

export const detectWebcam = (video: HTMLVideoElement): DetectedInput => {
  const result: DetectedInput = {
    gestures: [GestureType.NONE, GestureType.NONE],
    landmarks: [],
    headX: 0,
    mouthOpen: false,
    activeMode: 'CAMERA_ONLY',
    effectiveX: 0,
    effectiveY: 0.5,
    effectiveZ: 0.5,
    trackedPlayers: [],
    actionTriggered: false,
    motionEnergy: 0,
  };

  if (!handLandmarker || !faceLandmarker || !video.videoWidth) return result;

  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    
    // Hand Detection
    const handResults = handLandmarker.detectForVideo(video, performance.now());
    if (handResults.landmarks) {
      result.landmarks = handResults.landmarks;
      // Heuristic Gesture Recognition
      handResults.landmarks.forEach((hand: any[], index: number) => {
        if (index < 2) {
            result.gestures[index] = classifyHandGesture(hand);
        }
      });
    }

    // Face Detection
    const faceResults = faceLandmarker.detectForVideo(video, performance.now());
    if (faceResults.faceLandmarks && faceResults.faceLandmarks.length > 0) {
      result.faceLandmarks = faceResults.faceLandmarks[0];
      
      // Calculate Head X (Center of face relative to frame)
      // Nose tip is index 1
      const nose = result.faceLandmarks[1];
      // Map 0..1 to -1..1
      result.headX = (nose.x - 0.5) * 2; 

      // Mouth Open Detection
      // Upper lip bottom: 13, Lower lip top: 14
      const upperLip = result.faceLandmarks[13];
      const lowerLip = result.faceLandmarks[14];
      const mouthDist = Math.abs(upperLip.y - lowerLip.y);
      result.mouthOpen = mouthDist > 0.05; // Threshold
    }
  }

  return result;
};

// Simple heuristic classifier
const classifyHandGesture = (landmarks: any[]): GestureType => {
  // Landmarks: 0=wrist, 4=thumb_tip, 8=index_tip, 12=middle_tip, 16=ring_tip, 20=pinky_tip
  // Calculate if fingers are extended
  const isExtended = (tipId: number, pipId: number) => landmarks[tipId].y < landmarks[pipId].y;
  
  // Note: Y coordinates are inverted in screen space usually, but Mediapipe is normalized 0-1 (0 is top).
  // So smaller y is higher.
  
  const indexExt = landmarks[8].y < landmarks[6].y;
  const middleExt = landmarks[12].y < landmarks[10].y;
  const ringExt = landmarks[16].y < landmarks[14].y;
  const pinkyExt = landmarks[20].y < landmarks[18].y;
  // Thumb is trickier, compare x distance to index base or just generic extension
  const thumbExt = Math.abs(landmarks[4].x - landmarks[2].x) > 0.05; 

  let extendedCount = 0;
  if(indexExt) extendedCount++;
  if(middleExt) extendedCount++;
  if(ringExt) extendedCount++;
  if(pinkyExt) extendedCount++;

  if (extendedCount === 4 && thumbExt) return GestureType.OPEN_PALM;
  if (extendedCount === 0) return GestureType.CLOSED_FIST;
  if (indexExt && !middleExt && !ringExt && !pinkyExt) return GestureType.POINTING;
  if (indexExt && middleExt && !ringExt && !pinkyExt) return GestureType.VICTORY;
  if (!indexExt && !middleExt && !ringExt && !pinkyExt && thumbExt) return GestureType.THUMB_UP;
  if (indexExt && !middleExt && !ringExt && !pinkyExt && thumbExt) return GestureType.GUN; // Pointing + Thumb
  
  // OK Sign: Index and Thumb tips close, others extended
  const distIndexThumb = Math.hypot(landmarks[8].x - landmarks[4].x, landmarks[8].y - landmarks[4].y);
  if (distIndexThumb < 0.05 && middleExt && ringExt) return GestureType.OK_SIGN;

  return GestureType.NONE;
};