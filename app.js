import { initializeConnection, updateUserPose, updateLobbyStatus, updateRecordingStatus, updatePlayingStatus, subscribeToPresenceUpdates } from './socket.js';
import { initPoseDetection, setupWebcam, detectPose } from './poseDetection.js';
import { initLobbyScene, draw2DLobbyAvatars } from './avatarRenderer.js';
import { initRecordingScreen, resetRecordingScreen } from './recordDance.js';
import { initPlayScreen } from './playDance.js';
import { initGalleryScreen } from './gallery.js';

// Global variables
let isRunning = false;
let currentScreen = 'lobby';
let poseDetectionInterval;
let webcamInitialized = false;

// Initialize the application
async function init() {
  try {
    // Initialize WebSocket connection
    const room = await initializeConnection();
    window.room = room;
    
    // Set up UI event listeners
    setupEventListeners();
    
    // Set up screen transitions
    setupScreenTransitions();
    
    // Initialize lobby scene
    initLobbyScene(document.getElementById('dancers-container'));
    
    // Subscribe to presence updates for lobby visualization
    subscribeToPresenceUpdates(() => {
      if (currentScreen === 'lobby') {
        draw2DLobbyAvatars(document.getElementById('dancers-container'));
      }
    });
    
    // Start the app
    startApp();
    
  } catch (error) {
    console.error('Failed to initialize app', error);
    alert('Failed to initialize app: ' + error.message);
  }
}

// Set up event listeners for buttons
function setupEventListeners() {
  // Lobby buttons
  document.getElementById('join-dance-btn').addEventListener('click', () => {
    showScreen('lobby');
  });
  
  document.getElementById('record-dance-btn').addEventListener('click', () => {
    showScreen('record-screen');
  });
  
  document.getElementById('gallery-btn').addEventListener('click', () => {
    showScreen('gallery-screen');
    initGalleryScreen();
  });
  
  // Back buttons
  document.getElementById('back-to-lobby-from-record').addEventListener('click', () => {
    showScreen('lobby');
  });
  
  document.getElementById('back-to-lobby-from-gallery').addEventListener('click', () => {
    showScreen('lobby');
  });
  
  document.getElementById('back-to-lobby-from-score').addEventListener('click', () => {
    showScreen('lobby');
  });
}

// Set up screen transitions
function setupScreenTransitions() {
  const screens = {
    'lobby': {
      onEnter: async () => {
        currentScreen = 'lobby';
        updateLobbyStatus(true);
        updateRecordingStatus(false);
        updatePlayingStatus(false);
      },
      onLeave: () => {
        updateLobbyStatus(false);
      }
    },
    'record-screen': {
      onEnter: async () => {
        currentScreen = 'record-screen';
        updateLobbyStatus(false);
        updateRecordingStatus(false);
        updatePlayingStatus(false);
        
        // Initialize webcam if not already done
        if (!webcamInitialized) {
          await initializeWebcam();
        }
        
        // Initialize recording screen
        initRecordingScreen(
          document.getElementById('webcam'),
          document.getElementById('pose-canvas'),
          document.getElementById('record-audio-player')
        );
      },
      onLeave: () => {
        resetRecordingScreen();
      }
    },
    'play-screen': {
      onEnter: async () => {
        currentScreen = 'play-screen';
        updateLobbyStatus(false);
        updateRecordingStatus(false);
        
        // Initialize webcam if not already done
        if (!webcamInitialized) {
          await initializeWebcam();
        }
        
        // Initialize play screen
        initPlayScreen(
          document.getElementById('player-webcam'),
          document.getElementById('player-pose-canvas'),
          document.getElementById('reference-pose-canvas'),
          document.getElementById('play-audio-player')
        );
      },
      onLeave: () => {
        updatePlayingStatus(false);
      }
    },
    'gallery-screen': {
      onEnter: () => {
        currentScreen = 'gallery-screen';
        updateLobbyStatus(false);
        updateRecordingStatus(false);
        updatePlayingStatus(false);
      },
      onLeave: () => {}
    },
    'score-screen': {
      onEnter: () => {
        currentScreen = 'score-screen';
        updateLobbyStatus(false);
        updateRecordingStatus(false);
        updatePlayingStatus(false);
      },
      onLeave: () => {}
    }
  };
  
  // Function to show a specific screen
  window.showScreen = function(screenId) {
    // Call onLeave for current screen
    const currentScreenObj = screens[currentScreen];
    if (currentScreenObj && currentScreenObj.onLeave) {
      currentScreenObj.onLeave();
    }
    
    // Hide all screens
    document.querySelectorAll('.screen').forEach(screen => {
      screen.classList.remove('active');
    });
    
    // Show the target screen
    document.getElementById(screenId).classList.add('active');
    
    // Call onEnter for new screen
    const newScreenObj = screens[screenId];
    if (newScreenObj && newScreenObj.onEnter) {
      newScreenObj.onEnter();
    }
  };
}

// Initialize webcam and pose detection
async function initializeWebcam() {
  try {
    // Set up webcam
    const video = document.getElementById('webcam');
    if (!video) throw new Error('Webcam element not found');
    
    await setupWebcam(video);
    
    // Clone webcam stream to player webcam
    const playerVideo = document.getElementById('player-webcam');
    if (playerVideo && video.srcObject) {
      playerVideo.srcObject = video.srcObject;
    }
    
    // Initialize pose detection
    await initPoseDetection(
      video,
      document.getElementById('pose-canvas')
    );
    
    webcamInitialized = true;
  } catch (error) {
    console.error('Failed to initialize webcam', error);
    alert('Failed to access webcam: ' + error.message);
    throw error;
  }
}

// Start the continuous pose detection
function startApp() {
  if (isRunning) return;
  isRunning = true;
  
  // Start continuous pose detection
  poseDetectionInterval = setInterval(async () => {
    if (webcamInitialized) {
      // Only detect pose if we're in a screen that needs it
      if (['lobby', 'record-screen', 'play-screen'].includes(currentScreen)) {
        const pose = await detectPose(document.getElementById('webcam'));
        
        if (pose) {
          // Update user's pose data
          updateUserPose(pose);
        }
      }
    }
  }, 100); // 10 times per second
}

// Initialize when the DOM is ready
window.addEventListener('DOMContentLoaded', init);

// Expose functions to window for debugging
window.app = {
  showScreen
};