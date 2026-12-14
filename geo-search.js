'use strict';

/*
 * ZEProX Infinity 3 Wave 3 Task 6 — streaming geo search (staging).
 *
 * Before: server.js geoLoad() JSON.parse()d both geo files (172,394 records,
 * 7.1 MB on disk) into a retained array on first /api/geo hit. Measured
 * locally 14 Dec 2026 (post-GC): +35.2 MB heapUsed / +37.5 MB RSS retained
 * after one search, never released for process life (ZX3-N02 / ZX3-023).
 * Streaming version: +0.4 MB heapUsed / +0.9 MB RSS after four searches.
 *
 * Now: each uncached query streams the two files in 64 KB chunks and keeps
 * only the requested page window (<=50 records) plus counters. Nothing from
 * the dataset is retained between requests. A small LRU cache (256 result
 * payloads, each a <=50-row page) makes repeat searches instant, in-flight
 * identical queries share one scan, and at most 2 scans run concurrently so
 * a burst cannot multiply transient CPU/memory.
 *
 * Dataset format (verified for the shipped files): a single JSON array of
 * [name, countryCode, admin1, population, lat, lon] rows, no whitespace,
 * no name containing the record separator "],[", countryCode always
 * 2 chars. If the dataset is regenerated, keep that shape or update this
 * scanner; test-server.js pins known totals (delhi=8, cc=IN 7245,
 * sao=497, records=172394) so a format break fails tests loudly.
 *
 * Matching semantics are unchanged from the old in-memory filter:
 *   cc: exact countryCode match (second field — NOT admin1, which can
 *       also be e.g. "IN" for Indiana; an earlier prototype that searched
 *       the raw row for ',"IN",' over-counted 7598 vs the true 7245).
 *   q:  geoNorm(name).includes(q) with q already geoNorm()ed by caller;
 *       diacritic-insensitive ("sao" matches "São Paulo").
 * Result order is dataset order, identical to before.
 */

const fs = require('fs');
const path = require('path');

const GEO_FILES = [
  path.join(__dirname, 'geo-cities.json'),
  path.join(__dirname, 'geo-cities2.json'),
];
const CACHE_MAX = 256;
const MAX_CONCURRENT_SCANS = 2;

function geoNorm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/* Stream one file as Buffers (external memory, minimal V8 heap churn:
 * a string-based scanner expanded server RSS ~30 MB through slice/lowercase
 * allocation arena growth even though heapUsed stayed small). Only the
 * name field of each row is decoded for matching; full rows are decoded
 * and JSON.parse()d only when they land in the requested page window.
 * A missing/unreadable file contributes zero rows (same fail-soft
 * behaviour as the old geoLoad try/catch). */
const SEP = Buffer.from('],[');
function scanFile(file, q, cc, from, to, state, out) {
  return new Promise((resolve) => {
    let buf = Buffer.alloc(0);
    let pos = 0; // start of current row inside buf
    let started = false;
    const rs = fs.createReadStream(file, { highWaterMark: 65536 });

    function handleRow(row) { // Buffer view: ["name","CC",...]
      state.records++;
      if (q || cc) {
        // Locate end of name string (byte scan, escape-aware).
        let j = 2;
        while (j < row.length) {
          if (row[j] === 0x5c) j += 2; // backslash
          else if (row[j] === 0x22) break; // quote
          else j++;
        }
        if (cc) {
          // ","CC", follows the name; compare bytes, no decode.
          if (row[j + 3] !== cc.charCodeAt(0) || row[j + 4] !== cc.charCodeAt(1)) return;
        }
        if (q) {
          let name = row.toString('utf8', 2, j);
          if (name.includes('\\')) {
            try { name = JSON.parse('"' + name + '"'); } catch { /* keep raw */ }
          }
          const lower = name.toLowerCase();
          if (!lower.includes(q) &&
              !(/[^\x00-\x7F]/.test(name) && geoNorm(name).includes(q))) return;
        }
      }
      if (state.total >= from && state.total < to) {
        try {
          const c = JSON.parse(row.toString('utf8'));
          out.push({ name: c[0], country: c[1], admin1: c[2], population: c[3], lat: c[4], lon: c[5] });
        } catch { /* malformed row: counted in total, skipped in page */ }
      }
      state.total++;
    }

    rs.on('data', (chunk) => {
      buf = pos > 0 ? Buffer.concat([buf.subarray(pos), chunk]) : Buffer.concat([buf, chunk]);
      pos = 0;
      if (!started) {
        if (buf.length === 0) return;
        pos = buf.indexOf(0x5b) + 1; // skip outer '['
        started = true;
      }
      for (;;) {
        const sep = buf.indexOf(SEP, pos);
        if (sep === -1) break;
        handleRow(buf.subarray(pos, sep + 1));
        pos = sep + 2;
      }
      // Keep only the partial-row tail for the next chunk.
      buf = buf.subarray(pos);
      pos = 0;
    });
    rs.on('end', () => {
      // Tail is the final row plus the outer ']'.
      let tail = buf;
      while (tail.length && (tail[tail.length - 1] === 0x5d || tail[tail.length - 1] === 0x0a)) {
        tail = tail.subarray(0, tail.length - 1);
        if (tail.length && tail[tail.length - 1] === 0x5d && tail[0] === 0x5b) break;
      }
      if (tail.length && tail[0] === 0x5b) handleRow(tail);
      resolve();
    });
    rs.on('error', () => resolve());
  });
}

async function scanAll(q, cc, page, limit) {
  const state = { total: 0, records: 0 };
  const results = [];
  const from = page * limit;
  const to = from + limit;
  for (const file of GEO_FILES) {
    await scanFile(file, q, cc, from, to, state, results);
  }
  return { total: state.total, records: state.records, results };
}

// --- LRU result cache + in-flight dedupe + concurrency cap ---
const cache = new Map(); // key -> payload object (page-sized only)
const inflight = new Map(); // key -> Promise<payload>
let activeScans = 0;
const waiters = [];

function acquire() {
  if (activeScans < MAX_CONCURRENT_SCANS) { activeScans++; return Promise.resolve(); }
  return new Promise((resolve) => waiters.push(resolve));
}
function release() {
  const next = waiters.shift();
  if (next) next(); // hand the slot straight to the next waiter
  else activeScans--;
}

/* q must already be geoNorm()ed and length-capped by the caller.
 * Returns { total, records, results } in dataset order. */
async function geoSearch(q, cc, page, limit) {
  const key = q + '|' + cc + '|' + page + '|' + limit;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit); // refresh LRU position
    return hit;
  }
  if (inflight.has(key)) return inflight.get(key);

  const job = (async () => {
    await acquire();
    try {
      const payload = await scanAll(q, cc, page, limit);
      cache.set(key, payload);
      if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
      return payload;
    } finally {
      release();
      inflight.delete(key);
    }
  })();
  inflight.set(key, job);
  return job;
}

module.exports = { geoSearch, geoNorm, _cacheSize: () => cache.size };
