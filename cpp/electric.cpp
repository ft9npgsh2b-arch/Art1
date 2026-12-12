/*
  electric.cpp — калькулятор электрика в консоли на C++ (те же формулы, что на сайте).

  Сборка и запуск:
      g++ -std=c++17 -O2 -o electric electric.cpp
      ./electric          (в Windows: electric.exe)

  Что здесь можно изучить:
    • функции и типы (double, int, std::string);
    • std::vector — массивы, std::map — таблицы;
    • проверку ввода и цикл меню (while, switch).
*/
#include <cmath>
#include <iomanip>
#include <iostream>
#include <map>
#include <optional>
#include <string>
#include <vector>

using namespace std;

// ---------------- ДАННЫЕ ----------------
const vector<double> BREAKERS = {6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400};
const vector<double> FUSES_GG = {2, 4, 6, 10, 13, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630};
const vector<double> FUSES_DC = {1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500};
const vector<double> SECTIONS = {1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240};

// Допустимый ток Iz, А (медь, ПВХ), PN-HD 60364-5-52. Ключ: способ + число нагруженных жил, например "C2"
const map<string, vector<double>> IZ = {
    {"C2", {19.5, 27, 36, 46, 63, 85, 112, 138, 168, 213, 258, 299, 344, 392, 461}},
    {"C3", {17.5, 24, 32, 41, 57, 76, 96, 119, 144, 184, 223, 259, 299, 341, 403}},
    {"E2", {22, 30, 40, 51, 70, 94, 119, 148, 180, 232, 282, 328, 379, 434, 514}},
    {"E3", {18.5, 25, 34, 43, 60, 80, 101, 126, 153, 196, 238, 276, 319, 364, 430}},
    {"D2", {22, 29, 37, 46, 60, 78, 99, 119, 140, 173, 204, 231, 261, 292, 336}},
    {"D3", {18, 24, 30, 38, 50, 64, 82, 98, 116, 143, 169, 192, 217, 243, 280}},
};
enum class Sys { AC1, AC3, DC };

// ---------------- ВСПОМОГАТЕЛЬНЫЕ ----------------
// Спрашивает число > 0. Пустой ввод — значение по умолчанию (если def > 0)
double askNumber(const string& prompt, double def = 0) {
    while (true) {
        cout << prompt;
        if (def > 0) cout << " [" << def << "]";
        cout << ": ";
        string text;
        getline(cin, text);
        for (char& c : text) if (c == ',') c = '.';      // разрешаем запятую
        if (text.empty() && def > 0) return def;
        try {
            double v = stod(text);
            if (v > 0) return v;
        } catch (...) {}
        cout << "  Введите положительное число.\n";
    }
}

// Выбор пункта из списка, возвращает номер с 0
int askChoice(const string& prompt, const vector<string>& options) {
    for (size_t n = 0; n < options.size(); ++n) cout << "  " << n + 1 << ") " << options[n] << "\n";
    while (true) {
        cout << prompt << " [1]: ";
        string text;
        getline(cin, text);
        if (text.empty()) return 0;
        try {
            int k = stoi(text);
            if (k >= 1 && k <= (int)options.size()) return k - 1;
        } catch (...) {}
        cout << "  Введите номер из списка.\n";
    }
}

// Первое значение из списка не меньше need (optional — «может не быть»)
optional<double> firstAtLeast(const vector<double>& values, double need) {
    for (double v : values) if (v >= need) return v;
    return nullopt;
}

Sys askSys() { return static_cast<Sys>(askChoice("Род тока", {"AC 1 фаза (230 В)", "AC 3 фазы (400 В)", "DC постоянный"})); }
double defaultVoltage(Sys s) { return s == Sys::AC1 ? 230 : s == Sys::AC3 ? 400 : 24; }
int loadedConductors(Sys s) { return s == Sys::AC3 ? 3 : 2; }

double currentFromPower(double p, double u, Sys s, double cos) {
    if (s == Sys::DC) return p / u;
    double k = s == Sys::AC3 ? sqrt(3.0) : 1.0;
    return p / (k * u * cos);
}

// Потеря напряжения, В: k·L·I·cos φ / (γ·S)
double voltageDrop(Sys s, double len, double i, double sec, double gamma = 56, double cos = 1) {
    double k = s == Sys::AC3 ? sqrt(3.0) : 2.0;
    if (s == Sys::DC) cos = 1;
    return k * len * i * cos / (gamma * sec);
}

// ---------------- КАЛЬКУЛЯТОРЫ ----------------
void loadBreaker() {
    double p = askNumber("Мощность, Вт");
    Sys s = askSys();
    double u = askNumber("Напряжение, В", defaultVoltage(s));
    double cos = s == Sys::DC ? 1 : askNumber("cos φ", 0.95);
    const string kinds[] = {"B", "C", "D"};
    string kind = kinds[askChoice("Тип нагрузки", {"Лампы, нагреватели (B)", "Двигатели (C)", "Сварка, компрессоры (D)"})];
    double i = currentFromPower(p, u, s, cos);
    auto rating = firstAtLeast(BREAKERS, i);
    if (!rating) { cout << "Ток слишком большой — нужен проект.\n"; return; }
    cout << fixed << setprecision(2) << "Ток: " << i << " А  ->  Поставьте автомат " << kind
         << setprecision(0) << *rating << "  (загрузка " << i / *rating * 100 << "%)\n";
}

void fuse() {
    int kind = askChoice("Что защищаем", {"Кабель и обычная нагрузка (gG)", "Двигатель", "Постоянный ток"});
    double ib = askNumber("Ток нагрузки IB, А");
    cout << fixed << setprecision(1);
    if (kind == 0) {
        double r = *firstAtLeast(FUSES_GG, ib);
        cout << "Поставьте gG " << r << " А. Кабель должен иметь Iz >= " << r / 0.9 << " А.\n";
    } else if (kind == 1) {
        double kr = askNumber("Кратность пускового тока", 6);
        double alpha = askChoice("Пуск", {"Лёгкий (a = 2,5)", "Тяжёлый (a = 1,8)"}) == 0 ? 2.5 : 1.8;
        double need = max(ib, kr * ib / alpha);
        cout << "Поставьте gG " << *firstAtLeast(FUSES_GG, need) << " А или aM " << *firstAtLeast(FUSES_GG, ib) << " А.\n";
    } else {
        cout << "Поставьте предохранитель DC " << *firstAtLeast(FUSES_DC, 1.25 * ib) << " А.\n";
    }
}

void cable() {
    Sys s = askSys();
    double u = askNumber("Напряжение, В", defaultVoltage(s));
    double ib = askNumber("Ток нагрузки, А");
    double len = askNumber("Длина в одну сторону, м");
    const string methods[] = {"C", "E", "D"};
    string m = methods[askChoice("Прокладка", {"На стене/конструкции", "На лотке/в воздухе", "В трубе в земле"})];
    double limit = askNumber("Допустимая потеря, %", 3);
    auto rating = firstAtLeast(BREAKERS, ib);
    if (!rating) { cout << "Ток слишком большой.\n"; return; }
    const auto& table = IZ.at(m + to_string(loadedConductors(s)));
    int kI = -1, kD = -1;
    for (size_t k = 0; k < SECTIONS.size(); ++k) {
        if (kI < 0 && table[k] >= *rating) kI = (int)k;
        if (kD < 0 && voltageDrop(s, len, ib, SECTIONS[k]) / u * 100 <= limit) kD = (int)k;
    }
    if (kI < 0 || kD < 0) { cout << "Нужно сечение больше 240 мм2 — по проекту.\n"; return; }
    int k = max(kI, kD);
    cout << "Минимальное сечение: " << SECTIONS[k] << " мм2 (по току " << SECTIONS[kI] << ", по потере " << SECTIONS[kD] << ")\n"
         << "Автомат " << *rating << " А, Iz = " << table[k]
         << " А, потеря " << fixed << setprecision(2) << voltageDrop(s, len, ib, SECTIONS[k]) / u * 100 << "%\n";
}

void drop() {
    Sys s = askSys();
    double u = askNumber("Напряжение, В", defaultVoltage(s));
    double i = askNumber("Ток, А");
    double len = askNumber("Длина в одну сторону, м");
    double sec = askNumber("Сечение, мм2");
    double gamma = askChoice("Материал", {"Медь", "Алюминий"}) == 0 ? 56 : 34;
    double cos = s == Sys::DC ? 1 : askNumber("cos φ", 1);
    double du = voltageDrop(s, len, i, sec, gamma, cos);
    double pct = du / u * 100;
    cout << fixed << setprecision(2) << "Потеря: " << du << " В (" << pct << "%), у потребителя " << u - du << " В — "
         << (pct <= 3 ? "в пределах 3%" : "больше 3%, увеличьте сечение") << "\n";
}

void ohm() {
    cout << "Закон Ома: введите напряжение и мощность.\n";
    double u = askNumber("Напряжение U, В"), p = askNumber("Мощность P, Вт");
    double i = p / u;
    cout << fixed << setprecision(2) << "I = " << i << " А, R = " << u / i << " Ом\n";
}

// ---------------- МЕНЮ ----------------
int main() {
    while (true) {
        cout << "\n=== Электрик-Помощник (C++) ===\n"
             << " 1) Закон Ома\n 2) Нагрузка и автомат\n 3) Предохранитель\n 4) Подбор кабеля\n 5) Потеря напряжения\n 0) Выход\nВыбор: ";
        string c;
        if (!getline(cin, c) || c == "0") break;
        switch (c.empty() ? -1 : c[0]) {
            case '1': ohm(); break;
            case '2': loadBreaker(); break;
            case '3': fuse(); break;
            case '4': cable(); break;
            case '5': drop(); break;
            default: cout << "Нет такого пункта.\n";
        }
    }
    return 0;
}
