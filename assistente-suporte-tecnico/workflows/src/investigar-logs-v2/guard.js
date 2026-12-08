// Why Code: trava entre o montador (LLM) e o banco. O modelo não escreve MongoDB: só lista aspectos
// (assunto, collection, termos, códigos…). O código monta UMA pipeline com todas as buscas ($facet) e impõe
// o dono dos logs. Sem plano válido, ainda traz os logs recentes do usuário.
const GLOSSARY = __GLOSSARY__;
const SUBJECTS = new Set([...GLOSSARY.map((s) => s[0]), 'outros']);
const COLLECTIONS = new Set(GLOSSARY.map((s) => s[2]).filter(Boolean));
const MAX_QUERIES = 4;
const MAX_ROWS = 20;
const MAX_DAYS = 30;
const DEFAULT_DAYS = 7;

let plan = Array.isArray($json.queries) ? $json : null;
if (!plan) {
  try { plan = JSON.parse(String($json.text ?? '').replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (e) { plan = {}; }
}
const uid = String($('Input').first().json.userId);
const now = Date.now();
const iso = (ms) => ({ $date: new Date(ms).toISOString() });
const list = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]).slice(0, 8);
const strings = (v) => list(v).filter((x) => typeof x === 'string' && x.length >= 2 && x.length <= 60);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Cada aspecto vira uma condição; a busca é INCLUSIVA: basta casar com um deles, e quem casa mais vem primeiro.
const conditions = (q) => {
  const out = [];
  const subjects = strings(q.subjects).filter((s) => SUBJECTS.has(s));
  if (subjects.length) out.push({ expr: { $in: ['$subject', subjects] }, label: `assunto ${subjects.join('/')}` });
  const collections = strings(q.collections).filter((c) => COLLECTIONS.has(c));
  if (collections.length) out.push({ expr: { $in: ['$collection', collections] }, label: `collection ${collections.join('/')}` });
  const codes = list(q.httpStatus).map(Number).filter((n) => n >= 100 && n <= 599);
  if (codes.length) out.push({ expr: { $in: ['$httpStatus', codes] }, label: `código ${codes.join('/')}` });
  const levels = strings(q.status).filter((s) => ['Info', 'Warn', 'Error'].includes(s));
  if (levels.length) out.push({ expr: { $in: ['$status', levels] }, label: `nível ${levels.join('/')}` });
  const methods = strings(q.methods).map((m) => m.toUpperCase()).filter((m) => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(m));
  if (methods.length) out.push({ expr: { $in: ['$method', methods] }, label: `operação ${methods.join('/')}` });
  const terms = strings(q.terms).map(escape);
  if (terms.length) {
    const regex = terms.join('|');
    out.push({ expr: { $or: ['$message', '$route', '$logType'].map((f) => (
      { $regexMatch: { input: { $ifNull: [f, ''] }, regex, options: 'i' } })) }, label: `termos ${strings(q.terms).join('/')}` });
  }
  return { out, subjects };
};

// Período: os últimos N dias, ou a janela citada pelo usuário.
const period = (q) => {
  const from = Date.parse(q.from);
  const to = Date.parse(q.to);
  if (from && to && to > from) return { from: Math.max(from, now - MAX_DAYS * 864e5), to };
  const days = Math.min(Math.max(Number(q.days) || DEFAULT_DAYS, 1), MAX_DAYS);
  return { from: now - days * 864e5, to: now + 60000 };
};

const asked = (Array.isArray(plan.queries) ? plan.queries : []).slice(0, MAX_QUERIES)
  .filter((q) => q && typeof q === 'object')
  .map((q) => ({ purpose: String(q.purpose ?? '').slice(0, 150), ...conditions(q), ...period(q) }))
  .filter((q) => q.out.length);
// Queixa de acesso: a sessão expirada deixa de ser ruído.
const access = asked.some((q) => q.subjects.includes('acesso')) || plan.access === true;
const oldest = Math.min(now - DEFAULT_DAYS * 864e5, ...asked.map((q) => q.from));

// Assunto que a pessoa citou: só os logs dele chegam à resposta (vazio = relato vago, chega tudo).
const focus = strings(plan.focus).filter((s) => SUBJECTS.has(s) && s !== 'outros');

const PROJECT = { _id: 0, createdAt: 1, logType: 1, status: 1, httpStatus: 1, method: 1, route: 1, subject: 1, message: 1 };
const mine = { $match: { author: uid, ...(access ? {} : { sessionNoise: { $ne: true } }) } };
const facets = {};
asked.forEach((q, i) => {
  facets[`q${i}`] = [
    mine,
    { $match: { createdAt: { $gte: iso(q.from), $lte: iso(q.to) } } },
    { $set: { score: { $add: q.out.map((c) => ({ $cond: [c.expr, 1, 0] })) } } },
    { $match: { score: { $gt: 0 } } },
    { $sort: { score: -1, createdAt: -1 } },
    { $limit: MAX_ROWS },
    { $project: PROJECT },
  ];
});
if (focus.length) {
  facets.focus = [mine, { $match: { subject: { $in: focus } } }, { $sort: { createdAt: -1 } }, { $limit: MAX_ROWS }, { $project: PROJECT }];
}
// Sempre: o que o usuário fez por último, a contagem do período e as falhas gerais da plataforma.
facets.recent = [mine, { $sort: { createdAt: -1 } }, { $limit: 12 }, { $project: PROJECT }];
facets.totals = [mine, { $group: { _id: { subject: '$subject', httpStatus: '$httpStatus' }, n: { $sum: 1 }, last: { $max: '$createdAt' } } },
  { $sort: { n: -1 } }, { $limit: 20 }];
facets.platform = [{ $match: { author: 'system', status: 'Error' } }, { $sort: { createdAt: -1 } }, { $limit: 5 }, { $project: PROJECT }];

const pipeline = [
  // Único ponto que escolhe de quem são os logs: o usuário da sessão, mais os erros sem usuário.
  { $match: { $or: [
    { author: uid, createdAt: { $gte: iso(oldest) } },
    { author: 'system', status: 'Error', createdAt: { $gte: iso(now - DEFAULT_DAYS * 864e5) } },
  ] } },
  { $facet: facets },
];
return [{ json: {
  queries: asked.map((q, i) => ({ id: `q${i}`, purpose: q.purpose, filters: q.out.map((c) => c.label),
    from: new Date(q.from).toISOString() })),
  days: Math.round((now - oldest) / 864e5),
  focus,
  access,
  args: { connectionId: 'preconfigured', database: 'practium', collection: 'v_logs', pipeline },
} }];
