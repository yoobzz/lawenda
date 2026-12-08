/* staś szpineta — start: rozsypane znaczki zbiegają się w „.PORTFOLIO*” i w cztery narożniki wizjera,
   błysk, cięcie; zdjęcie otwiera się w wizjerze. Najwyżej 1,6 s, raz na wizytę (?start wymusza),
   każde kliknięcie, klawisz, kółko albo dotyk pomija. Bez ruchu przy prefers-reduced-motion. */

const Wstep = (() => {
  const RUCH = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ZNAKI = '"~||-_^+*.,!:<>=/';
  const KLUCZ = 'uklad1-wstep';
  const root = document.documentElement;
  const los = (a, b) => a + Math.random() * (b - a);
  const znak = () => ZNAKI[Math.floor(Math.random() * ZNAKI.length)];

  let warstwa = null;
  let zegary = [];
  let animacje = [];
  let trwa = false;

  function widziany() {
    try { return window.sessionStorage.getItem(KLUCZ) === '1'; } catch (e) { return false; }
  }
  function zapamietaj() {
    try { window.sessionStorage.setItem(KLUCZ, '1'); } catch (e) { /* bez pamięci: start zagra znowu */ }
  }

  /* położenie każdej litery tytułu i każdego znaczka narożników */
  function cele() {
    const wynik = [];
    const zbierz = (element) => {
      const wezel = element.firstChild;
      if (!wezel || wezel.nodeType !== 3) return;
      const styl = window.getComputedStyle(element);
      const zakres = document.createRange();
      for (let i = 0; i < wezel.length; i += 1) {
        const ch = wezel.textContent[i];
        if (ch === ' ') continue;
        zakres.setStart(wezel, i);
        zakres.setEnd(wezel, i + 1);
        const r = zakres.getBoundingClientRect();
        wynik.push({ ch, x: r.left, y: r.top, h: r.height, rozmiar: styl.fontSize, duzy: element.closest('.tytul') !== null });
      }
    };
    zbierz(document.querySelector('#tytul span'));
    document.querySelectorAll('.rog b').forEach(zbierz);
    return wynik;
  }

  function litera(tekst, x, y, rozmiar, wysokosc) {
    const s = document.createElement('span');
    s.textContent = tekst;
    s.style.fontSize = rozmiar;
    s.style.lineHeight = `${wysokosc}px`;
    s.style.height = `${wysokosc}px`;
    s.style.transform = `translate(${x}px, ${y}px)`;
    warstwa.appendChild(s);
    return s;
  }

  /* klik, którym ktoś pomija start, nie może trafić w to, co leży pod spodem (spis, wizjer, przycisk) */
  function polknijKlik() {
    const blok = (e) => { e.preventDefault(); e.stopPropagation(); };
    window.addEventListener('click', blok, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener('click', blok, { capture: true }), 700);
  }

  function koniec(e) {
    if (!trwa) return;
    trwa = false;
    if (e && (e.type === 'pointerdown' || e.type === 'touchstart')) polknijKlik();
    zegary.forEach((z) => window.clearTimeout(z));
    zegary = [];
    animacje.forEach((a) => a.cancel());
    animacje = [];
    root.classList.remove('wstep');
    warstwa.hidden = true;
    warstwa.textContent = '';
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => window.removeEventListener(t, koniec));
  }

  function graj() {
    const wymus = new URLSearchParams(window.location.search).has('start');
    if (!RUCH || (widziany() && !wymus)) { root.classList.remove('wstep'); return; }
    zapamietaj();
    warstwa = document.getElementById('wstep');
    trwa = true;
    root.classList.add('wstep');
    warstwa.hidden = false;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    /* rozsypka: znaczki, które tylko znikają */
    const ile = vw < 700 ? 26 : 46;
    for (let i = 0; i < ile; i += 1) {
      const r = los(18, vw < 700 ? 54 : 96);
      const s = litera(znak(), los(0, vw), los(0, vh), `${r}px`, r);
      const x = los(-40, 40);
      animacje.push(s.animate([
        { opacity: 1, transform: `${s.style.transform} rotate(${los(-30, 30)}deg)` },
        { opacity: 0, transform: `${s.style.transform} translate(${x}px, ${los(-60, 20)}px) rotate(${los(-90, 90)}deg)` },
      ], { duration: los(500, 900), delay: los(150, 450), easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }));
    }

    /* znaczki, które lecą na miejsce liter i narożników */
    const lot = [];
    cele().forEach((c) => {
      const s = litera(znak(), c.x, c.y, c.rozmiar, c.h);
      const sx = los(-0.1, 1.05) * vw;
      const sy = los(-0.1, 1.05) * vh;
      const skala = c.duzy ? los(0.22, 0.7) : los(1.6, 3.6);
      const czas = los(720, 900);
      const opoznienie = los(120, 330);
      animacje.push(s.animate([
        { transform: `translate(${sx}px, ${sy}px) rotate(${los(-160, 160)}deg) scale(${skala})` },
        { transform: `translate(${c.x}px, ${c.y}px) rotate(0deg) scale(1)` },
      ], { duration: czas, delay: opoznienie, easing: 'cubic-bezier(.16,.84,.24,1)', fill: 'backwards' }));
      lot.push({ s, ch: c.ch, przylot: performance.now() + opoznienie + czas - 160 });
    });

    /* w locie znaczki się zmieniają; tuż przed lądowaniem stają się literą */
    const miesza = window.setInterval(() => {
      const teraz = performance.now();
      let wszystkie = true;
      lot.forEach((l) => {
        if (teraz >= l.przylot) l.s.textContent = l.ch;
        else { l.s.textContent = znak(); wszystkie = false; }
      });
      if (wszystkie) window.clearInterval(miesza);
    }, 55);
    zegary.push(miesza);

    zegary.push(window.setTimeout(() => { Wizjer.blysk(4); Tla.fraza(); }, 1180));
    zegary.push(window.setTimeout(() => root.classList.remove('wstep'), 1300));
    zegary.push(window.setTimeout(koniec, 1600));
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => window.addEventListener(t, koniec, { passive: true }));
  }

  return { graj, koniec };
})();
