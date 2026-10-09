#!/usr/bin/env python3
"""Extract Sonic 3 player frames into the character-profile RLE format (js/characters/*.js).

Decodes a Sonic 3 mapping frame (Map + DPLC + uncompressed art from the sonicretro/skdisasm
disassembly, downloaded once into tools/.s3cache/) and prints it as a profile sprite entry:
    [width, height, anchorX, anchorY, 'RLE']   (A..P = palette index 0..15 + repeat count)

usage:
    python3 tools/s3_frames.py sonic 8D A7          # hurt + death frames
    python3 tools/s3_frames.py tails 8A --name tails_hurt
Frame numbers are the hex mapping frames used by the Sonic 3 animation scripts
(General/Sprites/<Char>/Anim - <Char> S3.asm), e.g. AniSonic1A (hurt) = $40, $8D, $FF.
"""
import argparse, json, os, re, sys, urllib.request

BASE = 'https://raw.githubusercontent.com/sonicretro/skdisasm/master/General/Sprites/'
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.s3cache')
CHARS = {
    'sonic': dict(map='Sonic/Map - Sonic S3.asm', dplc='Sonic/DPLC - Sonic S3.asm', art='Sonic/Art/Sonic.unc',
                  extra='Sonic/Art/Sonic Extra.unc', extra_from=0xDA),
    'tails': dict(map='Tails/Map - Tails S3.asm', dplc='Tails/DPLC - Tails S3.asm', art='Tails/Art/Tails.unc',
                  extra='Tails/Art/Tails Extra.unc', extra_from=0xD1),
}


def fetch(rel):
    path = os.path.join(CACHE, rel.replace('/', '__').replace(' ', '_'))
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        with urllib.request.urlopen(BASE + rel.replace(' ', '%20'), timeout=60) as r, open(path, 'wb') as f:
            f.write(r.read())
    return path


def num(tok):
    tok = tok.strip()
    neg = tok.startswith('-')
    tok = tok.lstrip('-')
    v = int(tok[1:], 16) if tok.startswith('$') else int(tok)
    return -v if neg else v


def parse_asm(path):
    """-> (offset tables [(label, [entry labels])], {label: [(size, value), ...]})"""
    tables, blocks, cur, table = [], {}, None, None
    for raw in open(path, encoding='latin-1'):
        line = raw.split(';')[0].rstrip()
        m = re.match(r'^([A-Za-z_]\w*):\s*(.*)$', line)
        if m:
            cur, line, table = m.group(1), m.group(2), None
            blocks[cur] = []
        m = re.match(r'^\s*dc\.([bw])\s+(.*)$', line)
        if not m:
            continue
        size, vals = m.groups()
        if re.search(r'[A-Za-z_]\w*-[A-Za-z_]\w*', vals):              # offset-table entry
            if table is None:
                table = []
                tables.append((cur, table))
            table.append(vals.split('-')[0].strip())
            continue
        blocks[cur].extend((size, num(t)) for t in vals.split(',') if t.strip())
    return tables, blocks


def decode(char, frame):
    c = CHARS[char]
    mt, mb = parse_asm(fetch(c['map']))
    dt, db = parse_asm(fetch(c['dplc']))
    art = open(fetch(c['extra'] if frame >= c['extra_from'] else c['art']), 'rb').read()
    mvals = mb[mt[0][1][frame]]                                         # first table = normal frames
    bs = [v & 0xFF for _, v in mvals[1:]]
    pieces = []
    for i in range(mvals[0][1]):
        y, sz, th, tl, xh, xl = bs[i * 6:i * 6 + 6]
        x = (xh << 8) | xl
        pieces.append((x - 65536 if x > 32767 else x, y - 256 if y > 127 else y,
                       ((sz >> 2) & 3) + 1, (sz & 3) + 1, (th << 8) | tl))
    dvals = db[dt[0][1][frame]]
    vram = []
    for _, w in dvals[1:1 + dvals[0][1]]:
        w &= 0xFFFF
        vram.extend(range(w & 0xFFF, (w & 0xFFF) + (w >> 12) + 1))
    x0, y0 = min(p[0] for p in pieces), min(p[1] for p in pieces)
    W = max(p[0] + p[2] * 8 for p in pieces) - x0
    H = max(p[1] + p[3] * 8 for p in pieces) - y0
    px = [[0] * W for _ in range(H)]
    for x, y, w, h, word in reversed(pieces):                           # first piece is drawn on top
        tile, hf, vf = word & 0x7FF, word & 0x800, word & 0x1000
        for ty in range(h):
            for tx in range(w):
                base = vram[tile + tx * h + ty] * 32                    # tiles run down each column
                for yy in range(8):
                    for xx in range(8):
                        b = art[base + yy * 4 + xx // 2]
                        v = b >> 4 if xx % 2 == 0 else b & 15
                        if v:
                            dx = (w - 1 - tx) * 8 + 7 - xx if hf else tx * 8 + xx
                            dy = (h - 1 - ty) * 8 + 7 - yy if vf else ty * 8 + yy
                            px[y - y0 + dy][x - x0 + dx] = v
    rows = [r for r in range(H) if any(px[r])]
    cols = [q for q in range(W) if any(px[r][q] for r in range(H))]
    g = [row[cols[0]:cols[-1] + 1] for row in px[rows[0]:rows[-1] + 1]]
    flat = [v for row in g for v in row]
    rle, i = [], 0
    while i < len(flat):
        j = i
        while j < len(flat) and flat[j] == flat[i]:
            j += 1
        rle.append(chr(65 + flat[i]) + (str(j - i) if j - i > 1 else ''))
        i = j
    return [len(g[0]), len(g), -x0 - cols[0], -y0 - rows[0], ''.join(rle)]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('char', choices=sorted(CHARS))
    ap.add_argument('frames', nargs='+', help='hex mapping frame numbers, e.g. 8D A7')
    ap.add_argument('--name', action='append', help='profile sprite name per frame (default <char>_<hex>)')
    a = ap.parse_args()
    names = a.name or []
    for k, f in enumerate(a.frames):
        n = names[k] if k < len(names) else '%s_%s' % (a.char, f.upper())
        w, h, ax, ay, rle = decode(a.char, int(f, 16))
        print("      %s: [%d, %d, %d, %d, '%s'],   // S3 mapping frame $%s" % (n, w, h, ax, ay, rle, f.upper()))


if __name__ == '__main__':
    sys.exit(main())
