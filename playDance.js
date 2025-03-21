import { CONFIG } from './config.js';
import { detectPose, drawPose, comparePoses } from './poseDetection.js';
import { updatePlayingStatus, getDanceById, saveScore } from './socket.js';

let videoElement;
let playerCanvasElement;
let referenceCanvasElement;
let audioElement;
let currentDance;
let playInterval;
let gameStartTime;
let currentFrame = 0;
let totalScore = 0;
let totalMatches = 0;
let isGameActive = false;

// Initialize the play screen
export function initPlayScreen(video, playerCanvas, referenceCanvas, audio) {
  videoElement = video;
  playerCanvasElement = playerCanvas;
  referenceCanvasElement = referenceCanvas;
  audioElement = audio;
  
  // Set up quit button
  const quitDanceBtn = document.getElementById('quit-dance-btn');
  quitDanceBtn.addEventListener('click', quitDance);
}

// Start playing a dance
export async function startDance(danceId) {
  try {
    // Get the dance data
    currentDance = await getDanceById(danceId);
    
    if (!currentDance) {
      throw new Error('Dance not found');
    }
    
    // Parse pose frames
    currentDance.poseFrames = JSON.parse(currentDance.poseFrames);
    
    // Update UI
    document.getElementById('current-song-title').textContent = `Playing: ${currentDance.title} by ${currentDance.artist}`;
    
    // Set up audio
    audioElement.src = currentDance.audioUrl;
    
    // Reset game state
    resetGameState();
    
    // Update playing status
    updatePlayingStatus(true, danceId);
    
    // Start the game
    isGameActive = true;
    
    // Play audio and start game loop
    audioElement.currentTime = 0;
    audioElement.play();
    
    gameStartTime = Date.now();
    
    // Start game loop
    playInterval = setInterval(gameLoop, CONFIG.scoring.poseComparisonInterval);
    
    // Handle audio ended
    audioElement.onended = () => {
      endDance();
    };
  } catch (error) {
    console.error('Failed to start dance', error);
    alert('Failed to start dance: ' + error.message);
    quitDance();
  }
}

// Game loop
async function gameLoop() {
  if (!isGameActive) return;
  
  const currentTime = (Date.now() - gameStartTime) / 1000;
  
  // Find the closest reference frame to the current time
  const closestFrame = findClosestFrame(currentTime);
  
  if (closestFrame) {
    // Draw reference pose
    drawPose(closestFrame.pose, referenceCanvasElement);
    
    // Detect player's current pose
    const playerPose = await detectPose(videoElement);
    
    if (playerPose) {
      // Draw player pose
      drawPose(playerPose, playerCanvasElement);
      
      // Compare poses and update score
      const similarity = comparePoses(playerPose, closestFrame.pose);
      totalMatches++;
      
      // Calculate score for this frame
      const frameScore = Math.floor(similarity * CONFIG.scoring.perfectMatchScore);
      totalScore += frameScore;
      
      // Update UI
      document.getElementById('current-score').textContent = `Score: ${totalScore}`;
      document.getElementById('match-quality').textContent = `Match: ${Math.floor(similarity * 100)}%`;
      
      // Visual feedback on match quality
      if (similarity >= CONFIG.scoring.matchThreshold) {
        playerCanvasElement.style.border = '3px solid #4caf50';
      } else {
        playerCanvasElement.style.border = '3px solid #f44336';
      }
    }
  }
  
  // Check if song has ended
  if (currentTime >= currentDance.duration) {
    endDance();
  }
}

// Find the closest reference frame to the current time
function findClosestFrame(currentTime) {
  if (!currentDance || !currentDance.poseFrames || currentDance.poseFrames.length === 0) {
    return null;
  }
  
  let closestFrame = currentDance.poseFrames[0];
  let minTimeDiff = Math.abs(currentTime - closestFrame.timestamp);
  
  for (let i = 1; i < currentDance.poseFrames.length; i++) {
    const frame = currentDance.poseFrames[i];
    const timeDiff = Math.abs(currentTime - frame.timestamp);
    
    if (timeDiff < minTimeDiff) {
      minTimeDiff = timeDiff;
      closestFrame = frame;
      currentFrame = i;
    }
  }
  
  return closestFrame;
}

// End the dance and show score
async function endDance() {
  clearInterval(playInterval);
  isGameActive = false;
  audioElement.pause();
  
  // Calculate final score
  const finalScore = Math.floor(totalScore / (totalMatches || 1));
  
  // Save score to database
  try {
    const scores = await saveScore(currentDance.id, finalScore);
    
    // Find the rank of the current score
    const userRank = scores.findIndex(score => 
      score.clientId === getRoomInstance().clientId && 
      score.score === finalScore
    );
    
    // Update UI for score screen
    document.getElementById('final-song-title').textContent = `${currentDance.title} by ${currentDance.artist}`;
    document.getElementById('final-score').textContent = `Final Score: ${finalScore}`;
    
    // Show high score message if in top 3
    const highScoreMessage = document.getElementById('high-score-message');
    if (userRank === 0) {
      highScoreMessage.textContent = '🎉 New High Score! 🎉';
      highScoreMessage.style.color = 'var(--success-color)';
    } else if (userRank <= 2) {
      highScoreMessage.textContent = `🎉 Top ${userRank + 1} Score! 🎉`;
      highScoreMessage.style.color = 'var(--success-color)';
    } else {
      highScoreMessage.textContent = '';
    }
    
    // Update leaderboard
    const leaderboardList = document.getElementById('leaderboard-list');
    leaderboardList.innerHTML = '';
    
    scores.forEach((score, index) => {
      const listItem = document.createElement('li');
      listItem.className = 'leaderboard-item';
      
      if (score.clientId === getRoomInstance().clientId && score.score === finalScore) {
        listItem.classList.add('highlight');
      }
      
      const rankSpan = document.createElement('span');
      rankSpan.className = 'leaderboard-rank';
      rankSpan.textContent = `#${index + 1}`;
      
      const nameSpan = document.createElement('span');
      nameSpan.className = 'leaderboard-name';
      nameSpan.textContent = score.username;
      
      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'leaderboard-score';
      scoreSpan.textContent = score.score;
      
      listItem.appendChild(rankSpan);
      listItem.appendChild(nameSpan);
      listItem.appendChild(scoreSpan);
      
      leaderboardList.appendChild(listItem);
    });
    
    // Show score screen
    showScreen('score-screen');
    
  } catch (error) {
    console.error('Failed to save score', error);
    alert('Failed to save score: ' + error.message);
    quitDance();
  }
  
  // Update playing status
  updatePlayingStatus(false);
}

// Quit the dance and return to lobby
function quitDance() {
  clearInterval(playInterval);
  isGameActive = false;
  audioElement.pause();
  
  // Reset game state
  resetGameState();
  
  // Update playing status
  updatePlayingStatus(false);
  
  // Return to lobby
  showScreen('lobby');
}

// Reset the game state
function resetGameState() {
  currentFrame = 0;
  totalScore = 0;
  totalMatches = 0;
  isGameActive = false;
  
  // Reset UI
  document.getElementById('current-score').textContent = 'Score: 0';
  document.getElementById('match-quality').textContent = 'Match: 0%';
  playerCanvasElement.style.border = '3px solid var(--secondary-color)';
}

// Show a specific screen
function showScreen(screenId) {
  // Hide all screens
  document.querySelectorAll('.screen').forEach(screen => {
    screen.classList.remove('active');
  });
  
  // Show the target screen
  document.getElementById(screenId).classList.add('active');
}

// Get room instance from imported module
function getRoomInstance() {
  return window.room;
}

