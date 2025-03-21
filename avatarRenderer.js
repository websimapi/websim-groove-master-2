import { CONFIG } from './config.js';
import { drawPose } from './poseDetection.js';
import { getRoomInstance } from './socket.js';

// ThreeJS scene for 3D lobby
let scene, camera, renderer;
let avatars = {};
const room = getRoomInstance();

// Initialize the 3D lobby scene
export function initLobbyScene(container) {
  // Create scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x240046);
  
  // Create camera
  camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
  camera.position.z = 5;
  
  // Create renderer
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);
  
  // Add lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(ambientLight);
  
  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(0, 10, 5);
  scene.add(directionalLight);
  
  // Add floor
  const floorGeometry = new THREE.PlaneGeometry(20, 20);
  const floorMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x10002b,
    roughness: 0.8,
    metalness: 0.2
  });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2;
  scene.add(floor);
  
  // Handle window resize
  window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
  
  // Start animation loop
  animate();
}

// Animation loop
function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}

// Update avatars based on presence data
export function updateLobbyAvatars() {
  const presence = room.presence;
  const peers = room.peers;
  
  // Check for disconnected users and remove their avatars
  for (const clientId in avatars) {
    if (!presence[clientId] || !presence[clientId].inLobby) {
      removeAvatar(clientId);
    }
  }
  
  // Update or create avatars for connected users
  for (const clientId in presence) {
    const userData = presence[clientId];
    
    if (userData.inLobby && userData.pose) {
      if (!avatars[clientId]) {
        // Create new avatar
        createAvatar(clientId, peers[clientId]?.username || 'Unknown');
      }
      
      // Update avatar position and pose
      updateAvatar(clientId, userData.pose);
    } else if (!userData.inLobby && avatars[clientId]) {
      // Remove avatar if user left the lobby
      removeAvatar(clientId);
    }
  }
}

// Create a new avatar for a user
function createAvatar(clientId, username) {
  const avatarGroup = new THREE.Group();
  
  // Position avatars in a circle or grid around the center
  const index = Object.keys(avatars).length;
  const angle = (index / 8) * Math.PI * 2;
  const radius = 3;
  
  avatarGroup.position.x = Math.sin(angle) * radius;
  avatarGroup.position.z = Math.cos(angle) * radius;
  
  // Add username text
  const textGeometry = new THREE.TextGeometry(username, {
    font: new THREE.Font(), // This needs a font loaded
    size: 0.2,
    height: 0.05,
  });
  
  const textMaterial = new THREE.MeshBasicMaterial({ color: 0xe0aaff });
  const textMesh = new THREE.Mesh(textGeometry, textMaterial);
  textMesh.position.y = 2;
  avatarGroup.add(textMesh);
  
  // Create avatar body parts (simplified)
  const bodyParts = [];
  
  // Head
  const headGeometry = new THREE.SphereGeometry(0.2, 16, 16);
  const headMaterial = new THREE.MeshStandardMaterial({ color: 0x7b2cbf });
  const head = new THREE.Mesh(headGeometry, headMaterial);
  head.position.y = 1.6;
  bodyParts.push(head);
  
  // Body
  const bodyGeometry = new THREE.CylinderGeometry(0.2, 0.3, 0.6, 16);
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x7b2cbf });
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.position.y = 1.2;
  bodyParts.push(body);
  
  // Add all body parts to the avatar group
  bodyParts.forEach(part => avatarGroup.add(part));
  
  // Add avatar to scene
  scene.add(avatarGroup);
  
  // Store avatar in the avatars object
  avatars[clientId] = {
    group: avatarGroup,
    bodyParts: bodyParts,
    username: username
  };
}

// Update avatar position and pose based on pose data
function updateAvatar(clientId, poseData) {
  const avatar = avatars[clientId];
  if (!avatar) return;
  
  // Example: update avatar based on pose data
  // This is simplified - in a real implementation you would map
  // the pose keypoints to the 3D avatar parts
  
  if (poseData.keypoints) {
    // Find head position
    const nose = poseData.keypoints.find(kp => kp.name === 'nose');
    if (nose && nose.score > CONFIG.poseDetection.minPartConfidence) {
      // Map 2D screen coordinates to 3D space
      // This is a simplified example
      avatar.bodyParts[0].position.x = (nose.x / 640 - 0.5) * 2;
      avatar.bodyParts[0].position.y = 1.6 + (nose.y / 480 - 0.5) * -1;
    }
    
    // Add more sophisticated pose mapping here
  }
}

// Remove an avatar from the scene
function removeAvatar(clientId) {
  const avatar = avatars[clientId];
  if (!avatar) return;
  
  scene.remove(avatar.group);
  delete avatars[clientId];
}

// Draw 2D avatars for users in the lobby
export function draw2DLobbyAvatars(container) {
  container.innerHTML = '';
  
  const presence = room.presence;
  const peers = room.peers;
  
  for (const clientId in presence) {
    const userData = presence[clientId];
    
    if (userData.inLobby && userData.pose) {
      const avatarDiv = document.createElement('div');
      avatarDiv.className = 'avatar-container';
      
      const canvas = document.createElement('canvas');
      canvas.width = 200;
      canvas.height = 200;
      
      avatarDiv.appendChild(canvas);
      
      const usernameDiv = document.createElement('div');
      usernameDiv.className = 'avatar-username';
      usernameDiv.textContent = peers[clientId]?.username || 'Unknown';
      avatarDiv.appendChild(usernameDiv);
      
      container.appendChild(avatarDiv);
      
      // Draw the pose on the canvas
      drawPose(userData.pose, canvas, {
        bodyColor: clientId === room.clientId ? '#e0aaff' : CONFIG.avatar.bodyColor,
        jointColor: clientId === room.clientId ? '#c77dff' : CONFIG.avatar.jointColor,
        jointRadius: CONFIG.avatar.jointRadius,
        lineWidth: CONFIG.avatar.lineWidth
      });
    }
  }
}

