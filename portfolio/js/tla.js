/* staś szpineta — .PORTFOLIO*  ·  tła ze znaczków
   Te same sceny co w teledysku „creeks”: gwiazdki na kobalcie, żółty tunel na morskim, słońce z gwiazdki
   na miętowym, granatowa matryca krzyżyków, czarne strzałki na lawendzie. Na raz widać jedną (twarde cięcia).
   Każda sekcja portfolio wybiera scenę i jej kolory; slowo() co chwilę lekko ją ożywia, fraza() mocniej. */

const Tla = (() => {
  const BAZA = 1920 * 1080;
  let W = 0;
  let H = 0;
  let k = 1; // skala znaczków względem kadru 1920x1080
  let korzen = null;
  let aktywne = null;
  const sceny = {};

  const los = (a, b) => a + Math.random() * (b - a);
  const wybierz = (lista) => lista[Math.floor(Math.random() * lista.length)];
  const el = (klasa, tekst, styl) => {
    const e = document.createElement('div');
    e.className = klasa;
    if (tekst) e.textContent = tekst;
    if (styl) e.style.cssText = styl;
    return e;
  };
  const chwilowo = (e, klasa, ms) => {
    e.classList.add(klasa);
    setTimeout(() => e.classList.remove(klasa), ms);
  };
  const puls = (e, skala, ms) => e.animate([{ transform: `scale(${skala})` }, { transform: 'scale(1)' }],
    { duration: ms, easing: 'cubic-bezier(.16,.8,.3,1)' });

  const BUDOWA = {
    /* wielkie różowe gwiazdki kręcą się na kobalcie; na słowo jedna robi się czarna */
    kwiaty(s) {
      const cw = 440 * k;
      const ch = 400 * k;
      const gwiazdki = [];
      for (let r = 0; r < Math.ceil(H / ch) + 2; r += 1) {
        for (let c = 0; c < Math.ceil(W / cw) + 2; c += 1) {
          const x = c * cw - cw * 0.9 + (r % 2 ? cw / 2 : 0);
          const g = el(`kw${(r + c) % 2 ? ' wstecz' : ''}`, '*',
            `left:${x}px;top:${r * ch - ch * 0.75}px;width:${520 * k}px;height:${520 * k}px;font-size:${760 * k}px;line-height:${760 * k}px`);
          gwiazdki.push(s.appendChild(g));
        }
      }
      const kropek = Math.round((W * H) / (52000 * k * k));
      for (let i = 0; i < kropek; i += 1) {
        s.appendChild(el('kd', wybierz(['!', ':', '.', '"']), `left:${los(0, W)}px;top:${los(0, H)}px;font-size:${54 * k}px`));
      }
      return {
        slowo: () => chwilowo(wybierz(gwiazdki), 'czarny', 300),
        fraza: () => puls(s, 1.05, 600),
      };
    },

    /* ramki ze znaczków = i | wylatują zza okienka na widza */
    tunel(s) {
      const gora = '= '.repeat(40);
      const bok = Array(24).fill('|').join('\n');
      for (let i = 0; i < 9; i += 1) {
        const ramka = el('ra', '', `font-size:${64 * k}px;animation-delay:${-0.4 * i}s`);
        ramka.append(el('rg', gora), el('rd', gora), el('rl', bok), el('rp', bok));
        s.appendChild(ramka);
      }
      return { fraza: () => chwilowo(s, 'bialy', 300) };
    },

    /* słońce z gwiazdki wschodzi zza okienka, promienie z kresek; górą przelatuje drugie */
    slonce(s) {
      const calosc = el('sl', '', `--wsch:${1100 * k}px`);
      const obrot = el('sl-o');
      const promienie = el('sl-prom', '', `font-size:${110 * k}px`);
      const kreski = [];
      for (let j = 0; j < 24; j += 1) {
        const p = document.createElement('span');
        p.textContent = '- - -';
        p.style.transform = `rotate(${j * 15}deg) translateY(${-820 * k}px) rotate(90deg)`;
        kreski.push(promienie.appendChild(p));
      }
      obrot.appendChild(promienie);
      const gw = el('sl-gw', '*',
        `left:${-2000 * k}px;top:${-1300 * k}px;width:${4000 * k}px;font-size:${3600 * k}px;line-height:${3600 * k}px`);
      calosc.append(obrot, gw);
      s.append(calosc, el('sl-drugie', '*', `font-size:${380 * k}px;line-height:${380 * k}px`));
      return {
        wejscie: () => {
          calosc.style.animation = 'none';
          calosc.getBoundingClientRect();
          calosc.style.animation = '';
        },
        slowo: () => chwilowo(wybierz(kreski), 'koral', 350),
        fraza: () => puls(promienie, 1.12, 800),
      };
    },

    /* siatka krzyżyków; na słowo zapala się ukośna linia diod, na frazę przelatuje biała fala */
    matryca(s) {
      const kom = 80 * k;
      const kol = Math.ceil(W / kom) + 1;
      const wier = Math.ceil(H / kom) + 1;
      const siatka = [];
      const frag = document.createDocumentFragment();
      for (let w = 0; w < wier; w += 1) {
        siatka.push([]);
        for (let c = 0; c < kol; c += 1) {
          siatka[w].push(frag.appendChild(el('mx', '+', `left:${c * kom - 20 * k}px;top:${w * kom - 10 * k}px;font-size:${56 * k}px`)));
        }
      }
      s.appendChild(frag);
      const zapal = (w, c, kolor, ms) => {
        const e = siatka[w] && siatka[w][c];
        if (!e) return;
        e.style.color = kolor;
        setTimeout(() => { e.style.color = ''; }, ms);
      };
      let ktory = 0;
      return {
        slowo: () => {
          ktory += 1;
          const swiatla = sceny.matryca.swiatla || ['#C6FF3D', '#3DF5FF'];
          const kolor = swiatla[ktory % 2];
          const c0 = Math.floor(los(0, kol));
          const w0 = Math.floor(los(0, wier));
          const d = Math.random() < 0.5 ? -1 : 1;
          for (let i = 0; i < 9; i += 1) setTimeout(() => zapal(w0 + i, c0 + i * d, kolor, 450), 30 * i);
        },
        fraza: () => {
          for (let c = 0; c < kol; c += 1) {
            setTimeout(() => {
              for (let w = 0; w < wier; w += 3) zapal(w, c, sceny.matryca.fala || '#FFFFFF', 120);
            }, 20 * c);
          }
        },
      };
    },

    /* pole strzałek; na każde słowo całe pole odwraca kierunek */
    strzalki(s) {
      const wh = 230 * k;
      const ile = Math.ceil((W * 1.3) / (200 * k)) + 2;
      for (let w = 0; w < Math.ceil(H / wh) + 1; w += 1) {
        const rzad = el('sz', '', `top:${w * wh - 60 * k}px;font-size:${260 * k}px;line-height:${wh}px`);
        for (let i = 0; i < ile; i += 1) {
          const g = document.createElement('span');
          g.textContent = '>';
          g.style.width = `${200 * k}px`;
          rzad.appendChild(g);
        }
        s.appendChild(rzad);
      }
      return { slowo: () => s.classList.toggle('odwr') };
    },
  };

  function wymiary() {
    W = window.innerWidth;
    H = window.innerHeight;
    k = Math.max(0.42, Math.min(1.2, Math.sqrt((W * H) / BAZA)));
  }

  function zbudujScene(nazwa) {
    const s = sceny[nazwa].el;
    s.textContent = '';
    Object.assign(sceny[nazwa], { slowo: null, fraza: null, wejscie: null }, BUDOWA[nazwa](s));
  }

  function zbuduj(kontener) {
    korzen = kontener;
    wymiary();
    Object.keys(BUDOWA).forEach((nazwa) => {
      const s = el(`tlo tlo-${nazwa}`);
      s.hidden = true;
      sceny[nazwa] = { el: korzen.appendChild(s) };
      zbudujScene(nazwa);
    });
  }

  function przebuduj() {
    wymiary();
    Object.keys(sceny).forEach(zbudujScene);
  }

  /* barwy (opcjonalne): { tlo, znak, akcent, swiatla: [a, b] } przemalowują scenę, np. na kolory projektu */
  function pokaz(nazwa, barwy) {
    if (!sceny[nazwa]) return;
    const scena = sceny[nazwa];
    ['tlo', 'znak', 'akcent'].forEach((klucz) => {
      if (barwy && barwy[klucz]) scena.el.style.setProperty(`--${klucz}`, barwy[klucz]);
      else scena.el.style.removeProperty(`--${klucz}`);
    });
    scena.swiatla = (barwy && barwy.swiatla) || null;
    scena.fala = (barwy && barwy.akcent) || null;
    if (aktywne === nazwa) return;
    Object.keys(sceny).forEach((n) => { sceny[n].el.hidden = n !== nazwa; });
    aktywne = nazwa;
    if (sceny[nazwa].wejscie) sceny[nazwa].wejscie();
  }

  const wolaj = (co) => {
    const s = sceny[aktywne];
    if (s && s[co]) s[co]();
  };

  return { zbuduj, przebuduj, pokaz, slowo: () => wolaj('slowo'), fraza: () => wolaj('fraza'), skala: () => k };
})();
