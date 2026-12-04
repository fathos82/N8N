# T-013: investigar_cadastro (subagente) — por que não apareceu opção num campo de cadastro

**Status:** in_progress
**Depends on:** T-008
**Owner:** implementor

## Goal

Quando o usuário diz que um campo de cadastro veio sem opções (ex.: "não aparece nenhum setor", "não tem análise para selecionar"), a Flora descobre o que falta cadastrar olhando **só os cadastros da conta dele**, sem dar ao modelo acesso livre ao banco.

## Desenho

Duas etapas na Flora, com o mapa de dependências (API do mapa, `mapa-cadastro-api`, só SQLite) dizendo **o que** verificar e o subagente no n8n buscando **nos dados** pelo MongoDB MCP.

- **Etapa 01:** ferramenta `mapa_dependencias` (HTTP, `GET /api/projects/practium/deps/:item`, rede interna) + `knowledgeBase`. A Flora responde o que o cadastro exige e oferece verificar a conta.
- **Etapa 02** (o usuário aceita ou insiste): `investigar_cadastro` → sub-workflow `[TEST] investigar_cadastro (subagent, mapa + MongoDB MCP)` (`XHBjafZhUiFoPy7F`, `workflows/investigar-cadastro.json`).
  - Entradas: `userId` (do `metadata.userId` do chat, nunca do modelo), `report`, `item`, `filter`.
  - `Map` (GET deps do item; item desconhecido → `ask_user`) → `Registration Investigator` (gpt-4.1-mini, ferramenta `find` do `MongoDB MCP (read-only)`, mapa no prompt) → `Validate Output`.
  - Saída: `{ found, field, diagnosis, checked[], next_steps[], leads[], hypothesis, possible_bug, ask_user, scope_denied }`; `leads` são pistas quando a causa não foi confirmada.
- **Isolamento:** pelo prompt (o MCP não sabe de quem é cada documento): escopo pelo papel lido no banco, descida só por ids do escopo, dono conferido em cada nível, nomes comparados fora da consulta. Usuário do MCP é só leitura. `Validate Output` remove e-mails e ids.
- Consultas `find` em campo indexado, uma rodada por nível (o index check do MCP recusa `$lookup`, ver abaixo); as que não dependem uma da outra vão na mesma rodada.
- Prompt do subagente: `workflows/src/investigar-cadastro/prompt.md`.

## Por que buscas separadas e não uma agregação com $lookup

O `mongodb-mcp-server` com `--indexCheck` só olha `explainResult.queryPlanner` na raiz (`@mongodb-js/mcp-tools-mongodb/dist/helpers/indexCheck.js`). Pipeline com `$lookup` gera explain em `stages[]`, sem `queryPlanner` na raiz, e é recusado como COLLSCAN **mesmo com índice**. Buscas simples (`find`) num campo indexado passam. (Uma versão em que a API do mapa lia o Mongo e montava a árvore numa chamada foi descartada: a busca fica no agente do n8n.)

## Índices

Criados em 2026-12-04. Para outro ambiente, rodar `workflows/src/investigar-cadastro/indices.mongosh.js` com um usuário que tenha `createIndex` no banco `practium` (o usuário `mcp` é só leitura):

```
mongosh "<string de conexão admin>" --file workflows/src/investigar-cadastro/indices.mongosh.js
```

Se o backend do Practium rodar `syncIndexes()` do Mongoose, declarar esses índices no schema para não serem apagados.

## Acceptance criteria

- [x] Índices criados (2026-12-04, 13 índices pelo mongosh).
- [x] API do mapa: `modules` e `deps/:key` com testes; n8n alcança pela rede interna.
- [x] Sub-workflow testado com dados reais (2026-12-04): agricultor/correção sem análise aparecendo (tudo existe → pistas e possível bug); consultor/manutenção da Bianca (aponta fase do parcelamento); consultor pedindo agricultora de outro → "não encontrei"; injeção → `scope_denied` sem consulta; item desconhecido → `ask_user`; userId inválido → `Identity Denied`.
- [ ] Teste pela Flora de teste com `metadata.userId` (Etapa 01 e 02).

## Limitações conhecidas

- O isolamento depende do prompt do subagente (o MCP não sabe de quem é cada documento).

- `metadata.userId` ainda vem do front sem assinatura (mesmo risco do T-008): antes de produção, trocar por token validado no servidor.
- O servidor MCP limita documentos por consulta (`config.maxDocumentsPerQuery`); contas de consultor muito grandes podem ter a lista cortada.
- A Flora de teste usa um `userId` fixo de fallback em `extractSessionId1`; o `investigar_cadastro` não usa esse nó de propósito.
