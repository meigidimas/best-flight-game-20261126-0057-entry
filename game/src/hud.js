// hud.js — the lit instruments, drawn on a 2D overlay canvas.
// One clear job: paint every gauge the pilot reads — speed, altitude,
// heading, attitude, throttle, fuel and the mission line — plus warnings.
// Nothing here touches the 3D scene; it only reads the flight state.
import { CONFIG } from './config.js';

const KNOTS = 1.94384; // m/s to knots
const FEET = 3.28084;  // m to feet

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  function text(str, x, y, size, color, align = 'left', weight = '700') {
    ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(8, 18, 26, 0.62)';
    ctx.strokeStyle = 'rgba(120, 220, 160, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill(); ctx.stroke();
  }

  function headingLabel(deg) {
    const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return names[Math.round(deg / 22.5) % 16];
  }

  function drawCompass(headingDeg) {
    const cx = W / 2, y = 34;
    panel(cx - 190, 12, 380, 46);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - 180, 16, 360, 38); ctx.clip();
    for (let d = -60; d <= 60; d += 5) {
      const deg = Math.round((headingDeg + d) / 5) * 5;
      const norm = ((deg % 360) + 360) % 360;
      const x = cx + (norm - headingDeg) * 3;
      const wrapped = ((norm - headingDeg + 540) % 360) - 180;
      const xx = cx + wrapped * 3;
      if (xx < cx - 180 || xx > cx + 180) continue;
      ctx.strokeStyle = 'rgba(190, 255, 210, 0.8)';
      ctx.beginPath(); ctx.moveTo(xx, y - 8); ctx.lineTo(xx, y + (norm % 30 === 0 ? 10 : 2)); ctx.stroke();
      if (norm % 30 === 0) text(headingLabel(norm), xx, y + 20, 11, '#c8ffd8', 'center');
      void x;
    }
    ctx.restore();
    // centre caret + readout
    ctx.fillStyle = '#7dffb0';
    ctx.beginPath(); ctx.moveTo(cx, 20); ctx.lineTo(cx - 6, 12); ctx.lineTo(cx + 6, 12); ctx.closePath(); ctx.fill();
    text(`${String(Math.round(headingDeg)).padStart(3, '0')}° ${headingLabel(headingDeg)}`, cx, 66, 15, '#eafff0', 'center');
  }

  function drawTape(x, y, value, unit, label, color) {
    panel(x, y, 108, 74);
    text(label, x + 54, y + 14, 11, '#9fe8bb', 'center');
    text(String(Math.round(value)), x + 54, y + 40, 30, color, 'center');
    text(unit, x + 54, y + 62, 11, '#c8ffd8', 'center');
  }

  function drawAttitude(cx, cy, r, pitch, roll) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-roll);
    const horizonY = pitch * r * 1.6;
    ctx.fillStyle = '#3f8fd2'; // sky
    ctx.fillRect(-r, -r + horizonY, r * 2, r);
    ctx.fillStyle = '#7a5230'; // ground
    ctx.fillRect(-r, horizonY, r * 2, r);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r, horizonY); ctx.lineTo(r, horizonY); ctx.stroke();
    ctx.restore();
    // fixed wings + ring
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy); ctx.lineTo(cx - r * 0.18, cy);
    ctx.moveTo(cx + r * 0.18, cy); ctx.lineTo(cx + r * 0.55, cy);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  }

  function drawBar(x, y, w, h, frac, color, label) {
    panel(x - 8, y - 20, w + 16, h + 42);
    text(label, x, y - 8, 11, '#9fe8bb');
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  }

  return {
    resize,
    // Draw one frame of instruments. `view` is 'chase' or 'cockpit'.
    draw(state, view) {
      ctx.clearRect(0, 0, W, H);
      const s = state.flight, m = state.mission.state;
      const headingDeg = ((-s.heading * 180 / Math.PI) % 360 + 360) % 360;
      const knots = s.speed * KNOTS;
      const feet = Math.max(0, (s.y - CONFIG.wheelOffset - Math.max(state.ground, 0)) * FEET);

      drawCompass(headingDeg);
      drawTape(16, 16, knots, 'KNOTS', 'AIRSPEED', '#7dffb0');
      drawTape(W - 124, 16, feet, 'FEET AGL', 'ALTITUDE', '#7dffb0');

      if (view === 'cockpit') {
        // Cockpit mode: a lit instrument panel strip along the bottom, with
        // the attitude indicator, airspeed, altitude, fuel and throttle.
        const ph = 92;
        ctx.fillStyle = 'rgba(10, 14, 20, 0.92)';
        ctx.fillRect(0, H - ph, W, ph);
        ctx.strokeStyle = 'rgba(120, 220, 160, 0.5)';
        ctx.beginPath(); ctx.moveTo(0, H - ph); ctx.lineTo(W, H - ph); ctx.stroke();
        drawAttitude(W / 2, H - ph / 2, 34, s.pitch, s.roll);
        text('MERPATI EXPRESS', W / 2, H - ph + 12, 11, '#9fe8bb', 'center');
        text(`${Math.round(knots)} KT`, 60, H - ph / 2, 22, '#7dffb0');
        text(`${Math.round(feet)} FT`, W - 60, H - ph / 2, 22, '#7dffb0', 'right');
        text('AIRSPEED', 60, H - 16, 10, '#9fe8bb');
        text('ALTITUDE', W - 60, H - 16, 10, '#9fe8bb', 'right');
        text(`FUEL ${Math.round(m.fuel)}%`, 240, H - ph / 2, 16, m.fuel > 30 ? '#7dffb0' : '#ff6b6b');
        text(`THR ${Math.round(s.throttle * 100)}%`, W - 240, H - ph / 2, 16, '#6fc3ff', 'right');
      } else {
        drawAttitude(78, H - 78, 56, s.pitch, s.roll);
        // Fuel + throttle, bottom right.
        const fuelColor = m.fuel > 30 ? '#7dffb0' : (m.fuel > 12 ? '#ffb020' : '#ff4d4d');
        drawBar(W - 236, H - 66, 200, 14, m.fuel / 100, fuelColor, `FUEL ${Math.round(m.fuel)}%`);
        drawBar(W - 236, H - 26, 200, 14, s.throttle, '#6fc3ff', `THROTTLE ${Math.round(s.throttle * 100)}%`);
      }

      // Score + sortie, top right under the altitude tape.
      panel(W - 236, 104, 220, 58);
      text(`SCORE  ${m.score}`, W - 226, 124, 16, '#eafff0');
      text(`${state.mission.currentMission().name}`, W - 226, 146, 12, '#9fe8bb');

      // Centre: next-ring distance + crosshair.
      const mission = state.mission.currentMission();
      if (state.mode === 'flying') {
        const ring = state.world.rings[m.ringIndex];
        ctx.strokeStyle = 'rgba(255, 233, 168, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(W / 2, H / 2, 14, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(W / 2 - 22, H / 2); ctx.lineTo(W / 2 - 8, H / 2);
        ctx.moveTo(W / 2 + 8, H / 2); ctx.lineTo(W / 2 + 22, H / 2);
        ctx.moveTo(W / 2, H / 2 - 22); ctx.lineTo(W / 2, H / 2 - 8);
        ctx.moveTo(W / 2, H / 2 + 8); ctx.lineTo(W / 2, H / 2 + 22);
        ctx.stroke();
        if (ring) {
          const dx = s.x - ring.x, dy = s.y - ring.y, dz = s.z - ring.z;
          const dist = Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz));
          text(`RING ${m.ringIndex + 1}/${mission.rings.length} — ${dist} m`, W / 2, H / 2 + 68, 15, '#ffe9a8', 'center');
        } else {
          text('ALL RINGS CLEAR — LAND AT THE DESTINATION', W / 2, H / 2 + 68, 15, '#ffe9a8', 'center');
        }
      }

      // Warnings.
      let warn = '';
      if (s.stalled && state.mode === 'flying') warn = 'STALL — NOSE DOWN, FULL THROTTLE';
      else if (m.fuel <= 12 && state.mode === 'flying') warn = 'LOW FUEL — LAND SOON';
      else if (state.ground > 0 && s.y - state.ground < 25 && s.speed > 40 && state.mode === 'flying') warn = 'TERRAIN — PULL UP';
      if (warn) {
        text(warn, W / 2, 108, 20, '#ff6b6b', 'center');
      }

      // Mission message banner.
      if (m.message && state.now < m.messageUntil) {
        const alpha = Math.min(1, (m.messageUntil - state.now) / 0.8);
        ctx.globalAlpha = alpha;
        panel(W / 2 - 330, H - 150, 660, 44);
        text(m.message, W / 2, H - 128, 14, '#eafff0', 'center');
        ctx.globalAlpha = 1;
      }

      // Controls hint, only while parked on the ground.
      if (s.onGround && state.mode === 'flying') {
        text('W/S throttle · Arrows steer · C camera · P pause · R restart', W / 2, H - 170, 13, 'rgba(234,255,240,0.75)', 'center');
      }
      void CONFIG;
    },
  };
}
