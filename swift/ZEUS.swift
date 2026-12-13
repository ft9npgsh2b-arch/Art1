// ZEUS.swift — калькулятор электрика в консоли на Swift (те же формулы, что на сайте).
//
// Запуск на Mac (Swift входит в Xcode) или в Linux со Swift:
//     swift ZEUS.swift
// Или собрать программу:
//     swiftc -O ZEUS.swift -o zeus && ./zeus
//
// Что здесь можно изучить:
//   • enum — набор вариантов (род тока);
//   • функции с метками аргументов (current(power:voltage:...));
//   • Optional (Double?) — значение, которого может не быть;
//   • String(format:) — вывод чисел с нужным числом знаков.

import Foundation

// ---------------- ДАННЫЕ ----------------
let breakers: [Double] = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400]
let fusesGG: [Double] = [2, 4, 6, 10, 13, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630]
let fusesDC: [Double] = [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500]
let sections: [Double] = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240]
// Допустимый ток Iz, А (медь, ПВХ), PN-HD 60364-5-52. Ключ: способ прокладки + число нагруженных жил
let iz: [String: [Double]] = [
    "C2": [19.5, 27, 36, 46, 63, 85, 112, 138, 168, 213, 258, 299, 344, 392, 461],
    "C3": [17.5, 24, 32, 41, 57, 76, 96, 119, 144, 184, 223, 259, 299, 341, 403],
    "E2": [22, 30, 40, 51, 70, 94, 119, 148, 180, 232, 282, 328, 379, 434, 514],
    "E3": [18.5, 25, 34, 43, 60, 80, 101, 126, 153, 196, 238, 276, 319, 364, 430],
    "D2": [22, 29, 37, 46, 60, 78, 99, 119, 140, 173, 204, 231, 261, 292, 336],
    "D3": [18, 24, 30, 38, 50, 64, 82, 98, 116, 143, 169, 192, 217, 243, 280],
]

// Род тока
enum Supply: Int {
    case ac1 = 0, ac3, dc
    var defaultVoltage: Double { self == .ac1 ? 230 : self == .ac3 ? 400 : 24 }
    var loadedConductors: Int { self == .ac3 ? 3 : 2 }
}

// ---------------- ФОРМУЛЫ ----------------
/// Ток по мощности: DC — P/U, 1 фаза — P/(U·cos φ), 3 фазы — P/(√3·U·cos φ)
func current(power p: Double, voltage u: Double, supply: Supply, cos: Double) -> Double {
    switch supply {
    case .dc: return p / u
    case .ac1: return p / (u * cos)
    case .ac3: return p / (3.0.squareRoot() * u * cos)
    }
}

/// Потеря напряжения, В: k·L·I·cos φ / (γ·S)
func voltageDrop(supply: Supply, length: Double, current i: Double, section s: Double, gamma: Double = 56, cos: Double = 1) -> Double {
    let k = supply == .ac3 ? 3.0.squareRoot() : 2.0
    return k * length * i * (supply == .dc ? 1 : cos) / (gamma * s)
}

/// Первое значение ряда не меньше need (nil — если такого нет)
func firstAtLeast(_ list: [Double], _ need: Double) -> Double? { list.first { $0 >= need } }

func f(_ x: Double, _ digits: Int = 2) -> String { String(format: "%.\(digits)f", x) }

// ---------------- ВВОД ----------------
func askNumber(_ prompt: String, _ def: Double? = nil) -> Double {
    while true {
        print(prompt + (def.map { " [\(f($0, 2))]" } ?? "") + ": ", terminator: "")
        let text = (readLine() ?? "").trimmingCharacters(in: .whitespaces).replacingOccurrences(of: ",", with: ".")
        if text.isEmpty, let d = def { return d }
        if let v = Double(text), v > 0 { return v }
        print("  Введите положительное число.")
    }
}

func askChoice(_ prompt: String, _ options: [String]) -> Int {
    for (n, o) in options.enumerated() { print("  \(n + 1)) \(o)") }
    while true {
        print("\(prompt) [1]: ", terminator: "")
        let text = (readLine() ?? "").trimmingCharacters(in: .whitespaces)
        if text.isEmpty { return 0 }
        if let k = Int(text), (1...options.count).contains(k) { return k - 1 }
        print("  Введите номер из списка.")
    }
}

func askSupply() -> Supply {
    Supply(rawValue: askChoice("Род тока", ["AC 1 фаза (230 В)", "AC 3 фазы (400 В)", "DC постоянный"])) ?? .ac1
}

// ---------------- КАЛЬКУЛЯТОРЫ ----------------
func ohm() {
    print("Закон Ома: введите напряжение и мощность.")
    let u = askNumber("Напряжение U, В"), p = askNumber("Мощность P, Вт")
    let i = p / u
    print("I = \(f(i)) А, R = \(f(u / i)) Ом")
}

func loadBreaker() {
    let p = askNumber("Мощность, Вт")
    let s = askSupply()
    let u = askNumber("Напряжение, В", s.defaultVoltage)
    let cos = s == .dc ? 1 : askNumber("cos φ", 0.95)
    let kind = ["B", "C", "D"][askChoice("Тип нагрузки", ["Лампы, нагреватели (B)", "Двигатели (C)", "Сварка, компрессоры (D)"])]
    let i = current(power: p, voltage: u, supply: s, cos: cos)
    guard let rating = firstAtLeast(breakers, i) else { print("Ток слишком большой — нужен проект."); return }
    print("Ток: \(f(i)) А  ->  Поставьте автомат \(kind)\(f(rating, 0))  (загрузка \(f(i / rating * 100, 0))%)")
}

func fuse() {
    let kind = askChoice("Что защищаем", ["Кабель и обычная нагрузка (gG)", "Двигатель", "Постоянный ток"])
    let ib = askNumber("Ток нагрузки IB, А")
    switch kind {
    case 0:
        let r = firstAtLeast(fusesGG, ib) ?? 0
        print("Поставьте gG \(f(r, 0)) А. Кабель должен иметь Iz >= \(f(r / 0.9, 1)) А.")
    case 1:
        let kr = askNumber("Кратность пускового тока", 6)
        let alpha = askChoice("Пуск", ["Лёгкий (a = 2,5)", "Тяжёлый (a = 1,8)"]) == 0 ? 2.5 : 1.8
        let need = max(ib, kr * ib / alpha)
        print("Поставьте gG \(f(firstAtLeast(fusesGG, need) ?? 0, 0)) А или aM \(f(firstAtLeast(fusesGG, ib) ?? 0, 0)) А.")
    default:
        print("Поставьте предохранитель DC \(f(firstAtLeast(fusesDC, 1.25 * ib) ?? 0, 1)) А.")
    }
}

func cable() {
    let s = askSupply()
    let u = askNumber("Напряжение, В", s.defaultVoltage)
    let ib = askNumber("Ток нагрузки, А")
    let len = askNumber("Длина в одну сторону, м")
    let m = ["C", "E", "D"][askChoice("Прокладка", ["На стене/конструкции", "На лотке/в воздухе", "В трубе в земле"])]
    let limit = askNumber("Допустимая потеря, %", 3)
    guard let rating = firstAtLeast(breakers, ib), let table = iz[m + String(s.loadedConductors)] else { print("Ток слишком большой."); return }
    let kI = table.firstIndex { $0 >= rating }
    let kD = sections.firstIndex { voltageDrop(supply: s, length: len, current: ib, section: $0) / u * 100 <= limit }
    guard let ki = kI, let kd = kD else { print("Нужно сечение больше 240 мм2 — по проекту."); return }
    let k = max(ki, kd)
    let drop = voltageDrop(supply: s, length: len, current: ib, section: sections[k]) / u * 100
    print("Минимальное сечение: \(sections[k]) мм2 (по току \(sections[ki]), по потере \(sections[kd]))")
    print("Автомат \(f(rating, 0)) А, Iz = \(table[k]) А, потеря \(f(drop))%")
}

func drop() {
    let s = askSupply()
    let u = askNumber("Напряжение, В", s.defaultVoltage)
    let i = askNumber("Ток, А")
    let len = askNumber("Длина в одну сторону, м")
    let sec = askNumber("Сечение, мм2")
    let gamma = askChoice("Материал", ["Медь", "Алюминий"]) == 0 ? 56.0 : 34.0
    let cos = s == .dc ? 1 : askNumber("cos φ", 1)
    let du = voltageDrop(supply: s, length: len, current: i, section: sec, gamma: gamma, cos: cos)
    let pct = du / u * 100
    print("Потеря: \(f(du)) В (\(f(pct))%), у потребителя \(f(u - du)) В — " + (pct <= 3 ? "в пределах 3%" : "больше 3%, увеличьте сечение"))
}

// ---------------- МЕНЮ ----------------
let menu: [(String, () -> Void)] = [
    ("Закон Ома", ohm), ("Нагрузка и автомат", loadBreaker), ("Предохранитель", fuse),
    ("Подбор кабеля", cable), ("Потеря напряжения", drop),
]
mainLoop: while true {
    print("\n=== ZEUS (Swift) ===")
    for (n, item) in menu.enumerated() { print(" \(n + 1)) \(item.0)") }
    print(" 0) Выход\nВыбор: ", terminator: "")
    guard let line = readLine(), line != "0" else { break mainLoop }
    if let k = Int(line), (1...menu.count).contains(k) { menu[k - 1].1() } else { print("Нет такого пункта.") }
}
