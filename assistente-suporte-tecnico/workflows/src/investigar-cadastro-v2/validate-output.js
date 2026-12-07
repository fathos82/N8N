// Why Code: parse do JSON do formatador (v2) + falha fechada (saída sempre no contrato) + remoção de e-mails e ids.
const scrub = (v) => typeof v === 'string'
  ? v.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]').replace(/\b[0-9a-f]{24}\b/g, '[id]')
  : v;
const fail = (msg) => ({ json: { found: false, field: null, item_key: null, diagnosis: msg, checked: [], next_steps: [], leads: [],
  hypothesis: false, possible_bug: null, ask_user: null, scope_denied: false, error: true } });
// Com resposta em JSON, o LLM Chain já entrega o objeto solto no item; o modo só mapa manda texto em `text`.
let o = typeof $json.found === 'boolean' || $json.scope_denied === true ? $json : null;
if (!o) {
  const raw = String($json.text ?? $json.output ?? '');
  try { o = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (e) { return [fail('Não foi possível consultar o cadastro agora.')]; }
}
if (typeof o !== 'object' || o === null) return [fail('Não foi possível consultar o cadastro agora.')];
if (o.scope_denied === true) {
  if (typeof o.found !== 'boolean') o.found = false;
  o.diagnosis = o.diagnosis || 'Só consigo verificar os cadastros da sua própria conta.';
}
if (typeof o.found !== 'boolean') return [fail('Não foi possível consultar o cadastro agora.')];
const checked = Array.isArray(o.checked) ? o.checked.slice(0, 8).map((c) => ({
  item: scrub(c?.item), found: c?.found === true, detail: scrub(c?.detail ?? null) })) : [];
// Fora do modo de investigação não há nada da conta do usuário.
const deep = $('Input').first().json.deep === true || $('Input').first().json.deep === 'true';
// A chave vem do classificador (código), não do modelo; `other` não tem chave.
const cat = $('Mapping').first().json.category;
const key = cat && cat !== 'other' ? cat : (/^[a-z][a-z0-9_]{0,40}$/.test(String(o.item_key ?? '')) ? o.item_key : null);
// Modo só mapa: o que importa são os requirements (calculados em código); o texto livre do agente sai.
if (!deep) { o.scope_denied = false; o.possible_bug = null; o.leads = []; o.hypothesis = false; o.found = !!key; o.diagnosis = null; o.next_steps = []; }
return [{ json: {
  item_key: key,
  found: o.found,
  field: scrub(o.field ?? null),
  diagnosis: scrub(o.diagnosis ?? null),
  checked: deep ? checked : [],
  next_steps: Array.isArray(o.next_steps) ? o.next_steps.slice(0, 5).map(scrub) : [],
  leads: Array.isArray(o.leads) ? o.leads.slice(0, 5).map(scrub) : [],
  hypothesis: o.hypothesis === true,
  possible_bug: scrub(o.possible_bug ?? null),
  ask_user: scrub(o.ask_user ?? null),
  scope_denied: o.scope_denied === true,
} }];
