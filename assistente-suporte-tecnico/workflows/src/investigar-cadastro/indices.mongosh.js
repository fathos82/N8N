// Índices usados pelo investigar_cadastro (Flora).
// Rodar com um usuário que tenha createIndex no banco practium:
//   mongosh "<string de conexão>" --file indices.mongosh.js
// Idempotente: createIndex não recria um índice que já existe com a mesma chave.
// Atenção: se a aplicação Practium rodar syncIndexes() do Mongoose, índices fora do schema podem ser apagados;
// nesse caso, declare estes índices no schema do backend.

const db_ = db.getSiblingDB('practium');
const indices = [
  ['props', { userId: 1 }],
  ['areas', { propId: 1 }],
  ['sectors', { areaId: 1 }],
  ['soilanalyses', { sectors: 1 }],
  ['plantanalyses', { sectors: 1 }],
  ['plantingadvices', { sectors: 1 }],
  ['users', { 'binding.owner': 1 }],
  ['users', { 'binding.rootOwner': 1 }],
  ['fertilizerpacks', { userId: 1 }],
  ['parcellings', { farmIds: 1 }],
  ['parcellings', { isPublic: 1 }],
  ['fertilizers', { isPublic: 1 }],
  ['fertilizers', { owner: 1 }],
  ['fertilizationplanadvices', { sectors: 1 }],
  ['foliarapplicationadvices', { sectors: 1 }],
  ['fielddiaryentries', { sectors: 1 }],
];

for (const [col, chave] of indices) {
  const nome = db_.getCollection(col).createIndex(chave);
  print(`${col}: ${JSON.stringify(chave)} -> ${nome}`);
}
