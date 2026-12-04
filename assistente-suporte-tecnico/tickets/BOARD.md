# Quadro de tickets

Este quadro resume os arquivos `T-*.md`. O campo `**Status:**` de cada ticket é a fonte de verdade; o agente `/gerenciar-ticket` deve manter este quadro sincronizado sempre que mudar um estado.

Estados: `todo` · `in_progress` · `blocked` · `done`

## Todo

- [ ] [T-006 — Corrective RAG e Multi-Query](T-006-corrective-rag-e-multi-query-expansion.md) — `todo`
- [ ] [T-009 — Estado de tutoriais passo a passo](T-009-maquina-de-estados-para-tutoriais-passo-a-passo.md) — `todo`
- [ ] [T-010 — Metadados estruturados na ingestão](T-010-extracao-estruturada-metadados-na-ingestao.md) — `todo`
- [ ] [T-012 — Migração code-first](T-012-migracao-agente-code-first-langgraph-mcp.md) — `todo`

## In progress

- [ ] [T-013 — investigar_cadastro com consultas fixas](T-013-investigar-cadastro-consultas-fixas.md) — `in_progress` (falta testar pela Flora de teste com metadata.userId)
- [ ] [T-011 — CI/CD para deploy de workflow n8n de teste](T-011-cicd-deploy-n8n-search-test.md) — `in_progress`

## Blocked

- [ ] [T-008 — Integração MCP ao backend real](T-008-integracao-practium-mcp-backend-real.md) — `blocked` (entrega parcial na branch; falta MCP no ar, role/índices e userId autenticado)

## Done

- [x] [T-001 — Enriquecer retorno da busca híbrida](T-001-enriquecer-retorno-busca-e-rerank.md) — `done`
- [x] [T-002 — Memória persistente e role dinâmico](T-002-memoria-persistente-postgres-e-role-dinamico.md) — `done`
- [x] [T-003 — Ingestão contextual e segurança](T-003-ingestao-contextual-enriquecida-e-seguranca.md) — `done`
- [x] [T-004 — Pipeline multimodal de áudio e imagem](T-004-pipeline-multimodal-audio-e-imagem.md) — `done`
- [x] [T-005 — Prompt da Flora e metadados](T-005-refinamento-prompt-flora-e-uso-de-metadados.md) — `done`
- [x] [T-007 — Diagnóstico MCP simulado](T-007-practium-mcp-server-diagnostico-ativo.md) — `done`
