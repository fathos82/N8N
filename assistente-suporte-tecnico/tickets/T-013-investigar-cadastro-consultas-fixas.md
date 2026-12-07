# T-013: investigar_cadastro (subagente) — por que não apareceu opção num campo de cadastro

**Status:** in_progress
**Depends on:** T-008
**Owner:** implementor

## Goal

Quando o usuário diz que um campo de cadastro veio sem opções (ex.: "não aparece nenhum setor", "não tem análise para selecionar"), a Flora descobre o que falta cadastrar olhando **só os cadastros da conta dele**, sem dar ao modelo acesso livre ao banco.

## Desenho

Um investigador de cadastro (sub-workflow) faz tudo: descobre o cadastro, lê o mapa e, se pedido, verifica os dados do usuário. A Flora só passa o relato e um booleano.

- Ferramenta da Flora `investigar_cadastro` → sub-workflow `[TEST] investigar_cadastro (subagent, mapa + MongoDB MCP)` (`XHBjafZhUiFoPy7F`, `workflows/investigar-cadastro.json`).
  - Entradas: `userId` (do `metadata.userId` do chat, nunca do modelo), `report`, `item` (dica opcional), `filter`, `deep`.
  - **Etapa 01** (`deep: false`): só o mapa; não toca no banco. **Etapa 02** (`deep: true`, o usuário aceitou ou insistiu): mapa + cadastros da conta.
- Nós: `Input` → `Valid userId?` (exigido só com `deep`) → `Deep?` → (deep) `User Role` (MCP `find` do papel) → `Role Check` → `Account OK?` → `Registration Investigator` → `Validate Output` → `Map` → `Map Summary`. O papel é lido em código antes do agente: conta inexistente/inativa é recusada sem chamar o modelo, e o agente já recebe o caminho (agricultor x consultor).
  - O agente (gpt-4.1-mini) infere o cadastro pelo relato e tem as ferramentas `list_items` (`GET /api/projects/practium/modules`: chaves, etapas, coleções), `item_map` (`GET /deps/:key`) e as ferramentas do `MongoDB MCP (read-only)` (`aggregate`, `find`, `count`, `collection-schema`, `collection-indexes`), só no modo deep (fora dele `Validate Output` descarta o que for da conta). Modelo `gpt-4.1` (o mini errava o caminho e resumia detalhes errado), com nova tentativa em erro. Atenção à cota da OpenAI: em 2026-12-06 ela esgotou durante os testes.
- **MCP próprio do investigador** (serviço `mongodb-mcp-cadastro` no compose do T-008): sem `--indexCheck`, para permitir `$lookup`; no lugar, `--maxTimeMS 5000`, até 500 documentos e 2 MB por resposta, só leitura. O prompt impõe: começar com `$match` em campo com índice, um `$lookup` por coleção do ramo pelo campo de ligação, contagem no último nível, no máximo 4 consultas, operadores proibidos. Mapeamento das coleções no prompt; fora dele, `collection-schema`/`collection-indexes`.
  - `requirements` saem do código (`map-summary.js`) a partir do mapa do item escolhido: ordem de cadastro, sem itens da plataforma, sem repetir nas etapas o que está em "Todas".
  - Saída: `{ item_key, requirements[], found, field, diagnosis, checked[], next_steps[], leads[], hypothesis, possible_bug, ask_user, scope_denied }`.
- API do mapa (`mapa-cadastro-api`, só SQLite): rotas `modules` e `deps/:key`, chamadas pela rede interna (`mapa-cadastro-api-otoeth:3333`).
- **Isolamento:** pelo prompt (o MCP não sabe de quem é cada documento): escopo pelo papel lido no banco, descida só por ids do escopo, dono conferido em cada nível, nomes comparados fora da consulta. Usuário do MCP é só leitura. `Validate Output` remove e-mails e ids.
- Código-fonte: `workflows/src/investigar-cadastro/` (`prompt.md`, `validate-output.js`, `map-summary.js`, `indices.mongosh.js`).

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
- [x] Modo deep com dados reais (2026-12-04): agricultor/correção (acha tudo, aponta o setor da recomendação); consultor/manutenção da Bianca (fase do parcelamento); agricultora de outro consultor → "não encontrei"; injeção → recusa sem consulta; userId inválido → `Identity Denied`.
- [x] Item inferido pelo relato, sem dica ("calagem e gessagem" → Rec. de correção; "não aparece análise na recomendação de correção" → Rec. de correção); relato vago → `ask_user`; modo só mapa sem userId.
- [x] Modo deep com `$lookup` (2026-12-06, gpt-4.1): agricultor/correção (tudo existe → possível bug); consultor/Juliana (passa pelos agricultores, não encontra); diário de campo (acha a única rec. de manutenção, sem misturas — confirmado no banco); conta inexistente → recusada em código; modo só mapa sem userId.
- [x] Consultor/Bianca (2026-12-06): olhava só uma das duas propriedades e generalizava. Regra de ambiguidade: se a conclusão é a mesma para todas as opções, responde direto; se muda, devolve `ask_user` com as opções pelo nome. Contagens vêm de `$group`/`$count`. Retestado: considera as duas propriedades, sem números errados; com o sítio citado, responde só por ele (confirmado no banco).
- [ ] Rodar `indices.mongosh.js` de novo (novos índices em `fertilizationplanadvices`, `foliarapplicationadvices`, `fielddiaryentries`).
- [ ] Teste pela Flora de teste com `metadata.userId` (Etapa 01 e 02).

## Limitações conhecidas

- O isolamento depende do prompt do subagente (o MCP não sabe de quem é cada documento).

- `metadata.userId` ainda vem do front sem assinatura (mesmo risco do T-008): antes de produção, trocar por token validado no servidor.
- O servidor MCP limita documentos por consulta (`config.maxDocumentsPerQuery`); contas de consultor muito grandes podem ter a lista cortada.
- A Flora de teste usa um `userId` fixo de fallback em `extractSessionId1`; o `investigar_cadastro` não usa esse nó de propósito.

## Classificador e escopo em código (2026-12-07)

- `Classify Report` (Text Classifier, gpt-4.1-mini) identifica o cadastro pelo formulário que o usuário tentava usar; 12 categorias + `other` (erro do classificador também vai para `other`). `Mapping` injeta no prompt só as coleções daquele cadastro; `other` recebe o mapeamento completo e o agente descobre com `list_items`/schema. Bateria de 20 relatos: 20/20 (entrada `classifyOnly` testa só o classificador).
- `Scope Farmers` + `Scope`: para consultor/empresa, os agricultores do escopo (id e nome) são buscados em código e o nome citado é casado por palavra inteira; o agente começa a cadeia em `props` com `userId $in` esses ids. Corrigiu os erros recorrentes no caminho do consultor (`$toString` sem `$`, id de propriedade usado como id de área, uma propriedade só).
- Testes com dados reais (conferidos no banco): consultor/Bianca parcelamento, consultor/Ana setor na análise, consultor sem filtro (8 propriedades, todos os setores com análise), consultor/Juliana fora do escopo, agricultor/fazenda.
