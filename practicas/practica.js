/* Bioinformática en el aula · motor de las prácticas online (modo interactivo, como Moodle). */
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('data').textContent);
  var P = D.page, Q = D.q;
  var COL = { 1: '#1a9e55', 2: '#1f5fd6', 3: '#7a4fb3' };
  document.documentElement.style.setProperty('--pc', COL[P.num] || '#1a9e55');
  var KEY = 'bioaula-' + P.id + '-v1';
  var F = BIO.parseF(new URLSearchParams(location.search).get('f'));
  var st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  if (!st.seed) st.seed = Math.floor(Math.random() * 233280);
  if (!st.q) st.q = {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function $(s) { return document.querySelector(s); }
  function $$(s) { return document.querySelectorAll(s); }
  function tag(i) { return P.id + '/' + (i + 1); }
  function es(n, d) { return Number(n).toLocaleString('es-ES', { minimumFractionDigits: d || 0, maximumFractionDigits: 2 }); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var cache = {};
  function rev(i) { return cache[i] || (cache[i] = BIO.dec(Q[i].x, tag(i))); }
  function norm(s) { return String(s).normalize('NFC').trim().replace(/\s+/g, ' ').toUpperCase(); }
  function numkey(v) { v = Math.round(v * 1e6) / 1e6; return String(v); }
  function shuffle(n, seed) {
    var a = []; for (var k = 0; k < n; k++) a.push(k);
    for (var i = n - 1; i > 0; i--) { seed = (seed * 9301 + 49297) % 233280; var j = Math.floor(seed / 233280 * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  var graded = Q.filter(function (q) { return q.type !== 'essay'; });

  function inputHTML(q, i) {
    if (q.type === 'multichoice') {
      var order = shuffle(q.opts.length, st.seed + i * 7), t = q.single ? 'radio' : 'checkbox';
      return '<p class="txt">' + (q.single ? 'Elige una respuesta:' : 'Elige una o más respuestas:') + '</p>' +
        order.map(function (k) { return '<label class="opt" data-k="' + k + '"><input type="' + t + '" name="q' + i + '" id="q' + i + 'o' + k + '" value="' + k + '">' + q.opts[k] + '</label>'; }).join('');
    }
    if (q.type === 'essay') return '<label class="txt" for="q' + i + 'in">Tu respuesta:</label><textarea id="q' + i + 'in"></textarea>';
    return '<label class="txt" for="q' + i + 'in">Respuesta:</label><input type="text" id="q' + i + 'in" autocomplete="off"' + (q.type === 'numerical' ? ' inputmode="decimal"' : '') + '>';
  }
  $('#qs').innerHTML = Q.map(function (q, i) {
    var head = q.type === 'essay' ? 'Pregunta abierta · No puntúa' : 'Puntúa sobre ' + es(q.mark);
    var btn = q.type === 'essay' ? 'Ver la respuesta modelo' : 'Comprobar';
    return '<article class="q" id="p' + (i + 1) + '"><h2>Pregunta ' + (i + 1) + ' <span>' + head + '</span></h2><div class="body">' + q.text +
      '<div class="ans">' + inputHTML(q, i) + '<div class="row"><button data-i="' + i + '" class="chk">' + btn + '</button>' +
      '<button data-i="' + i + '" class="sec retry" hidden>Intentar de nuevo</button><span class="tries" id="t' + i + '"></span></div>' +
      '<div id="f' + i + '"></div></div></div></article>';
  }).join('');
  $('#dots').innerHTML = Q.map(function (q, i) { return '<a href="#p' + (i + 1) + '" id="d' + i + '" aria-label="Pregunta ' + (i + 1) + '">' + (i + 1) + '</a>'; }).join('');

  function answerOf(q, i) {
    if (q.type === 'multichoice') return Array.prototype.map.call($$('input[name=q' + i + ']:checked'), function (e) { return +e.value; });
    return $('#q' + i + 'in').value;
  }
  function grade(q, i, a) {
    if (q.type === 'numerical') {
      var raw = String(a).trim().replace(/\s/g, '');
      if (!/^-?\d+([.,]\d+)?$/.test(raw)) return null;
      var v = parseFloat(raw.replace(',', '.'));
      if (q.int) v = Math.round(v);
      return q.ok.indexOf(BIO.h(tag(i) + '|' + numkey(v))) >= 0 ? 1 : 0;
    }
    if (q.type === 'shortanswer') { if (!a.trim()) return null; return q.ok[BIO.h(tag(i) + '|' + norm(a))] || 0; }
    if (!a.length) return null;
    return q.ok[BIO.h(tag(i) + '|' + a.slice().sort(function (x, y) { return x - y; }).join(','))] || 0;
  }
  function lock(i, on) {
    $$('#p' + (i + 1) + ' .ans input, #p' + (i + 1) + ' .ans textarea').forEach(function (e) { e.disabled = on; });
    $('#p' + (i + 1) + ' .chk').disabled = on;
  }
  function render(i) {
    var q = Q[i], s = st.q[i], box = $('#f' + i), dot = $('#d' + i), retry = $('#p' + (i + 1) + ' .retry');
    dot.className = ''; box.innerHTML = ''; retry.hidden = true;
    if (q.type === 'essay') {
      $('#t' + i).textContent = 'Escribe tu respuesta y después compárala con la respuesta modelo.';
      if (!s) { lock(i, false); return; }
      $('#q' + i + 'in').value = s.ans; lock(i, true); dot.className = 'open';
      box.innerHTML = '<div class="fb model">' + rev(i).general + '</div>';
      return;
    }
    $('#t' + i).textContent = q.tries > 1 ? 'Intentos: ' + (s ? s.tries : 0) + ' de ' + q.tries : 'Un solo intento';
    if (!s) { lock(i, false); return; }
    if (q.type === 'multichoice') s.ans.forEach(function (k) { var e = $('#q' + i + 'o' + k); if (e) e.checked = true; });
    else $('#q' + i + 'in').value = s.ans;
    var R = rev(i);
    if (!s.done) {
      box.innerHTML = '<div class="fb bad"><p><strong>' + (s.frac > 0 ? 'Respuesta parcialmente correcta.' : 'Respuesta incorrecta.') + '</strong></p>' + (R.hints[s.tries - 1] || '') + '</div>';
      lock(i, true); retry.hidden = false; return;
    }
    lock(i, true);
    var cls = s.frac >= 1 ? 'ok' : s.frac > 0 ? 'part' : 'bad';
    dot.className = cls;
    var msg = q.type === 'multichoice' ? R.fb[cls === 'ok' ? 'correct' : cls === 'part' ? 'partiallycorrect' : 'incorrect'] : '';
    if (!msg) msg = '<p><strong>' + (cls === 'ok' ? 'Respuesta correcta.' : cls === 'part' ? 'Respuesta parcialmente correcta.' : 'Respuesta incorrecta.') + '</strong></p>';
    if (q.type === 'multichoice') $$('#p' + (i + 1) + ' .opt').forEach(function (l) {
      var k = +l.dataset.k;
      if (s.ans.indexOf(k) >= 0) l.classList.add(R.good.indexOf(k) >= 0 ? 'right' : 'wrong');
    });
    box.innerHTML = '<div class="fb ' + cls + '">' + msg + '<p>Puntuación: ' + es(s.mark) + ' sobre ' + es(q.mark) +
      (s.tries > 1 && s.frac > 0 ? ' (' + s.tries + '.º intento, con penalización)' : '') + '.</p>' +
      (cls !== 'ok' ? '<p>La respuesta correcta es: <strong>' + esc(R.right) + '</strong></p>' : '') +
      (R.general ? '<div class="gen">' + R.general + '</div>' : '') + '</div>';
  }
  function total() {
    var sum = 0, n = 0;
    Q.forEach(function (q, i) { if (q.type !== 'essay' && st.q[i] && st.q[i].done) { sum += st.q[i].mark; n++; } });
    return { sum: sum, n: n, nota: Math.round(sum / P.total * 1000) / 100 };
  }
  function refresh() {
    var t = total();
    $('#score').textContent = t.n + ' de ' + graded.length + ' respondidas · ' + es(t.sum) + ' de ' + es(P.total) + ' puntos';
    $('#finstate').innerHTML = t.n < graded.length
      ? 'Llevas <strong>' + t.n + ' de ' + graded.length + '</strong> preguntas que puntúan. Las que dejes sin responder cuentan como 0.'
      : '¡Has respondido todas las preguntas que puntúan! Escribe tu nombre y tu grupo para ver tu nota y tu justificante.';
  }
  function showJust() {
    var t = total(), d = new Date(), nombre = st.nombre, grupo = st.grupo;
    var code = BIO.makeCode(P.num, Math.round(t.nota * 100), nombre, d);
    var fecha = d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    var practica = P.unit + ' · ' + P.title;
    var nota = es(t.nota, 2);
    var j = $('#just');
    j.hidden = false;
    j.innerHTML = '<div class="cert" id="cert"><h3>Justificante · Bioinformática en el aula</h3>' +
      '<div class="big">' + nota + ' / 10</div><dl>' +
      '<dt>Nombre</dt><dd>' + esc(nombre) + '</dd><dt>Grupo</dt><dd>' + esc(grupo) + '</dd>' +
      '<dt>Práctica</dt><dd>' + esc(practica) + '</dd><dt>Preguntas</dt><dd>' + t.n + ' de ' + graded.length + ' respondidas · ' + es(t.sum) + ' de ' + es(P.total) + ' puntos</dd>' +
      '<dt>Fecha</dt><dd>' + fecha + '</dd><dt>Código</dt><dd class="code">' + code + '</dd></dl>' +
      '<p class="note">El código de verificación depende del nombre, la práctica, la nota y la fecha. Tu profesor o profesora puede comprobarlo en la web.</p></div>' +
      '<div class="row noprint">' +
      (F ? '<a class="btn send" id="send" target="_blank" rel="noopener" href="' + esc(BIO.formURL(F, [nombre, grupo, practica, nota, code])) + '">Enviar nota a mi profesor</a>' : '') +
      '<button class="sec" id="print">Guardar en PDF o imprimir</button></div>' +
      '<p class="note noprint">' + (F
        ? 'Al pulsar <strong>Enviar nota a mi profesor</strong> se abre un formulario con tus datos ya escritos: revisa que están bien y pulsa <strong>Enviar</strong> al final del formulario.'
        : 'Si tu profesor o profesora te pide la nota, guarda este justificante en PDF o haz una captura de pantalla y entrégasela.') + '</p>';
    $('#print').onclick = function () { window.print(); };
    j.scrollIntoView({ block: 'start' });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b && b.classList.contains('chk')) {
      var i = +b.dataset.i, q = Q[i], a = answerOf(q, i);
      if (q.type === 'essay') {
        if (a.trim().length < 3) { $('#f' + i).innerHTML = '<div class="fb"><p>Escribe primero tu respuesta: después verás la respuesta modelo.</p></div>'; return; }
        st.q[i] = { ans: a }; save(); render(i); return;
      }
      var f = grade(q, i, a);
      if (f === null) {
        $('#f' + i).innerHTML = '<div class="fb"><p>' + (q.type === 'numerical' ? 'Escribe solo un número, sin puntos ni espacios de miles.' : q.type === 'multichoice' ? 'Marca al menos una respuesta.' : 'Escribe tu respuesta.') + '</p></div>';
        return;
      }
      var tries = (st.q[i] ? st.q[i].tries : 0) + 1, done = f >= 1 || tries >= q.tries;
      st.q[i] = { ans: a, tries: tries, frac: f, done: done, mark: done ? Math.round(q.mark * Math.max(0, f - q.pen * (tries - 1)) * 1e4) / 1e4 : 0 };
      save(); render(i); refresh();
      if (!$('#just').hidden) $('#just').hidden = true;
    }
    if (b && b.classList.contains('retry')) {
      var k = +b.dataset.i; lock(k, false); b.hidden = true;
      if (Q[k].type === 'multichoice') { $$('input[name=q' + k + ']').forEach(function (x) { x.checked = false; }); $$('#p' + (k + 1) + ' .opt').forEach(function (l) { l.className = 'opt'; }); }
      else { var x = $('#q' + k + 'in'); x.value = ''; x.focus(); }
    }
    if (b && b.id === 'finish') {
      var nombre = $('#nombre').value.trim().replace(/\s+/g, ' '), grupo = $('#grupo').value.trim();
      if (BIO.normName(nombre).replace(/[^A-Z]/g, '').length < 4) { $('#finerr').textContent = 'Escribe tu nombre y apellidos.'; $('#nombre').focus(); return; }
      if (!grupo) { $('#finerr').textContent = 'Escribe tu grupo.'; $('#grupo').focus(); return; }
      $('#finerr').textContent = '';
      st.nombre = nombre; st.grupo = grupo; save(); showJust();
    }
    if (b && b.id === 'reset') {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Se borrarán tus respuestas. Pulsa otra vez para confirmar'; setTimeout(function () { delete b.dataset.sure; b.textContent = 'Empezar de nuevo'; }, 5000); return; }
      st = { seed: Math.floor(Math.random() * 233280), q: {}, nombre: st.nombre, grupo: st.grupo }; save(); location.reload();
    }
    if (e.target.matches && e.target.matches('.body img')) { $('#zoom img').src = e.target.src; $('#zoom').classList.add('on'); }
    else if (e.target.closest && e.target.closest('#zoom')) $('#zoom').classList.remove('on');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') $('#zoom').classList.remove('on');
    if (e.key === 'Enter' && e.target.matches('.ans input[type=text]')) e.target.closest('.ans').querySelector('.chk').click();
  });
  $('#nombre').value = st.nombre || ''; $('#grupo').value = st.grupo || '';
  save();
  Q.forEach(function (q, i) { render(i); });
  refresh();
  if (F) {
    var n = document.createElement('p'); n.className = 'small';
    n.innerHTML = '✉️ Tu profesor o profesora recibirá tu nota: al terminar, pulsa <strong>Enviar nota a mi profesor</strong>.';
    document.querySelector('header.top .wrap').appendChild(n);
  }
})();
