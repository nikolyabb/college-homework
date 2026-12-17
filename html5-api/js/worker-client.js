(function () {
  "use strict";

  var MAX_N = 2000000000;
  var MIN_N = 10;

  var form = document.getElementById("workerForm");
  var input = document.getElementById("workerN");
  var startButton = document.getElementById("startWorker");
  var stopButton = document.getElementById("stopWorker");
  var progress = document.getElementById("workerProgress");
  var progressBar = document.getElementById("workerProgressBar");
  var result = document.getElementById("workerResult");
  var framesOutput = document.getElementById("uiFrames");
  var elapsedOutput = document.getElementById("workerElapsed");

  var format = new Intl.NumberFormat("ru-RU");
  var worker = null;
  var running = false;
  var startedAt = 0;
  var elapsedTimer = 0;
  var frameRequest = 0;
  var frames = 0;

  function setResult(text, state) {
    result.textContent = text;
    result.className = "result" + (state ? " result--" + state : "");
  }

  function setRunning(value) {
    running = value;
    startButton.disabled = value;
    stopButton.disabled = !value;
    progress.hidden = !value;
  }

  function updateElapsed() {
    if (!running) return;
    elapsedOutput.textContent = ((performance.now() - startedAt) / 1000).toFixed(1) + " с";
  }

  function countFrames() {
    if (App.currentView !== "worker") {
      frameRequest = 0;
      return;
    }
    frames += 1;
    if (frames % 5 === 0) framesOutput.textContent = format.format(frames);
    frameRequest = requestAnimationFrame(countFrames);
  }

  function startFrames() {
    if (frameRequest) return;
    frameRequest = requestAnimationFrame(countFrames);
  }

  function stopFrames() {
    cancelAnimationFrame(frameRequest);
    frameRequest = 0;
  }

  function resetTimers() {
    clearInterval(elapsedTimer);
    elapsedTimer = 0;
    frames = 0;
    framesOutput.textContent = "0";
    elapsedOutput.textContent = "0,0 с";
    progressBar.style.width = "2%";
    progress.setAttribute("aria-valuenow", "0");
  }

  function releaseWorker() {
    if (worker) {
      worker.terminate();
      worker = null;
    }
    clearInterval(elapsedTimer);
    elapsedTimer = 0;
    setRunning(false);
  }

  function fail(message) {
    releaseWorker();
    setResult("Ошибка: " + message, "error");
    App.notify("Ошибка вычисления: " + message, "error");
  }

  function onWorkerMessage(event) {
    var message = event.data;
    if (!message || typeof message.type !== "string" || !running) return;

    if (message.type === "done") {
      var count = Number(message.count);
      if (!Number.isFinite(count)) {
        fail("воркер вернул некорректный результат");
        return;
      }
      progressBar.style.width = "100%";
      progress.setAttribute("aria-valuenow", "100");
      releaseWorker();
      setResult(
        "Готово: " + format.format(count) + " простых чисел ≤ " + format.format(message.n) +
        " за " + format.format(message.ms) + " мс.",
        "ok"
      );
      App.notify("Вычисление завершено успешно.", "ok");
    } else if (message.type === "progress") {
      var ratio = Math.min(Math.max(Number(message.ratio) || 0, 0), 1);
      progressBar.style.width = (ratio * 100).toFixed(1) + "%";
      progress.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
    } else if (message.type === "error") {
      fail(message.message || "неизвестная ошибка воркера");
    }
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    if (running) {
      App.notify("Вычисление уже выполняется.", "info");
      return;
    }

    var n = Number(input.value);
    if (!Number.isInteger(n) || n < MIN_N || n > MAX_N) {
      App.notify("Введите целое N от " + MIN_N + " до " + format.format(MAX_N) + ".", "error");
      setResult("Некорректный ввод: нужно целое число от " + MIN_N + " до " + format.format(MAX_N) + ".", "error");
      input.focus();
      return;
    }

    if (typeof Worker === "undefined") {
      setResult("Ошибка: браузер не поддерживает Web Workers.", "error");
      App.notify("Web Workers не поддерживаются этим браузером.", "error");
      return;
    }

    try {
      worker = new Worker("worker.js");
    } catch (error) {
      fail("не удалось создать воркер: " + error.message);
      return;
    }

    worker.onmessage = onWorkerMessage;
    worker.onmessageerror = function () {
      if (running) fail("не удалось прочитать сообщение воркера");
    };
    worker.onerror = function (event) {
      if (!running) return;
      fail(event.message ? "ошибка воркера: " + event.message : "не удалось загрузить worker.js");
      event.preventDefault();
    };

    resetTimers();
    setRunning(true);
    setResult("Вычисление в фоновом потоке…");
    startedAt = performance.now();
    elapsedTimer = setInterval(updateElapsed, 100);
    startFrames();

    worker.postMessage({ type: "start", n: n });
  });

  stopButton.addEventListener("click", function () {
    if (!running) return;
    releaseWorker();
    setResult("Остановлено пользователем.", "info");
    App.notify("Работа воркера остановлена.", "info");
  });

  App.onViewChange(function (view) {
    if (view === "worker") startFrames();
    else stopFrames();
  });

  window.addEventListener("beforeunload", function () {
    if (worker) worker.terminate();
  });

  if (new URLSearchParams(location.search).get("selftest") === "1") {
    runSelfTest();
  }

  function runSelfTest() {
    if (typeof Worker === "undefined") {
      console.error("FAIL: Web Workers не поддерживаются");
      return;
    }
    var cases = [[100, 25], [1000, 168]];
    var index = 0;
    var testWorker = new Worker("worker.js");

    testWorker.onmessage = function (event) {
      if (!event.data || event.data.type !== "done") return;
      var pair = cases[index];
      if (event.data.count === pair[1]) console.log("PASS primes(" + pair[0] + ") = " + pair[1]);
      else console.error("FAIL primes(" + pair[0] + ") = " + event.data.count + ", expected " + pair[1]);
      index += 1;
      if (index < cases.length) testWorker.postMessage({ type: "start", n: cases[index][0] });
      else testWorker.terminate();
    };

    testWorker.onerror = function (event) {
      console.error("FAIL: ошибка воркера: " + event.message);
      testWorker.terminate();
    };

    testWorker.postMessage({ type: "start", n: cases[0][0] });
  }
})();
