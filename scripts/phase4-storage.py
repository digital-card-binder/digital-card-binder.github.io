"""Aggregate checked bytes without counting query revisions as stored copies."""
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlsplit
import json

root = Path('tmp/phase4')
def load(file):
    return json.loads((root/file).read_text())
def save(file, data):
    (root/file).write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')

checked = {r['url']:r for r in map(json.loads,(root/'checked.jsonl').read_text().splitlines())}
targets = set(load('targets.json'))
refs = load('references.json')
used = {r['url'] for r in refs}
live = load('live-series.json')
paths, duplicate, conflicts = {}, defaultdict(list), defaultdict(list)
for url in sorted(targets):
    r = checked.get(url,{})
    if not r.get('ok'):
        continue
    path = urlsplit(url)._replace(query='',fragment='').geturl()
    if path in paths and paths[path]['sha256'] != r['sha256']:
        conflicts[path].append(url)
    paths[path] = r
projects = {}
for key,r in paths.items():
    host = urlsplit(key).hostname
    duplicate[r['sha256']].append(key)
    projects.setdefault(host,[]).append(r['size'])
groups = [v for v in duplicate.values() if len(v)>1]
samepixels = defaultdict(list)
for c in live:
    entry = checked.get(c[-1],{})
    if entry.get('ok') and not entry.get('placeholder'):
        samepixels[entry['sha256']].append(c)
names = [v for v in samepixels.values() if len({x[2] for x in v})>1]
save('same-bytes-different-names.json',names)
save('same-bytes.json',groups)
save('revision-review.json',conflicts)
save('large.json', sorted([r for r in paths.values() if r['size']>512*1024],key=lambda r:-r['size']))
def stats(urls):
    return dict(total=len(urls),ok=sum(bool(checked.get(u,{}).get('ok')) for u in urls),
                unchecked=len(urls-checked.keys()))
summary = dict(allTargets=stats(targets),references=stats(used),series=stats({x[-1] for x in live}),
               placeholderCards=[c for c in live if checked.get(c[-1],{}).get('placeholder')],
               repeatedHashGroups=len(groups),sameBytesDifferentNames=len(names),revisionConflicts=len(conflicts),
               cache=Counter(r['cache'] for r in paths.values()),over512KiB=sum(r['size']>512*1024 for r in paths.values()),
               hosts={host:dict(paths=len(a),bytes=sum(a),max=max(a),mean=round(sum(a)/len(a))) for host,a in projects.items()})
save('storage.json',summary)
print('STORAGE',json.dumps(dict(summary,placeholderCards=len(summary['placeholderCards']))))
