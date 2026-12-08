/* staś szpineta — strona główna: spis, opis, tytuł, postęp, pasek telefonu, kursor, klawiatura, adresy
   Wszystko odświeża się w chwili cięcia (Wizjer.naCiecie). */

(() => {
  const RUCH = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const el = {
    spis: $('#spis'), opis: $('#opis'), tytul: $('#tytul'), lustro: $('#lustro'), postep: $('#postep'),
    dalej: $('#dalej'), okno: $('#okno'), kursor: $('#kursor'),
    pSpis: $('#pasek-spis'), pLicznik: $('#pasek-licznik'), pZnaki: $('#pasek-znaki'), pOtworz: $('#pasek-otworz'),
  };
  const ILE = PRACE.length;
  const wyc = (t) => `<span class="wyc">${t}</span>`;
  const idx = (id) => KROKI.findIndex((k) => k.id === id);

  /* ---------- spis prac ---------- */

  function zbudujSpis() {
    let grupa = '';
    let html = '';
    PRACE.forEach((p) => {
      if (p.grupa !== grupa) {
        grupa = p.grupa;
        html += `<p class="spis-grupa">${wyc(grupa)}</p>`;
      }
      html += `<a class="wyc" href="#${p.id}" data-krok="${idx(p.id)}"><i>${p.nr}</i>${p.spis || p.tytul}</a>`;
    });
    html += `<p class="spis-grupa tylko-tel">${wyc('staś')}</p>`;
    html += `<a class="wyc tylko-tel" href="#o-mnie" data-krok="${idx('o-mnie')}"><i>*</i>o mnie</a>`;
    html += `<a class="wyc tylko-tel" href="#kontakt" data-krok="${idx('kontakt')}"><i>@</i>kontakt</a>`;
    el.spis.innerHTML = html;
  }

  /* ---------- postęp ze znaczków: + za tobą, * tu, _ przed tobą ---------- */

  function zbudujPostep() {
    el.postep.innerHTML = KROKI.map((k, i) =>
      `<button type="button" data-krok="${i}" aria-label="${i ? k.tytul : 'okładka'}">_</button>`).join('');
  }

  function znaki(c) {
    return KROKI.map((k, i) => (i < c ? '+' : i === c ? '*' : '_'));
  }

  /* ---------- opis bieżącego kadru ---------- */

  function metr(pary) {
    return `<dl class="metr">${pary.map(([a, b]) => `<dt><span>${a}</span></dt><dd><span>${b}</span></dd>`).join('')}</dl>`;
  }

  function opis(k) {
    if (k.typ === 'ja') {
      return `<p class="duze">${wyc('stanisław szpineta')}</p>
        <p class="kat">${wyc('[graphic designer]')}${wyc('[brand creative]')}${wyc('[content creator]')}</p>
        ${metr([['miasto', 'warszawa'], ['prace', `${ILE} · 2026`]])}
        <button class="guzik" type="button" data-krok="1">zobacz prace &darr;</button>`;
    }
    if (k.id === 'o-mnie') {
      return `<p class="duze">${wyc('hej.')}</p>${metr(k.wiersze)}
        <button class="guzik" type="button" data-krok="${idx('kontakt')}">kontakt &darr;</button>`;
    }
    if (k.id === 'kontakt') {
      return `<p class="duze">${wyc('napisz.')}</p>${metr(k.wiersze)}
        <a class="guzik" href="mailto:${k.mail}">napisz &#8599;</a>`;
    }
    return `<p class="nr"><span>${k.nr}</span><small>${wyc(`/${ILE}`)}</small></p>
      <p class="grupa">${wyc(k.grupa)}</p>
      <p class="kat">${k.kategorie.map((x) => wyc(`[${x}]`)).join('')}</p>
      <p class="linia wyc-w"><span>${k.linia}</span></p>
      ${metr([['klient', k.metryczka.klient], ['rok', k.metryczka.rok]])}
      <button class="guzik" type="button" data-otworz="${k.id}">otwórz pracę &rarr;</button>`;
  }

  /* ---------- wielki tytuł: dopasowany do szerokości, przy zmianie litery się rozstrzelają ---------- */

  function dopasuj() {
    const L = Wizjer.uklad();
    const span = el.tytul.firstElementChild;
    const dostepne = L.vw - 2 * L.pad - 8;
    el.tytul.style.transition = 'none';
    el.tytul.style.letterSpacing = '';
    el.tytul.classList.remove('zawin');
    el.tytul.style.setProperty('--t', `${L.tMax}px`);
    const szer = span.getBoundingClientRect().width;
    let t = Math.min(L.tMax, (L.tMax * dostepne) / szer);
    if (L.tel && t < 40) {
      el.tytul.classList.add('zawin');
      for (t = L.tMax; t > 30; t -= 2) {
        el.tytul.style.setProperty('--t', `${t}px`);
        const linie = Math.round(el.tytul.offsetHeight / (t * 0.92));
        if (el.tytul.scrollWidth <= dostepne + 1 && linie <= 2) break;
      }
    }
    el.tytul.style.setProperty('--t', `${Math.floor(t)}px`);
  }

  function ustawTytul(k, animuj) {
    el.tytul.firstElementChild.textContent = k.tytul;
    el.lustro.firstElementChild.textContent = k.lustro || k.tytul;
    dopasuj();
    if (animuj && RUCH) {
      /* rozstrzelenie najwyżej tyle, ile zostaje miejsca: długie tytuły nie wyjeżdżają za ekran */
      const L = Wizjer.uklad();
      const t = parseFloat(el.tytul.style.getPropertyValue('--t')) || L.tMax;
      const wolne = L.vw - 2 * L.pad - 8 - el.tytul.firstElementChild.getBoundingClientRect().width;
      const litery = Math.max(1, k.tytul.length);
      const em = el.tytul.classList.contains('zawin') ? 0.06 : Math.max(0.02, Math.min(0.3, wolne / (litery * t)));
      el.tytul.style.letterSpacing = `${em.toFixed(3)}em`;
      void el.tytul.offsetWidth;
      el.tytul.style.transition = '';
      el.tytul.style.letterSpacing = '';
    } else {
      el.tytul.style.transition = '';
    }
  }

  /* ---------- cięcie: wszystko naraz, w tej samej klatce co zmiana sceny ---------- */

  function naCiecie(c, poprz, tylkoUklad) {
    const k = KROKI[c];
    if (tylkoUklad) { dopasuj(); return; }
    ustawTytul(k, poprz !== -1);
    el.opis.innerHTML = opis(k);
    el.spis.querySelectorAll('a').forEach((a) => a.classList.toggle('tu', Number(a.dataset.krok) === c));
    const z = znaki(c);
    el.postep.querySelectorAll('button').forEach((b, i) => {
      b.textContent = z[i];
      b.classList.toggle('tu', i === c);
    });
    el.pLicznik.firstElementChild.textContent = k.typ === 'praca' ? k.nr : k.typ === 'ja' ? '00' : k.id === 'o-mnie' ? '*' : '@';
    el.pZnaki.textContent = z.join('');
    el.pOtworz.innerHTML = k.typ === 'praca' ? 'otwórz &rarr;' : k.id === 'kontakt' ? 'napisz &#8599;' : 'dalej &darr;';
    el.dalej.innerHTML = c === KROKI.length - 1 ? '<span>na górę</span> &uarr;' : '<span>przewiń</span> &darr;';
    el.okno.setAttribute('aria-label', k.typ === 'praca' ? `otwórz: ${k.tytul}` : 'dalej');
    el.kursor.firstElementChild.innerHTML = etykietaKursora(k);
  }

  function etykietaKursora(k) {
    if (k.typ === 'praca') return 'otwórz &#8599;';
    if (k.id === 'kontakt') return 'napisz &#8599;';
    return 'dalej &darr;';
  }

  /* ---------- działania ---------- */

  function dzialaj(k) {
    if (k.typ === 'praca') Podstrona.otworz(k.id);
    else if (k.id === 'kontakt') window.location.href = `mailto:${k.mail}`;
    else Wizjer.dalej();
  }

  function zamknijSpis() {
    root.classList.remove('spis-otwarty');
    el.pSpis.setAttribute('aria-expanded', 'false');
    el.pSpis.textContent = 'spis';
  }

  document.addEventListener('click', (e) => {
    const krok = e.target.closest('[data-krok]');
    const otworz = e.target.closest('[data-otworz]');
    if (otworz) {
      e.preventDefault();
      Podstrona.otworz(otworz.dataset.otworz);
    } else if (krok && !e.target.closest('.pod')) {
      e.preventDefault();
      const zArkusza = root.classList.contains('spis-otwarty');
      zamknijSpis();
      Wizjer.idz(Number(krok.dataset.krok), !zArkusza);
    }
  });

  el.okno.addEventListener('click', () => dzialaj(KROKI[Wizjer.biezacy()]));
  el.okno.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dzialaj(KROKI[Wizjer.biezacy()]); }
  });
  el.dalej.addEventListener('click', () => {
    if (Wizjer.biezacy() === KROKI.length - 1) Wizjer.idz(0);
    else Wizjer.dalej();
  });
  el.pOtworz.addEventListener('click', () => dzialaj(KROKI[Wizjer.biezacy()]));
  el.pSpis.addEventListener('click', () => {
    const otwarty = root.classList.toggle('spis-otwarty');
    el.pSpis.setAttribute('aria-expanded', String(otwarty));
    el.pSpis.textContent = otwarty ? 'zamknij' : 'spis';
  });

  /* kursor-etykieta nad wizjerem (tylko mysz) */
  el.okno.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    el.kursor.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
    el.kursor.classList.add('w');
  });
  el.okno.addEventListener('pointerleave', () => el.kursor.classList.remove('w'));
  window.addEventListener('scroll', () => el.kursor.classList.remove('w'), { passive: true });

  document.addEventListener('keydown', (e) => {
    if (Podstrona.otwarta() || root.classList.contains('wstep') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); Wizjer.dalej(); }
    if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); Wizjer.wstecz(); }
    if (e.key === 'Escape') zamknijSpis();
  });

  /* ---------- start ---------- */

  zbudujSpis();
  zbudujPostep();
  Wizjer.naCiecie(naCiecie);
  Blysk.laduj();

  const surowy = decodeURIComponent(window.location.hash.slice(1));
  const hash = STARE_ADRESY.aliasy[surowy] || surowy;
  if (STARE_ADRESY.hashe.includes(hash)) {
    window.location.replace(`${STARE_ADRESY.cel}#${hash}`);
    return;
  }
  const praca = PRACE.find((p) => p.id === hash);
  const krok = idx(hash);
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  Wizjer.start();
  if (praca) {
    Wizjer.idz(idx(praca.id), false);
    Podstrona.otworz(praca.id, { bezAnimacji: true, bezHistorii: true });
  } else if (krok > 0) {
    Wizjer.idz(krok, false);
  } else {
    window.scrollTo(0, 0);
    Wstep.graj();
  }

  /* adres zmieniony ręcznie albo z linku (#praca, #sekcja, stary adres) bez przeładowania strony */
  window.addEventListener('hashchange', () => {
    const s = decodeURIComponent(window.location.hash.slice(1));
    const h = STARE_ADRESY.aliasy[s] || s;
    if (STARE_ADRESY.hashe.includes(h)) { window.location.replace(`${STARE_ADRESY.cel}#${h}`); return; }
    const p = PRACE.find((x) => x.id === h);
    if (p) {
      if (Podstrona.otwarta()) return; // podstrona sama ustawia # przy otwieraniu i przechodzeniu dalej
      Wizjer.idz(idx(p.id), false);
      Podstrona.otworz(p.id, { bezAnimacji: true, bezHistorii: true });
    } else if (idx(h) > -1 && !Podstrona.otwarta()) {
      Wizjer.idz(idx(h), true);
    }
  });

  /* do sprawdzania: window._uklad.blysk(), .idz(3), .otworz('tiki') */
  window._uklad = { blysk: () => Blysk.pal(6), idz: Wizjer.idz, otworz: (id) => Podstrona.otworz(id) };
})();
