// Why Code: trava determinística entre o montador (LLM) e o banco. Valida cada consulta proposta, impõe o escopo
// em código (o modelo nunca escreve ids) e monta uma pipeline de aggregate por consulta.
// Saída: um item { ok: true, view, purpose, args } por consulta válida, ou um único { ok: false, reason }.
// Todas as views são permitidas em qualquer cadastro: quem protege os dados é o escopo imposto abaixo, e
// restringir por categoria impedia de verificar a causa quando o classificador errava ou o caso cruzava assuntos.
const ALL = ['v_properties', 'v_areas', 'v_sectors', 'v_analyses', 'v_advices', 'v_parcellings', 'v_area_parcellings',
  'v_catalog', 'v_diary', 'v_account', 'v_support', 'v_consents', 'v_regions'];
const PUBLIC = new Set(['v_catalog', 'v_parcellings', 'v_regions']); // têm itens da plataforma (isPublic)
// o próprio usuário da sessão também pode ser dono (consultor com fabricante, conta, chamados)
const OWN = new Set(['v_catalog', 'v_account', 'v_support', 'v_consents']);
const STAGES = new Set(['$match', '$group', '$sort', '$project', '$count', '$limit', '$unwind', '$addFields', '$set']);
const BANNED = new Set(['$lookup', '$unionWith', '$graphLookup', '$where', '$function', '$accumulator', '$out', '$merge', '$facet']);
const MAX_LIST = 30;
const MAX_LIST_WIDE = 80;
const MAX_QUERIES = 4;
// Campos que podem ser filtrados em cada view. Nomes (property, area, sector, name…) ficam de fora de
// propósito: o texto do usuário quase nunca é igual ao do banco e o filtro viraria um "não existe" falso.
// `culture` fica fora de v_analyses (vazio nas análises de solo).
const FILTERS = {
  v_properties: ['areas'],
  v_areas: ['culture', 'sectors'],
  v_sectors: ['culture', 'soilAnalyses', 'leafAnalyses', 'correctionRecommendations', 'maintenanceRecommendations', 'leafRecommendations', 'diaryTasks'],
  v_analyses: ['type', 'sampledAt', 'createdAt', 'usedInCorrectionRecommendations', 'usedInMaintenanceRecommendations'],
  v_advices: ['type', 'createdAt', 'applicationDate', 'cropStage', 'fertilizations', 'mixtures'],
  v_parcellings: ['culture', 'cropStage', 'typeParcelling'],
  v_area_parcellings: ['culture', 'compatibleTotal'],
  v_catalog: ['kind', 'active', 'category', 'status', 'createdAt'],
  v_diary: ['entryType', 'category', 'taskStatus', 'scheduledDate', 'origin', 'createdAt'],
  v_account: ['role', 'status', 'subscriptionStatus', 'paymentStatus', 'plan'],
  v_support: ['status', 'createdAt'],
  v_consents: ['type', 'status'],
  v_regions: ['referenceCode', 'stateCode'],
};
// Nomes que identificam a linha: voltam sempre na resposta, para o formatador comparar.
const LABELS = {
  v_properties: ['property'], v_areas: ['property', 'area'], v_sectors: ['property', 'area', 'sector'],
  v_analyses: ['name', 'property', 'area', 'sectors'], v_advices: ['name', 'property', 'area', 'sectors'],
  v_parcellings: ['name', 'properties', 'isPublic'], v_area_parcellings: ['property', 'area'], v_catalog: ['name', 'isPublic'],
  v_diary: ['property', 'area', 'sector'], v_account: [], v_support: ['subject'], v_consents: [], v_regions: [],
};

// Resumo calculado sobre o conjunto INTEIRO de cada lista, para o corte de linhas não distorcer a resposta:
// `by` conta por valor; `zero` conta quantas linhas têm aquele cadastro zerado.
const SUMMARY = {
  v_properties: { zero: ['areas'] },
  v_areas: { by: ['property', 'culture'], zero: ['sectors'] },
  v_sectors: { by: ['property', 'culture'], zero: ['soilAnalyses', 'leafAnalyses', 'correctionRecommendations', 'maintenanceRecommendations', 'leafRecommendations', 'diaryTasks'] },
  v_analyses: { by: ['type', 'property'], zero: ['usedInCorrectionRecommendations', 'usedInMaintenanceRecommendations'] },
  v_advices: { by: ['type', 'property', 'cropStage'] },
  v_parcellings: { by: ['isPublic', 'culture', 'cropStage', 'typeParcelling'] },
  v_area_parcellings: { by: ['culture'], zero: ['compatibleTotal'] },
  v_catalog: { by: ['kind', 'isPublic', 'category', 'active', 'status'] },
  v_diary: { by: ['taskStatus', 'entryType', 'category', 'property', 'area'] },
  v_account: { by: ['role', 'status', 'subscriptionStatus', 'paymentStatus', 'plan'] },
  v_support: { by: ['status'] },
  v_consents: { by: ['type', 'status'] },
};
const MAX_GROUPS = 15;
const summaryFacets = (view, stages) => {
  // Um $project do montador pode tirar os campos, e a contagem sairia falsa: nesse caso não há resumo.
  if (stages.some((s) => '$project' in s)) return {};
  const { by = [], zero = [] } = SUMMARY[view] ?? {};
  return Object.fromEntries([
    ...by.map((f) => [`by_${f}`, [{ $group: { _id: `$${f}`, n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: MAX_GROUPS }]]),
    ...zero.map((f) => [`zero_${f}`, [{ $match: { [f]: 0 } }, { $count: 'n' }]]),
  ]);
};

// Remove do filtro os campos não aceitos, em qualquer nível; devolve null quando não sobra nada.
const clean = (node, view, dropped, kind) => {
  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (['$and', '$or', '$nor'].includes(key) && Array.isArray(value)) {
      const parts = value.map((v) => (v && typeof v === 'object' ? clean(v, view, dropped, kind) : null)).filter(Boolean);
      // Num $or, descartar um lado estreitaria o resultado: descarta o $or inteiro.
      if (parts.length && (key !== '$or' || parts.length === value.length)) out[key] = parts;
      continue;
    }
    const root = key.split('.')[0];
    // Só fertilizante tem `active`: em outro tipo de item o filtro esvazia a lista.
    const onlyFertilizer = view === 'v_catalog' && key === 'active' && kind !== 'fertilizer';
    if (key.startsWith('$') || !FILTERS[view].includes(root) || onlyFertilizer) { dropped.add(root); continue; }
    out[key] = value;
  }
  return Object.keys(out).length ? out : null;
};

const fail = (reason) => [{ json: { ok: false, reason } }];
const cat = $('Mapping').first().json.category;

// Com resposta em JSON, o LLM Chain já entrega o objeto solto no item; sem isso, vem texto em `text`.
let plan = Array.isArray($json.queries) || $json.view ? $json : null;
if (!plan) {
  try { plan = JSON.parse(String($json.text ?? $json.output ?? '').replace(/^```(?:json)?\s*|\s*```$/g, '')); }
  catch (e) { return fail('montador não devolveu JSON'); }
}
const queries = (Array.isArray(plan?.queries) ? plan.queries : plan?.view ? [plan] : []).slice(0, MAX_QUERIES);
if (!queries.length) return fail('nenhuma view cobre a pergunta');

// Nenhum operador proibido em lugar nenhum da proposta.
const walk = (v) => {
  if (Array.isArray(v)) return v.every(walk);
  if (v && typeof v === 'object') return Object.entries(v).every(([k, x]) => !BANNED.has(k) && walk(x));
  return true;
};

// Escopo em código: agricultores que batem com o filtro; sem filtro (ou nome que não é de agricultor), todos.
const uid = String($('Input').first().json.userId);
const scope = $('Scope').first().json;
const farmers = (scope.matched?.length ? scope.matched : scope.farmers ?? []).map((f) => f.id);

// Valida uma consulta e monta a pipeline; devolve { error } se ela não passar.
const build = (q) => {
  if (!q || typeof q !== 'object') return { error: 'consulta não é objeto' };
  if (!ALL.includes(q.view)) return { error: `view ${q.view} não existe` };
  if (!walk(q)) return { error: 'operador proibido na consulta' };
  const raw = q.match && typeof q.match === 'object' && !Array.isArray(q.match) ? q.match : {};
  let stages = Array.isArray(q.stages) ? q.stages : [];
  for (const s of stages) {
    const keys = s && typeof s === 'object' ? Object.keys(s) : [];
    if (keys.length !== 1 || !STAGES.has(keys[0])) return { error: `estágio não permitido: ${keys.join(',') || typeof s}` };
  }
  const dropped = new Set();
  const match = clean(raw, q.view, dropped, raw.kind) ?? {};
  // $match dentro dos estágios, antes de agrupar, passa pela mesma limpeza.
  const firstGroup = stages.findIndex((s) => '$group' in s || '$count' in s);
  stages = stages.map((s, i) => {
    if (!('$match' in s) || (firstGroup >= 0 && i > firstGroup)) return s;
    const m = clean(s.$match ?? {}, q.view, dropped, raw.kind ?? s.$match?.kind);
    return m ? { $match: m } : null;
  }).filter(Boolean);
  // Se um nome foi descartado numa contagem, conta separado por esse nome (senão o total misturaria tudo).
  const names = [...dropped].filter((f) => LABELS[q.view].includes(f));
  if (names.length && firstGroup >= 0) {
    const by = Object.fromEntries(names.map((f) => [f, `$${f}`]));
    stages = stages.map((s) => {
      if ('$count' in s) return { $group: { _id: by, [s.$count]: { $sum: 1 } } };
      if ('$group' in s) return { $group: { ...s.$group, _id: { grupo: s.$group._id, ...by } } };
      return s;
    });
  }
  if (!farmers.length && !OWN.has(q.view) && !PUBLIC.has(q.view)) return { error: 'nenhum agricultor no escopo' };
  const owners = OWN.has(q.view) ? [...new Set([...farmers, uid])] : farmers;
  const scopeMatch = PUBLIC.has(q.view)
    ? { $or: [{ isPublic: true }, { userId: { $in: owners } }, ...(q.view === 'v_parcellings' ? [{ bindingUserIds: { $in: owners } }] : [])] }
    : { userId: { $in: owners } };
  // O filtro do modelo entra AND com o escopo: ele só pode estreitar, nunca alargar.
  const pipeline = [{ $match: Object.keys(match).length ? { $and: [scopeMatch, match] } : scopeMatch }];
  if (stages.some((s) => '$group' in s || '$count' in s)) {
    pipeline.push(...stages, { $limit: 100 });
  } else {
    const fields = Array.isArray(q.fields) ? q.fields.filter((f) => typeof f === 'string' && /^[A-Za-z.]{1,40}$/.test(f)) : [];
    // Além do pedido, voltam sempre os nomes e as colunas que distinguem uma linha da outra (status, tipo,
    // cultura, fase…): sem elas o formatador adivinha.
    const all = [...new Set([...LABELS[q.view], ...FILTERS[q.view], ...fields])].filter((f) => f !== 'createdAt' || fields.includes(f));
    const proj = fields.length ? Object.fromEntries([['_id', 0], ...all.map((f) => [f, 1])]) : { _id: 0, userId: 0, bindingUserIds: 0, farmIds: 0 };
    // Nome descartado: a linha procurada pode estar em qualquer posição, então traz a lista maior.
    const limit = dropped.size ? MAX_LIST_WIDE : Math.min(Math.max(Number(q.limit) || 20, 1), MAX_LIST);
    pipeline.push(...stages, { $facet: { items: [{ $limit: limit }, { $project: proj }], total: [{ $count: 'n' }],
      own: [{ $match: { isPublic: { $ne: true } } }, { $count: 'n' }], ...summaryFacets(q.view, stages) } });
  }
  return { view: q.view, purpose: String(q.purpose ?? '').slice(0, 200), dropped: [...dropped], args: {
    connectionId: 'preconfigured', database: 'practium', collection: q.view, pipeline,
  } };
};

const built = queries.map(build);
const valid = built.filter((b) => !b.error);
if (!valid.length) return fail(built.map((b) => b.error).join('; '));
const rejected = built.filter((b) => b.error).map((b) => b.error);
// Um item por consulta: o Run Query executa cada um, em sequência.
return valid.map((b) => ({ json: { ok: true, ...b, rejected } }));
