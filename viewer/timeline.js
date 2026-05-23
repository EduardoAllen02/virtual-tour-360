// timeline.js — Timeline scrubber with tick marks and POI markers

let _video      = null;
let _isDragging = false;
let _onPOIClick = null;

// ── Smooth seek state ─────────────────────────────────
let _seekTarget = null;
let _seekRafId  = null;

function smoothSeek(t) {
  _seekTarget = Math.max(0, Math.min(_video.duration || 0, t));
  if (!_seekRafId) _tickSeek();
}

function _tickSeek() {
  if (_seekTarget === null) { _seekRafId = null; return; }

  const current = _video.currentTime;
  const diff    = _seekTarget - current;

  if (Math.abs(diff) < 0.05) {
    // Close enough — snap and stop
    _video.currentTime = _seekTarget;
    _seekTarget = null;
    _seekRafId  = null;
    return;
  }

  // Move 35% of remaining distance each frame → natural deceleration
  // Minimum step of 0.08s so it doesn't stall on large distances
  const step = Math.sign(diff) * Math.max(Math.abs(diff) * 0.35, 0.08);
  _video.currentTime = current + step;
  _seekRafId = requestAnimationFrame(_tickSeek);
}

// ─────────────────────────────────────────────────────

export function initTimeline(video, pois, onPOIClick) {
  _video = video;
  _onPOIClick = onPOIClick;

  const track    = document.getElementById('tl-track');
  const fill     = document.getElementById('tl-fill');
  const handle   = document.getElementById('tl-handle');
  const ticks    = document.getElementById('tl-ticks');
  const poiLayer = document.getElementById('tl-pois');

  // Draw ticks and render POIs once metadata is ready
  video.addEventListener('loadedmetadata', () => {
    drawTicks(ticks, video.duration);
    renderPOIs(poiLayer, pois, video.duration);
  });

  // Sync fill + handle while video plays (or while smooth-seeking)
  video.addEventListener('timeupdate', () => {
    syncScrubber(fill, handle, video.currentTime, video.duration);
  });

  // Redraw ticks on resize
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (video.duration) drawTicks(ticks, video.duration);
    }, 200);
  });

  // ── Drag logic ──────────────────────────────────────
  function pctFromEvent(e) {
    const rect = track.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  }

  function seekTo(pct) {
    const t = pct * (video.duration || 0);
    // Visual scrubber moves immediately for crisp feedback
    syncScrubber(fill, handle, t, video.duration);
    // Video content smooth-seeks toward the target
    smoothSeek(t);
  }

  track.addEventListener('mousedown', e => {
    _isDragging = true;
    seekTo(pctFromEvent(e));
  });

  document.addEventListener('mousemove', e => {
    if (!_isDragging) return;
    seekTo(pctFromEvent(e));
  });

  document.addEventListener('mouseup', () => { _isDragging = false; });

  // Touch support
  track.addEventListener('touchstart', e => {
    _isDragging = true;
    seekTo(pctFromEvent(e.touches[0]));
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    if (!_isDragging) return;
    seekTo(pctFromEvent(e.touches[0]));
  }, { passive: true });

  document.addEventListener('touchend', () => { _isDragging = false; });
}

function syncScrubber(fill, handle, currentTime, duration) {
  if (!duration) return;
  const pct = currentTime / duration;
  fill.style.width   = (pct * 100) + '%';
  handle.style.left  = (pct * 100) + '%';
}

// ── Tick marks drawn on canvas ──
function drawTicks(canvas, duration) {
  const dpr = window.devicePixelRatio || 1;
  const w   = canvas.offsetWidth;
  const h   = canvas.offsetHeight;

  canvas.width  = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const cy = h / 2;

  // Determine tick density based on duration
  const microStep = duration > 120 ? 2 : 0.5;
  const minorStep = duration > 120 ? 10 : 2;
  const majorStep = duration > 120 ? 30 : 10;

  for (let t = 0; t <= duration; t += microStep) {
    const x = (t / duration) * w;
    let tickH = 4, alpha = 0.28, lw = 0.8;

    if (Math.abs(t % majorStep) < microStep * 0.5) {
      tickH = 14; alpha = 0.75; lw = 1.5;
    } else if (Math.abs(t % minorStep) < microStep * 0.5) {
      tickH = 8;  alpha = 0.5;  lw = 1;
    }

    ctx.strokeStyle = `rgba(10, 36, 99, ${alpha})`;
    ctx.lineWidth   = lw;
    ctx.beginPath();
    ctx.moveTo(x, cy - tickH / 2);
    ctx.lineTo(x, cy + tickH / 2);
    ctx.stroke();
  }
}

// ── POI circles on timeline ──
function renderPOIs(container, pois, duration) {
  container.innerHTML = '';
  pois.forEach(poi => {
    const pct = (poi.timestamp / duration) * 100;

    const marker = document.createElement('div');
    marker.className = 'poi-marker';
    marker.style.left = pct + '%';
    marker.title = poi.label;

    const circle = document.createElement('div');
    circle.className = 'poi-circle';

    const label = document.createElement('span');
    label.className = 'poi-label';
    label.textContent = poi.label;

    marker.appendChild(circle);
    marker.appendChild(label);

    marker.addEventListener('click', e => {
      e.stopPropagation();
      _video.currentTime = poi.timestamp;
      if (_onPOIClick && poi.cameraAngle) {
        _onPOIClick(poi.cameraAngle.lon, poi.cameraAngle.lat);
      }
    });

    container.appendChild(marker);
  });
}
