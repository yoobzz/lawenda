/* staś szpineta — portfolio, układ 1 „wizjer ze znaczków”: dane kroków strony głównej
   Każdy krok to jeden kadr w wizjerze: okładka ze zdjęciem, 12 prac, o mnie, kontakt.
   scena + barwy: tło ze znaczków (js/tla.js) w kolorach pracy · tekst: kolor napisów · num: kolor numerów
   kadr: obraz (i pętla) w wizjerze, bez plansz · bloki: rozdziały podstrony (etykieta, dopisek, uklad, media) */

const ASSETS = '/portfolio/assets/';
const t = (sciezka) => ASSETS + sciezka.replace(/^(klienci-a|klienci-b|produkt)\//, '');
/* prace z własną, działającą stroną (w repo lawenda: /portfolio/<slug>/) */
const ZYWE_STRONY = '/portfolio/';

const OKLADKA = {
  id: 'start',
  typ: 'ja',
  tytul: '.PORTFOLIO*',
  lustro: 'portfolio',
  kadr: { obraz: '/portfolio/assets/ja/stas.jpg', aspekt: 1183 / 1200, pozycja: '50% 40%' },
  scena: 'tunel',
  barwy: { tlo: '#b8a0d6', znak: '#7a5fae', akcent: '#ffffff' },
  tekst: '#111111',
  num: '#3d2474', /* na lawendzie biel była nieczytelna (2,3:1) */
};

const PRACE = [
  {
    id: 'look-at-us', grupa: 'dla klientów', tytul: 'look at us',
    linia: 'kampania dla cukierni lukullus: znak, pudełka, animacja, strona kampanii',
    kategorie: ['Campaign', 'Visual identity', 'Packaging'],
    metryczka: { klient: 'cukiernia lukullus, warszawa', rok: '2026', zakres: 'logo, pudełka, animacja, strona kampanii' },
    kadr: { obraz: t('klienci-a/look-at-us/hero.jpg'), mieszaj: true },
    scena: 'strzalki', barwy: { tlo: '#e5564d', znak: '#c43c34', akcent: '#0e0c0c' }, tekst: '#0e0c0c', num: '#ffffff',
    bloki: [
      { etykieta: 'pudełka', dopisek: '6 pudełek na wykrojnikach cukierni, na każdym dwa zdania', uklad: 'para',
        media: [t('klienci-a/look-at-us/pudelka-ciastko-duze.jpg'), t('klienci-a/look-at-us/pudelka-napoleonka.jpg')] },
      { etykieta: 'wieko', dopisek: 'od środka liczba ze źródłem', uklad: 'pelny', media: [t('klienci-a/look-at-us/wnetrze-wieka.jpg')] },
      { etykieta: 'numery pomocy', dopisek: 'czarna ścianka: bezpłatne telefony', uklad: 'pelny', media: [t('klienci-a/look-at-us/numery-pomocy.jpg')] },
      { etykieta: 'znak', dopisek: 'animacja 15 s: lukullus, lookoolus, look at us', uklad: 'trojka',
        media: [t('klienci-a/look-at-us/znak-1-lukullus.jpg'), t('klienci-a/look-at-us/znak-2-lookoollus.jpg'), t('klienci-a/look-at-us/znak-3-look-at-us.jpg')] },
      { etykieta: 'strona kampanii', dopisek: 'szpineta.com/lookoolus, kod qr na dnie pudełka', uklad: 'telefony',
        media: [t('klienci-a/look-at-us/strona-telefon-1.jpg'), t('klienci-a/look-at-us/strona-telefon-2.jpg'), t('klienci-a/look-at-us/strona-telefon-3.jpg')] },
      { etykieta: 'spis strony', dopisek: 'nawigacja jako rozłożone pudełko', uklad: 'przegladarka', media: [t('klienci-a/look-at-us/strona-komputer.jpg')] },
    ],
  },
  {
    id: 'edukacja-medialna', grupa: 'dla klientów', tytul: 'edukacja medialna',
    linia: 'edukacja medialna dla ministerstwa edukacji z press club polska: znak, strona, oprawa filmów',
    kategorie: ['Visual identity', 'Web design'], link: 'medialna.edu.pl',
    metryczka: { klient: 'ministerstwo edukacji z press club polska', rok: '2026', zakres: 'opracowanie znaku, księga znaku, strona, oprawa youtube' },
    kadr: { obraz: t('klienci-a/edukacja-medialna/hero.jpg'), petla: t('klienci-a/edukacja-medialna/petla.mp4') },
    scena: 'kwiaty', barwy: { tlo: '#3420d0', znak: '#fe6b01', akcent: '#0a1a5c' }, tekst: '#ffffff', num: '#fe6b01',
    bloki: [
      { etykieta: 'strona', dopisek: 'medialna.edu.pl · wordpress', uklad: 'przegladarka', media: [t('klienci-a/edukacja-medialna/strona-komputer.jpg')] },
      { etykieta: 'strona na telefonie', uklad: 'telefony',
        media: [t('klienci-a/edukacja-medialna/strona-telefon-1.jpg'), t('klienci-a/edukacja-medialna/strona-telefon-2.jpg'), t('klienci-a/edukacja-medialna/strona-telefon-3.jpg')] },
      { etykieta: 'czołówka', dopisek: 'oprawa filmów na youtube, 2 s', uklad: 'pelny', media: [t('klienci-a/edukacja-medialna/czolowka.jpg')] },
    ],
  },
  {
    id: 'nie-tylko-zart', grupa: 'dla klientów', tytul: 'nie tylko żart',
    linia: 'konkurs rysunkowy muzeum karykatury z press club polska: strona konkursu i animacje do rolek',
    kategorie: ['Web design', 'Motion design'], link: 'nietylkozart.pl',
    metryczka: { klient: 'muzeum karykatury im. eryka lipińskiego z press club polska', rok: '2026', zakres: 'strona konkursu: projekt i wdrożenie, animacje do rolek' },
    kadr: { obraz: t('klienci-a/nie-tylko-zart/hero.jpg') },
    scena: 'matryca', barwy: { tlo: '#f08f88', znak: '#d4716a', akcent: '#3c3733', swiatla: ['#3c3733', '#fff4ea'] }, tekst: '#2a2522', num: '#5c1712',
    bloki: [
      { etykieta: 'strona', dopisek: 'nietylkozart.pl · własny motyw wordpress', uklad: 'przegladarka', media: [t('klienci-a/nie-tylko-zart/strona-temat.jpg')] },
      { etykieta: 'strona na telefonie', dopisek: 'spis treści jako „test patrzenia”', uklad: 'telefony',
        media: [t('klienci-a/nie-tylko-zart/strona-telefon-1.jpg'), t('klienci-a/nie-tylko-zart/strona-telefon-2.jpg'), t('klienci-a/nie-tylko-zart/strona-telefon-3.jpg')] },
      { etykieta: 'animacje do rolek', dopisek: '5 animacji: temat, nagrody, zasady, wystawa, termin', uklad: 'telefony',
        media: [t('klienci-a/nie-tylko-zart/rolka-temat.jpg'), t('klienci-a/nie-tylko-zart/rolka-zasady.jpg'), t('klienci-a/nie-tylko-zart/rolka-wystawa.jpg')] },
      { etykieta: 'zasada konkursu', dopisek: 'bez sztucznej inteligencji, praca w 100% ludzka', uklad: 'przegladarka', media: [t('klienci-a/nie-tylko-zart/strona-zasada.jpg')] },
    ],
  },
  {
    id: 'gdanskie-dni-demokracji', grupa: 'dla klientów', tytul: '10. gdańskie dni demokracji', spis: 'gdańskie dni demokracji',
    linia: '„wspólnota ma moc”: animowane plansze, napisy i plakietki do rolek miasta gdańska',
    kategorie: ['Motion design', 'Content'],
    metryczka: { klient: 'miasto gdańsk, z press club polska, partnerem wydarzenia', rok: '2026', zakres: 'animowane plansze, napisy i plakietki' },
    kadr: { obraz: t('klienci-b/gdanskie-dni-demokracji/hero.jpg'), petla: t('klienci-b/gdanskie-dni-demokracji/petla.mp4') },
    scena: 'slonce', barwy: { tlo: '#dbd3c5', znak: '#a12528', akcent: '#1a1a1a' }, tekst: '#1a1a1a', num: '#a12528',
    bloki: [
      { etykieta: 'czołówka', dopisek: 'tytuł składa się słowo po słowie, na końcu data: 14–16 września 2026', uklad: 'telefony',
        media: [t('klienci-b/gdanskie-dni-demokracji/czolowka-01.jpg'), t('klienci-b/gdanskie-dni-demokracji/czolowka-02.jpg')] },
      { etykieta: 'program', dopisek: '14 września, instytut kultury miejskiej, ul. targ rakowy 11', uklad: 'telefony',
        media: [1, 2, 3, 4].map((n) => t(`klienci-b/gdanskie-dni-demokracji/program-0${n}.jpg`)) },
      { etykieta: 'napisy i plakietki', dopisek: '11 rolek z mówcami; napis podświetla słowo, które właśnie pada', uklad: 'telefony',
        media: [1, 2, 3, 4].map((n) => t(`klienci-b/gdanskie-dni-demokracji/napisy-0${n}.jpg`)) },
    ],
  },
  {
    id: 'the-eyes-of-war', grupa: 'dla klientów', tytul: 'the eyes of war',
    linia: 'oczy wojny w brukseli: plansze, okładki i napisy w trzech językach do 30+ rolek',
    kategorie: ['Content campaign', 'Motion design'],
    metryczka: { klient: 'parlament europejski, bruksela, z press club polska', rok: '2026', zakres: 'plansze, okładki, napisy w trzech językach · 30+ rolek' },
    kadr: { obraz: t('klienci-b/the-eyes-of-war/hero.jpg'), petla: t('klienci-b/the-eyes-of-war/petla.mp4') },
    scena: 'matryca', barwy: { tlo: '#0a0b0a', znak: '#262b26', akcent: '#b3c2b3', swiatla: ['#b3c2b3', '#ffffff'] }, tekst: '#e9eee9', num: '#b3c2b3',
    bloki: [
      { etykieta: 'okładka', dopisek: 'dwie wystawy: 1 września press club brussels europe, 2 września parlament europejski', uklad: 'telefony',
        media: [1, 2, 3].map((n) => t(`klienci-b/the-eyes-of-war/okladka-0${n}.jpg`)) },
      { etykieta: 'seria miejsc', dopisek: 'irpień, kijów, borodzianka, bachmut', uklad: 'telefony',
        media: [1, 2, 3, 4].map((n) => t(`klienci-b/the-eyes-of-war/miejsca-0${n}.jpg`)) },
      { etykieta: 'napisy', dopisek: 'pl / en / fr · 30+ rolek', uklad: 'telefony',
        media: [1, 2, 3, 4].map((n) => t(`klienci-b/the-eyes-of-war/napisy-0${n}.jpg`)) },
      { etykieta: 'mozaika zdjęć', dopisek: 'kadry z wystawy układają się w siatkę', uklad: 'telefony',
        media: [1, 2, 3].map((n) => t(`klienci-b/the-eyes-of-war/mozaika-0${n}.jpg`)) },
    ],
  },
  {
    id: 'tiki', grupa: 'product design', tytul: 'tiki',
    linia: 'kieszonkowy asystent ai, który pamięta za ciebie',
    kategorie: ['Product design', 'UI design', 'Motion design'],
    metryczka: { klient: 'projekt własny', rok: '2026', zakres: 'koncepcja, interfejs, obudowa, spot' },
    kadr: { obraz: t('produkt/tiki/hero.jpg'), mieszaj: true },
    scena: 'kwiaty', barwy: { tlo: '#c4b2e3', znak: '#d9cdf0', akcent: '#080808' }, tekst: '#080808', num: '#3d2474',
    bloki: [
      { etykieta: 'spot', dopisek: 'film 3d, 60 s, 9:16; na ekranie działa prawdziwy interfejs', uklad: 'telefony',
        media: [t('produkt/tiki/spot-calosc.mp4'), t('produkt/tiki/spot-pamiec.mp4'), t('produkt/tiki/spot-nagrywanie.mp4')] },
      { etykieta: 'urządzenie', dopisek: 'nosi się w kieszeni koszuli albo na smyczy', uklad: 'trojka',
        media: [t('produkt/tiki/urzadzenie-przod.jpg'), t('produkt/tiki/urzadzenie-kieszen.jpg'), t('produkt/tiki/urzadzenie-smycz.jpg')] },
      { etykieta: 'interfejs', dopisek: 'ekran dotykowy 240 × 320 px, działający prototyp', uklad: 'trojka',
        media: [t('produkt/tiki/interfejs-pamiec.jpg'), t('produkt/tiki/interfejs-nagrywanie.jpg'), t('produkt/tiki/interfejs-glosnosc.jpg')] },
      { etykieta: 'miny', dopisek: '18 min ze znaczków, stany urządzenia i emocje; rysuje je jeden silnik twarzy', uklad: 'pelny', media: [t('produkt/tiki/miny.jpg')] },
      { etykieta: 'obudowa', dopisek: 'do druku 3d, 62 × 145,5 × 22 mm', uklad: 'para', media: [t('produkt/tiki/obudowa-eksplozja.jpg'), t('produkt/tiki/obudowa-tyl.jpg')] },
    ],
  },
  {
    id: 'bor', grupa: 'product design', tytul: 'bór',
    linia: 'oczyszczacz powietrza noszony na szyi; model 3d składa się podczas przewijania',
    kategorie: ['Product design', 'Speculative design'],
    metryczka: { klient: 'warsztaty mistrzowskie', rok: '2026', zakres: 'projekt spekulatywny, model 3d do rozłożenia w przeglądarce' },
    kadr: { obraz: '/portfolio/assets/bor/r01.jpg', pozycja: '50% 55%' },
    scena: 'slonce', barwy: { tlo: '#17382a', znak: '#4f8a6c', akcent: '#9fe8c4' }, tekst: '#eaf5ee', num: '#9fe8c4',
    zywa: 'bor/',
    bloki: [
      { etykieta: 'strona', dopisek: 'kaseta z esencją w modelu 3d, przepływ powietrza', uklad: 'przegladarka', media: [t('produkt/bor/hero.jpg')] },
    ],
  },
  {
    id: 'yoobilizer', grupa: 'własne', tytul: 'yoobilizer',
    linia: 'wizualizer dźwięku. spokój rysuje się cienko, na czarno-biało; mocne wejścia dają kolor',
    kategorie: ['Creative coding', 'Audio-visual'],
    metryczka: { klient: 'projekt własny', rok: '2026', zakres: 'harmonograf z wahadeł, świat ze znaczków, wersja w przeglądarce' },
    kadr: { obraz: t('produkt/yoobilizer/hero.jpg'), petla: t('produkt/yoobilizer/petla.mp4') },
    zywa: 'yoobilizer/',
    scena: 'tunel', barwy: { tlo: '#050505', znak: '#b8a0d6', akcent: '#ffffff' }, tekst: '#ffffff', num: '#b8a0d6',
    bloki: [
      { etykieta: 'zapis z ekranu', dopisek: 'świat ze znaczków, nagranie na żywo', uklad: 'pelny', media: ['/portfolio/assets/yoobilizer/petla.mp4'] },
      { etykieta: 'kadry', uklad: 'para', media: [1, 2, 3, 4, 5, 6].map((n) => `/portfolio/assets/yoobilizer/k0${n}.jpg`) },
      { etykieta: 'drop', dopisek: 'kolor przychodzi z energią muzyki', uklad: 'pelny', media: ['/portfolio/assets/yoobilizer/petla2.mp4'] },
    ],
  },
  {
    id: 'harmonograf', grupa: 'własne', tytul: 'harmonograf',
    linia: 'cztery wahadła i dwa pióra rysują plakat; każdy rysunek ma swój kod',
    kategorie: ['Creative coding', 'Generative design'],
    metryczka: { klient: 'projekt własny', rok: '2026', zakres: 'instrument rysunkowy w przeglądarce' },
    kadr: { obraz: t('produkt/harmonograf/hero.jpg') },
    scena: 'matryca', barwy: { tlo: '#0e100f', znak: '#272b28', akcent: '#e6e9e2', swiatla: ['#9b7fd1', '#e6e9e2'] }, tekst: '#e6e9e2', num: '#9b7fd1',
    zywa: 'harmonograf/', bloki: [],
  },
  {
    id: 'klawisz', grupa: 'własne', tytul: 'klawisz po klawiszu',
    linia: 'trener skrótów klawiszowych na maca: nauka, ćwiczenia i test',
    kategorie: ['UX/UI design', 'Web app'],
    metryczka: { klient: 'projekt własny', rok: '2026', zakres: 'aplikacja w przeglądarce' },
    kadr: { obraz: t('produkt/klawisz/hero.jpg') },
    scena: 'strzalki', barwy: { tlo: '#141416', znak: '#303036', akcent: '#f5f5f7' }, tekst: '#f5f5f7', num: '#5ab0ff',
    zywa: 'klawisz/', bloki: [],
  },
  {
    id: 'scroll-straznik', grupa: 'własne', tytul: 'scroll strażnik',
    linia: 'kamera w przeglądarce widzi, kiedy scrollujesz; obraz nie wychodzi z komputera',
    kategorie: ['Creative coding', 'Interaction design'],
    metryczka: { klient: 'projekt własny', rok: '2026', zakres: 'aplikacja w przeglądarce z kamerą, tryb demo bez kamery' },
    kadr: { obraz: t('produkt/scroll-straznik/hero.jpg') },
    scena: 'tunel', barwy: { tlo: '#0b0b0b', znak: '#e0261c', akcent: '#ffffff' }, tekst: '#ffffff', num: '#ff4a3d',
    zywa: 'scroll-straznik/', bloki: [],
  },
  {
    id: 'creeks', grupa: 'własne', tytul: 'creeks',
    linia: 'teledysk ze znaczków: typografia, tła i animacja',
    kategorie: ['Motion design', 'Music video'],
    metryczka: { klient: 'projekt własny', rok: '2026', zakres: 'tła, pisany tekst, błyski z yoobilizera · 2 min 13 s' },
    kadr: { obraz: t('klienci-b/creeks/hero.jpg') },
    scena: 'kwiaty', barwy: { tlo: '#1f33ff', znak: '#ffc2e2', akcent: '#0b0b0b' }, tekst: '#ffffff', num: '#ffc2e2',
    bloki: [
      { etykieta: 'tła', dopisek: 'pięć teł ze znaczków i znak na koniec; tło zmienia się twardym cięciem', uklad: 'trojka',
        media: [1, 2, 3, 4, 5, 6].map((n) => t(`klienci-b/creeks/tla-0${n}.jpg`)) },
      { etykieta: 'pisanie', dopisek: 'tekst wpisuje się literka po literce, z literówkami i przeciągniętymi samogłoskami', uklad: 'trojka',
        media: [1, 2, 3].map((n) => t(`klienci-b/creeks/pisanie-0${n}.jpg`)) },
      { etykieta: 'błyski', dopisek: 'kreski z yoobilizera na ułamek sekundy w akcentach śpiewu', uklad: 'para',
        media: [1, 2, 3, 4].map((n) => t(`klienci-b/creeks/blyski-0${n}.jpg`)) },
    ],
  },
];

const O_MNIE = {
  id: 'o-mnie',
  typ: 'tekst',
  tytul: 'o mnie',
  lustro: 'hej.',
  zdanie: ['projektuję', 'kampanie', 'i identyfikacje', 'wizualne:', 'od znaku po rolki.'],
  wiersze: [
    ['teraz', 'press club polska · od 2026'],
    ['studia', 'school of form, swps · wzornictwo'],
    ['narzędzia', 'illustrator, photoshop, figma, blender, rhino 3d, hyperframes, html / css / js'],
    ['miasto', 'warszawa'],
  ],
  kadr: { aspekt: 1.6 },
  scena: 'strzalki',
  barwy: { tlo: '#b8a0d6', znak: '#9d84c4', akcent: '#111111' },
  tekst: '#111111',
  num: '#3d2474',
};

const KONTAKT = {
  id: 'kontakt',
  typ: 'tekst',
  tytul: 'kontakt',
  lustro: 'napisz',
  mail: 'stanislaw@szpineta.com',
  telefon: '+48 721 707 330',
  wiersze: [['archiwum', 'szpineta.com/sof · portfolio ze studiów']],
  kadr: { aspekt: 1.6 },
  scena: 'slonce',
  barwy: { tlo: '#0b0b0b', znak: '#b8a0d6', akcent: '#ffffff' },
  tekst: '#ffffff',
  num: '#b8a0d6',
};

PRACE.forEach((p, i) => { p.typ = 'praca'; p.nr = String(i + 1).padStart(2, '0'); });
const KROKI = [OKLADKA, ...PRACE, O_MNIE, KONTAKT];

/* stare adresy: do grudnia 2026 pod /portfolio było portfolio ze studiów (teraz /sof). linki z zewnątrz do jego
   prac, zakładek i sekcji (/portfolio#granica, #rok-1 …) przechodzą do /sof; aliasy wskazują nowe odpowiedniki */
const STARE_ADRESY = {
  cel: '/sof/',
  hashe: ['top', 'bio', 'why', 'rok-1', 'rok-2', 'poza', 'ceramika', 'metamorfoza', 'prototypowanie', 'krawiectwo',
    'kartkowka3d', '16szkicow', 'icu', 'pustka', 'projekt-wspolny', 'esej', 'dziennik', 'kompetencje', 'ladowarka',
    'rysunek', 'struktura', 'piosenka', 'narzedzia-cyfrowe', 'fotografia', 'kompozycje', 'moodboard', 'analiza-zdjec',
    'dokumentacja-terenowa', 'probnik', 'sitodruk', 'archiwum-granic', 'znak-drogowy', 'granica', 'piekloniebo',
    'czajnik', 'naczynie-subd', 'rysunek2', 'adobe2', 'lawenda'],
  aliasy: { projekty: 'prace', yoobilizery: 'yoobilizer' },
};
