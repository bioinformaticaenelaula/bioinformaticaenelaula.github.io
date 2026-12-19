/* Bioinformática en el aula · motor de las prácticas online (como un cuestionario de Moodle).
   Modos: interactivo (comprobar cada pregunta, con pistas) y diferido (se corrige todo al final).
   Prácticas sin nota (ética, reto final): solo respuestas abiertas, que se guardan y se entregan. */
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('data').textContent);
  var P = D.page, Q = D.q;
  document.documentElement.style.setProperty('--pc', P.col);
  var KEY = 'bioaula-' + P.id + '-v1';
  var F = P.graded ? BIO.parseF(new URLSearchParams(location.search).get('f')) : null;
  var DEF = P.mode === 'deferred';
  var st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  if (!st.seed) st.seed = Math.floor(Math.random() * 233280);
  if (!st.q) st.q = {};
  if (!st.draft) st.draft = {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function tag(i) { return P.id + '/' + (i + 1); }
  function es(n, d) { return Number(n).toLocaleString('es-ES', { minimumFractionDigits: d || 0, maximumFractionDigits: 2 }); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var cache = {};
  function rev(i) { return cache[i] || (cache[i] = BIO.dec(Q[i].x, tag(i))); }
  function hasModel(i) { try { return !!rev(i).general; } catch (e) { return false; } }
  function norm(s) { return String(s).normalize('NFC').trim().replace(/\s+/g, ' ').toUpperCase(); }
  function numkey(v) { v = Math.round(v * 1e6) / 1e6; return String(v); }
  function shuffle(n, seed) {
    var a = []; for (var k = 0; k < n; k++) a.push(k);
    for (var i = n - 1; i > 0; i--) { seed = (seed * 9301 + 49297) % 233280; var j = Math.floor(seed / 233280 * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function isGraded(q) { return q.type !== 'essay' && q.type !== 'description'; }
  function multi(q) { return q.type === 'match' || q.type === 'ddimageortext'; }
  var graded = Q.filter(isGraded);
  var num = 0;
  Q.forEach(function (q) { if (q.type !== 'description') q.n = ++num; });
  var LBL = P.graded ? 'Pregunta ' : 'Paso ';

  /* ---------- dibujo de las preguntas ---------- */
  function sel(id, opts) {
    return '<select id="' + id + '"><option value="">Elige…</option>' +
      opts.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  }
  function inputHTML(q, i) {
    if (q.type === 'multichoice') {
      var order = q.fixed ? q.opts.map(function (_, k) { return k; }) : shuffle(q.opts.length, st.seed + i * 7), t = q.single ? 'radio' : 'checkbox';
      return '<p class="txt">' + (q.single ? 'Elige una respuesta:' : 'Elige una o más respuestas:') + '</p>' +
        order.map(function (k) { return '<label class="opt" data-k="' + k + '"><input type="' + t + '" name="q' + i + '" id="q' + i + 'o' + k + '" value="' + k + '">' + q.opts[k] + '</label>'; }).join('');
    }
    if (q.type === 'match') {
      var ch = q.choices.map(function (c, k) { return [k, c]; });
      return '<p class="txt">Relaciona cada elemento con su respuesta:</p><div class="match">' +
        q.stems.map(function (s, k) { return '<div class="mrow" id="q' + i + 'r' + k + '"><div class="stem">' + s + '</div>' + sel('q' + i + 's' + k, ch) + '</div>'; }).join('') + '</div>';
    }
    if (q.type === 'ddimageortext') {
      return '<p class="txt">Elige qué va en cada recuadro numerado de la imagen:</p><div class="dd"><img src="' + q.bg + '" alt="" width="' + q.W + '" height="' + q.H + '">' +
        q.drops.map(function (d, k) { return '<span class="zone" id="q' + i + 'z' + k + '" style="left:' + d.x + '%;top:' + d.y + '%">' + (k + 1) + '</span>'; }).join('') + '</div><div class="match">' +
        q.drops.map(function (d, k) {
          var ch = q.drags.map(function (g, j) { return [j, g.l, g.g]; }).filter(function (g) { return g[2] === d.g; });
          return '<div class="mrow" id="q' + i + 'r' + k + '"><div class="stem"><strong>Recuadro ' + (k + 1) + '</strong></div>' + sel('q' + i + 's' + k, ch) + '</div>';
        }).join('') + '</div>';
    }
    if (q.type === 'essay') return '<label class="txt" for="q' + i + 'in">Tu respuesta:</label><textarea id="q' + i + 'in"></textarea>' +
      (q.attach ? '<p class="note">📎 Este paso pide además un archivo (una captura, una foto o el póster). Entrégaselo a tu profesor o profesora como te indique.</p>' : '');
    return '<label class="txt" for="q' + i + 'in">Respuesta:</label><input type="text" id="q' + i + 'in" autocomplete="off"' + (q.type === 'numerical' ? ' inputmode="decimal"' : '') + '>';
  }
  $('#qs').innerHTML = Q.map(function (q, i) {
    if (q.type === 'description') return '<article class="q" id="p' + (i + 1) + '"><div class="body">' + q.text + '</div></article>';
    var head = q.type === 'essay' ? (P.graded ? 'Pregunta abierta · No puntúa' : 'Respuesta abierta') : 'Puntúa sobre ' + es(q.mark);
    var btn = '';
    if (q.type === 'essay') btn = hasModel(i) ? '<button data-i="' + i + '" class="chk">Ver la respuesta modelo</button>' : '';
    else if (!DEF) btn = '<button data-i="' + i + '" class="chk">Comprobar</button><button data-i="' + i + '" class="sec retry" hidden>Intentar de nuevo</button>';
    return '<article class="q" id="p' + (i + 1) + '"><h2>' + LBL + q.n + ' <span>' + head + '</span></h2><div class="body">' + q.text +
      '<div class="ans">' + inputHTML(q, i) + '<div class="row">' + btn + '<span class="tries" id="t' + i + '"></span></div>' +
      '<div id="f' + i + '"></div></div></div></article>';
  }).join('');
  $('#dots').innerHTML = Q.map(function (q, i) { return q.type === 'description' ? '' : '<a href="#p' + (i + 1) + '" id="d' + i + '" aria-label="' + LBL + q.n + '">' + q.n + '</a>'; }).join('');

  /* ---------- respuestas y corrección ---------- */
  function answerOf(q, i) {
    if (q.type === 'multichoice') return $$('input[name=q' + i + ']:checked').map(function (e) { return +e.value; });
    if (multi(q)) return (q.stems || q.drops).map(function (_, k) { var v = $('#q' + i + 's' + k).value; return v === '' ? null : +v; });
    return $('#q' + i + 'in').value;
  }
  function setAnswer(q, i, a) {
    if (q.type === 'multichoice') a.forEach(function (k) { var e = $('#q' + i + 'o' + k); if (e) e.checked = true; });
    else if (multi(q)) a.forEach(function (v, k) { $('#q' + i + 's' + k).value = v === null ? '' : v; });
    else $('#q' + i + 'in').value = a;
  }
  function empty(q, a) {
    if (q.type === 'multichoice') return !a.length;
    if (multi(q)) return a.every(function (v) { return v === null; });
    return !String(a).trim();
  }
  function grade(q, i, a) {
    if (q.type === 'numerical') {
      var raw = String(a).trim().replace(/\s/g, '');
      if (!/^-?\d+([.,]\d+)?$/.test(raw)) return null;
      var v = parseFloat(raw.replace(',', '.'));
      if (q.int) v = Math.round(v);
      return q.ok.indexOf(BIO.h(tag(i) + '|' + numkey(v))) >= 0 ? 1 : 0;
    }
    if (q.type === 'shortanswer') { if (!String(a).trim()) return null; return q.ok[BIO.h(tag(i) + '|' + norm(a))] || 0; }
    if (multi(q)) {
      if (empty(q, a)) return null;
      var good = 0; a.forEach(function (v, k) { if (v !== null && BIO.h(tag(i) + '|' + k + '|' + v) === q.ok[k]) good++; });
      return Math.round(good / q.ok.length * 1e4) / 1e4;
    }
    if (!a.length) return null;
    return q.ok[BIO.h(tag(i) + '|' + a.slice().sort(function (x, y) { return x - y; }).join(','))] || 0;
  }
  function lock(i, on) {
    $$('#p' + (i + 1) + ' .ans input, #p' + (i + 1) + ' .ans textarea, #p' + (i + 1) + ' .ans select').forEach(function (e) { e.disabled = on; });
    var c = $('#p' + (i + 1) + ' .chk'); if (c) c.disabled = on;
  }
  function render(i) {
    var q = Q[i], s = st.q[i], box = $('#f' + i), dot = $('#d' + i), retry = $('#p' + (i + 1) + ' .retry');
    if (q.type === 'description') return;
    dot.className = ''; box.innerHTML = ''; if (retry) retry.hidden = true;
    if (q.type === 'essay') {
      var ta = $('#q' + i + 'in');
      ta.value = s ? s.ans : (st.draft[i] !== undefined ? st.draft[i] : q.tmpl || '');
      var model = hasModel(i);
      $('#t' + i).textContent = model ? 'Escribe tu respuesta y después compárala con la respuesta modelo.' : 'Tu respuesta se guarda sola en este navegador.';
      if (!P.graded && ta.value.trim() && ta.value !== q.tmpl) dot.className = 'open';
      if (!s) { lock(i, false); return; }
      lock(i, true); dot.className = 'open';
      box.innerHTML = '<div class="fb model">' + rev(i).general + '</div>';
      return;
    }
    $('#t' + i).textContent = DEF ? '' : q.tries > 1 ? 'Intentos: ' + (s ? s.tries : 0) + ' de ' + q.tries : 'Un solo intento';
    if (DEF && !st.done) {
      if (st.draft[i] !== undefined) { setAnswer(q, i, st.draft[i]); if (!empty(q, st.draft[i])) dot.className = 'open'; }
      lock(i, false); return;
    }
    if (!s) { lock(i, false); return; }
    setAnswer(q, i, s.ans);
    var R = rev(i);
    if (!s.done) {
      box.innerHTML = '<div class="fb bad"><p><strong>' + (s.frac > 0 ? 'Respuesta parcialmente correcta.' : 'Respuesta incorrecta.') + '</strong></p>' + (R.hints[s.tries - 1] || '') + '</div>';
      lock(i, true); if (retry) retry.hidden = false; return;
    }
    lock(i, true);
    var cls = s.frac >= 1 ? 'ok' : s.frac > 0 ? 'part' : 'bad';
    dot.className = cls;
    var msg = s.blank ? '<p><strong>Sin responder.</strong></p>' : R.fb ? R.fb[cls === 'ok' ? 'correct' : cls === 'part' ? 'partiallycorrect' : 'incorrect'] : '';
    if (!msg) msg = '<p><strong>' + (cls === 'ok' ? 'Respuesta correcta.' : cls === 'part' ? 'Respuesta parcialmente correcta.' : 'Respuesta incorrecta.') + '</strong></p>';
    var right = '';
    if (q.type === 'multichoice') {
      $$('#p' + (i + 1) + ' .opt').forEach(function (l) {
        var k = +l.dataset.k;
        if (s.ans.indexOf(k) >= 0) l.classList.add(R.good.indexOf(k) >= 0 ? 'right' : 'wrong');
      });
      s.ans.forEach(function (k) { if (R.ofb && R.ofb[k]) msg += '<div class="ofb">' + R.ofb[k] + '</div>'; });
      if (cls !== 'ok') right = '<p>La respuesta correcta es: <strong>' + esc(R.right) + '</strong></p>';
    } else if (multi(q)) {
      var wrong = [];
      s.ans.forEach(function (v, k) {
        var ok = v !== null && BIO.h(tag(i) + '|' + k + '|' + v) === q.ok[k];
        $('#q' + i + 'r' + k).classList.add(ok ? 'right' : 'wrong');
        var z = $('#q' + i + 'z' + k); if (z) z.classList.add(ok ? 'right' : 'wrong');
        if (!ok) wrong.push(k);
      });
      if (wrong.length) right = '<p>Las respuestas correctas son:</p><ul>' + wrong.map(function (k) {
        return '<li>' + (q.type === 'match' ? esc(q.stems[k].replace(/<[^>]+>/g, '').trim()) : 'Recuadro ' + (k + 1)) + ' → <strong>' + esc(R.rights[k]) + '</strong></li>';
      }).join('') + '</ul>';
    } else if (cls !== 'ok') right = '<p>La respuesta correcta es: <strong>' + esc(R.right) + '</strong></p>';
    box.innerHTML = '<div class="fb ' + cls + '">' + msg + '<p>Puntuación: ' + es(s.mark) + ' sobre ' + es(q.mark) +
      (s.tries > 1 && s.frac > 0 ? ' (' + s.tries + '.º intento, con penalización)' : '') + '.</p>' + right +
      (R.general ? '<div class="gen">' + R.general + '</div>' : '') + '</div>';
  }
  function total() {
    var sum = 0, n = 0;
    Q.forEach(function (q, i) { if (isGraded(q) && st.q[i] && st.q[i].done && !st.q[i].blank) { sum += st.q[i].mark; n++; } });
    return { sum: sum, n: n, nota: P.total ? Math.round(sum / P.total * 1000) / 100 : 0 };
  }
  function essays() {
    return Q.map(function (q, i) {
      if (q.type !== 'essay') return null;
      var a = st.q[i] ? st.q[i].ans : st.draft[i];
      return { n: q.n, q: q.text.replace(/<img[^>]*>/g, ''), a: a && a !== q.tmpl ? a : '' };
    }).filter(Boolean);
  }
  function refresh() {
    if (!P.graded) {
      var e = essays(), done = e.filter(function (x) { return x.a.trim(); }).length;
      $('#score').textContent = done + ' de ' + e.length + ' respuestas escritas';
      $('#finstate').innerHTML = 'Llevas <strong>' + done + ' de ' + e.length + '</strong> respuestas escritas. Cuando termines, escribe tu nombre y tu grupo y pulsa el botón para ver todas tus respuestas juntas.';
      return;
    }
    var t = total();
    if (DEF && !st.done) {
      var ans = Q.filter(function (q, i) { return isGraded(q) && st.draft[i] !== undefined && !empty(q, st.draft[i]); }).length;
      $('#score').textContent = ans + ' de ' + graded.length + ' respondidas';
      $('#finstate').innerHTML = 'Llevas <strong>' + ans + ' de ' + graded.length + '</strong> preguntas respondidas. Cuando pulses el botón se corregirán todas y ya no podrás cambiarlas.';
      return;
    }
    $('#score').textContent = t.n + ' de ' + graded.length + ' respondidas · ' + es(t.sum) + ' de ' + es(P.total) + ' puntos';
    $('#finstate').innerHTML = t.n < graded.length
      ? 'Llevas <strong>' + t.n + ' de ' + graded.length + '</strong> preguntas que puntúan. Las que dejes sin responder cuentan como 0.'
      : '¡Has respondido todas las preguntas que puntúan! Escribe tu nombre y tu grupo para ver tu nota y tu justificante.';
  }
  function essayBlock() {
    var e = essays().filter(function (x) { return x.a.trim(); });
    if (!e.length) return '';
    return '<div class="answers"><h4>' + (P.graded ? 'Tus respuestas abiertas' : 'Tus respuestas') + '</h4>' + e.map(function (x) {
      return '<div class="qa"><div class="qq"><strong>' + LBL + x.n + '.</strong> ' + x.q + '</div><p class="aa">' + esc(x.a).replace(/\n/g, '<br>') + '</p></div>';
    }).join('') + '</div>';
  }
  function plainAnswers() {
    return P.unit + ' · ' + P.title + '\n' + st.nombre + ' · ' + st.grupo + '\n\n' + essays().map(function (x) {
      var d = document.createElement('div'); d.innerHTML = x.q;
      return LBL + x.n + '. ' + d.textContent.replace(/\s+/g, ' ').trim() + '\n' + (x.a || '(sin respuesta)');
    }).join('\n\n');
  }
  function showJust() {
    var d = new Date(), nombre = st.nombre, grupo = st.grupo, j = $('#just');
    var fecha = d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    j.hidden = false;
    if (!P.graded) {
      j.innerHTML = '<div class="cert" id="cert"><h3>' + esc(P.unit + ' · ' + P.title) + '</h3><dl>' +
        '<dt>Nombre</dt><dd>' + esc(nombre) + '</dd><dt>Grupo</dt><dd>' + esc(grupo) + '</dd><dt>Fecha</dt><dd>' + fecha + '</dd></dl>' + essayBlock() + '</div>' +
        '<div class="row noprint"><button id="print">Guardar en PDF o imprimir</button><button class="sec" id="copy">Copiar mis respuestas</button></div>' +
        '<p class="note noprint">Entrégale a tu profesor o profesora el PDF, o pega tus respuestas donde te indique (Aules, Classroom, un correo…). Si algún paso pedía un archivo, entrégalo también.</p>';
      $('#copy').onclick = function () {
        var b = this, txt = plainAnswers();
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { b.textContent = 'Copiadas'; }, function () { b.textContent = 'No se ha podido copiar'; });
        setTimeout(function () { b.textContent = 'Copiar mis respuestas'; }, 2000);
      };
    } else {
      var t = total(), code = BIO.makeCode(P.num, Math.round(t.nota * 100), nombre, d), nota = es(t.nota, 2);
      j.innerHTML = '<div class="cert" id="cert"><h3>Justificante · Bioinformática en el aula</h3>' +
        '<div class="big">' + nota + ' / 10</div><dl>' +
        '<dt>Nombre</dt><dd>' + esc(nombre) + '</dd><dt>Grupo</dt><dd>' + esc(grupo) + '</dd>' +
        '<dt>Práctica</dt><dd>' + esc(P.practica) + '</dd><dt>Preguntas</dt><dd>' + t.n + ' de ' + graded.length + ' respondidas · ' + es(t.sum) + ' de ' + es(P.total) + ' puntos</dd>' +
        '<dt>Fecha</dt><dd>' + fecha + '</dd><dt>Código</dt><dd class="code">' + code + '</dd></dl>' +
        '<p class="note">El código de verificación depende del nombre, la práctica, la nota y la fecha. Tu profesor o profesora puede comprobarlo en la web.</p>' + essayBlock() + '</div>' +
        '<div class="row noprint">' +
        '<button class="sec" id="print">Guardar en PDF o imprimir</button></div>' +
        (F ? '<p class="sent noprint" id="sent">Enviando tu nota a tu profesor o profesora…</p>' +
          '<p class="note noprint">Si tu profesor o profesora no la recibe, <a id="send" target="_blank" rel="noopener" href="' + esc(BIO.formURL(F, [nombre, grupo, P.practica, nota, code])) + '">envíala desde este formulario</a>.</p>'
          : '<p class="note noprint">Si tu profesor o profesora te pide la nota, guarda este justificante en PDF o haz una captura de pantalla y entrégasela.</p>');
      if (F) {
        if (st.sent === code) $('#sent').textContent = '✔ Tu nota ya se envió a tu profesor o profesora.';
        else sendRow([nombre, grupo, P.practica, nota, code], function (ok) {
          if (ok) { st.sent = code; save(); }
          var m = $('#sent'); if (!m) return;
          m.textContent = ok ? '✔ Tu nota se ha enviado a tu profesor o profesora.' : '✘ No se ha podido enviar tu nota (¿sin conexión?). Vuelve a pulsar el botón cuando tengas internet o usa el formulario.';
          m.className = ok ? 'sent noprint' : 'sent ko noprint';
        });
      }
    }
    $('#print').onclick = function () { try { window.print(); } catch (e) {} };
    j.scrollIntoView({ block: 'start' });
  }

  function sendRow(vals, cb) {
    try { BIO.sendForm(F, vals).then(function () { cb(true); }, function () { cb(false); }); } catch (e) { cb(false); }
  }
  function okName(n) { return BIO.normName(n).replace(/[^A-Z]/g, '').length >= 4; }
  function gate() {
    if (!F || st.started) return;
    document.body.classList.add('gate'); $('#start').hidden = false;
    $('#snombre').value = st.nombre || ''; $('#sgrupo').value = st.grupo || '';
  }
  function lockWho() {
    if (!F || !st.started) return;
    $('#nombre').value = st.nombre; $('#grupo').value = st.grupo;
    $('#nombre').readOnly = $('#grupo').readOnly = true;
  }

  /* ---------- eventos ---------- */
  function check(i) {
    var q = Q[i], a = answerOf(q, i), f = grade(q, i, a);
    if (f === null) {
      $('#f' + i).innerHTML = '<div class="fb"><p>' + (q.type === 'numerical' ? 'Escribe solo un número, sin puntos ni espacios de miles.' : q.type === 'shortanswer' ? 'Escribe tu respuesta.' : multi(q) ? 'Elige al menos una respuesta.' : 'Marca al menos una respuesta.') + '</p></div>';
      return false;
    }
    var tries = (st.q[i] ? st.q[i].tries : 0) + 1, done = f >= 1 || tries >= q.tries;
    st.q[i] = { ans: a, tries: tries, frac: f, done: done, mark: done ? Math.round(q.mark * Math.max(0, f - q.pen * (tries - 1)) * 1e4) / 1e4 : 0 };
    return true;
  }
  function draft(e) {
    var p = e.target.closest && e.target.closest('.q'); if (!p) return;
    var i = +p.id.slice(1) - 1, q = Q[i];
    if (q.type === 'essay') {
      if (st.q[i]) return;
      st.draft[i] = e.target.value; save();
      if (!P.graded) { $('#d' + i).className = e.target.value.trim() && e.target.value !== q.tmpl ? 'open' : ''; refresh(); }
      return;
    }
    if (DEF && !st.done) { st.draft[i] = answerOf(q, i); save(); $('#d' + i).className = empty(q, st.draft[i]) ? '' : 'open'; refresh(); }
  }
  document.addEventListener('input', draft);
  document.addEventListener('change', draft);
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b && b.classList.contains('chk')) {
      var i = +b.dataset.i, q = Q[i];
      if (q.type === 'essay') {
        var a = $('#q' + i + 'in').value;
        if (a.trim().length < 3 || a === q.tmpl) { $('#f' + i).innerHTML = '<div class="fb"><p>Escribe primero tu respuesta: después verás la respuesta modelo.</p></div>'; return; }
        st.q[i] = { ans: a }; save(); render(i); refresh(); return;
      }
      if (check(i)) { save(); render(i); refresh(); $('#just').hidden = true; }
    }
    if (b && b.classList.contains('retry')) {
      var k = +b.dataset.i; lock(k, false); b.hidden = true; $('#f' + k).innerHTML = '';
      $$('#p' + (k + 1) + ' .opt, #p' + (k + 1) + ' .mrow, #p' + (k + 1) + ' .zone').forEach(function (l) { l.classList.remove('right', 'wrong'); });
      if (Q[k].type === 'multichoice') $$('input[name=q' + k + ']').forEach(function (x) { x.checked = false; });
      else if (!multi(Q[k])) { var x = $('#q' + k + 'in'); x.value = ''; x.focus(); }
    }
    if (b && b.id === 'begin') {
      var sn = $('#snombre').value.trim().replace(/\s+/g, ' '), sg = $('#sgrupo').value.trim();
      if (!okName(sn)) { $('#starterr').textContent = 'Escribe tu nombre y apellidos.'; $('#snombre').focus(); return; }
      if (!sg) { $('#starterr').textContent = 'Escribe tu grupo.'; $('#sgrupo').focus(); return; }
      b.disabled = true; $('#starterr').textContent = '';
      sendRow([sn, sg, P.practica, 'iniciada', '-'], function (ok) {
        b.disabled = false;
        if (!ok) { $('#starterr').textContent = 'No se ha podido conectar. Comprueba tu conexión a internet y vuelve a pulsar Empezar.'; return; }
        st.nombre = sn; st.grupo = sg; st.started = new Date().toISOString(); save();
        $('#start').hidden = true; document.body.classList.remove('gate'); lockWho(); window.scrollTo(0, 0);
      });
      return;
    }
    if (b && b.id === 'finish') {
      var nombre = $('#nombre').value.trim().replace(/\s+/g, ' '), grupo = $('#grupo').value.trim();
      if (!okName(nombre)) { $('#finerr').textContent = 'Escribe tu nombre y apellidos.'; $('#nombre').focus(); return; }
      if (!grupo) { $('#finerr').textContent = 'Escribe tu grupo.'; $('#grupo').focus(); return; }
      $('#finerr').textContent = '';
      if (DEF && P.graded && !st.done) {
        if (b.dataset.sure !== '1') {
          b.dataset.sure = '1'; b.textContent = 'Se corregirá todo y no podrás cambiarlo. Pulsa otra vez para confirmar';
          setTimeout(function () { b.dataset.sure = ''; b.textContent = 'Ver mi nota y mi justificante'; }, 6000); return;
        }
        Q.forEach(function (q, i) {
          if (!isGraded(q)) return;
          var a = answerOf(q, i), f = grade(q, i, a);
          st.q[i] = { ans: a, tries: 1, frac: f || 0, done: true, mark: Math.round(q.mark * (f || 0) * 1e4) / 1e4, blank: f === null };
        });
        st.done = true; b.dataset.sure = ''; b.textContent = 'Ver mi nota y mi justificante';
        Q.forEach(function (q, i) { render(i); });
      }
      st.nombre = nombre; st.grupo = grupo; save(); refresh(); showJust();
    }
    if (b && b.id === 'reset') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Se borrarán tus respuestas. Pulsa otra vez para confirmar'; setTimeout(function () { b.dataset.sure = ''; b.textContent = 'Empezar de nuevo'; }, 5000); return; }
      st = { seed: Math.floor(Math.random() * 233280), q: {}, draft: {}, nombre: st.nombre, grupo: st.grupo }; save(); location.reload();
    }
    if (e.target.matches && e.target.matches('.body img')) { $('#zoom img').src = e.target.src; $('#zoom').classList.add('on'); }
    else if (e.target.closest && e.target.closest('#zoom')) $('#zoom').classList.remove('on');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') $('#zoom').classList.remove('on');
    if (e.key === 'Enter' && !DEF && e.target.matches('.ans input[type=text]')) { var c = e.target.closest('.ans').querySelector('.chk'); if (c) c.click(); }
  });
  $('#nombre').value = st.nombre || ''; $('#grupo').value = st.grupo || '';
  lockWho(); gate();
  save();
  Q.forEach(function (q, i) { render(i); });
  refresh();
  if (F) {
    var n = document.createElement('p'); n.className = 'small';
    n.innerHTML = '✉️ Tu profesor o profesora recibe un aviso cuando empiezas esta práctica y tu nota cuando la terminas.';
    document.querySelector('header.top .wrap').appendChild(n);
  }
})();
