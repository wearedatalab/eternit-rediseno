/* Ficha del tanque de agua Eternit.
   · Cabecera: el selector de capacidad cambia la foto, la ficha del tanque elegido y el enlace «Dónde comprar».
   · Medidas: el mismo tanque dibujado a escala junto a una persona de 1,70 m (los dibujos vienen en el HTML).
   · Calculadora: la de Eternit (Calculadora_de_tanques.xlsx). Personas × litros por persona × días → reserva, y para
     cada capacidad cuántos tanques iguales la cubren, su capacidad total y el excedente. De la opción elegida: cuánto
     dura, peso lleno, medidas, alto con tapa y base mínima. Respeta la forma elegida y el límite de altura.
   · «?capacidad=1000» en el enlace llega con ese tanque elegido (lo usan las tarjetas de la línea de agua). */
(() => {
  const fuente = document.getElementById('tanque-datos');
  if (!fuente) return;
  const D = JSON.parse(fuente.textContent);
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const porId = Object.fromEntries(D.refs.map((r) => [r.id, r]));
  const n = (v, d = 0) => v.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
  const kg = (v) => v.toLocaleString('es-CO', { maximumFractionDigits: 1 });
  const mt = (mm) => n(mm / 1000, 2);
  const ancho = (r) => r.D ?? r.A, alto = (r) => r.H ?? r.B;
  const altoTotal = (r) => alto(r) + r.H1;
  const base = (r) => (r.forma === 'conico' ? r.D2 : r.A); // la ficha: más grande que la tapa (cónicos) o que el fondo (botella)
  const wa = (texto) => `${D.wa}?text=${encodeURIComponent(texto)}`;
  const nombreCorto = (r) => r.titulo.replace(/^Tanque /, '');
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Nivel del agua en un dibujo ---------- */
  // Fracción de volumen → alto del agua. En los cónicos se resuelve el volumen del tronco de cono; en los tipo
  // botella se aproxima con el cuerpo cilíndrico (el agua llega a los hombros).
  const altoAgua = (r, f) => {
    if (r.forma !== 'conico') return Math.min(1, f) * r.B * 0.9;
    const R0 = r.D1 / 2, R1 = r.D / 2, H = r.H;
    const v = (h) => { const rh = R0 + ((R1 - R0) * h) / H; return h * (R0 * R0 + R0 * rh + rh * rh); };
    const meta = Math.min(1, f) * v(H);
    let lo = 0, hi = H;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (v(mid) < meta) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const llenar = (svg, r, f) => {
    const agua = $('.tqd__agua', svg);
    if (!agua) return;
    const suelo = +svg.dataset.suelo, h = altoAgua(r, f);
    agua.setAttribute('y', suelo - h);
    agua.setAttribute('height', h);
  };

  /* ---------- Tanque elegido: cabecera y medidas sincronizadas ---------- */
  const hero = $('[data-tq-hero]'), escena = hero && $('.ph__escena', hero), medidas = $('[data-tq-medidas]');
  const poner = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
  const precargadas = new Set();
  const precargar = (id) => {
    if (precargadas.has(id) || !D.fotos[id]) return;
    precargadas.add(id);
    const i = new Image(); i.sizes = '(min-width: 1000px) 46vw, 100vw'; i.srcset = D.fotos[id].webp;
  };
  // Foto por capas, con la misma regla que el color de la teja en eternit.js: la capa nueva aparece cuando su foto
  // ya se puede pintar y solo entonces se quitan las que había; si se elige otro tanque antes, esa capa no aparece
  // y la quita la elección más nueva. Antes, dos cambios seguidos se borraban entre sí y la foto quedaba vacía.
  const fotoLista = (img) => img.decode().catch(() => (img.complete ? null
    : new Promise((listo) => { img.addEventListener('load', listo, { once: true }); img.addEventListener('error', listo, { once: true }); })));
  const molde = escena && $('.img', escena)?.cloneNode(true); // la foto del HTML, guardada antes de que otra la reemplace
  if (molde) { molde.style.viewTransitionName = 'none'; $('img', molde).removeAttribute('fetchpriority'); }
  let turno = 0;
  const cambiarFoto = (r, animar) => {
    const previas = $$('.img', escena), ultima = previas.at(-1);
    if (!molde || !D.fotos[r.id] || ultima?.dataset.tanque === r.id) return; // la última pedida ya es ese tanque
    const mio = ++turno;
    const nueva = molde.cloneNode(true);
    nueva.dataset.tanque = r.id;
    nueva.style.opacity = animar ? '0' : '1';
    $('source[type="image/avif"]', nueva).srcset = D.fotos[r.id].avif;
    $('source[type="image/webp"]', nueva).srcset = D.fotos[r.id].webp;
    const img = $('img', nueva);
    img.alt = `${r.titulo} de Eternit`;
    if (ultima) ultima.after(nueva); else escena.prepend(nueva); // debajo de la chapa con los litros
    fotoLista(img).then(() => requestAnimationFrame(() => {
      if (mio !== turno) return; // ya se eligió otro tanque: esta capa se va con las previas de esa elección
      nueva.style.opacity = '1';
      setTimeout(() => previas.forEach((el) => el.remove()), animar ? 700 : 0);
    }));
  };
  const elegir = (id, { animar = true, url = true } = {}) => {
    const r = porId[id];
    if (!r) return;
    $$('input[name="capacidad"], input[name="tq-medida"]').forEach((i) => { i.checked = i.value === id; });
    if (escena) cambiarFoto(r, animar && !reducir);
    poner('[data-tq="chapa"]', `${n(r.litros)} L`);
    poner('[data-tq="nombre"]', nombreCorto(r));
    poner('[data-tq="titulo"]', r.titulo);
    poner('[data-tq="medida"]', `Ø ${mt(ancho(r))} m · ${mt(alto(r))} m de alto`);
    poner('[data-tq="peso"]', `${kg(r.peso)} kg vacío · ${kg(r.peso + r.litros)} kg lleno`);
    const nota = $('[data-tq="nota"]');
    if (nota) { nota.textContent = r.nota || ''; nota.hidden = !r.nota; }
    const comprar = $('[data-tq="comprar"]');
    if (comprar) comprar.href = wa(`Hola Eternit, ¿dónde consigo el ${r.titulo.replace(/^Tanque/, 'tanque')} cerca de mí?`);
    if (medidas) {
      $$('[data-tq-dibujo]', medidas).forEach((d) => { d.hidden = d.dataset.tqDibujo !== id; });
      poner('[data-tm="ancho"]', `${mt(ancho(r))}<small>m</small>`);
      poner('[data-tm="alto"]', `${mt(alto(r))}<small>m</small>`);
      poner('[data-tm="peso"]', `${kg(r.peso)}<small>kg</small>`);
      poner('[data-tm="lleno"]', `${kg(r.peso + r.litros)}<small>kg</small>`);
      poner('[data-tm="nota"]', `Tapa Ø ${mt(r.D2)} m × ${mt(r.H1)} m · base de apoyo de al menos Ø ${mt(base(r))} m${r.arrume ? ` · ${r.arrume} tanques por arrume en el camión` : ''}${r.id === '6000' ? ' · lleno pesa más de 6 toneladas: va preferiblemente a nivel del suelo' : ''}`);
    }
    if (url) {
      const u = new URL(location.href);
      u.searchParams.set('capacidad', id);
      history.replaceState(history.state, '', u);
    }
  };
  $$('input[name="capacidad"], input[name="tq-medida"]').forEach((i) => {
    i.parentElement.addEventListener('pointerenter', () => precargar(i.value));
    i.addEventListener('focus', () => precargar(i.value));
    i.addEventListener('change', () => elegir(i.value));
  });
  const pedido = new URLSearchParams(location.search).get('capacidad');
  if (porId[pedido]) elegir(pedido, { animar: false, url: false });

  /* ---------- Calculadora ---------- */
  const form = $('[data-tq-calc]');
  if (!form) return;
  const salida = (k) => $(`[data-tc="${k}"]`);
  // La cuenta de Eternit (Calculadora_de_tanques.xlsx, dic. 2026): consumo diario = personas × litros por persona al
  // día; reserva total = consumo diario × días. Para cada capacidad de la hoja (6.000, 2.000, 1.100, 1.000, 750, 500 y
  // 250 L): tanques = reserva ÷ capacidad, redondeado hacia arriba; capacidad total = tanques × capacidad; excedente =
  // capacidad total − reserva. Cada opción es independiente (tanques de igual capacidad). Rangos de la hoja: 1 a 20
  // personas, 1 a 30 días y 1 a 10.000 litros. Además de la hoja: la forma filtra las opciones, la altura libre apaga
  // las que no caben (la de 250 L pasa al Mini si solo él cabe) y, mientras la persona no toque otra, queda elegida la
  // de menos tanques y, entre esas, la de menos excedente.
  const calc = form.closest('.tq-calc');
  const L = D.calc.limites;
  const entero = (v, [a, b], def) => {
    const x = Math.round(parseFloat(String(v).replace(',', '.')));
    return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : def;
  };
  const filas = $$('[data-op]', calc);
  const peso = (k) => (k >= 10000 ? `${n(k / 1000, 1)} t` : `${kg(k)} kg`);
  const unidades = (k, r) => `${n(k)} ${r.titulo.replace(/^Tanque/, k === 1 ? 'tanque' : 'tanques')}`;
  let manual = null; // la fila que tocó la persona: se respeta mientras siga disponible
  let vista = null; // la opción en pantalla
  let cuenta = {}; // personas, días, consumo, consumo diario y reserva
  const mostrar = (o) => {
    vista = o;
    const { r, k, total } = o, { personas, dias, diario, reserva } = cuenta;
    salida('reco').textContent = k === 1 ? `Te sirve ${unidades(k, r)}.` : `Te sirven ${unidades(k, r)} (${n(total)} L en total).`;
    salida('dura').textContent = `${n(total / diario, 1)} días`;
    salida('peso').textContent = `${peso(k * (r.peso + r.litros))}${k > 1 ? ' entre todos' : ''}`;
    salida('medidas').textContent = `Ø ${mt(ancho(r))} × ${mt(alto(r))} m`;
    salida('alto').textContent = `${mt(altoTotal(r))} m`;
    salida('base').textContent = `Ø ${mt(base(r))} m${r.id === '6000' ? ' · a nivel del suelo' : ''}`;
    // Dibujo: el tanque de la opción, con el agua de la reserva repartida entre todos
    $$('[data-tc-dibujo]', calc).forEach((d) => { d.hidden = d.dataset.tcDibujo !== r.id; });
    const svg = $(`[data-tc-dibujo="${r.id}"] svg`, calc);
    if (svg) llenar(svg, r, Math.min(1, reserva / total));
    const veces = salida('veces');
    veces.hidden = k < 2;
    veces.textContent = `× ${n(k)}`;
    salida('ver').textContent = `Ver el de ${n(r.litros)} L a escala`;
    salida('comprar').href = wa(`Hola Eternit, para ${personas} ${personas === 1 ? 'persona' : 'personas'} y ${dias} ${dias === 1 ? 'día' : 'días'} de reserva necesito ${n(reserva)} litros. Me sirven ${unidades(k, r)}. ¿Dónde los consigo cerca de mí?`);
  };
  const calcular = () => {
    const personas = entero(form.personas.value, L.personas, 4);
    const dias = entero(form.dias.value, L.dias, 2);
    const consumo = entero(form.consumo.value, L.consumo, 100);
    const forma = form.forma.value;
    const altura = parseFloat(String(form.altura.value).replace(',', '.'));
    salida('personasTxt').textContent = personas;
    salida('diasTxt').textContent = dias;
    const diario = personas * consumo, reserva = diario * dias;
    cuenta = { personas, dias, consumo, diario, reserva };
    salida('diario').textContent = `${n(diario)} L`;
    salida('litros').textContent = n(reserva);

    const cabe = (r) => !(altura > 0) || altoTotal(r) <= altura * 1000;
    const ops = filas.map((el) => {
      let r = porId[el.dataset.op];
      if (r.id === '250' && !cabe(r) && cabe(porId['250-mini'])) r = porId['250-mini'];
      const k = Math.ceil(reserva / r.litros), total = k * r.litros;
      return { el, r, k, total, exc: total - reserva, visible: forma === 'todas' || r.forma === forma, cabe: cabe(r) };
    });
    const validas = ops.filter((o) => o.visible && o.cabe);
    const reco = [...validas].sort((a, b) => a.k - b.k || a.exc - b.exc)[0]; // menos tanques; si empatan, menos excedente
    const justa = [...validas].sort((a, b) => a.exc - b.exc || a.k - b.k)[0]; // menos excedente; si empatan, menos tanques
    for (const o of ops) {
      o.el.hidden = !o.visible;
      $('input', o.el).disabled = !o.cabe;
      o.el.classList.toggle('tq-opcion--no', !o.cabe);
      $('[data-op-n]', o.el).textContent = n(o.k);
      $('[data-op-u]', o.el).textContent = o.k === 1 ? 'tanque' : 'tanques';
      $('[data-op-total]', o.el).textContent = `${n(o.total)} L`;
      $('[data-op-exc]', o.el).textContent = `${n(o.exc)} L`;
      $('[data-op-forma]', o.el).textContent = o.r.id === '250-mini' ? 'Cónico · Mini' : o.r.forma === 'conico' ? 'Cónico' : 'Tipo botella';
      const sellos = !o.cabe ? [`No cabe en ${n(altura, 2)} m`] : [o === reco && 'Menos tanques', o === justa && 'Menos excedente'].filter(Boolean);
      $('[data-op-sellos]', o.el).replaceChildren(...sellos.map((s) => Object.assign(document.createElement('em'), { textContent: s })));
    }
    const detalles = $$('.calc__lista, .tq-calc__dibujo, .calc__acciones', calc);
    if (!reco) {
      const bajo = D.refs.filter((r) => forma === 'todas' || r.forma === forma).sort((a, b) => altoTotal(a) - altoTotal(b))[0];
      salida('reco').textContent = `Ningún tanque ${forma === 'botella' ? 'tipo botella ' : ''}cabe en ${n(altura, 2)} m de alto con la tapa. El más bajo es el ${nombreCorto(bajo)}: ${mt(altoTotal(bajo))} m con tapa.`;
      detalles.forEach((el) => { el.hidden = true; });
      ops.forEach((o) => { $('input', o.el).checked = false; });
      vista = null;
      return;
    }
    detalles.forEach((el) => { el.hidden = false; });
    const tocada = manual && ops.find((o) => o.el.dataset.op === manual && o.visible && o.cabe);
    const o = tocada || reco;
    $('input', o.el).checked = true;
    mostrar(o);
  };
  form.addEventListener('input', calcular);
  form.addEventListener('change', () => {
    // Al salir del campo de litros, lo que quedó fuera de rango (o vacío) se corrige a la vista, como en la hoja
    const c = entero(form.consumo.value, L.consumo, 100);
    if (String(c) !== form.consumo.value) form.consumo.value = c;
    calcular();
  });
  $('[data-tc-opciones]', calc).addEventListener('change', (ev) => {
    const fila = ev.target.closest('[data-op]');
    if (!fila) return;
    manual = fila.dataset.op;
    calcular();
  });
  salida('ver').addEventListener('click', () => { if (vista) elegir(vista.r.id); });
  calcular();
})();
