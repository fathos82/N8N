// Why Code: monta o escopo em código (não pelo modelo): a lista de agricultores que o usuário pode ver,
// com id e nome, e quais batem com o nome citado. O agente começa a cadeia nas propriedades desses ids.
const uid = $('Input').first().json.userId;
const role = $('Role Check').first().json.role;
const docs = $('Scope Farmers').first().json.structuredContent?.documents ?? [];
const idOf = (d) => String(d._id?.$oid ?? d._id ?? '');
const farmers = role === 'farmer'
  ? [{ id: uid, name: 'o próprio usuário' }]
  : docs.map((d) => ({ id: idOf(d), name: d.name ?? '' })).filter((f) => /^[0-9a-f]{24}$/.test(f.id));
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const filter = norm($('Input').first().json.filter);
// Casa por palavra inteira: "Ana" não pode casar com "Juliana".
const words = (s) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
const fw = new Set(words(filter));
const matched = filter && role !== 'farmer'
  ? farmers.filter((f) => { const nw = words(f.name); return nw.length > 0 && nw.every((w) => fw.has(w)); })
  : [];
return [{ json: { role, farmers, matched, total: farmers.length } }];
