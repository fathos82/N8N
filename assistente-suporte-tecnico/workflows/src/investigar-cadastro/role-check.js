// Why Code: lê o papel do usuário (resposta do MCP) antes do agente, para ele já saber o caminho
// (agricultor x consultor/empresa) e para recusar conta inexistente/inativa sem chamar o modelo.
const out = $json.structuredContent?.documents ?? $json.documents ?? [];
const u = Array.isArray(out) ? out[0] : null;
const ok = !!u && ['farmer', 'consultant', 'company'].includes(u.role) && u.status !== false;
return [{ json: { ok, role: ok ? u.role : null } }];
