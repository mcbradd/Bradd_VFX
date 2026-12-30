"""Measure every Salt Circuit presentation frame in Chrome. Keep evidence private."""
import argparse
import base64
import hashlib
from pathlib import Path
import subprocess

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

MASTER = 'd992ae1a1a9a797bdce91805b5bcbc1bbe6b4badcad8018b751586dc438a752f'
CUTS = (0, 66, 138, 215, 253, 339, 447)
KEYS = (32, 100, 176, 232, 300, 380)


def capture(page, frame):
    data = page.evaluate('i => atelierPlayer.capture(i)', frame)
    png = base64.b64decode(data.split(',')[1])
    image = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_COLOR)
    if image.shape != (720, 1280, 3):
        raise ValueError('Expected native canvas')
    return image


def inspect(page, out):
    for frame in reversed(KEYS):
        page.evaluate('atelierPlayer.reset()')
        final = capture(page, frame)
        page.evaluate('atelierPlayer.orbit(.42,.12)')
        orbit = capture(page, frame)
        if np.array_equal(orbit, final):
            raise ValueError(f'No orbit at {frame}')
        cv2.imwrite(str(out / f'orbit-{frame}.png'), orbit)
        page.evaluate('atelierPlayer.reset()')
        passes = {}
        for name in ('mesh', 'effects', 'clay', 'split'):
            page.evaluate('p=>atelierPlayer.setPass(p)', name)
            passes[name] = capture(page, frame)
        for span, expected in ((slice(None, 638), passes['clay']), (slice(642, None), final)):
            if cv2.absdiff(passes['split'][:, span], expected[:, span]).max() > 1:
                raise ValueError(f'Incorrect split at {frame}')
        page.evaluate('atelierPlayer.reset()')
        if frame == 232:
            page.evaluate('atelierPlayer.setIntensity(0)')
            if capture(page, frame).max() or not final.max():
                raise ValueError('Discharge intensity failed')
            page.evaluate('atelierPlayer.reset()')
        if cv2.absdiff(capture(page, frame), final).max() > 1:
            raise ValueError(f'Reset failed at {frame}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('master', type=Path)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if hashlib.sha256(args.master.read_bytes()).hexdigest() != MASTER:
        raise ValueError('Wrong source encode')
    out = args.output
    out.mkdir(exist_ok=True, parents=True)
    errors, rows, portrait = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11'])
        page = browser.new_page(viewport={'width': 1650, 'height': 1050}, reduced_motion='reduce')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(args.url, timeout=90000)
        page.wait_for_function('window.atelierPlayer?.state.ready', timeout=90000)
        print('Chrome', browser.version, page.url, flush=True)
        cmd = ['ffmpeg', '-loglevel', 'error', '-i', str(args.master), '-an', '-vf',
               'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24',
               '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1']
        with subprocess.Popen(cmd, stdout=subprocess.PIPE) as ff:
            for i in range(CUTS[-1]):
                raw = ff.stdout.read(1280 * 720 * 3)
                ref = np.frombuffer(raw, np.uint8).reshape(720, 1280, 3)
                image = capture(page, i)
                delta = cv2.absdiff(ref, cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
                rows.append(np.array(cv2.mean(delta)[:3]) / 2.55)
                if 66 <= i < 138:
                    portrait.append([i, delta.mean()/2.55, delta[:500,650:1170].mean()/2.55,
                                     delta[185:420,716:880].mean()/2.55,
                                     delta[230:296,740:865].mean()/2.55,
                                     delta[510:,650:].mean()/2.55])
                if i in KEYS or i in CUTS or i in (122,137,333):
                    cv2.imwrite(str(out / f'{i}.png'), image)
            if ff.stdout.read(1) or ff.wait():
                raise ValueError('Unexpected master length or FFmpeg failure')
        data = np.array(rows)
        np.savetxt(out / 'delta.csv', data, fmt='%.6f', delimiter=',', header='R,G,B')
        score = data.mean(1)
        for a, b in zip(CUTS, CUTS[1:]):
            x = score[a:b]
            print(f'{a}-{b-1} mean {x.mean():.4f}% peak {x.max():.4f}% at {a+x.argmax()}')
        print(f'Film {score.mean():.4f}% peak {score.max():.4f}% failures {sum(score >= 8)}', flush=True)
        regions = np.array(portrait)
        if not np.array_equal(regions[:,0], np.arange(66,138)):
            raise ValueError('Pilot frames missing or duplicated')
        np.savetxt(out / 'pilot.csv', regions, delimiter=',', fmt=['%d']+['%.6f']*5,
                   header='frame,full,helmet_window,face,eyes,garment_window')
        for k, label in enumerate(('full', 'helmet window', 'face', 'eyes', 'garment window'),1):
            y = regions[:,k]
            print(f'Pilot {label} mean {y.mean():.4f}% peak {y.max():.4f}% at {66+y.argmax()}')
        inspect(page, out)
        browser.close()
    if errors:
        raise RuntimeError(errors[:10])
    if score[66:138].max() >= 4:
        raise SystemExit('Pilot full-frame error must stay below 4% for every frame')
    if score.max() >= 8:
        raise SystemExit('Visual threshold failed')


if __name__ == '__main__':
    main()
