import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

const SERVER_URL = 'wss://einefichte-minecraft-server.henr-bra-919.workers.dev';

const BLOCKS = [
  { id: 'grass', name: 'Gras', color: '#579447' },
  { id: 'dirt', name: 'Erde', color: '#795338' },
  { id: 'stone', name: 'Stein', color: '#858585' },
  { id: 'cobblestone', name: 'Bruchstein', color: '#666666' },
  { id: 'sand', name: 'Sand', color: '#d9c27c' },
  { id: 'wood', name: 'Holz', color: '#80502c' },
  { id: 'leaves', name: 'Blätter', color: '#347a36' },
  { id: 'planks', name: 'Bretter', color: '#bd8950' },
  { id: 'bricks', name: 'Ziegel', color: '#a94d3b' },
  { id: 'glass', name: 'Glas', color: '#a8dce8' },
  { id: 'snow', name: 'Schnee', color: '#e9f4fa' },
  { id: 'gold', name: 'Gold', color: '#e5bd35' },
  { id: 'diamond', name: 'Diamant', color: '#39d5d0' },
  { id: 'bedrock', name: 'Grundgestein', color: '#333333' },
  { id: 'oak_log', name: 'Eichenstamm', color: '#966033' },
  { id: 'moss', name: 'Moos', color: '#527d42' },

  { id: 'glass_blue', name: 'Blaues Glas', color: '#62a9df' },
  { id: 'glass_green', name: 'Grünes Glas', color: '#65bd83' },
  { id: 'glass_purple', name: 'Lila Glas', color: '#a77bd4' },
  { id: 'white_wool', name: 'Weiße Wolle', color: '#eeeeee' },
  { id: 'black_wool', name: 'Schwarze Wolle', color: '#292929' },
  { id: 'red_wool', name: 'Rote Wolle', color: '#bd3939' },
  { id: 'blue_wool', name: 'Blaue Wolle', color: '#355ca8' },
  { id: 'yellow_wool', name: 'Gelbe Wolle', color: '#e8ca42' },
  { id: 'orange_wool', name: 'Orange Wolle', color: '#df812e' },
  { id: 'purple_wool', name: 'Lila Wolle', color: '#8756b8' },
  { id: 'white_concrete', name: 'Weißer Beton', color: '#deded8' },
  { id: 'black_concrete', name: 'Schwarzer Beton', color: '#242424' },
  { id: 'red_concrete', name: 'Roter Beton', color: '#a52d28' },
  { id: 'blue_concrete', name: 'Blauer Beton', color: '#315d9b' },
  { id: 'yellow_concrete', name: 'Gelber Beton', color: '#d9b52e' },
  { id: 'bookshelf', name: 'Bücherregal', color: '#95663d' },
  { id: 'lantern', name: 'Laterne', color: '#e9a83d' },
  { id: 'glowstone', name: 'Leuchtstein', color: '#e8d17b' },
  { id: 'terracotta', name: 'Terrakotta', color: '#b76c50' },
  { id: 'marble', name: 'Marmor', color: '#d7d7d7' },
  { id: 'copper', name: 'Kupfer', color: '#bd7951' },
  { id: 'brick_white', name: 'Helle Ziegel', color: '#d5c7b4' },
  { id: 'dark_wood', name: 'Dunkles Holz', color: '#49301e' },
  { id: 'oak_leaves', name: 'Eichenlaub', color: '#668d3c' },
  { id: 'flower_pink', name: 'Rosa Blütenblock', color: '#e68bb5' },
  { id: 'flower_blue', name: 'Blaue Blüten', color: '#6595d8' },
  { id: 'mossy_stone', name: 'Bemooster Stein', color: '#607b50' },
  { id: 'dark_bricks', name: 'Dunkle Ziegel', color: '#49434b' },
  { id: 'cream', name: 'Cremeblock', color: '#e6d5ae' },
  { id: 'lavender', name: 'Lavendelblock', color: '#a995c9' },
];

const HOTBAR_SIZE = 9;
const PLAYER_MAX_HEALTH = 20;

function Game() {
  const mountRef = useRef(null);
  const actionRef = useRef({});
  const movementRef = useRef({ x: 0, y: 0 });
  const jumpRef = useRef(false);
  const lookPointerRef = useRef(null);
  const selectedSlotRef = useRef(0);

  const [selectedSlot, setSelectedSlot] = useState(0);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [joystick, setJoystick] = useState({ x: 0, y: 0 });

  const [roomName, setRoomName] = useState('');
  const [gameStarted, setGameStarted] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [connectionMessage, setConnectionMessage] = useState('');
  const [playerCount, setPlayerCount] = useState(1);

  // Kampf / Lebenspunkte
  const [health, setHealth] = useState(PLAYER_MAX_HEALTH);
  const [isDead, setIsDead] = useState(false);
  const [hurtFlash, setHurtFlash] = useState(false);

  const socketRef = useRef(null);

  function chooseSlot(index) {
    const next = (index + BLOCKS.length) % BLOCKS.length;
    selectedSlotRef.current = next;
    setSelectedSlot(next);
  }

  function enterRoom(event) {
    event.preventDefault();

    const cleanName = roomName.trim();

    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(cleanName)) {
      setConnectionMessage(
        'Bitte verwende 1–40 Zeichen: Buchstaben, Zahlen, _ oder -.'
      );
      return;
    }

    setRoomName(cleanName);
    setConnectionMessage('');
    setConnectionStatus('connecting');
    setHealth(PLAYER_MAX_HEALTH);
    setIsDead(false);
    setHurtFlash(false);
    setGameStarted(true);
  }

  function leaveRoom() {
    socketRef.current?.close();
    socketRef.current = null;
    setGameStarted(false);
    setConnectionStatus('disconnected');
    setConnectionMessage('');
    setPlayerCount(1);
    setInventoryOpen(false);
    setHealth(PLAYER_MAX_HEALTH);
    setIsDead(false);
    setHurtFlash(false);
    movementRef.current = { x: 0, y: 0 };
    jumpRef.current = false;
  }

  useEffect(() => {
    const detectDevice = () => {
      setIsMobile(
        window.matchMedia('(pointer: coarse)').matches ||
        window.innerWidth < 800
      );
    };

    detectDevice();
    window.addEventListener('resize', detectDevice);

    return () => window.removeEventListener('resize', detectDevice);
  }, []);

  useEffect(() => {
    if (!gameStarted) return;

    const mount = mountRef.current;
    if (!mount) return;

    const mobile = window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth < 800;

    const CHUNK_SIZE = 16;
    const RENDER_DISTANCE = 2;
    const MOVE_SPEED = 8;
    const JUMP_STRENGTH = 8;
    const GRAVITY = 22;
    const REACH = 7;

    const PLAYER_RADIUS = 0.3;
    const PLAYER_HEIGHT = 1.8;
    const EYE_HEIGHT = 1.7;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87b8d8);
    scene.fog = new THREE.Fog(0x87b8d8, 35, 100);

    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    const controls = new PointerLockControls(camera, renderer.domElement);
    controls.pointerSpeed = 1;

    let mobilePlaying = mobile;
    let pitch = 0;
    let yaw = 0;

    const onCanvasClick = () => {
      if (!mobile && !controls.isLocked) controls.lock();
    };

    renderer.domElement.addEventListener('click', onCanvasClick);

    scene.add(new THREE.HemisphereLight(0xc4ddff, 0x42502c, 2));

    const sun = new THREE.DirectionalLight(0xffe5b5, 3);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -40;
    sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
    scene.add(sun);

    function createTexture(baseColor, detailColor, detail = 700) {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;

      const ctx = canvas.getContext('2d');
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < detail; i++) {
        ctx.globalAlpha = 0.08 + Math.random() * 0.2;
        ctx.fillStyle = detailColor;
        const x = Math.random() * size;
        const y = Math.random() * size;
        const w = 2 + Math.random() * 8;
        const h = 2 + Math.random() * 8;
        ctx.fillRect(x, y, w, h);
      }

      ctx.globalAlpha = 1;

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestMipmapNearestFilter;
      texture.generateMipmaps = true;
      return texture;
    }

    const textures = {};
    const materials = {};

    for (const block of BLOCKS) {
      const base = new THREE.Color(block.color);
      const detail = base.clone().multiplyScalar(0.48);

      const texture = createTexture(
        block.color,
        `#${detail.getHexString()}`,
        block.id.includes('wool') ? 250 : 700
      );

      textures[block.id] = texture;

      const isGlass = block.id.includes('glass');

      materials[block.id] = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: block.id === 'gold' || block.id === 'copper' ? 0.35 : 0.95,
        metalness: block.id === 'gold' || block.id === 'copper' ? 0.45 : 0,
        transparent: isGlass,
        opacity: isGlass ? 0.42 : 1,
      });
    }

    const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);

    function terrainHeight(x, z) {
      const a = Math.sin(x * 0.12) * 2;
      const b = Math.cos(z * 0.14) * 2;
      const c = Math.sin((x + z) * 0.08) * 1.5;
      const d = Math.cos((x - z) * 0.05) * 1.5;
      return Math.max(1, Math.floor(4 + a + b + c + d));
    }

    const chunkKey = (x, z) => `${x},${z}`;
    const blockKey = (x, y, z) => `${x},${y},${z}`;

    const removedBlocks = new Set();
    const placedBlocks = new Map();
    const chunks = new Map();
    const worldBlocks = new Map();

    let chunkMeshes = [];

    function hash(x, z) {
      const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
      return value - Math.floor(value);
    }

    function isTreePosition(x, z) {
      return hash(x, z) > 0.975 && hash(x + 17, z - 9) > 0.2;
    }

    function generateChunkBlocks(cx, cz) {
      const result = {};

      for (const block of BLOCKS) result[block.id] = [];

      const startX = cx * CHUNK_SIZE;
      const startZ = cz * CHUNK_SIZE;

      function addBlock(x, y, z, type) {
        const key = blockKey(x, y, z);
        if (removedBlocks.has(key)) return;

        const finalType = placedBlocks.get(key) || type;
        if (result[finalType]) result[finalType].push({ x, y, z });
      }

      for (let x = startX; x < startX + CHUNK_SIZE; x++) {
        for (let z = startZ; z < startZ + CHUNK_SIZE; z++) {
          const height = terrainHeight(x, z);

          for (let y = 0; y <= height; y++) {
            let type = 'stone';
            if (y === height) type = 'grass';
            else if (y >= height - 3) type = 'dirt';
            addBlock(x, y, z, type);
          }

          if (isTreePosition(x, z) && height >= 2) {
            const trunkHeight = 4 + Math.floor(hash(x + 5, z + 5) * 2);

            for (let y = 1; y <= trunkHeight; y++) {
              addBlock(x, height + y, z, 'oak_log');
            }

            const crownY = height + trunkHeight;

            for (let dx = -2; dx <= 2; dx++) {
              for (let dz = -2; dz <= 2; dz++) {
                for (let dy = -1; dy <= 2; dy++) {
                  const distance =
                    Math.abs(dx) + Math.abs(dz) + Math.abs(dy) * 0.8;

                  if (distance <= 4.2 && !(dx === 0 && dz === 0 && dy <= 0)) {
                    addBlock(x + dx, crownY + dy, z + dz, 'leaves');
                  }
                }
              }
            }
          }
        }
      }

      for (const [key, type] of placedBlocks.entries()) {
        const [x, y, z] = key.split(',').map(Number);

        if (
          Math.floor(x / CHUNK_SIZE) === cx &&
          Math.floor(z / CHUNK_SIZE) === cz
        ) {
          for (const list of Object.values(result)) {
            const index = list.findIndex(
              b => b.x === x && b.y === y && b.z === z
            );
            if (index !== -1) list.splice(index, 1);
          }

          if (!removedBlocks.has(key) && result[type]) {
            result[type].push({ x, y, z });
          }
        }
      }

      return result;
    }

    function refreshChunkMeshes() {
      chunkMeshes = [];
      for (const chunk of chunks.values()) {
        chunkMeshes.push(...chunk.meshes);
      }
    }

    function buildChunk(cx, cz) {
      const key = chunkKey(cx, cz);
      const oldChunk = chunks.get(key);

      if (oldChunk) {
        oldChunk.meshes.forEach(mesh => scene.remove(mesh));

        for (const positionKey of oldChunk.blockKeys) {
          const entry = worldBlocks.get(positionKey);
          if (entry && entry.owner === key) worldBlocks.delete(positionKey);
        }
      }

      const blocks = generateChunkBlocks(cx, cz);
      const meshes = [];
      const blockKeys = [];
      const dummy = new THREE.Object3D();

      for (const block of BLOCKS) {
        const positions = blocks[block.id];
        if (!positions || positions.length === 0) continue;

        const mesh = new THREE.InstancedMesh(
          cubeGeometry,
          materials[block.id],
          positions.length
        );

        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.blocks = positions;
        mesh.userData.chunkKey = key;
        mesh.userData.blockType = block.id;

        positions.forEach((position, index) => {
          dummy.position.set(position.x, position.y, position.z);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);

          const positionKey = blockKey(position.x, position.y, position.z);

          worldBlocks.set(positionKey, {
            type: block.id,
            owner: key,
          });

          blockKeys.push(positionKey);
        });

        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        scene.add(mesh);
        meshes.push(mesh);
      }

      chunks.set(key, { cx, cz, meshes, blockKeys });
      refreshChunkMeshes();
    }

    function updateChunks() {
      const px = Math.floor(camera.position.x / CHUNK_SIZE);
      const pz = Math.floor(camera.position.z / CHUNK_SIZE);
      const needed = new Set();

      for (let x = px - RENDER_DISTANCE; x <= px + RENDER_DISTANCE; x++) {
        for (let z = pz - RENDER_DISTANCE; z <= pz + RENDER_DISTANCE; z++) {
          const key = chunkKey(x, z);
          needed.add(key);
          if (!chunks.has(key)) buildChunk(x, z);
        }
      }

      for (const [key, chunk] of chunks.entries()) {
        if (!needed.has(key)) {
          chunk.meshes.forEach(mesh => scene.remove(mesh));

          for (const positionKey of chunk.blockKeys) {
            const entry = worldBlocks.get(positionKey);
            if (entry && entry.owner === key) worldBlocks.delete(positionKey);
          }

          chunks.delete(key);
        }
      }

      refreshChunkMeshes();
    }

    function rebuildBlockChunk(x, z) {
      const cx = Math.floor(x / CHUNK_SIZE);
      const cz = Math.floor(z / CHUNK_SIZE);
      const key = chunkKey(cx, cz);
      if (chunks.has(key)) buildChunk(cx, cz);
    }

    // Multiplayer
    let playerId = null;
    let socket = null;
    let lastMoveSent = 0;
    const remotePlayers = new Map();

    function sendMessage(message) {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(message));
      }
    }

    function makeRemotePlayer(id) {
      const group = new THREE.Group();

      const colorSeed = [...String(id)].reduce(
        (sum, char) => sum + char.charCodeAt(0),
        0
      );

      const shirtColor = new THREE.Color().setHSL(
        (colorSeed % 360) / 360,
        0.55,
        0.48
      );

      const skinMaterial = new THREE.MeshStandardMaterial({
        color: 0xe0b38b,
      });

      const shirtMaterial = new THREE.MeshStandardMaterial({
        color: shirtColor,
      });

      const pantsMaterial = new THREE.MeshStandardMaterial({
        color: 0x34445f,
      });

      function part(width, height, depth, y, material, x = 0) {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(width, height, depth),
          material
        );
        mesh.position.set(x, y, 0);
        mesh.castShadow = true;
        group.add(mesh);
      }

      part(0.65, 0.85, 0.35, 1.22, shirtMaterial);
      part(0.48, 0.48, 0.48, 1.9, skinMaterial);
      part(0.22, 0.8, 0.25, 1.22, shirtMaterial, -0.44);
      part(0.22, 0.8, 0.25, 1.22, shirtMaterial, 0.44);
      part(0.27, 0.8, 0.28, 0.4, pantsMaterial, -0.17);
      part(0.27, 0.8, 0.28, 0.4, pantsMaterial, 0.17);

      scene.add(group);
      remotePlayers.set(id, group);
      return group;
    }

    function updateRemotePlayer(player) {
      if (!player || player.id === playerId) return;

      const group = remotePlayers.get(player.id) ||
        makeRemotePlayer(player.id);

      group.position.set(
        Number(player.x) || 0,
        (Number(player.y) || 0) - EYE_HEIGHT,
        Number(player.z) || 0
      );

      group.rotation.y = Number(player.yaw) || 0;
    }

    function removeRemotePlayer(id) {
      const group = remotePlayers.get(id);
      if (!group) return;

      scene.remove(group);
      group.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) object.material.dispose();
      });

      remotePlayers.delete(id);
    }

    function applyNetworkBlock(data) {
      if (!data || !Number.isFinite(Number(data.x)) ||
          !Number.isFinite(Number(data.y)) ||
          !Number.isFinite(Number(data.z))) return;

      const x = Math.round(Number(data.x));
      const y = Math.round(Number(data.y));
      const z = Math.round(Number(data.z));
      const key = blockKey(x, y, z);
      const type = data.block;

      if (type === 'air' || type === null) {
        removedBlocks.add(key);
        placedBlocks.delete(key);
      } else if (BLOCKS.some(block => block.id === type)) {
        removedBlocks.delete(key);
        placedBlocks.set(key, type);
      } else {
        return;
      }

      rebuildBlockChunk(x, z);
    }

    function connectToRoom() {
      try {
        socket = new WebSocket(
          `${SERVER_URL}/room/${encodeURIComponent(roomName)}`
        );

        socketRef.current = socket;

        socket.addEventListener('open', () => {
          setConnectionStatus('connected');
          setConnectionMessage('Mit dem Raumserver verbunden.');
        });

        socket.addEventListener('message', event => {
          let data;

          try {
            data = JSON.parse(event.data);
          } catch {
            return;
          }

          if (data.type === 'welcome') {
            playerId = data.playerId;

            if (Array.isArray(data.players)) {
              data.players.forEach(player => updateRemotePlayer(player));
              setPlayerCount(Math.min(5, data.players.length + 1));
            }

            if (Array.isArray(data.blocks)) {
              data.blocks.forEach(block => applyNetworkBlock(block));
              updateChunks();
            }

            setConnectionStatus('connected');
            setConnectionMessage('Du bist im Raum.');
          }

          if (data.type === 'player-joined') {
            updateRemotePlayer(data.player);
            setPlayerCount(count => Math.min(5, count + 1));
          }

          if (data.type === 'player-moved') {
            updateRemotePlayer(data.player);
          }

          if (data.type === 'player-left') {
            removeRemotePlayer(data.playerId);
            setPlayerCount(count => Math.max(1, count - 1));
          }

          if (data.type === 'block-changed') {
            if (data.playerId !== playerId) {
              applyNetworkBlock(data);
            }
          }

          if (data.type === 'error') {
            setConnectionMessage(
              data.message || 'Der Server hat einen Fehler gemeldet.'
            );
          }
        });

        socket.addEventListener('error', () => {
          setConnectionStatus('error');
          setConnectionMessage(
            'Verbindung fehlgeschlagen. Prüfe, ob der Cloudflare-Server läuft.'
          );
        });

        socket.addEventListener('close', () => {
          setConnectionStatus('disconnected');
          setConnectionMessage('Verbindung zum Raumserver getrennt.');
          setPlayerCount(1);
          remotePlayers.forEach((_, id) => removeRemotePlayer(id));
        });
      } catch {
        setConnectionStatus('error');
        setConnectionMessage('Der Raum konnte nicht geöffnet werden.');
      }
    }

    // Spielersteuerung
    function collidesAt(x, y, z) {
      const minX = Math.floor(x - PLAYER_RADIUS + 0.5);
      const maxX = Math.floor(x + PLAYER_RADIUS + 0.5);
      const feet = y - EYE_HEIGHT;
      const head = feet + PLAYER_HEIGHT;
      const minY = Math.floor(feet + 0.5);
      const maxY = Math.floor(head + 0.5);
      const minZ = Math.floor(z - PLAYER_RADIUS + 0.5);
      const maxZ = Math.floor(z + PLAYER_RADIUS + 0.5);

      for (let bx = minX; bx <= maxX; bx++) {
        for (let by = minY; by <= maxY; by++) {
          for (let bz = minZ; bz <= maxZ; bz++) {
            if (worldBlocks.has(blockKey(bx, by, bz))) return true;
          }
        }
      }

      return false;
    }

    let verticalVelocity = 0;
    let canJump = false;

    function moveAxis(axis, amount) {
      if (amount === 0) return;

      const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.08));
      const step = amount / steps;

      for (let i = 0; i < steps; i++) {
        const nextX = camera.position.x + (axis === 'x' ? step : 0);
        const nextY = camera.position.y + (axis === 'y' ? step : 0);
        const nextZ = camera.position.z + (axis === 'z' ? step : 0);

        if (collidesAt(nextX, nextY, nextZ)) {
          if (axis === 'y') {
            verticalVelocity = 0;
            if (step < 0) canJump = true;
          }
          return;
        }

        camera.position[axis] += step;
        if (axis === 'y' && step < 0) canJump = false;
      }
    }

    // Wasser
    const waterGeometry = new THREE.PlaneGeometry(1000, 1000, 100, 100);

    const waterMaterial = new THREE.MeshStandardMaterial({
      color: 0x247da5,
      roughness: 0.2,
      metalness: 0.25,
      transparent: true,
      opacity: 0.82,
    });

    waterMaterial.onBeforeCompile = shader => {
      shader.uniforms.uTime = { value: 0 };

      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        '#include <common>\nuniform float uTime;\nvarying float vWave;'
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
          #include <begin_vertex>
          float wave1 = sin(position.x * 0.08 + uTime * 1.2);
          float wave2 = cos(position.y * 0.12 + uTime * 0.8);
          float wave3 = sin((position.x + position.y) * 0.05 + uTime);
          float wave = wave1 * 0.5 + wave2 * 0.3 + wave3 * 0.2;
          transformed.z += wave * 0.12;
          vWave = wave;
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        '#include <common>\nvarying float vWave;'
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
          #include <color_fragment>
          vec3 deepColor = vec3(0.015, 0.18, 0.28);
          vec3 lightColor = vec3(0.12, 0.48, 0.62);
          float variation = clamp(vWave * 0.5 + 0.5, 0.0, 1.0);
          diffuseColor.rgb *= mix(deepColor, lightColor, variation);
        `
      );

      waterMaterial.userData.shader = shader;
    };

    const water = new THREE.Mesh(waterGeometry, waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 1.2;
    scene.add(water);

    camera.position.set(0, terrainHeight(0, 8) + EYE_HEIGHT + 0.5, 8);

    // Tastatur
    const keys = {};

    function onKeyDown(event) {
      keys[event.code] = true;

      if (/^Digit[1-9]$/.test(event.code)) {
        chooseSlot(Number(event.code.slice(5)) - 1);
      }

      if (event.code === 'KeyE') {
        setInventoryOpen(value => !value);
      }
    }

    function onKeyUp(event) {
      keys[event.code] = false;
    }

    function onBlur() {
      Object.keys(keys).forEach(key => {
        keys[key] = false;
      });
      movementRef.current = { x: 0, y: 0 };
      jumpRef.current = false;
    }

    function onWheel(event) {
      if (mobilePlaying) return;
      chooseSlot(selectedSlotRef.current + (event.deltaY > 0 ? 1 : -1));
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('wheel', onWheel);

    // Touch-Kamerasteuerung
    function onTouchLookStart(event) {
      if (!mobilePlaying) return;
      if (event.target.closest('[data-touch-control]')) return;

      lookPointerRef.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
    }

    function onTouchLookMove(event) {
      if (!mobilePlaying || !lookPointerRef.current) return;
      if (lookPointerRef.current.id !== event.pointerId) return;

      const dx = event.clientX - lookPointerRef.current.x;
      const dy = event.clientY - lookPointerRef.current.y;

      lookPointerRef.current.x = event.clientX;
      lookPointerRef.current.y = event.clientY;

      yaw -= dx * 0.004;
      pitch -= dy * 0.004;
      pitch = Math.max(-1.45, Math.min(1.45, pitch));

      camera.rotation.order = 'YXZ';
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
    }

    function onTouchLookEnd(event) {
      if (lookPointerRef.current?.id === event.pointerId) {
        lookPointerRef.current = null;
      }
    }

    mount.addEventListener('pointerdown', onTouchLookStart);
    mount.addEventListener('pointermove', onTouchLookMove);
    mount.addEventListener('pointerup', onTouchLookEnd);
    mount.addEventListener('pointercancel', onTouchLookEnd);

    // Abbauen und Bauen
    const raycaster = new THREE.Raycaster();
    raycaster.far = REACH;
    const center = new THREE.Vector2(0, 0);

    function isPlaying() {
      return mobilePlaying || controls.isLocked;
    }

    function getTargetBlock() {
      raycaster.setFromCamera(center, camera);

      const hits = raycaster.intersectObjects(chunkMeshes, false);
      if (hits.length === 0) return null;

      const hit = hits[0];
      if (hit.instanceId === undefined) return null;

      const block = hit.object.userData.blocks[hit.instanceId];
      if (!block) return null;

      return { hit, block };
    }
    // =====================================================================
    // MOB-SYSTEM
    // Läuft lokal in jedem Client. Es werden KEINE neuen WebSocket-
    // Nachrichten gesendet, die bestehende Verbindung bleibt unberührt.
    // =====================================================================

    // ----- Konstanten -----
    const MOB_GRAVITY = 24;
    const MOB_JUMP_VELOCITY = 8;
    const MAX_PASSIVE_MOBS = 14;
    const MAX_HOSTILE_MOBS = 6;
    const MAX_MOBS_TOTAL = 22;
    const MAX_ARROWS = 16;
    const SPAWN_MIN_PASSIVE = 12;
    const SPAWN_MIN_HOSTILE = 18;
    const SPAWN_MAX = 30;
    const DESPAWN_DISTANCE = 40;
    const ANIMATION_DISTANCE = 30;
    const HOSTILE_GRACE_TIME = 25;
    const SPAWN_INTERVAL = 1.5;
    const DEATH_DURATION = 1.3;
    const PLAYER_ATTACK_DAMAGE = 4;
    const PLAYER_ATTACK_REACH = 4.5;
    const PLAYER_ATTACK_COOLDOWN = 0.4;
    const ARROW_SPEED = 24;
    const ARROW_GRAVITY = 9;
    const ARROW_DAMAGE = 3;
    const QUAD_PHASES = [0, Math.PI, Math.PI, 0];

    const clamp = THREE.MathUtils.clamp;

    function angleDiff(from, to) {
      let diff = to - from;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return diff;
    }

    // ----- Zustand -----
    const mobs = new Map();
    const arrows = [];
    let nextMobId = 1;
    let mobTime = 0;
    let mobGameTime = 0;
    let spawnTimer = 1;

    let playerHealth = PLAYER_MAX_HEALTH;
    let playerDead = false;
    let respawnTimer = 0;
    let invulnTimer = 0;
    let sinceDamage = 10;
    let regenTimer = 0;
    let knockX = 0;
    let knockZ = 0;
    let attackCooldown = 0;
    let hurtTimeout = null;

    let lastPlayerX = camera.position.x;
    let lastPlayerZ = camera.position.z;
    let playerVelX = 0;
    let playerVelZ = 0;
    let playerSpeed = 0;

    // ----- Geteilte Ressourcen (werden nur einmal beim Aufräumen entsorgt) -----
    const mobBoxGeometry = new THREE.BoxGeometry(1, 1, 1);
    const mobMaterialCache = new Map();
    const hurtMaterial = new THREE.MeshStandardMaterial({
      color: 0xff4040,
      emissive: 0x7a1010,
      roughness: 0.8,
    });

    function mobMat(color, emissive = 0x000000) {
      const key = `${color}-${emissive}`;
      let material = mobMaterialCache.get(key);

      if (!material) {
        material = new THREE.MeshStandardMaterial({
          color,
          emissive,
          roughness: 0.9,
          metalness: 0,
        });
        mobMaterialCache.set(key, material);
      }

      return material;
    }

    // ----- Modell-Hilfsfunktionen -----
    function addBox(parent, w, h, d, color, x = 0, y = 0, z = 0, emissive = 0x000000) {
      const mesh = new THREE.Mesh(mobBoxGeometry, mobMat(color, emissive));
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      mesh.castShadow = Math.max(w, h, d) >= 0.35;
      parent.add(mesh);
      return mesh;
    }

    function addPivot(parent, x, y, z) {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      parent.add(group);
      return group;
    }

    // Gliedmaße, die am oberen Ende dreht
    function addLimb(parent, w, h, d, color, x, y, z) {
      const pivot = addPivot(parent, x, y, z);
      addBox(pivot, w, h, d, color, 0, -h / 2, 0);
      return pivot;
    }

    function addEye(parent, x, y, z, size, withWhite = true, pupil = 0x111111) {
      if (withWhite) addBox(parent, size, size, 0.02, 0xffffff, x, y, z);
      addBox(parent, size * 0.55, size * 0.8, 0.02, pupil, x, y, z + 0.012);
    }

    // ----- Tiermodelle (Blickrichtung = +Z, Ursprung = Füße) -----
    function buildCow(model) {
      const white = 0xf0eee6;
      const dark = 0x2b2724;
      const pink = 0xdca7a0;

      addBox(model, 0.9, 0.75, 1.35, white, 0, 0.98, 0);
      addBox(model, 0.93, 0.34, 0.42, dark, 0, 1.08, 0.3);
      addBox(model, 0.6, 0.78, 0.46, dark, 0.12, 0.98, -0.32);
      addBox(model, 0.93, 0.3, 0.34, dark, 0, 0.84, -0.5);
      addBox(model, 0.34, 0.16, 0.36, pink, 0, 0.56, -0.38);

      const legs = [];
      [[0.28, 0.5], [-0.28, 0.5], [0.28, -0.5], [-0.28, -0.5]].forEach(([x, z]) => {
        const leg = addLimb(model, 0.27, 0.62, 0.27, 0xe3e0d6, x, 0.62, z);
        addBox(leg, 0.29, 0.14, 0.29, 0x3a3330, 0, -0.55, 0);
        legs.push(leg);
      });

      const head = addPivot(model, 0, 1.28, 0.7);
      addBox(head, 0.56, 0.52, 0.5, white, 0, 0, 0.2);
      addBox(head, 0.58, 0.22, 0.24, dark, 0, 0.16, 0.1);
      addBox(head, 0.38, 0.22, 0.14, pink, 0, -0.14, 0.5);
      addBox(head, 0.05, 0.07, 0.03, 0x7a4a46, 0.09, -0.13, 0.58);
      addBox(head, 0.05, 0.07, 0.03, 0x7a4a46, -0.09, -0.13, 0.58);
      addEye(head, 0.17, 0.06, 0.46, 0.1);
      addEye(head, -0.17, 0.06, 0.46, 0.1);
      addBox(head, 0.08, 0.2, 0.08, 0xd8d2bc, 0.3, 0.3, 0.1);
      addBox(head, 0.08, 0.2, 0.08, 0xd8d2bc, -0.3, 0.3, 0.1);
      addBox(head, 0.2, 0.08, 0.14, dark, 0.38, 0.14, 0.1);
      addBox(head, 0.2, 0.08, 0.14, dark, -0.38, 0.14, 0.1);

      const tail = addPivot(model, 0, 1.25, -0.7);
      addBox(tail, 0.08, 0.55, 0.08, white, 0, -0.28, 0);
      addBox(tail, 0.13, 0.14, 0.13, dark, 0, -0.58, 0);

      return { head, legs, tail };
    }

    function buildPig(model) {
      const pink = 0xf2a9ab;
      const mid = 0xe58f93;
      const dark = 0xb05c63;

      addBox(model, 0.76, 0.64, 1.05, pink, 0, 0.64, 0);

      const legs = [];
      [[0.2, 0.34], [-0.2, 0.34], [0.2, -0.34], [-0.2, -0.34]].forEach(([x, z]) => {
        const leg = addLimb(model, 0.25, 0.34, 0.25, pink, x, 0.34, z);
        addBox(leg, 0.27, 0.08, 0.27, dark, 0, -0.3, 0);
        legs.push(leg);
      });

      const head = addPivot(model, 0, 0.78, 0.56);
      addBox(head, 0.56, 0.5, 0.48, pink, 0, 0, 0.18);
      addBox(head, 0.3, 0.22, 0.14, mid, 0, -0.08, 0.48);
      addBox(head, 0.06, 0.08, 0.03, dark, 0.07, -0.07, 0.56);
      addBox(head, 0.06, 0.08, 0.03, dark, -0.07, -0.07, 0.56);
      addEye(head, 0.19, 0.1, 0.43, 0.09);
      addEye(head, -0.19, 0.1, 0.43, 0.09);

      const earL = addBox(head, 0.17, 0.15, 0.06, mid, 0.2, 0.3, 0.08);
      earL.rotation.z = -0.5;
      const earR = addBox(head, 0.17, 0.15, 0.06, mid, -0.2, 0.3, 0.08);
      earR.rotation.z = 0.5;

      const tail = addPivot(model, 0, 0.85, -0.54);
      const curl = addBox(tail, 0.06, 0.16, 0.06, mid, 0, 0.06, -0.03);
      curl.rotation.x = 0.6;

      return { head, legs, tail };
    }

    function buildSheep(model) {
      const wool = 0xf4f1ea;
      const woolShade = 0xe3dfd4;
      const skin = 0xcbb79a;
      const skinDark = 0xa68f76;

      addBox(model, 0.98, 0.82, 1.25, wool, 0, 0.98, 0);
      addBox(model, 1.02, 0.5, 0.7, woolShade, 0, 0.9, 0.1);
      addBox(model, 0.6, 0.14, 0.9, wool, 0, 1.43, 0);
      addBox(model, 0.24, 0.24, 0.2, wool, 0, 1.1, -0.68);

      const legs = [];
      [[0.3, 0.45], [-0.3, 0.45], [0.3, -0.45], [-0.3, -0.45]].forEach(([x, z]) => {
        const leg = addLimb(model, 0.2, 0.58, 0.2, skin, x, 0.58, z);
        addBox(leg, 0.27, 0.22, 0.27, wool, 0, -0.11, 0);
        addBox(leg, 0.22, 0.08, 0.22, skinDark, 0, -0.54, 0);
        legs.push(leg);
      });

      const head = addPivot(model, 0, 1.2, 0.66);
      addBox(head, 0.44, 0.46, 0.46, skin, 0, 0, 0.2);
      addBox(head, 0.48, 0.16, 0.34, wool, 0, 0.28, 0.06);
      addBox(head, 0.2, 0.14, 0.06, skinDark, 0, -0.1, 0.45);
      addEye(head, 0.13, 0.06, 0.43, 0.09);
      addEye(head, -0.13, 0.06, 0.43, 0.09);

      const earL = addBox(head, 0.22, 0.08, 0.12, skin, 0.3, 0.08, 0.06);
      earL.rotation.z = -0.4;
      const earR = addBox(head, 0.22, 0.08, 0.12, skin, -0.3, 0.08, 0.06);
      earR.rotation.z = 0.4;

      return { head, legs, tail: null };
    }

    function buildChicken(model) {
      const white = 0xf6f4ee;
      const yellow = 0xe8a620;
      const red = 0xd0262a;

      addBox(model, 0.4, 0.4, 0.58, white, 0, 0.44, 0);
      addBox(model, 0.22, 0.28, 0.14, 0xe9e5db, 0, 0.58, -0.34);

      const legs = [];
      [0.1, -0.1].forEach(x => {
        const leg = addLimb(model, 0.05, 0.24, 0.05, yellow, x, 0.24, 0.02);
        addBox(leg, 0.12, 0.03, 0.14, yellow, 0, -0.23, 0.04);
        legs.push(leg);
      });

      const head = addPivot(model, 0, 0.62, 0.26);
      addBox(head, 0.22, 0.3, 0.2, white, 0, 0.13, 0.02);
      addBox(head, 0.05, 0.08, 0.12, red, 0, 0.3, 0);
      addBox(head, 0.12, 0.06, 0.1, yellow, 0, 0.1, 0.15);
      addBox(head, 0.05, 0.1, 0.04, red, 0, 0, 0.12);
      addEye(head, 0.07, 0.17, 0.125, 0.05, false);
      addEye(head, -0.07, 0.17, 0.125, 0.05, false);

      const wings = [1, -1].map(side => {
        const wing = addPivot(model, side * 0.21, 0.58, 0);
        addBox(wing, 0.05, 0.26, 0.38, 0xe9e5db, side * 0.01, -0.13, 0);
        wing.userData.side = side;
        return wing;
      });

      return { head, legs, wings, headBaseZ: 0.26 };
    }

    // ----- Feindliche Modelle -----
    function buildZombie(model) {
      const skin = 0x5d8f4c;
      const skinDark = 0x4a7a3b;
      const shirt = 0x2f7390;
      const pants = 0x383a8f;

      const legs = [];
      [0.14, -0.14].forEach(x => {
        const leg = addLimb(model, 0.27, 0.72, 0.27, pants, x, 0.72, 0);
        addBox(leg, 0.29, 0.1, 0.3, 0x24244f, 0, -0.66, 0.01);
        legs.push(leg);
      });

      addBox(model, 0.56, 0.72, 0.3, shirt, 0, 1.08, 0);
      addBox(model, 0.24, 0.2, 0.32, skinDark, -0.1, 1.0, 0);
      addBox(model, 0.2, 0.14, 0.32, skinDark, 0.14, 1.28, 0);

      const arms = [];
      [0.43, -0.43].forEach(x => {
        const arm = addLimb(model, 0.26, 0.7, 0.26, skin, x, 1.38, 0);
        addBox(arm, 0.28, 0.3, 0.28, shirt, 0, -0.15, 0);
        arm.rotation.order = 'YXZ';
        arms.push(arm);
      });

      const head = addPivot(model, 0, 1.44, 0);
      addBox(head, 0.48, 0.48, 0.48, skin, 0, 0.24, 0);
      addBox(head, 0.5, 0.08, 0.5, skinDark, 0, 0.46, 0);
      addBox(head, 0.1, 0.07, 0.02, 0x161616, 0.12, 0.29, 0.245);
      addBox(head, 0.1, 0.07, 0.02, 0x161616, -0.12, 0.29, 0.245);
      addBox(head, 0.08, 0.08, 0.03, skinDark, 0, 0.2, 0.25);
      addBox(head, 0.22, 0.04, 0.02, 0x2c4a24, 0, 0.1, 0.245);

      return { head, legs, arms };
    }

    function buildSkeleton(model) {
      const bone = 0xdad7c8;
      const boneDark = 0xb4b1a1;
      const gap = 0x35342f;
      const socket = 0x1a1a1a;

      const legs = [];
      [0.13, -0.13].forEach(x => {
        const leg = addLimb(model, 0.14, 0.74, 0.14, bone, x, 0.74, 0);
        addBox(leg, 0.17, 0.09, 0.17, boneDark, 0, -0.38, 0);
        addBox(leg, 0.18, 0.08, 0.26, boneDark, 0, -0.7, 0.04);
        legs.push(leg);
      });

      addBox(model, 0.42, 0.12, 0.22, boneDark, 0, 0.8, 0);
      addBox(model, 0.38, 0.5, 0.16, gap, 0, 1.12, 0);
      [0.94, 1.06, 1.18, 1.3].forEach(y => addBox(model, 0.44, 0.07, 0.24, bone, 0, y, 0));
      addBox(model, 0.08, 0.54, 0.08, boneDark, 0, 1.12, -0.06);
      addBox(model, 0.54, 0.07, 0.14, boneDark, 0, 1.4, 0);

      const arms = [];
      [0.3, -0.3].forEach(x => {
        const arm = addLimb(model, 0.12, 0.7, 0.12, bone, x, 1.38, 0);
        addBox(arm, 0.14, 0.08, 0.14, boneDark, 0, -0.35, 0);
        addBox(arm, 0.14, 0.1, 0.14, boneDark, 0, -0.68, 0);
        arm.rotation.order = 'YXZ';
        arms.push(arm);
      });

      // Bogen in der linken Hand (arms[0]); Bogenachse = lokale Z-Achse des Arms
      const bow = addPivot(arms[0], 0, -0.68, 0);
      const wood = 0x6d4c2a;
      addBox(bow, 0.05, 0.09, 0.2, 0x4a3320, 0, 0, 0);
      const bowUpper = addBox(bow, 0.04, 0.05, 0.3, wood, 0, 0.04, 0.2);
      bowUpper.rotation.x = -0.35;
      const bowLower = addBox(bow, 0.04, 0.05, 0.3, wood, 0, 0.04, -0.2);
      bowLower.rotation.x = 0.35;
      addBox(bow, 0.015, 0.015, 0.66, 0xeeeeee, 0, 0.1, 0);

      // Angelegter Pfeil (nur beim Zielen sichtbar), zeigt entlang lokal -Y
      const nock = addPivot(bow, 0, 0, 0);
      addBox(nock, 0.025, 0.6, 0.025, 0x8b6b43, 0, -0.2, 0);
      addBox(nock, 0.05, 0.08, 0.05, 0x9a9a9a, 0, -0.52, 0);
      nock.visible = false;

      const head = addPivot(model, 0, 1.42, 0);
      addBox(head, 0.44, 0.44, 0.44, bone, 0, 0.22, 0);
      addBox(head, 0.1, 0.1, 0.02, socket, 0.1, 0.27, 0.225);
      addBox(head, 0.1, 0.1, 0.02, socket, -0.1, 0.27, 0.225);
      addBox(head, 0.06, 0.07, 0.02, socket, 0, 0.17, 0.225);
      addBox(head, 0.24, 0.06, 0.02, socket, 0, 0.08, 0.225);
      [-0.06, 0, 0.06].forEach(x => addBox(head, 0.03, 0.06, 0.025, bone, x, 0.08, 0.228));

      return { head, legs, arms, bow, nock };
    }

    function buildSpider(model) {
      const body = 0x2e2622;
      const abdomen = 0x3b2f2a;
      const stripe = 0x7a2a26;
      const legColor = 0x1f1a17;
      const eye = 0xe01818;
      const eyeGlow = 0xaa0000;

      addBox(model, 0.56, 0.42, 0.62, body, 0, 0.5, 0.06);
      addBox(model, 0.74, 0.56, 0.95, abdomen, 0, 0.56, -0.68);
      addBox(model, 0.3, 0.58, 0.5, stripe, 0, 0.56, -0.62);
      addBox(model, 0.52, 0.44, 0.46, body, 0, 0.5, 0.5);

      addBox(model, 0.1, 0.1, 0.02, eye, 0.13, 0.6, 0.74, eyeGlow);
      addBox(model, 0.1, 0.1, 0.02, eye, -0.13, 0.6, 0.74, eyeGlow);
      addBox(model, 0.06, 0.06, 0.02, eye, 0.04, 0.5, 0.74, eyeGlow);
      addBox(model, 0.06, 0.06, 0.02, eye, -0.04, 0.5, 0.74, eyeGlow);
      addBox(model, 0.05, 0.05, 0.02, eye, 0.2, 0.52, 0.74, eyeGlow);
      addBox(model, 0.05, 0.05, 0.02, eye, -0.2, 0.52, 0.74, eyeGlow);
      addBox(model, 0.05, 0.14, 0.05, 0xd2cab6, 0.09, 0.3, 0.74);
      addBox(model, 0.05, 0.14, 0.05, 0xd2cab6, -0.09, 0.3, 0.74);

      const legs = [];
      const baseFan = [0.75, 0.3, -0.25, -0.7];
      const zPositions = [0.38, 0.18, -0.02, -0.22];

      [1, -1].forEach(side => {
        for (let i = 0; i < 4; i++) {
          const pivot = addPivot(model, side * 0.25, 0.5, zPositions[i]);
          const upper = addPivot(pivot, 0, 0, 0);
          addBox(upper, 0.46, 0.09, 0.09, legColor, side * 0.23, 0, 0);
          const lower = addPivot(upper, side * 0.46, 0, 0);
          addBox(lower, 0.09, 0.66, 0.09, legColor, 0, -0.32, 0);
          upper.rotation.z = side * 0.35;
          pivot.rotation.y = -side * baseFan[i];

          legs.push({
            pivot,
            upper,
            side,
            base: baseFan[i],
            phase: ((i + (side > 0 ? 0 : 1)) % 2) * Math.PI,
          });
        }
      });

      return { head: null, legs };
    }

    const MOB_TYPES = {
      cow: {
        hostile: false, hp: 10, speed: 1.5, fleeSpeed: 3.6,
        radius: 0.45, height: 1.4, skittish: 0.35, stride: 5.7,
        turn: 3.5, deathLift: 0.45, deathStyle: 'fall', build: buildCow,
      },
      pig: {
        hostile: false, hp: 10, speed: 1.7, fleeSpeed: 3.8,
        radius: 0.4, height: 1.0, skittish: 0.6, stride: 6.5,
        turn: 4, deathLift: 0.38, deathStyle: 'fall', build: buildPig,
      },
      sheep: {
        hostile: false, hp: 8, speed: 1.6, fleeSpeed: 3.7,
        radius: 0.45, height: 1.35, skittish: 0.4, stride: 5.7,
        turn: 3.5, deathLift: 0.5, deathStyle: 'fall', build: buildSheep,
      },
      chicken: {
        hostile: false, hp: 4, speed: 1.8, fleeSpeed: 4.2,
        radius: 0.25, height: 0.85, skittish: 0.9, stride: 10,
        turn: 6, deathLift: 0.2, deathStyle: 'fall', build: buildChicken,
      },
      zombie: {
        hostile: true, hp: 20, speed: 3.0, fleeSpeed: 3.0,
        radius: 0.3, height: 1.9, skittish: 0, stride: 4.5,
        turn: 6, deathLift: 0.18, deathStyle: 'fall', build: buildZombie,
        damage: 3, attackCooldown: 1.1, attackRange: 1.5,
        stopDistance: 1.0, detect: 22,
      },
      skeleton: {
        hostile: true, hp: 20, speed: 2.6, fleeSpeed: 2.6,
        radius: 0.3, height: 1.85, skittish: 0, stride: 4.5,
        turn: 7, deathLift: 0.1, deathStyle: 'fall', build: buildSkeleton,
        damage: 3, attackCooldown: 1, attackRange: 0, stopDistance: 0, detect: 24,
      },
      spider: {
        hostile: true, hp: 16, speed: 5.0, fleeSpeed: 5.0,
        radius: 0.55, height: 0.8, skittish: 0, stride: 5,
        turn: 9, deathLift: 0.9, deathStyle: 'flip', build: buildSpider,
        damage: 2, attackCooldown: 0.9, attackRange: 1.5,
        stopDistance: 1.2, detect: 20,
      },
    };

    const PASSIVE_TYPES = ['cow', 'pig', 'sheep', 'chicken'];

    // ----- Mobs erzeugen / entfernen -----
    function createMob(type, x, y, z) {
      const def = MOB_TYPES[type];
      const group = new THREE.Group();
      const model = new THREE.Group();
      group.add(model);

      const parts = def.build(model);
      const meshes = [];

      model.traverse(object => {
        if (object.isMesh) {
          object.userData.mat = object.material;
          meshes.push(object);
        }
      });

      const startYaw = Math.random() * Math.PI * 2;
      group.position.set(x, y, z);
      group.rotation.y = startYaw;

      const id = nextMobId++;
      group.userData.mobId = id;
      scene.add(group);

      const mob = {
        id, type, def, group, model, parts, meshes,
        hp: def.hp,
        dead: false,
        deadTimer: 0,
        deadSide: Math.random() < 0.5 ? 1 : -1,
        yaw: startYaw,
        targetYaw: startYaw,
        moveOffset: 0,
        state: 'idle',
        stateTimer: 0.5 + Math.random() * 2,
        moving: false,
        curSpeed: def.speed,
        speedNow: 0,
        vy: 0,
        onGround: false,
        kx: 0,
        kz: 0,
        blockedHard: false,
        thinkTimer: Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        blend: 0,
        seed: Math.random() * 100,
        skittish: !def.hostile && Math.random() < def.skittish,
        threatX: 0,
        threatZ: 0,
        fleeJitter: 0,
        hurtTimer: 0,
        hurtLook: false,
        attackTimer: 1,
        swing: 0,
        hitPending: false,
        shootCooldown: 1.5 + Math.random() * 1.5,
        drawTimer: 0,
        drawAnim: 0,
        strafeDir: Math.random() < 0.5 ? 1 : -1,
        strafeTimer: 0,
        strafeMove: false,
        leapTimer: 2,
        aggroTimer: 0,
        unstickTimer: 0,
        unstickDir: 1,
        stuckCheck: 0,
        lastX: x,
        lastZ: z,
        los: false,
        grazing: 0,
        armPose: 0,
      };

      mobs.set(id, mob);
      return mob;
    }

    function removeMob(mob) {
      scene.remove(mob.group);
      mobs.delete(mob.id);
    }

    function setMobHurtLook(mob, on) {
      if (mob.hurtLook === on) return;
      mob.hurtLook = on;

      for (let i = 0; i < mob.meshes.length; i++) {
        const mesh = mob.meshes[i];
        mesh.material = on ? hurtMaterial : mesh.userData.mat;
      }
    }

    // ----- Kollision & Physik für Mobs -----
    function isSolidBlock(bx, by, bz) {
      return worldBlocks.has(blockKey(bx, by, bz));
    }

    function isChunkLoaded(x, z) {
      return chunks.has(
        chunkKey(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE))
      );
    }

    // y = Fußposition. Blöcke belegen [n - 0.5, n + 0.5].
    function mobCollides(x, y, z, radius, height) {
      const minX = Math.floor(x - radius + 0.5);
      const maxX = Math.floor(x + radius + 0.5);
      const minZ = Math.floor(z - radius + 0.5);
      const maxZ = Math.floor(z + radius + 0.5);
      const minY = Math.floor(y + 0.5 + 1e-6);
      const maxY = Math.floor(y + height + 0.5 - 1e-6);

      for (let bx = minX; bx <= maxX; bx++) {
        for (let by = minY; by <= maxY; by++) {
          for (let bz = minZ; bz <= maxZ; bz++) {
            if (worldBlocks.has(blockKey(bx, by, bz))) return true;
          }
        }
      }

      return false;
    }

    function mobMoveAxis(mob, axis, amount) {
      if (amount === 0) return false;

      const p = mob.group.position;
      const def = mob.def;
      const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.1));
      const step = amount / steps;

      for (let i = 0; i < steps; i++) {
        const nx = p.x + (axis === 'x' ? step : 0);
        const nz = p.z + (axis === 'z' ? step : 0);

        if (mobCollides(nx, p.y, nz, def.radius, def.height)) return true;

        p[axis] += step;
      }

      return false;
    }

    function mobMoveY(mob, amount) {
      const p = mob.group.position;
      const def = mob.def;

      mob.onGround = false;

      const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.1));
      const step = amount / steps;

      for (let i = 0; i < steps; i++) {
        if (mobCollides(p.x, p.y + step, p.z, def.radius, def.height)) {
          if (step < 0) {
            mob.onGround = true;
            const snapped = Math.floor(p.y - 0.5 + 1e-6) + 0.5;
            if (p.y - snapped < 0.15) p.y = snapped;
          }

          mob.vy = 0;
          return;
        }

        p.y += step;
      }
    }

    function hasGroundAhead(mob, yawAngle, distance = 0.9) {
      const p = mob.group.position;
      const bx = Math.round(p.x + Math.sin(yawAngle) * distance);
      const bz = Math.round(p.z + Math.cos(yawAngle) * distance);
      const feetBlock = Math.floor(p.y + 0.5 + 1e-6);

      for (let by = feetBlock - 1; by >= feetBlock - 3; by--) {
        if (isSolidBlock(bx, by, bz)) return true;
      }

      return false;
    }

    function hasLineOfSight(x0, y0, z0, x1, y1, z1) {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dz = z1 - z0;
      const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const steps = Math.ceil(length / 0.5);

      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (isSolidBlock(
          Math.round(x0 + dx * t),
          Math.round(y0 + dy * t),
          Math.round(z0 + dz * t)
        )) return false;
      }

      return true;
    }

    function stepMob(mob, dt) {
      const def = mob.def;
      const p = mob.group.position;

      // Aus Blöcken befreien (z. B. wenn ein Block auf den Mob gesetzt wurde)
      if (mobCollides(p.x, p.y, p.z, def.radius, def.height)) {
        p.y += 4 * dt;
        mob.vy = 0;
        mob.speedNow = 0;
        return;
      }

      // Drehung zur Zielrichtung
      const diff = angleDiff(mob.yaw, mob.targetYaw);
      const maxTurn = def.turn * (mob.state === 'flee' ? 1.6 : 1) * dt;
      mob.yaw += clamp(diff, -maxTurn, maxTurn);
      mob.group.rotation.y = mob.yaw;

      // Wunschgeschwindigkeit
      let wishX = 0;
      let wishZ = 0;

      if (mob.moving && !mob.dead) {
        const turnFactor = Math.abs(diff) > 1.3 ? 0.3 : 1;
        const moveYaw = mob.yaw + mob.moveOffset;
        mob.speedNow = mob.curSpeed * turnFactor;
        wishX = Math.sin(moveYaw) * mob.speedNow;
        wishZ = Math.cos(moveYaw) * mob.speedNow;
      } else {
        mob.speedNow = 0;
      }

      // Rückstoß / Sprungimpuls abklingen lassen
      const decay = Math.exp(-(mob.onGround ? 8 : 0.8) * dt);
      const vx = wishX + mob.kx;
      const vz = wishZ + mob.kz;
      mob.kx *= decay;
      mob.kz *= decay;

      let blocked = false;
      if (vx !== 0) blocked = mobMoveAxis(mob, 'x', vx * dt) || blocked;
      if (vz !== 0) blocked = mobMoveAxis(mob, 'z', vz * dt) || blocked;

      // Automatisch über 1 Block hohe Stufen springen
      mob.blockedHard = false;

      if (blocked && mob.moving && mob.onGround && !mob.dead) {
        const length = Math.hypot(wishX, wishZ) || 1;
        const ax = p.x + (wishX / length) * 0.4;
        const az = p.z + (wishZ / length) * 0.4;

        if (!mobCollides(ax, p.y + 1.02, az, def.radius, def.height)) {
          mob.vy = MOB_JUMP_VELOCITY;
        } else {
          mob.blockedHard = true;
        }
      }

      mob.vy = Math.max(-30, mob.vy - MOB_GRAVITY * dt);
      mobMoveY(mob, mob.vy * dt);
    }

    // ----- Spieler: Schaden, Tod, Respawn -----
    function killPlayer() {
      playerDead = true;
      respawnTimer = 3;
      knockX = 0;
      knockZ = 0;
      movementRef.current = { x: 0, y: 0 };
      jumpRef.current = false;
      setIsDead(true);
    }

    function respawnPlayer() {
      playerDead = false;
      playerHealth = PLAYER_MAX_HEALTH;
      invulnTimer = 3;
      sinceDamage = 10;
      regenTimer = 0;
      knockX = 0;
      knockZ = 0;

      camera.rotation.z = 0;
      camera.position.set(0, terrainHeight(0, 8) + EYE_HEIGHT + 0.5, 8);
      verticalVelocity = 0;
      canJump = false;

      lastPlayerX = camera.position.x;
      lastPlayerZ = camera.position.z;
      playerVelX = 0;
      playerVelZ = 0;
      playerSpeed = 0;

      for (let i = arrows.length - 1; i >= 0; i--) removeArrowAt(i);

      mobs.forEach(mob => {
        if (!mob.def.hostile) return;
        const p = mob.group.position;
        if (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 24) {
          removeMob(mob);
        }
      });

      updateChunks();
      previousChunkX = Math.floor(camera.position.x / CHUNK_SIZE);
      previousChunkZ = Math.floor(camera.position.z / CHUNK_SIZE);

      setHealth(PLAYER_MAX_HEALTH);
      setIsDead(false);
    }

    function damagePlayer(amount, sourceX, sourceZ) {
      if (playerDead || invulnTimer > 0) return;

      playerHealth = Math.max(0, playerHealth - amount);
      invulnTimer = 0.6;
      sinceDamage = 0;
      setHealth(playerHealth);

      setHurtFlash(true);
      clearTimeout(hurtTimeout);
      hurtTimeout = setTimeout(() => setHurtFlash(false), 180);

      const kx = camera.position.x - sourceX;
      const kz = camera.position.z - sourceZ;
      const length = Math.hypot(kx, kz) || 1;
      knockX = (kx / length) * 6;
      knockZ = (kz / length) * 6;

      if (playerHealth <= 0) killPlayer();
    }

    // ----- Mobs: Schaden & Tod -----
    function startFlee(mob, fromX, fromZ, duration) {
      mob.state = 'flee';
      mob.stateTimer = duration;
      mob.threatX = fromX;
      mob.threatZ = fromZ;
      mob.grazing = 0;
    }

    function killMob(mob) {
      mob.dead = true;
      mob.deadTimer = 0;
      mob.moving = false;
      mob.drawTimer = 0;
      if (mob.parts.nock) mob.parts.nock.visible = false;
      setMobHurtLook(mob, true);
    }

    function damageMob(mob, amount, sourceX, sourceZ) {
      if (mob.dead) return;

      mob.hp -= amount;

      const p = mob.group.position;
      const kx = p.x - sourceX;
      const kz = p.z - sourceZ;
      const length = Math.hypot(kx, kz) || 1;
      mob.kx += (kx / length) * 6;
      mob.kz += (kz / length) * 6;
      if (mob.onGround) mob.vy = 4;

      mob.hurtTimer = 0.25;
      setMobHurtLook(mob, true);

      if (mob.hp <= 0) {
        killMob(mob);
        return;
      }

      if (!mob.def.hostile) {
        startFlee(mob, sourceX, sourceZ, 4 + Math.random() * 2);
      } else {
        mob.aggroTimer = 12;
      }
    }

    function tryAttackMob() {
      const groups = [];

      mobs.forEach(mob => {
        if (mob.dead) return;
        const p = mob.group.position;
        if (
          Math.abs(p.x - camera.position.x) < 8 &&
          Math.abs(p.z - camera.position.z) < 8
        ) {
          groups.push(mob.group);
        }
      });

      if (groups.length === 0) return false;

      raycaster.setFromCamera(center, camera);
      const mobHits = raycaster.intersectObjects(groups, true);
      if (mobHits.length === 0) return false;

      const mobHit = mobHits[0];
      if (mobHit.distance > PLAYER_ATTACK_REACH) return false;

      // Liegt ein Block vor dem Mob, wird stattdessen der Block abgebaut
      const blockTarget = getTargetBlock();
      if (blockTarget && blockTarget.hit.distance < mobHit.distance) return false;

      let object = mobHit.object;
      while (object && object.userData.mobId === undefined) object = object.parent;

      const mob = object ? mobs.get(object.userData.mobId) : null;
      if (!mob) return false;

      if (attackCooldown > 0) return true;

      attackCooldown = PLAYER_ATTACK_COOLDOWN;
      damageMob(mob, PLAYER_ATTACK_DAMAGE, camera.position.x, camera.position.z);
      return true;
    }

    // ----- Pfeile -----
    function createArrowMesh() {
      const group = new THREE.Group();
      addBox(group, 0.04, 0.04, 0.7, 0x8b6b43, 0, 0, 0);
      addBox(group, 0.07, 0.07, 0.12, 0x9a9a9a, 0, 0, 0.4);
      addBox(group, 0.1, 0.02, 0.14, 0xf0f0f0, 0, 0, -0.32);
      addBox(group, 0.02, 0.1, 0.14, 0xf0f0f0, 0, 0, -0.32);
      return group;
    }

    function removeArrowAt(index) {
      const arrow = arrows[index];
      if (!arrow) return;
      scene.remove(arrow.mesh);
      arrows.splice(index, 1);
    }

    function fireArrow(mob) {
      const p = mob.group.position;
      const ox = p.x + Math.sin(mob.yaw) * 0.4;
      const oy = p.y + 1.45;
      const oz = p.z + Math.cos(mob.yaw) * 0.4;

      const dist = Math.hypot(camera.position.x - ox, camera.position.z - oz);
      const flightTime = Math.max(0.05, dist / ARROW_SPEED);

      // Teilweise Vorhalten, damit sich Ausweichen lohnt
      const tx = camera.position.x + playerVelX * flightTime * 0.6;
      const tz = camera.position.z + playerVelZ * flightTime * 0.6;
      const ty = camera.position.y - 0.5 + 0.5 * ARROW_GRAVITY * flightTime * flightTime;

      const direction = new THREE.Vector3(tx - ox, ty - oy, tz - oz).normalize();
      direction.x += (Math.random() - 0.5) * 0.06;
      direction.y += (Math.random() - 0.5) * 0.06;
      direction.z += (Math.random() - 0.5) * 0.06;
      direction.normalize();

      if (arrows.length >= MAX_ARROWS) removeArrowAt(0);

      const mesh = createArrowMesh();
      mesh.position.set(ox, oy, oz);
      mesh.lookAt(ox + direction.x, oy + direction.y, oz + direction.z);
      scene.add(mesh);

      arrows.push({
        mesh,
        vel: direction.multiplyScalar(ARROW_SPEED),
        life: 6,
        stuck: false,
        stuckTimer: 0,
      });
    }

    function updateArrows(dt) {
      for (let i = arrows.length - 1; i >= 0; i--) {
        const arrow = arrows[i];

        if (arrow.stuck) {
          arrow.stuckTimer -= dt;
          if (arrow.stuckTimer <= 0) removeArrowAt(i);
          continue;
        }

        arrow.life -= dt;
        if (arrow.life <= 0) {
          removeArrowAt(i);
          continue;
        }

        arrow.vel.y -= ARROW_GRAVITY * dt;

        const pos = arrow.mesh.position;
        const steps = Math.max(1, Math.ceil((arrow.vel.length() * dt) / 0.3));
        const stepDt = dt / steps;
        let consumed = false;

        for (let s = 0; s < steps; s++) {
          pos.addScaledVector(arrow.vel, stepDt);

          const feetY = camera.position.y - EYE_HEIGHT;

          if (
            !playerDead &&
            Math.abs(pos.x - camera.position.x) < 0.45 &&
            Math.abs(pos.z - camera.position.z) < 0.45 &&
            pos.y > feetY &&
            pos.y < feetY + PLAYER_HEIGHT + 0.1
          ) {
            damagePlayer(ARROW_DAMAGE, pos.x - arrow.vel.x * 0.1, pos.z - arrow.vel.z * 0.1);
            consumed = true;
            break;
          }

          if (isSolidBlock(Math.round(pos.x), Math.round(pos.y), Math.round(pos.z))) {
            pos.addScaledVector(arrow.vel, -stepDt * 0.5);
            arrow.stuck = true;
            arrow.stuckTimer = 4;
            break;
          }
        }

        if (consumed) {
          removeArrowAt(i);
          continue;
        }

        if (!arrow.stuck) {
          arrow.mesh.lookAt(
            pos.x + arrow.vel.x,
            pos.y + arrow.vel.y,
            pos.z + arrow.vel.z
          );
        }
      }
    }

    // ----- KI -----
    function startGraze(mob) {
      mob.grazing = !mob.def.hostile && Math.random() < 0.55 ? mob.stateTimer : 0;
    }

    function updateUnstick(mob, dt) {
      const p = mob.group.position;
      mob.unstickTimer -= dt;

      if (!mob.moving) {
        mob.stuckCheck = 0;
        mob.lastX = p.x;
        mob.lastZ = p.z;
        return;
      }

      mob.stuckCheck += dt;

      if (mob.stuckCheck >= 0.7) {
        const moved = Math.hypot(p.x - mob.lastX, p.z - mob.lastZ);

        if (moved < 0.2 && mob.unstickTimer <= 0) {
          mob.unstickTimer = 1;
          mob.unstickDir = Math.random() < 0.5 ? 1 : -1;
        }

        mob.stuckCheck = 0;
        mob.lastX = p.x;
        mob.lastZ = p.z;
      }
    }

    // Zufälliges Umherlaufen (Tiere und Feinde ohne Ziel)
    function aiWander(mob, think, speedMultiplier) {
      mob.moveOffset = 0;

      if (mob.state === 'walk') {
        mob.moving = true;
        mob.curSpeed = mob.def.speed * speedMultiplier;

        if (mob.stateTimer <= 0) {
          mob.state = 'idle';
          mob.stateTimer = 1.2 + Math.random() * 2.8;
          mob.moving = false;
          startGraze(mob);
        } else if (mob.blockedHard) {
          mob.targetYaw += (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.6);
        } else if (think && !hasGroundAhead(mob, mob.yaw)) {
          mob.targetYaw = mob.yaw + (Math.random() < 0.5 ? 1 : -1) * (1.6 + Math.random() * 1.2);
        }
      } else {
        mob.state = 'idle';
        mob.moving = false;

        if (mob.stateTimer <= 0) {
          if (Math.random() < 0.75) {
            mob.state = 'walk';
            mob.stateTimer = 2 + Math.random() * 4;
            mob.targetYaw = Math.random() * Math.PI * 2;
            mob.grazing = 0;
          } else {
            mob.stateTimer = 1.2 + Math.random() * 2.8;
            startGraze(mob);
          }
        }
      }
    }

    function aiPassive(mob, dist, think) {
      const def = mob.def;

      if (
        mob.state !== 'flee' &&
        mob.skittish &&
        !playerDead &&
        dist < 5.5 &&
        (playerSpeed > 1.2 || dist < 3)
      ) {
        startFlee(mob, camera.position.x, camera.position.z, 2.5 + Math.random() * 2);
      }

      if (mob.state === 'flee') {
        if (mob.skittish && !playerDead && dist < 10) {
          mob.threatX = camera.position.x;
          mob.threatZ = camera.position.z;
          if (dist < 6 && mob.stateTimer < 0.8) mob.stateTimer = 0.8;
        }

        if (mob.stateTimer <= 0) {
          mob.state = 'idle';
          mob.stateTimer = 1 + Math.random() * 2;
          mob.moving = false;
          return;
        }

        const p = mob.group.position;
        const base = Math.atan2(p.x - mob.threatX, p.z - mob.threatZ);

        if (think) {
          mob.fleeJitter = (Math.random() - 0.5) * 0.9;
          if (!hasGroundAhead(mob, base + mob.fleeJitter)) {
            mob.fleeJitter += (Math.random() < 0.5 ? 1 : -1) * 1.6;
          }
        }

        if (mob.blockedHard) {
          mob.fleeJitter += (Math.random() < 0.5 ? 1 : -1) * 1.3;
        }

        mob.targetYaw = base + mob.fleeJitter;
        mob.moving = true;
        mob.curSpeed = def.fleeSpeed;
        mob.moveOffset = 0;
        return;
      }

      aiWander(mob, think, 1);
    }

    function aiMelee(mob, dx, dz, dist, dyP, dt, think) {
      const def = mob.def;
      const detect = mob.aggroTimer > 0 ? 32 : def.detect;
      const hunting = !playerDead && dist < detect && Math.abs(dyP) < 12;

      if (!hunting) {
        if (mob.state === 'chase') {
          mob.state = 'idle';
          mob.stateTimer = 0.6 + Math.random();
          mob.moving = false;
        }
        aiWander(mob, think, 0.6);
        return;
      }

      mob.state = 'chase';
      updateUnstick(mob, dt);

      const yawToPlayer = Math.atan2(dx, dz);
      mob.targetYaw = yawToPlayer + (mob.unstickTimer > 0 ? mob.unstickDir * 1.2 : 0);
      mob.moveOffset = 0;
      mob.curSpeed = def.speed;
      mob.moving = dist > def.stopDistance;

      // Sprungangriff der Spinne
      if (
        mob.type === 'spider' &&
        mob.leapTimer <= 0 &&
        mob.onGround &&
        dist > 2.6 &&
        dist < 5.5 &&
        Math.abs(dyP) < 1.2
      ) {
        mob.kx += Math.sin(yawToPlayer) * 8;
        mob.kz += Math.cos(yawToPlayer) * 8;
        mob.vy = 6.2;
        mob.leapTimer = 3 + Math.random() * 2;
      }

      // Nahkampfangriff mit Abklingzeit (kein Schaden pro Frame)
      if (mob.attackTimer <= 0 && dist < def.attackRange && Math.abs(dyP) < 1.7) {
        mob.attackTimer = def.attackCooldown;
        mob.swing = 0.4;
        mob.hitPending = true;
      }
    }

    function aiSkeleton(mob, dx, dz, dist, dyP, dt, think) {
      const def = mob.def;
      const p = mob.group.position;
      const detect = mob.aggroTimer > 0 ? 34 : def.detect;
      const hunting = !playerDead && dist < detect && Math.abs(dyP) < 14;

      if (!hunting) {
        mob.drawTimer = 0;
        if (mob.state === 'chase') {
          mob.state = 'idle';
          mob.stateTimer = 0.6 + Math.random();
          mob.moving = false;
        }
        aiWander(mob, think, 0.6);
        return;
      }

      mob.state = 'chase';

      if (think) {
        mob.los = hasLineOfSight(
          p.x, p.y + 1.5, p.z,
          camera.position.x, camera.position.y - 0.3, camera.position.z
        );
      }

      mob.targetYaw = Math.atan2(dx, dz);
      mob.curSpeed = def.speed;
      mob.moveOffset = 0;

      // Bogen spannen und schießen
      if (mob.drawTimer > 0) {
        mob.moving = false;
        mob.drawTimer -= dt;

        if (mob.drawTimer <= 0) {
          fireArrow(mob);
          mob.shootCooldown = 1.4 + Math.random();
        }
        return;
      }

      updateUnstick(mob, dt);
      mob.moving = false;

      if (dist < 6) {
        mob.moving = true;
        mob.moveOffset = Math.PI;
      } else if (dist > 15 || !mob.los) {
        mob.moving = true;
        mob.moveOffset = mob.unstickTimer > 0 ? mob.unstickDir * 1.2 : 0;
      } else {
        if (mob.strafeTimer <= 0) {
          mob.strafeTimer = 1.2 + Math.random() * 1.5;
          mob.strafeDir = Math.random() < 0.5 ? 1 : -1;
          mob.strafeMove = Math.random() < 0.6;
        }

        if (mob.strafeMove) {
          mob.moving = true;
          mob.moveOffset = mob.strafeDir * Math.PI * 0.5;
          mob.curSpeed = def.speed * 0.7;
        }
      }

      if (mob.los && mob.shootCooldown <= 0 && dist < 22 && dist > 3) {
        mob.drawTimer = 1;
      }
    }

    function runAI(mob, dt, dx, dz, dist, dyP, think) {
      mob.stateTimer -= dt;
      mob.attackTimer -= dt;
      mob.shootCooldown -= dt;
      mob.aggroTimer -= dt;
      mob.strafeTimer -= dt;
      mob.leapTimer -= dt;
      mob.swing = Math.max(0, mob.swing - dt);

      // Treffer erst in der Mitte der Angriffsanimation
      if (mob.hitPending && mob.swing < 0.22) {
        mob.hitPending = false;
        const p = mob.group.position;

        if (
          !playerDead &&
          dist < mob.def.attackRange + 0.5 &&
          Math.abs(dyP) < 1.9
        ) {
          damagePlayer(mob.def.damage, p.x, p.z);
        }
      }

      if (!mob.def.hostile) aiPassive(mob, dist, think);
      else if (mob.type === 'skeleton') aiSkeleton(mob, dx, dz, dist, dyP, dt, think);
      else aiMelee(mob, dx, dz, dist, dyP, dt, think);
    }

    // ----- Animationen -----
    function animateQuadruped(mob, dt, time) {
      const { head, legs, tail } = mob.parts;

      legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(mob.phase + QUAD_PHASES[i]) * 0.75 * mob.blend;
      });

      if (mob.state !== 'idle') mob.grazing = 0;
      else if (mob.grazing > 0) mob.grazing -= dt;

      const targetPitch = mob.grazing > 0
        ? 0.85
        : Math.sin(time * 0.9) * 0.07 + Math.sin(mob.phase * 2) * 0.05 * mob.blend;

      head.rotation.x += (targetPitch - head.rotation.x) * Math.min(1, dt * 5);

      if (tail) {
        tail.rotation.x = 0.25 + Math.sin(time * 2.4) * 0.12 + Math.sin(mob.phase) * 0.15 * mob.blend;
        tail.rotation.z = Math.sin(time * 1.6) * 0.25;
      }

      mob.model.position.y = Math.abs(Math.sin(mob.phase)) * 0.025 * mob.blend;
    }

    function animateChicken(mob, dt, time) {
      const { head, legs, wings, headBaseZ } = mob.parts;

      legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(mob.phase + i * Math.PI) * 0.9 * mob.blend;
      });

      if (mob.state !== 'idle') mob.grazing = 0;
      else if (mob.grazing > 0) mob.grazing -= dt;

      const peck = mob.grazing > 0 ? Math.max(0, Math.sin(time * 7)) * 0.9 : 0;
      const targetPitch = peck + Math.sin(time * 1.3) * 0.05;
      head.rotation.x += (targetPitch - head.rotation.x) * Math.min(1, dt * 14);
      head.position.z = headBaseZ + Math.sin(mob.phase * 2) * 0.04 * mob.blend;

      const fleeing = mob.state === 'flee';

      wings.forEach(wing => {
        const flap = fleeing
          ? 0.55 + Math.abs(Math.sin(time * 26)) * 0.75
          : 0.06 + Math.sin(time * 2) * 0.02;
        wing.rotation.z = wing.userData.side * flap;
      });

      mob.model.position.y = Math.abs(Math.sin(mob.phase)) * 0.02 * mob.blend;
    }

    function animateZombie(mob, dt, time) {
      const { head, legs, arms } = mob.parts;

      legs[0].rotation.x = Math.sin(mob.phase) * 0.9 * mob.blend;
      legs[1].rotation.x = -Math.sin(mob.phase) * 0.9 * mob.blend;

      const aggressive = mob.state === 'chase' ? 1 : 0;
      mob.armPose += (aggressive - mob.armPose) * Math.min(1, dt * 6);

      const attackT = mob.swing > 0 ? 1 - mob.swing / 0.4 : 0;
      const slam = mob.swing > 0 ? Math.sin(attackT * Math.PI) * 0.9 : 0;

      arms.forEach((arm, i) => {
        const base = -0.35 - 1.1 * mob.armPose;
        arm.rotation.x = base - slam +
          Math.sin(time * 1.6 + i * Math.PI) * 0.05 +
          Math.sin(mob.phase + (i === 0 ? Math.PI : 0)) * 0.08 * mob.blend;
        arm.rotation.y = (i === 0 ? -1 : 1) * 0.05;
      });

      head.rotation.x = Math.sin(time * 0.8) * 0.05 - 0.1 * mob.armPose;
      mob.model.position.y = Math.abs(Math.sin(mob.phase)) * 0.04 * mob.blend;
    }

    function animateSkeleton(mob, dt, time) {
      const { head, legs, arms, nock } = mob.parts;

      legs[0].rotation.x = Math.sin(mob.phase) * 0.9 * mob.blend;
      legs[1].rotation.x = -Math.sin(mob.phase) * 0.9 * mob.blend;

      const draw = mob.drawTimer > 0 ? 1 - mob.drawTimer : 0;
      mob.drawAnim += (draw - mob.drawAnim) * Math.min(1, dt * (draw > mob.drawAnim ? 8 : 25));

      const aiming = mob.state === 'chase' ? 1 : 0;
      mob.armPose += (aiming - mob.armPose) * Math.min(1, dt * 6);

      // Bogenarm (links)
      arms[0].rotation.x = -0.6 - 0.55 * mob.armPose - 0.4 * mob.drawAnim +
        Math.sin(time * 1.4) * 0.03;
      arms[0].rotation.y = -0.1 * mob.armPose;

      // Zugarm (rechts)
      arms[1].rotation.x = -0.3 - 1.2 * mob.drawAnim +
        Math.sin(mob.phase) * 0.35 * mob.blend * (1 - mob.drawAnim);
      arms[1].rotation.y = 0.6 * mob.drawAnim;

      nock.visible = mob.drawTimer > 0;

      head.rotation.x = Math.sin(time * 0.7) * 0.04;
      mob.model.position.y = Math.abs(Math.sin(mob.phase)) * 0.03 * mob.blend;
    }

    function animateSpider(mob, dt, time) {
      mob.parts.legs.forEach(leg => {
        const wave = Math.sin(mob.phase + leg.phase);
        const twitch = Math.sin(time * 2 + leg.phase) * 0.03;
        const fan = leg.base + wave * 0.38 * mob.blend + twitch;
        const lift = Math.max(0, Math.cos(mob.phase + leg.phase)) * 0.22 * mob.blend;

        leg.pivot.rotation.y = -leg.side * fan;
        leg.upper.rotation.z = leg.side * (0.35 + lift);
      });

      const lunge = mob.swing > 0 ? Math.sin((1 - mob.swing / 0.4) * Math.PI) * 0.3 : 0;
      mob.model.position.z = lunge;
      mob.model.position.y = Math.abs(Math.sin(mob.phase * 2)) * 0.02 * mob.blend;
    }

    function animateMob(mob, dt, dx, dz, dist) {
      const def = mob.def;
      const time = mobTime + mob.seed;

      const targetBlend = mob.speedNow > 0.05 ? 1 : 0;
      mob.blend += (targetBlend - mob.blend) * Math.min(1, dt * 10);
      mob.phase += mob.speedNow * dt * def.stride;

      // Rückschlag-Reaktion bei Treffern
      mob.model.rotation.x = mob.hurtTimer > 0 ? -0.3 * (mob.hurtTimer / 0.25) : 0;

      // Kopf folgt dem Spieler
      const head = mob.parts.head;

      if (head) {
        let lookYaw = 0;

        if (dist < 10 && mob.state !== 'flee' && !playerDead) {
          lookYaw = clamp(angleDiff(mob.yaw, Math.atan2(dx, dz)), -0.9, 0.9);
        }

        head.rotation.y += (lookYaw - head.rotation.y) * Math.min(1, dt * 6);
      }

      switch (mob.type) {
        case 'cow':
        case 'pig':
        case 'sheep':
          animateQuadruped(mob, dt, time);
          break;
        case 'chicken':
          animateChicken(mob, dt, time);
          break;
        case 'zombie':
          animateZombie(mob, dt, time);
          break;
        case 'skeleton':
          animateSkeleton(mob, dt, time);
          break;
        case 'spider':
          animateSpider(mob, dt, time);
          break;
        default:
          break;
      }
    }

    function animateDeadMob(mob) {
      const def = mob.def;
      const t = Math.min(1, mob.deadTimer / 0.45);
      const ease = 1 - (1 - t) * (1 - t);

      mob.model.rotation.x = 0;
      mob.model.rotation.z = def.deathStyle === 'flip'
        ? Math.PI * ease
        : (Math.PI / 2) * ease * mob.deadSide;
      mob.model.position.y = def.deathLift * ease;

      const fadeStart = DEATH_DURATION - 0.4;

      if (mob.deadTimer > fadeStart) {
        const scale = Math.max(0.001, (DEATH_DURATION - mob.deadTimer) / 0.4);
        mob.model.scale.setScalar(scale);
      }
    }

    // ----- Spawnen -----
    const NO_SPAWN_BLOCKS = new Set([
      'leaves', 'oak_leaves', 'oak_log', 'wood', 'glass', 'glass_blue',
      'glass_green', 'glass_purple', 'lantern', 'glowstone',
    ]);

    function findGround(x, z, hostile) {
      const top = terrainHeight(x, z) + 14;

      for (let by = top; by >= 0; by--) {
        const entry = worldBlocks.get(blockKey(x, by, z));
        if (!entry) continue;

        if (NO_SPAWN_BLOCKS.has(entry.type)) return null;
        if (!hostile && entry.type !== 'grass') return null;

        return { x, y: by + 0.5, z };
      }

      return null;
    }

    function countMobs(hostile) {
      let count = 0;

      mobs.forEach(mob => {
        if (!mob.dead && mob.def.hostile === hostile) count++;
      });

      return count;
    }

    function isNearOtherMob(x, z) {
      let near = false;

      mobs.forEach(mob => {
        const p = mob.group.position;
        if (Math.hypot(p.x - x, p.z - z) < 1.3) near = true;
      });

      return near;
    }

    function trySpawnGroup(hostile, minDistance, maxDistance) {
      const angle = Math.random() * Math.PI * 2;
      const distance = minDistance + Math.random() * (maxDistance - minDistance);
      const x = Math.round(camera.position.x + Math.sin(angle) * distance);
      const z = Math.round(camera.position.z + Math.cos(angle) * distance);

      if (!isChunkLoaded(x, z)) return 0;

      let type;

      if (hostile) {
        const roll = Math.random();
        type = roll < 0.45 ? 'zombie' : roll < 0.75 ? 'skeleton' : 'spider';
      } else {
        type = PASSIVE_TYPES[Math.floor(Math.random() * PASSIVE_TYPES.length)];
      }

      const def = MOB_TYPES[type];
      const groupSize = hostile
        ? 1
        : type === 'chicken'
          ? 2 + Math.floor(Math.random() * 3)
          : 1 + Math.floor(Math.random() * 3);

      let spawned = 0;

      for (let i = 0; i < groupSize; i++) {
        if (mobs.size >= MAX_MOBS_TOTAL) break;
        if (!hostile && countMobs(false) >= MAX_PASSIVE_MOBS) break;

        const ox = x + (i === 0 ? 0 : Math.round((Math.random() - 0.5) * 5));
        const oz = z + (i === 0 ? 0 : Math.round((Math.random() - 0.5) * 5));

        if (!isChunkLoaded(ox, oz)) continue;
        if (Math.hypot(ox - camera.position.x, oz - camera.position.z) < 6) continue;

        const ground = findGround(ox, oz, hostile);
        if (!ground) continue;

        if (mobCollides(ground.x, ground.y + 0.02, ground.z, def.radius, def.height)) continue;
        if (isNearOtherMob(ground.x, ground.z)) continue;

        createMob(type, ground.x, ground.y + 0.02, ground.z);
        spawned++;
      }

      return spawned;
    }

    function spawnInitialMobs() {
      for (let i = 0; i < 12; i++) {
        if (countMobs(false) >= MAX_PASSIVE_MOBS) break;
        trySpawnGroup(false, 8, SPAWN_MAX);
      }
    }

    // ----- Hauptupdate -----
    function updateMobs(dt) {
      mobTime += dt;
      mobGameTime += dt;

      const px = camera.position.x;
      const pz = camera.position.z;
      const py = camera.position.y - EYE_HEIGHT;

      spawnTimer -= dt;

      if (spawnTimer <= 0) {
        spawnTimer = SPAWN_INTERVAL;

        if (mobs.size < MAX_MOBS_TOTAL) {
          if (countMobs(false) < MAX_PASSIVE_MOBS) {
            trySpawnGroup(false, SPAWN_MIN_PASSIVE, SPAWN_MAX);
          }

          if (
            mobGameTime > HOSTILE_GRACE_TIME &&
            countMobs(true) < MAX_HOSTILE_MOBS &&
            Math.random() < 0.6
          ) {
            trySpawnGroup(true, SPAWN_MIN_HOSTILE, SPAWN_MAX);
          }
        }
      }

      mobs.forEach(mob => {
        const p = mob.group.position;
        const dx = px - p.x;
        const dz = pz - p.z;
        const dist = Math.hypot(dx, dz);

        // Zu weit weg oder ins Leere gefallen: kontrolliert entfernen
        if (dist > DESPAWN_DISTANCE || p.y < -20) {
          removeMob(mob);
          return;
        }

        // Chunk nicht geladen: Mob einfrieren, damit er nicht durch die Welt fällt
        if (!isChunkLoaded(p.x, p.z)) return;

        if (mob.dead) {
          mob.deadTimer += dt;
          stepMob(mob, dt);
          animateDeadMob(mob);

          if (mob.deadTimer >= DEATH_DURATION) removeMob(mob);
          return;
        }

        if (mob.hurtTimer > 0) {
          mob.hurtTimer -= dt;
          if (mob.hurtTimer <= 0) setMobHurtLook(mob, false);
        }

        mob.thinkTimer -= dt;
        let think = false;

        if (mob.thinkTimer <= 0) {
          think = true;
          mob.thinkTimer = dist > 24 ? 0.45 : 0.12 + Math.random() * 0.06;
        }

        runAI(mob, dt, dx, dz, dist, py - p.y, think);
        stepMob(mob, dt);

        if (dist < ANIMATION_DISTANCE) animateMob(mob, dt, dx, dz, dist);
      });
    }
    function mineBlock() {
      if (!isPlaying() || playerDead) return;

      // Zuerst prüfen, ob ein Mob angegriffen wird
      if (tryAttackMob()) return;

      const target = getTargetBlock();
      if (!target) return;

      const { block } = target;
      const key = blockKey(block.x, block.y, block.z);

      removedBlocks.add(key);
      placedBlocks.delete(key);
      rebuildBlockChunk(block.x, block.z);

      sendMessage({
        type: 'block',
        x: block.x,
        y: block.y,
        z: block.z,
        block: 'air',
      });
    }

    function placeBlock() {
      if (!isPlaying() || playerDead) return;

      const target = getTargetBlock();
      if (!target) return;

      const { hit, block } = target;
      if (!hit.face) return;

      const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);

      const x = Math.round(block.x + normal.x);
      const y = Math.round(block.y + normal.y);
      const z = Math.round(block.z + normal.z);
      const key = blockKey(x, y, z);

      const existing = worldBlocks.get(key);

      worldBlocks.set(key, {
        type: BLOCKS[selectedSlotRef.current].id,
        owner: 'placement-test',
      });

      const overlapsPlayer = collidesAt(
        camera.position.x,
        camera.position.y,
        camera.position.z
      );

      if (existing) worldBlocks.set(key, existing);
      else worldBlocks.delete(key);

      if (overlapsPlayer) return;

      const type = BLOCKS[selectedSlotRef.current].id;
      removedBlocks.delete(key);
      placedBlocks.set(key, type);
      rebuildBlockChunk(x, z);

      sendMessage({
        type: 'block',
        x,
        y,
        z,
        block: type,
      });
    }

    actionRef.current.mine = mineBlock;
    actionRef.current.place = placeBlock;

    function onMouseDown(event) {
      if (event.button === 0) mineBlock();
      if (event.button === 2) placeBlock();
    }

    function onContextMenu(event) {
      event.preventDefault();
    }

    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    // Animation
    const clock = new THREE.Clock();
    let animationId;
    let previousChunkX = null;
    let previousChunkZ = null;

    function animate() {
      animationId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);

      attackCooldown = Math.max(0, attackCooldown - delta);
      invulnTimer = Math.max(0, invulnTimer - delta);
      sinceDamage += delta;

      if (playerDead) {
        // Todesphase: Kamera kippt zur Seite, danach Respawn
        respawnTimer -= delta;
        camera.rotation.z = Math.min(0.7, camera.rotation.z + delta * 1.5);
        if (respawnTimer <= 0) respawnPlayer();
      } else if (isPlaying()) {
        const direction = new THREE.Vector3();
        camera.getWorldDirection(direction);

        const forward = new THREE.Vector3(direction.x, 0, direction.z).normalize();
        const right = new THREE.Vector3()
          .crossVectors(forward, new THREE.Vector3(0, 1, 0))
          .normalize();

        let moveX = 0;
        let moveZ = 0;

        if (mobilePlaying) {
          const input = movementRef.current;
          moveX += forward.x * -input.y + right.x * input.x;
          moveZ += forward.z * -input.y + right.z * input.x;
        } else {
          if (keys.KeyW) {
            moveX += forward.x;
            moveZ += forward.z;
          }
          if (keys.KeyS) {
            moveX -= forward.x;
            moveZ -= forward.z;
          }
          if (keys.KeyA) {
            moveX -= right.x;
            moveZ -= right.z;
          }
          if (keys.KeyD) {
            moveX += right.x;
            moveZ += right.z;
          }
        }

        const moveLength = Math.sqrt(moveX * moveX + moveZ * moveZ);

        if (moveLength > 0) {
          moveX /= Math.max(1, moveLength);
          moveZ /= Math.max(1, moveLength);

          moveAxis('x', moveX * MOVE_SPEED * delta);
          moveAxis('z', moveZ * MOVE_SPEED * delta);
        }

        if ((keys.Space || jumpRef.current) && canJump) {
          verticalVelocity = JUMP_STRENGTH;
          canJump = false;
        }

        verticalVelocity -= GRAVITY * delta;
        moveAxis('y', verticalVelocity * delta);

        // Rückstoß durch Treffer
        if (knockX !== 0 || knockZ !== 0) {
          moveAxis('x', knockX * delta);
          moveAxis('z', knockZ * delta);

          const knockDecay = Math.exp(-9 * delta);
          knockX *= knockDecay;
          knockZ *= knockDecay;

          if (Math.abs(knockX) < 0.05 && Math.abs(knockZ) < 0.05) {
            knockX = 0;
            knockZ = 0;
          }
        }
      }

      // Spielergeschwindigkeit (wird von der Tier-KI und den Pfeilen genutzt)
      if (delta > 0) {
        const velX = (camera.position.x - lastPlayerX) / delta;
        const velZ = (camera.position.z - lastPlayerZ) / delta;
        playerVelX += (velX - playerVelX) * 0.25;
        playerVelZ += (velZ - playerVelZ) * 0.25;
        playerSpeed = Math.hypot(playerVelX, playerVelZ);
      }

      lastPlayerX = camera.position.x;
      lastPlayerZ = camera.position.z;

      // Mobs, Pfeile und Regeneration nur simulieren, solange gespielt wird
      if (isPlaying()) {
        if (!playerDead && playerHealth < PLAYER_MAX_HEALTH && sinceDamage > 6) {
          regenTimer += delta;

          if (regenTimer >= 2.5) {
            regenTimer = 0;
            playerHealth = Math.min(PLAYER_MAX_HEALTH, playerHealth + 1);
            setHealth(playerHealth);
          }
        } else {
          regenTimer = 0;
        }

        updateMobs(delta);
        updateArrows(delta);
      }

      // Spielerposition alle 100 ms an den Server senden
      const now = performance.now();

      if (
        socket &&
        socket.readyState === WebSocket.OPEN &&
        playerId &&
        now - lastMoveSent >= 100
      ) {
        lastMoveSent = now;

        sendMessage({
          type: 'move',
          x: camera.position.x,
          y: camera.position.y,
          z: camera.position.z,
          yaw: camera.rotation.y,
          pitch: camera.rotation.x,
        });
      }

      const currentChunkX = Math.floor(camera.position.x / CHUNK_SIZE);
      const currentChunkZ = Math.floor(camera.position.z / CHUNK_SIZE);

      if (
        currentChunkX !== previousChunkX ||
        currentChunkZ !== previousChunkZ
      ) {
        previousChunkX = currentChunkX;
        previousChunkZ = currentChunkZ;
        updateChunks();
      }

      water.position.x = camera.position.x;
      water.position.z = camera.position.z;

      if (waterMaterial.userData.shader) {
        waterMaterial.userData.shader.uniforms.uTime.value = clock.elapsedTime;
      }

      renderer.render(scene, camera);
    }

    updateChunks();

    previousChunkX = Math.floor(camera.position.x / CHUNK_SIZE);
    previousChunkZ = Math.floor(camera.position.z / CHUNK_SIZE);

    spawnInitialMobs();
    connectToRoom();
    animate();

    function onResize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }

    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animationId);

      if (socket) {
        socket.close();
      }

      if (socketRef.current === socket) {
        socketRef.current = null;
      }

      controls.unlock();
      controls.dispose();

      renderer.domElement.removeEventListener('click', onCanvasClick);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);

      mount.removeEventListener('pointerdown', onTouchLookStart);
      mount.removeEventListener('pointermove', onTouchLookMove);
      mount.removeEventListener('pointerup', onTouchLookEnd);
      mount.removeEventListener('pointercancel', onTouchLookEnd);

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);

      chunks.forEach(chunk => {
        chunk.meshes.forEach(mesh => scene.remove(mesh));
      });

      remotePlayers.forEach(group => {
        scene.remove(group);
        group.traverse(object => {
          if (object.geometry) object.geometry.dispose();
          if (object.material) object.material.dispose();
        });
      });

      // Mob-System aufräumen (Geometrie und Materialien sind geteilt)
      clearTimeout(hurtTimeout);

      mobs.forEach(mob => scene.remove(mob.group));
      mobs.clear();

      arrows.forEach(arrow => scene.remove(arrow.mesh));
      arrows.length = 0;

      mobBoxGeometry.dispose();
      mobMaterialCache.forEach(material => material.dispose());
      mobMaterialCache.clear();
      hurtMaterial.dispose();

      scene.remove(water);

      cubeGeometry.dispose();
      waterGeometry.dispose();
      waterMaterial.dispose();

      Object.values(textures).forEach(texture => texture.dispose());
      Object.values(materials).forEach(material => material.dispose());

      renderer.dispose();

      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }

      actionRef.current = {};
    };
  }, [gameStarted, roomName]);

  const visibleBlocks = BLOCKS.slice(0, HOTBAR_SIZE);

  function startJoystick(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    updateJoystick(event);
  }

  function updateJoystick(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;

    const max = rect.width * 0.34;
    const length = Math.sqrt(dx * dx + dy * dy);

    if (length > max) {
      dx = (dx / length) * max;
      dy = (dy / length) * max;
    }

    const x = dx / max;
    const y = dy / max;

    movementRef.current = { x, y };
    setJoystick({ x: dx, y: dy });
  }

  function stopJoystick() {
    movementRef.current = { x: 0, y: 0 };
    setJoystick({ x: 0, y: 0 });
  }

  // Raum-Auswahl
  if (!gameStarted) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background:
            'radial-gradient(circle at top, #315d45 0%, #17251d 55%, #101713 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          fontFamily: 'Arial, sans-serif',
          color: 'white',
        }}
      >
        <form
          onSubmit={enterRoom}
          style={{
            width: 'min(440px, 100%)',
            padding: 30,
            borderRadius: 18,
            background: 'rgba(15, 25, 19, 0.94)',
            border: '1px solid rgba(255,255,255,0.2)',
            boxShadow: '0 20px 70px rgba(0,0,0,0.45)',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 8 }}>🌲</div>

          <h1
            style={{
              margin: '0 0 8px',
              fontSize: 32,
              letterSpacing: 2,
            }}
          >
            EINEFICHTE
          </h1>

          <p style={{ color: '#a9c4ad', marginBottom: 28 }}>
            MINI MINECRAFT MULTIPLAYER
          </p>

          <label
            htmlFor="room-name"
            style={{
              display: 'block',
              textAlign: 'left',
              marginBottom: 9,
              fontWeight: 'bold',
            }}
          >
            Name deines privaten Raums
          </label>

          <input
            id="room-name"
            value={roomName}
            onChange={event => setRoomName(event.target.value)}
            placeholder="z. B. Fichtenwald"
            maxLength={40}
            autoComplete="off"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: 14,
              borderRadius: 8,
              border: '1px solid #65816b',
              background: '#202e24',
              color: 'white',
              fontSize: 16,
              outline: 'none',
              marginBottom: 16,
            }}
          />

          <button
            type="submit"
            style={{
              width: '100%',
              padding: 15,
              border: 'none',
              borderRadius: 8,
              background: '#4c965c',
              color: 'white',
              fontSize: 16,
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            RAUM ERSTELLEN / BEITRETEN
          </button>

          {connectionMessage && (
            <p
              style={{
                color: '#ffbd86',
                fontSize: 13,
                lineHeight: 1.5,
                marginTop: 16,
              }}
            >
              {connectionMessage}
            </p>
          )}

          <div
            style={{
              marginTop: 22,
              color: '#9bad9e',
              fontSize: 12,
              lineHeight: 1.7,
            }}
          >
            Teile den Raumnamen mit deinen Freunden.
            <br />
            Jeder mit demselben Namen kann beitreten.
            <br />
            Bis zu 5 Spieler pro Raum.
          </div>
        </form>
      </div>
    );
  }
  return (
    <div
      ref={mountRef}
      style={{
        position: 'fixed',
        inset: 0,
        overflow: 'hidden',
        background: '#87b8d8',
        cursor: isMobile ? 'default' : 'crosshair',
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      {/* Raumstatus */}
      <div
        data-touch-control
        style={{
          position: 'absolute',
          top: 14,
          left: 14,
          zIndex: 12,
          padding: '9px 13px',
          borderRadius: 8,
          background: 'rgba(15,15,15,0.76)',
          color: 'white',
          fontFamily: 'Arial',
          fontSize: 12,
          lineHeight: 1.6,
          pointerEvents: 'none',
        }}
      >
        <div>
          <strong>Raum:</strong> {roomName}
        </div>
        <div>
          <strong>Spieler:</strong> {playerCount}/5
        </div>
        <div
          style={{
            color:
              connectionStatus === 'connected'
                ? '#80e69a'
                : connectionStatus === 'error'
                  ? '#ff8585'
                  : '#ffd27b',
          }}
        >
          {connectionStatus === 'connected'
            ? 'Verbunden'
            : connectionStatus === 'connecting'
              ? 'Verbinde ...'
              : connectionStatus === 'error'
                ? 'Verbindungsfehler'
                : 'Getrennt'}
        </div>
      </div>

      {/* Raum verlassen */}
      <button
        data-touch-control
        onClick={leaveRoom}
        style={{
          position: 'absolute',
          top: 14,
          right: 14,
          zIndex: 13,
          padding: '9px 12px',
          borderRadius: 8,
          background: 'rgba(15,15,15,0.78)',
          color: 'white',
          border: '1px solid rgba(255,255,255,0.5)',
          cursor: 'pointer',
          fontWeight: 'bold',
        }}
      >
        RAUM VERLASSEN
      </button>

      {/* Fadenkreuz */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: 'white',
          fontSize: 25,
          fontFamily: 'Arial',
          textShadow: '1px 1px 3px black',
          pointerEvents: 'none',
          zIndex: 2,
        }}
      >
        +
      </div>

      {/* Schadens-Blitz */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 6,
          pointerEvents: 'none',
          background:
            'radial-gradient(circle, rgba(200,0,0,0) 40%, rgba(200,0,0,0.6) 100%)',
          opacity: hurtFlash ? 1 : 0,
          transition: 'opacity 0.35s ease-out',
        }}
      />

      {/* Lebensanzeige */}
      <div
        style={{
          position: 'absolute',
          bottom: isMobile ? 80 : 112,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: 2,
          zIndex: 5,
          pointerEvents: 'none',
        }}
      >
        {Array.from({ length: PLAYER_MAX_HEALTH / 2 }, (_, index) => {
          const fill = Math.max(0, Math.min(2, health - index * 2));

          return (
            <span
              key={index}
              style={{
                fontSize: isMobile ? 17 : 22,
                lineHeight: 1,
                fontFamily: 'Arial',
                color: 'transparent',
                background:
                  fill >= 2
                    ? '#e0262d'
                    : fill === 1
                      ? 'linear-gradient(90deg, #e0262d 50%, #4a2326 50%)'
                      : '#4a2326',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.9))',
              }}
            >
              ♥
            </span>
          );
        })}
      </div>

      {/* Hotbar */}
      <div
        data-touch-control
        style={{
          position: 'absolute',
          bottom: isMobile ? 12 : 24,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: isMobile ? 2 : 5,
          padding: 6,
          borderRadius: 8,
          background: 'rgba(15,15,15,0.72)',
          zIndex: 5,
          maxWidth: '95vw',
          overflowX: 'auto',
        }}
      >
        {visibleBlocks.map((block, index) => (
          <button
            key={block.id}
            onClick={() => chooseSlot(index)}
            style={{
              width: isMobile ? 34 : 48,
              height: isMobile ? 38 : 48,
              minWidth: isMobile ? 34 : 48,
              padding: 4,
              borderRadius: 5,
              border: selectedSlot === index
                ? '3px solid white'
                : '2px solid #777',
              background: selectedSlot === index
                ? 'rgba(255,255,255,0.25)'
                : 'rgba(0,0,0,0.45)',
              position: 'relative',
              touchAction: 'manipulation',
            }}
          >
            <div
              style={{
                width: isMobile ? 19 : 25,
                height: isMobile ? 19 : 25,
                margin: 'auto',
                background: block.color,
                border: '2px solid rgba(0,0,0,0.25)',
              }}
            />
            <span
              style={{
                position: 'absolute',
                bottom: 1,
                right: 4,
                color: 'white',
                fontSize: 9,
                fontFamily: 'Arial',
              }}
            >
              {index + 1}
            </span>
          </button>
        ))}
      </div>

      {/* Ausgewählter Block */}
      <div
        style={{
          position: 'absolute',
          bottom: isMobile ? 58 : 88,
          left: '50%',
          transform: 'translateX(-50%)',
          color: 'white',
          fontFamily: 'Arial',
          fontSize: 13,
          textShadow: '1px 1px 3px black',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      >
        {BLOCKS[selectedSlot].name}
      </div>

      {/* Inventar öffnen */}
      <button
        data-touch-control
        onClick={() => setInventoryOpen(value => !value)}
        style={{
          position: 'absolute',
          top: 90,
          right: 14,
          zIndex: 12,
          padding: '11px 16px',
          color: 'white',
          background: 'rgba(15,15,15,0.78)',
          border: '1px solid rgba(255,255,255,0.5)',
          borderRadius: 8,
          fontSize: 15,
          fontWeight: 'bold',
          cursor: 'pointer',
        }}
      >
        INVENTAR
      </button>

      {/* Mobile Steuerung */}
      {isMobile && (
        <>
          <div
            data-touch-control
            onPointerDown={startJoystick}
            onPointerMove={event => {
              if (event.buttons) updateJoystick(event);
            }}
            onPointerUp={stopJoystick}
            onPointerCancel={stopJoystick}
            style={{
              position: 'absolute',
              bottom: 95,
              left: 28,
              width: 128,
              height: 128,
              borderRadius: '50%',
              background: 'rgba(20,20,20,0.38)',
              border: '2px solid rgba(255,255,255,0.55)',
              zIndex: 10,
              touchAction: 'none',
            }}
          >
            <div
              style={{
                position: 'absolute',
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.65)',
                border: '2px solid white',
                left: '50%',
                top: '50%',
                transform: `translate(calc(-50% + ${joystick.x}px), calc(-50% + ${joystick.y}px))`,
                pointerEvents: 'none',
              }}
            />
          </div>

          <div
            data-touch-control
            style={{
              position: 'absolute',
              right: 20,
              bottom: 100,
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 62px)',
              gap: 10,
              zIndex: 10,
            }}
          >
            <button
              onPointerDown={event => {
                event.preventDefault();
                actionRef.current.mine?.();
              }}
              style={touchButtonStyle}
            >
              ABBauen
            </button>

            <button
              onPointerDown={event => {
                event.preventDefault();
                actionRef.current.place?.();
              }}
              style={touchButtonStyle}
            >
              Bauen
            </button>

            <button
              onPointerDown={event => {
                event.preventDefault();
                jumpRef.current = true;
              }}
              onPointerUp={() => {
                jumpRef.current = false;
              }}
              onPointerCancel={() => {
                jumpRef.current = false;
              }}
              style={{
                ...touchButtonStyle,
                gridColumn: 'span 2',
                width: 134,
              }}
            >
              SPRINGEN
            </button>
          </div>
        </>
      )}

      {/* Inventarfenster */}
      {inventoryOpen && (
        <div
          data-touch-control
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 20,
            background: 'rgba(0,0,0,0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            style={{
              width: 'min(720px, 95vw)',
              maxHeight: '85vh',
              background: '#292929',
              border: '2px solid #777',
              borderRadius: 12,
              padding: 18,
              color: 'white',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <h2 style={{ margin: 0, fontFamily: 'Arial' }}>
                INVENTAR – {BLOCKS.length} BLÖCKE
              </h2>

              <button
                onClick={() => setInventoryOpen(false)}
                style={closeButtonStyle}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(85px, 1fr))',
                gap: 8,
                overflowY: 'auto',
                padding: 4,
              }}
            >
              {BLOCKS.map((block, index) => (
                <button
                  key={block.id}
                  onClick={() => {
                    chooseSlot(index);
                    setInventoryOpen(false);
                  }}
                  style={{
                    minHeight: 76,
                    padding: 7,
                    background: selectedSlot === index ? '#526b8c' : '#414141',
                    border: selectedSlot === index
                      ? '2px solid white'
                      : '1px solid #777',
                    borderRadius: 7,
                    color: 'white',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                  }}
                >
                  <div
                    style={{
                      width: 29,
                      height: 29,
                      background: block.color,
                      border: '2px solid rgba(0,0,0,0.3)',
                      boxShadow: 'inset -4px -4px rgba(0,0,0,0.15)',
                    }}
                  />
                  <span style={{ fontSize: 10, fontFamily: 'Arial' }}>
                    {block.name}
                  </span>
                </button>
              ))}
            </div>

            <div style={{ fontSize: 12, color: '#bbb', fontFamily: 'Arial' }}>
              Wähle einen Block aus, um ihn in deine Hotbar zu übernehmen.
            </div>
          </div>
        </div>
      )}

      {/* Todesbildschirm */}
      {isDead && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 40,
            background: 'rgba(110,0,0,0.55)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            color: 'white',
            fontFamily: 'Arial',
            textShadow: '2px 2px 6px black',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: 40, fontWeight: 'bold' }}>
            Du wurdest besiegt
          </div>
          <div style={{ fontSize: 15 }}>Respawn in wenigen Sekunden ...</div>
        </div>
      )}

      {/* Branding */}
      <div
        style={{
          position: 'absolute',
          bottom: 8,
          right: 14,
          color: 'white',
          fontFamily: 'Arial',
          fontSize: 11,
          textShadow: '1px 1px 3px black',
          pointerEvents: 'none',
          zIndex: 2,
        }}
      >
        EINEFICHTE
      </div>
    </div>
  );
}

const touchButtonStyle = {
  width: 62,
  height: 62,
  borderRadius: 12,
  background: 'rgba(20,20,20,0.72)',
  color: 'white',
  border: '2px solid rgba(255,255,255,0.7)',
  fontSize: 10,
  fontWeight: 'bold',
  touchAction: 'none',
};

const closeButtonStyle = {
  width: 34,
  height: 34,
  borderRadius: 7,
  background: '#555',
  color: 'white',
  border: '1px solid #aaa',
  fontSize: 18,
  cursor: 'pointer',
};

export default Game;