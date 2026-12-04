// Máquina de passos do investigar_cadastro.
// Cada passo pede UMA busca simples (find) num campo indexado; o n8n executa no MCP e devolve aqui.
// O MCP só aceita consultas cujo plano principal usa índice (o index check não entende $lookup),
// por isso a cadeia é percorrida em buscas separadas, de cima para baixo, parando no primeiro nível vazio.
// Só o userId validado e ids vindos das próprias buscas entram nos filtros. Nomes nunca entram.

const CAMPOS = {
  propriedade:     { nivel: 'props' },
  area:            { nivel: 'areas' },
  setor:           { nivel: 'sectors' },
  analise_solo:    { nivel: 'sectors', folha: 'soilanalyses' },
  analise_foliar:  { nivel: 'sectors', folha: 'plantanalyses' },
  rec_correcao:    { nivel: 'sectors', folha: 'plantingadvices' },
  parcelamento:    { nivel: 'areas', parcelamento: true },
  fertilizante:    { catalogo: 'fertilizante' },
  pacote_produtos: { catalogo: 'pacote' },
};
const HEX = /^[0-9a-f]{24}$/;
const LIMITE = 1000;
const idStr = (v) => (v && typeof v === 'object' ? String(v.$oid ?? v) : String(v ?? ''));

// Acha o array de documentos em qualquer formato de saída do MCP Client (texto ou objeto).
function extrairDocumentos(saida) {
  const visitados = new Set();
  const buscar = (v) => {
    if (v == null || visitados.has(v)) return null;
    if (typeof v === 'string') {
      for (let i = v.indexOf('{'); i >= 0; i = v.indexOf('{', i + 1)) {
        for (let j = v.lastIndexOf('}'); j > i; j = v.lastIndexOf('}', j - 1)) {
          try { const r = buscar(JSON.parse(v.slice(i, j + 1))); if (r) return r; } catch (e) { /* tenta menor */ }
        }
      }
      const a = v.indexOf('['), b = v.lastIndexOf(']');
      if (a >= 0 && b > a) { try { const arr = JSON.parse(v.slice(a, b + 1)); if (Array.isArray(arr)) return arr; } catch (e) { /* nada */ } }
      return null;
    }
    if (typeof v !== 'object') return null;
    visitados.add(v);
    if (Array.isArray(v.documents)) return v.documents;
    for (const k of Object.keys(v)) { const r = buscar(v[k]); if (r) return r; }
    return null;
  };
  return buscar(saida);
}

const busca = (fase, collection, filter, projection) => ({
  fase, mcp: { connectionId: 'preconfigured', database: 'practium', collection, filter, projection, limit: LIMITE },
});

// Recebe o estado e a resposta da busca anterior; devolve { estado, proxima } ou { estado, fim: true }.
function passo(estado, resposta) {
  const e = { ...estado };
  const docs = resposta === undefined ? null : extrairDocumentos(resposta);
  if (resposta !== undefined && !docs) return { estado: { ...e, erro: 'falha_consulta' }, fim: true };
  const cfg = CAMPOS[e.campo];

  switch (e.fase) {
    case undefined: {
      if (!HEX.test(e.uid || '')) return { estado: { ...e, erro: 'userId_invalido' }, fim: true };
      if (!cfg) return { estado: { ...e, erro: 'campo_invalido' }, fim: true };
      return { estado: e, proxima: busca('usuario', 'users', { _id: { $oid: e.uid }, deletedAt: null },
        { role: 1, status: 1, name: 1, 'subscription.status': 1, 'subscription.expiresIn': 1,
          'subscription.totalProps': 1, 'subscription.totalSamples': 1, 'subscription.plan': 1 }) };
    }
    case 'usuario': {
      const u = docs[0];
      if (!u) return { estado: { ...e, erro: 'identidade_negada' }, fim: true };
      const s = u.subscription || {};
      e.role = u.role; e.status = u.status; e.nome = u.name;
      e.conta = { status: s.status, vence: s.expiresIn, propriedades: s.totalProps, amostras: s.totalSamples };
      if (!['farmer', 'consultant', 'company'].includes(u.role)) return { estado: e, fim: true };
      const plano = idStr(s.plan);
      if (HEX.test(plano)) return { estado: e, proxima: busca('plano', 'plans', { _id: { $oid: plano } }, { maxProps: 1, maxSamples: 1 }) };
      return iniciarCampo(e);
    }
    case 'plano': {
      const p = docs[0] || {};
      e.plano = { maxPropriedades: p.maxProps, maxAmostras: p.maxSamples };
      return iniciarCampo(e);
    }
    case 'fert_publicos':
      e.fert = docs.map((d) => d.category);
      return { estado: e, proxima: busca('fert_proprios', 'fertilizers', { owner: e.uid, active: true }, { category: 1 }) };
    case 'fert_proprios':
      e.fert = [...e.fert, ...docs.map((d) => d.category)];
      return { estado: e, fim: true };
    case 'pacotes':
      e.pacotes = docs.map((d) => d.name);
      return { estado: e, fim: true };
    case 'agric_dono':
    case 'agric_raiz': {
      const vistos = new Set((e.agricultores || []).map((a) => a.fid));
      e.agricultores = [...(e.agricultores || []),
        ...docs.map((d) => ({ fid: idStr(d._id), nome: d.name })).filter((a) => !vistos.has(a.fid))];
      if (e.fase === 'agric_dono' && e.role === 'company')
        return { estado: e, proxima: busca('agric_raiz', 'users', { 'binding.rootOwner': e.uid, role: 'farmer', deletedAt: null }, { name: 1 }) };
      return buscarProps(e);
    }
    case 'props': {
      const fids = new Set(e.agricultores.map((a) => a.fid));
      e.props = docs.filter((d) => fids.has(idStr(d.userId))).map((d) => ({ pid: idStr(d._id), nome: d.name, fid: idStr(d.userId) }));
      if (!e.props.length || cfg.nivel === 'props') return { estado: e, fim: true };
      return { estado: e, proxima: busca('areas', 'areas', { propId: { $in: e.props.map((p) => p.pid) } }, { name: 1, culture: 1, propId: 1, userId: 1 }) };
    }
    case 'areas': {
      const dono = new Map(e.props.map((p) => [p.pid, p.fid]));
      e.areas = docs.filter((d) => dono.get(idStr(d.propId)) === idStr(d.userId))
        .map((d) => ({ aid: idStr(d._id), nome: d.name, cultura: d.culture, pid: idStr(d.propId), fid: idStr(d.userId) }));
      if (!e.areas.length || cfg.nivel === 'areas' && !cfg.parcelamento) return { estado: e, fim: true };
      if (cfg.parcelamento) return { estado: e, proxima: busca('parc_publicos', 'parcellings', { isPublic: true }, { culture: 1 }) };
      return { estado: e, proxima: busca('setores', 'sectors', { areaId: { $in: e.areas.map((a) => a.aid) } }, { name: 1, areaId: 1, userId: 1 }) };
    }
    case 'parc_publicos':
      e.parcPublicos = docs.map((d) => d.culture);
      return { estado: e, proxima: busca('parc_props', 'parcellings', { farmIds: { $in: e.props.map((p) => p.pid) } }, { culture: 1, farmIds: 1 }) };
    case 'parc_props':
      e.parcProps = docs.map((d) => ({ cultura: d.culture, farmIds: (d.farmIds || []).map(idStr) }));
      return { estado: e, fim: true };
    case 'setores': {
      const dono = new Map(e.areas.map((a) => [a.aid, a.fid]));
      e.setores = docs.filter((d) => dono.get(idStr(d.areaId)) === idStr(d.userId))
        .map((d) => ({ sid: idStr(d._id), nome: d.name, aid: idStr(d.areaId), fid: idStr(d.userId) }));
      if (!e.setores.length || !cfg.folha) return { estado: e, fim: true };
      return { estado: e, proxima: busca('folha', cfg.folha, { sectors: { $in: e.setores.map((s) => s.sid) } }, { sectors: 1, user: 1 }) };
    }
    case 'folha': {
      const dono = new Map(e.setores.map((s) => [s.sid, s.fid]));
      const qtd = {};
      docs.forEach((d) => (d.sectors || []).map(idStr).forEach((sid) => {
        if (dono.has(sid) && dono.get(sid) === idStr(d.user)) qtd[sid] = (qtd[sid] || 0) + 1;
      }));
      e.folha = qtd;
      return { estado: e, fim: true };
    }
    default:
      return { estado: { ...e, erro: 'falha_consulta' }, fim: true };
  }
}

function iniciarCampo(e) {
  const cfg = CAMPOS[e.campo];
  if (cfg.catalogo === 'fertilizante') return { estado: e, proxima: busca('fert_publicos', 'fertilizers', { isPublic: true, active: true }, { category: 1 }) };
  if (cfg.catalogo === 'pacote') return { estado: e, proxima: busca('pacotes', 'fertilizerpacks', { userId: e.uid }, { name: 1 }) };
  if (e.role === 'farmer') { e.agricultores = [{ fid: e.uid, nome: e.nome }]; return buscarProps(e); }
  return { estado: e, proxima: busca('agric_dono', 'users', { 'binding.owner': e.uid, role: 'farmer', deletedAt: null }, { name: 1 }) };
}

function buscarProps(e) {
  if (!e.agricultores.length) return { estado: e, fim: true };
  return { estado: e, proxima: busca('props', 'props', { userId: { $in: e.agricultores.map((a) => a.fid) } }, { name: 1, userId: 1 }) };
}

// Monta a mesma árvore que o diagnosticar espera (agricultores → propriedades → áreas → setores).
function montarArvore(e) {
  const cnt = (arr) => arr.reduce((m, c) => ((m[c] = (m[c] || 0) + 1), m), {});
  const pub = cnt(e.parcPublicos || []);
  const parcDaArea = (a) => {
    const proprios = (e.parcProps || []).filter((p) => p.farmIds.includes(a.pid));
    const total = (e.parcPublicos || []).length + proprios.length;
    const mesma = (pub[a.cultura] || 0) + proprios.filter((p) => p.cultura === a.cultura).length;
    return { total, mesmaCultura: mesma };
  };
  const u = { role: e.role, status: e.status, conta: e.conta || {}, plano: e.plano ? [e.plano] : [] };
  if (e.fert) u.fertilizantes = Object.entries(cnt(e.fert)).map(([categoria, qtd]) => ({ categoria, qtd }));
  if (e.pacotes) u.pacotes = e.pacotes.map((nome) => ({ nome }));
  if (e.agricultores) {
    u.agricultores = e.agricultores.map((a) => ({ nome: a.nome,
      propriedades: (e.props || []).filter((p) => p.fid === a.fid).map((p) => ({ nome: p.nome,
        areas: (e.areas || []).filter((x) => x.pid === p.pid).map((x) => ({ nome: x.nome, cultura: x.cultura,
          ...(e.parcPublicos ? { parcelamentos: parcDaArea(x) } : {}),
          setores: (e.setores || []).filter((s) => s.aid === x.aid).map((s) => ({ nome: s.nome,
            ...(e.folha ? { qtd: e.folha[s.sid] || 0 } : {}) })) })) })) }));
  }
  return { documents: [u] };
}

if (typeof module !== 'undefined') module.exports = { passo, montarArvore, extrairDocumentos, CAMPOS };
