// Why Code: resume o mapa do cadastro (HTTP /deps) em texto curto, por etapa, para o montador e o formatador.
// Mesma regra do Map Summary: sem itens da plataforma/catálogo que o usuário não cadastra; maior profundidade primeiro.
const SKIP = new Set(['plano', 'hier', 'grupo', 'cons', 'fab']);
const m = $('Map').first().json || {};
const steps = new Map();
for (const [rows, kind] of [[m.requires, 'exige'], [m.optional, 'usa se existir']]) {
  for (const r of rows || []) {
    if (SKIP.has(r.key)) continue;
    if (!steps.has(r.step)) steps.set(r.step, { exige: new Map(), 'usa se existir': new Map() });
    const b = steps.get(r.step)[kind];
    b.set(r.name, Math.max(b.get(r.name) ?? 0, r.depth));
  }
}
const names = (b) => [...b].sort((x, y) => y[1] - x[1]).map(([n]) => n);
const lines = [...steps].map(([step, b]) => {
  const parts = [];
  if (b.exige.size) parts.push(`exige ${names(b.exige).join(', ')}`);
  if (b['usa se existir'].size) parts.push(`usa se existir ${names(b['usa se existir']).join(', ')}`);
  return `- ${step}: ${parts.join('; ')}`;
});
const item = m.item?.name ? `${m.item.name}${m.item.steps?.length ? ` (etapas: ${m.item.steps.map((s) => s.name).join(', ')})` : ''}` : 'não identificado';
// Chaves que podem ser causa de "falta": os pré-requisitos do cadastro (nunca ele mesmo).
const cat = $('Mapping').first().json.category;
const required = {};
for (const r of m.requires || []) if (r.key !== cat && !SKIP.has(r.key)) required[r.key] = r.name;
return [{ json: { item, brief: lines.length ? lines.join('\n') : '- sem pré-requisitos no mapa', required } }];
