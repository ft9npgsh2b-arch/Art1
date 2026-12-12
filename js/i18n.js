/*
  i18n.js — переводы сайта на 5 языков.

  Устроено как словарь:  I18N[язык][ключ] = текст.
  Ключ — короткое имя надписи (например 'tab.cable'),
  в HTML его указывает атрибут data-i18n="tab.cable".

  Чтобы добавить новую надпись:
    1) придумайте ключ и пропишите перевод во ВСЕХ пяти языках;
    2) в HTML добавьте элементу data-i18n="ваш.ключ".

  Фразы вида «{n}» — места, куда скрипт подставит число.
*/

const I18N = {
  // ===================================================================
  ru: {
    'title': 'Электрик-Помощник — калькуляторы и справочник',
    'lang.label': 'Язык',
    'tab.ohm': 'Ом и мощность',
    'tab.load': 'Нагрузка и автомат',
    'tab.cable': 'Подбор кабеля',
    'tab.drop': 'Потеря напряжения',
    'tab.colors': 'Маркировка проводов',
    'tab.safety': 'Безопасность и нормы',
    'btn.calc': 'Рассчитать',
    'btn.clear': 'Очистить',
    'btn.pick': 'Подобрать',
    'unit.V': 'В', 'unit.A': 'А', 'unit.Ohm': 'Ом', 'unit.W': 'Вт', 'unit.mm2': 'мм²',

    'ohm.hint': 'Введите <b>любые две</b> величины, остальные посчитаются сами.',
    'f.u': 'Напряжение U, В',
    'f.i': 'Ток I, А',
    'f.r': 'Сопротивление R, Ом',
    'f.p': 'Мощность P, Вт',

    'load.hint': 'Ток прибора по мощности и номинал автомата (характеристика B — стандарт для жилья в Польше).',
    'load.power': 'Мощность, Вт',
    'load.cos': 'cos φ (коэф. мощности)',
    'net.label': 'Сеть',
    'net.1': 'Однофазная 230 В',
    'net.3': 'Трёхфазная 400 В',

    'cable.hint': 'Медь, изоляция ПВХ, 30 °C. Допустимый ток I<sub>z</sub> по PN-HD 60364-5-52 (табл. B.52.2 и B.52.4). Проверка защиты по PN-HD 60364-4-43: I<sub>B</sub> ≤ I<sub>n</sub> ≤ I<sub>z</sub>.',
    'cable.ib': 'Ток нагрузки I<sub>B</sub>, А',
    'cable.method': 'Способ прокладки',
    'm.A1': 'A1: в трубе в утеплённой стене',
    'm.B1': 'B1: провода в трубе/канале на стене',
    'm.B2': 'B2: кабель в трубе/канале на стене',
    'm.C': 'C: кабель на стене или под штукатуркой',
    'cable.net1': 'Однофазная (2 нагруженные жилы)',
    'cable.net3': 'Трёхфазная (3 нагруженные жилы)',

    'drop.hint': 'Рекомендация N SEP-E-002: от счётчика до прибора не больше <b>3%</b>.',
    'drop.formula': '1 фаза: ΔU% = 200·L·I·cos φ / (γ·S·U) &nbsp;|&nbsp; 3 фазы: ΔU% = 100·√3·L·I·cos φ / (γ·S·U)',
    'drop.l': 'Длина линии (в одну сторону) L, м',
    'drop.s': 'Сечение жилы S, мм²',
    'drop.metal': 'Материал',
    'metal.cu': 'Медь (γ = 56)',
    'metal.al': 'Алюминий (γ = 34)',

    'colors.hint': 'По PN-EN 60445. Старые польские проводки (до ~2004 г.) могут иметь другие цвета: например, ноль/PEN бывал жёлто-зелёным.',
    'th.color': 'Цвет', 'th.use': 'Назначение', 'th.mark': 'Обозначение',
    'c.brown': 'Коричневый', 'c.black': 'Чёрный', 'c.grey': 'Серый', 'c.blue': 'Синий',
    'c.pe': 'Жёлто-зелёный', 'c.pen': 'Жёлто-зелёный + синие концы',
    'u.phase': 'Фаза', 'u.n': 'Нейтраль', 'u.pe': 'Защитный проводник',
    'u.pen': 'Совмещённый N и PE (система TN-C)',
    'colors.warn': '⚠ Цвет — подсказка, а не гарантия! Всегда проверяйте отсутствие напряжения тестером.',

    'safety.h5': '5 правил перед работой (PN-EN 50110-1)',
    'r1': '<b>Отключите</b> напряжение со всех сторон.',
    'r2': '<b>Заблокируйте</b> от повторного включения и повесьте табличку «Nie załączać! Pracują ludzie» (Не включать! Работают люди).',
    'r3': '<b>Проверьте</b> отсутствие напряжения исправным указателем.',
    'r4': '<b>Заземлите и закоротите</b> токоведущие части, если требуется.',
    'r5': '<b>Оградите</b> соседние части, находящиеся под напряжением.',
    'safety.hpl': 'Что требует закон в Польше',
    'l1': '<b>Удостоверение SEP.</b> Для работы с установками нужно świadectwo kwalifikacyjne: группа G1, категория <b>E</b> (эксплуатация) или <b>D</b> (надзор). Основание: Prawo energetyczne, art. 54.',
    'l2': '<b>УЗО 30 мА</b> (wyłącznik różnicowoprądowy) обязательно для розеток до 32 А и для ванных (PN-HD 60364-4-41 и 60364-7-701).',
    'l3': '<b>Проверка проводки</b> в здании — не реже одного раза в 5 лет, с замерами сопротивления изоляции и эффективности защиты (Prawo budowlane, art. 62).',
    'l4': '<b>Новые здания</b> — только система с отдельным защитным проводником PE (TN-S или TT), требование rozporządzenia w sprawie warunków technicznych, jakim powinny odpowiadać budynki.',
    'sos': 'Экстренные номера в Польше: <b>112</b> — общий, <b>999</b> — скорая помощь, <b>991</b> — аварийная служба энергосети.',
    'footer': 'Расчёты носят справочный характер. Окончательный выбор оборудования — по действующим нормам PN-HD 60364 и проекту.',

    // Тексты результатов
    'err.two': 'Заполните ровно два поля, остальные оставьте пустыми.',
    'err.zero': 'Значения должны быть больше нуля.',
    'res.u': 'Напряжение', 'res.i': 'Ток', 'res.r': 'Сопротивление', 'res.p': 'Мощность',
    'err.load': 'Проверьте мощность и cos φ (от 0,1 до 1).',
    'res.ib': 'Ток нагрузки I<sub>B</sub>',
    'res.breaker': 'Автомат',
    'res.goCable': 'Сечение кабеля под него подберите на вкладке «Подбор кабеля».',
    'err.big63': 'Ток больше 63 А — нужен расчёт по проекту.',
    'err.noI': 'Введите ток нагрузки.',
    'err.big35': 'Нужно сечение больше 35 мм² — по проекту.',
    'res.section': 'Сечение',
    'res.check': 'Проверка',
    'res.tip': 'Если рядом проложено несколько кабелей или жарко — допустимый ток снижается, берите сечение на ступень больше.',
    'err.drop': 'Заполните длину, ток, сечение и cos φ (от 0,1 до 1).',
    'res.loss': 'Потеря напряжения',
    'res.atLoad': 'Напряжение у прибора',
    'res.ok': '✅ В пределах 3% (N SEP-E-002).',
    'res.bad': '❌ Больше 3% — увеличьте сечение или укоротите линию.',
  },

  // ===================================================================
  pl: {
    'title': 'Pomocnik Elektryka — kalkulatory i poradnik',
    'lang.label': 'Język',
    'tab.ohm': 'Prawo Ohma i moc',
    'tab.load': 'Obciążenie i wyłącznik',
    'tab.cable': 'Dobór przewodu',
    'tab.drop': 'Spadek napięcia',
    'tab.colors': 'Oznaczenia przewodów',
    'tab.safety': 'BHP i przepisy',
    'btn.calc': 'Oblicz',
    'btn.clear': 'Wyczyść',
    'btn.pick': 'Dobierz',
    'unit.V': 'V', 'unit.A': 'A', 'unit.Ohm': 'Ω', 'unit.W': 'W', 'unit.mm2': 'mm²',

    'ohm.hint': 'Wpisz <b>dowolne dwie</b> wartości, pozostałe obliczą się same.',
    'f.u': 'Napięcie U, V',
    'f.i': 'Prąd I, A',
    'f.r': 'Rezystancja R, Ω',
    'f.p': 'Moc P, W',

    'load.hint': 'Prąd odbiornika na podstawie mocy i prąd znamionowy wyłącznika (charakterystyka B — standard w mieszkaniach).',
    'load.power': 'Moc, W',
    'load.cos': 'cos φ (współczynnik mocy)',
    'net.label': 'Sieć',
    'net.1': 'Jednofazowa 230 V',
    'net.3': 'Trójfazowa 400 V',

    'cable.hint': 'Miedź, izolacja PVC, 30 °C. Obciążalność długotrwała I<sub>z</sub> wg PN-HD 60364-5-52 (tabl. B.52.2 i B.52.4). Warunek zabezpieczenia wg PN-HD 60364-4-43: I<sub>B</sub> ≤ I<sub>n</sub> ≤ I<sub>z</sub>.',
    'cable.ib': 'Prąd obciążenia I<sub>B</sub>, A',
    'cable.method': 'Sposób ułożenia',
    'm.A1': 'A1: w rurze w ścianie izolowanej cieplnie',
    'm.B1': 'B1: przewody jednożyłowe w rurze/korytku na ścianie',
    'm.B2': 'B2: przewód wielożyłowy w rurze/korytku na ścianie',
    'm.C': 'C: przewód na ścianie lub pod tynkiem',
    'cable.net1': 'Jednofazowa (2 żyły obciążone)',
    'cable.net3': 'Trójfazowa (3 żyły obciążone)',

    'drop.hint': 'Zalecenie N SEP-E-002: od licznika do odbiornika nie więcej niż <b>3%</b>.',
    'drop.formula': '1 faza: ΔU% = 200·L·I·cos φ / (γ·S·U) &nbsp;|&nbsp; 3 fazy: ΔU% = 100·√3·L·I·cos φ / (γ·S·U)',
    'drop.l': 'Długość linii (w jedną stronę) L, m',
    'drop.s': 'Przekrój żyły S, mm²',
    'drop.metal': 'Materiał',
    'metal.cu': 'Miedź (γ = 56)',
    'metal.al': 'Aluminium (γ = 34)',

    'colors.hint': 'Wg PN-EN 60445. W starych instalacjach (sprzed ok. 2004 r.) kolory mogą być inne: np. przewód neutralny/PEN bywał żółto-zielony.',
    'th.color': 'Kolor', 'th.use': 'Funkcja', 'th.mark': 'Oznaczenie',
    'c.brown': 'Brązowy', 'c.black': 'Czarny', 'c.grey': 'Szary', 'c.blue': 'Niebieski',
    'c.pe': 'Żółto-zielony', 'c.pen': 'Żółto-zielony + niebieskie końce',
    'u.phase': 'Faza', 'u.n': 'Przewód neutralny', 'u.pe': 'Przewód ochronny',
    'u.pen': 'Przewód ochronno-neutralny (układ TN-C)',
    'colors.warn': '⚠ Kolor to wskazówka, a nie gwarancja! Zawsze sprawdzaj brak napięcia wskaźnikiem.',

    'safety.h5': '5 zasad przed rozpoczęciem pracy (PN-EN 50110-1)',
    'r1': '<b>Wyłącz</b> napięcie ze wszystkich stron.',
    'r2': '<b>Zabezpiecz</b> przed ponownym załączeniem i wywieś tablicę „Nie załączać! Pracują ludzie”.',
    'r3': '<b>Sprawdź</b> brak napięcia sprawnym wskaźnikiem.',
    'r4': '<b>Uziemij i zewrzyj</b> części czynne, jeśli to wymagane.',
    'r5': '<b>Osłoń</b> sąsiednie części pod napięciem.',
    'safety.hpl': 'Wymagania prawa w Polsce',
    'l1': '<b>Uprawnienia SEP.</b> Do pracy przy instalacjach wymagane jest świadectwo kwalifikacyjne: grupa G1, kategoria <b>E</b> (eksploatacja) lub <b>D</b> (dozór). Podstawa: Prawo energetyczne, art. 54.',
    'l2': '<b>Wyłącznik różnicowoprądowy 30 mA</b> jest obowiązkowy dla gniazd do 32 A i w łazienkach (PN-HD 60364-4-41 i 60364-7-701).',
    'l3': '<b>Kontrola instalacji</b> w budynku — co najmniej raz na 5 lat, z pomiarami rezystancji izolacji i skuteczności ochrony (Prawo budowlane, art. 62).',
    'l4': '<b>Nowe budynki</b> — tylko układ z oddzielnym przewodem ochronnym PE (TN-S lub TT), zgodnie z rozporządzeniem w sprawie warunków technicznych, jakim powinny odpowiadać budynki.',
    'sos': 'Numery alarmowe w Polsce: <b>112</b> — ogólny, <b>999</b> — pogotowie ratunkowe, <b>991</b> — pogotowie energetyczne.',
    'footer': 'Obliczenia mają charakter orientacyjny. Ostateczny dobór urządzeń — wg obowiązujących norm PN-HD 60364 i projektu.',

    'err.two': 'Wypełnij dokładnie dwa pola, pozostałe zostaw puste.',
    'err.zero': 'Wartości muszą być większe od zera.',
    'res.u': 'Napięcie', 'res.i': 'Prąd', 'res.r': 'Rezystancja', 'res.p': 'Moc',
    'err.load': 'Sprawdź moc i cos φ (od 0,1 do 1).',
    'res.ib': 'Prąd obciążenia I<sub>B</sub>',
    'res.breaker': 'Wyłącznik',
    'res.goCable': 'Przekrój przewodu dobierz w zakładce „Dobór przewodu”.',
    'err.big63': 'Prąd powyżej 63 A — potrzebny projekt.',
    'err.noI': 'Wpisz prąd obciążenia.',
    'err.big35': 'Potrzebny przekrój powyżej 35 mm² — wg projektu.',
    'res.section': 'Przekrój',
    'res.check': 'Sprawdzenie',
    'res.tip': 'Przy kilku przewodach ułożonych obok siebie lub wysokiej temperaturze obciążalność spada — weź przekrój o stopień większy.',
    'err.drop': 'Wypełnij długość, prąd, przekrój i cos φ (od 0,1 do 1).',
    'res.loss': 'Spadek napięcia',
    'res.atLoad': 'Napięcie na odbiorniku',
    'res.ok': '✅ W granicach 3% (N SEP-E-002).',
    'res.bad': '❌ Ponad 3% — zwiększ przekrój lub skróć linię.',
  },

  // ===================================================================
  en: {
    'title': "Electrician's Helper — calculators and reference",
    'lang.label': 'Language',
    'tab.ohm': "Ohm's law & power",
    'tab.load': 'Load & breaker',
    'tab.cable': 'Cable sizing',
    'tab.drop': 'Voltage drop',
    'tab.colors': 'Wire colours',
    'tab.safety': 'Safety & regulations',
    'btn.calc': 'Calculate',
    'btn.clear': 'Clear',
    'btn.pick': 'Find size',
    'unit.V': 'V', 'unit.A': 'A', 'unit.Ohm': 'Ω', 'unit.W': 'W', 'unit.mm2': 'mm²',

    'ohm.hint': 'Enter <b>any two</b> values and the rest will be calculated.',
    'f.u': 'Voltage U, V',
    'f.i': 'Current I, A',
    'f.r': 'Resistance R, Ω',
    'f.p': 'Power P, W',

    'load.hint': 'Device current from its power, and the breaker rating (type B curve is standard for homes in Poland).',
    'load.power': 'Power, W',
    'load.cos': 'cos φ (power factor)',
    'net.label': 'Supply',
    'net.1': 'Single-phase 230 V',
    'net.3': 'Three-phase 400 V',

    'cable.hint': 'Copper, PVC insulation, 30 °C. Current-carrying capacity I<sub>z</sub> per PN-HD 60364-5-52 (tables B.52.2 and B.52.4). Protection check per PN-HD 60364-4-43: I<sub>B</sub> ≤ I<sub>n</sub> ≤ I<sub>z</sub>.',
    'cable.ib': 'Load current I<sub>B</sub>, A',
    'cable.method': 'Installation method',
    'm.A1': 'A1: in conduit in a thermally insulated wall',
    'm.B1': 'B1: single-core wires in conduit/trunking on a wall',
    'm.B2': 'B2: multi-core cable in conduit/trunking on a wall',
    'm.C': 'C: cable on a wall or under plaster',
    'cable.net1': 'Single-phase (2 loaded conductors)',
    'cable.net3': 'Three-phase (3 loaded conductors)',

    'drop.hint': 'N SEP-E-002 recommendation: no more than <b>3%</b> from the meter to the device.',
    'drop.formula': '1-phase: ΔU% = 200·L·I·cos φ / (γ·S·U) &nbsp;|&nbsp; 3-phase: ΔU% = 100·√3·L·I·cos φ / (γ·S·U)',
    'drop.l': 'Line length (one way) L, m',
    'drop.s': 'Conductor cross-section S, mm²',
    'drop.metal': 'Material',
    'metal.cu': 'Copper (γ = 56)',
    'metal.al': 'Aluminium (γ = 34)',

    'colors.hint': 'Per PN-EN 60445. Older Polish installations (before ~2004) may use other colours: e.g. the neutral/PEN was sometimes green-yellow.',
    'th.color': 'Colour', 'th.use': 'Function', 'th.mark': 'Marking',
    'c.brown': 'Brown', 'c.black': 'Black', 'c.grey': 'Grey', 'c.blue': 'Blue',
    'c.pe': 'Green-yellow', 'c.pen': 'Green-yellow + blue ends',
    'u.phase': 'Line (phase)', 'u.n': 'Neutral', 'u.pe': 'Protective earth',
    'u.pen': 'Combined N and PE (TN-C system)',
    'colors.warn': '⚠ Colour is a hint, not a guarantee! Always verify absence of voltage with a tester.',

    'safety.h5': '5 safety rules before work (PN-EN 50110-1)',
    'r1': '<b>Disconnect</b> completely, from all sides.',
    'r2': '<b>Secure</b> against reconnection and hang the sign “Nie załączać! Pracują ludzie” (Do not switch on! Work in progress).',
    'r3': '<b>Verify</b> absence of voltage with a working tester.',
    'r4': '<b>Earth and short-circuit</b> live parts where required.',
    'r5': '<b>Protect</b> against adjacent live parts.',
    'safety.hpl': 'Legal requirements in Poland',
    'l1': '<b>SEP certificate.</b> Working on installations requires a świadectwo kwalifikacyjne (qualification certificate): group G1, category <b>E</b> (operation) or <b>D</b> (supervision). Legal basis: Prawo energetyczne (Energy Law), art. 54.',
    'l2': '<b>30 mA RCD</b> (wyłącznik różnicowoprądowy) is mandatory for sockets up to 32 A and in bathrooms (PN-HD 60364-4-41 and 60364-7-701).',
    'l3': '<b>Installation inspection</b> in a building at least once every 5 years, with insulation resistance and protection effectiveness measurements (Prawo budowlane — Construction Law, art. 62).',
    'l4': '<b>New buildings</b> must use a system with a separate protective conductor PE (TN-S or TT), as required by the regulation on technical conditions for buildings (warunki techniczne).',
    'sos': 'Emergency numbers in Poland: <b>112</b> — general, <b>999</b> — ambulance, <b>991</b> — power grid emergency.',
    'footer': 'Calculations are for reference only. Final equipment selection must follow PN-HD 60364 and the design.',

    'err.two': 'Fill in exactly two fields and leave the rest empty.',
    'err.zero': 'Values must be greater than zero.',
    'res.u': 'Voltage', 'res.i': 'Current', 'res.r': 'Resistance', 'res.p': 'Power',
    'err.load': 'Check the power and cos φ (0.1 to 1).',
    'res.ib': 'Load current I<sub>B</sub>',
    'res.breaker': 'Breaker',
    'res.goCable': 'Find a matching cable size in the “Cable sizing” tab.',
    'err.big63': 'Current above 63 A — needs a proper design.',
    'err.noI': 'Enter the load current.',
    'err.big35': 'Needs more than 35 mm² — use a proper design.',
    'res.section': 'Cross-section',
    'res.check': 'Check',
    'res.tip': 'With several cables grouped together or high ambient temperature the capacity drops — choose one size larger.',
    'err.drop': 'Fill in length, current, cross-section and cos φ (0.1 to 1).',
    'res.loss': 'Voltage drop',
    'res.atLoad': 'Voltage at the device',
    'res.ok': '✅ Within 3% (N SEP-E-002).',
    'res.bad': '❌ Over 3% — increase the cross-section or shorten the line.',
  },

  // ===================================================================
  de: {
    'title': 'Elektriker-Helfer — Rechner und Nachschlagewerk',
    'lang.label': 'Sprache',
    'tab.ohm': 'Ohmsches Gesetz & Leistung',
    'tab.load': 'Last & LS-Schalter',
    'tab.cable': 'Kabelquerschnitt',
    'tab.drop': 'Spannungsfall',
    'tab.colors': 'Aderfarben',
    'tab.safety': 'Sicherheit & Vorschriften',
    'btn.calc': 'Berechnen',
    'btn.clear': 'Löschen',
    'btn.pick': 'Auswählen',
    'unit.V': 'V', 'unit.A': 'A', 'unit.Ohm': 'Ω', 'unit.W': 'W', 'unit.mm2': 'mm²',

    'ohm.hint': 'Geben Sie <b>zwei beliebige</b> Werte ein, der Rest wird berechnet.',
    'f.u': 'Spannung U, V',
    'f.i': 'Strom I, A',
    'f.r': 'Widerstand R, Ω',
    'f.p': 'Leistung P, W',

    'load.hint': 'Gerätestrom aus der Leistung und Nennstrom des Leitungsschutzschalters (Charakteristik B ist in Polen Standard für Wohnungen).',
    'load.power': 'Leistung, W',
    'load.cos': 'cos φ (Leistungsfaktor)',
    'net.label': 'Netz',
    'net.1': 'Einphasig 230 V',
    'net.3': 'Dreiphasig 400 V',

    'cable.hint': 'Kupfer, PVC-Isolierung, 30 °C. Strombelastbarkeit I<sub>z</sub> nach PN-HD 60364-5-52 (Tab. B.52.2 und B.52.4). Schutzbedingung nach PN-HD 60364-4-43: I<sub>B</sub> ≤ I<sub>n</sub> ≤ I<sub>z</sub>.',
    'cable.ib': 'Laststrom I<sub>B</sub>, A',
    'cable.method': 'Verlegeart',
    'm.A1': 'A1: im Rohr in wärmegedämmter Wand',
    'm.B1': 'B1: Einzeladern im Rohr/Kanal auf der Wand',
    'm.B2': 'B2: Mantelleitung im Rohr/Kanal auf der Wand',
    'm.C': 'C: Leitung auf der Wand oder unter Putz',
    'cable.net1': 'Einphasig (2 belastete Adern)',
    'cable.net3': 'Dreiphasig (3 belastete Adern)',

    'drop.hint': 'Empfehlung N SEP-E-002: vom Zähler bis zum Verbraucher höchstens <b>3 %</b>.',
    'drop.formula': '1-phasig: ΔU% = 200·L·I·cos φ / (γ·S·U) &nbsp;|&nbsp; 3-phasig: ΔU% = 100·√3·L·I·cos φ / (γ·S·U)',
    'drop.l': 'Leitungslänge (einfach) L, m',
    'drop.s': 'Leiterquerschnitt S, mm²',
    'drop.metal': 'Material',
    'metal.cu': 'Kupfer (γ = 56)',
    'metal.al': 'Aluminium (γ = 34)',

    'colors.hint': 'Nach PN-EN 60445. In älteren polnischen Anlagen (vor ca. 2004) können die Farben abweichen: z. B. war der Neutral-/PEN-Leiter teils grün-gelb.',
    'th.color': 'Farbe', 'th.use': 'Funktion', 'th.mark': 'Kennzeichnung',
    'c.brown': 'Braun', 'c.black': 'Schwarz', 'c.grey': 'Grau', 'c.blue': 'Blau',
    'c.pe': 'Grün-gelb', 'c.pen': 'Grün-gelb + blaue Enden',
    'u.phase': 'Außenleiter', 'u.n': 'Neutralleiter', 'u.pe': 'Schutzleiter',
    'u.pen': 'Kombinierter N- und PE-Leiter (TN-C-System)',
    'colors.warn': '⚠ Die Farbe ist ein Hinweis, keine Garantie! Spannungsfreiheit immer mit einem Prüfer feststellen.',

    'safety.h5': '5 Sicherheitsregeln vor der Arbeit (PN-EN 50110-1)',
    'r1': '<b>Freischalten</b> — allseitig.',
    'r2': '<b>Gegen Wiedereinschalten sichern</b> und das Schild „Nie załączać! Pracują ludzie“ (Nicht einschalten! Es wird gearbeitet) anbringen.',
    'r3': '<b>Spannungsfreiheit feststellen</b> mit einem funktionierenden Prüfer.',
    'r4': '<b>Erden und kurzschließen</b>, wo erforderlich.',
    'r5': '<b>Benachbarte, unter Spannung stehende Teile abdecken</b> oder abschranken.',
    'safety.hpl': 'Gesetzliche Anforderungen in Polen',
    'l1': '<b>SEP-Nachweis.</b> Für Arbeiten an Anlagen ist ein świadectwo kwalifikacyjne (Qualifikationsnachweis) nötig: Gruppe G1, Kategorie <b>E</b> (Betrieb) oder <b>D</b> (Aufsicht). Grundlage: Prawo energetyczne (Energiegesetz), Art. 54.',
    'l2': '<b>FI-Schutzschalter 30 mA</b> (wyłącznik różnicowoprądowy) ist Pflicht für Steckdosen bis 32 A und in Bädern (PN-HD 60364-4-41 und 60364-7-701).',
    'l3': '<b>Prüfung der Anlage</b> im Gebäude mindestens alle 5 Jahre, mit Messung des Isolationswiderstands und der Wirksamkeit der Schutzmaßnahmen (Prawo budowlane — Baugesetz, Art. 62).',
    'l4': '<b>Neubauten</b> nur mit separatem Schutzleiter PE (TN-S oder TT), gemäß der Verordnung über technische Bedingungen für Gebäude (warunki techniczne).',
    'sos': 'Notrufnummern in Polen: <b>112</b> — allgemein, <b>999</b> — Rettungsdienst, <b>991</b> — Störungsdienst des Stromnetzes.',
    'footer': 'Die Berechnungen dienen nur zur Orientierung. Die endgültige Auswahl erfolgt nach PN-HD 60364 und Planung.',

    'err.two': 'Füllen Sie genau zwei Felder aus, die übrigen bleiben leer.',
    'err.zero': 'Die Werte müssen größer als null sein.',
    'res.u': 'Spannung', 'res.i': 'Strom', 'res.r': 'Widerstand', 'res.p': 'Leistung',
    'err.load': 'Prüfen Sie Leistung und cos φ (0,1 bis 1).',
    'res.ib': 'Laststrom I<sub>B</sub>',
    'res.breaker': 'LS-Schalter',
    'res.goCable': 'Den passenden Querschnitt finden Sie im Tab „Kabelquerschnitt“.',
    'err.big63': 'Strom über 63 A — Berechnung nach Planung erforderlich.',
    'err.noI': 'Geben Sie den Laststrom ein.',
    'err.big35': 'Querschnitt über 35 mm² nötig — nach Planung.',
    'res.section': 'Querschnitt',
    'res.check': 'Prüfung',
    'res.tip': 'Bei Häufung mehrerer Leitungen oder hoher Umgebungstemperatur sinkt die Belastbarkeit — einen Querschnitt größer wählen.',
    'err.drop': 'Länge, Strom, Querschnitt und cos φ (0,1 bis 1) ausfüllen.',
    'res.loss': 'Spannungsfall',
    'res.atLoad': 'Spannung am Verbraucher',
    'res.ok': '✅ Innerhalb von 3 % (N SEP-E-002).',
    'res.bad': '❌ Über 3 % — Querschnitt erhöhen oder Leitung kürzen.',
  },

  // ===================================================================
  uk: {
    'title': 'Помічник електрика — калькулятори та довідник',
    'lang.label': 'Мова',
    'tab.ohm': 'Ом і потужність',
    'tab.load': 'Навантаження і автомат',
    'tab.cable': 'Підбір кабелю',
    'tab.drop': 'Спад напруги',
    'tab.colors': 'Маркування проводів',
    'tab.safety': 'Безпека і норми',
    'btn.calc': 'Розрахувати',
    'btn.clear': 'Очистити',
    'btn.pick': 'Підібрати',
    'unit.V': 'В', 'unit.A': 'А', 'unit.Ohm': 'Ом', 'unit.W': 'Вт', 'unit.mm2': 'мм²',

    'ohm.hint': 'Введіть <b>будь-які дві</b> величини, решта порахується автоматично.',
    'f.u': 'Напруга U, В',
    'f.i': 'Струм I, А',
    'f.r': 'Опір R, Ом',
    'f.p': 'Потужність P, Вт',

    'load.hint': 'Струм приладу за потужністю і номінал автомата (характеристика B — стандарт для житла в Польщі).',
    'load.power': 'Потужність, Вт',
    'load.cos': 'cos φ (коеф. потужності)',
    'net.label': 'Мережа',
    'net.1': 'Однофазна 230 В',
    'net.3': 'Трифазна 400 В',

    'cable.hint': 'Мідь, ізоляція ПВХ, 30 °C. Допустимий струм I<sub>z</sub> за PN-HD 60364-5-52 (табл. B.52.2 і B.52.4). Перевірка захисту за PN-HD 60364-4-43: I<sub>B</sub> ≤ I<sub>n</sub> ≤ I<sub>z</sub>.',
    'cable.ib': 'Струм навантаження I<sub>B</sub>, А',
    'cable.method': 'Спосіб прокладання',
    'm.A1': 'A1: у трубі в утепленій стіні',
    'm.B1': 'B1: проводи в трубі/каналі на стіні',
    'm.B2': 'B2: кабель у трубі/каналі на стіні',
    'm.C': 'C: кабель на стіні або під штукатуркою',
    'cable.net1': 'Однофазна (2 навантажені жили)',
    'cable.net3': 'Трифазна (3 навантажені жили)',

    'drop.hint': 'Рекомендація N SEP-E-002: від лічильника до приладу не більше <b>3%</b>.',
    'drop.formula': '1 фаза: ΔU% = 200·L·I·cos φ / (γ·S·U) &nbsp;|&nbsp; 3 фази: ΔU% = 100·√3·L·I·cos φ / (γ·S·U)',
    'drop.l': 'Довжина лінії (в один бік) L, м',
    'drop.s': 'Переріз жили S, мм²',
    'drop.metal': 'Матеріал',
    'metal.cu': 'Мідь (γ = 56)',
    'metal.al': 'Алюміній (γ = 34)',

    'colors.hint': 'За PN-EN 60445. Старі польські проводки (до ~2004 р.) можуть мати інші кольори: наприклад, нуль/PEN бував жовто-зеленим.',
    'th.color': 'Колір', 'th.use': 'Призначення', 'th.mark': 'Позначення',
    'c.brown': 'Коричневий', 'c.black': 'Чорний', 'c.grey': 'Сірий', 'c.blue': 'Синій',
    'c.pe': 'Жовто-зелений', 'c.pen': 'Жовто-зелений + сині кінці',
    'u.phase': 'Фаза', 'u.n': 'Нейтраль', 'u.pe': 'Захисний провідник',
    'u.pen': 'Суміщений N і PE (система TN-C)',
    'colors.warn': '⚠ Колір — підказка, а не гарантія! Завжди перевіряйте відсутність напруги тестером.',

    'safety.h5': '5 правил перед роботою (PN-EN 50110-1)',
    'r1': '<b>Вимкніть</b> напругу з усіх боків.',
    'r2': '<b>Заблокуйте</b> від повторного ввімкнення й повісьте табличку «Nie załączać! Pracują ludzie» (Не вмикати! Працюють люди).',
    'r3': '<b>Перевірте</b> відсутність напруги справним покажчиком.',
    'r4': '<b>Заземліть і закоротіть</b> струмовідні частини, якщо потрібно.',
    'r5': '<b>Огородіть</b> сусідні частини, що перебувають під напругою.',
    'safety.hpl': 'Що вимагає закон у Польщі',
    'l1': '<b>Посвідчення SEP.</b> Для роботи з установками потрібне świadectwo kwalifikacyjne: група G1, категорія <b>E</b> (експлуатація) або <b>D</b> (нагляд). Підстава: Prawo energetyczne, art. 54.',
    'l2': '<b>ПЗВ 30 мА</b> (wyłącznik różnicowoprądowy) обов’язковий для розеток до 32 А і для ванних кімнат (PN-HD 60364-4-41 і 60364-7-701).',
    'l3': '<b>Перевірка проводки</b> в будівлі — не рідше одного разу на 5 років, із замірами опору ізоляції та ефективності захисту (Prawo budowlane, art. 62).',
    'l4': '<b>Нові будівлі</b> — лише система з окремим захисним провідником PE (TN-S або TT), вимога rozporządzenia w sprawie warunków technicznych, jakim powinny odpowiadać budynki.',
    'sos': 'Екстрені номери в Польщі: <b>112</b> — загальний, <b>999</b> — швидка допомога, <b>991</b> — аварійна служба енергомережі.',
    'footer': 'Розрахунки мають довідковий характер. Остаточний вибір обладнання — за чинними нормами PN-HD 60364 і проєктом.',

    'err.two': 'Заповніть рівно два поля, решту залиште порожніми.',
    'err.zero': 'Значення мають бути більші за нуль.',
    'res.u': 'Напруга', 'res.i': 'Струм', 'res.r': 'Опір', 'res.p': 'Потужність',
    'err.load': 'Перевірте потужність і cos φ (від 0,1 до 1).',
    'res.ib': 'Струм навантаження I<sub>B</sub>',
    'res.breaker': 'Автомат',
    'res.goCable': 'Переріз кабелю підберіть на вкладці «Підбір кабелю».',
    'err.big63': 'Струм понад 63 А — потрібен розрахунок за проєктом.',
    'err.noI': 'Введіть струм навантаження.',
    'err.big35': 'Потрібен переріз понад 35 мм² — за проєктом.',
    'res.section': 'Переріз',
    'res.check': 'Перевірка',
    'res.tip': 'Якщо поруч прокладено кілька кабелів або спекотно — допустимий струм знижується, беріть переріз на щабель більший.',
    'err.drop': 'Заповніть довжину, струм, переріз і cos φ (від 0,1 до 1).',
    'res.loss': 'Спад напруги',
    'res.atLoad': 'Напруга на приладі',
    'res.ok': '✅ У межах 3% (N SEP-E-002).',
    'res.bad': '❌ Понад 3% — збільште переріз або вкоротіть лінію.',
  },
};

// Какой формат чисел у каждого языка (запятая или точка, пробелы в тысячах)
const LOCALES = { ru: 'ru-RU', pl: 'pl-PL', en: 'en-GB', de: 'de-DE', uk: 'uk-UA' };

// Текущий язык (меняет функция applyLanguage)
let currentLang = 'ru';

// t('ключ') — вернуть перевод на текущем языке.
// Если перевода нет — берём русский, а если и его нет — показываем сам ключ (так ошибку легко заметить).
function t(key) {
  return I18N[currentLang][key] ?? I18N.ru[key] ?? key;
}

// Переводит всю страницу на язык lang
function applyLanguage(lang) {
  if (!I18N[lang]) lang = 'ru';
  currentLang = lang;
  document.documentElement.lang = lang;   // <html lang="..."> — важно для браузера и озвучки
  document.title = t('title');
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.innerHTML = t(el.dataset.i18n);     // innerHTML — потому что в переводах есть <b> и <sub>
  });
  document.getElementById('lang').setAttribute('aria-label', t('lang.label'));
}

// Выбираем язык при первом входе:
// 1) тот, что пользователь выбрал раньше (хранится в браузере);
// 2) иначе — язык телефона/компьютера, если он у нас есть;
// 3) иначе — русский.
function detectLanguage() {
  try {
    const saved = localStorage.getItem('lang');
    if (I18N[saved]) return saved;
  } catch (e) { /* хранилище может быть недоступно — не страшно */ }
  const browser = (navigator.language || 'ru').slice(0, 2).toLowerCase();
  return I18N[browser] ? browser : 'ru';
}

// Запоминаем выбор пользователя
function saveLanguage(lang) {
  try { localStorage.setItem('lang', lang); } catch (e) { /* не страшно */ }
}
