// Why Code: junta as respostas de todas as consultas num único item para o formatador.
// Entra: os itens do Run Query (na ordem das consultas) ou o item de recusa do Guard (ok: false).
const planned = $('Guard').all().map((i) => i.json);
if (!planned[0]?.ok) {
  return [{ json: { results: [], note: 'Nenhuma consulta foi executada: não foi possível verificar esta pergunta.' } }];
}
const LIMIT = Math.floor(12000 / planned.length); // teto de caracteres por consulta
const results = $input.all().map((item, i) => {
  const q = planned[i] ?? {};
  const r = item.json;
  const error = r.error || r.isError;
  const body = JSON.stringify(r.structuredContent?.documents ?? r.content ?? r.error ?? r);
  return {
    pergunta: q.purpose || q.view,
    origem: q.view,
    ...(error ? { erro: 'esta consulta falhou' } : { resultado: body.length > LIMIT ? `${body.slice(0, LIMIT)}… (cortado)` : body }),
  };
});
return [{ json: { results, note: planned[0].rejected?.length ? 'Parte das consultas não pôde ser feita.' : null } }];
