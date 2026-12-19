#!/usr/bin/env python3
"""Fetch the top Amazon products per category (SerpApi's Amazon engine) and upsert them into
Supabase's public.beauty_products table, one row per ASIN.

    SERPAPI_KEY=<key> SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_KEY=<secret key> \
      python3 scripts/import-amazon-top.py

Picks the first PER_CATEGORY non-sponsored results with a solid rating that aren't already taken,
so no product appears twice (across categories or across re-runs: rows upsert on asin).
Search responses are cached in --cache (default .amazon-cache/), so a re-run costs no searches.
Flags: --dry-run (print the picks, write nothing), --cache DIR.
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

API = 'https://serpapi.cloudsway.net/search.json'
PER_CATEGORY = 5
MIN_RATING = 4.0
MIN_REVIEWS = 300

# (category label stored in beauty_products.category, Amazon search query; | separates extra queries)
MAKEUP = [
    ('Foundation & Base', 'foundation makeup'),
    ('Concealer & Corrector', 'concealer'),
    ('Primer', 'face primer makeup'),
    ('Powder & Setting', 'setting powder'),
    ('Blush & Bronzer', 'blush bronzer'),
    ('Contour & Highlight', 'contour highlighter'),
    ('Eyeshadow', 'eyeshadow palette'),
    ('Eyeliner', 'eyeliner'),
    ('Mascara & Lashes', 'mascara'),
    ('Eyebrow Makeup', 'eyebrow pencil gel'),
    ('Lipstick', 'lipstick'),
    ('Lip Gloss & Oil', 'lip gloss lip oil'),
    ('Lip Liner & Tint', 'lip liner lip tint'),
    ('Makeup Remover', 'makeup remover'),
    ('Makeup Sets & Palettes', 'makeup set palette|full face makeup palette'),
    ('Nail Makeup', 'nail polish'),
    ('Makeup Accessories', 'makeup brushes sponge'),
]
SKINCARE = [
    ('Cleanser', 'face cleanser'),
    ('Micellar Water', 'micellar water'),
    ('Toner', 'face toner'),
    ('Essence', 'skin essence'),
    ('Serum', 'face serum'),
    ('Moisturizer', 'face moisturizer'),
    ('Sunscreen', 'face sunscreen spf'),
    ('Exfoliator', 'face exfoliator'),
    ('Mask', 'face mask skincare'),
    ('Eye Care', 'eye cream'),
    ('Lip Care', 'lip balm lip mask'),
    ('Acne Treatment', 'acne treatment pimple patch'),
    ('Facial Oil', 'facial oil'),
    ('Body Care', 'body lotion'),
    ('Skincare Tools', 'skincare tools gua sha'),
]
CATEGORIES = MAKEUP + SKINCARE


def search(query, key, cache_dir):
    path = os.path.join(cache_dir, re.sub(r'\W+', '_', query) + '.json')
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    qs = urllib.parse.urlencode({'engine': 'amazon', 'k': query, 'amazon_domain': 'amazon.com', 'api_key': key})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(f'{API}?{qs}', timeout=120) as r:
                data = json.load(r)
            break
        except (OSError, ValueError) as e:  # timeouts, resets, bad JSON
            if attempt == 3:
                raise
            print(f'   retrying "{query}" ({e})')
            time.sleep(5 * (attempt + 1))
    if data.get('error'):
        sys.exit(f'Search "{query}" failed: {data["error"]}')
    os.makedirs(cache_dir, exist_ok=True)
    with open(path, 'w') as f:
        json.dump(data, f)
    return data


def full_image(url):
    # ".../I/71IWJhOG57L._AC_UL320_.jpg" -> ".../I/71IWJhOG57L.jpg" (the full-size front photo)
    return re.sub(r'\._[^/]*_\.(jpg|png|webp)$', r'.\1', url) if url else None


STOP = {'for', 'with', 'and', 'the', 'of', 'oz', 'fl', 'ct', 'count', 'pack', 'pcs', 'ml', 'a', 'to', 'in'}


def title_words(title):
    return {w for w in re.sub(r'[^a-z]+', ' ', title.lower()).split() if w not in STOP}


def is_variant(r, taken):
    """Same product in another size or pack: the same review count (Amazon shares reviews across a
    product's variants) or nearly the same title words, from the same brand."""
    words = title_words(r['title'])
    for t in taken:
        if r.get('reviews') and r.get('reviews') == t.get('reviews') and r.get('rating') == t.get('rating'):
            return True
        if brand_of(r) != brand_of(t):
            continue
        other = title_words(t['title'])
        if words and other and len(words & other) / len(words | other) >= 0.45:
            return True
    return False


# Amazon's search results carry no brand field, so the brand is read from the start of the title.
# Only titles that start with a known brand are kept: that also drops unbranded generic listings.
# (display name, title prefixes)
BRANDS = [
    ('Airspun', ['airspun']), ('Akstore', ['akstore']), ('Almay', ['almay']), ('Anua', ['anua']),
    ('Aveeno', ['aveeno']), ('BAIMEI', ['baimei']), ('bareMinerals', ['bareminerals']), ('BEAKEY', ['beakey']),
    ('Beauty of Joseon', ['beauty of joseon']), ('Beetles', ['beetles']), ('Benefit', ['benefit']),
    ('BIODANCE', ['biodance']), ('Bioderma', ['bioderma']), ('Bioré', ['biore', 'bioré']),
    ("Burt's Bees", ["burt's bees"]), ('Catrice', ['catrice']), ('Celavi', ['celavi']), ('CeraVe', ['cerave']),
    ('Cetaphil', ['cetaphil']), ('Charlotte Tilbury', ['charlotte tilbury']), ('Cliganic', ['cliganic']),
    ('Clinique', ['clinique']), ('COSRX', ['cosrx']), ('COVERGIRL', ['covergirl']), ('Differin', ['differin']),
    ('Dove', ['dove ']), ('Dr.Althea', ['dr.althea', 'dr. althea']), ('Dr.Melaxin', ['dr.melaxin', 'dr. melaxin']),
    ('Drunk Elephant', ['drunk elephant']), ('e.l.f.', ['e.l.f']), ('EltaMD', ['eltamd']), ('eos', ['eos ']),
    ('essence', ['essence ']), ('essie', ['essie']), ('Eucerin', ['eucerin']), ('FarmHouse Fresh', ['farmhouse fresh']),
    ('Fenty Beauty', ['fenty']), ('Freeman', ['freeman']), ('Garnier', ['garnier']), ('Glow Recipe', ['glow recipe']),
    ('Gold Bond', ['gold bond']), ('Good Molecules', ['good molecules']), ('GS5', ['gs5']),
    ('Hanskin', ['hanskin']), ('haruharu wonder', ['haruharu']), ('Hero Cosmetics', ['hero cosmetics', 'mighty patch']),
    ('Huda Beauty', ['huda beauty']), ('innisfree', ['innisfree']), ('JODSONE', ['jodsone']), ('JUDYDOLL', ['judydoll']),
    ("Kiehl's", ["kiehl's"]), ('KimChi Chic', ['kimchichic', 'kimchi chic']), ('KONEUK', ['koneuk']), ('KYDA', ['kyda']),
    ('L.A. Girl', ['l.a. girl', 'la girl']), ("L'Oréal Paris", ["l'oreal", "l'oréal"]), ('La Roche-Posay', ['la roche-posay']),
    ('Lancôme', ['lancôme', 'lancome']), ('LANEIGE', ['laneige']), ('LANGMANNI', ['langmanni']),
    ('Laura Geller', ['laura geller']), ('Laura Mercier', ['laura mercier']), ('LAVONE', ['lavone']),
    ('Luminess', ['luminess']), ('MAC', ['mac ']), ('Mario Badescu', ['mario badescu']), ('Maybelline', ['maybelline']),
    ('medicube', ['medicube']), ('Milani', ['milani']), ('Morovan', ['morovan']), ('Mustela', ['mustela']),
    ('Neutrogena', ['neutrogena']), ('NICKA K', ['nicka k']), ('Nivea', ['nivea']), ('No7', ['no7']),
    ('Nourish Organic', ['nourish organic']), ('NYX Professional Makeup', ['nyx']), ('Olay', ['olay']), ('OPI', ['opi ']),
    ("Palmer's", ["palmer's"]), ("Paula's Choice", ["paula's choice"]), ('Physicians Formula', ['physicians formula']),
    ('Rael', ['rael']), ('Rare Beauty', ['rare beauty']), ('Real Techniques', ['real techniques']), ('Revlon', ['revlon']),
    ('Rimmel', ['rimmel']), ('Ruby Kisses', ['ruby kisses']), ('Sacheu', ['sacheu']), ('Sally Hansen', ['sally hansen']),
    ('SKIN1004', ['skin1004']), ('Smashbox', ['smashbox']), ('St. Ives', ['st. ives', 'st ives']), ('Starface', ['starface']),
    ('stila', ['stila']), ('tarte', ['tarte']), ('The Ordinary', ['the ordinary']), ('Thrive Causemetics', ['thrive causemetics']),
    ('TKTK', ['tktk']), ('Too Faced', ['too faced']), ('TOUCH IN SOL', ['touch in sol']), ('UCANBE', ['ucanbe']),
    ('Urban Decay', ['urban decay']), ('Vanicream', ['vanicream']), ('VANREESA', ['vanreesa']), ('wet n wild', ['wet n wild']),
]
PREFIXES = sorted(((a, name) for name, aliases in BRANDS for a in aliases), key=lambda x: -len(x[0]))
MAX_PER_BRAND = 2  # per category, so one brand can't fill a whole category


def brand_of(r):
    t = r['title'].lower().replace('’', "'")
    return next((name for a, name in PREFIXES if t.startswith(a)), None)


def pick(results, taken_asins, taken):
    out = []
    for r in results:
        asin, title = r.get('asin'), (r.get('title') or '').strip()
        if not asin or not title or r.get('sponsored'):
            continue
        if (r.get('rating') or 0) < MIN_RATING or (r.get('reviews') or 0) < MIN_REVIEWS:
            continue
        brand = brand_of(r)
        if not brand or sum(brand_of(p) == brand for p in out) >= MAX_PER_BRAND:
            continue
        if asin in taken_asins or is_variant(r, taken):
            continue
        taken_asins.add(asin)
        taken.append(r)
        out.append(r)
        if len(out) == PER_CATEGORY:
            break
    return out


def to_row(r, label):
    asin = r['asin']
    img = full_image(r.get('thumbnail'))
    return {
        'code': asin,
        'asin': asin,
        'name': r['title'].strip(),
        'brand': brand_of(r),
        'category': label,
        'categories': [label],
        'ingredients_text': '',
        'image_url': img,
        'source_image_url': r.get('thumbnail'),
        'source_url': f'https://www.amazon.com/dp/{asin}',
        'link': f'https://www.amazon.com/dp/{asin}?tag=novicaxne-20',
    }


def upsert(rows, url, key):
    req = urllib.request.Request(
        f'{url}/rest/v1/beauty_products?on_conflict=asin',
        data=json.dumps(rows).encode(),
        method='POST',
        headers={
            'apikey': key,
            'Authorization': f'Bearer {key}',
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates,return=minimal',
        },
    )
    urllib.request.urlopen(req, timeout=60).read()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--cache', default='.amazon-cache')
    args = ap.parse_args()
    key = os.environ.get('SERPAPI_KEY')
    if not key:
        sys.exit('Set SERPAPI_KEY.')

    taken_asins, taken, rows = set(), [], []
    for label, query in CATEGORIES:
        results = [r for q in query.split('|') for r in search(q, key, args.cache).get('organic_results') or []]
        picked = pick(results, taken_asins, taken)
        print(f'{label}: {len(picked)}')
        for r in picked:
            print(f'   {r["asin"]}  {r.get("rating")}★ {r.get("reviews")}  {r["title"][:80]}')
        rows += [to_row(r, label) for r in picked]

    print(f'\n{len(rows)} products')
    if args.dry_run:
        return
    url, skey = os.environ.get('SUPABASE_URL'), os.environ.get('SUPABASE_SERVICE_KEY')
    if not url or not skey:
        sys.exit('Set SUPABASE_URL and SUPABASE_SERVICE_KEY.')
    upsert(rows, url.rstrip('/'), skey)
    print('Upserted into beauty_products.')


if __name__ == '__main__':
    main()
