/* Bioinformática en el aula · utilidades comunes de las prácticas online:
   SHA-256, descifrado de la retroalimentación y códigos de verificación del justificante. */
var BIO = (function () {
  'use strict';
  var K = '59826e53b2422ea909e8cce749584264', S = '4c65ac702f24944e', M = 'd2ebdf43356b97a33a304883a3db8f64';
  var RK = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function utf8(s) { return new TextEncoder().encode(s); }
  function sha256(bytes) {
    if (typeof bytes === 'string') bytes = utf8(bytes);
    var l = bytes.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n);
    m.set(bytes); m[l] = 0x80;
    var bl = l * 8; m[n - 4] = bl >>> 24; m[n - 3] = (bl >>> 16) & 255; m[n - 2] = (bl >>> 8) & 255; m[n - 1] = bl & 255;
    m[n - 5] = Math.floor(l / 0x20000000) & 255;
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19], w = new Array(64);
    for (var o = 0; o < n; o += 64) {
      for (var i = 0; i < 16; i++) w[i] = (m[o + 4 * i] << 24) | (m[o + 4 * i + 1] << 16) | (m[o + 4 * i + 2] << 8) | m[o + 4 * i + 3];
      for (i = 16; i < 64; i++) {
        var a = w[i - 15], b = w[i - 2];
        var s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        var s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var A = H[0], B = H[1], C = H[2], D = H[3], E = H[4], F = H[5], G = H[6], Hh = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((E >>> 6) | (E << 26)) ^ ((E >>> 11) | (E << 21)) ^ ((E >>> 25) | (E << 7));
        var t1 = (Hh + S1 + ((E & F) ^ (~E & G)) + RK[i] + w[i]) | 0;
        var S0 = ((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10));
        var t2 = (S0 + ((A & B) ^ (A & C) ^ (B & C))) | 0;
        Hh = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
      }
      H[0] = (H[0] + A) | 0; H[1] = (H[1] + B) | 0; H[2] = (H[2] + C) | 0; H[3] = (H[3] + D) | 0;
      H[4] = (H[4] + E) | 0; H[5] = (H[5] + F) | 0; H[6] = (H[6] + G) | 0; H[7] = (H[7] + Hh) | 0;
    }
    var out = new Uint8Array(32);
    for (i = 0; i < 8; i++) { out[4 * i] = H[i] >>> 24; out[4 * i + 1] = (H[i] >>> 16) & 255; out[4 * i + 2] = (H[i] >>> 8) & 255; out[4 * i + 3] = H[i] & 255; }
    return out;
  }
  function hex(b) { var s = ''; for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }
  function h(s) { return hex(sha256(S + '|' + s)).slice(0, 16); }
  function dec(x, tag) {
    var bin = atob(x), b = new Uint8Array(bin.length), ks = new Uint8Array(0), c = 0;
    while (ks.length < b.length) { var nk = new Uint8Array(ks.length + 32); nk.set(ks); nk.set(sha256(K + '|' + tag + '|' + c), ks.length); ks = nk; c++; }
    for (var i = 0; i < b.length; i++) b[i] = bin.charCodeAt(i) ^ ks[i];
    return JSON.parse(new TextDecoder().decode(b));
  }
  /* Código de verificación: 10 caracteres (base32 de Crockford) = 30 bits de datos
     (práctica, nota × 100, día) enmascarados + 20 bits de firma (nombre y datos). */
  var B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  var PRACTICAS = {"1": "Unidad 1 · EXPLORA 1", "2": "Unidad 1 · ANALIZA 1", "3": "Unidad 1 · INVESTIGA 1", "4": "Introducción · ACTIVIDADES DE INTRODUCCIÓN", "5": "Unidad 2 · EXPLORA 2", "6": "Unidad 2 · ANALIZA 2", "7": "Unidad 2 · INVESTIGA 2", "8": "Unidad 2 · Ampliación · EXPLORA 2+", "9": "Unidad 2 · Ampliación · ANALIZA 2+", "10": "Unidad 2 · Ampliación · INVESTIGA 2+", "11": "Unidad 3 · EXPLORA 3", "12": "Unidad 3 · ANALIZA 3", "13": "Unidad 3 · INVESTIGA 3", "14": "Unidad 3 · ÉTICA 3", "15": "Unidad 4 · EXPLORA 4", "16": "Unidad 4 · ANALIZA 4", "17": "Unidad 4 · INVESTIGA 4", "18": "Reto final · RETO FINAL (ESO)", "19": "Reto final · RETO FINAL (BACHILLERATO)"};
  var DAY0 = Date.UTC(2026, 0, 1);
  function normName(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase(); }
  function bits(bytes, n) { var v = 0n; for (var i = 0; i < 8; i++) v = (v << 8n) | BigInt(bytes[i]); return v >> BigInt(64 - n); }
  function dayOf(d) { return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAY0) / 864e5); }
  function dateOf(day) { var d = new Date(DAY0 + day * 864e5); return d.getUTCDate() + '/' + (d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
  function makeCode(num, nota100, name, date) {
    var nm = normName(name), day = dayOf(date || new Date());
    var payload = (BigInt(num & 63) << 24n) | (BigInt(nota100 & 1023) << 14n) | BigInt(day & 16383);
    var mac = bits(sha256(M + '|' + nm + '|' + payload), 20), mask = bits(sha256(M + '|m|' + nm + '|' + mac), 30);
    var v = ((payload ^ mask) << 20n) | mac, s = '';
    for (var i = 0; i < 10; i++) { s = B32[Number(v & 31n)] + s; v >>= 5n; }
    return s.slice(0, 5) + '-' + s.slice(5);
  }
  function readCode(code, name) {
    var c = String(code).toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    if (!/^[0-9A-HJKMNP-TV-Z]{10}$/.test(c)) return { ok: false, why: 'formato' };
    var v = 0n; for (var i = 0; i < 10; i++) v = (v << 5n) | BigInt(B32.indexOf(c[i]));
    var nm = normName(name), mac = v & 0xFFFFFn, payload = (v >> 20n) ^ bits(sha256(M + '|m|' + nm + '|' + mac), 30);
    if (bits(sha256(M + '|' + nm + '|' + payload), 20) !== mac) return { ok: false, why: 'firma' };
    var num = Number(payload >> 24n), nota = Number((payload >> 14n) & 1023n) / 100, day = Number(payload & 16383n);
    return { ok: true, practica: PRACTICAS[num] || ('Práctica ' + num), nota: nota, fecha: dateOf(day) };
  }
  /* Enlace al formulario del profesor: ?f=IDFORM.nombre.grupo.practica.nota.codigo (números entry.N) */
  function parseF(f) {
    var p = String(f || '').split('.');
    if (p.length !== 6 || !/^[\w-]{20,}$/.test(p[0]) || !p.slice(1).every(function (x) { return /^\d{5,12}$/.test(x); })) return null;
    return { id: p[0], e: p.slice(1) };
  }
  function formURL(F, vals) {
    return 'https://docs.google.com/forms/d/e/' + F.id + '/viewform?usp=pp_url' +
      F.e.map(function (e, i) { return '&entry.' + e + '=' + encodeURIComponent(vals[i]); }).join('');
  }
  /* Envía una fila al formulario del docente sin abrirlo (Google no deja leer la respuesta: no-cors). */
  function sendForm(F, vals) {
    var body = new URLSearchParams();
    F.e.forEach(function (e, i) { body.append('entry.' + e, vals[i]); });
    return fetch('https://docs.google.com/forms/d/e/' + F.id + '/formResponse', { method: 'POST', mode: 'no-cors', keepalive: true, body: body });
  }
  return { h: h, dec: dec, makeCode: makeCode, readCode: readCode, parseF: parseF, formURL: formURL, sendForm: sendForm, normName: normName, PRACTICAS: PRACTICAS };
})();
