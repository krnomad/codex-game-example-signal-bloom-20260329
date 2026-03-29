(function () {
  const WIDTH = 960;
  const HEIGHT = 600;
  const TEST_MODE = new URLSearchParams(window.location.search).get("test") === "1";

  const canvas = document.getElementById("arena");
  const ctx = canvas.getContext("2d");
  const hud = document.getElementById("hud");
  const startScreen = document.getElementById("startScreen");
  const endScreen = document.getElementById("endScreen");
  const startButton = document.getElementById("startButton");
  const restartButton = document.getElementById("restartButton");
  const comboBurst = document.getElementById("comboBurst");
  const flashOverlay = document.getElementById("flashOverlay");
  const scoreValue = document.getElementById("scoreValue");
  const comboValue = document.getElementById("comboValue");
  const healthValue = document.getElementById("healthValue");
  const stabilityValue = document.getElementById("stabilityValue");
  const timeValue = document.getElementById("timeValue");
  const endEyebrow = document.getElementById("endEyebrow");
  const endTitle = document.getElementById("endTitle");
  const endSummary = document.getElementById("endSummary");
  const finalScore = document.getElementById("finalScore");
  const finalCombo = document.getElementById("finalCombo");
  const finalStability = document.getElementById("finalStability");
  const finalTime = document.getElementById("finalTime");

  const config = {
    roundTime: 78,
    playerRadius: 14,
    moveSpeed: 310,
    pulseCooldown: 0.55,
    pulseSpeed: 420,
    pulseWidth: 32,
    bloomValue: 120,
    bloomStability: 8,
    comboWindow: 2.8,
    orbDamage: 18,
    shockwaveDamage: 12,
    maxBloomTtl: 10,
  };

  let rngSeed = 1337;

  function random() {
    if (!TEST_MODE) {
      return Math.random();
    }
    rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
    return rngSeed / 4294967296;
  }

  function between(min, max) {
    return min + random() * (max - min);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  const controls = {
    up: false,
    down: false,
    left: false,
    right: false,
  };

  const keys = new Set();

  const game = {
    screen: "start",
    lastFrame: 0,
    elapsed: 0,
    timeLeft: config.roundTime,
    score: 0,
    combo: 0,
    peakCombo: 0,
    stability: 0,
    lastActivationAt: -999,
    hitFlashUntil: 0,
    comboUntil: 0,
    comboLabel: "",
    shake: 0,
    bloomId: 0,
    pulses: [],
    blooms: [],
    orbs: [],
    shockwaves: [],
    particles: [],
    floats: [],
    timers: {
      bloom: 0,
      shockwave: 4.5,
      orb: 3.2,
    },
    player: {
      x: WIDTH / 2,
      y: HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: config.playerRadius,
      health: 100,
      pulseCooldown: 0,
      invuln: 0,
    },
  };

  function setScreen(screen) {
    game.screen = screen;
    startScreen.classList.toggle("hidden", screen !== "start");
    hud.classList.toggle("hidden", screen !== "playing");
    endScreen.classList.toggle("hidden", screen !== "won" && screen !== "lost");
  }

  function resetRun() {
    rngSeed = 1337;
    game.elapsed = 0;
    game.timeLeft = config.roundTime;
    game.score = 0;
    game.combo = 0;
    game.peakCombo = 0;
    game.stability = 0;
    game.lastActivationAt = -999;
    game.hitFlashUntil = 0;
    game.comboUntil = 0;
    game.comboLabel = "";
    game.shake = 0;
    game.bloomId = 0;
    game.pulses.length = 0;
    game.blooms.length = 0;
    game.orbs.length = 0;
    game.shockwaves.length = 0;
    game.particles.length = 0;
    game.floats.length = 0;
    game.timers.bloom = 0.2;
    game.timers.shockwave = 3.8;
    game.timers.orb = 2.2;
    Object.assign(game.player, {
      x: WIDTH / 2,
      y: HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: config.playerRadius,
      health: 100,
      pulseCooldown: 0,
      invuln: 0,
    });
    controls.up = controls.down = controls.left = controls.right = false;
    keys.clear();
    updateHud();
  }

  function startRun() {
    resetRun();
    setScreen("playing");
  }

  function finishRun(win, summary) {
    setScreen(win ? "won" : "lost");
    endEyebrow.textContent = win ? "Arena stabilized" : "Run collapsed";
    endTitle.textContent = win ? "Signal bloom locked in" : "Drone lost in the surge";
    endSummary.textContent = summary;
    finalScore.textContent = String(game.score);
    finalCombo.textContent = `x${game.peakCombo}`;
    finalStability.textContent = `${Math.round(game.stability)}%`;
    finalTime.textContent = game.timeLeft.toFixed(1);
  }

  function updateHud() {
    scoreValue.textContent = String(game.score);
    comboValue.textContent = `x${game.combo}`;
    healthValue.textContent = String(Math.max(0, Math.ceil(game.player.health)));
    stabilityValue.textContent = `${Math.round(game.stability)}%`;
    timeValue.textContent = game.timeLeft.toFixed(1);
    comboBurst.textContent = game.comboLabel;
    comboBurst.classList.toggle("hidden", game.comboUntil <= game.elapsed);
    flashOverlay.classList.toggle("active", game.hitFlashUntil > game.elapsed);
  }

  function spawnBloom(x, y) {
    const bloom = {
      id: ++game.bloomId,
      x: x ?? between(80, WIDTH - 80),
      y: y ?? between(96, HEIGHT - 82),
      radius: between(14, 19),
      ttl: between(7.8, config.maxBloomTtl),
      phase: between(0, Math.PI * 2),
    };
    game.blooms.push(bloom);
    return bloom;
  }

  function spawnOrb(x, y) {
    const angle = between(0, Math.PI * 2);
    const speed = between(92, 144) + Math.min(110, game.elapsed * 3.2);
    const orb = {
      x: x ?? between(40, WIDTH - 40),
      y: y ?? between(40, HEIGHT - 40),
      radius: between(11, 16),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      tint: random() > 0.45 ? "#ff7fb9" : "#ff9f70",
    };
    game.orbs.push(orb);
    return orb;
  }

  function spawnShockwave(x, y, radius) {
    const shockwave = {
      x: x ?? between(50, WIDTH - 50),
      y: y ?? between(50, HEIGHT - 50),
      radius: radius ?? 6,
      thickness: between(14, 18),
      speed: between(150, 190) + game.elapsed * 1.7,
      limit: between(180, 260),
      color: random() > 0.5 ? "rgba(255, 115, 130, 0.78)" : "rgba(255, 181, 111, 0.76)",
      hitPlayer: false,
    };
    game.shockwaves.push(shockwave);
    return shockwave;
  }

  function addFloat(text, x, y, color) {
    game.floats.push({
      text,
      x,
      y,
      vy: -38,
      life: 0.9,
      color,
    });
  }

  function burst(x, y, color, count, spread) {
    for (let i = 0; i < count; i += 1) {
      const angle = between(0, Math.PI * 2);
      const speed = between(spread * 0.35, spread);
      game.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: between(0.22, 0.7),
        radius: between(1.8, 4.4),
        color,
      });
    }
  }

  function showCombo(label) {
    game.comboLabel = label;
    game.comboUntil = game.elapsed + 0.9;
  }

  function activateBloom(bloom) {
    const comboContinues = game.elapsed - game.lastActivationAt <= config.comboWindow;
    game.combo = comboContinues ? game.combo + 1 : 1;
    game.peakCombo = Math.max(game.peakCombo, game.combo);
    game.lastActivationAt = game.elapsed;

    const value = config.bloomValue + (game.combo - 1) * 35;
    game.score += value;
    game.stability = clamp(game.stability + config.bloomStability + Math.min(4, game.combo * 0.4), 0, 100);
    showCombo(game.combo > 1 ? `Combo x${game.combo}` : "Bloom stabilized");
    addFloat(`+${value}`, bloom.x, bloom.y - 14, "#ffe48c");
    burst(bloom.x, bloom.y, "rgba(126, 255, 217, 0.9)", 18, 120);
    spawnShockwave(bloom.x, bloom.y, 4);
  }

  function queuePulse() {
    if (game.screen === "start") {
      startRun();
      return;
    }
    if (game.screen === "won" || game.screen === "lost") {
      startRun();
      return;
    }
    if (game.screen !== "playing" || game.player.pulseCooldown > 0) {
      return;
    }
    game.player.pulseCooldown = config.pulseCooldown;
    game.pulses.push({
      x: game.player.x,
      y: game.player.y,
      radius: game.player.radius + 2,
      width: config.pulseWidth,
      speed: config.pulseSpeed,
      life: 0.55,
      bloomHits: new Set(),
      orbHits: new Set(),
    });
    burst(game.player.x, game.player.y, "rgba(126, 231, 255, 0.95)", 14, 100);
  }

  function damagePlayer(amount, sourceX, sourceY) {
    if (game.player.invuln > 0 || game.screen !== "playing") {
      return;
    }
    const dx = game.player.x - sourceX;
    const dy = game.player.y - sourceY;
    const length = Math.hypot(dx, dy) || 1;
    game.player.vx += (dx / length) * 220;
    game.player.vy += (dy / length) * 220;
    game.player.health -= amount;
    game.player.invuln = 0.72;
    game.combo = 0;
    game.shake = 0.42;
    game.hitFlashUntil = game.elapsed + 0.16;
    addFloat(`-${amount}`, game.player.x, game.player.y - 24, "#ff9ea0");
    burst(game.player.x, game.player.y, "rgba(255, 111, 120, 0.92)", 20, 160);
    if (game.player.health <= 0) {
      game.player.health = 0;
      finishRun(false, "Hostile waves tore through the drone shell before the arena could settle.");
    }
  }

  function syncControls() {
    const controlButtons = document.querySelectorAll("[data-control]");
    controlButtons.forEach((button) => {
      const control = button.dataset.control;
      const setActive = (active) => {
        button.classList.toggle("active", active);
        if (control === "pulse") {
          if (active) {
            queuePulse();
          }
          return;
        }
        controls[control] = active;
      };
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        setActive(true);
      });
      ["pointerup", "pointercancel", "pointerleave"].forEach((type) => {
        button.addEventListener(type, () => setActive(false));
      });
    });
  }

  function controlAxis(negativeKeys, positiveKeys, negativeTouch, positiveTouch) {
    const negative = negativeKeys.some((code) => keys.has(code)) || negativeTouch;
    const positive = positiveKeys.some((code) => keys.has(code)) || positiveTouch;
    return (positive ? 1 : 0) - (negative ? 1 : 0);
  }

  function keepEntitiesInBounds(entity) {
    if (entity.x < entity.radius) {
      entity.x = entity.radius;
      entity.vx = Math.abs(entity.vx);
    }
    if (entity.x > WIDTH - entity.radius) {
      entity.x = WIDTH - entity.radius;
      entity.vx = -Math.abs(entity.vx);
    }
    if (entity.y < entity.radius) {
      entity.y = entity.radius;
      entity.vy = Math.abs(entity.vy);
    }
    if (entity.y > HEIGHT - entity.radius) {
      entity.y = HEIGHT - entity.radius;
      entity.vy = -Math.abs(entity.vy);
    }
  }

  function update(dt) {
    game.elapsed += dt;
    game.shake = Math.max(0, game.shake - dt);

    if (game.screen !== "playing") {
      updateHud();
      return;
    }

    game.timeLeft = Math.max(0, game.timeLeft - dt);
    game.player.pulseCooldown = Math.max(0, game.player.pulseCooldown - dt);
    game.player.invuln = Math.max(0, game.player.invuln - dt);

    const inputX = controlAxis(["ArrowLeft", "KeyA"], ["ArrowRight", "KeyD"], controls.left, controls.right);
    const inputY = controlAxis(["ArrowUp", "KeyW"], ["ArrowDown", "KeyS"], controls.up, controls.down);
    const targetVx = inputX * config.moveSpeed;
    const targetVy = inputY * config.moveSpeed;
    game.player.vx += (targetVx - game.player.vx) * Math.min(1, dt * 8);
    game.player.vy += (targetVy - game.player.vy) * Math.min(1, dt * 8);
    game.player.vx *= 0.992;
    game.player.vy *= 0.992;
    game.player.x += game.player.vx * dt;
    game.player.y += game.player.vy * dt;
    keepEntitiesInBounds(game.player);

    const activeBloomTarget = 4 + Math.floor(game.elapsed / 18);
    while (game.blooms.length < activeBloomTarget) {
      spawnBloom();
    }

    game.timers.orb -= dt;
    game.timers.shockwave -= dt;

    if (game.timers.orb <= 0) {
      game.timers.orb = Math.max(1.05, 3.1 - game.elapsed * 0.018);
      const desiredOrbs = 2 + Math.floor(game.elapsed / 18);
      if (game.orbs.length < desiredOrbs) {
        spawnOrb();
      }
    }

    if (game.timers.shockwave <= 0) {
      game.timers.shockwave = Math.max(1.5, 4.8 - game.elapsed * 0.03);
      spawnShockwave();
    }

    for (let i = game.blooms.length - 1; i >= 0; i -= 1) {
      const bloom = game.blooms[i];
      bloom.ttl -= dt;
      bloom.phase += dt * 2.6;
      if (bloom.ttl <= 0) {
        spawnShockwave(bloom.x, bloom.y, 8);
        burst(bloom.x, bloom.y, "rgba(255, 161, 111, 0.9)", 12, 100);
        game.blooms.splice(i, 1);
      }
    }

    for (let i = game.pulses.length - 1; i >= 0; i -= 1) {
      const pulse = game.pulses[i];
      pulse.radius += pulse.speed * dt;
      pulse.life -= dt;
      for (let j = game.blooms.length - 1; j >= 0; j -= 1) {
        const bloom = game.blooms[j];
        const distance = Math.hypot(pulse.x - bloom.x, pulse.y - bloom.y);
        if (!pulse.bloomHits.has(bloom.id) && Math.abs(distance - pulse.radius) <= pulse.width + bloom.radius) {
          pulse.bloomHits.add(bloom.id);
          activateBloom(bloom);
          game.blooms.splice(j, 1);
        }
      }
      for (const orb of game.orbs) {
        if (pulse.orbHits.has(orb)) {
          continue;
        }
        const distance = Math.hypot(pulse.x - orb.x, pulse.y - orb.y);
        if (Math.abs(distance - pulse.radius) <= pulse.width + orb.radius) {
          pulse.orbHits.add(orb);
          const dx = orb.x - pulse.x;
          const dy = orb.y - pulse.y;
          const length = Math.hypot(dx, dy) || 1;
          orb.vx += (dx / length) * 140;
          orb.vy += (dy / length) * 140;
          burst(orb.x, orb.y, "rgba(126, 231, 255, 0.72)", 6, 60);
        }
      }
      if (pulse.life <= 0) {
        game.pulses.splice(i, 1);
      }
    }

    for (const orb of game.orbs) {
      const dx = game.player.x - orb.x;
      const dy = game.player.y - orb.y;
      const distance = Math.hypot(dx, dy) || 1;
      const steer = Math.min(34, game.elapsed * 0.5);
      orb.vx += (dx / distance) * steer * dt;
      orb.vy += (dy / distance) * steer * dt;
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      keepEntitiesInBounds(orb);

      if (distance <= orb.radius + game.player.radius) {
        damagePlayer(config.orbDamage, orb.x, orb.y);
      }
    }

    for (let i = game.shockwaves.length - 1; i >= 0; i -= 1) {
      const shockwave = game.shockwaves[i];
      shockwave.radius += shockwave.speed * dt;
      if (!shockwave.hitPlayer) {
        const distance = Math.hypot(game.player.x - shockwave.x, game.player.y - shockwave.y);
        if (Math.abs(distance - shockwave.radius) <= shockwave.thickness + game.player.radius) {
          shockwave.hitPlayer = true;
          damagePlayer(config.shockwaveDamage, shockwave.x, shockwave.y);
        }
      }
      if (shockwave.radius >= shockwave.limit) {
        game.shockwaves.splice(i, 1);
      }
    }

    for (let i = game.particles.length - 1; i >= 0; i -= 1) {
      const particle = game.particles[i];
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.98;
      particle.vy *= 0.98;
      if (particle.life <= 0) {
        game.particles.splice(i, 1);
      }
    }

    for (let i = game.floats.length - 1; i >= 0; i -= 1) {
      const float = game.floats[i];
      float.life -= dt;
      float.y += float.vy * dt;
      if (float.life <= 0) {
        game.floats.splice(i, 1);
      }
    }

    if (game.timeLeft <= 0 && game.screen === "playing") {
      finishRun(false, "The arena destabilized before enough blooms could lock into resonance.");
    }

    if (game.stability >= 100 && game.screen === "playing") {
      finishRun(true, "You chained enough blooms to calm the entire field before the last surge.");
    }

    updateHud();
  }

  function drawBackground() {
    const gridOffset = (game.elapsed * 22) % 48;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    const gradient = ctx.createRadialGradient(WIDTH * 0.5, HEIGHT * 0.45, 40, WIDTH * 0.5, HEIGHT * 0.45, WIDTH * 0.6);
    gradient.addColorStop(0, "rgba(24, 48, 78, 0.9)");
    gradient.addColorStop(1, "rgba(5, 12, 22, 1)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.save();
    ctx.strokeStyle = "rgba(126, 231, 255, 0.08)";
    ctx.lineWidth = 1;
    for (let x = -gridOffset; x < WIDTH + 48; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = -gridOffset; y < HEIGHT + 48; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlayer() {
    ctx.save();
    if (game.player.invuln > 0) {
      ctx.globalAlpha = 0.65 + Math.sin(game.elapsed * 22) * 0.25;
    }
    ctx.translate(game.player.x, game.player.y);
    const heading = Math.atan2(game.player.vy || -1, game.player.vx || 0) + Math.PI / 2;
    ctx.rotate(heading);

    ctx.fillStyle = "rgba(126, 231, 255, 0.18)";
    ctx.beginPath();
    ctx.arc(0, 0, 28 + Math.sin(game.elapsed * 10) * 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#dffcff";
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(12, 14);
    ctx.lineTo(0, 8);
    ctx.lineTo(-12, 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#7cffd9";
    ctx.beginPath();
    ctx.arc(0, 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBlooms() {
    for (const bloom of game.blooms) {
      const pulse = 1 + Math.sin(bloom.phase) * 0.08;
      ctx.save();
      ctx.translate(bloom.x, bloom.y);
      ctx.fillStyle = "rgba(124, 255, 217, 0.18)";
      ctx.beginPath();
      ctx.arc(0, 0, bloom.radius * 2.3 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 228, 140, 0.88)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const angle = bloom.phase + (Math.PI * 2 * i) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * bloom.radius * 0.6, Math.sin(angle) * bloom.radius * 0.6);
        ctx.lineTo(Math.cos(angle) * bloom.radius * 1.8, Math.sin(angle) * bloom.radius * 1.8);
        ctx.stroke();
      }
      ctx.fillStyle = "#fff1a6";
      ctx.beginPath();
      ctx.arc(0, 0, bloom.radius * 0.72, 0, Math.PI * 2);
      ctx.fill();

      const ttlRatio = bloom.ttl / config.maxBloomTtl;
      ctx.fillStyle = "rgba(255, 111, 120, 0.18)";
      ctx.fillRect(-18, bloom.radius + 12, 36, 5);
      ctx.fillStyle = ttlRatio < 0.35 ? "#ff6f78" : "#7ee7ff";
      ctx.fillRect(-18, bloom.radius + 12, 36 * ttlRatio, 5);
      ctx.restore();
    }
  }

  function drawOrbs() {
    for (const orb of game.orbs) {
      const glow = ctx.createRadialGradient(orb.x, orb.y, 2, orb.x, orb.y, orb.radius * 2.4);
      glow.addColorStop(0, "rgba(255,255,255,0.9)");
      glow.addColorStop(0.35, orb.tint);
      glow.addColorStop(1, "rgba(255,127,185,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = orb.tint;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPulses() {
    for (const pulse of game.pulses) {
      ctx.strokeStyle = "rgba(126, 231, 255, 0.84)";
      ctx.lineWidth = pulse.width * 0.24;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const shockwave of game.shockwaves) {
      ctx.strokeStyle = shockwave.color;
      ctx.lineWidth = shockwave.thickness;
      ctx.beginPath();
      ctx.arc(shockwave.x, shockwave.y, shockwave.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawParticles() {
    for (const particle of game.particles) {
      ctx.globalAlpha = Math.max(0, particle.life * 1.4);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats() {
    ctx.textAlign = "center";
    ctx.font = "700 18px Trebuchet MS";
    for (const float of game.floats) {
      ctx.globalAlpha = Math.max(0, float.life);
      ctx.fillStyle = float.color;
      ctx.fillText(float.text, float.x, float.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawMeta() {
    ctx.save();
    ctx.fillStyle = "rgba(223, 252, 255, 0.7)";
    ctx.font = "600 14px Trebuchet MS";
    ctx.textAlign = "left";
    ctx.fillText("Pulse blooms. Dodge rings. Stabilize the field.", 20, HEIGHT - 18);
    ctx.restore();
  }

  function render() {
    drawBackground();

    if (game.shake > 0) {
      ctx.save();
      const amount = game.shake * 9;
      ctx.translate(between(-amount, amount), between(-amount, amount));
    } else {
      ctx.save();
    }

    drawPulses();
    drawBlooms();
    drawOrbs();
    drawPlayer();
    drawParticles();
    drawFloats();
    drawMeta();
    ctx.restore();
  }

  function frame(timestamp) {
    if (!game.lastFrame) {
      game.lastFrame = timestamp;
    }
    const dt = Math.min(0.033, (timestamp - game.lastFrame) / 1000 || 0.016);
    game.lastFrame = timestamp;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  function bindKeys() {
    window.addEventListener("keydown", (event) => {
      const { code } = event;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        event.preventDefault();
      }
      if (code === "Space" && !event.repeat) {
        queuePulse();
        return;
      }
      if ((code === "Enter" || code === "KeyR") && (game.screen === "won" || game.screen === "lost")) {
        startRun();
        return;
      }
      if (code === "Enter" && game.screen === "start") {
        startRun();
        return;
      }
      keys.add(code);
    });

    window.addEventListener("keyup", (event) => {
      keys.delete(event.code);
    });
  }

  function installTestHooks() {
    window.__signalBloom = {
      getState() {
        return {
          screen: game.screen,
          score: game.score,
          combo: game.combo,
          health: game.player.health,
          stability: game.stability,
          timeLeft: game.timeLeft,
        };
      },
      test: {
        startRun,
        centerPlayer() {
          game.player.x = WIDTH / 2;
          game.player.y = HEIGHT / 2;
          game.player.vx = 0;
          game.player.vy = 0;
        },
        spawnBloomNearPlayer(dx = 60, dy = 0) {
          return spawnBloom(game.player.x + dx, game.player.y + dy);
        },
        spawnOrbNearPlayer(dx = 0, dy = 0) {
          return spawnOrb(game.player.x + dx, game.player.y + dy);
        },
        forceLose() {
          if (game.screen === "playing") {
            game.player.health = 0;
            finishRun(false, "Hostile waves tore through the drone shell before the arena could settle.");
            updateHud();
            render();
          }
        },
        step(frames = 10, dt = 1 / 60) {
          for (let i = 0; i < frames; i += 1) {
            update(dt);
          }
          render();
        },
      },
    };
  }

  startButton.addEventListener("click", startRun);
  restartButton.addEventListener("click", startRun);

  syncControls();
  bindKeys();
  resetRun();
  setScreen("start");
  installTestHooks();
  requestAnimationFrame(frame);
})();
