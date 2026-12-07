// Why Code: monta só o trecho do mapeamento do cadastro que o classificador escolheu
// (o prompt do agente fica pequeno). Categoria "other" leva o mapeamento completo.
const cat = $json.category || 'other';
const ROWS = {
  users: '| `users` | **`_id`**; agricultores por **`binding.owner`** / **`binding.rootOwner`** | `role`, `status`, `name`, `deletedAt`, `subscription.{status, expiresIn, totalProps, totalSamples, plan}` |',
  plans: '| `plans` | **`_id`** = `users.subscription.plan` | `maxProps`, `maxSamples` |',
  props: '| `props` | **`userId`** = agricultor | `name` |',
  areas: '| `areas` | **`propId`** = propriedade | `name`, `culture`, `userId` |',
  sectors: '| `sectors` | **`areaId`** = área | `name`, `propId`, `userId` |',
  soilanalyses: '| `soilanalyses` | **`sectors`** (array) contém o setor | `user`, `prop`, `area` |',
  plantanalyses: '| `plantanalyses` | **`sectors`** contém o setor | `user`, `culture` |',
  plantingadvices: '| `plantingadvices` | **`sectors`** contém o setor | `soilAnalysis`, `user` |',
  parcellings: '| `parcellings` | **`farmIds`** contém a propriedade, ou **`isPublic`: true** | `culture`, `cropStage` |',
  fertilizers: '| `fertilizers` | **`owner`** no escopo, ou **`isPublic`: true** | `active`, `category` (`lime`, `conditioner`, `fertilizer`, `special`) |',
  fertilizerpacks: '| `fertilizerpacks` | **`userId`** no escopo | `name` |',
  manufacturers: '| `manufacturers` (fabricante) | **`isPublic`: true**, ou `user` no escopo (texto; **não tem `owner`**) | `tradingName` (nome; **não tem `name`**) |',
  fertilizationplanadvices: '| `fertilizationplanadvices` (rec. de manutenção) | **`sectors`** contém o setor; `user` = agricultor (texto) | `name`, `parcelling`, `plantingAdvice`, `soilAnalysis`, `cropStage`, `mixtures` (array), `fertilizations` (array). **Não tem campo `active`.** |',
  foliarapplicationadvices: '| `foliarapplicationadvices` (rec. foliar) | **`sectors`** contém o setor; `user` (texto) | `name`, `applicationDate`, `products` (array) |',
  fielddiaryentries: '| `fielddiaryentries` (diário de campo) | **`sectors`** contém o setor; `user`, `prop`, `area`, `sectors` são **ObjectId** (não texto): ligue com `localField: "_id"` do setor (nunca o id convertido em texto); filtrando direto, `{"user": {"$oid": "<id>"}}` | `taskStatus` (`pending`, `completed`, `cancelled`), `entryType`, `category`, `scheduledDate`, `source.plan` (id da rec. de manutenção, texto) |',
};
const BASE = ['users', 'plans', 'props'];
const BY_CAT = {
  prop: [],
  area: ['areas'],
  setor: ['areas', 'sectors'],
  solo: ['areas', 'sectors', 'soilanalyses'],
  folan: ['areas', 'sectors', 'plantanalyses'],
  corr: ['areas', 'sectors', 'soilanalyses', 'plantingadvices', 'fertilizers'],
  manut: ['areas', 'sectors', 'soilanalyses', 'parcellings', 'fertilizationplanadvices', 'fertilizerpacks', 'fertilizers'],
  parc: ['areas', 'parcellings'],
  folrec: ['areas', 'sectors', 'foliarapplicationadvices', 'fertilizers'],
  fert: ['manufacturers', 'fertilizers'],
  pack: ['fertilizerpacks', 'fertilizers'],
  diario: ['areas', 'sectors', 'fertilizationplanadvices', 'fielddiaryentries'],
};
const known = Object.prototype.hasOwnProperty.call(BY_CAT, cat);
const cols = known ? [...BASE, ...BY_CAT[cat]] : Object.keys(ROWS);
const table = ['| Coleção | Liga com | Campos úteis |', '|---|---|---|', ...cols.map((c) => ROWS[c])].join('\n');
return [{ json: {
  category: known ? cat : 'other',
  item_hint: known ? cat : null,
  mapping: table,
} }];
