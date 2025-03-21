import { CONFIG } from './config.js';

let detector;
let videoElement;
let canvas;
let ctx;

// Initialize pose detector
export async function initPoseDetection(videoEl, canvasEl) {
  videoElement = videoEl;
  canvas = canvasEl;
  ctx = canvas.getContext('2d');
  
  try {
    // Load the MoveNet model
    const detectorConfig = {
      modelType: poseDetection.SupportedModels.MoveNet,
      enableSmoothing: true,
      trackerType: poseDetection.TrackerType.BoundingBox,
      multiPoseMaxDimension: 256,
      modelConfig: {
        architecture: 'SinglePose.Lightning'
      }
    };
    
    detector = await poseDetection.createDetector(
      poseDetection.SupportedModels.MoveNet,
      detectorConfig
    );
    
    console.log('Pose detector initialized');
    return detector;
  } catch (error) {
    console.error('Failed to initialize pose detector', error);
    throw error;
  }
}

// Start webcam and return the video element
export async function setupWebcam(videoElement) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Browser API navigator.mediaDevices.getUserMedia not available');
  }
  
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480 },
      audio: false
    });
    
    videoElement.srcObject = stream;
    
    return new Promise((resolve) => {
      videoElement.onloadedmetadata = () => {
        // Update canvas dimensions to match video
        if (canvas && videoElement) {  // Check if elements still exist
          canvas.width = videoElement.width;
          canvas.height = videoElement.height;
          resolve(videoElement);
        } else {
          resolve(null);
        }
      };
    });
  } catch (error) {
    console.error('Failed to access webcam', error);
    throw error;
  }
}

// Detect poses in the current video frame
export async function detectPose(videoElement) {
  if (!detector) {
    throw new Error('Pose detector not initialized');
  }
  
  try {
    const poses = await detector.estimatePoses(videoElement);
    return poses.length > 0 ? poses[0] : null;
  } catch (error) {
    console.error('Failed to detect pose', error);
    return null;
  }
}

// Draw pose keypoints and connections on canvas
export function drawPose(pose, canvas, customColors = null) {
  if (!pose || !canvas) return;
  
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  const colors = customColors || {
    bodyColor: CONFIG.avatar.bodyColor,
    jointColor: CONFIG.avatar.jointColor,
    jointRadius: CONFIG.avatar.jointRadius,
    lineWidth: CONFIG.avatar.lineWidth
  };
  
  // Draw the keypoints
  if (pose.keypoints) {
    for (const keypoint of pose.keypoints) {
      if (keypoint.score >= CONFIG.poseDetection.minPartConfidence) {
        const { x, y } = keypoint;
        
        ctx.beginPath();
        ctx.arc(x, y, colors.jointRadius, 0, 2 * Math.PI);
        ctx.fillStyle = colors.jointColor;
        ctx.fill();
      }
    }
  }
  
  // Draw the skeleton
  const adjacentKeyPoints = [
    ['nose', 'left_eye'], ['nose', 'right_eye'],
    ['left_eye', 'left_ear'], ['right_eye', 'right_ear'],
    ['left_shoulder', 'right_shoulder'],
    ['left_shoulder', 'left_elbow'], ['right_shoulder', 'right_elbow'],
    ['left_elbow', 'left_wrist'], ['right_elbow', 'right_wrist'],
    ['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'],
    ['left_hip', 'right_hip'],
    ['left_hip', 'left_knee'], ['right_hip', 'right_knee'],
    ['left_knee', 'left_ankle'], ['right_knee', 'right_ankle']
  ];
  
  // Create a map of keypoint names to indices
  const keypointMap = {};
  pose.keypoints.forEach((keypoint, index) => {
    keypointMap[keypoint.name] = index;
  });
  
  // Draw the skeleton connections
  ctx.strokeStyle = colors.bodyColor;
  ctx.lineWidth = colors.lineWidth;
  
  for (const [first, second] of adjacentKeyPoints) {
    const firstIndex = keypointMap[first];
    const secondIndex = keypointMap[second];
    
    if (firstIndex !== undefined && secondIndex !== undefined) {
      const firstKeypoint = pose.keypoints[firstIndex];
      const secondKeypoint = pose.keypoints[secondIndex];
      
      if (
        firstKeypoint.score >= CONFIG.poseDetection.minPartConfidence &&
        secondKeypoint.score >= CONFIG.poseDetection.minPartConfidence
      ) {
        ctx.beginPath();
        ctx.moveTo(firstKeypoint.x, firstKeypoint.y);
        ctx.lineTo(secondKeypoint.x, secondKeypoint.y);
        ctx.stroke();
      }
    }
  }
}

// Compare two poses and return a similarity score (0-1)
export function comparePoses(pose1, pose2) {
  if (!pose1 || !pose2 || !pose1.keypoints || !pose2.keypoints) {
    return 0;
  }
  
  let totalDistance = 0;
  let count = 0;
  
  // Create maps of keypoint names to their data
  const keypointMap1 = {};
  const keypointMap2 = {};
  
  pose1.keypoints.forEach(keypoint => {
    keypointMap1[keypoint.name] = keypoint;
  });
  
  pose2.keypoints.forEach(keypoint => {
    keypointMap2[keypoint.name] = keypoint;
  });
  
  // Compare distances for each keypoint
  for (const name in keypointMap1) {
    if (keypointMap2[name]) {
      const kp1 = keypointMap1[name];
      const kp2 = keypointMap2[name];
      
      if (
        kp1.score >= CONFIG.poseDetection.minPartConfidence &&
        kp2.score >= CONFIG.poseDetection.minPartConfidence
      ) {
        // Calculate Euclidean distance, normalize by canvas dimensions
        const normalizedDistance = Math.sqrt(
          Math.pow((kp1.x - kp2.x) / canvas.width, 2) +
          Math.pow((kp1.y - kp2.y) / canvas.height, 2)
        );
        
        totalDistance += normalizedDistance;
        count++;
      }
    }
  }
  
  if (count === 0) {
    return 0;
  }
  
  // Convert average distance to similarity score (0-1)
  // Lower distance = higher similarity
  const avgDistance = totalDistance / count;
  const similarity = Math.max(0, 1 - (avgDistance * 5)); // Scale factor for better sensitivity
  
  return similarity;
}