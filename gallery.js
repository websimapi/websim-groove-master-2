import { getAllDances } from './socket.js';
import { startDance } from './playDance.js';

// Initialize the gallery screen
export async function initGalleryScreen() {
  try {
    const dances = await getAllDances();
    
    // Render the song cards
    const songsListContainer = document.getElementById('songs-list');
    songsListContainer.innerHTML = '';
    
    if (dances.length === 0) {
      songsListContainer.innerHTML = '<p class="no-songs">No songs available yet. Record a dance to add the first one!</p>';
      return;
    }
    
    dances.forEach(dance => {
      const songCard = createSongCard(dance);
      songsListContainer.appendChild(songCard);
    });
  } catch (error) {
    console.error('Failed to load dances', error);
    document.getElementById('songs-list').innerHTML = '<p class="error">Failed to load dances. Please try again later.</p>';
  }
}

// Create a song card element
function createSongCard(dance) {
  const card = document.createElement('div');
  card.className = 'song-card';
  
  const title = document.createElement('h3');
  title.className = 'song-title';
  title.textContent = dance.title;
  
  const artist = document.createElement('div');
  artist.className = 'song-artist';
  artist.textContent = dance.artist || 'Unknown Artist';
  
  const stats = document.createElement('div');
  stats.className = 'song-stats';
  
  const duration = document.createElement('span');
  duration.textContent = `Duration: ${formatTime(dance.duration)}`;
  
  // Parse scores
  let highScore = 0;
  let playCount = 0;
  
  if (dance.scores) {
    const scores = JSON.parse(dance.scores);
    playCount = scores.length;
    
    if (playCount > 0) {
      highScore = scores[0].score;
    }
  }
  
  const scoreStat = document.createElement('span');
  scoreStat.textContent = `High Score: ${highScore}`;
  
  const playCountStat = document.createElement('span');
  playCountStat.textContent = `Plays: ${playCount}`;
  
  stats.appendChild(duration);
  stats.appendChild(scoreStat);
  stats.appendChild(playCountStat);
  
  const controls = document.createElement('div');
  controls.className = 'song-card-controls';
  
  const playButton = document.createElement('button');
  playButton.textContent = 'Play Dance';
  playButton.addEventListener('click', () => {
    showScreen('play-screen');
    startDance(dance.id);
  });
  
  const previewButton = document.createElement('button');
  previewButton.textContent = 'Preview';
  previewButton.addEventListener('click', () => {
    previewSong(dance);
  });
  
  controls.appendChild(playButton);
  controls.appendChild(previewButton);
  
  card.appendChild(title);
  card.appendChild(artist);
  card.appendChild(stats);
  card.appendChild(controls);
  
  return card;
}

// Format seconds to MM:SS
function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

// Preview a song
function previewSong(dance) {
  const audioPreview = new Audio(dance.audioUrl);
  audioPreview.volume = 0.5;
  audioPreview.play();
  
  // Create preview notification
  const notification = document.createElement('div');
  notification.className = 'preview-notification';
  notification.textContent = `Playing preview: ${dance.title}`;
  
  const stopButton = document.createElement('button');
  stopButton.textContent = 'Stop';
  stopButton.addEventListener('click', () => {
    audioPreview.pause();
    document.body.removeChild(notification);
  });
  
  notification.appendChild(stopButton);
  document.body.appendChild(notification);
  
  // Auto-remove after 10 seconds
  setTimeout(() => {
    if (document.body.contains(notification)) {
      audioPreview.pause();
      document.body.removeChild(notification);
    }
  }, 10000);
  
  // Also remove when preview ends
  audioPreview.onended = () => {
    if (document.body.contains(notification)) {
      document.body.removeChild(notification);
    }
  };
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

