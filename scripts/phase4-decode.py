"""Read-only audit of first-party destinations. Never follow redirects."""
import concurrent.futures as cf
import collections, hashlib, io, json, os, threading, time
from pathlib import Path
from urllib.parse import urlsplit
import requests
from PIL import Image

root = Path('tmp/phase4')
targets = json.loads((root/'targets.json').read_text())
checkpoint = root/'checked.jsonl'
done = {}
if checkpoint.exists():
    for line in checkpoint.read_text().splitlines():
        row = json.loads(line)
        if row['ok']:
            done[row['url']] = row
hosts = {'digital-card-binder.github.io'} | {
    f'dcb-card-images-{part}-2026.pages.dev' for part in ('modern','legacy','local')}
lock = threading.Lock()
client = threading.local()
last = 0

def check(url):
    global last
    parts = urlsplit(url)
    row = dict(url=url, ok=False)
    if parts.scheme != 'https' or parts.netloc not in hosts:
        return dict(row, error='blocked')
    if not hasattr(client,'session'):
        client.session = requests.Session()
    for attempt in (1,2):
        if attempt == 2:
            time.sleep(1)
        with lock:
            time.sleep(max(0, last+0.032-time.monotonic()))
            last = time.monotonic()
        row = dict(url=url, ok=False, attempt=attempt)
        try:
            with client.session.get(url,timeout=(5,12),allow_redirects=False,stream=True) as r:
                row.update(status=r.status_code, mime=r.headers.get('Content-Type','').split(';')[0].lower(),
                           cache=r.headers.get('Cache-Control',''))
                if r.status_code != 200:
                    row['error']='http'
                    if r.status_code >= 500 or r.status_code == 408:
                        continue
                    return row
                b = r.raw.read(25*1024*1024+1, decode_content=True)
            row.update(size=len(b),sha256=hashlib.sha256(b).hexdigest())
            if len(b)>25*1024*1024:
                return dict(row,error='oversize')
            if b.lstrip().lower().startswith((b'<html',b'<!doctype')):
                return dict(row,error='html')
            if parts.path.endswith('.svg'):
                # Only render the exact, checked-in inert notice, never arbitrary SVG.
                if (row['mime'] != 'image/svg+xml' or
                        row['sha256'] not in {
                        'e0aff0dea58e960f50e8c79be8f633f350c78979dc6d89761e2d0b2c8ca14c52',
                        '8a0b016d9b8ec157b296d4e323d0d4f0879b8a5f117b41a4484b3ab73a520e43'}):
                    return dict(row,error='unexpected-svg')
                import cairosvg
                png = cairosvg.svg2png(bytestring=b)
                with Image.open(io.BytesIO(png)) as im:
                    im.load()
                    if im.size != (420,588):
                        return dict(row,error='svg-dimensions')
                    return dict(row,ok=True,placeholder=True,format='SVG',width=im.width,height=im.height)
            with Image.open(io.BytesIO(b)) as im:
                im.load()
                row.update(width=im.width,height=im.height,format=im.format)
                if row['mime'] != Image.MIME.get(im.format):
                    return dict(row,error='mime')
                if min(im.size)<32:
                    return dict(row,error='tiny')
            return dict(row,ok=True)
        except (requests.RequestException, requests.packages.urllib3.exceptions.HTTPError) as exc:
            row['error']=type(exc).__name__
        except (OSError,ValueError,Image.DecompressionBombError) as exc:
            row['error']='decode:'+type(exc).__name__
            return row
    return row

print('RESUMED', len(set(targets).intersection(done)))
pending = [url for url in targets if url not in done]
with cf.ThreadPoolExecutor(12) as pool, checkpoint.open('a') as fp:
    for i in range(0,len(pending),400):
        for row in pool.map(check,pending[i:i+400]):
            done[row['url']]=row
            fp.write(json.dumps(row)+'\n')
        fp.flush()
        os.fsync(fp.fileno())
        print('CHECKPOINT',len(done),len(targets),sum(not v['ok'] for v in done.values()),flush=True)
errors = [done[u] for u in targets if not done[u]['ok']]
(root/'errors.json').write_text(json.dumps(errors))
print('RESULT',len(targets),len(errors),collections.Counter((r.get('status'),r['error']) for r in errors))
if errors:
    raise SystemExit(1)
