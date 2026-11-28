// input.js — keyboard and mouse for Merpati Express.
// One clear job: read the player's hands and expose one clean state
// object; the flight model never touches the DOM events itself.
export function createInput() {
  const state = {
    throttleUp: false,   // W
    throttleDown: false, // S
    pitchUp: false,      // ArrowUp (nose up) — also I
    pitchDown: false,    // ArrowDown — also K
    rollLeft: false,     // ArrowLeft / A
    rollRight: false,    // ArrowRight / D
    cameraToggle: false, // C, edge-triggered by the game
    pauseToggle: false,  // P, edge-triggered
    muteToggle: false,   // M, edge-triggered
    restart: false,      // R, edge-triggered
    enterPressed: false, // Enter, edge-triggered
    anyKey: false,
    // Mouse: drag orbits the chase camera a little; clicks hit buttons.
    mouseDown: false,
    mouseX: 0,
    mouseY: 0,
    dragX: 0,
    dragY: 0,
  };

  const keyMap = {
    KeyW: 'throttleUp', KeyS: 'throttleDown',
    ArrowUp: 'pitchUp', KeyI: 'pitchUp',
    ArrowDown: 'pitchDown', KeyK: 'pitchDown',
    ArrowLeft: 'rollLeft', KeyA: 'rollLeft',
    ArrowRight: 'rollRight', KeyD: 'rollRight',
  };
  const edgeKeys = { KeyC: 'cameraToggle', KeyP: 'pauseToggle', KeyM: 'muteToggle', KeyR: 'restart' };

  function onKeyDown(e) {
    if (e.repeat) return;
    const held = keyMap[e.code];
    if (held) { state[held] = true; state.anyKey = true; e.preventDefault(); return; }
    const edge = edgeKeys[e.code];
    if (edge) { state[edge] = true; state.anyKey = true; e.preventDefault(); return; }
    if (e.code === 'Enter' || e.code === 'Space') { state.anyKey = true; state.enterPressed = true; }
  }
  function onKeyUp(e) {
    const held = keyMap[e.code];
    if (held) state[held] = false;
  }
  function onMouseDown(e) {
    state.mouseDown = true;
    state.mouseX = e.clientX; state.mouseY = e.clientY;
  }
  function onMouseMove(e) {
    if (!state.mouseDown) return;
    state.dragX += e.movementX || 0;
    state.dragY += e.movementY || 0;
  }
  function onMouseUp() { state.mouseDown = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);

  // Consume one edge-triggered flag (C / P / M / R).
  state.consume = function consume(name) {
    const v = state[name];
    state[name] = false;
    return v;
  };
  // The camera drag offset decays back to centre when the mouse is released.
  state.consumeDrag = function consumeDrag() {
    const d = { x: state.dragX, y: state.dragY };
    state.dragX *= 0.9; state.dragY *= 0.9;
    if (Math.abs(state.dragX) < 0.5) state.dragX = 0;
    if (Math.abs(state.dragY) < 0.5) state.dragY = 0;
    return d;
  };
  return state;
}
