"""
electric.py — калькулятор электрика в консоли (те же формулы, что на сайте).

Запуск:  python3 electric.py
Выберите пункт меню цифрой, введите числа, получите ответ.

Что здесь можно изучить:
  • функции (def) — каждая считает одну вещь;
  • списки и словари — таблицы автоматов и кабелей;
  • ввод/вывод (input, print) и проверку ошибок (try/except).
"""

import math

# ---------------- ДАННЫЕ (как в js/app.js) ----------------
BREAKERS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400]
FUSES_GG = [2, 4, 6, 10, 13, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630]
FUSES_DC = [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500]

SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240]
# Допустимый ток Iz, А (медь, ПВХ) по PN-HD 60364-5-52.
# Ключ: (способ прокладки, число нагруженных жил)
IZ = {
    ("C", 2): [19.5, 27, 36, 46, 63, 85, 112, 138, 168, 213, 258, 299, 344, 392, 461],
    ("C", 3): [17.5, 24, 32, 41, 57, 76, 96, 119, 144, 184, 223, 259, 299, 341, 403],
    ("E", 2): [22, 30, 40, 51, 70, 94, 119, 148, 180, 232, 282, 328, 379, 434, 514],
    ("E", 3): [18.5, 25, 34, 43, 60, 80, 101, 126, 153, 196, 238, 276, 319, 364, 430],
    ("D", 2): [22, 29, 37, 46, 60, 78, 99, 119, 140, 173, 204, 231, 261, 292, 336],
    ("D", 3): [18, 24, 30, 38, 50, 64, 82, 98, 116, 143, 169, 192, 217, 243, 280],
}
AMBIENT = {"C": 30, "E": 30, "D": 20}   # температура среды для таблиц, °C
GAMMA = {"cu": 56, "al": 34}             # проводимость, м/(Ом·мм²)
RHO20 = {"cu": 0.0178, "al": 0.0286}     # удельное сопротивление при 20 °C
ALPHA = {"cu": 0.00393, "al": 0.00403}   # температурный коэффициент
DEFAULT_VOLTAGE = {"dc": 24, "ac1": 230, "ac3": 400}


# ---------------- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ----------------
def ask_number(prompt, default=None):
    """Спрашивает число. Пустой ввод — значение по умолчанию (если есть)."""
    while True:
        hint = f" [{default}]" if default is not None else ""
        text = input(f"{prompt}{hint}: ").strip().replace(",", ".")
        if text == "" and default is not None:
            return float(default)
        try:
            value = float(text)
            if value > 0:
                return value
            print("  Число должно быть больше нуля.")
        except ValueError:
            print("  Это не число, попробуйте ещё раз.")


def ask_choice(prompt, options):
    """Выбор из списка: options = {'ac1': 'AC 1 фаза', ...}. Возвращает ключ."""
    keys = list(options)
    for n, key in enumerate(keys, 1):
        print(f"  {n}) {options[key]}")
    while True:
        text = input(f"{prompt} [1]: ").strip() or "1"
        if text.isdigit() and 1 <= int(text) <= len(keys):
            return keys[int(text) - 1]
        print("  Введите номер из списка.")


def first_at_least(values, need):
    """Первое значение из списка, которое не меньше need (или None)."""
    return next((v for v in values if v >= need), None)


def loaded_conductors(sys):
    """DC и 1 фаза — 2 нагруженные жилы, 3 фазы — 3."""
    return 3 if sys == "ac3" else 2


def current_from_power(p, u, sys, cos):
    """Ток по мощности: DC — P/U, 1 фаза — P/(U·cos φ), 3 фазы — P/(√3·U·cos φ)."""
    if sys == "dc":
        return p / u
    k = math.sqrt(3) if sys == "ac3" else 1
    return p / (k * u * cos)


def voltage_drop(sys, length, i, s, mat="cu", cos=1.0):
    """Потеря напряжения в вольтах: k·L·I·cos φ / (γ·S), k = 2 (DC, 1 фаза) или √3 (3 фазы)."""
    k = math.sqrt(3) if sys == "ac3" else 2
    if sys == "dc":
        cos = 1.0
    return k * length * i * cos / (GAMMA[mat] * s)


SYSTEMS = {"ac1": "AC 1 фаза (230 В)", "ac3": "AC 3 фазы (400 В)", "dc": "DC постоянный"}


# ---------------- КАЛЬКУЛЯТОРЫ ----------------
def ohm():
    """Закон Ома: из любых двух величин находим остальные."""
    print("\nВведите ровно ДВЕ величины, остальные оставьте пустыми.")
    vals = {}
    for key, name in [("u", "Напряжение U, В"), ("i", "Ток I, А"), ("r", "Сопротивление R, Ом"), ("p", "Мощность P, Вт")]:
        text = input(f"{name}: ").strip().replace(",", ".")
        if text:
            vals[key] = float(text)
    if len(vals) != 2:
        print("Нужно ровно два значения.")
        return
    u, i, r, p = (vals.get(k) for k in "uirp")
    if u and i: pass
    elif u and r: i = u / r
    elif u and p: i = p / u
    elif i and r: u = i * r
    elif i and p: u = p / i
    else: u, i = math.sqrt(p * r), math.sqrt(p / r)
    print(f"U = {u:.2f} В   I = {i:.2f} А   R = {u / i:.2f} Ом   P = {u * i:.2f} Вт")


def load_breaker():
    """Ток нагрузки по мощности и подходящий автомат."""
    p = ask_number("Мощность, Вт")
    sys = ask_choice("Род тока", SYSTEMS)
    u = ask_number("Напряжение, В", DEFAULT_VOLTAGE[sys])
    cos = 1.0 if sys == "dc" else ask_number("cos φ", 0.95)
    kind = ask_choice("Тип нагрузки", {"B": "Лампы, нагреватели (B)", "C": "Двигатели (C)", "D": "Сварка, компрессоры (D)"})
    i = current_from_power(p, u, sys, cos)
    rating = first_at_least(BREAKERS, i)
    if rating is None:
        print("Ток слишком большой — нужен проект.")
        return
    print(f"Ток: {i:.2f} А  →  Поставьте автомат {kind}{rating}  (загрузка {i / rating * 100:.0f}%)")


def fuse():
    """Подбор плавкого предохранителя."""
    kind = ask_choice("Что защищаем", {"gG": "Кабель и обычная нагрузка (gG)", "motor": "Двигатель", "dc": "Постоянный ток"})
    ib = ask_number("Ток нагрузки IB, А")
    if kind == "gG":
        rating = first_at_least(FUSES_GG, ib)
        print(f"Поставьте предохранитель gG {rating} А. Кабель должен иметь Iz ≥ {rating / 0.9:.1f} А (In ≤ 0,9·Iz).")
    elif kind == "motor":
        kr = ask_number("Кратность пускового тока", 6)
        alpha = 2.5 if ask_choice("Пуск", {"l": "Лёгкий (α = 2,5)", "h": "Тяжёлый (α = 1,8)"}) == "l" else 1.8
        need = max(ib, kr * ib / alpha)
        print(f"Пусковой ток ≈ {kr * ib:.0f} А. Поставьте gG {first_at_least(FUSES_GG, need)} А "
              f"или aM {first_at_least(FUSES_GG, ib)} А.")
    else:
        print(f"Поставьте предохранитель DC {first_at_least(FUSES_DC, 1.25 * ib)} А (правило In ≥ 1,25·IB).")


def cable():
    """Сечение кабеля по току (не перегреется) и по потере напряжения."""
    sys = ask_choice("Род тока", SYSTEMS)
    u = ask_number("Напряжение, В", DEFAULT_VOLTAGE[sys])
    ib = ask_number("Ток нагрузки, А")
    length = ask_number("Длина в одну сторону, м")
    method = ask_choice("Прокладка", {"C": "На стене/конструкции", "E": "На лотке/в воздухе", "D": "В трубе в земле"})
    limit = ask_number("Допустимая потеря, %", 3)
    rating = first_at_least(BREAKERS, ib)
    table = IZ[(method, loaded_conductors(sys))]
    k_i = next((k for k, iz in enumerate(table) if iz >= rating), None)
    k_d = next((k for k, s in enumerate(SECTIONS) if voltage_drop(sys, length, ib, s) / u * 100 <= limit), None)
    if k_i is None or k_d is None:
        print("Нужно сечение больше 240 мм² — по проекту.")
        return
    k = max(k_i, k_d)
    drop = voltage_drop(sys, length, ib, SECTIONS[k]) / u * 100
    print(f"Минимальное сечение: {SECTIONS[k]} мм² (по току {SECTIONS[k_i]}, по потере {SECTIONS[k_d]})")
    print(f"Автомат: {rating} А, Iz = {table[k]} А, потеря напряжения {drop:.2f}%")


def heat():
    """Температура жилы и потери в кабеле (ПВХ, до 70 °C)."""
    i = ask_number("Ток, А")
    s = ask_number("Сечение, мм²", 2.5)
    if s not in SECTIONS:
        print("Выберите стандартное сечение:", SECTIONS)
        return
    length = ask_number("Длина, м", 20)
    mat = ask_choice("Материал", {"cu": "Медь", "al": "Алюминий"})
    method = ask_choice("Прокладка", {"C": "На стене", "E": "На лотке", "D": "В земле"})
    sys = ask_choice("Род тока", SYSTEMS)
    n = loaded_conductors(sys)
    iz = IZ[(method, n)][SECTIONS.index(s)] * (0.78 if mat == "al" else 1)
    amb = AMBIENT[method]
    theta = amb + (70 - amb) * (i / iz) ** 2          # нагрев растёт как квадрат тока
    r = RHO20[mat] / s * (1 + ALPHA[mat] * (theta - 20))
    loss = n * i * i * r * length                      # P = n · I² · R
    status = "норма" if theta <= 60 else "близко к пределу" if theta <= 70 else "ПЕРЕГРЕВ"
    print(f"Температура жилы: {theta:.0f} °C ({status}), допустимый ток {iz:.1f} А")
    print(f"Потери в кабеле: {loss:.0f} Вт ({loss / length:.2f} Вт/м)")


def drop():
    """Потеря напряжения в линии."""
    sys = ask_choice("Род тока", SYSTEMS)
    u = ask_number("Напряжение, В", DEFAULT_VOLTAGE[sys])
    i = ask_number("Ток, А")
    length = ask_number("Длина в одну сторону, м")
    s = ask_number("Сечение, мм²")
    mat = ask_choice("Материал", {"cu": "Медь", "al": "Алюминий"})
    cos = 1.0 if sys == "dc" else ask_number("cos φ", 1)
    du = voltage_drop(sys, length, i, s, mat, cos)
    pct = du / u * 100
    print(f"Потеря: {du:.2f} В ({pct:.2f}%), у потребителя {u - du:.1f} В — "
          f"{'в пределах 3%' if pct <= 3 else 'больше 3%, увеличьте сечение'}")


# ---------------- МЕНЮ ----------------
MENU = {
    "1": ("Закон Ома", ohm),
    "2": ("Нагрузка и автомат", load_breaker),
    "3": ("Подбор предохранителя", fuse),
    "4": ("Подбор кабеля", cable),
    "5": ("Нагрев кабеля", heat),
    "6": ("Потеря напряжения", drop),
}

def main():
    while True:
        print("\n=== Электрик-Помощник ===")
        for key, (name, _) in MENU.items():
            print(f" {key}) {name}")
        print(" 0) Выход")
        choice = input("Выбор: ").strip()
        if choice == "0":
            break
        if choice in MENU:
            MENU[choice][1]()
        else:
            print("Нет такого пункта.")


# Этот блок срабатывает, только если файл запущен напрямую (а не подключён из другого файла)
if __name__ == "__main__":
    main()
