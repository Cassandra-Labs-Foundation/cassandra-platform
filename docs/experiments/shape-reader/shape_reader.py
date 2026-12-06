"""PROTOTYPE: read an endpoint's request and response field names from its handler source.
Pattern matching on text, no model. Compared against the shapes the spec already has."""
import sys, re, json, pathlib
sys.path.insert(0,'scripts'); sys.path.insert(0, str(pathlib.Path(__file__).parent))
import spec_io, gen_endpoint_events as g, build_crosswalk as bc
import shape_truth as T

API=g.API
_mod_text={}
def mod_text(mod):
    if mod not in _mod_text:
        p=API/f'{mod}.ts'; _mod_text[mod]=bc.COMMENT.sub('',p.read_text()) if p.exists() else ''
    return _mod_text[mod]

def balanced(text,i,open_='{',close='}'):
    d=0; q=None; j=i
    while j<len(text):
        ch=text[j]
        if q:
            if ch=='\\': j+=1
            elif ch==q: q=None
        elif ch in '"\'`': q=ch
        elif ch==open_: d+=1
        elif ch==close:
            d-=1
            if d==0: return text[i:j+1]
        j+=1
    return None

def split_top(inner):
    out=[];d=0;cur='';q=None
    for ch in inner:
        if q:
            cur+=ch
            if ch==q: q=None
            continue
        if ch in '"\'`': q=ch
        elif ch in '{[(': d+=1
        elif ch in '}])': d-=1
        if ch==',' and d==0: out.append(cur.strip()); cur=''
        else: cur+=ch
    if cur.strip(): out.append(cur.strip())
    return out

def literal_keys(lit):
    """top-level keys of an object literal -> {key: value expr or None}; spreads under '...'"""
    keys={}
    for e in split_top(lit[1:-1]):
        if e.startswith('...'): keys.setdefault('...',[]).append(e[3:].strip())
        else:
            m=re.match(r'^["\']?([A-Za-z_]\w*)["\']?\s*(?::\s*(.*))?$',e,re.S)
            if m: keys[m.group(1)]=(m.group(2) or m.group(1)).strip()
    return keys

# ---------------------------------------------------------------- request
BODY_DECL=re.compile(r'(?:const|let)\s+(\w+)\s*(?::[^=]+)?=\s*(?:\(?\s*await\s+)?(?:parseJsonBody|req\.json)\b')
def request_fields(mod, fn, cache):
    segs=g.handler_text(mod,fn,cache)
    own=dict(segs)[(mod,fn)]
    fields=set(); required=set()
    vars_=set(BODY_DECL.findall(own))
    if not vars_ and not re.search(r'parseJsonBody|req\.json\(',"\n".join(t for _,t in segs)): return None, None
    # aliases: const rec = body ... as Record ; const b = (body ?? {}) ...
    for _ in range(3):
        for m in re.finditer(r'(?:const|let)\s+(\w+)\s*(?::[^=]+)?=\s*[^;]{0,120}?\b(%s)\b[^;]{0,80}?(?:as\s+Record|\?\?\s*\{\}|:\s*\{\})'%'|'.join(map(re.escape,vars_ or {'__none__'})),own):
            vars_.add(m.group(1))
    alt='|'.join(map(re.escape,vars_)) or '__none__'
    fields|=set(re.findall(r'\b(?:%s)\??\.([a-z_]\w*)\b'%alt,own))
    fields|=set(re.findall(r'\((?:%s)\s+as\s+[^)]+\)\??\.([a-z_]\w*)'%alt,own))
    fields|=set(re.findall(r'\b(?:%s)\[\s*"([a-z_]\w*)"\s*\]'%alt,own))
    for m in re.finditer(r'(?:const|let)\s*\{([^}]+)\}\s*=\s*(?:\(?\s*)?(?:%s)\b'%alt,own):
        fields|={x.split(':')[0].split('=')[0].strip() for x in m.group(1).split(',') if x.strip() and not x.strip().startswith('...')}
    # validation errors anywhere the handler reaches name the field
    for _,t in segs:
        for m in re.finditer(r'type:\s*"(\w+)"\s*,\s*field:\s*"([a-z_][\w]*)',t):
            fields.add(m.group(2))
            if m.group(1)=='missing_field': required.add(m.group(2))
        fields|=set(re.findall(r'field:\s*"([a-z_]\w*)"',t))
    fields-={'length','map','filter','then','catch'}
    return fields, required

# ---------------------------------------------------------------- response
def const_string(mod,name):
    m=re.search(r'const\s+%s\s*(?::[^=]+)?=\s*'%re.escape(name),mod_text(mod))
    if not m: return None
    rest=mod_text(mod)[m.end():m.end()+3000]
    stmt=rest.split(';',1)[0]
    parts=re.findall(r'["`\']([^"`\']*)["`\']',stmt)
    return ' '.join(parts) if parts else None
def cols(s):
    out=set()
    for c in split_top(s):
        c=c.strip()
        if not c: continue
        m=re.match(r'^([a-z_]\w*)\s*(?::|\(|$)',c)   # alias:col , rel(...) , col
        if m: out.add(m.group(1))
    return out
def select_cols(mod,own,var):
    """columns of the query whose result is bound to `var`"""
    for m in re.finditer(r'\{\s*data\s*(?::\s*(\w+))?[^}]*\}\s*=\s*await',own):
        if (m.group(1) or 'data')!=var: continue
        stmt=own[m.end():m.end()+1500].split(';\n',1)[0]
        sels=re.findall(r'\.select\(\s*([^)]*?)\s*\)',stmt)
        if not sels: continue
        a=sels[-1].strip()
        if re.match(r'^[A-Z_][A-Z0-9_]*$',a):
            s=const_string(mod,a); return cols(s) if s else None
        mm=re.match(r'^["`\']([^"`\']*)["`\']',a)
        if mm: return cols(mm.group(1))
    return None
def mapper_keys(mod,name,cache,own_ctx):
    info=g.module_info(mod,cache)
    target=(mod,name)
    if info and name not in info[0] and name in info[1]: target=info[1][name]
    info=g.module_info(target[0],cache)
    if not info or target[1] not in info[0]: return None
    body=info[0][target[1]]
    m=re.search(r'return\s*\{',body) or re.search(r'=>\s*\(\s*\{',body)
    if not m: return None
    lit=balanced(body,body.index('{',m.start()))
    return expand(target[0],body,literal_keys(lit),cache) if lit else None
def expand(mod,own,keys,cache):
    out=set(k for k in keys if k!='...')
    for sp in keys.get('...',[]):
        v=re.match(r'^\(?\s*(\w+)',sp)
        c=select_cols(mod,own,v.group(1)) if v else None
        if c: out|=c
        else: out.add('...?')
    return out
def expr_fields(mod,own,expr,cache):
    expr=expr.strip()
    if expr.startswith('{'):
        lit=balanced(expr,0); return expand(mod,own,literal_keys(lit),cache) if lit else None
    m=re.match(r'^(\w+)\(',expr)
    if m: return mapper_keys(mod,m.group(1),cache,own)
    m=re.match(r'^(\w+)$',expr)
    if m: return select_cols(mod,own,m.group(1))
    return None
def response_fields(mod,fn,cache):
    info=g.module_info(mod,cache); own=info[0][fn]
    best=None
    for m in re.finditer(r'jsonResponse\(',own):
        call=balanced(own,m.end()-1,'(',')')
        if not call: continue
        args=split_top(call[1:-1])
        if not args: continue
        status=args[1].strip() if len(args)>1 else '200'
        if not re.match(r'^(200|201|202)$',status) and not re.search(r'\?\s*20\d\s*:\s*20\d',status): continue
        f=expr_fields(mod,own,args[0],cache)
        if f and (best is None or len(f)>len(best)):
            best=f; best_expr=args[0].strip()
    if best is None: return None,None
    # unwrap {data: X} one level for comparison
    inner=None
    if best_expr.startswith('{'):
        k=literal_keys(balanced(best_expr,0))
        if 'data' in k: inner=expr_fields(mod,own,k['data'],cache) or map_inner(mod,own,k['data'],cache)
    return best, inner
def map_inner(mod,own,expr,cache):
    m=re.search(r'\.map\(\s*(\w+)\s*\)',expr) or re.search(r'\.map\(\s*\(?\w+\)?\s*=>\s*(\w+)\(',expr)
    return mapper_keys(mod,m.group(1),cache,own) if m else None

def read_all(doc):
    cache={}; out={}
    for p,ms in doc['paths'].items():
        for m,op in ms.items():
            if m not in g.METHODS or not isinstance(op,dict): continue
            mod,_,fn=(op.get('x-handler') or '').partition('.')
            info=g.module_info(mod,cache)
            if not info or fn not in info[0]: out[(m,p)]=None; continue
            try:
                rf,req=request_fields(mod,fn,cache); resp,inner=response_fields(mod,fn,cache)
            except Exception as e:
                out[(m,p)]={'error':repr(e)}; continue
            out[(m,p)]={'req':rf,'required':req,'resp':resp,'resp_inner':inner}
    return out

if __name__=='__main__':
    doc=spec_io.load_spec(T.SPEC); truth=T.truth(doc); got=read_all(doc)
    errs=[k for k,v in got.items() if v and 'error' in v]; print('reader errors:',len(errs),errs[:3], [got[k]['error'] for k in errs[:2]])
    n=len(got); ok=[k for k,v in got.items() if v and 'error' not in v]
    wr=[k for k in ok if k[0]!='get']
    print('operations',n,'| request fields read for',sum(1 for k in wr if got[k]['req']),'of',len(wr),'writes | response fields read for',sum(1 for k in ok if got[k]['resp']),'of',len(ok))
    def cmp(label,pairs):
        tp=fp=fn_=0; exact=0; rows=[]
        for k,(g_,t_) in pairs.items():
            g_=set(g_ or ())-{'...?'}; t_=set(t_)
            tp+=len(g_&t_); fp+=len(g_-t_); fn_+=len(t_-g_); exact+=g_==t_
            rows.append((k,sorted(g_-t_),sorted(t_-g_),len(g_&t_)))
        print(f'\n== {label}: {len(pairs)} endpoints, exact match {exact}; fields agree {tp}, only in code {fp}, only in spec {fn_}')
        for k,a,b,c in rows: print(f'  {k[0].upper():5}{k[1]:38} agree {c:2} | only in code {a[:7]}{"…" if len(a)>7 else ""} | only in spec {b[:7]}{"…" if len(b)>7 else ""}')
    cmp('REQUEST', {k:(got[k]['req'],truth[k]['req']) for k in ok if truth[k]['req']})
    def resp_pick(k):
        t=truth[k]['resp']; gk=got[k]
        if set(t)=={'data','pagination'} or 'data' in t and len(t)<=2: return gk['resp']
        return gk['resp_inner'] if gk['resp_inner'] and (not gk['resp'] or gk['resp']<={'data'}) else gk['resp']
    cmp('RESPONSE', {k:(resp_pick(k),truth[k]['resp']) for k in ok if truth[k]['resp']})
    json.dump({f'{k[0]} {k[1]}':{a:(sorted(b) if isinstance(b,set) else b) for a,b in v.items()} if v else None for k,v in got.items()}, open(str(pathlib.Path(__file__).parent/'shapes_read.json'),'w'), indent=1)
