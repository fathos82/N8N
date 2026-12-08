// Why Code: monta a saída no contrato. Os logs são copiados pelo número (o modelo não os reescreve) e a
// idade que decide perguntar ao usuário é calculada aqui.
const STALE_HOURS = 24;
const fail = (reason) => [{ json: { encontrado: false, logs: [], diagnostico: null, acao_sugerida: null, escalar: true,
  motivo_escalar: reason, ask_user: null } }];
const merged = $('Merge').first().json;
if (merged.failed) return fail('falha ao consultar logs');
let o = Array.isArray($json.relevant) ? $json : null;
if (!o) {
  try { o = JSON.parse(String($json.text ?? '').replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (e) { return fail('falha ao analisar logs'); }
}
const scrub = (v) => (typeof v === 'string'
  ? v.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]').replace(/\b[0-9a-f]{24}\b/g, '[id]') : null);
const chosen = (Array.isArray(o.relevant) ? o.relevant : []).map((n) => merged.logs.find((l) => l.n === Number(n)))
  .filter(Boolean).slice(0, 5);
const newest = Math.max(0, ...chosen.map((l) => Date.parse(l.at)));
const stale = !chosen.length || Date.now() - newest > STALE_HOURS * 36e5;
let ask = scrub(o.ask_user) || null;
if (stale && !ask) {
  ask = chosen.length
    ? 'O registro mais recente sobre isso tem mais de um dia. Quando o problema aconteceu? Se puder, tente de novo e me avise.'
    : 'Não encontrei registro disso nos últimos dias. Quando aconteceu? Se puder, tente de novo e me avise.';
}
const error = chosen.some((l) => l.status === 'Error');
const escalate = o.escalate === true || error;
return [{ json: {
  encontrado: chosen.length > 0,
  logs: chosen.map((l) => ({ quando: l.at, tipo: l.logType, status: l.status, httpStatus: l.httpStatus,
    vezes: l.times, texto: l.message })),
  diagnostico: scrub(o.diagnosis),
  acao_sugerida: scrub(o.next_step),
  escalar: escalate,
  motivo_escalar: escalate ? scrub(o.escalate_reason) || (error ? 'erro da plataforma nos logs' : null) : null,
  ask_user: ask,
} }];
