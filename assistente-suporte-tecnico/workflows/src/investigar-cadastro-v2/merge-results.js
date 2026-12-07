// Why Code: junta as respostas de todas as consultas num único item para o formatador e avisa, em cada
// lista, quando só parte das linhas está presente (o formatador não pode tratar o pedaço como o todo).
// Entra: os itens do Run Query (na ordem das consultas) ou o item de recusa do Guard (ok: false).
const planned = $('Guard').all().map((i) => i.json);
if (!planned[0]?.ok) {
  return [{ json: { results: [], note: 'Nenhuma consulta foi executada: não foi possível verificar esta pergunta.' } }];
}
const LIMIT = Math.floor(16000 / planned.length); // teto de caracteres por consulta
const results = $input.all().map((item, i) => {
  const q = planned[i] ?? {};
  const r = item.json;
  const base = { pergunta: q.purpose || q.view, origem: q.view };
  const docs = r.structuredContent?.documents;
  if (r.error || r.isError || !docs) return { ...base, erro: 'esta consulta falhou' };
  const isList = docs.length === 1 && Array.isArray(docs[0]?.items);
  const rows = isList ? docs[0].items : docs;
  const total = isList ? docs[0].total?.[0]?.n ?? 0 : rows.length;
  const kept = [...rows];
  while (kept.length > 1 && JSON.stringify(kept).length > LIMIT) kept.pop();
  const partial = kept.length < total || (!isList && rows.length >= 100);
  return {
    ...base,
    total,
    linhas: kept,
    ...(partial ? { aviso: `LISTA INCOMPLETA: só ${kept.length} de ${total}. Não afirme que algo não existe nem liste "todos" a partir dela.` } : {}),
    ...(q.dropped?.length ? { observacao: `a consulta não filtrou por ${q.dropped.join(', ')}: compare você mesmo nas linhas` } : {}),
  };
});
return [{ json: { results, note: planned[0].rejected?.length ? 'Parte das consultas não pôde ser feita.' : null } }];
