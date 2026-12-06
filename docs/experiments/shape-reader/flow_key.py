"""Answer key from the live flow tests: what they SEND to each endpoint and what they READ from
its response. Read from the test source (core/verifier/flows/*.test.ts), no model.

A flow sends `api("POST", "/transfers", { source_account_id: ..., ... })` and then reads
`r.body.id`. Those are facts about the running system that depend on neither the spec nor the
shape reader. The key is a lower bound: a field no flow sends or reads is simply not in it, so it
can show what the reader MISSES, not what it invents.
"""
import collections, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent)); sys.path.insert(0, 'scripts')
import shape_reader as R

FLOWS = pathlib.Path('core/verifier/flows')
CALL = re.compile(r'\bapi\(\s*"(GET|POST|PUT|PATCH|DELETE)"\s*,\s*')
COMMENT = re.compile(r'//[^\n]*|/\*.*?\*/', re.S)

def literal_keys_deep(lit):
    """top-level keys of a body literal, looking inside conditional spreads `...(c ? {k} : {})`."""
    keys = set()
    k = R.literal_keys(lit)
    keys |= {x for x in k if x != '...'}
    for sp in k.get('...', []):
        for m in re.finditer(r'\{', sp):
            sub = R.balanced(sp, m.start())
            if sub:
                keys |= {x for x in R.literal_keys(sub) if x != '...'}
    return keys

def norm_path(expr):
    expr = expr.strip()
    m = re.match(r'^(["`\'])(.*)\1$', expr, re.S)
    if not m: return None
    p = re.sub(r'\$\{[^}]*\}', '{}', m.group(2))
    return p.split('?')[0]

def match_spec(path, spec_paths):
    segs = path.strip('/').split('/')
    for sp in spec_paths:
        ss = sp.strip('/').split('/')
        if len(ss) == len(segs) and all(a.startswith('{') or b == '{}' and False or a == b or (a.startswith('{') and True)
                                        for a, b in zip(ss, segs)):
            if all(a == b or a.startswith('{') for a, b in zip(ss, segs)):
                # prefer exact literal segments over params
                yield sum(a == b for a, b in zip(ss, segs)), sp

def collect(spec_paths):
    sent = collections.defaultdict(set); read = collections.defaultdict(set)
    calls = collections.Counter(); unmatched = collections.Counter()
    for f in sorted(FLOWS.glob('*.test.ts')):
        text = COMMENT.sub('', f.read_text())
        for m in CALL.finditer(text):
            call = R.balanced(text, text.index('(', m.start()), '(', ')')
            if not call: continue
            args = R.split_top(call[1:-1])
            if len(args) < 2: continue
            path = norm_path(args[1])
            if not path: unmatched['path is not a literal'] += 1; continue
            cands = sorted(match_spec(path, spec_paths), reverse=True)
            if not cands: unmatched[f'{m.group(1)} {path}'] += 1; continue
            key = (m.group(1).lower(), cands[0][1])
            calls[key] += 1
            if len(args) > 2 and args[2].strip().startswith('{'):
                lit = R.balanced(args[2].strip(), 0)
                if lit: sent[key] |= literal_keys_deep(lit)
            # what the flow reads from this call's response: `const r = await api(...)` then r.body.x
            pre = text[max(0, m.start() - 80):m.start()]
            vm = re.search(r'(?:const|let)\s+(\w+)\s*=\s*await\s*$', pre)
            if vm:
                var = vm.group(1)
                after = text[m.end():]
                nxt = re.search(r'(?:const|let)\s+%s\s*=|\n\}\);?\n' % re.escape(var), after)
                scope = after[:nxt.start()] if nxt else after[:4000]
                for fm in re.finditer(r'\b%s\.body\??\.([a-z_]\w*)(?:\??\.([a-z_]\w*))?' % re.escape(var), scope):
                    a, b = fm.group(1), fm.group(2)
                    read[key].add(a)
                    if a == 'data' and b and b not in ('length', 'map', 'filter', 'find', 'some', 'every'):
                        read[key].add('data.' + b)
    return sent, read, calls, unmatched

if __name__ == '__main__':
    import spec_io, shape_truth as T
    doc = spec_io.load_spec(T.SPEC)
    sent, read, calls, unmatched = collect(list(doc['paths']))
    got = R.read_all(doc)
    ops = [k for k in got]
    print(f'flow calls matched to an endpoint: {sum(calls.values())} across {len(calls)} of {len(ops)} endpoints; '
          f'unmatched calls: {sum(unmatched.values())} ({unmatched.most_common(3)})')
    # ---- requests
    tot = hit = 0; perfect = 0; n = 0; misses = []
    for k, s in sorted(sent.items()):
        if not s or not got.get(k): continue
        g_ = set(got[k].get('req') or ())
        n += 1; tot += len(s); hit += len(s & g_); perfect += s <= g_
        if s - g_: misses.append((k, sorted(s - g_), len(g_)))
    print(f'\nREQUEST: {n} endpoints where a flow sends a body. Fields the flows send: {tot}; '
          f'the reader also found {hit} ({hit/tot:.0%}). Endpoints with nothing missed: {perfect} of {n}.')
    for k, miss, ng in misses[:14]: print(f'  missed {k[0].upper():5}{k[1]:44} {miss[:6]} (reader found {ng})')
    print(f'  ... {len(misses)} endpoints with a miss in all')
    # ---- responses
    tot = hit = 0; perfect = 0; n = 0; rmiss = []
    for k, s in sorted(read.items()):
        if not s or not got.get(k): continue
        top = set(got[k].get('resp') or ()); inner = set(got[k].get('resp_inner') or ())
        g_ = top | {'data.' + x for x in inner}
        s = {x for x in s}
        n += 1; tot += len(s); hit += len(s & g_); perfect += s <= g_
        if s - g_: rmiss.append((k, sorted(s - g_), sorted(g_)[:5]))
    print(f'\nRESPONSE: {n} endpoints where a flow reads the response. Fields the flows read: {tot}; '
          f'the reader also found {hit} ({hit/tot:.0%}). Endpoints with nothing missed: {perfect} of {n}.')
    for k, miss, g5 in rmiss[:14]: print(f'  missed {k[0].upper():5}{k[1]:44} {miss[:6]} (reader has {g5})')
    print(f'  ... {len(rmiss)} endpoints with a miss in all')
