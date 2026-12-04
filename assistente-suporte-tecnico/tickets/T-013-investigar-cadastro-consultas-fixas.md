# T-013: investigar_cadastro (subagente) — por que não apareceu opção num campo de cadastro

**Status:** in_progress
**Depends on:** T-008
**Owner:** implementor

## Goal

Quando o usuário diz que um campo de cadastro veio sem opções (ex.: "não aparece nenhum setor", "não tem análise para selecionar"), a Flora descobre o que falta cadastrar olhando **só os cadastros da conta dele**, sem dar ao modelo acesso livre ao banco.

## Desenho

Duas etapas na Flora, com o mapa de dependências como fonte (API do mapa, `mapa-cadastro-api`):

- **Etapa 01:** ferramenta `mapa_dependencias` (HTTP, `GET /api/projects/practium/deps/:item`) + `knowledgeBase`. A Flora responde o que o cadastro exige e oferece verificar a conta.
- **Etapa 02** (o usuário aceita ou insiste): `investigar_cadastro` → sub-workflow `[TEST] investigar_cadastro (subagent, mapa API)` (`XHBjafZhUiFoPy7F`, `workflows/investigar-cadastro.json`).
  - Entradas: `userId` (do `metadata.userId` do chat, nunca do modelo), `report`, `item`, `filter`.
  - `Map` (GET deps do item) → `User Data` (GET `/api/practium/investigate`, header `x-api-key`) → `Registration Investigator` (gpt-4.1-mini, sem ferramentas: só interpreta) → `Validate Output`.
  - Saída: `{ found, field, diagnosis, checked[], next_steps[], leads[], hypothesis, possible_bug, ask_user, scope_denied }`; `leads` são pistas quando a causa não foi confirmada.
- **Isolamento em código, não no prompt:** a rota `investigate` lê o papel do usuário no banco, desce só pelos ids do escopo conferindo o dono em cada nível e devolve só nomes e contagens. Ela escolhe o que buscar a partir do mapa (cadeia do item). Só responde pela rede interna (recusa o que vem pelo proxy) e com a chave.
- Prompt do subagente: `workflows/src/investigar-cadastro/prompt.md`. O conhecimento dos módulos vem da API, não do prompt.

## Configuração pendente

1. Dokploy, app `mapa-cadastro-api`: variáveis `MONGO_URI` (usuário só leitura no `practium`) e `INVESTIGATE_KEY` (chave aleatória). Redeploy.
2. n8n: credencial Header Auth (nome `x-api-key`, valor = `INVESTIGATE_KEY`) no nó `User Data`.

## Índices

Criados em 2026-12-04. Para outro ambiente, rodar `workflows/src/investigar-cadastro/indices.mongosh.js` com um usuário que tenha `createIndex` no banco `practium` (o usuário `mcp` é só leitura):

```
mongosh "<string de conexão admin>" --file workflows/src/investigar-cadastro/indices.mongosh.js
```

Se o backend do Practium rodar `syncIndexes()` do Mongoose, declarar esses índices no schema para não serem apagados.

## Acceptance criteria

- [x] API do mapa: `modules`, `deps/:key` e `practium/investigate` com testes (isolamento por dono testado com banco falso).
- [x] n8n alcança a API pela rede interna; item por nome resolvido; item desconhecido → `ask_user`.
- [ ] Configuração pendente feita e caso real (consultor/agricultor) testado.
- [ ] Teste pela Flora de teste com `metadata.userId` (Etapa 01 e 02).

## Limitações conhecidas

- `metadata.userId` ainda vem do front sem assinatura (mesmo risco do T-008): antes de produção, trocar por token validado no servidor.
- O servidor MCP limita documentos por consulta (`config.maxDocumentsPerQuery`); contas de consultor muito grandes podem ter a lista cortada.
- A Flora de teste usa um `userId` fixo de fallback em `extractSessionId1`; o `investigar_cadastro` não usa esse nó de propósito.
