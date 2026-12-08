/* staś szpineta — yoobilizer w przeglądarce (podstrona /portfolio/yoobilizer)
   Przeniesienie „złotego” yb_pendulum.py: harmonograf 3D z tłumionych wahadeł.
   - pióro kreśli ślad w przestrzeni, kamera krąży wokół rzeźby, stary tusz powoli gaśnie,
   - cisza unosi pióro; spokój = cienka biała kreska na czerni,
   - im głośniej (wolna obwiednia z kilku sekund), tym więcej wahadeł, piór i kopii symetrii,
     gęściej, jaśniej i w kolorze: lawenda i kilka barw,
   - uderzenia oddają energię wahadłom płynnie przez ~200 ms i strzelają laserami z końcówki pióra,
   - mocne wejście (po pauzie, skok głośności, drop) przestraja wahadła w nową rodzinę proporcji.
   Dźwięk: mikrofon (po zgodzie) albo demo: obwiednia prawdziwej piosenki, same liczby, bez dźwięku.
   Obraz: WebGL2 (kreski jako paski trójkątów, mieszanie addytywne, pamięć klatki z wygaszaniem,
   poświata); bez WebGL2 prostszy Canvas 2D. Stan symulacji zmienia się w miejscu (typowane
   tablice), bo nowe obiekty co klatkę dawałyby przycięcia od odśmiecania pamięci. */

(() => {
  'use strict';

  let plotno = document.querySelector('#yoobilizer');
  if (!plotno) return;
  const guzikMikrofonu = document.querySelector('#yb-mikrofon');
  const guzikDemo = document.querySelector('#yb-demo');
  const stanEl = document.querySelector('#yb-stan');

  /* ---------- stałe ---------- */
  const TAU = Math.PI * 2;
  const FOV = 2.6;                  // odległość kamery; rzeźba mieści się w ~[-1, 1]
  const DPR_MAX = 2;
  const KROK_ANALIZY = 1 / 60;      // analiza co ~16,7 ms, jak obwiednia liczona offline
  const FFT = 2048;
  const DB_DNO = -160;
  const DB_PODLOGA_FLUX = -100;
  const PASMA = { bas: [30, 150], srodek: [250, 2500], gora: [4000, 12000] };
  const FLUX_NISKO = [30, 200];
  const FLUX_WYSOKO = [2000, 10000];
  const HISTORIA_FLUX = 45;         // ~0,75 s historii do progu uderzeń
  const PROG_K = 1.4;
  const PROG_MIN = 1.5;
  const PRZERWA_NISKO = 0.11;
  const PRZERWA_WYSOKO = 0.08;
  const CISZA_DB_MIN = -52;         // poniżej zawsze cisza
  const CISZA_POD_SZCZYTEM = 32;    // albo tyle dB pod szczytem utworu
  const CISZA_HISTEREZA = 4;
  const CISZA_PO = 0.3;            // po tylu sekundach ciszy pióro się unosi
  const CECHY = ['e', 's', 'g'];    // głośność, środek i góra pasma: z nich wolna intensywność
  const ROZPIETOSC = { e: 5, s: 10, g: 16 };   // najmniejsza odległość dna od szczytu (dB)
  const WAGI_INTENSYWNOSCI = { e: 0.2, s: 0.3, g: 0.3, gestosc: 0.2 };
  const GESTOSC = [1.2, 3.4];       // uderzeń na sekundę: spokojnie .. gęsto
  const WOLNA_TAU = 3;              // s: wolna obwiednia
  const ZAMROZ_PO = 1;              // s ciszy, po których wolne obwiednie stoją
  const SZCZYT_ZANIK = 0.08;        // dB/s
  const DNO_WZROST = 0.03;          // dB/s
  const ZMIANA_FIGURY_CO = 10;      // s: najkrótszy odstęp zmian rodziny proporcji
  const ZMIANA_FIGURY_MAX = 30;     // s: bez mocnych wejść i tak przepłyń w nową
  const MAX_KROKOW = 90;
  // styl rysunku od spokoju [0] do pełni [1] (intensywność 0..1)
  const TTL = [11, 5];              // s życia tuszu: spokój = długa, powolna rzeźba
  const TEMPO = [1.25, 2.1];         // ile czasu wahadeł na sekundę: figura domyka się 2–3 razy w ttl
  const PUNKTY_NA_S = [520, 1900];  // punkty śladu na sekundę (gładkość i gęstość kreski)
  const PAMIEC = [0.25, 0.32];      // pamięć klatki (ping-pong): zostaje x poprzedniego obrazu
  const WIR = [0.012, 0.03];        // pole przepływu: lekko łamie regularność figury
  const PLATKI_MAX = 0.14;          // udział płatków (gładka „superformuła”)
  const GRUBOSC = [1.05, 1.5];      // px CSS
  const DRZENIE = 0.006;
  const PASMA_WOLNE = 0.7;          // 1/s: wolne pasma niosą kształt figury, szybkie tylko akcenty
  const PAUZA_KROTKA = 1.2;         // s: krótsze pauzy w muzyce nie zwijają wahadeł
  const CIOS_NARASTANIE = 22;       // 1/s: napuchnięcie od uderzenia narasta przez ~50 ms
  const SRODEK_MASY = 0.25;         // 1/s (czasu wahadeł): kamera łagodnie śledzi środek rysunku
  const BLASK = [0.22, 0.46];       // poświata ciasna: kreska zostaje ostra
  const HALO = [0.1, 0.24];         // szerokie halo od basu
  const DEMO_KONIEC = 128.4;        // s: pętla demo wraca do początku przed wyciszeniem piosenki
  const DEMO_START = 4;             // s piosenki, od której rusza rozbieg (gość ląduje w 12 s, tuż przed narastaniem)
  const ROZBIEG_DEMO = 8;           // s symulacji przed pierwszą klatką: gość od razu widzi rysunek
  const KOPIE_PRZYGASZENIE = 0.06;  // każda dodatkowa kopia symetrii lekko przygasza wszystkie
  const ZANIK_TUSZU = [1.0, 1.6];   // wykładnik gaśnięcia: w spokoju cała długa kreska zostaje widoczna
  const PUNKTY_2D = 1500;           // zapasowy Canvas 2D: najwyżej tyle punktów na ślad
  const KADR = 0.34;                 // promień rysunku (rms) jako część krótszego boku            // drżenie pióra od sopranów (było za mocne: piła na kresce)
  const POLA = 8;                   // punkt śladu: x y z narodziny r g b grubość
  const POJEMNOSC = { prowadzacy: 12000, bas: 3500, srodek: 3500, sopran: 3500 };
  const POJEMNOSC_LASERY = 600;
  const POZIOMY_JAKOSCI = [{ dpr: 1, punkty: 1 }, { dpr: 0.75, punkty: 0.75 }, { dpr: 0.55, punkty: 0.55 }];
  const ZNAKI_B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  // ujęcia kamery: pochylenie, orbita, skala kadru, przechył (prędkość), kołysanie
  const UJECIA = [
    [0.30, 0.55, 1.00, 0.00, 0.30], [0.10, 0.85, 1.22, 0.05, 0.12], [1.20, 0.40, 1.05, 0.00, 0.18],
    [-0.55, 0.50, 1.15, -0.06, 0.22], [0.45, 0.70, 0.95, 0.18, 0.40], [0.65, 0.28, 0.82, 0.00, 0.50],
    [0.08, 0.90, 1.12, 0.08, 0.15], [0.32, 0.60, 1.08, 0.28, 0.35], [0.95, -0.50, 0.92, -0.10, 0.25],
    [-0.30, -0.70, 1.20, 0.14, 0.20],
  ];

  // rodziny proporcji: każda daje inny charakter figury (z yb_pendulum)
  const RODZINY_PROWADZACE = {
    klasyk: [[1, 1.003, 1.501], [2, 3, 2.503], [5, 7, 6.01], [3, 2, 4.007], [9, 11, 8.51]],
    rozeta: [[2, 2.005, 3.01], [3, 5, 4.02], [5, 8, 7.03], [4, 7, 5.01], [11, 13, 9.02]],
    splot: [[1, 2, 1.503], [3, 4, 3.505], [5, 6, 5.51], [7, 8, 6.01], [9, 10, 11.02]],
    gwiazda: [[1, 3, 2.01], [3, 7, 5.02], [5, 9, 7.01], [7, 11, 9.03], [9, 13, 11.01]],
    wstega: [[1, 1.5, 2.502], [2, 2.505, 3], [4, 4.51, 6], [6, 6.505, 9], [8, 8.51, 12]],
    dryf: [[1.618, 2.414, 1.732], [2.718, 3.141, 2.236], [4.236, 5.196, 4.669], [3.303, 2.618, 3.873], [6.854, 7.389, 6.283]],
  };
  const RODZINY_GORNE = {
    iskra: [[3, 4, 3.51], [7, 9, 8.02], [13, 17, 15.01]],
    szron: [[4, 5, 4.51], [9, 11, 10.02], [15, 19, 17.01]],
    wlokno: [[2, 5, 3.51], [6, 11, 8.02], [12, 19, 14.01]],
    mgla: [[2.618, 4.236, 3.141], [5.196, 7.389, 6.283], [9.425, 12.566, 10.883]],
  };

  // głosy (pióra): ramiona [rx, ry, rz, amplituda, tłumienie], wahadło środka,
  // podtrzymanie ramion [podłoga, pasmo], impuls stopy, tempo kreślenia, orbita wokół prowadzącego
  const GLOSY = {
    prowadzacy: {
      ramiona: [[1, 1.003, 1.501, 0.52, 0.55], [2, 3, 2.503, 0.28, 1.1], [5, 7, 6.01, 0.12, 2.2], [3, 2, 4.007, 0.18, 0.9], [9, 11, 8.51, 0.06, 2.8]],
      srodek: [0.21, 0.17, 0.23, 0.24, 0.25],
      pasma: [[0.25, 'bas'], [0.2, 'srodek'], [0.12, 'gora'], [0.18, 'srodek'], [0.08, 'gora']],
      stopa: [0.7, 0.4, 0.35, 0.35, 0.3], impulsSrodka: 0.35, aktywne: 3, tempo: 1, orbita: 1, rodziny: RODZINY_PROWADZACE,
    },
    bas: {
      ramiona: [[0.5, 0.503, 0.751, 0.7, 0.35], [1, 1.5, 1.251, 0.4, 0.55], [1.5, 1, 2.003, 0.28, 0.7]],
      srodek: [0.11, 0.09, 0.13, 0.2, 0.2],
      pasma: [[0.3, 'bas'], [0.22, 'bas'], [0.15, 'srodek']],
      stopa: [0.85, 0.55, 0.35], impulsSrodka: 0.3, aktywne: 2, tempo: 0.7, orbita: 0.6, rodziny: null,
    },
    srodek: {
      ramiona: [[1.5, 2, 1.751, 0.38, 0.85], [3, 4, 3.505, 0.22, 1.4], [5, 3, 4.007, 0.14, 1.8], [7, 5, 6.01, 0.08, 2.4]],
      srodek: [0.25, 0.21, 0.27, 0.14, 0.3],
      pasma: [[0.22, 'srodek'], [0.18, 'srodek'], [0.12, 'gora'], [0.08, 'gora']],
      stopa: [0.45, 0.4, 0.3, 0.25], impulsSrodka: 0.25, aktywne: 3, tempo: 1.1, orbita: 0.5, rodziny: null,
    },
    sopran: {
      ramiona: [[3, 4, 3.51, 0.22, 1.3], [7, 9, 8.02, 0.11, 2.2], [13, 17, 15.01, 0.05, 3.2]],
      srodek: [0.31, 0.27, 0.35, 0.1, 0.35],
      pasma: [[0.15, 'gora'], [0.1, 'gora'], [0.06, 'gora']],
      stopa: [0.3, 0.25, 0.2], impulsSrodka: 0.15, aktywne: 3, tempo: 1.45, orbita: 0.6, rodziny: RODZINY_GORNE,
    },
  };
  const KOLEJNOSC_GLOSOW = ['prowadzacy', 'bas', 'srodek', 'sopran'];

  // palety w HSL: [prowadzący, bas, środek, sopran]; lawenda #b8a0d6 (h 0.743) prowadzi zawsze,
  // pozostałe głosy dostają po jednym akcencie: róż, mięta, lód, bursztyn (jak w yblzr-znaczki)
  const PALETY = [
    [[0.743, 0.55, 0.74], [0.92, 0.85, 0.72], [0.47, 0.6, 0.7], [0.56, 0.9, 0.8]],
    [[0.743, 0.55, 0.74], [0.06, 0.9, 0.68], [0.83, 0.7, 0.74], [0.5, 0.8, 0.78]],
    [[0.72, 0.7, 0.76], [0.95, 0.8, 0.7], [0.62, 0.8, 0.74], [0.42, 0.7, 0.74]],
    [[0.76, 0.6, 0.75], [0.58, 0.9, 0.7], [0.9, 0.75, 0.74], [0.12, 0.9, 0.72]],
  ];
  const DRYF_BARWY = 0.025;           // lawenda tylko oddycha wokół siebie, nie wędruje po kole barw

  /* ---------- drobne narzędzia ---------- */
  const los = (a, b) => a + Math.random() * (b - a);
  const ogranicz = (v, a, b) => Math.min(b, Math.max(a, v));
  const zbliz = (obecna, cel, tempo, dt) => obecna + (cel - obecna) * (1 - Math.exp(-tempo * dt));
  const gladko = (a, b, x) => {
    const t = ogranicz((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const dB = (moc) => Math.max(DB_DNO, 10 * Math.log10(moc + 1e-30));

  function hsl(h, s, l, wynik) {
    const hh = ((h % 1) + 1) % 1;
    const a = s * Math.min(l, 1 - l);
    const kanal = (n) => {
      const k = (n + hh * 12) % 12;
      return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    wynik[0] = kanal(0);
    wynik[1] = kanal(8);
    wynik[2] = kanal(4);
    return wynik;
  }

  // macierze 3x3 wierszami (do GL idą z transpozycją)
  function obrot(os, kat) {
    const c = Math.cos(kat);
    const s = Math.sin(kat);
    if (os === 'x') return [1, 0, 0, 0, c, -s, 0, s, c];
    if (os === 'y') return [c, 0, s, 0, 1, 0, -s, 0, c];
    return [c, -s, 0, s, c, 0, 0, 0, 1];
  }
  function mnoz(a, b, skala = 1) {
    const w = new Float32Array(9);
    for (let r = 0; r < 3; r += 1) {
      for (let k = 0; k < 3; k += 1) {
        w[r * 3 + k] = (a[r * 3] * b[k] + a[r * 3 + 1] * b[3 + k] + a[r * 3 + 2] * b[6 + k]) * skala;
      }
    }
    return w;
  }

  /* ---------- słuch: mikrofon (AnalyserNode) ---------- */
  function zakres(sr, [od, doo]) {
    const hz = sr / FFT;
    return [Math.max(1, Math.ceil(od / hz)), Math.min(FFT / 2, Math.ceil(doo / hz))];
  }
  function pasmoDb(widmo, [a, b]) {
    let suma = 0;
    for (let i = a; i < b; i += 1) suma += 10 ** (Math.max(DB_DNO, widmo[i]) / 10);
    return dB(suma / (b - a));
  }
  function fluxPasma(widmo, poprzednie, [a, b]) {
    let suma = 0;
    for (let i = a; i < b; i += 1) {
      suma += Math.max(0, Math.max(DB_PODLOGA_FLUX, widmo[i]) - Math.max(DB_PODLOGA_FLUX, poprzednie[i]));
    }
    return suma / (b - a);
  }

  /* uderzenia: strumień widma ponad progiem z ostatnich ~0,75 s (ten sam co w obwiedni offline) */
  function utworzDetektor(przerwa) {
    const historia = [];
    let ostatnie = -1e9;
    let poprzedni = 0;
    return (flux, t) => {
      const n = historia.length || 1;
      let srednia = 0;
      for (const v of historia) srednia += v;
      srednia /= n;
      let wariancja = 0;
      for (const v of historia) wariancja += (v - srednia) ** 2;
      const prog = srednia + PROG_K * Math.sqrt(wariancja / n) + PROG_MIN;
      let sila = 0;
      if (flux > prog && flux >= poprzedni && t - ostatnie > przerwa) {
        sila = Math.min(1, 0.3 + (flux - prog) / (prog - srednia + 4));
        ostatnie = t;
      }
      poprzedni = flux;
      historia.push(flux);
      if (historia.length > HISTORIA_FLUX) historia.shift();
      return sila;
    };
  }

  function utworzSluchMikrofonu(analizator, sampleRate) {
    const widmo = new Float32Array(FFT / 2);
    const poprzednie = new Float32Array(FFT / 2).fill(DB_DNO);
    const fala = new Float32Array(FFT);
    const zakresy = {
      bas: zakres(sampleRate, PASMA.bas), srodek: zakres(sampleRate, PASMA.srodek), gora: zakres(sampleRate, PASMA.gora),
      nisko: zakres(sampleRate, FLUX_NISKO), wysoko: zakres(sampleRate, FLUX_WYSOKO),
    };
    const nisko = utworzDetektor(PRZERWA_NISKO);
    const wysoko = utworzDetektor(PRZERWA_WYSOKO);
    const probka = { glosnosc: DB_DNO, bas: DB_DNO, srodek: DB_DNO, gora: DB_DNO, nisko: 0, wysoko: 0 };
    let czasAnalizy = -1;
    return (t) => {
      probka.nisko = 0;
      probka.wysoko = 0;
      if (t - czasAnalizy < KROK_ANALIZY * 0.9) return probka;
      czasAnalizy = t;
      analizator.getFloatFrequencyData(widmo);
      analizator.getFloatTimeDomainData(fala);
      let moc = 0;
      for (let i = 0; i < FFT; i += 1) moc += fala[i] * fala[i];
      probka.glosnosc = dB(moc / FFT);
      probka.bas = pasmoDb(widmo, zakresy.bas);
      probka.srodek = pasmoDb(widmo, zakresy.srodek);
      probka.gora = pasmoDb(widmo, zakresy.gora);
      probka.nisko = nisko(fluxPasma(widmo, poprzednie, zakresy.nisko), t);
      probka.wysoko = wysoko(fluxPasma(widmo, poprzednie, zakresy.wysoko), t);
      poprzednie.set(widmo);
      return probka;
    };
  }

  /* ---------- słuch: demo z zapisanej obwiedni (co 50 ms, 6 kanałów po 64 poziomy) ---------- */
  function utworzSluchDemo(zapis) {
    const k = zapis.kanaly.length;
    const wartosci = Uint8Array.from(zapis.dane, (z) => ZNAKI_B64.indexOf(z));
    const n = Math.floor(wartosci.length / k);
    const dlugosc = Math.min(n * zapis.krok, DEMO_KONIEC);
    const probka = { glosnosc: DB_DNO, bas: DB_DNO, srodek: DB_DNO, gora: DB_DNO, nisko: 0, wysoko: 0 };
    const poziom = (i, j, f, c) => wartosci[i * k + c] * (1 - f) + wartosci[j * k + c] * f + zapis.przesuniecia[c];
    const szczytUderzen = (od, ile, c) => {
      let m = 0;
      for (let s = 1; s <= ile; s += 1) m = Math.max(m, wartosci[((od + s) % n) * k + c]);
      return m / 63;
    };
    let ostatni = -1;
    return (t) => {
      const pozycja = (((t % dlugosc) + dlugosc) % dlugosc) / zapis.krok;
      const i = Math.floor(pozycja) % n;
      const j = (i + 1) % n;
      const f = pozycja - Math.floor(pozycja);
      probka.glosnosc = poziom(i, j, f, 0);
      probka.bas = poziom(i, j, f, 1);
      probka.srodek = poziom(i, j, f, 2);
      probka.gora = poziom(i, j, f, 3);
      const minelo = ostatni < 0 ? 0 : (i - ostatni + n) % n;
      probka.nisko = minelo > 0 && minelo < 20 ? szczytUderzen(ostatni, minelo, 4) : 0;
      probka.wysoko = minelo > 0 && minelo < 20 ? szczytUderzen(ostatni, minelo, 5) : 0;
      ostatni = i;
      return probka;
    };
  }

  /* ---------- dyrygent: z decybeli robi miary 0..1, ciszę, wejścia i wolną intensywność ----------
     Intensywność = gdzie jest teraz wolna obwiednia (3 s) głośności, środka i góry pasma między
     dnem a szczytem tego utworu, plus gęstość uderzeń. W zmasterowanej muzyce sama głośność stoi
     w miejscu; głośny fragment różni się pełnią pasma (blachy, gęsta faktura) i liczbą uderzeń. */
  function stanDyrygenta(kalibracja) {
    const m = {
      energia: 0, intensywnosc: 0.12, bas: 0, srodek: 0, gora: 0, goraWolna: 0, bpm: 110,
      cisza: true, czasCiszy: 5, nisko: 0, wysoko: 0, wejscie: 0, glosnoscDb: DB_DNO,
      wolne: { bas: 0.3, srodek: 0.3, gora: 0.1 },
    };
    const w = { szybka: DB_DNO, gestosc: 2, skalibrowany: !!kalibracja, grane: 0, licznikCiszy: 0, wSkoku: false,
      minNiedawno: 0.12, dropGotowy: true, ostatnieNisko: -1e9, odstepy: [] };
    const wolne = {};
    CECHY.forEach((c) => { wolne[c] = { moc: 0, db: DB_DNO, dno: kalibracja ? kalibracja[c][0] : 0, szczyt: kalibracja ? kalibracja[c][1] : 0 }; });
    const pasma = { bas: { db: DB_DNO, szczyt: -40 }, srodek: { db: DB_DNO, szczyt: -50 }, gora: { db: DB_DNO, szczyt: -60 } };
    if (kalibracja) Object.keys(pasma).forEach((nazwa, c) => { pasma[nazwa].szczyt = 60 + kalibracja.przesuniecia[c + 1]; });
    return { m, w, wolne, pasma };
  }

  function dyrygentCisza(d, dt) {
    const { m, w, wolne } = d;
    const prog = w.skalibrowany ? Math.max(CISZA_DB_MIN, wolne.e.szczyt - CISZA_POD_SZCZYTEM) : CISZA_DB_MIN;
    m.wejscie = 0;
    if (!m.cisza) {
      w.licznikCiszy = w.szybka < prog ? w.licznikCiszy + dt : 0;
      if (w.licznikCiszy > CISZA_PO) {
        m.cisza = true;
        m.czasCiszy = w.licznikCiszy;
      }
      return;
    }
    m.czasCiszy += dt;
    if (w.szybka > prog + CISZA_HISTEREZA) {
      m.cisza = false;
      w.licznikCiszy = 0;
      if (m.czasCiszy > 0.35) m.wejscie = 0.5 + 0.4 * m.intensywnosc;
    }
  }

  function dyrygentObwiednie(d, p, dt) {
    const { m, w, wolne } = d;
    w.szybka = zbliz(w.szybka, p.glosnosc, p.glosnosc > w.szybka ? 35 : 9, dt);
    m.glosnoscDb = w.szybka;
    const stoi = m.cisza && m.czasCiszy > ZAMROZ_PO;
    const wartosci = { e: p.glosnosc, s: p.srodek, g: p.gora };
    for (const c of CECHY) {
      const f = wolne[c];
      const moc = 10 ** (wartosci[c] / 10);
      if (f.moc === 0 && !m.cisza) f.moc = moc;
      if (!stoi && f.moc > 0) f.moc = zbliz(f.moc, moc, 1 / WOLNA_TAU, dt);
      f.db = dB(f.moc);
    }
    if (!stoi) w.gestosc = zbliz(w.gestosc, ((p.nisko > 0 ? 1 : 0) + (p.wysoko > 0 ? 0.5 : 0)) / dt, 1 / WOLNA_TAU, dt);
    dyrygentZimnyStart(d, dt);
    if (!w.skalibrowany) return;
    for (const c of CECHY) {
      const f = wolne[c];
      f.szczyt = Math.max(f.db, f.szczyt - SZCZYT_ZANIK * dt);
      if (!m.cisza) f.dno = Math.min(f.db, f.dno + DNO_WZROST * dt);
      f.dno = Math.min(f.dno, f.szczyt - ROZPIETOSC[c]);
    }
  }

  // zimny start (mikrofon): po 1,5 s grania zakładamy, że muzyka zaczyna się spokojnie
  function dyrygentZimnyStart(d, dt) {
    const { m, w, wolne } = d;
    if (!w.skalibrowany && !m.cisza && (w.grane += dt) > 1.5) {
      CECHY.forEach((c) => {
        wolne[c].dno = wolne[c].db - 0.15 * ROZPIETOSC[c];
        wolne[c].szczyt = wolne[c].dno + ROZPIETOSC[c];
      });
      w.skalibrowany = true;
    }
  }

  function dyrygentPasma(d, p, dt) {
    const { m, w, wolne, pasma } = d;
    for (const nazwa of ['bas', 'srodek', 'gora']) {
      const b = pasma[nazwa];
      b.db = zbliz(b.db, p[nazwa], p[nazwa] > b.db ? 25 : 8, dt);
      b.szczyt = Math.max(b.db, b.szczyt - 0.15 * dt);
      m[nazwa] = ogranicz((b.db - (b.szczyt - 18)) / 18, 0, 1);
    }
    m.goraWolna = zbliz(m.goraWolna, m.gora, 0.5, dt);
    if (!m.cisza) for (const nazwa of ['bas', 'srodek', 'gora']) m.wolne[nazwa] = zbliz(m.wolne[nazwa], m[nazwa], PASMA_WOLNE, dt);
    const chwilowa = ogranicz((w.szybka - (w.skalibrowany ? wolne.e.szczyt : -20) + 12) / 12, 0, 1);
    m.energia = 0.35 * m.intensywnosc + 0.65 * chwilowa;
  }

  function dyrygentUderzenia(d, p, t) {
    const { m, w } = d;
    m.nisko = m.cisza ? 0 : p.nisko;
    m.wysoko = m.cisza ? 0 : p.wysoko;
    if (m.nisko <= 0) return;
    const odstep = t - w.ostatnieNisko;
    w.ostatnieNisko = t;
    if (odstep < 0.25 || odstep > 1.5) return;
    w.odstepy.push(odstep);
    if (w.odstepy.length > 8) w.odstepy.shift();
    const posortowane = [...w.odstepy].sort((a, b) => a - b);
    let bpm = 60 / posortowane[Math.floor(posortowane.length / 2)];
    while (bpm < 70) bpm *= 2;
    while (bpm > 160) bpm /= 2;
    m.bpm += (bpm - m.bpm) * 0.2;
  }

  function dyrygentIntensywnosc(d, dt) {
    const { m, w, wolne } = d;
    const rel = (c) => ogranicz((wolne[c].db - wolne[c].dno) / (wolne[c].szczyt - wolne[c].dno), 0, 1);
    const gestosc = ogranicz((w.gestosc - GESTOSC[0]) / (GESTOSC[1] - GESTOSC[0]), 0, 1);
    const wagi = WAGI_INTENSYWNOSCI;
    const surowa = w.skalibrowany ? wagi.e * rel('e') + wagi.s * rel('s') + wagi.g * rel('g') + wagi.gestosc * gestosc : 0.12;
    const cel = m.cisza && m.czasCiszy > 2.5 ? 0 : surowa;
    m.intensywnosc = zbliz(m.intensywnosc, cel, cel > m.intensywnosc ? 1.2 : 0.6, dt);
    w.minNiedawno = Math.min(m.intensywnosc, w.minNiedawno + 0.06 * dt);
    if (m.intensywnosc > 0.68 && w.minNiedawno < 0.42 && w.dropGotowy) {
      m.wejscie = 1;   // drop: z cichego w głośne w kilka sekund
      w.dropGotowy = false;
    }
    if (m.intensywnosc < 0.5) w.dropGotowy = true;
    const skok = w.szybka > wolne.e.db + 6;
    if (skok && !w.wSkoku && !m.cisza) m.wejscie = Math.max(m.wejscie, 0.75);
    w.wSkoku = skok || (w.wSkoku && w.szybka > wolne.e.db + 3);
  }

  function utworzDyrygenta(kalibracja) {
    const d = stanDyrygenta(kalibracja);
    return (p, dt, t) => {
      dyrygentObwiednie(d, p, dt);
      dyrygentCisza(d, dt);
      dyrygentPasma(d, p, dt);
      dyrygentUderzenia(d, p, t);
      dyrygentIntensywnosc(d, dt);
      return d.m;
    };
  }

  /* ---------- wahadła ---------- */
  class Wahadlo {
    constructor([rx, ry, rz, amplituda, tlumienie]) {
      this.r = [rx, ry, rz];
      this.cel = [rx, ry, rz];
      this.ampBaz = amplituda;
      this.tlumienie = tlumienie;
      this.faza = [los(0, TAU), los(0, TAU), los(0, TAU)];
      this.amp = 0;
      this.zapas = 0;
    }

    // energia uderzenia trafia do zapasu i jest oddawana stopniowo (bez skoków pióra)
    pobudz(ile) { this.zapas = Math.min(this.ampBaz * 1.2, this.zapas + ile * this.ampBaz); }

    przestroj(rx, ry, rz) { this.cel = [rx * los(0.985, 1.015), ry * los(0.985, 1.015), rz * los(0.985, 1.015)]; }

    krok(dt, wBaz, podtrzymanie, t, idx, swoboda) {
      const km = 1 - Math.exp(-0.4 * dt);   // morfing proporcji: ~3 s
      for (let i = 0; i < 3; i += 1) this.r[i] += (this.cel[i] - this.r[i]) * km;
      const rozstroj = swoboda * 0.18 * Math.sin(t * (0.11 + 0.07 * idx) + idx * 2.1);
      this.faza[0] = (this.faza[0] + wBaz * this.r[0] * (1 + rozstroj) * dt) % TAU;
      this.faza[1] = (this.faza[1] + wBaz * this.r[1] * (1 - rozstroj * 0.7) * dt) % TAU;
      this.faza[2] = (this.faza[2] + wBaz * this.r[2] * (1 + rozstroj * 0.4) * dt) % TAU;
      const cel = this.ampBaz * ogranicz(podtrzymanie, 0, 1);   // zanik do poziomu z muzyki
      this.amp += (cel - this.amp) * (1 - Math.exp(-this.tlumienie * dt));
      const oddaj = this.zapas * Math.min(1, dt * 5);           // ~200 ms
      this.amp = Math.min(this.ampBaz * 1.7, this.amp + oddaj);
      this.zapas -= oddaj;
    }

    dodajDo(p, waga) {
      p[0] += this.amp * Math.sin(this.faza[0]) * waga;
      p[1] += this.amp * Math.cos(this.faza[1]) * waga;
      p[2] += this.amp * Math.sin(this.faza[2]) * waga;
    }
  }

  class Harmonograf {
    constructor(glos) {
      this.def = GLOSY[glos];
      this.ramiona = this.def.ramiona.map((r) => new Wahadlo(r));
      this.wagi = this.ramiona.map((_, i) => (i < this.def.aktywne ? 1 : 0));
      this.aktywneCel = this.def.aktywne;
      this.srodek = new Wahadlo(this.def.srodek);
      this.theta = los(0, TAU);
      this.kierunek = Math.random() < 0.5 ? 1 : -1;
      this.drzenieFaza = 0;
      this.drzenieAmp = 0;
      this.rodzina = this.def.rodziny ? Object.keys(this.def.rodziny)[0] : '';
    }

    // nowa rodzina proporcji (prowadzący, sopran) albo lekkie rozstrojenie (bas, środek)
    przestroj() {
      const rodziny = this.def.rodziny;
      if (rodziny) {
        const nazwy = Object.keys(rodziny).filter((n) => n !== this.rodzina);
        this.rodzina = nazwy[Math.floor(Math.random() * nazwy.length)];
        this.ramiona.forEach((ramie, i) => ramie.przestroj(...rodziny[this.rodzina][i]));
      } else {
        this.ramiona.forEach((ramie) => ramie.przestroj(ramie.cel[0] * los(0.85, 1.18), ramie.cel[1] * los(0.85, 1.18), ramie.cel[2] * los(0.85, 1.18)));
      }
      if (Math.random() < 0.3) this.kierunek *= -1;
    }

    pobudz(sila, m) {
      this.ramiona.forEach((ramie, i) => ramie.pobudz(this.def.stopa[i] * sila + 0.45 * m[this.def.pasma[i][1]] * sila));
      this.srodek.pobudz(this.def.impulsSrodka * sila);
    }

    krok(dt, m, t, naped) {
      const wBaz = (TAU * (m.bpm / 60)) / 8;    // jedno wahnięcie na ~8 uderzeń
      const swoboda = 0.06 + 0.12 * m.wolne.srodek;
      const brama = 0.1 + 0.9 * naped;          // w ciszy wahadła naprawdę gasną
      const kAkt = Math.min(1, dt * 1.2);
      for (let i = 0; i < this.ramiona.length; i += 1) {
        this.wagi[i] += (ogranicz(this.aktywneCel - i, 0, 1) - this.wagi[i]) * kAkt;
        const [podloga, pasmo] = this.def.pasma[i];
        this.ramiona[i].krok(dt, wBaz, (podloga + 0.3 + 0.5 * m.wolne[pasmo]) * brama, t, i, swoboda);
      }
      this.srodek.krok(dt, wBaz * 0.5, (0.3 + 0.5 * m.energia) * brama, t, 3, swoboda * 0.5);
      this.theta += this.kierunek * dt * (0.25 + 0.75 * naped) * (0.08 + 0.4 * m.srodek + 0.3 * m.energia);
      const gora = m.gora * m.gora;              // drżenie pióra od sopranów
      this.drzenieFaza += dt * (14 + 30 * gora);
      this.drzenieAmp += (DRZENIE * gora * brama - this.drzenieAmp) * Math.min(1, dt * 6);
    }

    pioro(p) {
      p[0] = 0;
      p[1] = 0;
      p[2] = 0;
      for (let i = 0; i < this.ramiona.length; i += 1) if (this.wagi[i] > 0.01) this.ramiona[i].dodajDo(p, this.wagi[i]);
      this.srodek.dodajDo(p, 1);
      const f = this.drzenieFaza;
      p[0] += this.drzenieAmp * Math.sin(f);
      p[1] += this.drzenieAmp * Math.cos(f * 1.31);
      p[2] += this.drzenieAmp * Math.sin(f * 0.73);
    }
  }

  /* ---------- ślad: pierścień punktów 3D (+ kopia punktu 0 na końcu, żeby odcinki się domykały) ---------- */
  class Slad {
    constructor(pojemnosc) {
      this.n = pojemnosc;
      this.dane = new Float32Array((pojemnosc + 1) * POLA);
      for (let i = 0; i <= pojemnosc; i += 1) this.dane[i * POLA + 3] = -1e9;
      this.glowa = 0;
      this.przerwa = true;
      this.brudneOd = 0;
      this.brudne = 0;
    }

    zaznaczPrzerwe() { this.przerwa = true; }

    dodaj(x, y, z, t, kolor, grubosc) {
      const i = this.glowa;
      const o = i * POLA;
      const d = this.dane;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = t;
      d[o + 4] = kolor[0]; d[o + 5] = kolor[1]; d[o + 6] = kolor[2];
      d[o + 7] = this.przerwa ? -grubosc : grubosc;   // ujemna grubość = początek nowej kreski
      if (i === 0) d.copyWithin(this.n * POLA, 0, POLA);
      this.przerwa = false;
      if (this.brudne === 0) this.brudneOd = i;
      this.brudne = Math.min(this.n, this.brudne + 1);
      this.glowa = (i + 1) % this.n;
    }

    wyczysc() {
      this.glowa = 0;
      this.brudne = 0;
      this.przerwa = true;
    }
  }

  /* ---------- stan sceny ---------- */
  const ruchMaly = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const slabe = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || Math.min(screen.width, screen.height) < 700;
  const skalaPojemnosci = slabe ? 0.55 : 1;
  const piora = KOLEJNOSC_GLOSOW.map((glos) => ({
    glos, graf: new Harmonograf(glos), slad: new Slad(Math.round(POJEMNOSC[glos] * skalaPojemnosci)),
    waga: glos === 'prowadzacy' ? 1 : 0, poprz: [0, 0, 0], q: [0, 0, 0], grubosc: 1.2, predkoscSr: 1,
    tempoPasma: 0.7, wlaczone: glos === 'prowadzacy', kolor: [1, 1, 1], barwa: [1, 1, 1],
  }));
  const prowadzacy = piora[0];
  const lasery = { lista: [], ostatnia: -1e9, slad: new Slad(POJEMNOSC_LASERY), ile: 0 };
  const rez = {
    naped: 0, impact: 0, cios: 0, ciosCel: 0, sym: 1, lustro: 0, ttl: 9, tempo: 0.6, punktyNaS: 400, kolor: 0,
    rozrost: 0.06, zRozciag: 0.8, sfM: 5, sfMix: 0.1, sfN1: 1, sfN2: 1, wir: 0.05, krzywo: 0.25, krzywoCel: 0.25,
    paleta: 0, dryf: Math.random(), ostatniaZmiana: 0, uderzenia: 0, promien2: 0.25, skala: 1, pamiec: 0,
    martwe: -1e9, ciecie: -1e9, puls: -1e9, pioroWDol: false, ostatniRozpad: -1e9,
    koniec: [0, 0, 0], koniecStart: [0, 0, 0], srodekMasy: [0, 0, 0], kierunek: [1, 0, 0], ziarnoKopii: Math.random(),
  };
  const kam = {
    nr: 0, cur: [...UJECIA[0]], cel: [...UJECIA[0]], yaw: los(0, TAU), roll: 0, znak: 1, znakCel: 1,
    tempo: 1.35, zamach: 0, wir: 0, dryf: los(0, TAU), ostatnie: 0, odUderzen: 0, coIle: 8, dPitch: 0, dRoll: 0,
  };
  const ekran = { w: 1, h: 1, dpr: 1, jakosc: slabe ? 1 : 0 };
  let czas = 0;

  /* ---------- kamera: płynne ujęcia, orbita, cięcia na mocnych wejściach ---------- */
  function ciecieKamery(t) {
    const inne = UJECIA.map((_, i) => i).filter((i) => i !== kam.nr);
    kam.nr = inne[Math.floor(Math.random() * inne.length)];
    kam.cel = [...UJECIA[kam.nr]];
    kam.ostatnie = t;
    kam.odUderzen = 0;
    kam.coIle = [6, 8, 8, 8, 12, 12, 16][Math.floor(Math.random() * 7)];
    if (Math.random() < 0.35) {
      kam.znakCel *= -1;
      kam.tempo = los(1.8, 2.6);
      kam.zamach = los(0.55, 1.05) * kam.znakCel * 0.6;
    } else {
      kam.tempo = los(1, 1.6);
      kam.zamach = 0;
    }
    kam.wir = Math.min(1.2, kam.wir + 0.25);
  }

  function krokKamery(dt, t, m) {
    const spokoj = ruchMaly.matches ? 0.3 : 1;
    if (t - kam.ostatnie > (m.intensywnosc < 0.3 ? 22 : 14)) ciecieKamery(t);
    for (let i = 0; i < 5; i += 1) kam.cur[i] = zbliz(kam.cur[i], kam.cel[i], kam.tempo, dt);
    kam.znak = zbliz(kam.znak, kam.znakCel, 1.8, dt);
    kam.dryf += dt * (0.11 + 0.18 * m.energia);
    kam.dPitch = 0.06 * Math.sin(kam.dryf) + 0.04 * Math.sin(kam.dryf * 0.37 + 1.2);
    kam.dRoll = 0.035 * Math.sin(kam.dryf * 0.71 + 0.4);
    const kierunek = prowadzacy.graf.kierunek * (0.35 + 0.65 * rez.naped);
    const orbita = Math.abs(kam.cur[1]) * kam.znak * (0.35 + 0.65 * m.intensywnosc);
    kam.yaw += dt * spokoj * (kierunek * (orbita * (0.5 + 0.5 * m.srodek + 0.45 * m.energia) + 0.22 * kam.wir) + kam.zamach);
    kam.zamach *= Math.exp(-1.6 * dt);
    kam.wir *= Math.exp(-2.2 * dt);
    kam.roll += dt * spokoj * kam.cur[3] * (1 + 1.2 * m.energia);
  }

  function macierzKamery(t) {
    const pitch = kam.cur[0] + kam.cur[4] * Math.sin(t * 0.23) + kam.dPitch;
    const a = mnoz(obrot('z', kam.roll + kam.dRoll), obrot('x', pitch));
    return mnoz(mnoz(a, obrot('y', kam.yaw)), obrot('z', prowadzacy.graf.theta));
  }

  /* ---------- reżyseria: intensywność prowadzi styl, uderzenia ruszają kształtem ---------- */
  function wymaz(ulamek, t) {
    rez.martwe = Math.max(rez.martwe, rez.ciecie);
    const od = Math.max(rez.martwe, t - rez.ttl);
    rez.ciecie = od + ulamek * (t - od);
    rez.puls = t;
  }

  function zmienFigure(t, sila) {
    piora.forEach((p) => { p.graf.przestroj(); p.slad.zaznaczPrzerwe(); });
    rez.sfM = 3 + Math.floor(Math.random() * 6);
    rez.ostatniaZmiana = t;
    if (sila < 0.5) return;
    ciecieKamery(t);
    if (!ruchMaly.matches) wymaz(0.45, t);
    rez.paleta = (rez.paleta + 1 + Math.floor(Math.random() * (PALETY.length - 1))) % PALETY.length;
    rez.krzywoCel = los(0.04, 0.22);
    if (sila >= 1) {
      rez.impact = 1;
    }
  }

  function styl(m, dt) {
    const I = m.intensywnosc;
    const z = (pole, cel, tempo) => { rez[pole] = zbliz(rez[pole], cel, tempo, dt); };
    z('ttl', TTL[0] - (TTL[0] - TTL[1]) * I, 2);
    z('tempo', (TEMPO[0] + (TEMPO[1] - TEMPO[0]) * I) * (ruchMaly.matches ? 0.6 : 1), 1.5);
    z('sym', Math.min(4, 1 + 2 * gladko(0.42, 0.82, I) + 1.2 * gladko(0.86, 1, I) * (1 + 0.5 * rez.impact)), 0.9);
    z('lustro', gladko(0.8, 0.96, I), 1);
    z('sfMix', PLATKI_MAX * gladko(0.3, 1, I), 1.5);
    z('krzywo', rez.krzywoCel, 0.8);
    z('wir', WIR[0] + WIR[1] * I + rez.krzywo * 0.05, 1);
    z('punktyNaS', PUNKTY_NA_S[0] + (PUNKTY_NA_S[1] - PUNKTY_NA_S[0]) * I, 3);
    z('zRozciag', 0.7 + 0.6 * m.goraWolna + 0.2 * I, 1);
    const rozpad = m.cisza && m.czasCiszy > 2 ? Math.min(0.3, 0.08 * (m.czasCiszy - 2)) : 0;
    z('rozrost', 0.04 + 0.08 * I + rozpad, 1);
    z('pamiec', ruchMaly.matches ? 0 : PAMIEC[0] + PAMIEC[1] * gladko(0.6, 1, I), 3);
    prowadzacy.graf.aktywneCel = ogranicz(1.6 + 3 * I + 0.4 * m.energia, 2, 5);
    rez.impact *= Math.exp(-5.5 * dt);
    rez.ciosCel *= Math.exp(-5 * dt);
  }

  function uderzenia(m, t) {
    const I = m.intensywnosc;
    if (m.nisko > 0) {
      const s = m.nisko;
      rez.uderzenia += 1;
      kam.odUderzen += 1;
      rez.impact = Math.max(rez.impact, (0.45 + 0.45 * s) * (ruchMaly.matches ? 0.35 : 1));
      rez.ciosCel = Math.max(rez.ciosCel, (0.4 + 0.55 * s) * (0.75 + 0.45 * I));
      piora.forEach((p) => { if (p.glos !== 'sopran') p.graf.pobudz(s, m); });
      if (kam.odUderzen >= kam.coIle && t - kam.ostatnie > (I < 0.3 ? 12 : 6)) ciecieKamery(t);
      if (rez.uderzenia % 8 === 0 && I > 0.55 && !ruchMaly.matches) wymaz(0.18 + 0.2 * s, t);
      salwa('nisko', s, t, I);
      if (t - rez.ostatniaZmiana > ZMIANA_FIGURY_MAX) zmienFigure(t, 0.3);
    }
    if (m.wysoko > 0) {
      const s = m.wysoko;
      piora.forEach((p) => { if (p.glos === 'sopran' || p.glos === 'srodek') p.graf.pobudz(0.7 * s, m); });
      prowadzacy.graf.ramiona[2].pobudz(0.3 * s);
      rez.ciosCel = Math.max(rez.ciosCel, 0.25 * s);
      if (s > 0.4) kam.wir = Math.min(1.4, kam.wir + 0.08 + 0.22 * s);
      salwa('wysoko', s, t, I);
    }
    const odZmiany = t - rez.ostatniaZmiana;
    if (m.wejscie >= 1 ? odZmiany > 4 : m.wejscie > 0 && odZmiany > ZMIANA_FIGURY_CO && I > 0.3) zmienFigure(t, m.wejscie);
  }

  function pioroICisza(m, dt, t) {
    const cel = m.cisza ? (m.czasCiszy > PAUZA_KROTKA ? 0 : rez.naped) : 0.55 + 0.25 * m.energia + 0.2 * m.intensywnosc;
    rez.naped = zbliz(rez.naped, cel, cel > rez.naped ? 4 : 0.8, dt);
    if (!m.cisza && !rez.pioroWDol) piora.forEach((p) => p.slad.zaznaczPrzerwe());
    rez.pioroWDol = !m.cisza;
    if (m.cisza && m.czasCiszy > 2.5 && t - rez.ostatniRozpad > 0.6) {   // długa cisza: rzeźba rozpada się w pył
      wymaz(0.16, t);
      rez.ostatniRozpad = t;
    }
  }

  function wagiIKolory(m, dt, t) {
    const I = m.intensywnosc;
    const bogactwo = gladko(0.35, 0.8, I);
    const cele = {
      prowadzacy: Math.min(1, 0.55 + 0.45 * rez.naped),
      bas: (0.06 + 0.86 * m.bas) * rez.naped * bogactwo,
      srodek: (0.06 + 0.86 * m.srodek) * rez.naped * bogactwo,
      sopran: (0.03 + 0.8 * m.gora) * rez.naped * bogactwo * 0.9,
    };
    const zrodla = { prowadzacy: Math.max(m.energia, 0.4), bas: m.bas, srodek: m.srodek, sopran: m.gora };
    const kolorCel = gladko(0.45, 0.85, I);
    rez.kolor = zbliz(rez.kolor, kolorCel, kolorCel > rez.kolor ? 3.5 : 0.7, dt * (ruchMaly.matches ? 0.4 : 1));
    rez.dryf = DRYF_BARWY * Math.sin(t * 0.05);
    const jasnosc = (0.74 + 0.26 * Math.min(1, m.energia + 0.25 * rez.impact)) * (1 + 0.15 * rez.impact);
    piora.forEach((p, i) => {
      const cel = cele[p.glos];
      p.waga = zbliz(p.waga, cel, cel > p.waga ? 4 : 0.9, dt);
      if (p.waga > 0.08 && !p.wlaczone) p.slad.zaznaczPrzerwe();
      p.wlaczone = p.waga > 0.08;
      p.tempoPasma = zbliz(p.tempoPasma, 0.55 + 0.9 * zrodla[p.glos], 2.2, dt);
      const [h, s, l] = PALETY[rez.paleta][i];
      const fala = i === 0 ? 0.02 * Math.sin(t * 0.31) : 0;
      hsl(h + rez.dryf + fala, Math.min(1, s * (0.85 + 0.3 * I)), l, p.barwa);
      const g = jasnosc * (0.45 + 0.55 * p.waga);
      for (let c = 0; c < 3; c += 1) p.kolor[c] = p.barwa[c] * g;
    });
  }

  /* ---------- rysowanie piórami: pod-kroki wahadeł, punkty do śladów ---------- */
  // płatki: gładka odmiana superformuły (ostre wykładniki dawały piłę na kresce)
  function platki(phi, mm) {
    return 1 + 0.5 * Math.cos(mm * phi) + 0.12 * Math.cos(2 * mm * phi + 0.7);
  }

  // organiczne pole przepływu: łamie regularność harmonografu jak wiatr
  function falowanie(p, t, ile) {
    const [x, y, z] = p;
    p[0] += ile * 0.5 * (Math.sin(1.7 * y + 0.9 * z + t * 0.31) + 0.5 * Math.sin(3.1 * z - 1.3 * x + t * 0.17));
    p[1] += ile * 0.5 * (Math.sin(1.9 * z + 1.1 * x + t * 0.23) + 0.5 * Math.sin(2.7 * x - 1.7 * y + t * 0.29));
    p[2] += ile * 0.5 * (Math.sin(1.3 * x + 1.5 * y + t * 0.19) + 0.5 * Math.sin(2.3 * y - 1.1 * z + t * 0.13));
  }

  function punktProwadzacy(t) {
    const p = rez.koniec;
    prowadzacy.graf.pioro(p);
    if (rez.sfMix > 0.02) {
      const f = 1 + rez.sfMix * (platki(Math.atan2(p[1], p[0]), rez.sfM) - 1);
      p[0] *= f;
      p[1] *= f;
    }
    falowanie(p, t, rez.wir);
    const puch = 1 + 0.22 * rez.cios;   // uderzenie: krótkie napuchnięcie rzeźby
    p[0] *= puch;
    p[1] *= puch;
    p[2] *= puch * (1 + 0.1 * rez.cios);
  }

  function dodajPunkt(p, tk, subDt, t) {
    const q = p.q;
    if (p === prowadzacy) {
      q[0] = rez.koniec[0]; q[1] = rez.koniec[1]; q[2] = rez.koniec[2];
    } else {
      p.graf.pioro(q);
      const o = p.graf.def.orbita;
      for (let c = 0; c < 3; c += 1) q[c] = rez.koniec[c] * (1 - o) + q[c] * o;
      falowanie(q, t * (1 + 0.2 * p.graf.def.tempo), rez.wir * 0.7);
      if (p.glos === 'bas') { q[0] *= 1 + 0.15 * rez.cios; q[1] *= 1 + 0.15 * rez.cios; }
    }
    const predkosc = Math.hypot(q[0] - p.poprz[0], q[1] - p.poprz[1], q[2] - p.poprz[2]) / Math.max(1e-5, subDt);
    p.poprz[0] = q[0]; p.poprz[1] = q[1]; p.poprz[2] = q[2];
    p.predkoscSr += (predkosc - p.predkoscSr) * 0.02;
    const wzgl = predkosc / Math.max(1e-6, p.predkoscSr);   // kaligrafia: wolno = grubo
    const mnoznik = p.glos === 'sopran' ? 0.85 : p === prowadzacy ? 1 : 1.05;
    const cel = ogranicz(1.05 / Math.max(0.5, wzgl), 0.55, 2.2) * mnoznik * (1 + 0.35 * rez.impact + 0.25 * rez.cios);
    p.grubosc += (cel - p.grubosc) * 0.18;
    p.slad.dodaj(q[0], q[1], q[2], tk, p.kolor, p.grubosc);
  }

  function rysujPiorami(m, dt, t) {
    const jakosc = POZIOMY_JAKOSCI[ekran.jakosc].punkty * (slabe ? 0.6 : 1);
    const ile = ogranicz(Math.round(rez.punktyNaS * jakosc * dt), 1, MAX_KROKOW);
    const subDt = (dt * rez.tempo * (0.75 + 0.35 * m.energia)) / ile;
    rez.koniecStart = [...rez.koniec];
    for (let k = 0; k < ile; k += 1) {
      for (const p of piora) if (p.waga > 0.05) p.graf.krok(subDt * p.graf.def.tempo * p.tempoPasma, m, t, rez.naped);
      if (!rez.pioroWDol) continue;
      const tk = t - dt + (dt * (k + 1)) / ile;
      rez.cios = zbliz(rez.cios, rez.ciosCel, CIOS_NARASTANIE, dt / ile);   // cios narasta płynnie, bez skoku kreski
      punktProwadzacy(tk);
      const c = rez.srodekMasy;
      for (let i = 0; i < 3; i += 1) c[i] += (rez.koniec[i] - c[i]) * Math.min(1, subDt * SRODEK_MASY);
      const r2 = (rez.koniec[0] - c[0]) ** 2 + (rez.koniec[1] - c[1]) ** 2 + (rez.koniec[2] - c[2]) ** 2;
      rez.promien2 += (r2 - rez.promien2) * Math.min(1, subDt * 0.6);
      for (const p of piora) if (p.waga >= 0.06) dodajPunkt(p, tk, subDt, tk);
    }
    const d = rez.koniec.map((v, c) => v - rez.koniecStart[c]);   // kierunek lotu wahadła
    const dl = Math.hypot(...d);
    if (dl > 1e-4) {
      const k = rez.kierunek.map((v, c) => v * 0.6 + (d[c] / dl) * 0.4);
      const kl = Math.hypot(...k) || 1;
      rez.kierunek = k.map((v) => v / kl);
    }
  }

  /* ---------- lasery: salwy promieni z końcówki pióra wzdłuż jego lotu (ozdobnik, tylko czasem) ---------- */
  function promienie(n, r0, dl, szer, pred, os, rozrzut) {
    return Array.from({ length: n }, () => {
      let v = [los(-1, 1), los(-1, 1), los(-1, 1)];
      v = v.map((c, i) => os[i] + c * rozrzut);
      const d = Math.hypot(...v) || 1;
      return { kier: v.map((c) => c / d), r0: r0 * los(0.7, 1.3), dl: los(...dl), szer: los(...szer), pred: los(...pred), koniec: los(0.45, 1) };
    });
  }

  function salwa(rodzaj, sila, t, I) {
    if (ruchMaly.matches || t - lasery.ostatnia < 0.22) return;
    const nisko = rodzaj === 'nisko';
    if (Math.random() > (nisko ? 0.6 : 0.5) * gladko(0.3, 0.8, I)) return;
    const zKonca = Math.random() < (nisko ? 0.45 : 0.6);
    const org = zKonca ? [...rez.koniec] : [0, 0, 0];
    const r0 = zKonca ? 0.05 : nisko ? 0.22 : 0.4;
    const pioro = piora[nisko ? 1 : 2];
    lasery.lista.push({
      t0: t, zycie: nisko ? 0.5 : 0.55, sila, org, kolor: pioro.barwa.map((c) => c * 1.5),
      promienie: nisko ? promienie(2 + Math.floor(Math.random() * 3), r0, [0.18, 0.45], [0.9, 1.5], [0.5, 1.4], rez.kierunek, 0.3)
        : promienie(2 + Math.floor(Math.random() * 2), r0, [0.3, 0.8], [0.7, 1.1], [0.8, 2.4], rez.kierunek, 0.55),
    });
    lasery.ostatnia = t;
    if (lasery.lista.length > 24) lasery.lista.shift();
  }

  function zbudujLasery(t) {
    const s = lasery.slad;
    s.wyczysc();
    lasery.lista = lasery.lista.filter((p) => t - p.t0 < p.zycie);
    const kolor = [0, 0, 0];
    for (const p of lasery.lista) {
      const u = (t - p.t0) / p.zycie;
      const amp = 0.45 + 0.55 * p.sila;
      for (const r of p.promienie) {
        const ur = u / r.koniec;
        if (ur >= 1 || s.glowa > s.n - 3) continue;
        const zgas = (1 - ur) ** 1.4;
        const wew = r.r0 + r.pred * ur;
        const dl = r.dl * amp * (1 - 0.35 * ur);
        for (let c = 0; c < 3; c += 1) kolor[c] = p.kolor[c] * zgas;
        const a = r.kier.map((v, c) => p.org[c] + v * wew);
        s.dodaj(a[0], a[1], a[2], t, kolor, r.szer);
        s.przerwa = true;
        s.dodaj(a[0] + r.kier[0] * dl, a[1] + r.kier[1] * dl, a[2] + r.kier[2] * dl, t, kolor, r.szer * (1 - 0.4 * ur));
        s.przerwa = true;
      }
    }
    // pierwszy punkt każdej pary jest „przerwą”, drugi kończy widoczny odcinek
    for (let i = 0; i < s.glowa; i += 2) {
      s.dane[i * POLA + 7] = -Math.abs(s.dane[i * POLA + 7]);
      s.dane[(i + 1) * POLA + 7] = Math.abs(s.dane[(i + 1) * POLA + 7]);
    }
    lasery.ile = s.glowa;
    s.brudneOd = 0;
    s.brudne = s.glowa;
  }

  /* ---------- kadr: rzeźba wypełnia ekran; wolne dopasowanie skali do promienia rysunku ---------- */
  function kadr(dt, m) {
    const { w, h } = ekran;
    const krotszy = Math.min(w, h);
    const promien = Math.sqrt(Math.max(0.02, rez.promien2));
    const cel = (KADR * krotszy * (0.95 + 0.15 * m.intensywnosc)) / Math.max(0.18, promien);
    rez.skala = rez.skala > 1 ? zbliz(rez.skala, cel, 0.5, dt) : cel;
    const s = rez.skala * ogranicz(kam.cur[2], 0.8, 1.25) * (1 + 0.03 * rez.impact) * (0.95 + 0.07 * m.energia);
    const rozciag = Math.min(1.35, (Math.max(w, h) / krotszy) ** 0.4);
    return {
      skala: [s * (w >= h ? rozciag : 1), s * (h > w ? rozciag : 1)],
      srodek: [w * 0.5, h * 0.46],
    };
  }

  // kopie symetrii (ułamkowa liczba: nowa kopia wyłania się płynnie) i lustro
  function kopie(kamera, ileMax, lustro) {
    const wynik = [];
    const sym = Math.min(ileMax, rez.sym);
    const ile = Math.max(1, Math.ceil(sym - 1e-3));
    const znaki = lustro && rez.lustro > 0.02 ? [1, -1] : [1];
    const wspolna = 1 / (1 + KOPIE_PRZYGASZENIE * (ile * znaki.length - 1));   // gęsto, ale bez przepału
    for (const znak of znaki) {
      for (let k = 0; k < ile; k += 1) {
        let kat = (k * TAU) / Math.max(1, sym);
        let skala = 1;
        if (k > 0) {   // złamana symetria: każda kopia lekko skręcona i przeskalowana
          kat += rez.krzywo * 0.28 * Math.sin(k * 2.399 + rez.ziarnoKopii * TAU);
          skala = 1 + rez.krzywo * 0.09 * Math.sin(k * 1.711 + rez.ziarnoKopii * 9);
        }
        const ulamek = k === ile - 1 && ile > 1 ? Math.min(1, sym - (ile - 1)) : 1;
        const jasnosc = ulamek * (znak < 0 ? rez.lustro : 1) * wspolna;
        if (jasnosc > 0.03) wynik.push({ mac: mnoz(kamera, obrot('z', kat), skala), znak: [znak, 1, rez.zRozciag], jasnosc });
      }
    }
    return wynik;
  }

  // wszystko, czego potrzebuje render w tej klatce
  function klatkaDoRysowania(m, dt) {
    const kamera = macierzKamery(czas);
    const { skala, srodek } = kadr(dt, m);
    const I = m.intensywnosc;
    const zwykle = [{ mac: kamera, znak: [1, 1, rez.zRozciag], jasnosc: 1 }];
    return {
      teraz: czas, kolor: rez.kolor, rozrost: rez.rozrost, zanik: ZANIK_TUSZU[0] + (ZANIK_TUSZU[1] - ZANIK_TUSZU[0]) * I, skala, srodek, przesun: rez.srodekMasy, ciecie: [rez.martwe, rez.ciecie, rez.puls],
      grubosc: GRUBOSC[0] + (GRUBOSC[1] - GRUBOSC[0]) * I + 0.3 * rez.impact,
      warstwy: piora.filter((p) => p.waga > 0.02 || p.wlaczone).map((p) => ({
        slad: p.slad, ttl: p === prowadzacy ? rez.ttl : rez.ttl * 0.7,
        jasnosc: p === prowadzacy ? 1 : Math.min(0.85, 0.28 + 0.57 * p.waga),
        kopie: p === prowadzacy ? kopie(kamera, 5, true) : I > 0.85 ? kopie(kamera, 2, false) : zwykle,
      })),
      lasery: { slad: lasery.slad, ile: lasery.ile, mac: kamera },
      pamiec: rez.pamiec ** (dt * 60),
      blask: BLASK[0] + BLASK[1] * Math.min(1, (0.2 + 0.8 * I) * (1 + 1.5 * rez.impact)),
      halo: HALO[0] + HALO[1] * Math.min(1, m.bas * I * 1.4 + 0.3 * rez.impact),
    };
  }

  /* ---------- obraz: WebGL2 ---------- */
  // odcinek śladu = instancja: punkty i oraz i+1, czworokąt rozpięty w pikselach ekranu
  const SZ_KRESKA_V = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aRog;
layout(location = 1) in vec4 aA;
layout(location = 2) in vec4 aAk;
layout(location = 3) in vec4 aB;
layout(location = 4) in vec4 aBk;
uniform mat3 uMac;
uniform vec3 uZnak, uCiecie, uPrzesun;
uniform vec2 uSkala, uSrodek, uEkran;
uniform float uTeraz, uTtl, uWykladnik, uRozrost, uDpr, uGrubosc, uJasnosc, uKolor, uNatychmiast;
out vec3 vKolor;
out vec2 vPoprzek;
const float FOV = ${FOV.toFixed(2)};
vec3 rzut(vec3 p, float wiek) {
  p = (p - uPrzesun) * (1.0 + uRozrost * pow(clamp(wiek / uTtl, 0.0, 1.0), 0.8));
  vec3 q = uMac * (p * uZnak);
  float s = FOV / max(FOV + q.z, 0.9);
  return vec3(uSrodek + q.xy * s * uSkala, s);
}
void main() {
  bool natychmiast = uNatychmiast > 0.5;
  float wiekA = natychmiast ? 0.0 : uTeraz - aA.w;
  float wiekB = natychmiast ? 0.0 : uTeraz - aB.w;
  bool zywy = aBk.w > 0.0 && aB.w >= aA.w && aA.w > uCiecie.x && wiekA < uTtl && wiekB > -0.01;
  if (!zywy) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vKolor = vec3(0.0); vPoprzek = vec2(0.0); return; }
  vec3 pa = rzut(aA.xyz, wiekA);
  vec3 pb = rzut(aB.xyz, wiekB);
  vec2 d = pb.xy - pa.xy;
  float dl = length(d);
  vec2 kier = dl > 1e-4 ? d / dl : vec2(1.0, 0.0);
  float zgas = natychmiast ? 1.0 : pow(clamp(1.0 - wiekB / uTtl, 0.0, 1.0), uWykladnik);
  float szer = uGrubosc * aBk.w * (0.45 + 0.55 * zgas) * uDpr;
  float pol = max(szer, 1.0) * 0.5;
  float poprzek = aRog.y * (pol + 1.0);
  vec2 p = mix(pa.xy, pb.xy, aRog.x) + vec2(-kier.y, kier.x) * poprzek;
  float glebia = 0.4 + 0.6 * clamp((mix(pa.z, pb.z, aRog.x) - 0.65) / 1.35, 0.0, 1.0);
  float rdzen = natychmiast ? 0.0 : 1.0 - smoothstep(0.0, 0.35, wiekB);
  vec3 k = aBk.rgb;
  k = mix(vec3(max(k.r, max(k.g, k.b))), k, uKolor);
  k = mix(k, vec3(1.0), rdzen * 0.5) * (1.0 + 0.6 * rdzen);
  float puls = aA.w < uCiecie.y ? clamp(1.0 - (uTeraz - uCiecie.z) / 0.25, 0.0, 1.0) : 1.0;
  vKolor = k * zgas * glebia * min(szer, 1.0) * uJasnosc * puls;
  vPoprzek = vec2(poprzek, pol);
  gl_Position = vec4(p.x / uEkran.x * 2.0 - 1.0, 1.0 - p.y / uEkran.y * 2.0, 0.0, 1.0);
}`;
  const SZ_KRESKA_F = `#version 300 es
precision highp float;
in vec3 vKolor;
in vec2 vPoprzek;
out vec4 wynik;
void main() { wynik = vec4(vKolor * clamp(vPoprzek.y + 0.5 - abs(vPoprzek.x), 0.0, 1.0), 1.0); }`;
  const SZ_PELNY_V = `#version 300 es
out vec2 vUv;
void main() {
  vUv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}`;
  const naglowekF = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 wynik;
uniform sampler2D uTex;
`;
  // pamięć klatki (ping-pong): poprzedni obraz przygaszony, nowe kreski dochodzą addytywnie
  const SZ_ZANIK_F = `${naglowekF}uniform float uZanik;
void main() { wynik = texture(uTex, vUv) * uZanik; }`;
  const SZ_JASNE_F = `${naglowekF}uniform vec2 uTexel;
uniform float uProg;
void main() {
  vec3 c = texture(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture(uTex, vUv + uTexel * vec2(1.0, -1.0)).rgb
    + texture(uTex, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture(uTex, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  wynik = vec4(max(c * 0.25 - uProg, 0.0), 1.0);
}`;
  const SZ_ROZMYCIE_F = `${naglowekF}uniform vec2 uKierunek;
void main() {
  vec3 c = texture(uTex, vUv).rgb * 0.2270270;
  c += (texture(uTex, vUv + uKierunek * 1.3846154).rgb + texture(uTex, vUv - uKierunek * 1.3846154).rgb) * 0.3162162;
  c += (texture(uTex, vUv + uKierunek * 3.2307692).rgb + texture(uTex, vUv - uKierunek * 3.2307692).rgb) * 0.0702703;
  wynik = vec4(c, 1.0);
}`;
  const SZ_SKLAD_F = `${naglowekF}uniform sampler2D uBlask, uHalo;
uniform float uBlaskK, uHaloK, uHdr;
void main() {
  vec3 c = texture(uTex, vUv).rgb + texture(uBlask, vUv).rgb * uBlaskK + texture(uHalo, vUv).rgb * uHaloK;
  c = uHdr > 0.5 ? 1.0 - exp(-c * 1.6) : clamp(c, 0.0, 1.0);
  float szum = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  wynik = vec4(mix(vec3(0.0196), vec3(1.0), c) + szum / 255.0, 1.0);
}`;

  function kompiluj(gl, zrodloV, zrodloF) {
    const program = gl.createProgram();
    for (const [typ, zrodlo] of [[gl.VERTEX_SHADER, zrodloV], [gl.FRAGMENT_SHADER, zrodloF]]) {
      const s = gl.createShader(typ);
      gl.shaderSource(s, zrodlo);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i += 1) {
      const info = gl.getActiveUniform(program, i);
      u[info.name] = gl.getUniformLocation(program, info.name);
    }
    return { program, u };
  }

  function utworzCel(gl, w, h, hdr) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 1);
    return ok ? { tex, fbo, w, h } : null;
  }

  function utworzWarstwe(gl, slad, rogi) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, rogi);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const bufor = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufor);
    gl.bufferData(gl.ARRAY_BUFFER, slad.dane, gl.DYNAMIC_DRAW);
    const krok = POLA * 4;
    [[1, 0], [2, 16], [3, krok], [4, krok + 16]].forEach(([miejsce, przesuniecie]) => {
      gl.enableVertexAttribArray(miejsce);
      gl.vertexAttribPointer(miejsce, 4, gl.FLOAT, false, krok, przesuniecie);
      gl.vertexAttribDivisor(miejsce, 1);
    });
    gl.bindVertexArray(null);
    slad.brudne = 0;
    return { vao, bufor };
  }

  // na kartę idą tylko nowe punkty (najwyżej dwa kawałki pierścienia + kopia punktu 0)
  function wyslij(gl, warstwa, slad) {
    if (slad.brudne === 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, warstwa.bufor);
    const { n, dane, brudneOd: od, brudne: ile } = slad;
    if (ile >= n) {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dane);
    } else {
      const pierwsze = Math.min(ile, n - od);
      gl.bufferSubData(gl.ARRAY_BUFFER, od * POLA * 4, dane, od * POLA, pierwsze * POLA);
      if (ile > pierwsze) gl.bufferSubData(gl.ARRAY_BUFFER, 0, dane, 0, (ile - pierwsze) * POLA);
      if (od === 0 || od + ile > n) gl.bufferSubData(gl.ARRAY_BUFFER, n * POLA * 4, dane, n * POLA, POLA);
    }
    slad.brudne = 0;
  }

  // stan obrazu GL: programy, bufory śladów, cele (pamięć klatki ping-pong, poświata w 1/4 i 1/8)
  function przygotujGL(gl) {
    const rogi = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, rogi);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    return {
      gl,
      hdr: !!gl.getExtension('EXT_color_buffer_float'),
      programy: {
        kreska: kompiluj(gl, SZ_KRESKA_V, SZ_KRESKA_F), zanik: kompiluj(gl, SZ_PELNY_V, SZ_ZANIK_F),
        jasne: kompiluj(gl, SZ_PELNY_V, SZ_JASNE_F), rozmycie: kompiluj(gl, SZ_PELNY_V, SZ_ROZMYCIE_F),
        sklad: kompiluj(gl, SZ_PELNY_V, SZ_SKLAD_F),
      },
      zasoby: new Map([...piora.map((p) => p.slad), lasery.slad].map((s) => [s, utworzWarstwe(gl, s, rogi)])),
      pustyVao: gl.createVertexArray(),
      cele: null,
      biezaca: 0,
    };
  }

  // cel rysowania; gdy karta nie umie HDR (half float), schodzimy na RGBA8
  function celGL(r, w, h) {
    let c = utworzCel(r.gl, w, h, r.hdr);
    if (!c && r.hdr) {
      r.hdr = false;
      c = utworzCel(r.gl, w, h, false);
    }
    return c;
  }

  function rozmiarGL(r, w, h) {
    const { gl } = r;
    if (r.cele) Object.values(r.cele).flat().forEach((c) => { gl.deleteTexture(c.tex); gl.deleteFramebuffer(c.fbo); });
    const cw = Math.max(1, Math.ceil(w / 4));
    const ch = Math.max(1, Math.ceil(h / 4));
    const ow = Math.ceil(cw / 2);
    const oh = Math.ceil(ch / 2);
    r.cele = {
      pamiec: [celGL(r, w, h), celGL(r, w, h)],
      cwierc: [celGL(r, cw, ch), celGL(r, cw, ch)],
      osma: [celGL(r, ow, oh), celGL(r, ow, oh)],
    };
    r.cele.pamiec.forEach((c) => { gl.bindFramebuffer(gl.FRAMEBUFFER, c.fbo); gl.clear(gl.COLOR_BUFFER_BIT); });
  }

  // jeden przebieg pełnoekranowy: tekstury, liczby i pary liczb jako uniformy
  function przebiegGL(r, p, docelowy, wartosci) {
    const { gl } = r;
    gl.bindFramebuffer(gl.FRAMEBUFFER, docelowy ? docelowy.fbo : null);
    gl.viewport(0, 0, docelowy ? docelowy.w : ekran.w, docelowy ? docelowy.h : ekran.h);
    gl.useProgram(p.program);
    let jednostka = 0;
    for (const [nazwa, v] of Object.entries(wartosci)) {
      const miejsce = p.u[nazwa];
      if (miejsce === undefined) continue;
      if (v instanceof WebGLTexture) {
        gl.activeTexture(gl.TEXTURE0 + jednostka);
        gl.bindTexture(gl.TEXTURE_2D, v);
        gl.uniform1i(miejsce, jednostka);
        jednostka += 1;
      } else if (Array.isArray(v)) gl.uniform2f(miejsce, v[0], v[1]);
      else gl.uniform1f(miejsce, v);
    }
    gl.bindVertexArray(r.pustyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function uniformyKresek(gl, u, k) {
    gl.uniform2f(u.uEkran, ekran.w, ekran.h);
    gl.uniform2f(u.uSkala, k.skala[0], k.skala[1]);
    gl.uniform2f(u.uSrodek, k.srodek[0], k.srodek[1]);
    gl.uniform3f(u.uCiecie, k.ciecie[0], k.ciecie[1], k.ciecie[2]);
    gl.uniform3f(u.uPrzesun, k.przesun[0], k.przesun[1], k.przesun[2]);
    gl.uniform1f(u.uTeraz, k.teraz);
    gl.uniform1f(u.uDpr, ekran.dpr);
    gl.uniform1f(u.uKolor, k.kolor);
    gl.uniform1f(u.uNatychmiast, 0);
    gl.uniform1f(u.uRozrost, k.rozrost);
    gl.uniform1f(u.uWykladnik, k.zanik);
    gl.uniform1f(u.uGrubosc, k.grubosc);
  }

  // ślady piór: ten sam bufor rysowany raz na każdą kopię symetrii (obrót w macierzy)
  function kreskiGL(r, k) {
    const { gl } = r;
    const { u, program } = r.programy.kreska;
    gl.useProgram(program);
    uniformyKresek(gl, u, k);
    for (const warstwa of k.warstwy) {
      gl.bindVertexArray(r.zasoby.get(warstwa.slad).vao);
      gl.uniform1f(u.uTtl, warstwa.ttl);
      for (const kopia of warstwa.kopie) {
        gl.uniformMatrix3fv(u.uMac, true, kopia.mac);
        gl.uniform3f(u.uZnak, kopia.znak[0], kopia.znak[1], kopia.znak[2]);
        gl.uniform1f(u.uJasnosc, warstwa.jasnosc * kopia.jasnosc);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, warstwa.slad.n);
      }
    }
    if (k.lasery.ile >= 2) laseryGL(r, k);
  }

  function laseryGL(r, k) {
    const { gl } = r;
    const { u } = r.programy.kreska;
    gl.bindVertexArray(r.zasoby.get(k.lasery.slad).vao);
    gl.uniformMatrix3fv(u.uMac, true, k.lasery.mac);
    gl.uniform3f(u.uZnak, 1, 1, 1);
    gl.uniform1f(u.uNatychmiast, 1);
    gl.uniform1f(u.uRozrost, 0);
    gl.uniform1f(u.uGrubosc, 1);
    gl.uniform1f(u.uJasnosc, 1);
    gl.uniform1f(u.uTtl, 1e6);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k.lasery.ile - 1);
  }

  // poświata dwuskalowa z progiem: ciasna (1/4) i szerokie halo (1/8), potem skład na ekran
  function poswiataGL(r, teraz, k) {
    const { programy: p, cele: { cwierc, osma } } = r;
    przebiegGL(r, p.jasne, cwierc[0], { uTex: teraz.tex, uTexel: [1 / teraz.w, 1 / teraz.h], uProg: 0.05 });
    przebiegGL(r, p.rozmycie, cwierc[1], { uTex: cwierc[0].tex, uKierunek: [1 / cwierc[0].w, 0] });
    przebiegGL(r, p.rozmycie, cwierc[0], { uTex: cwierc[1].tex, uKierunek: [0, 1 / cwierc[0].h] });
    przebiegGL(r, p.jasne, osma[0], { uTex: cwierc[0].tex, uTexel: [1 / cwierc[0].w, 1 / cwierc[0].h], uProg: 0 });
    przebiegGL(r, p.rozmycie, osma[1], { uTex: osma[0].tex, uKierunek: [1 / osma[0].w, 0] });
    przebiegGL(r, p.rozmycie, osma[0], { uTex: osma[1].tex, uKierunek: [0, 1 / osma[0].h] });
    przebiegGL(r, p.sklad, null, {
      uTex: teraz.tex, uBlask: cwierc[0].tex, uHalo: osma[0].tex, uBlaskK: k.blask, uHaloK: k.halo, uHdr: r.hdr ? 1 : 0,
    });
  }

  function rysujGL(r, k) {
    const { gl } = r;
    r.zasoby.forEach((warstwa, slad) => wyslij(gl, warstwa, slad));
    const poprzednia = r.cele.pamiec[r.biezaca];
    const teraz = r.cele.pamiec[1 - r.biezaca];
    gl.disable(gl.BLEND);
    if (k.pamiec > 0.01) {
      przebiegGL(r, r.programy.zanik, teraz, { uTex: poprzednia.tex, uZanik: k.pamiec });
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, teraz.fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, teraz.fbo);
    gl.viewport(0, 0, ekran.w, ekran.h);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    kreskiGL(r, k);
    gl.disable(gl.BLEND);
    poswiataGL(r, teraz, k);
    r.biezaca = 1 - r.biezaca;
  }

  function utworzRenderGL() {
    const gl = plotno.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const r = przygotujGL(gl);
    return {
      get nazwa() { return r.hdr ? 'webgl2-hdr' : 'webgl2'; },
      rozmiar: (w, h) => rozmiarGL(r, w, h),
      rysuj: (k) => rysujGL(r, k),
    };
  }

  /* ---------- obraz zapasowy: Canvas 2D (bez WebGL2), prostszy: mniej punktów, bez poświaty ---------- */
  function rzut2D(xy, kopia, d, o, k, wzgl) {
    const r = 1 + k.rozrost * wzgl ** 0.8;
    const x = (d[o] - k.przesun[0]) * r * kopia.znak[0];
    const y = (d[o + 1] - k.przesun[1]) * r;
    const z = (d[o + 2] - k.przesun[2]) * r * kopia.znak[2];
    const m = kopia.mac;
    const qz = m[6] * x + m[7] * y + m[8] * z;
    const s = FOV / Math.max(FOV + qz, 0.9);
    xy[0] = k.srodek[0] + (m[0] * x + m[1] * y + m[2] * z) * s * k.skala[0];
    xy[1] = k.srodek[1] + (m[3] * x + m[4] * y + m[5] * z) * s * k.skala[1];
  }

  function obrys2D(s2d, k, d, o, zgas, jasnosc) {
    const { ctx, kol } = s2d;
    const szary = Math.max(d[o + 4], d[o + 5], d[o + 6]);
    for (let c = 0; c < 3; c += 1) kol[c] = Math.round(255 * Math.min(1, szary + (d[o + 4 + c] - szary) * k.kolor));
    ctx.strokeStyle = `rgba(${kol[0]},${kol[1]},${kol[2]},${(zgas * jasnosc).toFixed(3)})`;
    ctx.stroke();
  }

  // ślad jako łamana; co 12 punktów nowy kolor i przezroczystość (tusz gaśnie z wiekiem)
  function rysujSlad2D(s2d, k, warstwa, kopia) {
    const { ctx, xy } = s2d;
    const { slad } = warstwa;
    const d = slad.dane;
    const krok = Math.max(1, Math.floor(slad.n / PUNKTY_2D));
    let wDol = false;
    let przerwa = false;
    let licznik = 0;
    ctx.lineWidth = Math.max(1, k.grubosc * ekran.dpr);
    ctx.beginPath();
    for (let j = 0; j < slad.n; j += 1) {
      const o = ((slad.glowa + j) % slad.n) * POLA;
      const wiek = k.teraz - d[o + 3];
      if (wiek > warstwa.ttl || d[o + 3] < k.ciecie[0]) { wDol = false; continue; }
      if (d[o + 7] < 0) przerwa = true;   // przerwy nie wolno przeskoczyć przy przerzedzaniu
      if (j % krok !== 0 && !przerwa) continue;
      rzut2D(xy, kopia, d, o, k, wiek / warstwa.ttl);
      if (!wDol || przerwa) ctx.moveTo(xy[0], xy[1]); else ctx.lineTo(xy[0], xy[1]);
      wDol = true;
      przerwa = false;
      licznik += 1;
      if (licznik % 12 === 0) {
        obrys2D(s2d, k, d, o, (1 - wiek / warstwa.ttl) ** k.zanik, warstwa.jasnosc * kopia.jasnosc);
        ctx.beginPath();
        ctx.moveTo(xy[0], xy[1]);
      }
    }
  }

  function utworzRender2D() {
    const s2d = { ctx: plotno.getContext('2d'), xy: [0, 0], kol: [0, 0, 0] };
    return {
      nazwa: '2d',
      rozmiar() {},
      rysuj(k) {
        const { ctx } = s2d;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#050505';
        ctx.fillRect(0, 0, ekran.w, ekran.h);
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        k.warstwy.forEach((warstwa) => warstwa.kopie.slice(0, 2).forEach((kopia) => rysujSlad2D(s2d, k, warstwa, kopia)));
      },
    };
  }

  function utworzRender() {
    try {
      const r = utworzRenderGL();
      if (r) return r;
    } catch (blad) {
      console.warn('webgl2 nie ruszył, rysuję w canvas 2d:', blad && blad.message);
      const nowe = plotno.cloneNode(false);   // płótno z kontekstem webgl nie da już kontekstu 2d
      plotno.replaceWith(nowe);
      plotno = nowe;
    }
    return utworzRender2D();
  }

  /* ---------- pętla, pomiar, jakość ---------- */
  const pomiar = { ms: 0, msMax: 0, odstep: 16.7, wolne: 0, odJakosci: 0, klatki: 0, probki: new Float32Array(600) };
  let dyrygent = null;
  let sluch = null;
  let tryb = 'demo';
  let sluchDemo = null;
  let czasDemo = 0;
  let render = null;
  let ostatniCzas = -1;
  let rafId = 0;
  let widoczne = true;
  let ostatniStan = null;
  let ostatniaKlatka = null;
  let strumien = null;
  let kontekstAudio = null;

  function krokSymulacji(dt) {
    czas += dt;
    let probka;
    if (tryb === 'mikrofon' && sluch) probka = sluch(czas);
    else {
      czasDemo += dt;
      probka = sluchDemo(czasDemo);
    }
    const m = dyrygent(probka, dt, czas);
    styl(m, dt);
    pioroICisza(m, dt, czas);
    uderzenia(m, czas);
    wagiIKolory(m, dt, czas);
    krokKamery(dt, czas, m);
    rysujPiorami(m, dt, czas);
    zbudujLasery(czas);
    ostatniStan = m;
    return m;
  }

  function dopasujRozmiar() {
    const dpr = Math.min(DPR_MAX, window.devicePixelRatio || 1) * POZIOMY_JAKOSCI[ekran.jakosc].dpr;
    const w = Math.max(1, Math.round(plotno.clientWidth * dpr));
    const h = Math.max(1, Math.round(plotno.clientHeight * dpr));
    if (w === ekran.w && h === ekran.h && dpr === ekran.dpr) return;
    Object.assign(ekran, { w, h, dpr });
    plotno.width = w;
    plotno.height = h;
    render.rozmiar(w, h);
  }

  function zmierz(ms, dt) {
    pomiar.ms += (ms - pomiar.ms) * 0.05;
    pomiar.msMax = Math.max(pomiar.msMax * 0.995, ms);
    pomiar.odstep += (dt * 1000 - pomiar.odstep) * 0.05;
    pomiar.probki[pomiar.klatki % pomiar.probki.length] = ms;
    pomiar.klatki += 1;
    pomiar.wolne = pomiar.odstep > 24 ? pomiar.wolne + dt : 0;
    pomiar.odJakosci += dt;
    if (pomiar.wolne > 2.5 && pomiar.odJakosci > 4 && ekran.jakosc < POZIOMY_JAKOSCI.length - 1) {
      ekran.jakosc += 1;   // słabe urządzenie: mniej pikseli i kresek
      pomiar.odJakosci = 0;
      pomiar.wolne = 0;
    }
  }

  function klatka(terazMs) {
    rafId = 0;
    if (!widoczne || document.hidden) return;
    rafId = window.requestAnimationFrame(klatka);
    const t = terazMs / 1000;
    const dt = ostatniCzas < 0 ? 1 / 60 : ogranicz(t - ostatniCzas, 0.001, 1 / 20);
    ostatniCzas = t;
    const start = performance.now();
    dopasujRozmiar();
    const m = krokSymulacji(dt);
    ostatniaKlatka = klatkaDoRysowania(m, dt);
    render.rysuj(ostatniaKlatka);
    zmierz(performance.now() - start, dt);
  }

  function wznow() {
    if (rafId || !widoczne || document.hidden) return;
    ostatniCzas = -1;
    rafId = window.requestAnimationFrame(klatka);
  }

  /* ---------- guziki: mikrofon / demo ---------- */
  function ustawTryb(nowy, napis) {
    tryb = nowy;
    stanEl.textContent = napis;
    guzikMikrofonu.classList.toggle('tu', nowy === 'mikrofon');
    guzikDemo.classList.toggle('tu', nowy === 'demo');
  }

  function zatrzymajMikrofon() {
    if (strumien) strumien.getTracks().forEach((s) => s.stop());
    if (kontekstAudio) kontekstAudio.close().catch(() => {});
    strumien = null;
    kontekstAudio = null;
    sluch = null;
  }

  async function wlaczMikrofon() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      stanEl.textContent = 'ta przeglądarka nie daje dostępu do mikrofonu, zostaje demo';
      return;
    }
    try {
      zatrzymajMikrofon();
      strumien = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      kontekstAudio = new (window.AudioContext || window.webkitAudioContext)();
      if (kontekstAudio.state === 'suspended') await kontekstAudio.resume();
      const analizator = kontekstAudio.createAnalyser();
      analizator.fftSize = FFT;
      analizator.smoothingTimeConstant = 0;
      kontekstAudio.createMediaStreamSource(strumien).connect(analizator);
      sluch = utworzSluchMikrofonu(analizator, kontekstAudio.sampleRate);
      dyrygent = utworzDyrygenta(null);
      ustawTryb('mikrofon', 'słucha mikrofonu: puść muzykę albo coś powiedz');
    } catch (blad) {
      console.warn('mikrofon niedostępny:', blad && blad.message);
      zatrzymajMikrofon();
      stanEl.textContent = 'bez zgody na mikrofon zostaje demo';
    }
  }

  function wlaczDemo() {
    zatrzymajMikrofon();
    dyrygent = utworzDyrygenta({ ...OBWIEDNIA.kalibracja, przesuniecia: OBWIEDNIA.przesuniecia });
    ustawTryb('demo', 'demo: rysuje do zapisanej piosenki, bez dźwięku');
  }

  function start() {
    render = utworzRender();
    sluchDemo = utworzSluchDemo(OBWIEDNIA);
    czasDemo = DEMO_START;
    wlaczDemo();
    dopasujRozmiar();
    for (let i = 0; i < ROZBIEG_DEMO * 40; i += 1) krokSymulacji(1 / 40);   // rozbieg: rysunek już jest przy pierwszej klatce
    guzikMikrofonu.addEventListener('click', wlaczMikrofon);
    guzikDemo.addEventListener('click', wlaczDemo);
    if (window.ResizeObserver) new ResizeObserver(() => dopasujRozmiar()).observe(plotno);
    window.addEventListener('resize', dopasujRozmiar);
    if (window.IntersectionObserver) {
      new IntersectionObserver(([wpis]) => { widoczne = wpis.isIntersecting; wznow(); }).observe(plotno);
    }
    document.addEventListener('visibilitychange', wznow);
    Object.defineProperty(window, '_yb', {
      configurable: true,
      get: () => ({
        tryb, render: render.nazwa, jakosc: ekran.jakosc, w: ekran.w, h: ekran.h, msCpu: pomiar.ms, msCpuMax: pomiar.msMax,
        odstepMs: pomiar.odstep, klatki: pomiar.klatki, intensywnosc: ostatniStan.intensywnosc, energia: ostatniStan.energia,
        glosnoscDb: ostatniStan.glosnoscDb, cisza: ostatniStan.cisza, kolor: rez.kolor, sym: rez.sym, uderzenia: rez.uderzenia,
        bpm: ostatniStan.bpm, paleta: rez.paleta, rodzina: prowadzacy.graf.rodzina, czasDemo: czasDemo % DEMO_KONIEC,
        czasMikrofonu: kontekstAudio ? kontekstAudio.currentTime : -1, msCpuProbki: Array.from(pomiar.probki.slice(0, Math.min(pomiar.klatki, 600))),
      }),
    });
    wznow();
  }

  /* ---------- obwiednia piosenki do demo: krok 50 ms, kanały e b s g n w po 64 poziomy ---------- */
  const OBWIEDNIA = {"krok":0.05,"kanaly":"ebsgnw","przesuniecia":[-70,-88,-100,-113],"kalibracja":{"e":[-17.9,-14.1],"s":[-54.4,-43.5],"g":[-82.0,-62.7]},"dane":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAz2rd//40wnAA770lAA643lAA760mAA74vjAA75vhAA76xjAA85vkAA96tkAA97tdAA75tYAA74uYAA74vcAA65ufAA64ulAA52tiTA52rfAA64qdAA75qaAA64sZAA42tkAm10qlAA0uqgAAyxqeAAtribAAqmfUAAvtvd//mjkVAAwooP/A420YAA53zcAA31xiAA41yhAA0pohAAympcAAtkldAAplifAAwmjbAAogcVAAgfZNAAdaZJAAgZYFAAeVVBAAaUPAAAbSPAAAWQPAAAQRMAAASNIAAARKFAAAPGFAAAPEFAAAJCAAZAFEAAAAEAAAAACAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAArskUjoy0rcAA11wfAV12vcAA11ubAA35tdAA12vdAA22yfAA10ydAA32ybAA44zaAA320bAA33zdAA420cAA44zbAA46uZAA33wbAA33wdAA46vbAA46sXAA45uWAA23rWAA13rXAA23wXAA54xWAA54wXAA55wYAAzzoWAeqokncArpisAApoegAAmlcaAAihZWAAjjXSAA22rW/e33wbAA2yvbAA21xYAA530cAA64wfAA31uaAAzysXAA01nQAAyymVAAtugaAArsdVAA11tU/g53xZAA65vaAA54sXAA34rTAA11pTAAy0lVAAxwhVAAwvjQAArmcLAAlmZDAAhhXAAAdcWAAAnqaM/ApqUSAAhkPIAAYYOBAAaaMAAATUHAAAPRGAXAQPEAAAQRAAAAPRAAAAKLAAAAHGAAAAIKAAAAGIAAAAEFAAAADFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA35ubY/882lAA882kAA773jAA653kAA754jAA754jAA755kAA763lAA764kAA755kAA542fAA422bAA746kAA736lAA644nAA542mAA45xmAA56xmAA65yoAA644rAA634pAA626oAA616lAA4z4lAA404fAA4z4fAA5z5gAA515jlA544nAA524lAA312fAA22xgAA432eAA541gAA504hAA2v2jAA2v3mAA2u3kAA4v3lAA4t3jAA4w3eAA5u5fAA4v4jAA4w3lAA3w3lTA4v3mAA4u3lAA4v2lAA4u3mAA4u3lAA4y4kkA423jAA414kAA542kAA45vcAA442eAg450ZAA45yYiA56xZAA34vXAA440ZAA35xfAA33yeAA35weAA35veAA34teAA35sdZA46scAA46scAA46lZAA57naAA68maAA47jWAA35dRAAwyaNAAqsbKAAooYGAAnpVBAAkmSAAAgiPAAAegNAAAgjKAAAgiJAAAdgGAAAacGAAAWYCAAAUWBAAAXaAAAAWZAAAAQSAAAAMPAAAAIKAAAADFAAAACDAAAABCAAAAutmN/UvwiSAA34pVAn44tYAA46oVAA34kRAAyyiRAArreeAfnnbkAAmlbmAAmkYjAAiiRYAAjlUTAAgjOPAA34zhv/653mAA644nAA424mAA423mAA423lAA1r1hAAxpyhAAyps5AZypr6AAsnpyAAujlpWA523oAA433rAA414qAA414pAA414nAA10zeAAusvaAAsosaAAvtsZpA0uxZAA532iAA5z2kAA5z3mAA513mAA402nAA402nAA2x1lAA3z0lAA43yhAA23tfAA33viAAyxqZAAsqrkAsqoopAAnljkAAkiiZAAlhiVjA0yzdA7303iAA422hAA313hAA312gAA423iAA12waAAy0rWAAywxZwA0s1bAA1s2jAA2u2oAA3w3oAA4y4nAA4w5mAA4t6lAA5v6lAA5u6lAA4u6mAA4w6lUA1s1nAA1q3mAA0q2lAAwrvgUArlshAfphprAArhozAAthk2AAqjhzAAiYeoAAhadoAA00tg/A430gAA33yeAA45yaAA33yXAA44yVAA33zTAA22uRAA01ujA/320dAA413fAA431gAA302fAA23zfAA23zeAA23ycAA20zdAA32zbAA34wbAA46ubAA46rYAA46qVAA57oVcA46lVAA47iUAA14dQAAtvcKAAppbNAAmpXFAAjmVAVAijTAAAfiSAAAfhOAAAfiNAAAdfLAAAacJAAAadGAAAYbFAAATVCAAATWAAAATWAAAAPSAAAAMOAAAAILAAAADFAAAAAAAAWAABAAAAjHAA/A46gLAA69gOAA46jPAA35lRAA22iRAA12iTAA11gUAA34lXAA11jWAAzxgVAAyxgUAAwvgQAAqpZJAAlkWGAAjhUDAAgdRAAAgcOAkAfgLAAAZXLAAAYUJAAAYYEAUAYaFAAATUBAAAPKBAAAOLAAAAMMAAAAGFAAAAGDAAAAHHAAAACAAAAABBAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkhbA/AuulMAAvvlQAAuwnPATvwnTAAyxrYAdyytYAAywuXAAytsXAAzrrXAA1xzbAd2w1cAA1uzaAA1uybAA3v0bAA3wzZAA3vyYgA3v0bAA3uxcAA3vrYWA3vsWAA4wrXAA30uSdAyysPAAurlXA/32znAA522kAA42wkAA521mAA541lAA630nAA631nAA742lcA641jAA62xjAA63wfAA75vYAA42tVAA20vhug430iAA440kAA54zjAA52zmAA53znAA631nAA624lAA63yeAA53zkAT420lAA42zhAA5xubAA1yuUAA11tTAA551gAA5z5jAA505hAA506gAA504iUA524iAA522hAA300dAA20xZAAyrrUAAtmoNAAqmoKAAohnFAAlcjBAAibhAsAhZeAAAfZcAAAdWbAAAaVZAAAYWVAAAVRTAVATLPAAARJPAAAOHNAAANFMAAALCKAAAJBJAAAICGAAAFBCAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeAJU//idhpAAYZRZAAQNOTAAZGMOXA320hA155zjAA56xgAA43zjAA45zjAA44yiAA34xiAA32xfAA34wfAA22wfAA46teAA57tdAA55zfAA44yeAA45tZAA44sVAA46wVAA44wZAA45wbAA55vZAA44vUAA56vVAA55uYAA57wanA44ybAA56yYAA55wTAA45uSAA34vSAA45wXAA34xYAA42wVAA43tUAA22nfAjtqjuAArogxiAqpctAArlehAA44se/A33wbAA31zbAA20xcAA2yxYAA65uZAA42sVAA2xoRAA0vjXAAqpibAAqkgUAA23rWqA33sXAA42tZAA30sZAA33pUAA30nTAA22oPAAwvhJAAtufHAAsteFAApocDAAkhZAAAkhVAAAfdTAAAccSAAAcbQAAAbaPAfAabLAAAVUKAAASNJAAAQOFAAAQQEAAANPAAAAMMAAAAKJAAAAHIAAAAEGAAAACEAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhQTA/AyyvUA/wyrXAAvwiaAUuukhAA55xiYA502qAU613rAA510lAA521jAA512jAA2x0eAA10vhAA551fAA661hAA77zdAA760cAA652fAA653hAA652jAA540tUA550tAA762kAA542gAA651mAl651nAA541oAA651qAA661rAA64ynAA56xvAA54xxAA54ynAA3zxjAA2vxeAA1uziAA0s0jAA0s0kAA1v2hAA1s2fAA1w1hkA302kAA3z3kAA3z3iAA0zydAAumttA/1mq+AA0jo9AAujl1AApkjuAAzzwpnA2z2nAA403mAA4z4mAA403lAA1x0eAA1zyZAA210XAA100XAA1x2bAA2w3eAA22ybTA57vaAY56weAA56ueAA56tcAA57vdAA68sVAA56pSAA56tVAA43waAA44xaAA45waAA34vVAAy0leAAstjnAA13qj/A45waAA56xaAA55xfAA45yeAA45yeAA35wdAA44xdAA56zeAA56xdAA46ucAA57vdAA57raAA57nZAA47jYAA47hVAA47ePAAy0eTAAstcrAyombtdAnpXgAAjmUdAAhiTZAAfhPVAAfhMRAAfiMOAAegLLAAacGHAAYbFFAAVXEAAAkgWN/AtwcMAAuvfOAAqrcTAAklSOAAlhTiApweU6AAzdf8AA1ca+AA1ea+AAyee7AA4w1w/A5t4rAA623nAA643mAA644lAA634oAA644nAA643mAA644rAA652mAA651rAd762tAA761pAA762qAA763tAA540tAc0tw7AA2su9AA32x7oA755wAA754uAA644tAA635rAA531kAA550fAA651lAr542sAA552oAA662lAe653sWA423vAA5z5uAA404tAA422tAA533uAA534wAA433tAA1zzjAAxrwvA/znu7AAxlo5AAzyr0eA301qAA4x1nAA3x3pVA4v4pAA4v5sAA5u6sAA5u6tAA4r5vAA4s6tAA4s5sAA5u6sAA4u5rAA3t4nAA0r1jAAxryhAAzvzdAA1x0cAA1x2cAAwvtgAAqmmtc/skn0AAsgl0AAtlivAA32zl4A3v1nAA3w1lAA3w2nAA2w1lAAyuxfAAqlpXAApipWAAwuoo4834xjAA00saAApplaAAnlirA7mkgoAA02te/A22xeAA32wdAA34xdAA34weAA34yeAA31xcAA45xbAA33vbAA34ubAA46raAA57paAA57mZAA45lVAA35kVAA36fQAAstcLAAmmaIAAoraMkAmnUCAAiiTAAAgiOAAAhkOAAAgiMAAAfhJAAAcfGAAAadDAAAXZEAAAWXBAAAWZAAAASVAAAA36jR/j45pWAA45oYAX45rZAA42sbAA56tbAA43taAA55ucAA68wcAA57uZAA56wZAA55vaAA46tbAA57obAA56rcAA58wc/A55ygAT56yfAA57wfAA67rbAA56ofAA68vhAb542kAA442nAA552mAA532lAA551kAA670fAA553iAA550kAA671iAA68ygAA440iYA450kAA55zhAA55yfVA33ydAA54zhAA45ygAA33ucAA55sbAA57oYAA56nYAA46nZAA46naAA55nZAA33mWAA56lWAA46lSAA47iUAA68kVAA47iTcA34kXAA34gSAA25cPAAz1bNAAqqXLAAmmVJAAjiTFAAijOAAAfhNAcAdeMAAAacJAAAZbJAAAZZGAeAYbDAAATRBAAAQSAAAANPAAAAKLAAAAKKAA3AIKAAAAHHAAAAFIAAAADFAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA0ymSe/56weAA54ydAA54xeAA531gAA540eAA31ziAA431jAA420hAA540jAA430eAA52zhAA65ykAA53viAA55xdAA53wcAA43vhAa30ueAA3uxiAA4wyiAA44xizA0yvjAAvupsAAropoAAynmgWA43yeAA4wwdAA4uwdAA2zrXAAxxnVAArpjQAAxtpVbt431cAA512kAA504mAA513oAA402pAA404pAA404nAA423mAA311hAA21zhAA1zxcAAurqVAAqqoRAAojnMAAmcmIAAlVkETAhXgAAAdVbAAAcYcAAAbUbAAAZTZAAAXRVAcAUMSAAARLPAAAOFOAAAMEMAWALCLAAAKBJAAAIBHAAAGCGAAADACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAuvlX//35tfAA45wiAA44yjAA44zlAA44zlAA420lAA311jAA311kAA441iAA432jAA441jAA331gAA320hAA32zhAA34yfpA310gAA44zhAA43xeAA56wYAA56wZAA44xgAA44wjAA44wkAA44wfAA34uaAA44uWAA11tVAA32zdAA332gAA431gAA22zeAA00ucAwvuqxAAvnp3AAukk1AAtli1AArjgwAA23tl/A23viAA31zlAA310jAA41zgAA4zydAA30vgbA33saAA00pWAAtvliAAqqkiAAoleZAAz0rT/W41vaAA32ubAA33tYAA23pZAA22oYAA0zkRAAtrfKAAkleLAAjjaGAAjgXAAAiiVAAAhgUAAAddQAAAYXRAAAWVNAAAVVMAAAUSKAAAROJAAAOJEAAAOPEAAALKBAiAJLAAAAHHAAbAFEAAAADDAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAgaXG/AzzpdA/24qVAA0zmRAAwvlYA/qtdQAAjlaJAAhhVFAAwuof6Z541oAA543qAA543uAA644uAA642uAA542sAA542rAA543sAA5u4qAA5r5qAA5t3oAA642jAA551lAA663lAA654iAA646jAA5z6lAA2s3qAzyrx0AAyrx2AAwruyAAzxwp/AyuzmAA0txhAAyqueAArpnfAZulnpAA501n/A5r1oAA2pvyAwwmr4AAzqp8AAumlyAA1zvs2A320oAA311oAV201qAA302oAA302pAA310pAU414rAA5z5sAA4r4uAA1s2jAA543stA411uAA4w4tAA5z6tAA5s6wAA5u6wAA6q7xAA5t5wYA1s2tAAyqzmAAyjw4Aryot5AAwnt2AA24yrbA560nAA12ukAAtvoiAA01rk/A680jAA67zdAA57wZAAzzoeAAtrouA/yzop7A46teAA46uaAA35sYAA450bAc431iAA440iAA432lAA451jAA321fAA441gAA442gAA33zgAA34xfAA34xeAA47qdAA23nZAAy0mnAZurk1AAqmhxAAljemAAnpdhAAlmacAAghYYAAopfigmqsirAAljfmAAfhXbAAbbUWAAVVQSAAVVOOfAtfZMAA433nA/543tAA322vAA211tAA302vAA544yAA553zAA524yAA642yAA652vAA651uAA760nAA76ziAA66zpAA652sAA660mAA761hAA4y4gAA0szbAA6z7hiA719kAA506kAA6z7iAA1pzmAAwpxtAY2u0r/A7o6mAA6k6iAA4m4jAA5l5jAA4t4olA2r1nAA3r2sAA4l5yAA5i6uAA5h7qAA6h7tAA6p6wbm5u4zAA5s43AA4t4yAA4v2pAA3uzyArzow4AAyjt5AA2syukA2t2sAAzrzzAA0oq7AA1fo/AAzhl7AA2y3w/A2q3uAA0r1rAArhtkAAqhrmAf0zzoyA403uAA53zmAA32xuA/zps7AA0mp8AAvkk3AAtlg1AA2zzyaA4x5vAA4w5qAA3w4oAA3v4pAA4t5nAA3v4pAA3v4oUA4r6iAA4q6jAA2s2oAA2o0mAAxrueAAqmphAp12wi/A32yoAA24whAAz0qbAAqolZAA2z1j6W3u4nAA3u5qAA0s0qAAviu0AopgotAAsjlrAAxzrjrAnnjfAAvvqb+A220jAf322nAA432nAA312lAA421mAA341mAA340iAA35yfAA45ydAA11uZAA24sUAA03pSAAsrmgAylikjAAkijcAAjlfTAAijdPAAefaMAAdfYJAAdeWHAAcfSEAAbeRBAAWZNAAARRMAAAYSJAAApnlX/c23xcAA560ZAA440eAe8+vgAA892pAA535nAA646iAA859jAA829mAA4o5hAA6r8gAA5s7pAA3s4nAAzt0mAAzr0qAA1q3pAA2o4kAA0k0lVA3p4lAf4i6iAA4m5jAA3l4lAA3n4mAA2p4hAA1r2fAAsqraAArpqqWAqlquAAztzmAA7o9nAA8l+mAA6x7l7A5y7jAA322dAA221cAA415bAA534gAA516iAA608jAA4y5lAA5s7tAA7q8sAA5p7uAA4t5tAA5t6uAY5t7uAA4u6wAA4u5yAA201qeA10ynAA200qAA7r8zAX7p9xWA8t9rAA9r/mAA9q/ldA8q+mAA8q+nAA9s/uAA8t+vAA6p8xAA1p2uAAwrxnAAxoxwAu0vuzsA35zqAA45zlAA57ylAA56xfAA220qAZ1u0zAA1t1vAA2w2qAA5y6uAA4v6wAA4u6tVA2t3mAAxuxkAAtnukAAwvsi/A2s3jAA5o7nAA6n8rAA6u8pAA5y6pAA415qAA525uAA4w4vAA4p5vAA3n5rAA506vjV505tAA534oAA431lAA442hAA440hAA422eAA442h1A320iAA21zdAA321fAA321iAA441kAA323gcA3z2eAA323eAA221eAA211hAA0xzjAA0u0gAAzuzgAA2s3hAA4q5hAA3x4hAA3x4gAA3z3mAA422jAA210gAA2z1hAA312jrA302lAA320kAA32zgAA34wcAA430bAA31zeAA430bAA310ZAA22tWAAz0oRAAsslfA/pkmiAAmjhbAAideSAAiffOAAgebKAAeebHAAbaaFAAaYYB+AZYVAAAXWUAAAUSQAWARLNAAAPNKAAALKJAAAIHHAAAIFHAAAHGEAAAGFCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgNPp//qmhrAApgouAAhgchAAffbgAAZTWbAAWOUYAATISVAARJPSAAPMNPAANJKMAALJJKAAIHGFAAFCEDAADACAAABAAAAArrkSpAzzycAY1w2gAA1xzhAY44zeAA22ulA/551mAA430lAA431mAA431gAA533oAX422nAA3zxnAA30umAA41vmAA40woAA3yzoAA431oWA440oAA542rAA413rAA424rAA414sAA414sAA424rAA4x4rAA403tAA3z2rAA3z2qAA420jAA530iAA5x4gAA5z3eAA401dAA4y1gAA3yygAAwtsYAAvounAp45zi1A55zjAA532lAA532lAA5yzkAA4ywkAA3wxjAAwqqdAAssomAlsmppAA46vfTA550jAA542lAA442iAA552kAA542kAA440jAA44xgAA35vdAAz1rYAAtupTAAronPAAoojOAAnmiJAAkkhFeAikdEAAghcApAgiZAAAgiWAAAegXAAAcdTAAAYaRAAATUPAAAVYNAgAUXLAAARTIAAAMPFAAAJKEAAAGGEAAADCAAAACDAAAABCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAArrbN/fwyiTAAzzoVAAxwjgA9wygpAAwxhoAAvwllAe02mfAAz1hYAAtueWAArueUYAuwgTAAvxiSAAvxlTAAxxqXAAzzrXAA02nWAAz0lXAAz2iWAAz0iVAAz1fVAAx0fSAA03fRAAx0cRAAtvXVAAruXoA/kmTiAAegPYAAcdMTjAyyiSAA35oWAA00rfAA12uiWA22thAA33siAA34uiAA33viAA33vkAA46vlAA21ulAA44wgAA32ydAA340cAA430aAA44xaAA43vZAA31vYAA33wcbA20tdAA10tbAA1yseAA20xlhA31wnAA21xkAA33wkAA32vmAA31wiAA0ztrAqvro1AAvol3TAtpfzAAslb0AAqkXoAA21wl/A20xkAA1wzgAA0qygAA2txgAA4vudAA44rbXA42paAA21nYAAywnUAAtthcAApleVAAxsmSUA2tqaAA3uoZAA3uoZAA3umYAA3ugVAA0sdQAApiZKAAogcIAAngYFAAmdUAAAmdQAAAhXSAAAaRPAAAaUMAAAaSLAAAZQIAAAVMGAAAVLDAAATKBAAAPIAAUAHAAAAAFAAAAAKCAAAAHAAAAAFAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA0yoY/q41siAA3xsgAA3vugAA2zxeAX21xhAA21xjAA20xiAA31ygAA320gAA440fAA440bAA440cAA44zcAA44ybAA44vaAA54ycAA55ziAA23xgAAwpvpAXwpr2AAyqp6AAvoo3UA440uAA542rAAyypkAAsnpkAA541k/A650mAA66yjAA44yeAA32yhAA432kAA532nAA532pAA523qAA534qAA542rAA432qAA422qAA43zpAA1zvtAlwpr4AAuoq0AAsnoxUAvssoAAzs0mAAzq1rAAxuwnAAutmnrv2y1qAA201uAA1z0sAUzwu4AAwmq3eA1zytAA2uywAA2sztAA2qztAAzryqAAsopfAAshlzA3wii5AAvfg4AAwhg5AAvge4AAwur0/A1yzrAA0zysAA0yzpAA1zzpAA1s0rAA1r0qAA1t0nAA0ryjAAzrwgAAyuueAAnjmfAAlgjcAAlcgXAAy1pU/A0ztXAA1zuXAA20wZAA21veAA21vXAA20xWAA310lAo200mAA311kAA320jAA322mAA312jAA12sZAA34vbAZ33whAA45udAA56uaAA45uYAA54wXAA46xaAd43ycAA43zdAA55vbAA45waAA44taAA44rXAA57lWAA47jWAA47iUAA47iTAA46gTAA35bSAAwzYQAAqsZPAAnoXTAAmpUOAAknQDfAikOAAAhiNAAAhkLAAAgiHAAAehFAAAadEAAAYaAAAAVXBAAAWZAAAAXZAAAARUAAAAMOAAXAKMAAAAmQGA/A24laA/34ufAA32ygAA21xfAA32yhAA22ziAA22ygAA33ykAA33wlAA44xlAA31ymAA44ylAA43xnAA55wmAA55ylAA65ypAA65zsAA65zqcA650qAA650rAA541sAA540tAA540rAA55zlAA67xhAA67zmA3671kAA56ziAA45wkAq0zo3AAyop7eA0sn9AAwrk4AAqpivAA411u5A533vAA534vAA634uAA634qAA652hAA514uAd718wAA607sAA606tAA607vAA5z5qAA534qAA6z7xAA5z6zAA5z6vAA708vAA718xAA615zAA3u3tAAyqzuAAxnyuAAvlwmVAysvnA+504xAA5u40AA5t30AA5u3vAA5w3pgA5x4xAA5v6zAA5u5zAA6t6uAA5t5qAA4u2qAAxpumAAulupAAviwsAXtjsrAAvlpizA34xkAA33znAA33zfAA56zhAA57yjAA56yhAA55wdAA44xZAA34weAU44zbAA32yZaA34yXAA32yZAA34wYAA32yZAA33zdAA44xhWA44xhAA43wbAA44xcAA57vbWA46qYAA46mWAA45jYAA45lYAAyzhVAAtsfRAApqdgy6qkbwAAoibvAAkiXqAAghVgAAikSdAAfhQaAAbcQWAAjmZb/djkbaAAkmbUAAikPNAAmhgN/AxxmbAAx0kWAAnofpA/wxoo3A0zxfAA443gAA6z8lAA617lAA414fAA4w6lAA2s3rAA1o2uAA2o3rAA1q1oAA1p2mAA542pAA24ttA/yuv2AAwlt2AA0xsw9A671oAA561oAA10zoAA0s1rAA0s0uAA1q0seA4y1qAA550qAA32xgAAvupsA540zu/A635lAA533jAA4t5jAA3v4kAA3t3kAA5x6mAA4t5qAA4z4pAA311zAA31y8AAxwuwAA303tZA6t7qAA4r6qAA2r3oAAwlwhAA1zzd/A2w3dAA1w2oAA2w3uAA2v3wAAxsxjAAttslAAqlqmAAmllkAAjbilAA410n/g423rAA525sAA635rAA432mAA635kAA5z6qAA4x5oAA5x7kAA1y1fAAvtunAqustjAAwrwsAAuqsuAA424nvA4v5nAA4x6pAA3x4nAA3y3nAA1w2dAA0vzmAe2x4kAAxvxeAAussaAAsmuhAeolooAAmklkAA32zfvn4v4mAA4u4oAA4v5oAA5v5pAA4x4oAA4u4nAA5w4nAA5x3qAA5w4rAA5w3sAA4z4qAA4u5kZA2y1jAAzxxdAA2x2dAA1xxfAA1xwfAA1xwgAA2yxjAA2zxjAA2zyhAA44ziAA56zhAA7+udAA45yiAA331kmA431nAA433mAA431mjA421nAA2v2nAA1x1pAA10ygeA43ueAA43ygAA43yiAA440kAA510jAA44vjAA45vkAA34xicA55xiAA43yhAA44yiAA43uiAA44vhAA43whAA42xiAA31vdAA43vdAA57rafA45pYAA45qVAA21sVAA34oUAA36jSAA35hSAAzzhVAAwzfQAAsudOAAopcJAAihYCAAghUAAAffUAAAdgSAAAehNAAAbcOAAAXZNAAAYbKAAAYaHAAAUXCAAAQSCAAAPQBAAAMOAAAAJLAAAAEFAAAADEAAAABDAAAABDAAAACEAAAAACAAAAnngS//wxqbAAzxzgAAzyymA41v2qAA2t4nAA1s3tAA1t2rAA0r1oAAwpvwAexmq3AA0oq8AA1il/AAxlk6AA0xyyWA3v4xAA3u5uAA4v5sAA3v5sAA3t5rAA3s5rAA3s5qAA3t5qAA3t4qAA2v3qAA2u4nAA3u4qAA2u4nAA2t3mAA2s3mAA1u2oAA200jAA2y2jAA2x3kAA1y0iAA2z1gAA1zxcAA1yuYAA0zvaAAzysWAAyysVAAzxsWAAyxsVAAyxrTAAxwrQAAxvsQAAyypPAAwwqOAAwwoNAAuvjKAAqshHAAnnfJTAllcBAAgfYAAAdbWAAAcbUAAAaaTAhAbbSAAAXYNAAAUVNAAATUJAAASTJAAANNFAAAKGFAAAHCCAAADAAAAAEDAAAADEAAAACDAAAAABAAAAAAAAAAlBEW//0ok8AAxqo4AAsnnvAA57moAA69ukAA68zkAA68whAA68whAA57zdAA561fAA543gAA525eAA526iAA516hAA433dAA424gAA4v5jAA4u5kAA5z5oVA543lAA552mAn524qAA535oAA526hAA617dAA515bAA507gcA616iAA525sAA5z5pAA403jVA403iAA515jAA525gAA625jAA625lAA655iAA652fAA551hAA55zgAA56ygAA56xYAA57xhAA57yiAA651jAA561fAA42zeAA550bAA541hAZ533nAA534qAA5z4tAA524rAA414qAA4x3tAA5x6rAA6v7qAA6y7pbA616oAA6z8mAA522oAA542oAA412pAA413oAA543oUA432oAA432pbA3x2oAA3y3oAA3xzlAA3y0mAA34wjgA35teAAyyqYAAuwoXAAqpmmA9oljjAAlkgeAA35se/A54rfAA54qcAA56ocAA55rdAA66rbAA56obAA56pbAA56nbAA32mZAA40oaAA2wncAAxvmTAAxwjRAAstgMAAmjdIAAmkeG/AkjZCAAghVAAAdcVAAAbaUAAAabRAAAabOAAAYYLATAVVLAAASRGAAAOPGAAALJBAAAKKDAAAHGAAAAHFAAAAFEAAAADEAAAACDAAAAAAAAAAAAAAAAHAAAAA46qc/h67zgAb644mAA636lAA545lAA506mAA607kAA616jAA625kAA617gAA424gAA550iAA541lAA423jAA5w5hAA5v5jAA5u5hAA4u5fAA5y6pdA5x6qAA405oAA404rAA4z5pUA5y5oAA6y7uAA655rAA650gAA422imA411gAA54zZAA54xYAA44yXAA420nAo441nUA523oAA413oAA423oAA424lhA433nAA524uAA425tAA433tdA432mAA44zjAA55zhAA53ygAA54zgAA451fAA31zfAA1yyeAA2xydAA55wejA421jAA523mAA430mAA432nAA412sAA440rAA44zlAA450jAA43yhAA33zhAA320jAA330mAA430mAA310lAA330kAA411mAA421mAA422ktA551kAA421jAA440kAA440kAA45zjAA411lAA302kAA3v3iAA532k1A33xhAAvurbAAstpZAAsnomA/24nabA21oaAA21rZAA33reAA21pbAA24nXAA25mWAAz1iRAAstfMAAmkcHAAlmXFAAhgSBAAcVSAAAcZSAAAbXNAAAYYNAAAXTNAAATQLAfASSJAAASSGAAARSGAAANMCAAAJFAAAAFFAAAAEFAAAACCAAAAAAAAAAAAAAAAxqsi/z4w5qAA2m4nAA3r4sAA3m4wAA4p6uAAzsykAAvpwkAAtjugAAqhreAAvfq3A/200vjA617lAA524rAA402rAA423nAA403pAA311nAA411kAA11weAAwsszAnwop4AAtnnuAA44yl/A421jAA45yeAA43zdAA43ydAA33xbAA32wYAA24wcAA34wdAA23vbAA34zdAA330fAA331gAA220fAA330fAA320hAA33zlAA23whhA23toAv33ujAA33whAA33wiAA34xhAA34ziAA22yiAA1zyjAA2zzgAA10yjAA24ufsA33scAA22wcAA12vaAA12uXAA22vVAA34uVAA45vaAA311gAA432lAA443pAA331pAA432jAA544iAA535jAA424hVA423gAA414gAA414hAA413jwA441jAA432iAA413kAA403lAA432lAA522mAA503mAA532kAA532iAA440kAA45zhAA331hAA35zfAA47scAA45tbAA44wfAA44sbAA10pXAA23nWAA22mUAAvvhPAArshOAAopdKAAmnaLAAlkZPAAheWCAAdcSAYAuvlSAAxylSAArudMAArtfKAAtwhOAAsvgLAAopaDAAprXAAAprTAAAhkRAAAdePAAAdgOAAAZaLAAAWXFAAARRIAAARTDAAAUXCAAANPAAAAMOAAlAGIAAAAIKAAAAFIAAAAHKAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"};

  start();
})();
