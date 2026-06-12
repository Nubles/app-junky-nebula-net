const canvas = document.querySelector("#field");
const ctx = canvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const bestEl = document.querySelector("#best");
const chargeEl = document.querySelector("#charge");
const comboEl = document.querySelector("#combo");
const pauseButton = document.querySelector("#pauseButton");
const restartButton = document.querySelector("#restartButton");
const restartFooterButton = document.querySelector("#restartFooterButton");
const centerButton = document.querySelector("#centerButton");
const overlay = document.querySelector("#overlay");
const overlayTitle = document.querySelector("#overlayTitle");
const overlayText = document.querySelector("#overlayText");

const bestKey = "nebula-net-best-v1";
const keys = new Set();
const pointer = { active: false, x: canvas.width / 2, y: canvas.height / 2 };

let net = { x: canvas.width / 2, y: canvas.height / 2, radius: 52 };
let motes = [];
let sparks = [];
let stars = [];
let score = 0;
let best = Number(localStorage.getItem(bestKey) || 0);
let charge = 100;
let combo = 1;
let spawnTimer = 0;
let sparkTimer = 0;
let elapsed = 0;
let running = true;
let gameOver = false;
let lastTime = performance.now();

function makeStars() {
  stars = Array.from({ length: 90 }, (_, index) => ({
    x: (index * 151) % canvas.width,
    y: (index * 97) % canvas.height,
    size: 1 + (index % 3),
    drift: 12 + (index % 8) * 4
  }));
}

function resetGame() {
  net = { x: canvas.width / 2, y: canvas.height / 2, radius: 52 };
  pointer.x = net.x;
  pointer.y = net.y;
  motes = [];
  sparks = [];
  score = 0;
  charge = 100;
  combo = 1;
  spawnTimer = 0;
  sparkTimer = 0.8;
  elapsed = 0;
  running = true;
  gameOver = false;
  overlay.classList.add("is-hidden");
  pauseButton.textContent = "Pause";
  restartButton.textContent = "Restart Run";
  updateHud();
}

function spawnMote() {
  motes.push({
    x: -24,
    y: 70 + Math.random() * (canvas.height - 140),
    vx: 90 + elapsed * 1.7 + Math.random() * 52,
    vy: -26 + Math.random() * 52,
    radius: 11 + Math.random() * 8,
    color: Math.random() > 0.35 ? "#a7f3d0" : "#fde047"
  });
}

function spawnSpark() {
  sparks.push({
    x: canvas.width + 28,
    y: 70 + Math.random() * (canvas.height - 140),
    vx: -(120 + elapsed * 2 + Math.random() * 70),
    vy: -36 + Math.random() * 72,
    radius: 16 + Math.random() * 9,
    spin: Math.random() * Math.PI
  });
}

function updateNet(dt) {
  const speed = 360;
  if (keys.has("arrowleft") || keys.has("a")) net.x -= speed * dt;
  if (keys.has("arrowright") || keys.has("d")) net.x += speed * dt;
  if (keys.has("arrowup") || keys.has("w")) net.y -= speed * dt;
  if (keys.has("arrowdown") || keys.has("s")) net.y += speed * dt;
  if (pointer.active) {
    net.x += (pointer.x - net.x) * Math.min(1, dt * 10);
    net.y += (pointer.y - net.y) * Math.min(1, dt * 10);
  }
  net.x = Math.max(net.radius, Math.min(canvas.width - net.radius, net.x));
  net.y = Math.max(net.radius, Math.min(canvas.height - net.radius, net.y));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function update(dt) {
  if (!running || gameOver) return;
  elapsed += dt;
  charge -= dt * (3.6 + elapsed * 0.04);
  spawnTimer -= dt;
  sparkTimer -= dt;
  if (spawnTimer <= 0) {
    spawnMote();
    spawnTimer = Math.max(0.34, 0.92 - elapsed * 0.008);
  }
  if (sparkTimer <= 0) {
    spawnSpark();
    sparkTimer = Math.max(0.55, 1.45 - elapsed * 0.01);
  }

  updateNet(dt);

  motes.forEach((mote) => {
    mote.x += mote.vx * dt;
    mote.y += mote.vy * dt + Math.sin(elapsed * 3 + mote.x * 0.02) * 0.8;
  });
  sparks.forEach((spark) => {
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.spin += dt * 4;
  });

  motes = motes.filter((mote) => {
    if (distance(net, mote) < net.radius + mote.radius) {
      score += 10 * combo;
      charge = Math.min(100, charge + 6);
      combo = Math.min(9, combo + 1);
      if (score > best) {
        best = score;
        localStorage.setItem(bestKey, String(best));
      }
      updateHud();
      return false;
    }
    if (mote.x > canvas.width + 40 || mote.y < -60 || mote.y > canvas.height + 60) {
      combo = 1;
      updateHud();
      return false;
    }
    return true;
  });

  sparks = sparks.filter((spark) => {
    if (distance(net, spark) < net.radius + spark.radius - 8) {
      charge -= 24;
      combo = 1;
      updateHud();
      return false;
    }
    return spark.x > -70 && spark.y > -80 && spark.y < canvas.height + 80;
  });

  if (charge <= 0) endGame();
  updateHud();
}

function endGame() {
  running = false;
  gameOver = true;
  charge = 0;
  overlayTitle.textContent = "Net Discharged";
  overlayText.textContent = `Score ${score}. Best ${best}.`;
  pauseButton.textContent = "Restart";
  restartButton.textContent = "Play Again";
  overlay.classList.remove("is-hidden");
  updateHud();
}

function togglePause() {
  if (gameOver) {
    resetGame();
    return;
  }
  running = !running;
  pauseButton.textContent = running ? "Pause" : "Resume";
  overlayTitle.textContent = "Paused";
  overlayText.textContent = "Press Space or Resume to continue.";
  restartButton.textContent = "Restart Run";
  overlay.classList.toggle("is-hidden", running);
}

function updateHud() {
  scoreEl.textContent = score;
  bestEl.textContent = best;
  chargeEl.textContent = Math.max(0, Math.round(charge));
  comboEl.textContent = `x${combo}`;
}

function drawBackground() {
  const gradient = ctx.createRadialGradient(net.x, net.y, 20, canvas.width / 2, canvas.height / 2, 620);
  gradient.addColorStop(0, "#16245d");
  gradient.addColorStop(0.55, "#0b1028");
  gradient.addColorStop(1, "#050816");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(248, 250, 252, 0.78)";
  stars.forEach((star) => {
    const x = (star.x - elapsed * star.drift) % canvas.width;
    ctx.fillRect(x < 0 ? x + canvas.width : x, star.y, star.size, star.size);
  });
}

function drawNet() {
  ctx.save();
  ctx.translate(net.x, net.y);
  ctx.strokeStyle = "rgba(167, 243, 208, 0.92)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, net.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-net.radius, i * 18);
    ctx.lineTo(net.radius, i * 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i * 18, -net.radius);
    ctx.lineTo(i * 18, net.radius);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMote(mote) {
  ctx.save();
  ctx.translate(mote.x, mote.y);
  ctx.fillStyle = mote.color;
  ctx.beginPath();
  ctx.arc(0, 0, mote.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.beginPath();
  ctx.arc(-mote.radius * 0.3, -mote.radius * 0.35, mote.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpark(spark) {
  ctx.save();
  ctx.translate(spark.x, spark.y);
  ctx.rotate(spark.spin);
  ctx.fillStyle = "#fb7185";
  ctx.strokeStyle = "#fecdd3";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI * 2 * i) / 8;
    const radius = i % 2 === 0 ? spark.radius + 8 : spark.radius - 4;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function draw() {
  drawBackground();
  motes.forEach(drawMote);
  sparks.forEach(drawSpark);
  drawNet();
}

function loop(now) {
  const dt = Math.min(0.04, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height
  };
}

canvas.addEventListener("pointerdown", (event) => {
  pointer.active = true;
  Object.assign(pointer, canvasPoint(event));
});

canvas.addEventListener("pointermove", (event) => {
  if (!pointer.active && event.pointerType !== "mouse") return;
  Object.assign(pointer, canvasPoint(event));
  if (event.pointerType === "mouse") pointer.active = true;
});

window.addEventListener("pointerup", () => {
  pointer.active = false;
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (event.code === "Space") {
    event.preventDefault();
    togglePause();
  }
});

document.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

pauseButton.addEventListener("click", togglePause);
restartButton.addEventListener("click", resetGame);
restartFooterButton.addEventListener("click", resetGame);
centerButton.addEventListener("click", () => {
  pointer.active = false;
  net.x = canvas.width / 2;
  net.y = canvas.height / 2;
});

makeStars();
resetGame();
requestAnimationFrame(loop);
