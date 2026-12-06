// The ladder: one way down from what a lawyer or examiner asks to what an
// engineer checks. Index (a policy, or a way money moves) -> Process -> Check
// -> Primitive -> Tables. Every page is rendered from system.json, which
// scripts/gen_architecture.py generates; nothing here is written by hand
// about any one control, so every control and every gate rule has a page.
const S = await (await fetch('system.json')).json();

const LEVELS = [
  {n: 1, name: 'Index', q: 'Where do I start?', home: '#/'},
  {n: 2, name: 'Process', q: 'What is required, in what steps?'},
  {n: 3, name: 'Check', q: 'What exact rule decides?', home: '#/gates'},
  {n: 4, name: 'Primitive', q: 'What object is this about?', home: '#/primitives'},
  {n: 5, name: 'Tables', q: 'How is it stored and linked?', home: '#/tables'},
];
const last = {};

// ------------------------------------------------------------------ helpers
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
  return el;
}
const usd = c => '$' + (c / 100).toLocaleString('en-US');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const policyName = pid => S.policies[pid].title.replace(/\s*\(Table-First.*\)\s*$/, '').replace(/\s+Policy$/, '');
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const section = (title, ...kids) => h('section', null, h('p', {class: 'eyebrow'}, title), kids);
const bullets = items => h('ul', null, items.map(i => h('li', null, i)));
const objectOf = code => code.split('.')[0];

function status(c) {
  if (c.scope !== 'in') return {cls: '', short: 'outside', text: 'Outside the system: ' + (c.scopeWhy || 'the catalogue marks it as not implemented by the core')};
  if (c.hermetic === 'green' && c.live === 'green') return {cls: 'good', short: 'tested', text: 'In the system. Its test passes in both tiers: in memory, and against the live database.'};
  if (!c.hermetic && !c.live) return {cls: 'warn', short: 'no test', text: 'In the system, with no per-control test yet.'};
  return {cls: 'warn', short: 'failing', text: `In the system. Test status: in memory ${c.hermetic || 'none'}, live ${c.live || 'none'}.`};
}
function gateOfRecord(id) {
  for (const [gid, g] of Object.entries(S.gates)) for (const r of g.rules) if (r.records.includes(id)) return [gid, r];
  return null;
}
function readable(when, g) {
  let t = when;
  for (const [k, v] of Object.entries(g.limits)) t = t.replace(new RegExp(`\\b${k}\\b`, 'g'), v.unit === 'cents' ? usd(v.value) : v.value);
  return t.replace(/\band\b/g, 'and').replace(/_/g, ' ');
}
const primitives = (() => {
  const out = new Map();
  for (const code of Object.keys(S.events)) {
    const o = objectOf(code);
    if (!out.has(o)) out.set(o, []);
    out.get(o).push(code);
  }
  return out;
})();
const machineOf = name => Object.entries(S.machines).find(([k]) => norm(k) === norm(name));
const controlObjects = c => [...new Set([...c.triggers, ...c.produced].map(([code]) => objectOf(code)))];

// -------------------------------------------------------------------- views
const VIEWS = {
  home(tab = 'policies') {
    const pols = Object.entries(S.policies).sort((a, b) => policyName(a[0]).localeCompare(policyName(b[0])));
    const orphan = Object.entries(S.gates).flatMap(([gid, g]) => g.rules.filter(r => !r.serves.length).map(r => [gid, r]));
    const policyList = [
      pols.map(([pid, p]) => {
        const cs = p.controls.map(u => S.controls[u]), inn = cs.filter(c => c.scope === 'in'), green = inn.filter(c => c.live === 'green');
        return h('a', {class: 'ob', href: `#/policy/${pid}`}, h('span', {class: 'tag'}, plural(cs.length, 'control')), h('strong', null, policyName(pid)),
          h('span', {class: 'why'}, `${inn.length} in the system · ${green.length} tested green · ${cs.length - inn.length} outside`));
      }),
      orphan.length ? h('a', {class: 'ob', href: '#/gates'}, h('span', {class: 'tag warn'}, plural(orphan.length, 'check')), h('strong', null, 'Operating rules with no policy'),
        h('span', {class: 'why'}, orphan.map(([, r]) => r.name).join(', ') + '. No stated policy requirement rests on these.')) : null,
    ];
    const flowList = Object.entries(S.gates).flatMap(([gid, g]) => g.rails.map(m => {
      const posts = S.modules[m].ops.filter(o => o.startsWith('POST'));
      return h('a', {class: 'ob', href: `#/flow/${gid}/${m}`}, h('span', {class: 'tag good'}, 'money flow'), h('strong', null, m),
        h('span', {class: 'why'}, `${plural(posts.length, 'operation that moves or changes money', 'operations that move or change money')} · passes the ${g.title.toLowerCase()} · exercised by ${plural(S.modules[m].flows.length, 'live flow')}`));
    }));
    return {
      level: 1, title: 'Start from a policy or from the money', question: 'Two ways in. Both lead down to the same checks, objects and tables.',
      map: [h('div', {class: 'tabs'}, h('a', {href: '#/', 'aria-current': String(tab === 'policies')}, 'Policies'), h('a', {href: '#/flows', 'aria-current': String(tab === 'flows')}, 'Money flows')),
        h('div', {class: 'list'}, tab === 'policies' ? policyList : flowList)],
      panel: [h('h2', null, 'A compliance reviewer starts from a policy. An operations reviewer starts from a money flow.'),
        section('What is here', bullets([`${S.counts.policies} policies and ${S.counts.controls} controls, read from the control catalogue.`,
          `${plural(Object.keys(S.gates).length, 'gate')} with ${Object.values(S.gates).reduce((n, g) => n + g.rules.length, 0)} decision rules, read from the API specification.`,
          `${S.counts.operations} operations and ${S.counts.tables} tables, read from the specification and the migrations.`])),
        section('How to read it', h('p', null, 'A policy is an index of its controls. A control opens into its steps. A step that decides something opens into the exact rule. Every rule is about an object, and every object is stored in tables.'))],
    };
  },

  policy(pid) {
    const p = S.policies[pid]; if (!p) return null;
    const cs = p.controls.map(u => [u, S.controls[u]]), inn = cs.filter(([, c]) => c.scope === 'in');
    return {
      level: 1, title: policyName(pid) + ' policy', question: 'Every control in the policy, whether the system covers it, and how its test stands.',
      crumbs: [['Index', '#/']],
      map: h('div', {class: 'list'}, cs.map(([u, c]) => {
        const st = status(c);
        return h('a', {class: 'ob', href: `#/control/${u}`}, h('span', {class: 'tag ' + st.cls}, c.id), h('strong', null, c.title),
          h('span', {class: 'why'}, [st.short === 'tested' ? 'In the system · tested green' : st.short === 'outside' ? 'Outside the system' : 'In the system · ' + st.short,
            c.steps.length ? plural(c.steps.length, 'step') : null, c.gate.length ? plural(c.gate.length, 'gate check') : null].filter(Boolean).join(' · ')));
      })),
      panel: [h('h2', null, `${plural(cs.length, 'control')}. The system covers ${inn.length}; ${inn.filter(([, c]) => c.live === 'green').length} of those are tested green against the live database.`),
        section('Source', h('p', null, 'The policy text is ', h('code', null, p.file), '. Titles, steps and deadlines on the pages below are read from it.')),
        section('What "outside the system" means', h('p', null, 'The catalogue marks the control as something people do, such as training or a board review, so the core has nothing to enforce and no test.'))],
    };
  },

  control(uid) {
    const c = S.controls[uid]; if (!c) return null;
    const st = status(c), objs = controlObjects(c);
    const stepObj = s => s.code && primitives.has(objectOf(s.code)) ? objectOf(s.code) : null;
    return {
      level: 2, title: `${c.id} · ${c.title}`, question: 'What the policy requires, as steps: what starts each one, what it needs, what it leaves behind, and by when.',
      crumbs: [['Index', '#/'], [policyName(c.policy), `#/policy/${c.policy}`]],
      map: c.steps.length ? h('ol', {class: 'steps'}, c.steps.map(s => h('li', null,
        h('strong', null, s.when || s.code),
        h('dl', null,
          s.needs.length ? [h('dt', null, 'Needs'), h('dd', null, s.needs.join('; '))] : null,
          s.makes.length ? [h('dt', null, 'Leaves'), h('dd', null, s.makes.join('; '))] : null,
          s.within ? [h('dt', null, 'By when'), h('dd', null, s.within)] : null,
          s.code ? [h('dt', null, 'Event'), h('dd', null, stepObj(s) ? h('a', {href: `#/primitive/${stepObj(s)}`}, h('code', null, s.code)) : h('code', null, s.code))] : null))))
        : h('p', {class: 'empty'}, 'The policy lists no steps for this control.'),
      panel: [h('h2', null, st.text),
        c.citations.length ? section('Why it exists', h('p', null, c.citations.join(' · '))) : null,
        section('What the system does', h('p', null, c.behavior.replace(/`/g, ''))),
        c.gate.length ? section('Checks that decide part of this', bullets(c.gate.map(([id, , verdict]) => {
          const hit = gateOfRecord(id);
          return [hit ? h('a', {href: `#/check/${hit[0]}/${hit[1].id}`}, hit[1].name) : h('code', null, id), ` — ${verdict.replace(/_/g, ' ')}`];
        })), h('p', null, 'For a declared gate this is computed by the solver from the policy\'s requirements. For other checks it is a reviewed judgment from the crosswalk.')) : null,
        objs.length ? section('Objects it is about', h('div', {class: 'pills'}, objs.map(o => primitives.has(o) ? h('a', {href: `#/primitive/${o}`}, o) : h('span', null, o)))) : null,
        c.modules.length ? section('Where it runs', h('p', null, c.modules.map(m => h('code', null, m + '.ts ')))) : null,
        c.blockedOn ? h('section', {class: 'note'}, h('p', {class: 'eyebrow'}, 'Blocked on'), h('p', null, c.blockedOn)) : null],
    };
  },

  flow(gid, m) {
    const g = S.gates[gid], mod = S.modules[m]; if (!g || !mod) return null;
    return {
      level: 2, title: `Money flow · ${m}`, question: 'Where the money is at each step, and every check it must pass on the way.',
      crumbs: [['Index', '#/flows']],
      map: [h('ol', {class: 'steps'},
        h('li', null, h('strong', null, 'A request arrives'), h('dl', null, h('dt', null, 'Operations'), h('dd', null, mod.ops.filter(o => o.startsWith('POST')).map(o => h('div', null, h('code', null, o)))))),
        g.rules.map(r => h('li', {class: r.effect}, h('a', {class: 'steplink', href: `#/check/${gid}/${r.id}`}, h('strong', null, r.name)),
          h('dl', null, h('dt', null, 'If'), h('dd', null, readable(r.when, g)), h('dt', null, 'Then'), h('dd', null, r.effect === 'refuse' ? 'Refused. Nothing moves.' : 'An alert opens. The movement continues.')))),
        h('li', null, h('strong', null, 'The money moves'), h('dl', null, h('dt', null, 'Ledger'), h('dd', null, 'Posted to the Blnk ledger and recorded on the transfer row.')))),
        h('p', {class: 'outcome'}, 'Checks run in this order. The first one that refuses ends the flow.')],
      panel: [h('h2', null, `A ${m} movement that reaches the gate passes the same ${g.rules.length} checks, in the same order.`),
        h('section', {class: 'note'}, h('p', {class: 'eyebrow'}, 'Not derived yet'), h('p', null, 'This module calls the gate. Which of its operations do, and which only change a record without moving money, is not read from the code yet.')),
        section('The gate', h('p', null, g.about), h('p', null, h('a', {href: `#/gate/${gid}`}, 'What is proven about these checks'))),
        section('Tested by', h('p', null, `${plural(mod.flows.length, 'live flow')} call this module's operations against the deployed core: `, mod.flows.slice(0, 12).map(f => h('code', null, f + ' ')))),
        section('Where it runs', h('p', null, h('code', null, mod.file)))],
    };
  },

  gates() {
    return {
      level: 3, title: 'Checks', question: 'Every rule that decides whether money moves, in the order it runs.',
      crumbs: [['Index', '#/']],
      map: h('div', {class: 'list'}, Object.entries(S.gates).map(([gid, g]) => [h('p', {class: 'group'}, h('a', {href: `#/gate/${gid}`}, g.title)),
        g.rules.map((r, i) => h('a', {class: 'ob', href: `#/check/${gid}/${r.id}`}, h('span', {class: 'tag ' + (r.effect === 'refuse' ? 'warn' : 'good')}, `${i + 1} · ${r.effect}`), h('strong', null, r.name), h('span', {class: 'why'}, readable(r.when, g))))])),
      panel: [h('h2', null, 'These rules are declared once, in the API specification. The running code is generated from them.'),
        section('What that means', bullets(['The limits and comparisons the system uses are these exact ones.', 'A solver has checked statements about the rules for every possible movement, not for sampled cases.', 'Every decision the gate records carries the fingerprint of this rule set.'])),
        section('Rule set', h('p', null, h('code', null, S.ruleSet)))],
    };
  },

  gate(gid) {
    const g = S.gates[gid]; if (!g) return null;
    const proven = g.properties.filter(p => p.verdict === 'proven'), gaps = g.properties.filter(p => p.verdict !== 'proven');
    return {
      level: 3, title: g.title, question: 'What is proven about these checks, and what is still an open question.',
      crumbs: [['Index', '#/'], ['Checks', '#/gates']],
      map: h('div', {class: 'list'},
        h('p', {class: 'group'}, 'What the policy requires of this gate'),
        g.requirements.map(q => h('a', {class: 'ob', href: `#/control/${q.control}`}, h('span', {class: 'tag ' + (q.verdict === 'satisfied' ? 'good' : 'warn')}, q.verdict === 'satisfied' ? 'met' : 'not met'), h('strong', null, q.statement),
          h('span', {class: 'why'}, `${S.controls[q.control] ? S.controls[q.control].id : q.control} · policy text: “${q.source}” · ` + (q.verdict === 'satisfied' ? 'rests on ' + q.rests_on.map(id => g.rules.find(r => r.id === id).name).join(', ') : q.counterexample)))),
        h('p', {class: 'group'}, 'Proven for every possible movement'),
        proven.map(p => h('div', {class: 'ob'}, h('span', {class: 'tag good'}, 'proven'), h('strong', null, p.statement))),
        gaps.length ? h('p', {class: 'group'}, 'Not true today, with the question it raises') : null,
        gaps.map(p => h('div', {class: 'ob'}, h('span', {class: 'tag warn'}, 'open'), h('strong', null, p.statement), h('span', {class: 'why'}, p.question || ''))),
        h('p', {class: 'group'}, 'The checks, in order'),
        g.rules.map((r, i) => h('a', {class: 'ob', href: `#/check/${gid}/${r.id}`}, h('span', {class: 'tag ' + (r.effect === 'refuse' ? 'warn' : 'good')}, `${i + 1} · ${r.effect}`), h('strong', null, r.name), h('span', {class: 'why'}, readable(r.when, g))))),
      panel: [h('h2', null, `${proven.length} statements proven, ${gaps.length} open.`),
        section('How it was checked', bullets(['A solver examined the rules for every possible amount, balance and account state.', `The rules can behave in ${g.behaviours} distinct ways. The running code was put through ${g.cases} boundary cases, one at each edge of each, and did what the rules require every time.`])),
        section('Limits', Object.entries(g.limits).map(([k, v]) => h('p', null, h('strong', null, v.unit === 'cents' ? usd(v.value) : v.value), ` — ${v.meaning}. `, h('code', null, k)))),
        g.notModelled.length ? section('Policy asks that the gate cannot express', bullets(g.notModelled.map(n => [S.controls[n.control] ? h('a', {href: `#/control/${n.control}`}, S.controls[n.control].id) : n.control, ' — ', n.statement, ' ', h('em', null, n.needs)]))) : null,
        section('What this does not show', h('p', null, 'That these are the right rules. A proven statement says the rules behave as stated, not that the law asks for exactly this.')),
        section('Runs in', h('p', null, h('code', null, g.handler), ' · used by ', g.rails.map(m => h('a', {href: `#/flow/${gid}/${m}`}, m + ' '))))],
    };
  },

  check(gid, rid) {
    const g = S.gates[gid], i = g ? g.rules.findIndex(r => r.id === rid) : -1; if (i < 0) return null;
    const r = g.rules[i], used = Object.keys(g.inputs).filter(k => new RegExp(`\\b${k}\\b`).test(r.when));
    return {
      level: 3, title: `Check ${i + 1} of ${g.rules.length} · ${r.name}`, question: 'The exact rule, what the system does when it is met, and what it leaves behind.',
      crumbs: [['Index', '#/'], ['Checks', '#/gates'], [g.title, `#/gate/${gid}`]],
      map: [h('div', {class: 'obj'}, h('header', null, h('small', null, 'Rule'), h('strong', null, readable(r.when, g))),
        h('div', {class: 'comp'}, h('p', {class: 'eyebrow'}, 'As declared'), h('code', null, r.when)),
        h('div', {class: 'comp'}, h('p', {class: 'eyebrow'}, 'What it reads'), used.map(k => h('div', {class: 'frow'}, h('code', null, k), h('span', null, g.inputs[k]))))),
      h('div', {class: 'obj'}, h('header', null, h('small', null, 'System check'), h('strong', null, r.effect === 'refuse' ? 'Refuses the movement' : 'Opens an alert and lets the movement continue')),
        h('div', {class: 'comp'}, h('div', {class: 'frow'}, h('span', null, 'Position'), h('span', null, `${i + 1} of ${g.rules.length}. Reached only if no earlier check refused.`)),
          h('div', {class: 'frow'}, h('span', null, 'Runs in'), h('code', null, g.handler)))),
      h('div', {class: 'obj'}, h('header', null, h('small', null, 'Evidence'), h('strong', null, 'A control result, stamped with the rule set')),
        h('div', {class: 'comp'}, h('div', {class: 'frow'}, h('span', null, 'Recorded as'), h('span', null, r.records.map(x => h('code', null, x + ' ')))),
          h('div', {class: 'frow'}, h('span', null, 'Stored in'), h('a', {href: '#/tables/core.control_result'}, 'core.control_result')),
          h('div', {class: 'frow'}, h('span', null, 'Rule set'), h('code', null, S.ruleSet.slice(0, 23) + '…')))),
      h('p', {class: 'outcome'}, i > 0 ? h('a', {href: `#/check/${gid}/${g.rules[i - 1].id}`}, '← ' + g.rules[i - 1].name) : null, ' ', i < g.rules.length - 1 ? h('a', {href: `#/check/${gid}/${g.rules[i + 1].id}`}, g.rules[i + 1].name + ' →') : null)],
      panel: [h('h2', null, r.effect === 'refuse' ? 'If this is true, nothing moves.' : 'If this is true, the BSA Officer is alerted and the money still moves.'),
        section('The control behind it', r.serves.length ? bullets(r.serves.map(x => {
          const c = S.controls[x.control], q = x.requirement && g.requirements.find(y => y.id === x.requirement && y.control === x.control);
          return [c ? h('a', {href: `#/control/${x.control}`}, `${c.id} · ${c.title}`) : h('code', null, x.control),
            q ? [' — the policy requires: ', h('em', null, q.statement), ' Proven for every movement; it stops being true without this check.'] : ' — this check is that control: it records evidence under the control\'s own id.'];
        })) : h('p', null, 'None. No stated policy requirement rests on this check.'),
          h('p', null, 'Worked out by the solver from the policy\'s compiled requirements. Nobody wrote this link down.')),
        section('Proven about the gate it belongs to', h('p', null, h('a', {href: `#/gate/${gid}`}, `${g.properties.filter(p => p.verdict === 'proven').length} statements proven, ${g.properties.filter(p => p.verdict !== 'proven').length} open`)))],
    };
  },

  primitives() {
    const withTable = [...primitives.keys()].filter(o => S.tables['core.' + o]).sort();
    return {
      level: 4, title: 'Primitives', question: 'The objects the system keeps: each has fields, states, events and a table.',
      crumbs: [['Index', '#/']], search: true,
      map: h('div', {class: 'list'}, withTable.map(o => h('a', {class: 'ob', href: `#/primitive/${o}`, 'data-find': o}, h('span', {class: 'tag'}, plural(primitives.get(o).length, 'event')), h('strong', null, o),
        h('span', {class: 'why'}, `${S.tables['core.' + o].columns.length} fields${machineOf(o) ? ' · ' + machineOf(o)[1].states.length + ' states' : ''}`)))),
      panel: [h('h2', null, `${withTable.length} objects have both a table and events.`), section('How to read it', h('p', null, 'An object is what a rule is about: an alert, a case, a transfer. Open one to see its fields, the states it moves through and what happens to it.'))],
    };
  },

  primitive(name) {
    const evs = primitives.get(name) || [], t = S.tables['core.' + name], mc = machineOf(name);
    if (!evs.length && !t) return null;
    const ctl = [...new Set(evs.flatMap(e => [...S.events[e].triggerOf, ...S.events[e].producedBy]))].filter(u => S.controls[u]);
    const slug = name.replace(/_/g, '-'), ops = Object.keys(S.operations).filter(o => o.includes('/' + slug) || o.includes('/' + name));
    return {
      level: 4, title: name, question: 'One object: what it holds, the states it moves through, and what happens to it.',
      crumbs: [['Index', '#/'], ['Primitives', '#/primitives']],
      map: h('div', {class: 'obj'}, h('header', null, h('small', null, 'Object'), h('strong', null, name)),
        t ? h('div', {class: 'comp'}, h('p', {class: 'eyebrow'}, 'Fields'), t.columns.slice(0, 14).map(([n, ty]) => h('div', {class: 'frow'}, h('code', null, n), h('span', null, ty))),
          t.columns.length > 14 ? h('p', {class: 'why'}, `and ${t.columns.length - 14} more`) : null, h('p', null, h('a', {href: `#/tables/core.${name}`}, 'How it is stored and linked →'))) : h('div', {class: 'comp'}, h('p', null, 'No table of its own.')),
        mc ? h('div', {class: 'comp'}, h('p', {class: 'eyebrow'}, 'States'), h('div', {class: 'pills'}, mc[1].states.map(s => h('span', null, s)))) : null,
        evs.length ? h('div', {class: 'comp'}, h('p', {class: 'eyebrow'}, `What happens to it · ${plural(evs.length, 'event')}`), h('div', {class: 'pills'}, evs.slice(0, 24).map(e => h('span', null, e.slice(name.length + 1) || e))), evs.length > 24 ? h('p', {class: 'why'}, `and ${evs.length - 24} more`) : null) : null,
        ops.length ? h('div', {class: 'comp'}, h('p', {class: 'eyebrow'}, 'Operations'), ops.slice(0, 12).map(o => h('div', {class: 'frow'}, h('code', null, o), h('span', null, S.operations[o].summary || '')))) : null),
      panel: [h('h2', null, `${plural(ctl.length, 'control')} ${ctl.length === 1 ? 'is' : 'are'} about this object.`),
        ctl.length ? section('Controls', bullets(ctl.slice(0, 20).map(u => h('a', {href: `#/control/${u}`}, `${S.controls[u].id} · ${S.controls[u].title}`))), ctl.length > 20 ? h('p', null, `and ${ctl.length - 20} more`) : null) : null,
        t && t.modules.length ? section('Code that reads or writes it', h('p', null, t.modules.map(m => h('code', null, m + '.ts ')))) : null],
    };
  },

  tables() {
    const core = Object.keys(S.tables).filter(k => k.startsWith('core.')).sort();
    return {
      level: 5, title: 'Tables', question: 'Every table in the core schema, replayed from the migrations.',
      crumbs: [['Index', '#/']], search: true,
      map: h('div', {class: 'list'}, core.map(k => { const t = S.tables[k]; return h('a', {class: 'ob', href: `#/tables/${k}`, 'data-find': k}, h('span', {class: 'tag'}, plural(t.columns.length, 'column')), h('strong', null, t.name),
        h('span', {class: 'why'}, `${plural(t.fks.length + t.referencedBy.length, 'enforced link')} · used by ${plural(t.modules.length, 'module')}`)); })),
      panel: [h('h2', null, `${core.length} tables hold the core's records.`), section('Enforced links', h('p', null, 'A link counts here only when the database itself refuses a row that breaks it. Links kept only by code are not drawn.'))],
    };
  },

  table(key) {
    const t = S.tables[key]; if (!t) return null;
    const fkCols = new Set(t.fks.map(([c]) => c));
    const box = (k, focus, marked) => { const x = S.tables[k]; if (!x) return h('div', {class: 'tbl'}, h('header', null, h('strong', null, k)));
      return h('div', {class: 'tbl' + (focus ? ' focus' : '')}, h('header', null, focus ? h('strong', null, x.name) : h('a', {href: `#/tables/${k}`}, x.name), h('span', null, x.schema)),
        x.columns.slice(0, focus ? 40 : 8).map(([n, ty]) => h('div', {class: 'row' + (marked.has(n) ? ' ref' : '')}, h('span', null, n), h('span', {class: 'ty'}, ty.split(' ')[0]))),
        x.columns.length > (focus ? 40 : 8) ? h('div', {class: 'more'}, `and ${x.columns.length - (focus ? 40 : 8)} more`) : null); };
    const obj = primitives.has(t.name) ? t.name : null;
    return {
      level: 5, title: key, question: 'How this table is stored, and which links the database itself enforces.',
      crumbs: [['Index', '#/'], ['Tables', '#/tables'], obj ? [obj, `#/primitive/${obj}`] : null].filter(Boolean),
      map: h('div', {class: 'schema'}, t.referencedBy.map(([k, col]) => box(k, false, new Set([col]))), box(key, true, fkCols), t.fks.map(([, k]) => box(k, false, new Set(['id'])))),
      panel: [h('h2', null, t.fks.length + t.referencedBy.length ? `The database enforces ${plural(t.fks.length + t.referencedBy.length, 'link')} on this table.` : 'The database enforces no links on this table.'),
        t.fks.length ? section('Points to', bullets(t.fks.map(([c, k]) => [h('code', null, c), ' → ', h('a', {href: `#/tables/${k}`}, k)]))) : null,
        t.referencedBy.length ? section('Pointed to by', bullets(t.referencedBy.map(([k, c]) => [h('a', {href: `#/tables/${k}`}, k), ' · ', h('code', null, c)]))) : null,
        !t.fks.length && !t.referencedBy.length ? h('section', {class: 'note'}, h('p', {class: 'eyebrow'}, 'Worth knowing'), h('p', null, 'Any connection between this table and others is kept by the code that writes it, not by the database.')) : null,
        section('Defined in', h('p', null, h('code', null, `${t.migration}:${t.line}`))),
        t.modules.length ? section('Code that reads or writes it', h('p', null, t.modules.map(m => h('code', null, m + '.ts ')))) : null],
    };
  },

  runs() {
    return {
      level: 0, title: 'Where this runs', question: 'The deployed parts, and the rebuild that derives everything on these pages.',
      crumbs: [['Index', '#/']],
      map: h('div', {class: 'list'}, h('p', {class: 'group'}, 'Deployed parts'),
        S.containers.map(c => h('div', {class: 'ob'}, h('span', {class: 'tag'}, c.kind.split(' · ')[0].slice(0, 14)), h('strong', null, c.title), h('span', {class: 'why'}, (c.about || '').slice(0, 220)))),
        h('p', {class: 'group'}, 'The rebuild, in order'),
        S.steps.map(s => h('div', {class: 'ob'}, h('span', {class: 'tag ' + (s.gate ? 'warn' : '')}, s.gate ? 'gate' : 'builds'), h('strong', null, s.script.split('/').pop()), h('span', {class: 'why'}, s.about || s.note || '')))),
      panel: [h('h2', null, 'One ordered rebuild derives every page here from the specification, the policies and the source.'),
        section('Gates', h('p', null, `${S.steps.filter(s => s.gate).length} of the ${S.steps.length} steps are gates: the build fails when a derived file and its source disagree.`)),
        section('The full map', h('p', null, h('a', {href: 'index.html'}, 'Open the architecture map'), ' for containers, modules and every operation.'))],
    };
  },
};

// ------------------------------------------------------------------- router
function resolve() {
  const [, a, ...rest] = decodeURIComponent(location.hash || '#/').split('/');
  const arg = rest.join('/');
  switch (a || '') {
    case '': return VIEWS.home('policies');
    case 'flows': return VIEWS.home('flows');
    case 'policy': return VIEWS.policy(arg);
    case 'control': return VIEWS.control(arg);
    case 'flow': return VIEWS.flow(rest[0], rest[1]);
    case 'gates': return VIEWS.gates();
    case 'gate': return VIEWS.gate(arg);
    case 'check': return VIEWS.check(rest[0], rest[1]);
    case 'primitives': return VIEWS.primitives();
    case 'primitive': return VIEWS.primitive(arg);
    case 'tables': return arg ? VIEWS.table(arg) : VIEWS.tables();
    case 'runs': return VIEWS.runs();
    default: return null;
  }
}

function render() {
  const v = resolve() || {level: 1, title: 'Not found', question: 'Nothing in the inventory matches this address.', crumbs: [['Index', '#/']], map: h('p', {class: 'empty'}, h('a', {href: '#/'}, 'Back to the index')), panel: []};
  if (v.level) last[v.level] = location.hash || '#/';
  const $ = id => document.getElementById(id);
  $('rail').replaceChildren(...LEVELS.map(l => h('a', {href: l.n === v.level ? null : (last[l.n] || l.home), 'aria-current': l.n === v.level ? 'page' : null},
    h('small', null, `Level ${l.n}`), h('b', null, l.name), h('span', null, l.q))));
  $('crumbs').replaceChildren(...(v.crumbs || []).flatMap(([t, href]) => [h('a', {href}, t), h('span', null, '›')]));
  $('lvl').textContent = v.level ? `Level ${v.level} · ${LEVELS[v.level - 1].name}` : 'Outside the ladder';
  $('title').textContent = v.title;
  $('question').textContent = v.question;
  const map = [v.map].flat();
  if (v.search) {
    map.unshift(h('input', {class: 'search', type: 'search', placeholder: 'Filter by name', 'aria-label': 'Filter by name', oninput: e => {
      const q = e.target.value.toLowerCase();
      for (const el of document.querySelectorAll('[data-find]')) el.hidden = !el.dataset.find.includes(q);
    }}));
  }
  $('map').replaceChildren(...map);
  $('panel').replaceChildren(...[v.panel].flat().filter(Boolean));
  $('foot').textContent = `Generated from the repository by scripts/gen_architecture.py. ${S.counts.controls} controls, ${S.counts.operations} operations, ${S.counts.tables} tables. Rule set ${S.ruleSet.slice(0, 19)}…`;
  document.title = `${v.title} · Cassandra Explorer`;
  window.scrollTo(0, 0);
}
addEventListener('hashchange', render);
render();
