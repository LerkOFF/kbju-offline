#!/usr/bin/env python3
"""Сборка базы продуктов КБЖУ.

Источники:
  db/src/generic.csv    продукты без марки (средние значения таблиц состава)
  db/src/brands.csv     товары с марками, которых нет в Open Food Facts (цифры с упаковки)
  выгрузка Open Food Facts (лицензия ODbL): полный CSV
  https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz
  или папка страниц от tools/off_fetch.py
  или db/products.csv прошлой сборки: товары Open Food Facts берутся из него, остальное из db/src

Результат:
  assets/products.db    база, которая едет в приложение: products, поиск products_fts, meta
  db/products.csv       то же одной таблицей

    python3 db/tools/build.py <en.openfoodfacts.org.products.csv.gz, папка страниц или db/products.csv>

Порядок в поиске (поле rank): 0 главный продукт без марки («мука» - пшеничная высшего сорта),
1 остальные без марки, 2 товары с маркой, 3 товары без марки.
"""
import csv
import glob
import gzip
import html
import json
import os
import re
import sqlite3
import sys

import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # папка db/
DB_PATH = os.path.join(ROOT, '..', 'assets', 'products.db')
CYR = re.compile('[а-яё]', re.I)
UKR = re.compile('[іїєґ]', re.I)
LOCAL = {'en:russia', 'en:belarus', 'en:kazakhstan'}
# кириллица этих стран не наша: болгарские, сербские, украинские товары берём, только если они продаются у нас
FOREIGN_CYR = {'en:bulgaria', 'en:serbia', 'en:north-macedonia', 'en:montenegro', 'en:bosnia-and-herzegovina', 'en:ukraine'}

# Категория товара по тегам Open Food Facts: первый совпавший ключ
CATS = [
    (('en:milks', 'en:kefir', 'en:fermented-milk', 'en:yogurt', 'en:cottage-cheese', 'en:quark', 'en:sour-cream',
      'en:cheese', 'en:dairies', 'en:creams', 'en:butter', 'en:eggs'), 'Яйца и молочное'),
    (('en:sausages', 'en:hams', 'en:frankfurter', 'en:salami', 'en:prepared-meats'), 'Колбасы'),
    (('en:meats', 'en:poultry', 'en:fishes', 'en:seafood', 'en:canned-fishes', 'en:caviar'), 'Мясо и рыба'),
    (('en:breads', 'en:crispbreads', 'en:flatbreads'), 'Хлеб'),
    (('en:pastas', 'en:noodles', 'en:flours'), 'Мука и макароны'),
    (('en:cereals-and-their-products', 'en:breakfast-cereals', 'en:rices', 'en:groats', 'en:flakes', 'en:mueslis'), 'Крупы'),
    (('en:legumes', 'en:pulses'), 'Бобовые'),
    (('en:nuts', 'en:seeds', 'en:dried-fruits'), 'Сухофрукты и орехи'),
    (('en:fruits', 'en:berries'), 'Фрукты и ягоды'),
    (('en:vegetables', 'en:mushrooms', 'en:pickles'), 'Овощи'),
    (('en:fats', 'en:vegetable-oils', 'en:sauces', 'en:mayonnaises', 'en:ketchup', 'en:condiments'), 'Масла и соусы'),
    (('en:beverages', 'en:waters', 'en:juices', 'en:sodas', 'en:teas', 'en:coffees', 'en:beers', 'en:wines'), 'Напитки'),
    (('en:sweet-snacks', 'en:chocolates', 'en:confectioneries', 'en:biscuits', 'en:cakes', 'en:candies',
      'en:ice-creams', 'en:desserts', 'en:sugars', 'en:honeys', 'en:jams', 'en:salty-snacks', 'en:chips'), 'Сладкое и снеки'),
    (('en:meals', 'en:frozen-foods', 'en:dumplings', 'en:pizzas', 'en:salads', 'en:soups', 'en:sandwiches'), 'Готовое'),
]


# Если тегов нет, категория по словам названия: первый совпавший корень
WORDS = [
    (('колбас', 'сосиск', 'сардель', 'ветчин', 'сервелат', 'салями', 'буженин', 'карбонад', 'бекон', 'шпикачк'), 'Колбасы'),
    (('масло сливоч', 'молок', 'молоч', 'кефир', 'ряженк', 'йогурт', 'творо', 'сметан', 'сливк', 'сыр', 'простокваш',
      'варенец', 'айран', 'тан ', 'бифи', 'снежок', 'яйц', 'сырок'), 'Яйца и молочное'),
    (('шоколад', 'конфет', 'печень', 'вафл', 'торт', 'пирожн', 'мармелад', 'зефир', 'пастил', 'халв', 'пряник',
      'мороже', 'пломбир', 'батончик', 'чипс', 'сухарик', 'крекер', 'кекс', 'рулет', 'круассан', 'драже', 'карамел',
      'леденц', 'варень', 'джем', 'мёд', 'мед ', 'сахар', 'попкорн', 'десерт', 'эскимо'), 'Сладкое и снеки'),
    (('сок', 'нектар', 'морс', 'вода', 'напиток', 'лимонад', 'чай', 'кофе', 'какао', 'квас', 'пиво', 'вино', 'компот',
      'кисель', 'энергетик', 'газирован'), 'Напитки'),
    (('масло', 'майонез', 'кетчуп', 'соус', 'горчиц', 'аджик', 'хрен', 'уксус', 'приправ', 'специ', 'паста томат',
      'томатная паста', 'заправк'), 'Масла и соусы'),
    (('хлеб', 'батон', 'багет', 'лаваш', 'хлебц', 'сушк', 'баранк', 'булк', 'булочк', 'лепешк', 'лепёшк', 'тортиль'), 'Хлеб'),
    (('макарон', 'спагетти', 'лапш', 'вермишел', 'мука', 'паста ', 'фунчоз', 'рожки', 'перья'), 'Мука и макароны'),
    (('круп', 'рис', 'гречк', 'гречн', 'овсян', 'геркулес', 'пшен', 'манн', 'перлов', 'булгур', 'кускус', 'киноа',
      'хлопь', 'мюсли', 'гранол', 'каша'), 'Крупы'),
    (('фасол', 'горох', 'нут', 'чечевиц', 'хумус', 'соев'), 'Бобовые'),
    (('орех', 'миндал', 'фундук', 'кешью', 'арахис', 'фисташ', 'семечк', 'семена', 'изюм', 'кураг', 'чернослив',
      'финик', 'сухофрукт'), 'Сухофрукты и орехи'),
    (('мясо', 'говяд', 'свинин', 'курин', 'куриц', 'цыпл', 'индейк', 'филе', 'фарш', 'тушенк', 'тушёнк', 'печень',
      'рыб', 'лосос', 'сёмг', 'семг', 'форел', 'сельд', 'скумбри', 'тунец', 'шпрот', 'сайр', 'икра', 'креветк',
      'кальмар', 'крабов', 'горбуш', 'минтай', 'треск'), 'Мясо и рыба'),
    (('пельмен', 'вареник', 'пицц', 'котлет', 'наггетс', 'блинчик', 'блины', 'чебурек', 'суп', 'борщ', 'салат',
      'шаурм', 'бургер', 'сэндвич', 'плов', 'голубц', 'лазань', 'пюре'), 'Готовое'),
    (('огур', 'томат', 'помидор', 'капуст', 'морков', 'свекл', 'свёкл', 'картоф', 'кукуруз', 'горошек', 'овощ',
      'гриб', 'шампиньон', 'оливк', 'маслин', 'перец', 'лук ', 'чеснок'), 'Овощи'),
    (('яблок', 'банан', 'апельсин', 'груш', 'ягод', 'вишн', 'клубник', 'малин', 'фрукт', 'персик', 'ананас'), 'Фрукты и ягоды'),
]


def norm(s):
    """Текст для поиска: строчные, ё как е, 2,5 и 2.5 одинаково, без знаков."""
    s = s.lower().replace('ё', 'е')
    s = re.sub(r'(\d),(\d)', r'\1.\2', s)
    s = re.sub(r'(?<!\d)\.|\.(?!\d)', ' ', s)
    s = re.sub(r'[^\w.]+', ' ', s)
    return ' '.join(s.split())


def num(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if x == x else None


def sane(kcal, p, f, c):
    """Отсекает явный брак: кДж вместо ккал, суммы больше 100 г, пустые карточки."""
    if None in (kcal, p, f, c):
        return False
    if min(kcal, p, f, c) < 0 or max(p, f, c) > 100 or p + f + c > 105 or kcal > 950:
        return False
    calc = 4 * p + 9 * f + 4 * c
    if kcal == 0 and calc == 0:
        return True  # вода, чай, кофе без сахара
    # алкоголь, клетчатка и сахарозаменители дают расхождение, поэтому допуск широкий
    return abs(kcal - calc) <= max(45, 0.3 * max(kcal, calc))


def generic():
    out = []
    with open(os.path.join(ROOT, 'src', 'generic.csv'), encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            name, syn, cat, kcal, p, fat, c, *main = line.split(';')
            out.append(dict(code='', name=name, brand='', qty='', cat=cat, kcal=float(kcal), p=float(p),
                            f=float(fat), c=float(c), source='generic', syn=syn.replace(',', ' '),
                            rank=0 if main == ['1'] else 1))
    return out


def brands():
    out = []
    with open(os.path.join(ROOT, 'src', 'brands.csv'), encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            name, brand, qty, cat, kcal, p, fat, c, code, syn = line.split(';')
            assert sane(float(kcal), float(p), float(fat), float(c)), line
            out.append(dict(code=code, name=name, brand=brand, qty=qty, cat=cat, kcal=float(kcal), p=float(p),
                            f=float(fat), c=float(c), source='brand', syn=syn.replace(',', ' '), rank=2))
    return out


def previous(path):
    """Товары Open Food Facts из db/products.csv прошлой сборки: пересобрать базу без выгрузки на 1,6 ГБ."""
    with open(path, encoding='utf-8', newline='') as f:
        rows = [dict(r, kcal=round(float(r['kcal'])), p=float(r['p']), f=float(r['f']), c=float(r['c']), syn='')
                for r in csv.DictReader(f) if r['source'] == 'off']
    for r in rows:
        r['rank'] = 2 if r['brand'] else 3
    return rows, len(rows)


def category(tags, name=''):
    tags = set(tags or [])
    for keys, cat in CATS:
        if any(k in tags for k in keys):
            return cat
    low = ' ' + norm(name) + ' '
    for keys, cat in WORDS:
        if any(' ' + k.replace('ё', 'е') in low for k in keys):
            return cat
    return 'Другое'


def clean(v):
    return ' '.join(html.unescape(v or '').split())


def tags(v):
    return v if isinstance(v, list) else [t for t in (v or '').split(',') if t]


def records(src):
    """Карточки Open Food Facts из полного CSV (gzip, табуляция) или из папки JSON-страниц."""
    if os.path.isdir(src):
        for path in sorted(glob.glob(os.path.join(src, '*.json'))):
            with open(path, encoding='utf-8') as f:
                yield from json.load(f).get('products', [])
        return
    csv.field_size_limit(1 << 30)
    with gzip.open(src, 'rt', encoding='utf-8', errors='replace', newline='') as f:
        for row in csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            row['nutriments'] = {k: row.get(k) for k in
                                 ('energy-kcal_100g', 'energy_100g', 'proteins_100g', 'fat_100g', 'carbohydrates_100g')}
            yield row


def off(src):
    seen = {}
    for pr in records(src):
        code = str(pr.get('code') or '').strip()
        if not code.isdigit() or code in seen:
            continue
        name = clean(pr.get('product_name_ru')) or clean(pr.get('product_name'))
        if not name:
            continue
        countries = set(tags(pr.get('countries_tags')))
        local = bool(countries & LOCAL)
        if not local and (not CYR.search(name) or UKR.search(name) or (countries and countries <= FOREIGN_CYR)):
            continue
        n = pr.get('nutriments') or {}
        kcal = num(n.get('energy-kcal_100g'))
        if kcal is None and num(n.get('energy_100g')) is not None:
            kcal = num(n.get('energy_100g')) / 4.184
        p, fat, c = num(n.get('proteins_100g')), num(n.get('fat_100g')), num(n.get('carbohydrates_100g'))
        if kcal is None and None not in (p, fat, c):
            kcal = 4 * p + 9 * fat + 4 * c
        if not sane(kcal, p, fat, c):
            continue
        brand = clean((pr.get('brands') or '').split(',')[0])
        seen[code] = dict(code=code, name=name, brand=brand, qty=clean(pr.get('quantity')),
                          cat=category(tags(pr.get('categories_tags')), name), kcal=round(kcal), p=round(p, 1),
                          f=round(fat, 1), c=round(c, 1), source='off', syn='', rank=2 if brand else 3,
                          local=local, mod=int(num(pr.get('last_modified_t')) or 0))
    # один и тот же товар часто заведён под несколькими штрихкодами: оставляю свежую карточку
    best = {}
    for r in seen.values():
        key = (norm(r['brand']), norm(r['name']), norm(r['qty']), r['kcal'])
        if key not in best or r['mod'] > best[key]['mod']:
            best[key] = r
    return sorted(best.values(), key=lambda r: (r['name'].lower(), r['brand'].lower())), len(seen)


def write(rows, meta):
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
    db = sqlite3.connect(DB_PATH)
    db.executescript('''
        CREATE TABLE products (
            id INTEGER PRIMARY KEY,
            code TEXT,            -- штрихкод EAN, у продуктов без марки пусто
            name TEXT NOT NULL,
            brand TEXT,
            qty TEXT,             -- вес или объём упаковки как на этикетке
            cat TEXT,
            kcal REAL, p REAL, f REAL, c REAL,  -- на 100 г
            source TEXT,          -- generic: без марки, off: Open Food Facts, brand: db/src/brands.csv
            rank INTEGER          -- порядок в поиске: 0 главный без марки, 1 без марки, 2 с маркой, 3 товар без марки
        );
        CREATE INDEX products_code ON products(code);
        CREATE VIRTUAL TABLE products_fts USING fts5(text, tokenize="unicode61 tokenchars '.'");
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
    ''')
    db.executemany('INSERT INTO meta VALUES (?,?)', [(k, str(v)) for k, v in meta.items()])
    for i, r in enumerate(rows, 1):
        db.execute('INSERT INTO products VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
                   (i, r['code'], r['name'], r['brand'], r['qty'], r['cat'], r['kcal'], r['p'], r['f'], r['c'], r['source'], r['rank']))
        db.execute('INSERT INTO products_fts(rowid, text) VALUES (?,?)',
                   (i, norm(' '.join([r['name'], r['brand'], r['syn']]))))
    db.commit()
    db.execute('VACUUM')
    db.close()
    with open(os.path.join(ROOT, 'products.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['code', 'name', 'brand', 'qty', 'cat', 'kcal', 'p', 'f', 'c', 'source'])
        for r in rows:
            w.writerow([r['code'], r['name'], r['brand'], r['qty'], r['cat'], r['kcal'], r['p'], r['f'], r['c'], r['source']])


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)  # без выгрузки Open Food Facts база затёрлась бы одними продуктами без марки
    g = generic()
    b = brands()
    src = sys.argv[1]
    o, raw = previous(src) if src.endswith('.csv') else off(src)
    now = datetime.datetime.now()
    write(g + o + b, {'version': now.date().isoformat(), 'generic': len(g), 'off': len(b) + len(o)})
    # время в имени файла: база, собранная второй раз за день, тоже доедет до телефонов
    version = now.strftime('%Y-%m-%d-%H%M')
    # приложение копирует базу в файл с этой версией в имени, поэтому новая база доедет до телефонов с обновлением
    with open(os.path.join(ROOT, '..', 'src', 'productsVersion.ts'), 'w', encoding='utf-8') as f:
        f.write(f"// Пишется db/tools/build.py при сборке базы\nexport const PRODUCTS_VERSION = '{version}';\n")
    print(f'без марки: {len(g)}, с маркой из brands.csv: {len(b)}')
    print(f'Open Food Facts: {raw} годных карточек, после склейки дублей {len(o)}')
    print(f'всего: {len(g) + len(b) + len(o)}')


if __name__ == '__main__':
    main()
