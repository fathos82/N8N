// Views de leitura do investigar_cadastro: consultas prontas e testadas, guardadas no banco practium.
// O agente só filtra a view por `userId` (ids do escopo) e por campos simples; não escreve $lookup.
// Todas começam em uma coleção com o dono no próprio documento, para o MongoDB empurrar o
// filtro de `userId` para dentro da coleção de origem (usa o índice; conferido com explain no 7.0).
// Uso: node views.js > views.json (para teste) ou o views.mongosh.js (para criar no banco).

const oid = (expr) => ({ $convert: { input: expr, to: 'objectId', onError: null, onNull: null } });
const count = (from, localField, foreignField) => ({
  $lookup: { from, localField, foreignField, as: `_${from}`, pipeline: [{ $project: { _id: 1 } }] },
});
const nameById = (from, idField, as, field = 'name', extra = {}) => ({
  $lookup: {
    from,
    let: { id: oid(`$${idField}`) },
    pipeline: [{ $match: { $expr: { $eq: ['$_id', '$$id'] } } }, { $project: { _id: 0, name: `$${field}`, ...extra } }],
    as,
  },
});
const namesByIds = (from, idsField, as) => ({
  $lookup: {
    from,
    let: { ids: { $map: { input: { $ifNull: [`$${idsField}`, []] }, in: oid('$$this') } } },
    pipeline: [{ $match: { $expr: { $in: ['$_id', '$$ids'] } } }, { $project: { _id: 0, name: 1 } }],
    as,
  },
});

const glossary = require('../investigar-logs-v2/glossary');
// Primeiro assunto do glossário que casar com a rota ou com o logType.
const subjectSwitch = (value, fallback) => ({ $switch: {
  branches: glossary.map((s) => ({
    case: { $or: [
      { $regexMatch: { input: '$route', regex: s[3] } },
      ...(s[4] ? [{ $regexMatch: { input: '$logType', regex: s[4] } }] : []),
    ] },
    then: value(s),
  })),
  default: fallback,
} });

const views = {
  // Um log por linha, já rotulado (assunto e collection do glossário do investigar_logs) e sem e-mail,
  // stackTrace ou navegador. `author` é mantido sem renomear para o filtro usar o índice.
  v_logs: ['logs', [
    { $project: {
      _id: 0, author: 1, createdAt: 1, logType: 1, status: 1, httpStatus: 1,
      _r: { $regexFind: { input: '$log', regex: '(GET|POST|PUT|PATCH|DELETE) ([^ ?]+?)(?=[?:]|\\s|$)' } },
      _h: { $regexFind: { input: '$log', regex: ' em (?:GET|POST|PUT|PATCH|DELETE) \\S+: ([\\s\\S]*)$' } },
      _a: { $regexFind: { input: '$log', regex: '> ([\\s\\S]*)$' } },
      log: 1,
    } },
    { $set: {
      method: { $arrayElemAt: ['$_r.captures', 0] },
      route: { $ifNull: [{ $arrayElemAt: ['$_r.captures', 1] }, ''] },
      message: { $ifNull: [{ $arrayElemAt: ['$_h.captures', 0] }, { $arrayElemAt: ['$_a.captures', 0] }, '$log'] },
    } },
    { $set: {
      subject: subjectSwitch((s) => s[0], 'outros'),
      collection: subjectSwitch((s) => s[2], null),
      sessionNoise: { $or: [
        { $and: [{ $eq: ['$httpStatus', 401] }, { $regexMatch: { input: '$message', regex: 'não está logado' } }] },
        { $and: [{ $eq: ['$httpStatus', 406] }, { $regexMatch: { input: '$message', regex: 'Refresh-Token' } }] },
      ] },
    } },
    { $unset: ['_r', '_h', '_a', 'log'] },
  ]],

  // Uma linha por propriedade, com o número de áreas.
  v_properties: ['props', [
    { $project: { _id: 0, userId: 1, propertyId: { $toString: '$_id' }, property: '$name' } },
    count('areas', 'propertyId', 'propId'),
    { $set: { areas: { $size: '$_areas' } } },
    { $unset: '_areas' },
  ]],

  // Uma linha por área, com propriedade, cultura e número de setores.
  v_areas: ['areas', [
    { $project: { _id: 0, userId: 1, propertyId: '$propId', areaId: { $toString: '$_id' }, area: '$name', culture: 1 } },
    nameById('props', 'propertyId', '_p'),
    count('sectors', 'areaId', 'areaId'),
    { $project: { userId: 1, propertyId: 1, property: { $first: '$_p.name' }, areaId: 1, area: 1, culture: 1, sectors: { $size: '$_sectors' } } },
  ]],

  // Uma linha por setor, com quantos registros de cada cadastro ele tem.
  v_sectors: ['sectors', [
    { $project: { _id: 0, sid: '$_id', userId: 1, propertyId: '$propId', areaId: 1, sectorId: { $toString: '$_id' }, sector: '$name' } },
    nameById('props', 'propertyId', '_p'),
    nameById('areas', 'areaId', '_a', 'name', { culture: 1 }),
    count('soilanalyses', 'sectorId', 'sectors'),
    count('plantanalyses', 'sectorId', 'sectors'),
    count('plantingadvices', 'sectorId', 'sectors'),
    count('fertilizationplanadvices', 'sectorId', 'sectors'),
    count('foliarapplicationadvices', 'sectorId', 'sectors'),
    count('fielddiaryentries', 'sid', 'sectors'),
    { $project: {
      userId: 1, propertyId: 1, property: { $first: '$_p.name' }, areaId: 1, area: { $first: '$_a.name' },
      culture: { $first: '$_a.culture' }, sectorId: 1, sector: 1,
      soilAnalyses: { $size: '$_soilanalyses' }, leafAnalyses: { $size: '$_plantanalyses' },
      correctionRecommendations: { $size: '$_plantingadvices' }, maintenanceRecommendations: { $size: '$_fertilizationplanadvices' },
      leafRecommendations: { $size: '$_foliarapplicationadvices' }, diaryTasks: { $size: '$_fielddiaryentries' },
    } },
  ]],

  // Uma linha por análise (solo ou foliar), com onde está e em quantas recomendações foi usada.
  v_analyses: ['soilanalyses', [
    { $project: { _id: 0, userId: '$user', type: { $literal: 'soil' }, analysisId: { $toString: '$_id' }, name: 1,
      sampledAt: 1, culture: null, propertyId: '$prop', areaId: '$area', sectorIds: '$sectors', createdAt: 1 } },
    { $unionWith: { coll: 'plantanalyses', pipeline: [
      { $project: { _id: 0, userId: '$user', type: { $literal: 'leaf' }, analysisId: { $toString: '$_id' }, name: 1,
        sampledAt: { $dateToString: { date: '$sampleAt', format: '%Y-%m-%d' } }, culture: 1,
        propertyId: '$prop', areaId: '$area', sectorIds: '$sectors', createdAt: 1 } },
    ] } },
    nameById('props', 'propertyId', '_p'),
    nameById('areas', 'areaId', '_a'),
    namesByIds('sectors', 'sectorIds', '_s'),
    count('plantingadvices', 'analysisId', 'soilAnalysis'),
    count('fertilizationplanadvices', 'analysisId', 'soilAnalysis'),
    { $project: {
      userId: 1, type: 1, analysisId: 1, name: 1, sampledAt: 1, culture: 1, createdAt: 1,
      property: { $first: '$_p.name' }, area: { $first: '$_a.name' }, sectors: '$_s.name',
      usedInCorrectionRecommendations: { $size: '$_plantingadvices' }, usedInMaintenanceRecommendations: { $size: '$_fertilizationplanadvices' },
    } },
  ]],

  // Uma linha por recomendação (correção, manutenção ou foliar), com os vínculos já resolvidos em nomes.
  v_advices: ['plantingadvices', [
    { $project: { _id: 0, userId: '$user', type: { $literal: 'correction' }, adviceId: { $toString: '$_id' }, name: 1, createdAt: 1,
      propertyId: '$prop', areaId: '$area', sectorIds: '$sectors', soilAnalysisId: '$soilAnalysis',
      productIds: { $concatArrays: [
        { $cond: [{ $ifNull: ['$calagem.product', false] }, ['$calagem.product'], []] },
        { $ifNull: ['$adubacao.products.productId', []] },
      ] } } },
    { $unionWith: { coll: 'fertilizationplanadvices', pipeline: [
      { $project: { _id: 0, userId: '$user', type: { $literal: 'maintenance' }, adviceId: { $toString: '$_id' }, name: 1, createdAt: 1,
        propertyId: '$prop', areaId: '$area', sectorIds: '$sectors', soilAnalysisId: '$soilAnalysis',
        parcellingId: '$parcelling', correctionAdviceId: '$plantingAdvice', cropStage: 1,
        fertilizations: { $size: { $ifNull: ['$fertilizations', []] } }, mixtures: { $size: { $ifNull: ['$mixtures', []] } } } },
    ] } },
    { $unionWith: { coll: 'foliarapplicationadvices', pipeline: [
      { $project: { _id: 0, userId: '$user', type: { $literal: 'leaf' }, adviceId: { $toString: '$_id' }, name: 1, createdAt: 1,
        applicationDate: 1, propertyId: '$prop', areaId: '$area', sectorIds: '$sectors',
        products: '$products.productCommercialName.name' } },
    ] } },
    nameById('props', 'propertyId', '_p'),
    nameById('areas', 'areaId', '_a'),
    namesByIds('sectors', 'sectorIds', '_s'),
    nameById('soilanalyses', 'soilAnalysisId', '_sa'),
    nameById('parcellings', 'parcellingId', '_pa', 'name', { culture: 1, cropStage: 1 }),
    nameById('plantingadvices', 'correctionAdviceId', '_ca'),
    namesByIds('fertilizers', 'productIds', '_f'),
    { $project: {
      userId: 1, type: 1, adviceId: 1, name: 1, createdAt: 1, applicationDate: 1, cropStage: 1, fertilizations: 1, mixtures: 1,
      property: { $first: '$_p.name' }, area: { $first: '$_a.name' }, sectors: '$_s.name',
      soilAnalysis: { $first: '$_sa.name' }, parcelling: { $first: '$_pa' }, correctionRecommendation: { $first: '$_ca.name' },
      products: { $ifNull: ['$products', '$_f.name'] },
    } },
  ]],

  // Uma linha por parcelamento. Filtre por {$or: [{isPublic: true}, {userId: {$in: ids}}, {bindingUserIds: {$in: ids}}]}.
  v_parcellings: ['parcellings', [
    { $project: { _id: 0, parcellingId: { $toString: '$_id' }, userId: 1, bindingUserIds: 1, isPublic: 1, name: 1,
      culture: 1, cropStage: 1, typeParcelling: 1, farmIds: 1 } },
    namesByIds('props', 'farmIds', '_f'),
    // Parcelamento da plataforma não mostra a que fazendas está vinculado (podem ser de outras contas).
    { $set: { properties: { $cond: [{ $eq: ['$isPublic', true] }, [], '$_f.name'] } } },
    { $unset: ['_f', 'farmIds'] },
  ]],

  // Catálogo: fertilizantes, fabricantes, pacotes, culturas, defensivos e pedidos de produto.
  // Filtre por {$or: [{isPublic: true}, {userId: {$in: ids}}]} e por `kind`.
  v_catalog: ['fertilizers', [
    { $project: { _id: 0, kind: { $literal: 'fertilizer' }, itemId: { $toString: '$_id' }, userId: '$owner', isPublic: 1,
      name: 1, active: 1, category: 1, manufacturerId: '$manufacturer' } },
    { $unionWith: { coll: 'manufacturers', pipeline: [
      { $project: { _id: 0, kind: { $literal: 'manufacturer' }, itemId: { $toString: '$_id' }, userId: '$user', isPublic: 1, name: '$tradingName' } },
    ] } },
    { $unionWith: { coll: 'fertilizerpacks', pipeline: [
      { $project: { _id: 0, kind: { $literal: 'pack' }, itemId: { $toString: '$_id' }, userId: 1, isPublic: { $literal: false }, name: 1,
        packIds: ['$N', '$P2O5', '$K2O', '$Ca', '$Mg', '$S', '$B', '$Cu', '$Fe', '$Mn', '$Zn'] } },
    ] } },
    { $unionWith: { coll: 'cultures', pipeline: [
      { $project: { _id: 0, kind: { $literal: 'culture' }, itemId: { $toString: '$_id' }, userId: 1, isPublic: 1, name: 1 } },
    ] } },
    { $unionWith: { coll: 'agriculturaldefensives', pipeline: [
      { $project: { _id: 0, kind: { $literal: 'defensive' }, itemId: { $toString: '$_id' }, userId: 1, isPublic: 1,
        name: '$commercialName', category: 1, manufacturerId: '$manufacturer',
        classes: '$class.class', activeIngredients: '$activeIngredients.name' } },
    ] } },
    { $unionWith: { coll: 'requestproducts', pipeline: [
      { $project: { _id: 0, kind: { $literal: 'productRequest' }, itemId: { $toString: '$_id' }, userId: 1, isPublic: { $literal: false },
        name: 1, category: 1, status: 1, manufacturerName: '$manufacturer', createdAt: 1 } },
    ] } },
    nameById('manufacturers', 'manufacturerId', '_m', 'tradingName'),
    namesByIds('fertilizers', 'packIds', '_pk'),
    { $set: {
      manufacturer: { $ifNull: [{ $first: '$_m.name' }, '$manufacturerName'] },
      packItems: { $cond: [{ $eq: ['$kind', 'pack'] }, '$_pk.name', '$$REMOVE'] },
    } },
    { $unset: ['_m', '_pk', 'packIds', 'manufacturerId', 'manufacturerName'] },
  ]],

  // Uma linha por tarefa do diário de campo. Parte de `sectors` (dono em texto) para o filtro por
  // userId usar índice; o diário guarda ObjectId e a ligação já está feita aqui.
  v_diary: ['sectors', [
    { $project: { _id: 0, sid: '$_id', userId: 1, propertyId: '$propId', areaId: 1, sector: '$name' } },
    { $lookup: { from: 'fielddiaryentries', localField: 'sid', foreignField: 'sectors', as: 'e', pipeline: [
      { $project: { _id: 0, entryId: { $toString: '$_id' }, title: 1, entryType: 1, category: 1, taskStatus: 1,
        scheduledDate: 1, origin: 1, plan: '$source.planName', createdAt: 1 } },
    ] } },
    { $unwind: '$e' },
    nameById('props', 'propertyId', '_p'),
    nameById('areas', 'areaId', '_a'),
    // $project (e não $replaceWith) mantém `userId` como o mesmo campo, para o filtro descer até `sectors`.
    { $project: {
      userId: 1, property: { $first: '$_p.name' }, area: { $first: '$_a.name' }, sector: 1,
      entryId: '$e.entryId', title: '$e.title', entryType: '$e.entryType', category: '$e.category',
      taskStatus: '$e.taskStatus', scheduledDate: '$e.scheduledDate', origin: '$e.origin', plan: '$e.plan', createdAt: '$e.createdAt',
    } },
  ]],

  // Uma linha por área, já cruzada com os parcelamentos que servem para ela (mesma cultura e
  // público ou vinculado à propriedade). Responde "não aparece parcelamento".
  v_area_parcellings: ['areas', [
    { $project: { _id: 0, userId: 1, propertyId: '$propId', areaId: { $toString: '$_id' }, area: '$name', culture: 1 } },
    nameById('props', 'propertyId', '_p'),
    { $lookup: {
      from: 'parcellings',
      let: { culture: '$culture', prop: '$propertyId' },
      pipeline: [
        { $match: { $expr: { $and: [
          { $eq: ['$culture', '$$culture'] },
          { $or: [{ $eq: ['$isPublic', true] }, { $in: ['$$prop', { $ifNull: ['$farmIds', []] }] }] },
        ] } } },
        { $project: { _id: 0, name: 1, cropStage: 1, isPublic: 1 } },
      ],
      as: 'compatibleParcellings',
    } },
    { $project: { userId: 1, property: { $first: '$_p.name' }, area: 1, culture: 1,
      compatibleTotal: { $size: '$compatibleParcellings' }, compatibleParcellings: 1 } },
  ]],

  // Uma linha por chamado de suporte (sem o conteúdo das mensagens).
  v_support: ['supporttickets', [
    { $project: { _id: 0, userId: '$user', subject: 1, status: 1, createdAt: 1, updatedAt: 1,
      messages: { $size: { $ifNull: ['$messages', []] } } } },
  ]],

  // Uma linha por aceite de termos (sem IP nem navegador).
  v_consents: ['consents', [
    { $project: { _id: 0, userId: 1, type: 1, status: 1, timestamp: 1, revokedAt: 1 } },
  ]],

  // Referências regionais da plataforma (iguais para todos).
  v_regions: ['statereferences', [
    { $project: { _id: 0, isPublic: { $literal: true }, referenceCode: 1, stateCode: 1, description: 1 } },
  ]],

  // Uma linha por usuário (agricultor, consultor, empresa): assinatura, limites e uso. Sem dados pessoais.
  v_account: ['users', [
    { $match: { deletedAt: null, role: { $in: ['farmer', 'consultant', 'company'] } } },
    { $project: { _id: 0, userId: { $toString: '$_id' }, role: 1, status: 1, consultantId: '$binding.owner',
      companyId: '$binding.rootOwner', planId: '$subscription.plan', subscriptionStatus: '$subscription.status',
      paymentStatus: '$subscription.paymentStatus', expiresIn: '$subscription.expiresIn',
      totalProps: '$subscription.totalProps', totalSamples: '$subscription.totalSamples' } },
    nameById('plans', 'planId', '_pl', 'name', { maxProps: 1, maxSamples: 1 }),
    { $set: { plan: { $first: '$_pl.name' }, maxProps: { $first: '$_pl.maxProps' }, maxSamples: { $first: '$_pl.maxSamples' } } },
    { $unset: ['_pl', 'planId'] },
  ]],
};

// Índices dos campos pelos quais as views são filtradas (o dono) e ligadas.
const indexes = [
  ['sectors', { userId: 1 }], ['areas', { userId: 1 }],
  ['soilanalyses', { user: 1 }], ['plantanalyses', { user: 1 }], ['plantingadvices', { user: 1 }],
  ['fertilizationplanadvices', { user: 1 }], ['foliarapplicationadvices', { user: 1 }],
  ['plantingadvices', { soilAnalysis: 1 }], ['fertilizationplanadvices', { soilAnalysis: 1 }],
  ['parcellings', { userId: 1 }], ['parcellings', { bindingUserIds: 1 }],
  ['manufacturers', { user: 1 }], ['manufacturers', { isPublic: 1 }],
  ['cultures', { userId: 1 }], ['agriculturaldefensives', { userId: 1 }], ['agriculturaldefensives', { isPublic: 1 }],
  ['requestproducts', { userId: 1 }],
  ['logs', { author: 1, createdAt: -1 }],
  ['supporttickets', { user: 1 }], ['consents', { userId: 1 }], ['parcellings', { culture: 1 }],
  // Coleção de logs (ferramenta investigar_logs): o MCP dela recusa busca sem índice (--indexCheck).
  ['logs', { author: 1, createdAt: -1 }], ['logs', { status: 1, createdAt: -1 }], ['logs', { logType: 1, createdAt: -1 }],
];

module.exports = { views, indexes };

// node views.js --mongosh > views.mongosh.js  gera o script autocontido para rodar no banco.
if (require.main === module) {
  if (!process.argv.includes('--mongosh')) { console.log(JSON.stringify(views)); process.exit(0); }
  console.log(`// GERADO por views.js (node views.js --mongosh > views.mongosh.js). Não edite à mão.
// Cria/atualiza as views de leitura do investigar_cadastro, os índices delas e um papel só-leitura das views.
// Rodar com um usuário com permissão de createIndex, createCollection/collMod e createRole no banco practium:
//   mongosh "<string de conexão>" --file views.mongosh.js
// Idempotente: recria cada view com a definição atual; createIndex não duplica índice.
// Para criar o usuário do agente (só lê as views), rode depois, no mesmo mongosh:
//   db.getSiblingDB('practium').createUser({ user: 'flora_views', pwd: passwordPrompt(), roles: ['investigadorViews'] })

const d = db.getSiblingDB('practium');
const views = ${JSON.stringify(views, null, 1)};
const indexes = ${JSON.stringify(indexes)};

for (const [col, key] of indexes) print(\`índice \${col} \${JSON.stringify(key)} -> \${d.getCollection(col).createIndex(key)}\`);

const existing = new Set(d.getCollectionNames());
for (const [name, [source, pipeline]] of Object.entries(views)) {
  if (existing.has(name)) d.runCommand({ collMod: name, viewOn: source, pipeline });
  else d.createView(name, source, pipeline);
  print(\`view \${name} (sobre \${source}) ok\`);
}

const privileges = Object.keys(views).map((v) => ({ resource: { db: 'practium', collection: v }, actions: ['find'] }));
if (d.getRole('investigadorViews')) d.updateRole('investigadorViews', { privileges, roles: [] });
else d.createRole({ role: 'investigadorViews', privileges, roles: [] });
print('papel investigadorViews: find só nas views');`);
}
