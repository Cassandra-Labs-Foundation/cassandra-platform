"""What the spec already says: for each operation, the field names of its request body and of
its 2xx response (resolving $ref / allOf / arrays), or None when it names none."""
import sys, json
sys.path.insert(0,'scripts')
import spec_io
SPEC='core/core-api.yaml'
def resolve(s, doc, depth=0):
    if not isinstance(s, dict) or depth>8: return {}
    if '$ref' in s:
        return resolve(doc['components']['schemas'].get(s['$ref'].split('/')[-1], {}), doc, depth+1)
    props=dict(s.get('properties') or {})
    for k in ('allOf','oneOf','anyOf'):
        for sub in s.get(k) or []: props.update(resolve(sub, doc, depth+1))
    if s.get('type')=='array' and not props: return {'[]': s.get('items') or {}}
    return props
def content_schema(node):
    c=(node or {}).get('content') or {}
    for v in c.values():
        if isinstance(v,dict) and 'schema' in v: return v['schema']
def truth(doc):
    out={}
    for p,ms in doc['paths'].items():
        for m,op in ms.items():
            if m not in ('get','post','put','patch','delete') or not isinstance(op,dict): continue
            req=resolve(content_schema(op.get('requestBody')), doc) or None
            resp=None
            for code,r in (op.get('responses') or {}).items():
                if str(code).startswith('2'):
                    resp=resolve(content_schema(r), doc) or None
                    if resp: break
            out[(m,p)]={'req':req,'resp':resp,'handler':op.get('x-handler'),'doc':doc}
    return out
if __name__=='__main__':
    doc=spec_io.load_spec(SPEC); t=truth(doc)
    r=[k for k,v in t.items() if v['req']]; s=[k for k,v in t.items() if v['resp']]
    print('ops',len(t),'with request fields',len(r),'with response fields',len(s),'both',len(set(r)&set(s)))
    for k in sorted(set(r)|set(s))[:40]:
        v=t[k]; print(k[0].upper(),k[1],'| req',sorted(v['req'])[:8] if v['req'] else None,'| resp',sorted(v['resp'])[:8] if v['resp'] else None)
