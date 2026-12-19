#!/usr/bin/env python3
"""Import an Open Beauty Facts CSV export into Supabase's public.beauty_products table.

Only products with an ingredient list are imported. Each product's front photo is copied into the
public `product-images` storage bucket and its URL saved in image_url. Safe to re-run: rows are
upserted by barcode and images already in the bucket are not downloaded again.

    SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_KEY=<secret key> \
      python3 scripts/import-openbeautyfacts.py path/to/en.openbeautyfacts.org.products.csv

Flags: --no-images (rows only), --limit N (first N products, for testing), --workers N.
"""
import argparse
import csv
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

BUCKET = 'product-images'
UA = 'foundation-catalog-import/1.0'
csv.field_size_limit(sys.maxsize)


def split_list(s):
    return [x.strip() for x in (s or '').split(',') if x.strip()]


def tag_names(s):
    # "en:sodium-laureth-sulfate,en:aqua" -> ["sodium laureth sulfate", "aqua"]
    return [t.split(':', 1)[-1].replace('-', ' ') for t in split_list(s)]


def read_products(path):
    best = {}
    with open(path, newline='', encoding='utf-8') as f:
        for row in csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            ing = (row.get('ingredients_text') or '').strip()
            code = (row.get('code') or '').strip()
            if not ing or not code:
                continue
            prev = best.get(code)
            if prev and (prev.get('last_modified_t') or '0') >= (row.get('last_modified_t') or '0'):
                continue
            best[code] = row
    out = []
    for code, r in best.items():
        brands = split_list(r.get('brands_en') or r.get('brands_tags'))
        img = (r.get('image_url') or '').strip()
        # The export writes ".../products/invalid/..." for short barcodes; their folder is the code.
        img = img.replace('/products/invalid/', f'/products/{code}/') if img else None
        out.append({
            'code': code,
            'name': (r.get('product_name') or r.get('generic_name') or '').strip(),
            'brand': brands[0] if brands else '',
            'quantity': (r.get('quantity') or '').strip() or None,
            'category': (r.get('main_category_en') or '').strip() or None,
            'categories': split_list(r.get('categories_en')),
            'ingredients_text': r['ingredients_text'].strip(),
            'ingredients': tag_names(r.get('ingredients_tags')),
            'labels': split_list(r.get('labels_en')),
            'countries': split_list(r.get('countries_en')),
            'image_url': None,
            'source_image_url': img,
            'source_url': (r.get('url') or '').strip() or None,
            'link': None,
        })
    return out


class Supabase:
    def __init__(self, url, key):
        self.url = url.rstrip('/')
        self.h = {'apikey': key, 'Authorization': f'Bearer {key}'}

    def req(self, method, path, body=None, headers=None, timeout=60):
        h = dict(self.h, **(headers or {}))
        r = urllib.request.Request(self.url + path, data=body, method=method, headers=h)
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return resp.status, resp.read()

    def public_url(self, name):
        return f'{self.url}/storage/v1/object/public/{BUCKET}/{name}'

    def existing_objects(self):
        names, offset = set(), 0
        while True:
            body = json.dumps({'prefix': '', 'limit': 1000, 'offset': offset}).encode()
            _, data = self.req('POST', f'/storage/v1/object/list/{BUCKET}', body,
                               {'Content-Type': 'application/json'})
            items = json.loads(data)
            names.update(i['name'] for i in items)
            if len(items) < 1000:
                return names
            offset += 1000

    def upload(self, name, data, ctype):
        self.req('POST', f'/storage/v1/object/{BUCKET}/{name}', data,
                 {'Content-Type': ctype, 'x-upsert': 'true', 'Cache-Control': 'max-age=31536000'})

    def upsert(self, rows):
        body = json.dumps(rows).encode()
        for attempt in range(4):
            try:
                return self.req('POST', '/rest/v1/beauty_products?on_conflict=code', body, {
                    'Content-Type': 'application/json',
                    'Prefer': 'resolution=merge-duplicates,return=minimal',
                }, timeout=120)
            except urllib.error.HTTPError as e:
                if e.code < 500 or attempt == 3:
                    raise RuntimeError(f'upsert failed {e.code}: {e.read()[:500]!r}')
            except urllib.error.URLError:
                if attempt == 3:
                    raise
            time.sleep(2 ** attempt)


def object_name(code, src):
    ext = 'png' if src.lower().endswith('.png') else 'jpg'
    return re.sub(r'[^A-Za-z0-9_-]', '_', code) + '.' + ext


def copy_image(sb, p, have):
    src = p['source_image_url']
    if not src:
        return False
    name = object_name(p['code'], src)
    if name not in have:
        data = None
        for attempt in range(3):
            try:
                req = urllib.request.Request(src, headers={'User-Agent': UA})
                with urllib.request.urlopen(req, timeout=30) as r:
                    data = r.read()
                break
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    return False
                time.sleep(1 + attempt * 2)
            except Exception:
                time.sleep(1 + attempt * 2)
        if not data:
            return False
        try:
            sb.upload(name, data, 'image/png' if name.endswith('.png') else 'image/jpeg')
        except Exception:
            return False
    p['image_url'] = sb.public_url(name)
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('csv')
    ap.add_argument('--no-images', action='store_true')
    ap.add_argument('--limit', type=int)
    ap.add_argument('--workers', type=int, default=8)
    a = ap.parse_args()

    url, key = os.environ.get('SUPABASE_URL'), os.environ.get('SUPABASE_SERVICE_KEY')
    if not url or not key:
        sys.exit('Set SUPABASE_URL and SUPABASE_SERVICE_KEY.')
    sb = Supabase(url, key)

    products = read_products(a.csv)
    if a.limit:
        products = products[:a.limit]
    print(f'{len(products)} products with ingredients', flush=True)

    have = set() if a.no_images else sb.existing_objects()
    if have:
        print(f'{len(have)} images already in the bucket', flush=True)

    batch, done, imgs, failed = 500, 0, 0, 0
    with ThreadPoolExecutor(a.workers) as pool:
        for i in range(0, len(products), batch):
            chunk = products[i:i + batch]
            if not a.no_images:
                for ok, p in zip(pool.map(lambda p: copy_image(sb, p, have), chunk), chunk):
                    imgs += ok
                    failed += (not ok and bool(p['source_image_url']))
            sb.upsert(chunk)
            done += len(chunk)
            print(f'{done}/{len(products)} rows, {imgs} images, {failed} image failures', flush=True)
    print('done', flush=True)


if __name__ == '__main__':
    main()
