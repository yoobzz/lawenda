/* staś szpineta — podstrona pracy jako nakładka
   Kadr z wizjera rośnie na całą szerokość (ten sam obraz, bez skoku), pod nim tytuł i etykiety, potem rozdziały
   z materiału (bez plansz), na końcu następna praca w swoim kolorze. Adres #slug; wyjście: „← wróć”, Esc,
   przycisk wstecz przeglądarki. Strona główna stoi pod spodem, więc powrót jest w to samo miejsce. */

const Podstrona = (() => {
  const RUCH = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const pod = document.getElementById('pod');
  const ILE = PRACE.length;
  let biezaca = null;
  let wypchnieta = false;
  let obserwator = null;

  const idxKroku = (id) => KROKI.findIndex((k) => k.id === id);
  const wyc = (t) => `<span class="wyc">${t}</span>`;
  const jestFilm = (src) => /\.mp4$/i.test(src);

  function media(src) {
    if (jestFilm(src)) return `<div class="m"><video data-src="${src}" muted loop playsinline preload="none"></video></div>`;
    return `<div class="m"><img src="${src}" alt="" loading="lazy" decoding="async"></div>`;
  }

  function blok(b, i) {
    return `<figure class="blok uklad-${b.uklad}">
      <figcaption><i>${String(i + 1).padStart(2, '0')}</i><b>${b.etykieta}</b>${b.dopisek ? `<span>${b.dopisek}</span>` : ''}</figcaption>
      <div class="media">${b.media.map(media).join('')}</div>
    </figure>`;
  }

  function odnosnik(p) {
    if (p.zywa) return `<a class="guzik" href="${ZYWE_STRONY}${p.zywa}">otwórz działającą stronę &rarr;</a>`;
    if (p.link) return `<a class="guzik" href="https://${p.link}" target="_blank" rel="noopener">${p.link} &#8599;</a>`;
    return '';
  }

  function html(p) {
    const nast = PRACE[(PRACE.indexOf(p) + 1) % ILE];
    const hero = p.kadr.petla
      ? `<img src="${p.kadr.obraz}" alt="${p.tytul}"><video src="${p.kadr.petla}" muted loop playsinline autoplay></video>`
      : `<img src="${p.kadr.obraz}" alt="${p.tytul}">`;
    return `
      <div class="pod-gora">
        <button class="pod-wroc wyc" type="button">&larr; wróć <small>esc</small></button>
        <p class="pod-gdzie">${wyc(`${p.nr} / ${ILE}`)}</p>
        <button class="pod-nast wyc" type="button" data-nast="${nast.id}">następna &rarr;</button>
      </div>
      <figure class="pod-hero${p.kadr.mieszaj ? ' mieszaj' : ''}" style="--poz:${p.kadr.pozycja || '50% 50%'}">${hero}</figure>
      <header class="pod-glowa pojaw">
        <p class="lustro" aria-hidden="true"><span>${p.tytul}</span></p>
        <h1 class="pod-tytul"><span>${p.tytul}</span></h1>
        <div class="pod-info">
          <p class="pod-linia wyc-w"><span>${p.linia}</span></p>
          <div class="pod-etykiety">
            <dl class="metr">
              <dt><span>klient</span></dt><dd><span>${p.metryczka.klient}</span></dd>
              <dt><span>rok</span></dt><dd><span>${p.metryczka.rok}</span></dd>
              <dt><span>zakres</span></dt><dd><span>${p.metryczka.zakres}</span></dd>
            </dl>
            <p class="kat">${p.kategorie.map((x) => wyc(`[${x}]`)).join('')}</p>
            ${odnosnik(p)}
          </div>
        </div>
      </header>
      ${p.bloki.length ? `<div class="pod-bloki pojaw">${p.bloki.map(blok).join('')}</div>` : ''}
      <a class="pod-dalej" href="#${nast.id}" data-nast="${nast.id}"
         style="--tlo:${nast.barwy.tlo};--tekst:${nast.tekst};--num:${nast.num}">
        <p class="pod-dalej-co">${wyc('następna praca')} ${wyc(`${nast.nr} / ${ILE}`)}</p>
        <div class="pod-dalej-kadr"><img src="${nast.kadr.obraz}" alt="" loading="lazy">
          <i>+</i><i>+</i><i>+</i><i>+</i></div>
        <p class="lustro" aria-hidden="true"><span>${nast.tytul}</span></p>
        <p class="pod-dalej-tytul">${nast.tytul}</p>
      </a>`;
  }

  function filmy() {
    if (obserwator) obserwator.disconnect();
    obserwator = new IntersectionObserver((wpisy) => {
      wpisy.forEach((w) => {
        const v = w.target;
        if (w.isIntersecting) {
          if (!v.src) v.src = v.dataset.src;
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      });
    }, { root: pod, threshold: 0.2 });
    pod.querySelectorAll('video[data-src]').forEach((v) => obserwator.observe(v));
  }

  /* kadr startuje dokładnie w miejscu wizjera i rośnie na całą szerokość */
  function wejscie() {
    const hero = pod.querySelector('.pod-hero');
    const r = Wizjer.prostokat();
    const h = hero.getBoundingClientRect();
    const s = r.width / h.width;
    hero.animate([
      { transform: `translate(${r.left - h.left}px, ${r.top - h.top}px) scale(${s})` },
      { transform: 'none' },
    ], { duration: 620, easing: 'cubic-bezier(.7,0,.16,1)' });
    pod.querySelectorAll('.pojaw, .pod-gora, .pod-dalej').forEach((e) => e.animate(
      [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }],
      { duration: 420, delay: 360, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' },
    ));
  }

  function otworz(id, opcje = {}) {
    const p = PRACE.find((x) => x.id === id);
    if (!p) return;
    const juz = biezaca !== null;
    biezaca = p;
    pod.innerHTML = html(p);
    pod.scrollTop = 0;
    pod.hidden = false;
    root.classList.add('pod-otwarta');
    if (!opcje.bezHistorii) {
      if (juz) window.history.replaceState({ pod: id }, '', `#${id}`);
      else { window.history.pushState({ pod: id }, '', `#${id}`); wypchnieta = true; }
    }
    filmy();
    if (RUCH && !opcje.bezAnimacji && !juz) wejscie();
    if (juz && RUCH) pod.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260 });
    pod.querySelector('.pod-wroc').focus({ preventScroll: true, focusVisible: false });
  }

  /* następna praca: strona główna pod spodem jedzie do niej (cięcie sceny, błysk), nakładka się podmienia */
  function nastepna(id) {
    Wizjer.idz(idxKroku(id), false);
    window.requestAnimationFrame(() => otworz(id));
  }

  function zamknij() {
    if (!biezaca) return;
    const id = biezaca.id;
    biezaca = null;
    if (obserwator) obserwator.disconnect();
    const koniec = () => {
      pod.hidden = true;
      pod.innerHTML = '';
      root.classList.remove('pod-otwarta');
      const okno = document.getElementById('okno');
      if (okno) okno.focus({ preventScroll: true });
    };
    Wizjer.idz(idxKroku(id), false);
    if (RUCH) pod.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = koniec;
    else koniec();
  }

  function wroc() {
    if (wypchnieta && window.history.state && window.history.state.pod) {
      wypchnieta = false;
      window.history.back();
    } else {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      zamknij();
    }
  }

  pod.addEventListener('click', (e) => {
    if (e.target.closest('.pod-wroc')) { wroc(); return; }
    const n = e.target.closest('[data-nast]');
    if (n) { e.preventDefault(); nastepna(n.dataset.nast); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && biezaca) wroc();
  });
  window.addEventListener('popstate', (e) => {
    const id = e.state && e.state.pod;
    if (id) otworz(id, { bezHistorii: true });
    else if (biezaca) { wypchnieta = false; zamknij(); }
  });

  return { otworz, zamknij, otwarta: () => biezaca !== null };
})();
