// viewer.js — Main 360° viewer module
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { initTimeline } from './timeline.js';
import { initOverlays, updateOverlays } from './overlays.js';

// ── Config ──────────────────────────────────────────
const CONFIG_PATH = '../tour-config.json';
let config = {};

// ── DOM ─────────────────────────────────────────────
const viewerEl = document.getElementById('viewer');
const video    = document.getElementById('tour-video');
const filePicker = document.getElementById('file-picker');
const fileInput  = document.getElementById('local-video-input');

// ── Three.js Setup ───────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
viewerEl.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.className = 'label-renderer';
labelRenderer.domElement.style.pointerEvents = 'none';
viewerEl.appendChild(labelRenderer.domElement);

const scene  = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1100);

// ── 360° Sphere with video texture ──────────────────
const videoTexture = new THREE.VideoTexture(video);
videoTexture.colorSpace = THREE.SRGBColorSpace;
videoTexture.minFilter  = THREE.LinearFilter;

const sphereGeo = new THREE.SphereGeometry(500, 64, 32);
sphereGeo.scale(-1, 1, 1); // invert for inside view
const sphereMat = new THREE.MeshBasicMaterial({ map: videoTexture });
scene.add(new THREE.Mesh(sphereGeo, sphereMat));

// ── Camera control (custom drag, no OrbitControls) ──
let lon = 0, lat = 0;    // degrees — where the camera looks
let fov = 75;            // field of view (zoom)
let isDragging = false;
let dragX = 0, dragY = 0;

function updateCamera() {
  const lonRad = THREE.MathUtils.degToRad(lon);
  const latRad = THREE.MathUtils.degToRad(lat);
  camera.lookAt(
    Math.cos(latRad) * Math.sin(lonRad),
    Math.sin(latRad),
    Math.cos(latRad) * Math.cos(lonRad)
  );
}

// Export camera direction for POI editor
export function getCurrentLonLat() { return { lon, lat }; }

// Animate camera to a lon/lat (used when clicking a POI)
export function animateCameraTo(targetLon, targetLat, duration = 700) {
  const startLon = lon, startLat = lat;
  // Normalize lon delta to shortest path
  let dLon = ((targetLon - startLon + 540) % 360) - 180;
  const startTime = performance.now();

  function tick() {
    const t = Math.min(1, (performance.now() - startTime) / duration);
    const ease = 1 - Math.pow(1 - t, 3);
    lon = startLon + dLon * ease;
    lat = startLat + (targetLat - startLat) * ease;
    updateCamera();
    if (t < 1) requestAnimationFrame(tick);
  }
  tick();
}

// Mouse/touch drag
renderer.domElement.addEventListener('pointerdown', e => {
  isDragging = true;
  dragX = e.clientX;
  dragY = e.clientY;
  viewerEl.classList.add('dragging');
});

document.addEventListener('pointermove', e => {
  if (!isDragging) return;
  lon -= (e.clientX - dragX) * 0.18;
  lat += (e.clientY - dragY) * 0.18;
  lat  = Math.max(-85, Math.min(85, lat));
  dragX = e.clientX;
  dragY = e.clientY;
  updateCamera();
});

document.addEventListener('pointerup', () => {
  isDragging = false;
  viewerEl.classList.remove('dragging');
});

// Scroll = zoom (FOV change)
renderer.domElement.addEventListener('wheel', e => {
  e.preventDefault();
  fov = THREE.MathUtils.clamp(fov + e.deltaY * 0.04, 30, 100);
  camera.fov = fov;
  camera.updateProjectionMatrix();
}, { passive: false });

// ── Resize handler ────────────────────────────────────
function onResize() {
  const w = viewerEl.clientWidth;
  const h = viewerEl.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
}

window.addEventListener('resize', onResize);

// ── Render loop ───────────────────────────────────────
function animate() {
  requestAnimationFrame(animate);
  videoTexture.needsUpdate = true;
  updateCamera();
  updateOverlays(video.currentTime);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

// ── Init ──────────────────────────────────────────────
async function init() {
  onResize();

  try {
    const res = await fetch(CONFIG_PATH);
    config = await res.json();
    loadVideo(config.video);
    initTimeline(video, config.pois || [], animateCameraTo);
    initOverlays(scene, config.overlays || []);
    filePicker.style.display = 'none';
  } catch {
    // No config — show file picker for local video
    initTimeline(video, [], animateCameraTo);
    initOverlays(scene, []);
  }

  animate();
}

function loadVideo(src) {
  video.src = src;
  video.load();
  filePicker.style.display = 'none';
}

// Local file picker
fileInput.addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  loadVideo(URL.createObjectURL(file));
  initTimeline(video, [], animateCameraTo);
});

init();
