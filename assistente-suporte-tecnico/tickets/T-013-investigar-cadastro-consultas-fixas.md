# T-013: investigar_cadastro — por que não apareceu opção num campo de cadastro

**Status:** in_progress
**Depends on:** T-008
**Owner:** implementor

## Goal

Quando o usuário diz que um campo de cadastro veio sem opções (ex.: "não aparece nenhum setor", "não tem análise para selecionar"), a Flora descobre o que falta cadastrar olhando **só os cadastros da conta dele**, sem dar ao modelo acesso livre ao banco.

## Desenho

- Sub-workflow `[TEST] investigar_cadastro (consultas fixas, MongoDB MCP)` (`XHBjafZhUiFoPy7F`), arquivo `workflows/investigar-cadastro.json`, código-fonte em `workflows/src/investigar-cadastro/`.
- **Sem LLM dentro.** O modelo só escolhe o `campo` numa lista fechada (`propriedade, area, setor, analise_solo, analise_foliar, rec_correcao, parcelamento, fertilizante, pacote_produtos`) e, se o usuário citou, nomes de propriedade/área/setor. Os nomes nunca entram na consulta: filtram o resultado no código.
- **Identidade:** `userId` vem só do `metadata.userId` do chat trigger, sem fallback. Validado como hex de 24; sem ele, a ferramenta recusa.
- **Escopo (multi-tenant):** o papel é lido no banco. `farmer` vê os próprios dados; `consultant`, os agricultores com `binding.owner` = ele; `company`, `binding.owner` ou `binding.rootOwner` = ela. Cada nível confere o dono (`userId`/`user`) do documento contra o agricultor do nível de cima; documento de outro dono pendurado num id do usuário é ignorado. Catálogo (fertilizante, parcelamento) só público ou do próprio dono.
- **Consultas:** máquina de passos (`Passo` → `Buscar` → `Passo`…), uma busca `find` por nível, sempre num campo indexado, parando no primeiro nível vazio. Máximo de 12 passos.
- **Saída:** `{ ok, campo, encontrado, verificado[], diagnostico, avisos[] }` ou `{ ok: false, erro, mensagem }` (falha fechada, sem dado inventado).

## Por que buscas separadas e não uma agregação com $lookup

O `mongodb-mcp-server` com `--indexCheck` só olha `explainResult.queryPlanner` na raiz (`@mongodb-js/mcp-tools-mongodb/dist/helpers/indexCheck.js`). Pipeline com `$lookup` gera explain em `stages[]`, sem `queryPlanner` na raiz, e é recusado como COLLSCAN **mesmo com índice**. É a mesma causa do "COLLSCAN com campo calculado" do T-008. Buscas simples (`find`) num campo indexado passam.

## Índices

Criados em 2026-12-04. Para outro ambiente, rodar `workflows/src/investigar-cadastro/indices.mongosh.js` com um usuário que tenha `createIndex` no banco `practium` (o usuário `mcp` é só leitura):

```
mongosh "<string de conexão admin>" --file workflows/src/investigar-cadastro/indices.mongosh.js
```

Se o backend do Practium rodar `syncIndexes()` do Mongoose, declarar esses índices no schema para não serem apagados.

## Acceptance criteria

- [x] Validação: `userId` inválido e `campo` fora da lista são recusados no n8n.
- [x] Máquina de passos testada localmente com banco falso, incluindo documentos de outro dono (área intrusa, análise de outro usuário, catálogo privado alheio).
- [x] Laço testado no n8n: `users` e `plans` (índice `_id`) respondem; `props` é recusada pelo index check até os índices existirem.
- [x] Índices criados (2026-12-04, 13 índices pelo mongosh).
- [x] Casos no n8n com dados reais (2026-12-04): agricultor/análise de solo (2 propriedades, 11 áreas, 14 setores, todos com análise); consultor/parcelamento com filtro de propriedade; consultor/fertilizante; consultor pedindo propriedade de agricultora que não é dele → "não encontrei"; userId inválido e campo inválido recusados. O caso "setor sem análise" só foi coberto no teste local (não há setor assim no banco de dev).
- [ ] Teste pela Flora de teste com `metadata.userId`.

## Limitações conhecidas

- `metadata.userId` ainda vem do front sem assinatura (mesmo risco do T-008): antes de produção, trocar por token validado no servidor.
- O servidor MCP limita documentos por consulta (`config.maxDocumentsPerQuery`); contas de consultor muito grandes podem ter a lista cortada.
- A Flora de teste usa um `userId` fixo de fallback em `extractSessionId1`; o `investigar_cadastro` não usa esse nó de propósito.
