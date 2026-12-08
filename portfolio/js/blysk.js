/* staś szpineta — błyski z yoobilizera: klatki wahadła (czarno-białe kreski na przezroczystym tle)
   na ułamek sekundy na całym ekranie. Klatki: /okienko/blyski/s{n}_{k}.webp (robi je teledysk/blyski_www.py).
   Wymaga na stronie: <div class="blysk" id="blysk" aria-hidden="true"><img id="blyskImg" alt=""></div> */

const Blysk = (() => {
  const KLATKI = [6, 6, 6, 6, 6, 6, 6]; // ile klatek ma każda z 7 sekwencji
  const KLATKA_MS = 100;
  const DLUGOSCI = [2, 3, 5, 6, 6];   // ile klatek pokazać, losowo (dłuższe częściej)
  const RUCH = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const adres = (n, k) => `/portfolio/blyski/s${n}_${k}.webp`;
  const wybierz = (lista) => lista[Math.floor(Math.random() * lista.length)];

  let el = null;
  let img = null;
  let zegar = 0;
  let gotowe = false;

  /* klatki wczytują się w tle; zanim są gotowe, błysk po prostu się nie pokazuje */
  function laduj() {
    el = document.querySelector('#blysk');
    img = document.querySelector('#blyskImg');
    if (!el || !img || !RUCH) return;
    const obrazy = [];
    KLATKI.forEach((ile, n) => {
      for (let k = 0; k < ile; k += 1) {
        const o = new Image();
        o.src = adres(n, k);
        obrazy.push(o);
      }
    });
    Promise.all(obrazy.map((o) => o.decode().catch(() => null))).then(() => { gotowe = true; });
  }

  function pal(najwyzej) {
    if (!RUCH || !gotowe) return;
    window.clearInterval(zegar);
    const n = Math.floor(Math.random() * KLATKI.length);
    const ile = Math.min(KLATKI[n], najwyzej || wybierz(DLUGOSCI));
    let k = Math.floor(Math.random() * (KLATKI[n] - ile + 1));
    const ostatnia = k + ile;
    img.src = adres(n, k);
    el.classList.add('w');
    zegar = window.setInterval(() => {
      k += 1;
      if (k >= ostatnia) {
        window.clearInterval(zegar);
        el.classList.remove('w');
      } else {
        img.src = adres(n, k);
      }
    }, KLATKA_MS);
  }

  return { laduj, pal };
})();
