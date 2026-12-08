/* staś szpineta — silnik wizjera
   Przewijanie strony przesuwa pionowy pas kadrów przez wizjer. Na każdym kroku kadr chwilę stoi (przytrzymanie),
   potem szybko przejeżdża; wizjer przy tym zmienia proporcje (kwadrat zdjęcia → 16:10 prac).
   Gdy kadr mija środek wizjera: twarde cięcie sceny ze znaczków na barwy pracy i błysk z yoobilizera.
   Przewijanie zostaje natywne: nic nie przechwytuje kółka ani dotyku. */

const Wizjer = (() => {
  const TEL = window.matchMedia('(max-width: 760px), (max-aspect-ratio: 3/4)');
  const RUCH = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const el = {};
  const kadry = [];
  const sluchacze = [];
  let L = {};
  let n = 0;
  let biezacy = -1;
  let ostatniBlysk = 0;
  let czeka = false;
  let ostatnie = '';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, x) => a + (b - a) * x;
  const gladko = (x) => x * x * (3 - 2 * x);
  /* kadr stoi przez 20% kroku z każdej strony, przejazd zajmuje środkowe 60% */
  const krzywa = (p) => gladko(clamp((p - 0.2) / 0.6, 0, 1));

  function tekstKadru(k) {
    if (k.id === 'kontakt') {
      return `<small><span>napisz albo zadzwoń</span></small>
        <p class="mail"><span>${k.mail}</span></p>
        <p class="tel"><span>${k.telefon}</span></p>`;
    }
    return `<p>${k.zdanie.map((w) => `<span>${w}</span>`).join('<br>')}</p>`;
  }

  function zbudujKadry() {
    KROKI.forEach((k, i) => {
      const f = document.createElement('figure');
      f.className = 'kadr';
      f.style.display = 'none';
      if (k.kadr.pozycja) f.style.setProperty('--poz', k.kadr.pozycja);
      if (k.kadr.mieszaj) { // jasny render: biel tła przyjmuje kolor jego pracy
        f.classList.add('mieszaj');
        f.style.setProperty('--tlo-kadru', k.barwy.tlo);
      }
      if (k.typ === 'tekst') {
        f.classList.add('kadr-tekst');
        f.innerHTML = tekstKadru(k);
      } else {
        const img = document.createElement('img');
        img.dataset.src = k.kadr.obraz;
        img.alt = k.typ === 'ja' ? 'staś szpineta' : `${k.tytul}: kadr`;
        img.decoding = 'async';
        f.appendChild(img);
        if (k.kadr.petla) {
          const v = document.createElement('video');
          v.muted = true;
          v.loop = true;
          v.playsInline = true;
          v.preload = 'none';
          v.setAttribute('muted', '');
          v.setAttribute('playsinline', '');
          v.dataset.src = k.kadr.petla;
          v.addEventListener('playing', () => v.classList.add('gra'));
          f.appendChild(v);
        }
      }
      el.okno.appendChild(f);
      kadry.push(f);
      if (i < 2) zaladuj(f);
    });
  }

  function zaladuj(f) {
    const img = f.querySelector('img[data-src]');
    if (img) { img.src = img.dataset.src; img.removeAttribute('data-src'); }
  }

  function zbudujKroki() {
    KROKI.forEach((k, i) => {
      const s = document.createElement('section');
      s.className = 'krok';
      s.id = `k-${k.id}`;
      s.dataset.krok = i;
      s.innerHTML = `<h2 class="sr">${k.tytul}</h2>${k.linia ? `<p class="sr">${k.linia}</p>` : ''}`;
      el.kroki.appendChild(s);
    });
  }

  function uklad() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tel = TEL.matches;
    if (!tel) {
      const pad = clamp(vw * 0.026, 16, 42);
      const kol = clamp(vw * 0.17, 190, 268);
      const tMax = clamp(vh * 0.155, 56, 150);
      const podpisH = tMax * 0.92 + tMax * 0.24 * 1.15 + 6;
      const gora = 100;
      const dol = vh - 58 - podpisH - 36;
      L = { tel, vw, vh, pad, kol, tMax, gora, maxW: vw - 2 * (pad + kol + 44), maxH: dol - gora, cx: vw / 2, cy: (gora + dol) / 2 };
      root.style.setProperty('--kol-top', `${gora - 4}px`);
    } else {
      const gora = 92;
      L = { tel, vw, vh, pad: 16, kol: 0, tMax: Math.min(68, vw * 0.17), gora, maxW: vw - 52, maxH: vh * 0.4, cx: vw / 2 };
    }
    L.krokH = (el.kroki.firstElementChild && el.kroki.firstElementChild.offsetHeight) || vh;
    root.style.setProperty('--t-max', `${L.tMax}px`);
    ostatnie = '';
    return L;
  }

  function rozmiar(i) {
    const a = KROKI[i].kadr.aspekt || 1.6;
    const w = Math.min(L.maxW, L.maxH * a);
    return { w, h: w / a };
  }

  function rysuj() {
    czeka = false;
    const s = clamp(window.scrollY / L.krokH, 0, n - 1);
    const i = Math.min(Math.floor(s), n - 2);
    const m = krzywa(s - i);
    const poz = i + m;
    const a = rozmiar(i);
    const b = rozmiar(i + 1);
    const w = lerp(a.w, b.w, m);
    const h = lerp(a.h, b.h, m);
    const x = L.cx - w / 2;
    /* telefon: wizjer i napisy pod nim razem na środku między górnym paskiem a dolnymi przyciskami */
    const y = L.tel ? clamp((L.vh - 132 - (h + 250)) / 2 + 56, L.gora, L.vh) : L.cy - h / 2;

    const klucz = `${w.toFixed(1)}|${h.toFixed(1)}|${x.toFixed(1)}|${y.toFixed(1)}`;
    if (klucz !== ostatnie) {
      ostatnie = klucz;
      el.wizjer.style.width = `${w}px`;
      el.wizjer.style.height = `${h}px`;
      el.wizjer.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      root.style.setProperty('--vf-dol', `${y + h}px`);
      el.scena.style.setProperty('--vf-cx', `${x + w / 2}px`);
      el.scena.style.setProperty('--vf-cy', `${y + h / 2}px`);
      el.scena.style.setProperty('--okno-w', `${w}px`);
      el.scena.style.setProperty('--okno-h', `${h}px`);
    }

    const odstep = h * 0.16 + 24;
    kadry.forEach((f, k) => {
      const d = k - poz;
      if (Math.abs(d) < 2.5) zaladuj(f);
      if (Math.abs(d) < 1.02) {
        f.style.display = '';
        f.style.transform = `translate3d(0, ${(d * (h + odstep)).toFixed(1)}px, 0)`;
      } else if (f.style.display !== 'none') {
        f.style.display = 'none';
      }
    });

    const c = Math.round(poz);
    if (c !== biezacy) ciecie(c);
  }

  function zaplanuj() {
    if (czeka) return;
    czeka = true;
    window.requestAnimationFrame(rysuj);
  }

  function blysk(sila) {
    const teraz = performance.now();
    if (teraz - ostatniBlysk < 380) return;
    ostatniBlysk = teraz;
    Blysk.pal(sila);
  }

  function barwy(k) {
    root.style.setProperty('--tlo', k.barwy.tlo);
    root.style.setProperty('--znak', k.barwy.znak);
    root.style.setProperty('--tekst', k.tekst);
    root.style.setProperty('--num', k.num);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = k.barwy.tlo;
  }

  function ciecie(c) {
    const poprz = biezacy;
    biezacy = c;
    const k = KROKI[c];
    Tla.pokaz(k.scena, k.barwy);
    barwy(k);
    if (poprz !== -1) {
      Tla.fraza();
      blysk();
    }
    wideo(c);
    sluchacze.forEach((fn) => fn(c, poprz));
  }

  function wideo(c) {
    kadry.forEach((f, k) => {
      const v = f.querySelector('video');
      if (!v) return;
      if (k === c && RUCH) {
        if (!v.src) { v.src = v.dataset.src; v.preload = 'auto'; }
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }

  /* sąsiedni krok: płynny przejazd; dalszy skok (spis, postęp): jedno twarde cięcie zamiast migania scenami */
  function idz(i, plynnie = true) {
    const cel = clamp(i, 0, n - 1);
    const blisko = Math.abs(cel - biezacy) <= 1;
    window.scrollTo({ top: cel * L.krokH, behavior: plynnie && blisko && RUCH ? 'smooth' : 'auto' });
  }

  function start() {
    el.okno = document.getElementById('okno');
    el.wizjer = document.getElementById('wizjer');
    el.scena = document.getElementById('scena');
    el.kroki = document.getElementById('kroki');
    n = KROKI.length;
    zbudujKroki();
    zbudujKadry();
    Tla.zbuduj(el.scena);
    uklad();
    window.addEventListener('scroll', zaplanuj, { passive: true });
    let zegar = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(zegar);
      zegar = window.setTimeout(() => {
        uklad();
        Tla.przebuduj();
        const c = biezacy;
        biezacy = -1;
        if (c >= 0) Tla.pokaz(KROKI[c].scena, KROKI[c].barwy);
        rysuj();
        sluchacze.forEach((fn) => fn(biezacy, biezacy, true));
      }, 160);
    });
    rysuj();
    window.setInterval(() => { if (!document.hidden) Tla.slowo(); }, 1500);
  }

  return {
    start,
    idz,
    blysk,
    naCiecie: (fn) => sluchacze.push(fn),
    biezacy: () => biezacy,
    uklad: () => L,
    telefon: () => TEL.matches,
    prostokat: () => el.okno.getBoundingClientRect(),
    dalej: () => idz(biezacy + 1),
    wstecz: () => idz(biezacy - 1),
  };
})();
