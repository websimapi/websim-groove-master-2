export const CONFIG = {
  // Pose detection settings
  poseDetection: {
    modelType: 'MoveNet',
    minPoseConfidence: 0.3,
    minPartConfidence: 0.5,
    scoreThreshold: 0.6,
    maxPoses: 1
  },
  
  // Match scoring settings
  scoring: {
    matchThreshold: 0.7, // Minimum similarity for a good match
    perfectMatchScore: 100, // Score for a perfect match
    poseComparisonInterval: 100, // Compare poses every X ms
  },
  
  // Avatar rendering settings
  avatar: {
    bodyColor: '#7b2cbf',
    jointColor: '#e0aaff',
    jointRadius: 5,
    lineWidth: 3
  },
  
  // Leaderboard settings
  leaderboard: {
    maxEntries: 10
  },
  
  // Recording settings
  recording: {
    frameRate: 10 // Capture pose data X times per second
  }
};

