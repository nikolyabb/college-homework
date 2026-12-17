(function () {
  "use strict";

  var canvas = document.getElementById("scene");
  var wrap = canvas.parentElement;
  var controls = {
    add: document.getElementById("addBall"),
    clear: document.getElementById("clearBalls"),
    pause: document.getElementById("togglePause"),
    size: document.getElementById("ballSize"),
    sizeOut: document.getElementById("ballSizeOut"),
    connect: document.getElementById("connectBalls"),
    stats: document.getElementById("canvasStats")
  };

  var ctx = canvas.getContext("2d");
  if (!ctx) {
    App.notify("Canvas не поддерживается этим браузером.", "error");
    return;
  }

  var MAX_BALLS = 300;
  var COLORS = ["#38bdf8", "#f472b6", "#facc15", "#4ade80", "#fb923c", "#a78bfa"];
  var GRAVITY = 900;
  var FLOOR_BOUNCE = 0.82;
  var WALL_BOUNCE = 0.85;
  var LINK_DISTANCE = 130;

  var balls = [];
  var width = 0;
  var height = 0;
  var background = null;
  var running = false;
  var paused = false;
  var seeded = false;
  var rafId = 0;
  var lastTime = 0;
  var lastStatsTime = 0;
  var fps = 0;

  function resize() {
    var rect = wrap.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;

    width = rect.width;
    height = rect.height;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#0f172a");
    background.addColorStop(1, "#1e293b");

    balls.forEach(function (ball) {
      ball.x = Math.min(Math.max(ball.x, ball.r), width - ball.r);
      ball.y = Math.min(Math.max(ball.y, ball.r), height - ball.r);
    });
  }

  function addBall(x, y) {
    if (balls.length >= MAX_BALLS) {
      App.notify("Достигнут лимит " + MAX_BALLS + " мячей — очистите холст.", "error");
      return;
    }
    if (width < 1 || height < 1) resize();
    if (width < 1 || height < 1) return;

    var radius = Number(controls.size.value) || 16;
    var startX = typeof x === "number" ? x : radius + Math.random() * Math.max(1, width - radius * 2);
    var startY = typeof y === "number" ? y : radius + Math.random() * Math.max(1, height / 3);

    balls.push({
      x: Math.min(Math.max(startX, radius), width - radius),
      y: Math.min(Math.max(startY, radius), height - radius),
      vx: (Math.random() * 2 - 1) * 180,
      vy: (Math.random() * 2 - 1) * 120,
      r: radius,
      color: COLORS[balls.length % COLORS.length]
    });

    updateStats();
    if (!running) draw();
  }

  function step(dt) {
    balls.forEach(function (ball) {
      ball.vy += GRAVITY * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (ball.x - ball.r < 0) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx) * WALL_BOUNCE;
      } else if (ball.x + ball.r > width) {
        ball.x = width - ball.r;
        ball.vx = -Math.abs(ball.vx) * WALL_BOUNCE;
      }

      if (ball.y - ball.r < 0) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy) * WALL_BOUNCE;
      } else if (ball.y + ball.r > height) {
        ball.y = height - ball.r;
        ball.vy = -Math.abs(ball.vy) * FLOOR_BOUNCE;
        ball.vx *= 0.99;
        if (Math.abs(ball.vy) < 30) ball.vy = 0;
      }
    });
  }

  function draw() {
    ctx.fillStyle = background || "#0f172a";
    ctx.fillRect(0, 0, width, height);

    if (controls.connect.checked && balls.length > 1) {
      ctx.beginPath();
      for (var i = 0; i < balls.length; i += 1) {
        for (var j = i + 1; j < balls.length; j += 1) {
          var dx = balls[i].x - balls[j].x;
          var dy = balls[i].y - balls[j].y;
          if (dx * dx + dy * dy < LINK_DISTANCE * LINK_DISTANCE) {
            ctx.moveTo(balls[i].x, balls[i].y);
            ctx.lineTo(balls[j].x, balls[j].y);
          }
        }
      }
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    balls.forEach(function (ball) {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fillStyle = ball.color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.stroke();
    });
  }

  function updateStats() {
    controls.stats.textContent = "Мячей: " + balls.length + " · FPS: " + (fps ? Math.round(fps) : "—");
  }

  function frame(time) {
    if (!running) return;

    var dt = Math.min(Math.max((time - lastTime) / 1000, 0), 0.05);
    lastTime = time;

    step(dt);
    draw();

    if (dt > 0) fps = fps ? fps * 0.9 + (1 / dt) * 0.1 : 1 / dt;
    if (time - lastStatsTime > 250) {
      lastStatsTime = time;
      updateStats();
    }

    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (running || paused || document.hidden) return;
    resize();
    if (width < 1 || height < 1) return;

    if (!seeded) {
      seeded = true;
      addBall();
      addBall();
      addBall();
    }

    running = true;
    lastTime = performance.now();
    lastStatsTime = lastTime;
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function togglePause() {
    if (paused) {
      paused = false;
      controls.pause.textContent = "Пауза";
      controls.pause.setAttribute("aria-pressed", "false");
      start();
    } else {
      paused = true;
      controls.pause.textContent = "Продолжить";
      controls.pause.setAttribute("aria-pressed", "true");
      stop();
    }
  }

  controls.add.addEventListener("click", function () { addBall(); });

  controls.clear.addEventListener("click", function () {
    balls = [];
    fps = 0;
    updateStats();
    draw();
    App.notify("Холст очищен.", "info");
  });

  controls.pause.addEventListener("click", togglePause);

  controls.size.addEventListener("input", function () {
    controls.sizeOut.textContent = controls.size.value;
  });

  canvas.addEventListener("pointerdown", function (event) {
    var rect = canvas.getBoundingClientRect();
    addBall(event.clientX - rect.left, event.clientY - rect.top);
  });

  App.onViewChange(function (view) {
    if (view === "canvas") start();
    else stop();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
    else if (App.currentView === "canvas") start();
  });

  if (typeof ResizeObserver === "function") {
    var pendingResize = 0;
    new ResizeObserver(function () {
      cancelAnimationFrame(pendingResize);
      pendingResize = requestAnimationFrame(function () {
        resize();
        if (!running) draw();
      });
    }).observe(wrap);
  } else {
    window.addEventListener("resize", resize);
  }

  resize();
  updateStats();
})();
