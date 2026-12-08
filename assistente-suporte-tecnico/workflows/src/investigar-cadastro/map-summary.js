// Why Code: requirements determinísticos a partir do mapa do item escolhido pelo agente (sem LLM).
// needs/optional por etapa, na ordem de cadastro (maior profundidade primeiro; empate pela soma entre ramos), sem itens da plataforma/catálogo
// que o usuário não cadastra, e sem repetir na etapa o que já está em "Todas".
const SKIP = new Set(['plano', 'hier', 'grupo', 'cons', 'fab']);
const m = $('Map').first().json || {};
const base = $('Validate Output').first().json;
const steps = new Map();
const add = (rows, kind) => {
  for (const r of rows || []) {
    if (SKIP.has(r.key)) continue;
    if (!steps.has(r.step)) steps.set(r.step, { needs: new Map(), optional: new Map() });
    const bucket = steps.get(r.step)[kind];
    const cur = bucket.get(r.name) ?? { max: 0, sum: 0 };
    bucket.set(r.name, { max: Math.max(cur.max, r.depth), sum: cur.sum + r.depth });
  }
};
add(m.requires, 'needs');
add(m.optional, 'optional');
const todas = steps.get('Todas');
const inTodas = new Set(todas ? [...todas.needs.keys(), ...todas.optional.keys()] : []);
const ordered = (bucket, isStep, skip = new Set()) => [...bucket].filter(([n]) => (!isStep || !inTodas.has(n)) && !skip.has(n))
  .sort((a, b) => b[1].max - a[1].max || b[1].sum - a[1].sum).map(([n]) => n);
const requirements = [...steps].map(([step, b]) => ({
  step, needs: ordered(b.needs, step !== 'Todas'), optional: ordered(b.optional, step !== 'Todas', new Set(b.needs.keys())),
})).filter((r) => r.needs.length || r.optional.length)
  .sort((a, b) => (a.step === 'Todas' ? -1 : b.step === 'Todas' ? 1 : a.step.localeCompare(b.step, 'pt', { numeric: true })));
return [{ json: { ...base, field: base.field ?? m.item?.name ?? null, requirements } }];
