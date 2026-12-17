(function () {
  "use strict";

  var VIEWS = {
    history: "История браузера",
    canvas: "Графика и анимация",
    worker: "Web Workers"
  };
  var TRAIL_KEY = "html5api.trail.v1";

  var sections = {};
  var navLinks = {};
  var listeners = [];
  var current = null;
  var trail = [];
  var currentIndex = -1;

  var toast = document.getElementById("toast");
  var toastTimer = 0;

  function notify(message, type) {
    if (!toast) return;
    toast.textContent = message;
    toast.className = "toast toast--" + (type || "info");
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.hidden = true;
    }, 4500);
  }

  function hasView(view) {
    return Object.prototype.hasOwnProperty.call(VIEWS, view);
  }

  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, "").split(/[/?]/)[0];
    return hasView(raw) ? raw : null;
  }

  function timeLabel(at) {
    if (!Number.isFinite(at)) return "";
    try {
      return new Date(at).toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
    } catch (error) {
      return "";
    }
  }

  function loadTrail() {
    try {
      var raw = sessionStorage.getItem(TRAIL_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.trail)) return null;

      var entries = data.trail.filter(function (entry) {
        return entry && hasView(entry.view) && Number.isInteger(entry.index) && Number.isFinite(entry.at);
      }).map(function (entry) {
        return { view: entry.view, index: entry.index, at: entry.at };
      });

      return {
        trail: entries,
        current: Number.isInteger(data.current) ? data.current : -1
      };
    } catch (error) {
      return null;
    }
  }

  function saveTrail() {
    try {
      sessionStorage.setItem(TRAIL_KEY, JSON.stringify({ trail: trail, current: currentIndex }));
    } catch (error) {
      /* приватный режим или переполнение — история просто не переживёт перезагрузку */
    }
  }

  function upsertEntry(index, view, at) {
    var found = false;
    trail.forEach(function (entry) {
      if (entry.index === index) {
        entry.view = view;
        entry.at = at;
        found = true;
      }
    });
    if (!found) trail.push({ index: index, view: view, at: at });
    trail.sort(function (a, b) { return a.index - b.index; });
  }

  function truncateAfter(index) {
    trail = trail.filter(function (entry) { return entry.index <= index; });
  }

  function renderTrail() {
    var list = document.getElementById("historyTrail");
    if (!list) return;

    while (list.firstChild) list.removeChild(list.firstChild);

    trail.forEach(function (entry, position) {
      var item = document.createElement("li");
      item.className = "trail-item" +
        (entry.index === currentIndex ? " is-current" : "") +
        (entry.index > currentIndex ? " is-future" : "");

      var button = document.createElement("button");
      button.type = "button";
      button.className = "trail-link";
      button.dataset.historyIndex = String(entry.index);
      button.disabled = entry.index === currentIndex;
      if (entry.index === currentIndex) button.setAttribute("aria-current", "step");

      var number = document.createElement("span");
      number.className = "trail-num";
      number.textContent = String(position + 1);

      var name = document.createElement("span");
      name.className = "trail-name";
      name.textContent = VIEWS[entry.view];

      var time = document.createElement("span");
      time.className = "trail-time";
      time.textContent = timeLabel(entry.at);

      button.appendChild(number);
      button.appendChild(name);
      button.appendChild(time);
      item.appendChild(button);
      list.appendChild(item);
    });
  }

  function updateHistoryPanel() {
    var length = document.getElementById("histLength");
    var hash = document.getElementById("histHash");
    var state = document.getElementById("histState");
    if (length) length.textContent = String(history.length);
    if (hash) hash.textContent = location.hash || "(пусто)";
    if (state) state.textContent = history.state ? JSON.stringify(history.state, null, 2) : "null";
    renderTrail();
  }

  function setView(view) {
    current = view;

    Object.keys(sections).forEach(function (key) {
      sections[key].hidden = key !== view;
    });

    Object.keys(navLinks).forEach(function (key) {
      var active = key === view;
      navLinks[key].classList.toggle("is-active", active);
      if (active) navLinks[key].setAttribute("aria-current", "page");
      else navLinks[key].removeAttribute("aria-current");
    });

    document.title = VIEWS[view] + " — HTML5 API";
    updateHistoryPanel();

    listeners.forEach(function (fn) {
      fn(view);
    });
  }

  function navigate(view) {
    if (!hasView(view) || view === current) return;

    var nextIndex = currentIndex + 1;
    var at = Date.now();

    try {
      history.pushState({ view: view, index: nextIndex, at: at }, "", "#" + view);
    } catch (error) {
      notify("Не удалось добавить запись в историю: " + error.message, "error");
      return;
    }

    truncateAfter(currentIndex);
    currentIndex = nextIndex;
    upsertEntry(currentIndex, view, at);
    saveTrail();
    setView(view);
  }

  window.App = {
    notify: notify,
    onViewChange: function (fn) { listeners.push(fn); },
    navigate: navigate,
    get currentView() { return current; }
  };

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-view]").forEach(function (element) {
      sections[element.dataset.view] = element;
    });
    document.querySelectorAll("[data-route]").forEach(function (element) {
      navLinks[element.dataset.route] = element;
    });

    document.addEventListener("click", function (event) {
      var link = event.target.closest("[data-route]");
      if (!link) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      navigate(link.dataset.route);
    });

    var trailList = document.getElementById("historyTrail");
    if (trailList) {
      trailList.addEventListener("click", function (event) {
        var button = event.target.closest("[data-history-index]");
        if (!button || button.disabled) return;
        var target = Number(button.dataset.historyIndex);
        var delta = target - currentIndex;
        if (delta !== 0) history.go(delta);
      });
    }

    var saved = loadTrail();
    if (saved) {
      trail = saved.trail;
      currentIndex = saved.current;
    }

    var rawHash = location.hash;
    var requested = parseHash();
    var initial = requested || "history";
    var stored = history.state;
    var index = currentIndex >= 0 ? currentIndex + 1 : 0;
    var at = Date.now();

    if (stored && hasView(stored.view) && Number.isInteger(stored.index)) {
      index = stored.index;
      if (Number.isFinite(stored.at)) at = stored.at;
      if (stored.view !== initial) index = currentIndex + 1;
    }

    history.replaceState({ view: initial, index: index, at: at }, "", "#" + initial);
    currentIndex = index;
    upsertEntry(index, initial, at);
    saveTrail();
    setView(initial);

    if (rawHash && !requested) {
      notify("Раздел не найден — открыта «История».", "error");
    }

    window.addEventListener("popstate", function (event) {
      var state = event.state;
      var rawHash = location.hash;
      var requested = parseHash();
      var view = state && hasView(state.view) ? state.view : (requested || "history");

      if (!state || !hasView(state.view) || !Number.isInteger(state.index)) {
        // Переход на фрагмент создаёт новую запись без state — нумеруем её сами.
        var nextIndex = currentIndex + 1;
        var nextAt = Date.now();
        try {
          history.replaceState({ view: view, index: nextIndex, at: nextAt }, "", "#" + view);
        } catch (error) {
          notify("Не удалось обновить состояние истории: " + error.message, "error");
        }
        truncateAfter(currentIndex);
        currentIndex = nextIndex;
        upsertEntry(currentIndex, view, nextAt);
        saveTrail();
        setView(view);
        if (!requested && rawHash && rawHash !== "#") {
          notify("Раздел не найден — открыта «История».", "error");
        }
        return;
      }

      currentIndex = state.index;
      upsertEntry(currentIndex, view, Number.isFinite(state.at) ? state.at : Date.now());
      saveTrail();
      setView(view);
    });

    window.addEventListener("hashchange", function () {
      var view = parseHash();
      var state = history.state;

      if (view && state && hasView(state.view) && state.view === view && Number.isInteger(state.index)) {
        currentIndex = state.index;
        upsertEntry(currentIndex, view, Number.isFinite(state.at) ? state.at : Date.now());
        saveTrail();
        if (view === current) updateHistoryPanel();
        else setView(view);
        return;
      }

      var nextIndex = currentIndex + 1;
      var at = Date.now();
      var target = view || "history";

      history.replaceState({ view: target, index: nextIndex, at: at }, "", "#" + target);
      truncateAfter(currentIndex);
      currentIndex = nextIndex;
      upsertEntry(currentIndex, target, at);
      saveTrail();
      setView(target);

      if (!view) notify("Раздел не найден — открыта «История».", "error");
    });

    document.getElementById("historyBack").addEventListener("click", function () {
      history.back();
    });
    document.getElementById("historyForward").addEventListener("click", function () {
      history.forward();
    });
  });
})();
