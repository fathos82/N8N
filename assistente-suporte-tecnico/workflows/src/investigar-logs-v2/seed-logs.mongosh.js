// Logs de teste para o investigar_logs, no mesmo formato dos logs do backend. SÓ PARA AMBIENTE DE TESTE.
// Rodar:  mongosh "<string de conexão>" --file seed-logs.mongosh.js
// Rodar de novo apaga os anteriores e recria com datas novas (os casos dependem da idade dos logs).
// Para só apagar:  mongosh "<string de conexão>" --eval "db.getSiblingDB('practium').logs.deleteMany({browser:'seed-investigar-logs'})"
// Cada caso e a resposta esperada estão em casos-de-teste.md.

const USER = '6b124414721edfe0d27c8445'; // id de teste (o padrão do nó extractSessionId1 da Flora)
const MARK = 'seed-investigar-logs';     // vai no campo `browser`: é o que permite apagar só o seed
const WHO = 'Agricultor <seed@exemplo.test>';
const logs = db.getSiblingDB('practium').logs;
const ago = (hours) => new Date(Date.now() - hours * 3600000);

const doc = (hours, logType, status, httpStatus, log, author = USER) => ({
  author, log, logType, status, httpStatus,
  stackTrace: httpStatus ? 'Error: seed' : null, browser: MARK, createdAt: ago(hours), __v: 0,
});
const http = (hours, code, method, route, message, status = 'Warn', author = USER) => doc(hours, 'system_event', status, code,
  `${author === 'system' ? 'Sistema' : WHO} gerou uma resposta HTTP ${code} em ${method} ${route}: ${message}`, author);
const action = (hours, logType, text, status = 'Info') => doc(hours, logType, status, null, `${WHO} ${text}`);

const seed = [
  // 1. Análise de solo recusada há pouco (repetida 3 vezes).
  ...[1, 1.1, 1.2].map((h) => http(h, 409, 'POST', '/soil-analysis/store',
    'Não foi possível enquadrar Pm1 usando Prem, argila ou textura da análise de solo.')),
  // 2. Área recusada há 5 dias (log antigo: deve perguntar quando foi).
  http(120, 400, 'POST', '/user/prop/area/create', 'A soma das áreas não pode ser maior que a área total da propriedade.'),
  // 3. Leitura de laudo que falhou.
  action(2, 'ocr_requested', 'solicitou a leitura de um laudo de solo.'),
  doc(1.9, 'ocr_failed', 'Warn', null, 'OCR do job 00000000-0000-4000-8000-000000000001 falhou: o arquivo está ilegível.'),
  // 4. Propriedade excluída pelo próprio usuário.
  action(3, 'property_deleted', 'deletou a propriedade Fazenda Teste Seed.', 'Warn'),
  http(2.8, 404, 'GET', '/user/prop/get/000000000000000000000001', 'Propriedade não encontrada.'),
  // 5. Falha interna ao salvar pacote de produtos (deve escalar).
  http(4, 500, 'POST', '/advices/fertilizer-pack/store', 'Erro interno do servidor.', 'Error'),
  // 6. Instabilidade geral na análise foliar: erro sem usuário identificado.
  http(0.5, 500, 'POST', '/plant-analysis/store', 'Erro interno do servidor.', 'Error', 'system'),
  // 7. Sessão expirando (ruído, só interessa em queixa de acesso).
  ...[0.2, 0.4, 0.6, 0.8].map((h) => http(h, 401, 'GET', '/user/get', 'Você não está logado no sistema, por favor faça login.')),
  // 8. Setor criado com sucesso (confirma uma ação).
  action(5, 'sector_created', 'criou o setor Talhão Seed 1.'),
  // Parcelamento não tem log de propósito (caso "sem registro").
];

const removed = logs.deleteMany({ browser: MARK }).deletedCount;
const added = logs.insertMany(seed).insertedIds;
print(`seed: ${removed} removidos, ${Object.keys(added).length} inseridos para ${USER}`);
