// Why Code: junta as buscas num único conjunto sem repetidos, numera cada log (a resposta escolhe pelo
// número), calcula a idade em código e esconde e-mails e ids.
const plan = $('Guard').first().json;
const doc = $json.structuredContent?.documents?.[0];
if ($json.error || $json.isError || !doc) return [{ json: { failed: true } }];
const now = Date.now();
const time = (v) => Date.parse(v?.$date ?? v);
const scrub = (s) => String(s ?? '').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]').replace(/\b[0-9a-f]{24}\b/g, '[id]')
  .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/g, '[job]').slice(0, 300);
const age = (ms) => {
  const h = (now - ms) / 36e5;
  return h < 1 ? `há ${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `há ${Math.round(h)} h` : `há ${Math.round(h / 24)} dias`;
};
// Repetições do mesmo erro viram uma linha só, com a contagem.
const rows = new Map();
const add = (r, found) => {
  const ms = time(r.createdAt);
  const message = scrub(r.message);
  const route = scrub(r.route);
  const key = [r.logType, r.httpStatus, r.method, route, message].join('|');
  const row = rows.get(key);
  if (!row) {
    rows.set(key, { when: ms, seen: new Set([ms]), found: new Set([found]), subject: r.subject, logType: r.logType,
      status: r.status, httpStatus: r.httpStatus ?? null, method: r.method ?? null, route, message });
  } else { row.seen.add(ms); row.found.add(found); row.when = Math.max(row.when, ms); }
};
plan.queries.forEach((q) => (doc[q.id] ?? []).forEach((r) => add(r, q.purpose || q.filters.join(', '))));
(doc.focus ?? []).forEach((r) => add(r, 'assunto citado'));
(doc.recent ?? []).forEach((r) => add(r, 'atividade recente'));
(doc.platform ?? []).forEach((r) => add(r, 'FALHA GERAL DA PLATAFORMA (não é do usuário)'));
// Corte por assunto em código: com o assunto citado, os outros nem chegam à resposta. Em queixa de acesso
// a sessão expirada aparece em qualquer rota e fica.
const focus = plan.focus ?? [];
const wanted = (subject, code) => !focus.length || focus.includes(subject) || (plan.access && [401, 406].includes(code));
const logs = [...rows.values()].filter((r) => wanted(r.subject, r.httpStatus)).sort((a, b) => b.when - a.when).map((r, i) => ({
  n: i + 1, age: age(r.when), at: new Date(r.when).toISOString(), times: r.seen.size, subject: r.subject, logType: r.logType,
  status: r.status, httpStatus: r.httpStatus, method: r.method, route: r.route, message: r.message, foundBy: [...r.found],
}));
const totals = (doc.totals ?? []).filter((t) => wanted(t._id.subject, t._id.httpStatus)).map((t) => ({ subject: t._id.subject, httpStatus: t._id.httpStatus, n: t.n, last: age(time(t.last)) }));
const empty = plan.queries.filter((q) => !(doc[q.id] ?? []).length).map((q) => q.purpose || q.filters.join(', '));
return [{ json: { failed: false, days: plan.days, logs, totals, empty } }];
