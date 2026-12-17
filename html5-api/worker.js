"use strict";

// Подсчёт простых чисел сегментированным решетом Эратосфена.
// Память ограничена размером сегмента, поэтому N может быть большим.
var SEGMENT_SIZE = 1 << 20;

function countPrimes(n, onProgress) {
  if (n < 2) return 0;

  var limit = Math.floor(Math.sqrt(n));
  var base = new Uint8Array(limit + 1);
  var primes = [];

  for (var i = 2; i <= limit; i += 1) {
    if (base[i]) continue;
    primes.push(i);
    for (var j = i * i; j <= limit; j += i) base[j] = 1;
  }

  var count = 0;
  var lastReport = 0;

  for (var low = 2; low <= n; low += SEGMENT_SIZE) {
    var high = Math.min(low + SEGMENT_SIZE - 1, n);
    var size = high - low + 1;
    var composite = new Uint8Array(size);

    for (var k = 0; k < primes.length; k += 1) {
      var prime = primes[k];
      if (prime * prime > high) break;
      var start = Math.ceil(low / prime) * prime;
      if (start < prime * prime) start = prime * prime;
      for (var value = start; value <= high; value += prime) {
        composite[value - low] = 1;
      }
    }

    for (var offset = 0; offset < size; offset += 1) {
      if (!composite[offset]) count += 1;
    }

    var now = performance.now();
    if (now - lastReport > 120 || high === n) {
      lastReport = now;
      if (onProgress) onProgress(high / n);
    }
  }

  return count;
}

self.onmessage = function (event) {
  var message = event.data;
  if (!message || message.type !== "start") return;

  try {
    var n = Number(message.n);
    if (!Number.isInteger(n) || n < 2) throw new Error("Некорректное значение N");

    var startedAt = performance.now();
    var count = countPrimes(n, function (ratio) {
      self.postMessage({ type: "progress", ratio: ratio });
    });
    var elapsed = performance.now() - startedAt;

    self.postMessage({ type: "done", n: n, count: count, ms: Math.round(elapsed) });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error && error.message ? error.message : String(error)
    });
  }
};
