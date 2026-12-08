# investigar_logs v2: desenho

## Objetivos
1. Reduzir o tempo médio do workflow.
2. Reduzir o custo.
3. Cruzar os rótulos de assunto definidos (metodologia-logs-mcp.md, seção 5) com os documentos de log.
4. Perguntar ao usuário quando os logs achados não forem recentes.
5. Reduzir os ciclos de busca: trazer o máximo de uma vez e deixar o discernimento para a resposta.

## Abordagens
- A: IA escolhe só assunto e período, código monta a consulta. Barata, pouco flexível.
- **Escolhida:** montador de consultas com várias queries, guarda em código e nó de resposta (mesma estratégia do investigar_cadastro v2).
- C: sem view, texto separado em nó de código. O e-mail sairia do banco.

## Cadeia
Entrada → userId válido? → Montador (IA) → Guarda (código) → Consulta (uma só agregação) → Juntar → Resposta (IA) → Validar

Duas chamadas de IA, sem classificador separado: o montador já escolhe os rótulos.

## View `v_logs`
Campos: author, createdAt, logType, status, httpStatus, assunto, metodo, rota, mensagem.
Sem e-mail, stackTrace ou browser. `assunto` vem da tabela da seção 5; sem correspondência = `outros`.

## Vocabulário
`glossary.js`: assunto, termos usados nas telas, collection, rotas e logTypes. Alimenta a view, o prompt e a guarda.
A view ganha também o campo `collection`.

## Montador
Até 4 buscas, sem escrever MongoDB: lista assuntos, collections, códigos, nível, operação, termos e período.
A busca é inclusiva (basta casar um aspecto; quem casa mais vem primeiro).

## Guarda
Força `author` = userId da sessão e junta todas as buscas em **uma** agregação (`$facet`), com a atividade
recente, a contagem por assunto e as falhas gerais (`author: system`, `status: Error`), a única exceção ao usuário.
Remove o ruído de sessão expirada, salvo queixa de acesso.

## Juntar
Remove repetidos, numera os logs, calcula a idade de cada um e conta o total por assunto e status.

## Resposta
Escolhe pelos números os logs que batem com a queixa; o código copia os registros (a IA não os reescreve).
Se o mais recente relevante tiver mais de 24h (valor proposto) ou nada for achado, preenche `ask_user`
perguntando quando aconteceu e pedindo para repetir a ação. A idade é calculada em código.

## Contrato de saída
O atual (encontrado, logs, diagnostico, acao_sugerida, escalar, motivo_escalar) mais `ask_user`.
O prompt da Flora precisa repassar `ask_user`.

## Publicação
Workflow novo; o atual fica para voltar atrás. O usuário roda o script da view e da permissão de leitura.

## Medida de sucesso
Comparar tempo e tokens com execuções do fluxo atual. Testes com IA só com autorização.

## Fora do escopo
`activityhistories`; mudar como o backend grava os logs.
