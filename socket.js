import { CONFIG } from './config.js';

// Initialize WebsimSocket for multiplayer functionality
const room = new WebsimSocket();

// Function to initialize the WebSocket connection
export async function initializeConnection() {
  try {
    await room.initialize();
    console.log('Connected to WebSocket server');
    console.log('Client ID:', room.clientId);
    
    // Set initial presence with empty pose data
    room.updatePresence({
      inLobby: true,
      pose: null,
      isRecording: false,
      isPlaying: false
    });
    
    // Initialize room state if it's empty
    if (!room.roomState || Object.keys(room.roomState).length === 0) {
      room.updateRoomState({
        activePlayers: {},
        currentlyPlaying: {}
      });
    }
    
    return room;
  } catch (error) {
    console.error('Failed to connect to WebSocket server', error);
    throw error;
  }
}

// Function to update user's pose data
export function updateUserPose(poseData) {
  if (!room) return;
  
  // Only update if we have valid pose data
  if (poseData && poseData.keypoints) {
    room.updatePresence({
      pose: poseData
    });
  }
}

// Function to update user's lobby status
export function updateLobbyStatus(inLobby) {
  if (!room) return;
  
  room.updatePresence({
    inLobby: inLobby
  });
}

// Function to update user's recording status
export function updateRecordingStatus(isRecording) {
  if (!room) return;
  
  room.updatePresence({
    isRecording: isRecording
  });
}

// Function to update user's playing status
export function updatePlayingStatus(isPlaying, songId = null) {
  if (!room) return;
  
  room.updatePresence({
    isPlaying: isPlaying,
    currentSongId: songId
  });
  
  // Update active players in room state
  if (isPlaying && songId) {
    const activePlayers = { ...room.roomState.activePlayers };
    activePlayers[room.clientId] = { songId };
    room.updateRoomState({
      activePlayers
    });
  } else {
    const activePlayers = { ...room.roomState.activePlayers };
    delete activePlayers[room.clientId];
    room.updateRoomState({
      activePlayers
    });
  }
}

// Function to save a new dance to the database
export async function saveDance(songData, poseFrames) {
  try {
    // Upload the audio file to blob storage
    const audioBlob = await (await fetch(songData.audioUrl)).blob();
    const audioFile = new File([audioBlob], songData.title.replace(/\s+/g, '_') + '.mp3', { type: 'audio/mpeg' });
    const audioUrl = await window.websim.upload(audioFile);
    
    // Save the dance data to the database
    const dance = await room.collection('dances').create({
      title: songData.title,
      artist: songData.artist,
      audioUrl: audioUrl,
      duration: songData.duration,
      poseFrames: JSON.stringify(poseFrames),
      dateCreated: new Date().toISOString(),
      scores: []
    });
    
    console.log('Dance saved successfully', dance);
    return dance;
  } catch (error) {
    console.error('Failed to save dance', error);
    throw error;
  }
}

// Function to get all dances from the database
export async function getAllDances() {
  try {
    const dances = room.collection('dances').getList();
    return dances;
  } catch (error) {
    console.error('Failed to get dances', error);
    throw error;
  }
}

// Function to get a specific dance by ID
export async function getDanceById(danceId) {
  try {
    const dances = room.collection('dances').getList();
    return dances.find(dance => dance.id === danceId);
  } catch (error) {
    console.error(`Failed to get dance with ID ${danceId}`, error);
    throw error;
  }
}

// Function to save a score for a dance
export async function saveScore(danceId, score) {
  try {
    // Get the dance first to update its scores
    const dances = room.collection('dances').getList();
    const dance = dances.find(d => d.id === danceId);
    
    if (!dance) {
      throw new Error(`Dance with ID ${danceId} not found`);
    }
    
    // Parse existing scores
    let scores = dance.scores ? JSON.parse(dance.scores) : [];
    
    // Add new score
    const newScore = {
      username: room.peers[room.clientId].username,
      clientId: room.clientId,
      score: score,
      date: new Date().toISOString()
    };
    
    scores.push(newScore);
    
    // Sort scores from highest to lowest
    scores.sort((a, b) => b.score - a.score);
    
    // Limit to top 10 scores
    scores = scores.slice(0, CONFIG.leaderboard.maxEntries);
    
    // Update the dance with new scores
    await room.collection('dances').update(dance.id, {
      scores: JSON.stringify(scores)
    });
    
    return scores;
  } catch (error) {
    console.error(`Failed to save score for dance ${danceId}`, error);
    throw error;
  }
}

// Function to subscribe to presence updates for lobby visualization
export function subscribeToPresenceUpdates(callback) {
  return room.subscribePresence(callback);
}

export function getRoomInstance() {
  return room;
}

