// Why Code: trava determinística entre o montador (LLM) e o banco. Valida a consulta proposta, impõe o escopo
// em código (o modelo nunca escreve ids) e monta UMA pipeline de aggregate para o MCP.
// Saída: { ok: true, args } para o nó Run Query, ou { ok: false, reason }.
const VIEWS_BY_CAT = {
  prop: ['v_properties', 'v_account'],
  area: ['v_areas', 'v_properties', 'v_account'],
  setor: ['v_sectors', 'v_areas'],
  solo: ['v_sectors', 'v_analyses', 'v_account'],
  folan: ['v_sectors', 'v_analyses', 'v_account'],
  corr: ['v_catalog', 'v_sectors', 'v_analyses', 'v_advices'],
  manut: ['v_parcellings', 'v_catalog', 'v_sectors', 'v_advices', 'v_analyses', 'v_areas'],
  parc: ['v_parcellings', 'v_areas'],
  folrec: ['v_catalog', 'v_sectors', 'v_advices', 'v_analyses'],
  fert: ['v_catalog'],
  pack: ['v_catalog'],
  diario: ['v_diary', 'v_sectors', 'v_advices'],
};
const ALL = ['v_properties', 'v_areas', 'v_sectors', 'v_analyses', 'v_advices', 'v_parcellings', 'v_catalog', 'v_diary', 'v_account'];
const PUBLIC = new Set(['v_catalog', 'v_parcellings']); // têm itens da plataforma (isPublic)
const OWN = new Set(['v_catalog', 'v_account']); // o próprio usuário da sessão também pode ser dono (consultor com fabricante, conta)
const STAGES = new Set(['$match', '$group', '$sort', '$project', '$count', '$limit', '$unwind', '$addFields', '$set']);
const BANNED = new Set(['$lookup', '$unionWith', '$graphLookup', '$where', '$function', '$accumulator', '$out', '$merge', '$facet']);
const MAX_LIST = 30;

const fail = (reason) => [{ json: { ok: false, reason } }];
const cat = $('Mapping').first().json.category;
const allowed = VIEWS_BY_CAT[cat] ?? ALL;

// Com resposta em JSON, o LLM Chain já entrega o objeto solto no item; sem isso, vem texto em `text`.
let q = $json.view ? $json : null;
if (!q) {
  try { q = JSON.parse(String($json.text ?? $json.output ?? '').replace(/^```(?:json)?\s*|\s*```$/g, '')); }
  catch (e) { return fail('montador não devolveu JSON'); }
}
if (!q || typeof q !== 'object') return fail('montador não devolveu objeto');
if (!allowed.includes(q.view)) return fail(`view ${q.view} fora das permitidas para ${cat}`);

// Nenhum operador proibido em lugar nenhum da proposta.
const walk = (v) => {
  if (Array.isArray(v)) return v.every(walk);
  if (v && typeof v === 'object') return Object.entries(v).every(([k, x]) => !BANNED.has(k) && walk(x));
  return true;
};
if (!walk(q)) return fail('operador proibido na consulta');

const match = q.match && typeof q.match === 'object' && !Array.isArray(q.match) ? q.match : {};
const stages = Array.isArray(q.stages) ? q.stages : [];
for (const s of stages) {
  const keys = s && typeof s === 'object' ? Object.keys(s) : [];
  if (keys.length !== 1 || !STAGES.has(keys[0])) return fail(`estágio não permitido: ${keys.join(',') || typeof s}`);
}

// Escopo em código: agricultores que batem com o filtro; sem filtro (ou nome que não é de agricultor), todos.
const uid = String($('Input').first().json.userId);
const scope = $('Scope').first().json;
const farmers = (scope.matched?.length ? scope.matched : scope.farmers ?? []).map((f) => f.id);
if (!farmers.length && !OWN.has(q.view)) return fail('nenhum agricultor no escopo');
const owners = OWN.has(q.view) ? [...new Set([...farmers, uid])] : farmers;
const scopeMatch = PUBLIC.has(q.view)
  ? { $or: [{ isPublic: true }, { userId: { $in: owners } }, ...(q.view === 'v_parcellings' ? [{ bindingUserIds: { $in: owners } }] : [])] }
  : { userId: { $in: owners } };

// O filtro do modelo entra AND com o escopo: ele só pode estreitar, nunca alargar.
const pipeline = [{ $match: Object.keys(match).length ? { $and: [scopeMatch, match] } : scopeMatch }];
const aggregating = stages.some((s) => '$group' in s || '$count' in s);
if (aggregating) {
  pipeline.push(...stages, { $limit: 100 });
} else {
  const fields = Array.isArray(q.fields) ? q.fields.filter((f) => typeof f === 'string' && /^[A-Za-z.]{1,40}$/.test(f)) : [];
  const proj = fields.length ? Object.fromEntries([['_id', 0], ...fields.map((f) => [f, 1])]) : { _id: 0, userId: 0 };
  const limit = Math.min(Math.max(Number(q.limit) || 20, 1), MAX_LIST);
  pipeline.push(...stages, { $facet: { items: [{ $limit: limit }, { $project: proj }], total: [{ $count: 'n' }] } });
}
return [{ json: { ok: true, view: q.view, purpose: String(q.purpose ?? '').slice(0, 200), args: {
  connectionId: 'preconfigured', database: 'practium', collection: q.view, pipeline,
} } }];
