// Fonte única do vocabulário dos logs: chave do assunto, termos usados nas telas (rótulos do front, do mapa
// de cadastro), collection do banco, rotas da API e logTypes. Alimenta a view v_logs, o prompt do montador e
// a validação da guarda. A ORDEM importa: o primeiro assunto que casar vence (setor e área antes de propriedade).
// [chave, termos do front, collection, regex da rota, regex do logType]
module.exports = [
  ['setor', 'Setor, talhão, Campos de irrigação, Resumo de IA', 'sectors', '/sector/', '^sector_'],
  ['area', 'Área', 'areas', '/area/', '^area_'],
  ['propriedade', 'Propriedade, fazenda, Nova propriedade', 'props', '^/(user/)?prop/', '^property_'],
  ['vinculo', 'Agricultor, Consultor, cliente, convite, vínculo', 'bindingusers', '^/binding-users?/', '^binding_user_'],
  ['analise_solo', 'Análise de solo, laudo de solo', 'soilanalyses', '^/soil-analysis/', '^soil_analysis_'],
  ['analise_foliar', 'Análise foliar, análise de folha', 'plantanalyses', '^/plant-analysis/', '^plant_analysis_'],
  ['leitura_laudo', 'Por laudo, enviar PDF ou foto do laudo', null, '^/ocr/', '^ocr_'],
  ['rec_correcao', 'Rec. de correção, plantio, Calagem, Fosfatagem, Gessagem', 'plantingadvices', '^/advices/planting/', '^planting_advice_'],
  ['rec_manutencao', 'Rec. de manutenção, plano de adubação, Planejamento, Misturas, Execução, Demanda atendida', 'fertilizationplanadvices', '^/advices/fertilization-plan/', '^fertilization_plan_advice_'],
  ['rec_foliar', 'Rec. foliar, aplicação foliar', 'foliarapplicationadvices', '^/advices/foliar-application/', '^foliar_application_'],
  ['parcelamento', 'Parcelamento, Dados mensais', 'parcellings', '^/advices/parcelling/', '^parcelling_advice_'],
  ['pacote', 'Pacote de produtos, pacote de fertilizantes, Custos', 'fertilizerpacks', '^/advices/fertilizer-pack/', null],
  ['fertilizante', 'Fertilizante, adubo', 'fertilizers', '^/products/fertilizer/', null],
  ['defensivo', 'Defensivo, princípio ativo, praga', 'agriculturaldefensives', '^/(agricultural-defensives|active-ingredients|pests)/', '^agricultural_defensive_'],
  ['fabricante', 'Fabricante', 'manufacturers', '^/manufacturer/', null],
  ['cultura', 'Cultura', 'cultures', '^/cultures/', null],
  ['solicitacao_produto', 'Solicitação de produto', 'requestproducts', '^/request-products/', '^request_product_'],
  ['regiao', 'Região / parâmetros, referências', 'statereferences', '^/(state-reference|fertilization-plan-reference)/', '^(state_reference|fertilization_plan_reference)_'],
  ['diario', 'Diário de campo, tarefa, florada, aplicação registrada', 'fielddiaryentries', '^/field-diary/', null],
  ['suporte', 'Suporte, chamado', 'supporttickets', '^/support-tickets/', '^support_ticket_'],
  ['acesso', 'Login, entrar, sair, sessão, senha, Cadastro de conta', 'users', '^/(login|logout|refresh|isauth|auth/|user/(register|recover))', '^(login|logout|register)$'],
  ['termos', 'Política, termos, consentimento', 'consents', '^/(consent|policies|policy-version)/', null],
  ['plano', 'Conta, Meu plano, assinatura, pagamento, cobrança, faturamento', 'plans', '^/(user/plan/|plan/|payments/|gateway/|invoicing/)', '^(checkout_|plan_|payment_)'],
  ['perfil', 'Conta, perfil, foto, tema, permissões', 'users', '^/user/(get|updateProfile|profile/|getThemePreference|getPermissions)', '^user_profile_'],
  ['painel', 'Dashboard, painel inicial', null, '^/(dashboard|advices/stats|prop/stats)|^/activity-history/', null],
  ['flora', 'Flora (WhatsApp), assistente, bot', null, '^/(flora|bot)/', '^flora_'],
];
