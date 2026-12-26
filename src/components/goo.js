// ---------- Pílula "gota" (barra de baixo e seletor de tema) ----------
// A pílula é montada com peças que só se DESLOCAM (transform): a ponta de trás, a ponta da
// frente e uma ponte esticada entre elas. Deslocamento o celular faz na placa de vídeo, sem
// depender do resto da tela; por isso a gota estica e se acomoda lisa, sem engasgar nem
// "pular" quando a tela nova está sendo montada. Cada parte tem duas camadas: a borda
// (atrás) e o preenchimento (na frente, 1px menor), para o contorno sair contínuo.
const GOO_STEPS = 36;

// Respeita a escolha em "Animações" (Auto segue o aparelho; Sempre e Nunca passam por cima)
export const reducedMotion = () =>
  window.inventarioAnimacao
    ? !window.inventarioAnimacao.on()
    : window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOutQuad = (t) => 1 - (1 - t) ** 2;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

function gooPieces(wrap) {
  if (!wrap._p) {
    wrap.textContent = '';
    const mk = (cls) => {
      const el = document.createElement('i');
      el.className = cls;
      wrap.append(el);
      return el;
    };
    // a ordem importa: bordas atrás, preenchimento na frente
    wrap._p = {
      ea: mk('goo-edge goo-cap'),
      eb: mk('goo-edge goo-cap'),
      em: mk('goo-edge goo-bridge'),
      fa: mk('goo-fill goo-cap'),
      fb: mk('goo-fill goo-cap'),
      fm: mk('goo-fill goo-bridge')
    };
  }
  return wrap._p;
}

// Posição de cada peça para as duas pontas em "a" e "b"
function gooFrame(a, b, W) {
  const lo = Math.min(a, b);
  const len = Math.max(Math.abs(b - a), 0.01);
  return {
    ea: `translate3d(${a}px, 0, 0)`,
    eb: `translate3d(${b}px, 0, 0)`,
    em: `translate3d(${lo + W / 2}px, 0, 0) scaleX(${len})`,
    fa: `translate3d(${a + 1}px, 1px, 0)`,
    fb: `translate3d(${b + 1}px, 1px, 0)`,
    fm: `translate3d(${lo + W / 2}px, 1px, 0) scaleX(${len})`
  };
}

// Onde as duas pontas estão agora (no meio de uma animação, lê a posição de verdade)
function gooNow(wrap) {
  if (wrap._at == null) return null;
  const running = wrap._anims?.some((an) => an.playState === 'running');
  if (!running) return { a: wrap._at, b: wrap._at };
  const x = (el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
  return { a: x(wrap._p.ea), b: x(wrap._p.eb) };
}

export function glideGoo(wrap, to, W, { min = -Infinity, max = Infinity } = {}) {
  const P = gooPieces(wrap);
  const resized = wrap._w !== W;
  if (resized) {
    P.ea.style.width = P.eb.style.width = `${W}px`;
    P.fa.style.width = P.fb.style.width = `${W - 2}px`;
    wrap._w = W;
  }
  const from = resized ? null : gooNow(wrap);
  wrap._anims?.forEach((an) => an.cancel());
  wrap._anims = null;
  wrap._at = to;
  const place = (a, b) => {
    const f = gooFrame(a, b, W);
    for (const k in P) P[k].style.transform = f[k];
  };
  wrap.classList.add('show');
  if (!from || reducedMotion() || (Math.abs(from.a - to) < 0.5 && Math.abs(from.b - to) < 0.5)) {
    place(to, to);
    return;
  }
  // Fica parada onde está até a animação nova assumir (senão o navegador pode mostrar
  // o ponto final por um quadro e a gota "pisca" no lugar errado)
  place(from.a, from.b);

  // A ponta mais perto do destino vai na frente; a outra vem atrás e a gota estica no caminho
  const aLeads = Math.abs(to - from.a) <= Math.abs(to - from.b);
  const lead0 = aLeads ? from.a : from.b;
  const trail0 = aLeads ? from.b : from.a;
  const dir = Math.sign(to - trail0) || Math.sign(to - lead0) || 1;
  const travel = Math.max(Math.abs(to - lead0), Math.abs(to - trail0));
  const over = Math.min(5, travel * 0.05) * dir; // passa um tiquinho e volta (sem sair da barra)
  const keep = (x) => Math.min(max, Math.max(min, x));
  const frames = Object.fromEntries(Object.keys(P).map((k) => [k, []]));
  for (let i = 0; i <= GOO_STEPS; i += 1) {
    const t = i / GOO_STEPS;
    let lead =
      to + (lead0 - to) * (1 - easeOutQuad(clamp01(t / 0.6))) + over * Math.sin(Math.PI * clamp01((t - 0.32) / 0.6));
    let trail = trail0 + (to - trail0) * easeInOutCubic(clamp01((t - 0.12) / 0.88));
    lead = keep(lead);
    trail = keep(dir > 0 ? Math.min(trail, lead) : Math.max(trail, lead)); // a de trás nunca passa a da frente
    if (i === GOO_STEPS) {
      lead = to;
      trail = to;
    }
    const f = gooFrame(aLeads ? lead : trail, aLeads ? trail : lead, W);
    for (const k in P) frames[k].push({ transform: f[k] });
  }
  const duration = Math.round(Math.min(540, 380 + travel * 0.3));
  const anims = Object.keys(P).map((k) => P[k].animate(frames[k], { duration, easing: 'linear', fill: 'forwards' }));
  wrap._anims = anims;
  anims[0].finished
    .then(() => {
      if (wrap._anims !== anims) return; // já veio outra animação por cima
      place(to, to);
      anims.forEach((an) => an.cancel());
      wrap._anims = null;
    })
    .catch(() => {});
}

// ---------- Gota em pé (menu lateral do computador) ----------
// No computador a gota é UMA peça só (um retângulo redondo). O movimento anima a borda de
// cima e a altura juntas, com a borda da frente indo antes e a de trás vindo depois, então
// ela estica no caminho e se acomoda no item. Por ser uma peça única, não tem emenda nem
// como aparecer "partida" em nenhuma placa de vídeo ou zoom.
export function glideGooY(wrap, to, { min = -Infinity, max = Infinity } = {}) {
  let el = wrap.querySelector('.goo-blob');
  if (!el) {
    wrap.textContent = '';
    el = document.createElement('b');
    el.className = 'goo-blob';
    wrap.append(el);
  }
  const running = wrap._anim?.playState === 'running';
  let from = wrap._at;
  if (running) {
    const cs = getComputedStyle(el);
    const top = parseFloat(cs.top);
    from = { top, bot: top + parseFloat(cs.height) };
  }
  wrap._anim?.cancel();
  wrap._anim = null;
  wrap._at = to;
  const place = (top, bot) => {
    el.style.top = `${top}px`;
    el.style.height = `${bot - top}px`;
  };
  wrap.classList.add('show');
  if (!from || reducedMotion() || (Math.abs(from.top - to.top) < 0.5 && Math.abs(from.bot - to.bot) < 0.5)) {
    place(to.top, to.bot);
    return;
  }
  place(from.top, from.bot);

  // Descendo, a borda de baixo vai na frente e a de cima vem atrás (e o contrário subindo)
  const dir = Math.sign(to.top + to.bot - (from.top + from.bot)) || 1;
  const travel = Math.max(Math.abs(to.top - from.top), Math.abs(to.bot - from.bot));
  const over = Math.min(5, travel * 0.05) * dir; // passa um tiquinho e volta, como no celular
  const keep = (y) => Math.min(max, Math.max(min, y));
  const lerp = (a, b, t) => a + (b - a) * t;
  const minH = 2 * 16;
  const frames = [];
  for (let i = 0; i <= GOO_STEPS; i += 1) {
    const t = i / GOO_STEPS;
    const lt = easeOutQuad(clamp01(t / 0.6));
    const tt = easeInOutCubic(clamp01((t - 0.12) / 0.88));
    const bump = over * Math.sin(Math.PI * clamp01((t - 0.32) / 0.6));
    let top;
    let bot;
    if (dir > 0) {
      bot = lerp(from.bot, to.bot, lt) + bump;
      top = lerp(from.top, to.top, tt);
    } else {
      top = lerp(from.top, to.top, lt) + bump;
      bot = lerp(from.bot, to.bot, tt);
    }
    top = keep(top);
    bot = keep(bot);
    if (bot - top < minH) {
      if (dir > 0) top = bot - minH;
      else bot = top + minH;
    }
    if (i === GOO_STEPS) {
      top = to.top;
      bot = to.bot;
    }
    frames.push({ top: `${top}px`, height: `${bot - top}px` });
  }
  const anim = el.animate(frames, {
    duration: Math.round(Math.min(540, 380 + travel * 0.3)),
    easing: 'linear',
    fill: 'forwards'
  });
  wrap._anim = anim;
  anim.finished
    .then(() => {
      if (wrap._anim !== anim) return; // já veio outra animação por cima
      place(to.top, to.bot);
      anim.cancel();
      wrap._anim = null;
    })
    .catch(() => {});
}
