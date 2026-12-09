#!/usr/bin/env python3
"""Поиск по базе: слова в любом порядке, можно начало слова, 2,5 и 2.5 одинаково.

    python3 db/tools/search.py геркулес
    python3 db/tools/search.py молоко 2,5
    python3 db/tools/search.py 4607025392408     # по штрихкоду
"""
import os
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import DB_PATH, norm  # noqa: E402


def search(db, q, limit=20):
    q = norm(q)
    if q.isdigit() and len(q) >= 8:
        return db.execute('SELECT * FROM products WHERE code = ?', (q,)).fetchall()
    words = [w for w in q.split() if w]
    if not words:
        return []
    match = ' '.join(f'"{w}"*' for w in words)
    # сначала продукты без марки, потом товары, внутри по точности совпадения
    return db.execute('''
        SELECT p.* FROM products_fts JOIN products p ON p.id = products_fts.rowid
        WHERE products_fts MATCH ?
        ORDER BY p.source != 'generic', bm25(products_fts), length(p.name)
        LIMIT ?''', (match, limit)).fetchall()


def main():
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    rows = search(db, ' '.join(sys.argv[1:]))
    if not rows:
        print('ничего не нашли')
    for r in rows:
        who = r['brand'] or ('без марки' if r['source'] == 'generic' else 'марка не указана')
        qty = f", {r['qty']}" if r['qty'] else ''
        code = f"  [{r['code']}]" if r['code'] else ''
        print(f"{r['name']} ({who}{qty}): {r['kcal']:g} ккал, Б {r['p']:g} Ж {r['f']:g} У {r['c']:g}{code}")


if __name__ == '__main__':
    main()
