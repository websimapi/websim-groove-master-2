import { CONFIG } from './config.js';
import { detectPose, drawPose } from './poseDetection.js';
import { updateRecordingStatus, saveDance } from './socket.js';

let videoElement;
let canvasElement;
let audioElement;
let recordingInterval;
let recordingStartTime;
let poseFrames = [];
let songData = {
  title: '',
  artist: '',
  audioUrl: '',
  duration: 0
};

// Initialize the recording screen
export function initRecordingScreen(video, canvas, audio) {
  videoElement = video;
  canvasElement = canvas;
  audioElement = audio;
  
  // Set up file input change handler
  const songFileInput = document.getElementById('song-file');
  songFileInput.addEventListener('change', handleSongFileSelect);
  
  // Set up form input change handlers
  const songTitleInput = document.getElementById('song-title');
  const songArtistInput = document.getElementById('song-artist');
  
  songTitleInput.addEventListener('input', () => {
    songData.title = songTitleInput.value;
    updateStartButtonState();
  });
  
  songArtistInput.addEventListener('input', () => {
    songData.artist = songArtistInput.value;
    updateStartButtonState();
  });
  
  // Set up recording control buttons
  const startRecordingBtn = document.getElementById('start-recording-btn');
  const stopRecordingBtn = document.getElementById('stop-recording-btn');
  
  startRecordingBtn.addEventListener('click', startRecording);
  stopRecordingBtn.addEventListener('click', stopRecording);
  
  // Disable start button initially
  startRecordingBtn.disabled = true;
}

// Handle song file selection
function handleSongFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  // Create object URL for the audio file
  const audioUrl = URL.createObjectURL(file);
  audioElement.src = audioUrl;
  songData.audioUrl = audioUrl;
  
  // Get audio metadata (duration) when loaded
  audioElement.onloadedmetadata = () => {
    if (audioElement) {  
      songData.duration = audioElement.duration;
      updateStartButtonState();
    }
  };
  
  // Update file info in the UI
  const fileName = file.name.replace(/\.[^/.]+$/, ""); // Remove extension
  if (!document.getElementById('song-title').value) {
    document.getElementById('song-title').value = fileName;
    songData.title = fileName;
  }
  
  updateStartButtonState();
}

// Update the state of the start recording button
function updateStartButtonState() {
  const startRecordingBtn = document.getElementById('start-recording-btn');
  const isValid = songData.audioUrl && songData.title && songData.title.trim() !== '';
  
  startRecordingBtn.disabled = !isValid;
}

// Start recording dance moves
function startRecording() {
  // Clear any previous recording data
  poseFrames = [];
  recordingStartTime = Date.now();
  
  // Play the audio
  audioElement.currentTime = 0;
  audioElement.play();
  
  // Update UI
  document.getElementById('start-recording-btn').disabled = true;
  document.getElementById('stop-recording-btn').disabled = false;
  document.getElementById('song-file').disabled = true;
  document.getElementById('song-title').disabled = true;
  document.getElementById('song-artist').disabled = true;
  
  // Update recording status
  updateRecordingStatus(true);
  
  // Set up recording interval to capture poses
  recordingInterval = setInterval(async () => {
    const timestamp = Date.now() - recordingStartTime;
    const timeInSeconds = timestamp / 1000;
    
    // Check if song has ended
    if (timeInSeconds >= songData.duration) {
      stopRecording();
      return;
    }
    
    // Detect pose
    const pose = await detectPose(videoElement);
    
    // If pose detected, add to frames
    if (pose) {
      poseFrames.push({
        timestamp: timeInSeconds,
        pose: pose
      });
      
      // Draw pose
      drawPose(pose, canvasElement);
    }
  }, 1000 / CONFIG.recording.frameRate);
}

// Stop recording dance moves
async function stopRecording() {
  clearInterval(recordingInterval);
  
  // Pause audio
  audioElement.pause();
  
  // Update UI
  document.getElementById('start-recording-btn').disabled = false;
  document.getElementById('stop-recording-btn').disabled = true;
  document.getElementById('song-file').disabled = false;
  document.getElementById('song-title').disabled = false;
  document.getElementById('song-artist').disabled = false;
  
  // Update recording status
  updateRecordingStatus(false);
  
  // Save the recorded dance if we have frames
  if (poseFrames.length > 0) {
    try {
      await saveDance(songData, poseFrames);
      alert('Dance saved successfully!');
      
      // Reset form
      document.getElementById('song-file').value = '';
      document.getElementById('song-title').value = '';
      document.getElementById('song-artist').value = '';
      audioElement.src = '';
      songData = {
        title: '',
        artist: '',
        audioUrl: '',
        duration: 0
      };
      
      updateStartButtonState();
    } catch (error) {
      console.error('Failed to save dance', error);
      alert('Failed to save dance: ' + error.message);
    }
  } else {
    alert('No dance moves recorded. Try again.');
  }
}

// Reset recording screen
export function resetRecordingScreen() {
  if (recordingInterval) {
    clearInterval(recordingInterval);
  }
  
  audioElement.pause();
  audioElement.src = '';
  
  document.getElementById('start-recording-btn').disabled = true;
  document.getElementById('stop-recording-btn').disabled = true;
  document.getElementById('song-file').disabled = false;
  document.getElementById('song-title').disabled = false;
  document.getElementById('song-artist').disabled = false;
  
  document.getElementById('song-file').value = '';
  document.getElementById('song-title').value = '';
  document.getElementById('song-artist').value = '';
  
  songData = {
    title: '',
    artist: '',
    audioUrl: '',
    duration: 0
  };
  
  poseFrames = [];
  updateRecordingStatus(false);
}