(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const titleScreen = document.getElementById("title");
  const overScreen = document.getElementById("over");
  const hud = document.getElementById("hud");
  const hint = document.getElementById("hint");
  const scoreEl = document.getElementById("score");
  const finalScoreEl = document.getElementById("final-score");
  const bestTitleEl = document.getElementById("best-title");
  const bestOverEl = document.getElementById("best-over");
  const playBtn = document.getElementById("play");
  const retryBtn = document.getElementById("retry");

  const BEST_KEY = "skip-best-score";
  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  bestTitleEl.textContent = String(best);
  bestOverEl.textContent = String(best);

  const state = {
    mode: "title", // title | play | over
    width: 0,
    height: 0,
    dpr: 1,
    waterY: 0,
    score: 0,
    stone: null,
    ripples: [],
    spray: [],
    hills: [],
    clouds: [],
    birds: [],
    windowOpen: false,
    tappedThisBounce: false,
    showHint: true,
    time: 0,
    lastTs: 0,
  };

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    state.waterY = state.height * 0.62;
    seedDecor();
  }

  function seedDecor() {
    const w = state.width;
    const h = state.height;
    state.hills = [
      { x: -40, y: state.waterY - 70, r: 160, shade: "#7fa9b5" },
      { x: w * 0.28, y: state.waterY - 95, r: 190, shade: "#6f9eab" },
      { x: w * 0.62, y: state.waterY - 78, r: 170, shade: "#81b0bb" },
      { x: w * 0.92, y: state.waterY - 110, r: 210, shade: "#678f9d" },
    ];
    state.clouds = Array.from({ length: 5 }, (_, i) => ({
      x: (w * (0.1 + i * 0.2)) % (w + 120) - 40,
      y: h * (0.08 + (i % 3) * 0.07),
      s: 0.7 + (i % 3) * 0.25,
      v: 6 + (i % 4) * 2,
    }));
    state.birds = Array.from({ length: 3 }, (_, i) => ({
      x: w * (0.2 + i * 0.25),
      y: h * (0.16 + i * 0.04),
      phase: i * 1.7,
      v: 18 + i * 4,
    }));
  }

  function makeStone(fromSkip = false) {
    const startX = fromSkip ? state.width * 0.22 : state.width * -0.08;
    const startY = fromSkip ? state.waterY - 8 : state.height * 0.28;
    const speedScale = 1 + Math.min(state.score, 12) * 0.045;
    const peak = state.waterY - (110 + Math.random() * 40) / (fromSkip ? 1.05 : 1);
    return {
      x: startX,
      y: startY,
      vx: (state.width * 0.34 + 40) * speedScale * 0.016,
      life: 0,
      duration: fromSkip ? 0.95 + Math.random() * 0.15 : 1.35,
      startX,
      startY,
      peakY: peak,
      endX: state.width * (fromSkip ? 0.78 : 0.55),
      endY: state.waterY + 2,
      radius: 9,
      rotation: 0,
      spinning: true,
      sinking: false,
      sinkT: 0,
    };
  }

  function timingWindow() {
    // Tightens as score rises; slightly generous at the start for touch latency
    const base = 0.2;
    const tight = Math.min(state.score, 20) * 0.0045;
    return Math.max(0.08, base - tight);
  }

  function progressNearWater(stone) {
    return stone.life / stone.duration;
  }

  function updateWindow(stone) {
    const p = progressNearWater(stone);
    const win = timingWindow();
    state.windowOpen = p >= 1 - win && p <= 1 + win * 0.15 && !stone.sinking;
  }

  function spawnRipple(x, strong = false) {
    state.ripples.push({
      x,
      y: state.waterY,
      r: 4,
      max: strong ? 70 : 42,
      a: strong ? 0.55 : 0.35,
    });
  }

  function spawnSpray(x, y, count = 10) {
    for (let i = 0; i < count; i += 1) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const spd = 60 + Math.random() * 120;
      state.spray.push({
        x,
        y,
        vx: Math.cos(ang) * spd * (Math.random() > 0.5 ? 1 : -0.4),
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.35,
        age: 0,
        r: 1.2 + Math.random() * 2.2,
      });
    }
  }

  function vibrate(ms) {
    if (navigator.vibrate) navigator.vibrate(ms);
  }

  function startGame() {
    state.mode = "play";
    state.score = 0;
    state.ripples = [];
    state.spray = [];
    state.tappedThisBounce = false;
    state.stone = makeStone(false);
    scoreEl.textContent = "0";
    titleScreen.classList.add("hidden");
    overScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    if (state.showHint) hint.classList.remove("hidden");
    else hint.classList.add("hidden");
  }

  function endGame() {
    state.mode = "over";
    if (state.score > best) {
      best = state.score;
      localStorage.setItem(BEST_KEY, String(best));
    }
    finalScoreEl.textContent = String(state.score);
    bestTitleEl.textContent = String(best);
    bestOverEl.textContent = String(best);
    hud.classList.add("hidden");
    hint.classList.add("hidden");
    overScreen.classList.remove("hidden");
    vibrate(30);
  }

  function successfulSkip() {
    state.score += 1;
    scoreEl.textContent = String(state.score);
    state.showHint = false;
    hint.classList.add("hidden");
    const stone = state.stone;
    spawnRipple(stone.x, true);
    spawnSpray(stone.x, state.waterY - 2, 14);
    vibrate(12);
    state.stone = makeStone(true);
    state.tappedThisBounce = false;
  }

  function sinkStone() {
    const stone = state.stone;
    if (!stone || stone.sinking) return;
    stone.sinking = true;
    stone.spinning = false;
    stone.sinkT = 0;
    spawnRipple(stone.x, true);
    spawnSpray(stone.x, state.waterY, 18);
  }

  function onTap(e) {
    if (e && e.cancelable) e.preventDefault();
    if (e) e.stopPropagation();
    if (state.mode !== "play" || !state.stone || state.stone.sinking) return;
    if (state.tappedThisBounce) return;
    state.tappedThisBounce = true;
    updateWindow(state.stone);
    if (state.windowOpen) {
      successfulSkip();
    } else {
      sinkStone();
    }
  }

  function bezierY(t, y0, y1, y2) {
    const u = 1 - t;
    return u * u * y0 + 2 * u * t * y1 + t * t * y2;
  }

  function bezierX(t, x0, x2) {
    return x0 + (x2 - x0) * t;
  }

  function update(dt) {
    state.time += dt;

    for (const c of state.clouds) {
      c.x += c.v * dt;
      if (c.x > state.width + 80) c.x = -100;
    }
    for (const b of state.birds) {
      b.x += b.v * dt;
      b.phase += dt * 6;
      if (b.x > state.width + 40) {
        b.x = -40;
        b.y = state.height * (0.12 + Math.random() * 0.12);
      }
    }

    state.ripples = state.ripples.filter((r) => {
      r.r += 55 * dt;
      r.a -= 0.55 * dt;
      return r.a > 0 && r.r < r.max;
    });

    state.spray = state.spray.filter((p) => {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 280 * dt;
      return p.age < p.life;
    });

    const stone = state.stone;
    if (!stone) return;

    if (stone.sinking) {
      stone.sinkT += dt;
      stone.y += 55 * dt;
      stone.x += stone.vx * 8 * dt;
      stone.radius = Math.max(2, 9 - stone.sinkT * 10);
      if (stone.sinkT > 0.7 && state.mode === "play") endGame();
      return;
    }

    stone.life += dt;
    const t = Math.min(1, stone.life / stone.duration);
    stone.x = bezierX(t, stone.startX, stone.endX);
    stone.y = bezierY(t, stone.startY, stone.peakY, stone.endY);
    if (stone.spinning) stone.rotation += 8 * dt;
    updateWindow(stone);

    if (t >= 1 && !state.tappedThisBounce) {
      sinkStone();
    } else if (t >= 1 && state.tappedThisBounce && !state.windowOpen) {
      // already handled on tap
    }
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, state.height);
    g.addColorStop(0, "#9ec9d4");
    g.addColorStop(0.45, "#cfe3e8");
    g.addColorStop(0.62, "#d9ebe8");
    g.addColorStop(1, "#1a5568");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, state.width, state.height);

    // soft sun
    const sunX = state.width * 0.78;
    const sunY = state.height * 0.2;
    const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
    sun.addColorStop(0, "rgba(255,255,255,0.85)");
    sun.addColorStop(0.35, "rgba(255,244,214,0.35)");
    sun.addColorStop(1, "rgba(255,244,214,0)");
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 120, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCloud(c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.s, c.s);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 36, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(24, -4, 22, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(-26, -2, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBird(b) {
    const flap = Math.sin(b.phase) * 0.45;
    ctx.save();
    ctx.translate(b.x, b.y + Math.sin(b.phase * 0.5) * 2);
    ctx.strokeStyle = "rgba(20,32,40,0.45)";
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, flap * 6);
    ctx.quadraticCurveTo(0, -2, 8, -flap * 6);
    ctx.stroke();
    ctx.restore();
  }

  function drawHills() {
    for (const h of state.hills) {
      ctx.fillStyle = h.shade;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, h.r, h.r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWater() {
    const y = state.waterY;
    const g = ctx.createLinearGradient(0, y - 20, 0, state.height);
    g.addColorStop(0, "rgba(210,236,234,0.65)");
    g.addColorStop(0.12, "#2a7588");
    g.addColorStop(1, "#123d4b");
    ctx.fillStyle = g;
    ctx.fillRect(0, y - 8, state.width, state.height - y + 8);

    // shimmer lines
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i += 1) {
      const yy = y + 18 + i * 22;
      const phase = state.time * (0.6 + i * 0.05) + i;
      ctx.beginPath();
      for (let x = 0; x <= state.width; x += 16) {
        const wave = Math.sin(x * 0.02 + phase) * 2.5;
        if (x === 0) ctx.moveTo(x, yy + wave);
        else ctx.lineTo(x, yy + wave);
      }
      ctx.stroke();
    }

    // reflection band
    const band = ctx.createLinearGradient(0, y - 30, 0, y + 50);
    band.addColorStop(0, "rgba(255,255,255,0)");
    band.addColorStop(0.5, "rgba(255,255,255,0.18)");
    band.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = band;
    ctx.fillRect(0, y - 30, state.width, 80);
  }

  function drawRipples() {
    for (const r of state.ripples) {
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(238,246,245,${Math.max(0, r.a)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawSpray() {
    for (const p of state.spray) {
      const a = 1 - p.age / p.life;
      ctx.fillStyle = `rgba(232,246,245,${a * 0.9})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStone() {
    const stone = state.stone;
    if (!stone) return;
    ctx.save();
    ctx.translate(stone.x, stone.y);
    ctx.rotate(stone.rotation);
    ctx.fillStyle = "#2f363c";
    ctx.beginPath();
    ctx.ellipse(0, 0, stone.radius * 1.15, stone.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.ellipse(-2.5, -1.5, stone.radius * 0.35, stone.radius * 0.18, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // timing cue: soft approach ring, then solid when the window is open
    if (state.mode === "play" && !stone.sinking) {
      const p = progressNearWater(stone);
      const win = timingWindow();
      if (p >= 1 - win * 1.8 && p < 1 - win) {
        const a = (p - (1 - win * 1.8)) / (win * 0.8);
        ctx.beginPath();
        ctx.arc(stone.x, state.waterY, 22 - a * 6, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(31,138,122,${0.25 + a * 0.35})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (state.windowOpen) {
        ctx.beginPath();
        ctx.arc(stone.x, state.waterY, 16, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(31,138,122,0.85)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
  }

  function drawTitleGhostStone() {
    if (state.mode !== "title") return;
    const t = (Math.sin(state.time * 1.1) + 1) / 2;
    const x = state.width * (0.2 + t * 0.35);
    const y = state.waterY - 70 - Math.sin(t * Math.PI) * 70;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.translate(x, y);
    ctx.rotate(state.time * 2);
    ctx.fillStyle = "#2f363c";
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (t > 0.92) {
      // soft landing hint ripple
      ctx.beginPath();
      ctx.ellipse(x, state.waterY, 18 + (t - 0.92) * 120, 6, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(238,246,245,${(1 - t) * 8})`;
      ctx.stroke();
    }
  }

  function render() {
    drawSky();
    for (const c of state.clouds) drawCloud(c);
    for (const b of state.birds) drawBird(b);
    drawHills();
    drawWater();
    drawRipples();
    drawSpray();
    if (state.mode === "title") drawTitleGhostStone();
    else drawStone();
  }

  function frame(ts) {
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.033, (ts - state.lastTs) / 1000);
    state.lastTs = ts;
    if (state.mode === "play" || state.mode === "over" || state.mode === "title") {
      update(dt);
    }
    render();
    requestAnimationFrame(frame);
  }

  playBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    startGame();
  });
  retryBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    startGame();
  });

  // Single listener on the app root so taps anywhere count once (no canvas+window double fire).
  document.getElementById("app").addEventListener(
    "pointerdown",
    (e) => {
      if (state.mode !== "play") return;
      if (e.target.closest && e.target.closest("button")) return;
      onTap(e);
    },
    { passive: false }
  );

  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);
})();
