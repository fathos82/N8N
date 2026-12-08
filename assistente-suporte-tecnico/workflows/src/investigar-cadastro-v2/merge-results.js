// Why Code: junta as respostas de todas as consultas num único item para o formatador e avisa, em cada
// lista, quando só parte das linhas está presente (o formatador não pode tratar o pedaço como o todo).
// Entra: os itens do Run Query (na ordem das consultas) ou o item de recusa do Guard (ok: false).
const planned = $('Guard').all().map((i) => i.json);
if (!planned[0]?.ok) {
  return [{ json: { results: [], note: 'Nenhuma consulta foi executada: não foi possível verificar esta pergunta.' } }];
}
const LIMIT = Math.floor(24000 / planned.length); // teto de caracteres por consulta
// O que cada origem contém, escrito por código: o formatador não depende do rótulo que o montador deu.
const WHAT = {
  v_properties: 'propriedades (fazendas)', v_areas: 'áreas', v_sectors: 'setores e quantos cadastros cada um tem',
  v_analyses: 'análises de solo e foliares', v_advices: 'recomendações (correção, manutenção, foliar)',
  v_parcellings: 'PARCELAMENTOS (cronograma de adubação; não são pacotes de produtos)',
  v_area_parcellings: 'por área, os PARCELAMENTOS que servem para ela (não são pacotes de produtos)',
  v_catalog: 'catálogo: o tipo de cada linha está no filtro (fertilizante, fabricante, pacote de produtos, cultura, defensivo, pedido)',
  v_diary: 'tarefas do diário de campo', v_account: 'conta, plano e limites', v_support: 'chamados de suporte',
  v_consents: 'aceites de termos', v_regions: 'referências regionais da plataforma',
};
// Listas aninhadas de objetos viram texto curto, para caber sem cortar linhas.
const compact = (v) => {
  if (Array.isArray(v)) return v.map((x) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.entries(x).map(([k, y]) => (k === 'isPublic' ? (y ? 'plataforma' : 'próprio') : y)).join(' | ') : compact(x)));
  if (v && typeof v === 'object') return '$date' in v ? String(v.$date).slice(0, 10) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, compact(x)]));
  return v;
};
// Contagens do conjunto inteiro, em formato curto. Campo vazio em todas as linhas não informa nada e sai.
const summarize = (facets) => {
  const out = {};
  for (const [key, value] of Object.entries(facets)) {
    const [kind, field] = key.split('_');
    if (kind === 'zero') out[`com ${field} = 0`] = value[0]?.n ?? 0;
    if (kind === 'by' && value.some((g) => g._id !== null)) {
      out[`por ${field}`] = Object.fromEntries(value.map((g) => [g._id === null ? '(vazio)' : String(compact(g._id)), g.n]));
    }
  }
  return out;
};
const results = $input.all().map((item, i) => {
  const q = planned[i] ?? {};
  const r = item.json;
  const base = { origem: q.view, contem: WHAT[q.view], filtro: q.args?.pipeline?.[0]?.$match?.$and?.[1] ?? 'nenhum além do escopo' };
  const docs = r.structuredContent?.documents;
  if (r.error || r.isError || !docs) return { ...base, erro: 'esta consulta falhou' };
  const isList = docs.length === 1 && Array.isArray(docs[0]?.items);
  const rows = (isList ? docs[0].items : docs).map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, compact(v)])));
  const total = isList ? docs[0].total?.[0]?.n ?? 0 : rows.length;
  const kept = [...rows];
  while (kept.length > 1 && JSON.stringify(kept).length > LIMIT) kept.pop();
  const partial = kept.length < total || (!isList && rows.length >= 100);
  const resumo = isList && partial ? summarize(docs[0]) : {};
  return {
    ...base,
    total,
    // há algum registro que não é da plataforma? (usado pela checagem da causa)
    // Na lista, o banco conta sobre o conjunto inteiro, não só sobre as linhas presentes.
    proprios: isList ? docs[0].own?.[0]?.n ?? 0 : kept.filter((r) => r._id?.isPublic !== true).length,
    ...(Object.keys(resumo).length ? { resumo } : {}),
    linhas: kept,
    // Filtro do montador (além do escopo): a ausência só significa "não atende o filtro".
    ...(typeof base.filtro === 'object' ? { leitura: total === 0
      ? 'NENHUM registro atende este filtro (esta é a resposta para a pergunta feita pelo filtro)'
      : 'só aparecem os que atendem o filtro: quem não está aqui NÃO atende o filtro, mas pode existir' } : {}),
    ...(partial ? { aviso: `LISTA INCOMPLETA: as linhas são só ${kept.length} exemplos de ${total}. Quantidades e "a maioria" vêm de \`total\` e \`resumo\` (que contam tudo), nunca das linhas. Não afirme que um nome não existe nem liste "todos" a partir delas.` } : {}),
    ...(q.dropped?.length ? { observacao: `a consulta não filtrou por ${q.dropped.join(', ')}: compare você mesmo nas linhas` } : {}),
  };
});
return [{ json: { results, note: planned[0].rejected?.length ? 'Parte das consultas não pôde ser feita.' : null } }];
