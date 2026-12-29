(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI elements
  const hud = document.getElementById("hud");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayStatus = document.getElementById("overlay-status");

  const hudSector = document.getElementById("hud-sector");
  const hudScore = document.getElementById("hud-score");
  const hudDist = document.getElementById("hud-dist");
  const hudShipVel = document.getElementById("hud-ship-vel");
  const hudTargetVel = document.getElementById("hud-target-vel");
  const hudSpeed = document.getElementById("hud-speed");
  const hudVelStatus = document.getElementById("hud-vel-status");
  const hudShipAngle = document.getElementById("hud-ship-angle");
  const hudTargetAngle = document.getElementById("hud-target-angle");
  const hudAngle = document.getElementById("hud-angle");
  const hudFuel = document.getElementById("hud-fuel");
  const hudHull = document.getElementById("hud-hull");
  const timerBanner = document.getElementById("timer-banner");
  const hudTimer = document.getElementById("hud-timer");
  const fuelBar = document.getElementById("fuel-bar");
  const hullBar = document.getElementById("hull-bar");

  const chkDist = document.getElementById("chk-dist");
  const chkSpeed = document.getElementById("chk-speed");
  const chkAngle = document.getElementById("chk-angle");
  const dockProgressEl = document.getElementById("dock-progress");
  const dockFeedbackEl = document.getElementById("dock-feedback");

  const badgeFine = document.getElementById("badge-fine");
  const badgeSas = document.getElementById("badge-sas");

  const statusEyebrow = document.getElementById("status-eyebrow");
  const statusTitle = document.getElementById("status-title");
  const statusMsg = document.getElementById("status-msg");
  const statusStats = document.getElementById("status-stats");

  const btnStart = document.getElementById("btn-start");
  const btnNext = document.getElementById("btn-next");
  const btnRetry = document.getElementById("btn-retry");
  const btnRestart = document.getElementById("btn-restart");
  const btnPause = document.getElementById("btn-pause");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnMute = document.getElementById("btn-mute");

  // Two-level progression configuration
  const SECTORS = [
    {
      name: "ORBITAL TRAINING BAY",
      shipOffset: { x: -380, y: 140, angle: -0.25, vx: 0, vy: 0 },
      station: { x: 0, y: 0, vx: 0, vy: 0, angle: Math.PI, vAngle: 0 },
      maxSpeed: 32,
      maxAngleDeg: 15,
      dockRange: 30,
      fuel: 100,
      debrisCount: 0,
    },
    {
      name: "HELIOS FUEL DEPOT",
      shipOffset: { x: -410, y: -190, angle: 0.9, vx: 12, vy: 8 },
      station: { x: 0, y: 0, vx: 4, vy: -2, angle: Math.PI * 0.85, vAngle: 0.05 },
      maxSpeed: 20,
      maxAngleDeg: 8,
      dockRange: 19,
      fuel: 100,
      debrisCount: 6,
      shiftingPort: true,
      timeLimit: 75,
    },
  ];

  // Audio synthesizer
  let audioCtx = null;
  let muted = false;
  let lastBeepTime = 0;
  let lastAlertTime = 0;
  let ambienceGain = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    if (audioCtx && !ambienceGain) {
      startAmbience();
    }
  }

  function startAmbience() {
    if (!audioCtx || ambienceGain) return;
    ambienceGain = audioCtx.createGain();
    ambienceGain.gain.setValueAtTime(muted ? 0 : 0.025, audioCtx.currentTime);

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(180, audioCtx.currentTime);

    const osc1 = audioCtx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(55, audioCtx.currentTime);

    const osc2 = audioCtx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(82.41, audioCtx.currentTime);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(ambienceGain);
    ambienceGain.connect(audioCtx.destination);
    osc1.start();
    osc2.start();
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.06, slideTo = null) {
    if (muted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playImpact(intensity = 1) {
    playTone(110 * Math.max(0.6, intensity), 0.28, "sawtooth", Math.min(0.16, 0.08 * intensity), 35);
  }

  function playDockSuccess() {
    playTone(523.25, 0.16, "triangle", 0.09);
    setTimeout(() => playTone(659.25, 0.16, "triangle", 0.09), 110);
    setTimeout(() => playTone(783.99, 0.35, "triangle", 0.1), 220);
  }

  function playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => playTone(n, 0.32, "triangle", 0.09), i * 110);
    });
  }

  // Resize canvas
  let width = 1280;
  let height = 720;
  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  // Background stars (parallax layers)
  const stars = Array.from({ length: 220 }, () => ({
    x: (Math.random() - 0.5) * 2600,
    y: (Math.random() - 0.5) * 2600,
    size: Math.random() * 1.8 + 0.5,
    alpha: Math.random() * 0.65 + 0.25,
    depth: Math.random() * 0.45 + 0.1,
  }));

  // Input state
  const keys = {};
  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "KeyR" && (gameState === "playing" || gameState === "paused" || gameState === "failed")) {
      totalScore = levelStartScore;
      loadSector(sectorIndex);
    }
    if ((e.code === "KeyP" || e.code === "Escape") && (gameState === "playing" || gameState === "paused")) {
      togglePause();
    }
  });
  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  // Game state
  let gameState = "title"; // title, playing, paused, docking_anim, docked, failed
  let sectorIndex = 0;
  let ship = null;
  let station = null;
  let debris = [];
  let particles = [];
  let dockTimer = 0;
  let dockAnimTimer = 0;
  const DOCK_HOLD_SECONDS = 1.15;
  const DOCK_ANIM_SECONDS = 0.85;
  let elapsedTime = 0;
  let timeRemaining = null;
  let hitCooldown = 0;
  let totalScore = 0;
  let levelStartScore = 0;
  let levelScore = 0;
  let camera = { x: 0, y: 0 };

  function computeLevelScore(relSpeed, angleErrDeg) {
    const base = 1000;
    const fuelBonus = Math.round(ship.fuel * 8);
    const hullBonus = Math.round(ship.hull * 6);
    const timeBonus = Math.max(0, Math.round(600 - elapsedTime * 10));
    const precisionBonus = Math.max(0, Math.round((30 - relSpeed) * 15 + (15 - angleErrDeg) * 20));
    return base + fuelBonus + hullBonus + timeBonus + precisionBonus;
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function loadSector(idx) {
    sectorIndex = idx;
    const cfg = SECTORS[idx];

    station = {
      x: cfg.station.x,
      y: cfg.station.y,
      vx: cfg.station.vx,
      vy: cfg.station.vy,
      angle: cfg.station.angle,
      vAngle: cfg.station.vAngle,
      portLocal: { x: 74, y: 0 }, // docking port offset on station local +X axis
      radius: 56,
    };

    ship = {
      x: station.x + cfg.shipOffset.x,
      y: station.y + cfg.shipOffset.y,
      vx: cfg.shipOffset.vx,
      vy: cfg.shipOffset.vy,
      ax: 0,
      ay: 0,
      speed: Math.hypot(cfg.shipOffset.vx, cfg.shipOffset.vy),
      moveAngle: Math.atan2(cfg.shipOffset.vy, cfg.shipOffset.vx),
      angle: cfg.shipOffset.angle,
      vAngle: 0,
      fuel: cfg.fuel,
      hull: 100,
      radius: 16,
      noseOffset: 18,
    };

    debris = [];
    for (let i = 0; i < cfg.debrisCount; i++) {
      const dist = 175 + Math.random() * 210;
      const a = (Math.PI * 2 * i) / cfg.debrisCount + (Math.random() - 0.5) * 0.4;
      debris.push({
        x: station.x + Math.cos(a) * dist,
        y: station.y + Math.sin(a) * dist,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 8,
        radius: 10 + Math.random() * 14,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 0.8,
        verts: Array.from({ length: 7 }, () => 0.75 + Math.random() * 0.4),
      });
    }

    particles = [];
    dockTimer = 0;
    elapsedTime = 0;
    timeRemaining = cfg.timeLimit ?? null;
    hitCooldown = 0;
    if (timeRemaining !== null) {
      timerBanner.classList.remove("hidden", "warn", "danger");
      hudTimer.textContent = `${timeRemaining.toFixed(1)}s`;
    } else {
      timerBanner.classList.add("hidden");
    }
    camera.x = (ship.x + station.x) * 0.5;
    camera.y = (ship.y + station.y) * 0.5;

    hudSector.textContent = `${idx + 1} / ${SECTORS.length}`;
    levelStartScore = totalScore;
    hudScore.textContent = totalScore.toLocaleString();
    overlayTitle.classList.add("hidden");
    overlayPause.classList.add("hidden");
    overlayStatus.classList.add("hidden");
    hud.classList.remove("hidden");
    btnPause.textContent = "PAUSE [P]";
    gameState = "playing";
  }

  function togglePause() {
    if (gameState === "playing") {
      gameState = "paused";
      overlayPause.classList.remove("hidden");
      btnPause.textContent = "RESUME [P]";
    } else if (gameState === "paused") {
      gameState = "playing";
      overlayPause.classList.add("hidden");
      btnPause.textContent = "PAUSE [P]";
    }
  }

  function spawnParticle(x, y, vx, vy, color, life, size) {
    particles.push({ x, y, vx, vy, color, life, maxLife: life, size });
  }

  function spawnExplosion(x, y, count = 30) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 160;
      spawnParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        i % 3 === 0 ? "#ffb703" : "#ff4d6d",
        0.5 + Math.random() * 0.6,
        2 + Math.random() * 3.5
      );
    }
  }

  function getStationDockPort() {
    const c = Math.cos(station.angle);
    const s = Math.sin(station.angle);
    const px = station.x + station.portLocal.x * c - station.portLocal.y * s;
    const py = station.y + station.portLocal.x * s + station.portLocal.y * c;
    // Port outward normal direction
    const nx = c;
    const ny = s;
    return { x: px, y: py, nx, ny };
  }

  function showStatus(win, title, msg) {
    gameState = win ? "docked" : "failed";
    overlayStatus.classList.remove("hidden");
    const isFinalWin = win && sectorIndex === SECTORS.length - 1;
    statusEyebrow.textContent = isFinalWin
      ? "MISSION ACCOMPLISHED"
      : win
        ? `LEVEL ${sectorIndex + 1} COMPLETE`
        : "MISSION FAILURE";
    statusTitle.textContent = title;
    statusTitle.style.color = win ? "var(--ok)" : "var(--danger)";
    statusMsg.textContent = msg;

    statusStats.innerHTML = win
      ? `
        <div>LEVEL SCORE<strong>+${levelScore.toLocaleString()}</strong></div>
        <div>TOTAL SCORE<strong>${totalScore.toLocaleString()}</strong></div>
        <div>TIME<strong>${elapsedTime.toFixed(1)}s</strong></div>
      `
      : `
        <div>TOTAL SCORE<strong>${totalScore.toLocaleString()}</strong></div>
        <div>TIME<strong>${elapsedTime.toFixed(1)}s</strong></div>
        <div>HULL<strong>${Math.max(0, Math.round(ship.hull))}%</strong></div>
      `;

    if (win && sectorIndex < SECTORS.length - 1) {
      btnNext.classList.remove("hidden");
      btnNext.textContent = "NEXT LEVEL";
    } else if (win) {
      btnNext.classList.remove("hidden");
      btnNext.textContent = "PLAY AGAIN";
    } else {
      btnNext.classList.add("hidden");
    }
  }

  // Update simulation
  function update(dt) {
    if (gameState === "docking_anim") {
      dockAnimTimer += dt;
      // Smoothly pull ship into docking collar & lock angle
      const port = getStationDockPort();
      const targetAngle = wrapAngle(Math.atan2(-port.ny, -port.nx));
      const targetX = port.x - Math.cos(targetAngle) * ship.noseOffset;
      const targetY = port.y - Math.sin(targetAngle) * ship.noseOffset;
      const lerp = Math.min(1, 8 * dt);
      ship.x += (targetX - ship.x) * lerp;
      ship.y += (targetY - ship.y) * lerp;
      ship.angle = wrapAngle(ship.angle + wrapAngle(targetAngle - ship.angle) * lerp);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      if (dockAnimTimer >= DOCK_ANIM_SECONDS) {
        const cfg = SECTORS[sectorIndex];
        const isFinalWin = sectorIndex === SECTORS.length - 1;
        showStatus(
          true,
          isFinalWin ? "ALL DOCKINGS COMPLETE" : "HARD DOCK CONFIRMED",
          isFinalWin
            ? `Victory! You safely docked with both orbital stations. Final Score: ${totalScore.toLocaleString()}.`
            : `Successfully docked with ${cfg.name}. Proceed to Level 2.`
        );
      }
      return;
    }

    if (gameState !== "playing") {
      // still fade particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      return;
    }

    elapsedTime += dt;
    if (hitCooldown > 0) hitCooldown -= dt;

    const cfg = SECTORS[sectorIndex];

    // Level 2 countdown timer (stops automatically when not in "playing" state)
    if (timeRemaining !== null) {
      timeRemaining = Math.max(0, timeRemaining - dt);
      hudTimer.textContent = `${timeRemaining.toFixed(1)}s`;
      timerBanner.classList.toggle("warn", timeRemaining <= 20 && timeRemaining > 10);
      timerBanner.classList.toggle("danger", timeRemaining <= 10);
      if (timeRemaining <= 0) {
        showStatus(false, "TIME EXPIRED", "Orbital docking window closed before capture was completed.");
        return;
      }
    }

    // Move station & shifting docking platform in Level 2
    station.x += station.vx * dt;
    station.y += station.vy * dt;
    station.angle = wrapAngle(station.angle + station.vAngle * dt);
    if (cfg.shiftingPort) {
      station.portLocal.y = Math.sin(elapsedTime * 1.15) * 18;
    } else {
      station.portLocal.y = 0;
    }

    // Move debris
    for (const d of debris) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.angle += d.vAngle * dt;
    }

    // Controls
    const fineMode = !!(keys.ShiftLeft || keys.ShiftRight);
    const sasMode = !!keys.Space;
    badgeFine.classList.toggle("active", fineMode);
    badgeSas.classList.toggle("active", sasMode);

    const thrustScale = fineMode ? 0.4 : 1.0;
    const mainAccel = 115 * thrustScale;
    const rcsAccel = 65 * thrustScale;
    const rotAccel = 2.6 * thrustScale;
    const cos = Math.cos(ship.angle);
    const sin = Math.sin(ship.angle);

    let thrusting = false;
    ship.ax = 0;
    ship.ay = 0;

    if (ship.fuel > 0) {
      if (keys.KeyW || keys.ArrowUp) {
        ship.ax += cos * mainAccel;
        ship.ay += sin * mainAccel;
        ship.fuel -= 4.2 * thrustScale * dt;
        thrusting = true;
        spawnParticle(
          ship.x - cos * 18,
          ship.y - sin * 18,
          ship.vx - cos * 130 + (Math.random() - 0.5) * 28,
          ship.vy - sin * 130 + (Math.random() - 0.5) * 28,
          fineMode ? "#4cc9f0" : "#ffb703",
          0.24,
          fineMode ? 2.5 : 4.2
        );
      }
      if (keys.KeyS || keys.ArrowDown) {
        ship.ax -= cos * rcsAccel;
        ship.ay -= sin * rcsAccel;
        ship.fuel -= 2.4 * thrustScale * dt;
        thrusting = true;
        spawnParticle(
          ship.x + cos * 16,
          ship.y + sin * 16,
          ship.vx + cos * 90 + (Math.random() - 0.5) * 22,
          ship.vy + sin * 90 + (Math.random() - 0.5) * 22,
          "#90e0ef",
          0.18,
          2.2
        );
      }
      if (keys.KeyQ) {
        ship.ax += sin * rcsAccel;
        ship.ay -= cos * rcsAccel;
        ship.fuel -= 2.2 * thrustScale * dt;
        thrusting = true;
        spawnParticle(
          ship.x - sin * 14,
          ship.y + cos * 14,
          ship.vx - sin * 80,
          ship.vy + cos * 80,
          "#caf0f8",
          0.16,
          2
        );
      }
      if (keys.KeyE) {
        ship.ax -= sin * rcsAccel;
        ship.ay += cos * rcsAccel;
        ship.fuel -= 2.2 * thrustScale * dt;
        thrusting = true;
        spawnParticle(
          ship.x + sin * 14,
          ship.y - cos * 14,
          ship.vx + sin * 80,
          ship.vy - cos * 80,
          "#caf0f8",
          0.16,
          2
        );
      }
      if (keys.KeyA || keys.ArrowLeft) {
        ship.vAngle -= rotAccel * dt;
        ship.fuel -= 1.2 * thrustScale * dt;
        if (Math.random() < 0.2) playTone(320, 0.03, "sine", 0.012);
        spawnParticle(
          ship.x + cos * 10 - sin * 12,
          ship.y + sin * 10 + cos * 12,
          ship.vx - sin * 55,
          ship.vy + cos * 55,
          "#e0fbfc",
          0.12,
          1.8
        );
      }
      if (keys.KeyD || keys.ArrowRight) {
        ship.vAngle += rotAccel * dt;
        ship.fuel -= 1.2 * thrustScale * dt;
        if (Math.random() < 0.2) playTone(340, 0.03, "sine", 0.012);
        spawnParticle(
          ship.x + cos * 10 + sin * 12,
          ship.y + sin * 10 - cos * 12,
          ship.vx + sin * 55,
          ship.vy - cos * 55,
          "#e0fbfc",
          0.12,
          1.8
        );
      }
      // SAS dampener (gently kills angular velocity and matches station velocity)
      if (sasMode) {
        ship.vAngle *= Math.max(0, 1 - 4.2 * dt);
        const dvx = station.vx - ship.vx;
        const dvy = station.vy - ship.vy;
        const damp = Math.min(1, 1.8 * dt);
        ship.vx += dvx * damp * 0.45;
        ship.vy += dvy * damp * 0.45;
        ship.fuel -= 1.6 * dt;
      }
    }

    if (ship.fuel < 0) ship.fuel = 0;

    if (thrusting && !muted && audioCtx && Math.random() < 0.25) {
      playTone(140 + Math.random() * 40, 0.04, "sawtooth", 0.012);
    }

    // Integrate acceleration into horizontal & vertical velocity
    ship.vx += ship.ax * dt;
    ship.vy += ship.ay * dt;

    // Realistic inertia with gradual deceleration when coasting
    if (!thrusting) {
      const coastDamp = Math.max(0, 1 - 0.04 * dt);
      ship.vx = station.vx + (ship.vx - station.vx) * coastDamp;
      ship.vy = station.vy + (ship.vy - station.vy) * coastDamp;
    }
    if (!keys.KeyA && !keys.ArrowLeft && !keys.KeyD && !keys.ArrowRight) {
      ship.vAngle *= Math.max(0, 1 - 1.6 * dt);
    }

    // Track total speed and movement direction
    ship.speed = Math.hypot(ship.vx, ship.vy);
    if (ship.speed > 0.01) {
      ship.moveAngle = Math.atan2(ship.vy, ship.vx);
    }

    // Clamp max angular velocity for smooth rotation
    const maxRot = 2.8;
    ship.vAngle = Math.max(-maxRot, Math.min(maxRot, ship.vAngle));

    // Integrate ship
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.angle = wrapAngle(ship.angle + ship.vAngle * dt);

    // Smooth camera tracking biased between ship and station
    const targetX = ship.x * 0.72 + station.x * 0.28;
    const targetY = ship.y * 0.72 + station.y * 0.28;
    camera.x += (targetX - camera.x) * Math.min(1, 5 * dt);
    camera.y += (targetY - camera.y) * Math.min(1, 5 * dt);

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Docking telemetry
    const port = getStationDockPort();
    const noseX = ship.x + cos * ship.noseOffset;
    const noseY = ship.y + sin * ship.noseOffset;
    const dx = port.x - noseX;
    const dy = port.y - noseY;
    const dist = Math.hypot(dx, dy);

    // Port linear velocity including station rotation
    const rx = port.x - station.x;
    const ry = port.y - station.y;
    const portVx = station.vx - station.vAngle * ry;
    const portVy = station.vy + station.vAngle * rx;

    const relVx = ship.vx - portVx;
    const relVy = ship.vy - portVy;
    const relSpeed = Math.hypot(relVx, relVy);

    // Ship nose must point directly opposite to port outward normal
    const targetAngle = wrapAngle(Math.atan2(-port.ny, -port.nx));
    const angleErrRad = Math.abs(wrapAngle(ship.angle - targetAngle));
    const angleErrDeg = (angleErrRad * 180) / Math.PI;

    const distOk = dist <= cfg.dockRange;
    const speedOk = relSpeed <= cfg.maxSpeed;
    const angleOk = angleErrDeg <= cfg.maxAngleDeg;

    if (distOk && speedOk && angleOk) {
      dockTimer += dt;
      if (performance.now() - lastBeepTime > 260) {
        playTone(620 + dockTimer * 260, 0.06, "sine", 0.045);
        lastBeepTime = performance.now();
      }
      if (dockTimer >= DOCK_HOLD_SECONDS) {
        if (sectorIndex === SECTORS.length - 1) playVictory();
        else playDockSuccess();
        levelScore = computeLevelScore(relSpeed, angleErrDeg);
        totalScore += levelScore;
        hudScore.textContent = totalScore.toLocaleString();
        dockAnimTimer = 0;
        gameState = "docking_anim";
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 25 + Math.random() * 90;
          spawnParticle(port.x, port.y, Math.cos(a) * sp, Math.sin(a) * sp, i % 2 === 0 ? "#38e58d" : "#4cc9f0", 0.7, 3);
        }
      }
    } else {
      dockTimer = Math.max(0, dockTimer - dt * 1.4);
    }

    // Sprite-based oriented-box collision with station structures (consistent across both levels)
    const cosS = Math.cos(station.angle);
    const sinS = Math.sin(station.angle);
    const stationBoxes = [
      { cx: -2, cy: 0, hw: 54, hh: 30 },   // Main pressurized core
      { cx: 0, cy: -84, hw: 20, hh: 34 },  // Upper solar wing
      { cx: 0, cy: 84, hw: 20, hh: 34 },   // Lower solar wing
    ];
    if (sectorIndex === 1) {
      stationBoxes.push({ cx: -22, cy: -71, hw: 13, hh: 11 }); // Upper fuel pod
      stationBoxes.push({ cx: -22, cy: 71, hw: 13, hh: 11 });  // Lower fuel pod
    }

    for (const box of stationBoxes) {
      const dxW = ship.x - station.x;
      const dyW = ship.y - station.y;
      const lx = dxW * cosS + dyW * sinS;
      const ly = -dxW * sinS + dyW * cosS;

      const closestX = Math.max(box.cx - box.hw, Math.min(lx, box.cx + box.hw));
      const closestY = Math.max(box.cy - box.hh, Math.min(ly, box.cy + box.hh));
      const distX = lx - closestX;
      const distY = ly - closestY;
      const distSq = distX * distX + distY * distY;

      if (distSq < ship.radius * ship.radius) {
        const d = Math.sqrt(distSq) || 0.001;
        const pen = ship.radius - d;
        const lnx = distX / d;
        const lny = distY / d;
        // Convert normal back to world space
        const wnx = lnx * cosS - lny * sinS;
        const wny = lnx * sinS + lny * cosS;

        // Prevent movement through solid structure
        ship.x += wnx * (pen + 1);
        ship.y += wny * (pen + 1);

        const impact = Math.hypot(ship.vx - station.vx, ship.vy - station.vy);
        if (hitCooldown <= 0) {
          if (impact > 42) {
            ship.hull = 0;
            playImpact(1.6);
            spawnExplosion(ship.x - wnx * ship.radius, ship.y - wny * ship.radius, 40);
            showStatus(false, "UNSAFE DOCKING IMPACT", "High-velocity collision with station structure.");
            return;
          }
          if (impact > 16) {
            const dmg = Math.min(100, impact * 0.95);
            ship.hull -= dmg;
            playImpact(impact / 24);
            spawnExplosion(ship.x - wnx * ship.radius, ship.y - wny * ship.radius, 18);
          }
          ship.vx = station.vx + wnx * Math.max(12, impact * 0.45);
          ship.vy = station.vy + wny * Math.max(12, impact * 0.45);
          hitCooldown = 0.25;
        }
      }
    }

    // Collision with debris
    for (const d of debris) {
      const dDist = Math.hypot(ship.x - d.x, ship.y - d.y);
      if (dDist < ship.radius + d.radius && hitCooldown <= 0) {
        const impact = Math.hypot(ship.vx - d.vx, ship.vy - d.vy);
        ship.hull -= Math.max(12, impact * 0.85);
        playImpact(impact / 20);
        spawnExplosion(ship.x, ship.y, 14);
        const nx = (ship.x - d.x) / (dDist || 1);
        const ny = (ship.y - d.y) / (dDist || 1);
        ship.vx = d.vx + nx * 24;
        ship.vy = d.vy + ny * 24;
        hitCooldown = 0.3;
      }
    }

    // Check failure
    if (ship.hull <= 0) {
      ship.hull = 0;
      spawnExplosion(ship.x, ship.y, 45);
      showStatus(false, "HULL BREACHED", "Excessive impact velocity destroyed the command module.");
    } else if (dist > 1400) {
      showStatus(false, "SIGNAL LOST", "Spacecraft drifted outside orbital rendezvous corridor.");
    }

    // Update HUD
    const shipDeg = ((Math.round((ship.angle * 180) / Math.PI) % 360) + 360) % 360;
    const targetDeg = ((Math.round((targetAngle * 180) / Math.PI) % 360) + 360) % 360;
    const targetVel = Math.hypot(portVx, portVy);

    hudDist.textContent = `${dist.toFixed(1)} m`;
    hudShipVel.textContent = `${ship.speed.toFixed(1)} m/s`;
    hudTargetVel.textContent = `${targetVel.toFixed(1)} m/s`;
    hudSpeed.textContent = `${relSpeed.toFixed(1)} m/s`;

    if (speedOk) {
      hudVelStatus.textContent = "MATCHED";
      hudVelStatus.className = "vel-ok";
    } else if (relSpeed <= cfg.maxSpeed * 1.6) {
      hudVelStatus.textContent = "ADJUST";
      hudVelStatus.className = "vel-warn";
    } else {
      hudVelStatus.textContent = "EXCESSIVE";
      hudVelStatus.className = "vel-danger";
    }

    hudShipAngle.textContent = `${shipDeg}°`;
    hudTargetAngle.textContent = `${targetDeg}°`;
    hudAngle.textContent = `${angleErrDeg.toFixed(1)}°`;
    if (angleOk) {
      hudAngle.className = "vel-ok";
    } else if (angleErrDeg <= cfg.maxAngleDeg * 2.2) {
      hudAngle.className = "vel-warn";
    } else {
      hudAngle.className = "vel-danger";
    }
    hudFuel.textContent = `${Math.round(ship.fuel)}%`;
    hudHull.textContent = `${Math.round(ship.hull)}%`;
    fuelBar.style.width = `${ship.fuel}%`;
    hullBar.style.width = `${ship.hull}%`;

    chkDist.textContent = `${distOk ? "✔" : "●"} RANGE < ${cfg.dockRange}m`;
    chkDist.className = `check-item ${distOk ? "ok" : ""}`;
    chkSpeed.textContent = `${speedOk ? "✔" : "●"} SPEED < ${cfg.maxSpeed} m/s`;
    chkSpeed.className = `check-item ${speedOk ? "ok" : relSpeed < cfg.maxSpeed * 1.6 ? "warn" : ""}`;
    chkAngle.textContent = `${angleOk ? "✔" : "●"} ANGLE < ${cfg.maxAngleDeg}°`;
    chkAngle.className = `check-item ${angleOk ? "ok" : angleErrDeg < cfg.maxAngleDeg * 2 ? "warn" : ""}`;
    dockProgressEl.style.width = `${Math.min(100, (dockTimer / DOCK_HOLD_SECONDS) * 100)}%`;

    if (distOk && speedOk && angleOk) {
      dockFeedbackEl.textContent = "HOLD STEADY — DOCKING LOCK ENGAGED";
      dockFeedbackEl.className = "dock-feedback ok";
    } else if (distOk && !speedOk && !angleOk) {
      dockFeedbackEl.textContent = "TOO FAST & MISALIGNED — BRAKE & ROTATE";
      dockFeedbackEl.className = "dock-feedback danger";
    } else if (distOk && !speedOk) {
      dockFeedbackEl.textContent = "TOO FAST — REDUCE RELATIVE SPEED";
      dockFeedbackEl.className = "dock-feedback danger";
    } else if (distOk && !angleOk) {
      dockFeedbackEl.textContent = "MISALIGNED — MATCH TARGET ANGLE";
      dockFeedbackEl.className = "dock-feedback warn";
    } else if (dist < 110 && relSpeed > cfg.maxSpeed * 1.4) {
      dockFeedbackEl.textContent = "WARNING: HIGH APPROACH SPEED — BRAKE NOW";
      dockFeedbackEl.className = "dock-feedback danger";
      if (performance.now() - lastAlertTime > 650) {
        playTone(440, 0.09, "square", 0.03);
        lastAlertTime = performance.now();
      }
    } else {
      dockFeedbackEl.textContent = "APPROACH GREEN DOCKING CORRIDOR";
      dockFeedbackEl.className = "dock-feedback";
    }
  }

  // Rendering
  function drawBackground() {
    const t = performance.now() * 0.001;

    // Deep dark navy & black space backdrop (distinct palette for Level 2)
    const isLevel2 = sectorIndex === 1;
    const grad = ctx.createRadialGradient(
      width * 0.52,
      height * 0.42,
      40,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.92
    );
    grad.addColorStop(0, isLevel2 ? "#2b103a" : "#0f1c3f");
    grad.addColorStop(0.45, isLevel2 ? "#150924" : "#090f24");
    grad.addColorStop(1, "#020309");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Atmospheric purple, blue, and cyan nebula clouds (crimson/amber/violet in Level 2)
    const nebulae = isLevel2
      ? [
          { x: width * 0.24 - camera.x * 0.02, y: height * 0.30 - camera.y * 0.02, r: 370, c1: "rgba(244, 63, 94, 0.18)", c2: "rgba(15, 23, 42, 0.0)" },
          { x: width * 0.76 - camera.x * 0.015, y: height * 0.25 - camera.y * 0.015, r: 330, c1: "rgba(245, 158, 11, 0.14)", c2: "rgba(15, 23, 42, 0.0)" },
          { x: width * 0.58 - camera.x * 0.025, y: height * 0.74 - camera.y * 0.025, r: 410, c1: "rgba(139, 92, 246, 0.20)", c2: "rgba(2, 6, 23, 0.0)" },
        ]
      : [
          { x: width * 0.22 - camera.x * 0.02, y: height * 0.28 - camera.y * 0.02, r: 360, c1: "rgba(124, 58, 237, 0.20)", c2: "rgba(56, 189, 248, 0.0)" },
          { x: width * 0.78 - camera.x * 0.015, y: height * 0.22 - camera.y * 0.015, r: 320, c1: "rgba(34, 211, 238, 0.16)", c2: "rgba(15, 23, 42, 0.0)" },
          { x: width * 0.62 - camera.x * 0.025, y: height * 0.72 - camera.y * 0.025, r: 400, c1: "rgba(99, 102, 241, 0.18)", c2: "rgba(2, 6, 23, 0.0)" },
        ];
    for (const n of nebulae) {
      const ng = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
      ng.addColorStop(0, n.c1);
      ng.addColorStop(1, n.c2);
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant ringed purple-indigo planet (upper-left)
    const mpx = width * 0.16 - camera.x * 0.04;
    const mpy = height * 0.24 - camera.y * 0.04;
    const mpr = Math.min(width, height) * 0.09;
    ctx.save();
    ctx.translate(mpx, mpy);
    ctx.rotate(-0.28);
    ctx.strokeStyle = "rgba(167, 139, 250, 0.32)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, mpr * 1.9, mpr * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    const mpGrad = ctx.createRadialGradient(-mpr * 0.35, -mpr * 0.35, mpr * 0.1, 0, 0, mpr);
    mpGrad.addColorStop(0, "#818cf8");
    mpGrad.addColorStop(0.55, "#312e81");
    mpGrad.addColorStop(1, "#0b0f26");
    ctx.fillStyle = mpGrad;
    ctx.beginPath();
    ctx.arc(0, 0, mpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Large atmospheric blue/cyan planet arc (lower-right)
    const px = width * 0.86 - camera.x * 0.03;
    const py = height * 0.96 - camera.y * 0.03;
    const pr = Math.min(width, height) * 0.44;
    const pGrad = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.45, pr * 0.1, px, py, pr);
    pGrad.addColorStop(0, "rgba(34, 211, 238, 0.42)");
    pGrad.addColorStop(0.45, "rgba(37, 99, 235, 0.30)");
    pGrad.addColorStop(0.8, "rgba(30, 27, 75, 0.28)");
    pGrad.addColorStop(1, "rgba(5, 10, 22, 0)");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    // Cyan atmospheric horizon rim glow
    ctx.save();
    ctx.strokeStyle = "rgba(103, 232, 249, 0.35)";
    ctx.lineWidth = 4;
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(px, py, pr * 0.72, Math.PI * 1.05, Math.PI * 1.65);
    ctx.stroke();
    ctx.restore();

    // Multi-layered twinkling stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const sx = ((s.x - camera.x * s.depth) % (width + 200) + (width + 200)) % (width + 200) - 100;
      const sy = ((s.y - camera.y * s.depth) % (height + 200) + (height + 200)) % (height + 200) - 100;
      const twinkle = 0.72 + 0.28 * Math.sin(t * (1.2 + s.depth * 3) + i);
      const tint = i % 7 === 0 ? "165, 243, 252" : i % 11 === 0 ? "196, 181, 253" : "226, 238, 255";
      ctx.fillStyle = `rgba(${tint}, ${s.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStation() {
    const isLevel2 = sectorIndex === 1;
    const py = station.portLocal.y;

    ctx.save();
    ctx.translate(station.x, station.y);
    ctx.rotate(station.angle);

    // Docking guide corridor (extends along +X from shifting port Y)
    const guideGrad = ctx.createLinearGradient(74, py, 260, py);
    guideGrad.addColorStop(0, "rgba(56, 229, 141, 0.28)");
    guideGrad.addColorStop(1, "rgba(56, 229, 141, 0)");
    ctx.fillStyle = guideGrad;
    ctx.beginPath();
    ctx.moveTo(74, py - (isLevel2 ? 14 : 18));
    ctx.lineTo(260, py - (isLevel2 ? 36 : 48));
    ctx.lineTo(260, py + (isLevel2 ? 36 : 48));
    ctx.lineTo(74, py + (isLevel2 ? 14 : 18));
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(56, 229, 141, 0.55)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(74, py);
    ctx.lineTo(230, py);
    ctx.stroke();
    ctx.setLineDash([]);

    // Level 2: auxiliary fuel pods & secondary docking structures
    if (isLevel2) {
      ctx.fillStyle = "#475569";
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.5;
      ctx.fillRect(-35, -82, 26, 22);
      ctx.strokeRect(-35, -82, 26, 22);
      ctx.fillRect(-35, 60, 26, 22);
      ctx.strokeRect(-35, 60, 26, 22);

      // Secondary locked docking arms
      ctx.fillStyle = "#334155";
      ctx.fillRect(-68, -14, 16, 28);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(-71, -10, 4, 20);
    }

    // Solar panels
    ctx.fillStyle = "#163866";
    ctx.strokeStyle = "#4cc9f0";
    ctx.lineWidth = 1.2;
    ctx.fillRect(-20, -118, 40, 68);
    ctx.strokeRect(-20, -118, 40, 68);
    ctx.fillRect(-20, 50, 40, 68);
    ctx.strokeRect(-20, 50, 40, 68);

    // Solar panel grid lines
    ctx.strokeStyle = "rgba(76, 201, 240, 0.35)";
    for (let y = -102; y < -52; y += 16) {
      ctx.beginPath();
      ctx.moveTo(-20, y);
      ctx.lineTo(20, y);
      ctx.stroke();
    }
    for (let y = 66; y < 116; y += 16) {
      ctx.beginPath();
      ctx.moveTo(-20, y);
      ctx.lineTo(20, y);
      ctx.stroke();
    }

    // Truss & main pressurized core
    ctx.fillStyle = "#8d99ae";
    ctx.fillRect(-8, -55, 16, 110);

    ctx.fillStyle = "#cbd5e1";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-56, -30, 108, 60, 12);
    ctx.fill();
    ctx.stroke();

    // Accent stripe & cupola
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(-18, -30, 14, 60);
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(-28, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    // Docking collar (+X, follows shifting platform Y)
    ctx.fillStyle = "#64748b";
    ctx.fillRect(52, py - 16, 22, 32);
    ctx.fillStyle = "#38e58d";
    ctx.fillRect(71, py - 13, 5, 26);

    // Blinking strobe beacons
    const blink = Math.floor(performance.now() / 450) % 2 === 0;
    ctx.fillStyle = blink ? "#38e58d" : "#155e44";
    ctx.beginPath();
    ctx.arc(70, py - 18, 3.2, 0, Math.PI * 2);
    ctx.arc(70, py + 18, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = blink ? "#ff4d6d" : "#5c1a27";
    ctx.beginPath();
    ctx.arc(-52, -26, 3, 0, Math.PI * 2);
    ctx.arc(-52, 26, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawDebris() {
    for (const d of debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.fillStyle = "#4b5563";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      d.verts.forEach((v, i) => {
        const a = (Math.PI * 2 * i) / d.verts.length;
        const r = d.radius * v;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip() {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    const fineMode = !!(keys.ShiftLeft || keys.ShiftRight);
    const hasFuel = ship.fuel > 0;
    const flicker = 0.8 + Math.random() * 0.4;

    // Active main engine flame plume
    if (hasFuel && (keys.KeyW || keys.ArrowUp)) {
      const flameLen = (fineMode ? 18 : 34) * flicker;
      const flameGrad = ctx.createLinearGradient(-20, 0, -20 - flameLen, 0);
      flameGrad.addColorStop(0, "#ffffff");
      flameGrad.addColorStop(0.3, fineMode ? "#67e8f9" : "#38bdf8");
      flameGrad.addColorStop(0.75, fineMode ? "rgba(124, 58, 237, 0.7)" : "rgba(251, 191, 36, 0.75)");
      flameGrad.addColorStop(1, "rgba(14, 165, 233, 0)");
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(-20, -6);
      ctx.lineTo(-20 - flameLen, 0);
      ctx.lineTo(-20, 6);
      ctx.closePath();
      ctx.fill();
    }

    // Active retro thruster plume
    if (hasFuel && (keys.KeyS || keys.ArrowDown)) {
      ctx.fillStyle = "rgba(103, 232, 249, 0.8)";
      ctx.beginPath();
      ctx.moveTo(18, -5);
      ctx.lineTo(18 + 12 * flicker, -8);
      ctx.lineTo(18, -2);
      ctx.moveTo(18, 5);
      ctx.lineTo(18 + 12 * flicker, 8);
      ctx.lineTo(18, 2);
      ctx.fill();
    }

    // Side stabilizer fins & RCS pods
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(-16, -20);
    ctx.lineTo(-18, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(-16, 20);
    ctx.lineTo(-18, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main hull with metallic gradient
    const hullGrad = ctx.createLinearGradient(0, -14, 0, 14);
    hullGrad.addColorStop(0, "#f8fafc");
    hullGrad.addColorStop(0.5, "#cbd5e1");
    hullGrad.addColorStop(1, "#64748b");
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(6, -11);
    ctx.lineTo(-13, -13);
    ctx.lineTo(-18, -8);
    ctx.lineTo(-18, 8);
    ctx.lineTo(-13, 13);
    ctx.lineTo(6, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cyan/purple accent stripe
    ctx.fillStyle = "#6366f1";
    ctx.fillRect(-10, -12, 4, 24);
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(-5, -11, 2.5, 22);

    // Glowing cockpit canopy
    const glassGrad = ctx.createLinearGradient(2, -6, 12, 6);
    glassGrad.addColorStop(0, "#a5f3fc");
    glassGrad.addColorStop(0.5, "#0ea5e9");
    glassGrad.addColorStop(1, "#1e3a8a");
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(2, -6);
    ctx.lineTo(0, 0);
    ctx.lineTo(2, 6);
    ctx.closePath();
    ctx.fill();

    // Rear engine bell
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1;
    ctx.fillRect(-22, -6, 5, 12);
    ctx.strokeRect(-22, -6, 5, 12);

    // Docking probe collar & glowing tip
    ctx.fillStyle = "#64748b";
    ctx.fillRect(17, -4, 4, 8);
    ctx.fillStyle = "#ffb703";
    ctx.fillRect(20, -2.5, 3, 5);

    ctx.restore();

    // Relative velocity vector indicator from ship
    const relVx = ship.vx - station.vx;
    const relVy = ship.vy - station.vy;
    const relLen = Math.hypot(relVx, relVy);
    if (relLen > 1.5) {
      ctx.strokeStyle = "rgba(34, 211, 238, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(ship.x + relVx * 1.1, ship.y + relVy * 1.1);
      ctx.stroke();
    }

    // Visual docking alignment ring & target heading marker around ship
    const port = getStationDockPort();
    const targetAngle = wrapAngle(Math.atan2(-port.ny, -port.nx));
    const angleErrDeg = (Math.abs(wrapAngle(ship.angle - targetAngle)) * 180) / Math.PI;
    const cfg = SECTORS[sectorIndex];
    const aligned = angleErrDeg <= cfg.maxAngleDeg;
    const minorMisalign = angleErrDeg <= cfg.maxAngleDeg * 2.2;
    const ringColor = aligned
      ? "rgba(56, 229, 141, 0.85)"
      : minorMisalign
        ? "rgba(255, 183, 3, 0.75)"
        : "rgba(255, 77, 109, 0.75)";
    const markerColor = aligned ? "#38e58d" : minorMisalign ? "#ffb703" : "#ff4d6d";

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Target docking angle marker on the ring
    ctx.rotate(targetAngle);
    ctx.fillStyle = markerColor;
    ctx.beginPath();
    ctx.moveTo(33, 0);
    ctx.lineTo(25, -4);
    ctx.lineTo(25, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawOffscreenIndicator() {
    const port = getStationDockPort();
    const sx = port.x - camera.x + width * 0.5;
    const sy = port.y - camera.y + height * 0.5;
    if (sx >= 24 && sx <= width - 24 && sy >= 24 && sy <= height - 24) return;

    const ang = Math.atan2(sy - height * 0.5, sx - width * 0.5);
    const pad = 44;
    const ix = Math.max(pad, Math.min(width - pad, width * 0.5 + Math.cos(ang) * (width * 0.46)));
    const iy = Math.max(pad, Math.min(height - pad, height * 0.5 + Math.sin(ang) * (height * 0.44)));

    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(ang);
    ctx.fillStyle = "#38e58d";
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -7);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function render() {
    drawBackground();

    if (ship && station) {
      ctx.save();
      ctx.translate(width * 0.5 - camera.x, height * 0.5 - camera.y);
      drawStation();
      drawDebris();
      drawParticles();
      if (gameState !== "failed" || ship.hull > 0) drawShip();
      ctx.restore();

      if (gameState === "playing") drawOffscreenIndicator();
    }
  }

  // Main loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Button listeners
  btnStart.addEventListener("click", () => {
    ensureAudio();
    totalScore = 0;
    loadSector(0);
  });

  btnRestart.addEventListener("click", () => {
    ensureAudio();
    totalScore = levelStartScore;
    loadSector(sectorIndex);
  });

  btnPause.addEventListener("click", () => {
    ensureAudio();
    togglePause();
  });

  btnResume.addEventListener("click", () => {
    ensureAudio();
    togglePause();
  });

  btnPauseRestart.addEventListener("click", () => {
    ensureAudio();
    totalScore = levelStartScore;
    loadSector(sectorIndex);
  });

  btnRetry.addEventListener("click", () => {
    ensureAudio();
    totalScore = levelStartScore;
    loadSector(sectorIndex);
  });

  btnNext.addEventListener("click", () => {
    ensureAudio();
    if (sectorIndex < SECTORS.length - 1) {
      loadSector(sectorIndex + 1);
    } else {
      totalScore = 0;
      loadSector(0);
    }
  });

  btnMute.addEventListener("click", () => {
    muted = !muted;
    btnMute.textContent = muted ? "SFX: OFF" : "SFX: ON";
    if (ambienceGain && audioCtx) {
      ambienceGain.gain.setValueAtTime(muted ? 0 : 0.025, audioCtx.currentTime);
    }
  });
})();
