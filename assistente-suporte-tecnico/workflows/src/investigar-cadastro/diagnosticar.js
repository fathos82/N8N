// Transforma o resultado da consulta fixa em diagnóstico curto para a Flora.
// Filtros por nome (propriedade/área/setor) são aplicados aqui, nunca na consulta.

const ROTULO = {
  propriedade: 'Propriedade', area: 'Área', setor: 'Setor',
  analise_solo: 'Análise de solo', analise_foliar: 'Análise foliar', rec_correcao: 'Rec. de correção',
  parcelamento: 'Parcelamento', fertilizante: 'Fertilizante', pacote_produtos: 'Pacote de produtos',
};
const MAX_LISTA = 15;

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const casa = (nome, filtro) => !filtro || norm(nome).includes(norm(filtro));
const corta = (arr) => (arr.length > MAX_LISTA ? [...arr.slice(0, MAX_LISTA), `… e mais ${arr.length - MAX_LISTA}`] : arr);

// Acha o array "documents" em qualquer formato de saída do MCP Client.
function extrairDocumentos(saida) {
  const visitados = new Set();
  const buscar = (v) => {
    if (v == null || visitados.has(v)) return null;
    if (typeof v === 'string') {
      const i = v.indexOf('{');
      if (i < 0) return null;
      for (let j = v.lastIndexOf('}'); j > i; j = v.lastIndexOf('}', j - 1)) {
        try { const r = buscar(JSON.parse(v.slice(i, j + 1))); if (r) return r; } catch (e) { /* tenta menor */ }
      }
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

function diagnosticar(saida, entrada) {
  const campo = entrada.campo;
  const rotulo = ROTULO[campo];
  const docs = extrairDocumentos(saida);
  if (!docs) return { ok: false, erro: 'falha_consulta', mensagem: 'Não consegui consultar os cadastros agora. Tente de novo em instantes ou acione o suporte humano.' };
  const u = docs[0];
  if (!u) return { ok: false, erro: 'identidade_negada', mensagem: 'Não foi possível identificar a conta desta conversa.' };
  if (!['farmer', 'consultant', 'company'].includes(u.role)) return { ok: false, erro: 'papel_nao_suportado', mensagem: 'A investigação de cadastro não está disponível para este tipo de conta.' };

  const conta = u.conta || {};
  const plano = (u.plano || [])[0] || {};
  const avisos = [];
  if (u.status === false) avisos.push('A conta está inativa.');
  if (conta.status && conta.status !== 'active') avisos.push(`A assinatura está com status "${conta.status}".`);
  if (conta.vence && new Date(conta.vence.$date || conta.vence) < new Date()) avisos.push('A assinatura está vencida.');
  if (plano.maxPropriedades != null && conta.propriedades >= plano.maxPropriedades) avisos.push(`Limite de propriedades do plano atingido (${conta.propriedades}/${plano.maxPropriedades}).`);
  if (plano.maxAmostras != null && conta.amostras >= plano.maxAmostras) avisos.push(`Limite de análises do plano atingido (${conta.amostras}/${plano.maxAmostras}).`);

  const base = { ok: true, campo: rotulo, avisos };

  // Catálogo
  if (campo === 'fertilizante') {
    const cats = (u.fertilizantes || []).map((c) => `${c.categoria}: ${c.qtd}`);
    return { ...base, encontrado: cats.length > 0,
      verificado: [{ precisa: 'Fertilizante ativo visível para a conta', encontrado: cats.length ? 'sim' : 'não', detalhe: cats.join(', ') || 'nenhum' }],
      diagnostico: cats.length
        ? 'Há fertilizantes visíveis. A tela mostra só a categoria da etapa (lime = corretivo, conditioner = condicionador, fertilizer, special); se a categoria da etapa estiver com 0, é isso que falta.'
        : 'Não há nenhum fertilizante ativo visível para esta conta.' };
  }
  if (campo === 'pacote_produtos') {
    const p = (u.pacotes || []).map((x) => x.nome);
    return { ...base, encontrado: p.length > 0,
      verificado: [{ precisa: 'Pacote de produtos da conta', encontrado: p.length ? `sim (${p.length})` : 'não', detalhe: corta(p).join(', ') || 'nenhum' }],
      diagnostico: p.length ? 'A conta tem pacotes de produtos cadastrados.' : 'A conta não tem nenhum pacote de produtos cadastrado. É preciso cadastrar um antes do Planejamento.' };
  }

  // Cadeia de campo: agricultor → propriedade → área → setor → folha
  const ags = u.agricultores || [];
  if (!ags.length) {
    return { ...base, encontrado: false, verificado: [{ precisa: 'Agricultor', encontrado: 'não', detalhe: u.role === 'farmer' ? 'conta de agricultor não encontrada' : 'nenhum agricultor vinculado a esta conta' }],
      diagnostico: u.role === 'farmer' ? 'Não encontrei os dados de agricultor desta conta.' : 'Esta conta não tem nenhum agricultor vinculado. É preciso cadastrar ou vincular um agricultor primeiro.' };
  }
  const multi = ags.length > 1;
  const props = ags.flatMap((a) => (a.propriedades || []).map((p) => ({ ...p, agricultor: a.nome })))
    .filter((p) => casa(p.nome, entrada.propriedade));
  const verificado = [];
  const rotuloProp = (p) => (multi ? `${p.nome} (${p.agricultor})` : p.nome);

  if (!props.length) {
    verificado.push({ precisa: 'Propriedade', encontrado: 'não', detalhe: entrada.propriedade ? `nenhuma com "${entrada.propriedade}" na conta` : 'nenhuma cadastrada' });
    return { ...base, encontrado: false, verificado, diagnostico: entrada.propriedade ? `Não encontrei a propriedade "${entrada.propriedade}" nesta conta.` : 'Não há nenhuma propriedade cadastrada. É preciso cadastrar a propriedade primeiro.' };
  }
  verificado.push({ precisa: 'Propriedade', encontrado: `sim (${props.length})`, detalhe: corta(props.map(rotuloProp)).join(', ') });
  if (campo === 'propriedade') return { ...base, encontrado: true, verificado, diagnostico: 'As propriedades existem nesta conta.' };

  const areas = props.flatMap((p) => (p.areas || []).map((a) => ({ ...a, prop: rotuloProp(p) })))
    .filter((a) => casa(a.nome, entrada.area));
  const semArea = props.filter((p) => !(p.areas || []).length).map(rotuloProp);
  if (!areas.length) {
    verificado.push({ precisa: 'Área', encontrado: 'não', detalhe: entrada.area ? `nenhuma com "${entrada.area}"` : 'nenhuma cadastrada' });
    return { ...base, encontrado: false, verificado, diagnostico: entrada.area ? `Não encontrei a área "${entrada.area}" nas propriedades da conta.` : 'A propriedade não tem nenhuma área cadastrada. É preciso cadastrar a área primeiro.' };
  }
  verificado.push({ precisa: 'Área', encontrado: `sim (${areas.length})`, detalhe: semArea.length ? `sem área: ${corta(semArea).join(', ')}` : '' });

  if (campo === 'area') return { ...base, encontrado: true, verificado, diagnostico: semArea.length ? `Estas propriedades ainda não têm área: ${corta(semArea).join(', ')}.` : 'As áreas existem.' };

  if (campo === 'parcelamento') {
    const sem = areas.filter((a) => !(a.parcelamentos || {}).mesmaCultura);
    verificado.push({ precisa: 'Parcelamento da mesma cultura da área', encontrado: sem.length ? `faltando em ${sem.length}` : 'sim',
      detalhe: corta(sem.map((a) => `${a.prop} › ${a.nome} (${a.cultura}; visíveis de outra cultura: ${(a.parcelamentos || {}).total || 0})`)).join('; ') });
    return { ...base, encontrado: !sem.length, verificado,
      diagnostico: sem.length ? 'Não há parcelamento da mesma cultura da área disponível (público ou ligado à propriedade). A tela só mostra parcelamentos da cultura da área.' : 'Há parcelamentos compatíveis com a cultura das áreas.' };
  }

  const setores = areas.flatMap((a) => (a.setores || []).map((s) => ({ ...s, caminho: `${a.prop} › ${a.nome} › ${s.nome}` })))
    .filter((s) => casa(s.nome, entrada.setor));
  const areasSemSetor = areas.filter((a) => !(a.setores || []).length).map((a) => `${a.prop} › ${a.nome}`);
  if (!setores.length) {
    verificado.push({ precisa: 'Setor', encontrado: 'não', detalhe: entrada.setor ? `nenhum com "${entrada.setor}"` : 'nenhum cadastrado' });
    return { ...base, encontrado: false, verificado, diagnostico: entrada.setor ? `Não encontrei o setor "${entrada.setor}".` : 'A área não tem nenhum setor cadastrado. É preciso cadastrar o setor primeiro.' };
  }
  verificado.push({ precisa: 'Setor', encontrado: `sim (${setores.length})`, detalhe: areasSemSetor.length ? `áreas sem setor: ${corta(areasSemSetor).join(', ')}` : '' });
  if (campo === 'setor') return { ...base, encontrado: true, verificado, diagnostico: areasSemSetor.length ? `Estas áreas ainda não têm setor: ${corta(areasSemSetor).join(', ')}.` : 'Os setores existem.' };

  const sem = setores.filter((s) => !s.qtd).map((s) => s.caminho);
  verificado.push({ precisa: rotulo, encontrado: sem.length ? `faltando em ${sem.length} de ${setores.length} setores` : 'sim', detalhe: corta(sem).join('; ') });
  return { ...base, encontrado: !sem.length, verificado,
    diagnostico: sem.length ? `${rotulo}: não há cadastro para ${sem.length === 1 ? 'o setor' : 'os setores'} ${corta(sem).join('; ')}. É preciso cadastrar antes de continuar.` : `${rotulo}: todos os setores verificados têm cadastro.` };
}

if (typeof module !== 'undefined') module.exports = { diagnosticar, extrairDocumentos };
