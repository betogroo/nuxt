import { CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS } from '~/constants/contracting-notice-sections'

export interface ContractingNoticeTemplateVariable {
  token: string
  label: string
  description: string
}

export const CONTRACTING_NOTICE_TEMPLATE_VARIABLES: ContractingNoticeTemplateVariable[] = [
  {
    token: '{{aviso_numero}}',
    label: 'Nº do Aviso',
    description: 'Número do Aviso de Contratação Direta (formato 00000/YYYY)',
  },
  {
    token: '{{processo_sei}}',
    label: 'Processo SEI',
    description: 'Número do Processo Administrativo SEI-SP da demanda',
  },
  {
    token: '{{tipo_material}}',
    label: 'Tipo de Material',
    description: '"materiais de consumo" ou "materiais permanentes"',
  },
  {
    token: '{{valor_total}}',
    label: 'Valor Total',
    description: 'Valor total estimado formatado (sem "R$")',
  },
  {
    token: '{{valor_extenso}}',
    label: 'Valor por Extenso',
    description: 'Valor total estimado escrito por extenso',
  },
  {
    token: '{{data_sessao_publica}}',
    label: 'Data da Sessão Pública',
    description: 'Data da sessão pública da dispensa eletrônica (DD/MM/AAAA)',
  },
  {
    token: '{{horario_inicio_lances}}',
    label: 'Início dos Lances',
    description: 'Horário de início da fase de lances (ex.: 08h00)',
  },
  {
    token: '{{horario_fim_lances}}',
    label: 'Término dos Lances',
    description: 'Horário de encerramento da fase de lances (ex.: 14h00)',
  },
  {
    token: '{{preferencia_me_epp}}',
    label: 'Preferência ME/EPP',
    description: 'Regra de preferência ME/EPP (Art. 48, I ou III, LC nº 123/2006)',
  },
  {
    token: '{{clausula_ampla_concorrencia}}',
    label: 'Itens em Ampla Concorrência',
    description: 'Parágrafo opcional para itens abertos à ampla concorrência',
  },
  {
    token: '{{intervalo_minimo_lances}}',
    label: 'Intervalo Mínimo de Lances',
    description: 'Intervalo mínimo de diferença de valores entre os lances (ex.: R$ 0,01)',
  },
  {
    token: '{{clausula_amostras}}',
    label: 'Cláusula de Amostras',
    description: 'Subitem 6.10 facultativo sobre apresentação prévia de amostras',
  },
  {
    token: '{{prazo_habilitacao_horas}}',
    label: 'Prazo Habilitação (horas)',
    description: 'Prazo em horas para envio de documentos complementares (mínimo 2h úteis)',
  },
  {
    token: '{{prazo_retirada_empenho_dias}}',
    label: 'Prazo Retirada Empenho (dias úteis)',
    description: 'Prazo em dias úteis para retirada/aceite da Nota de Empenho',
  },
  {
    token: '{{multa_moratoria_percentual}}',
    label: 'Multa Moratória (%)',
    description: 'Percentual diário de multa moratória (ex.: 0,5%)',
  },
  {
    token: '{{multa_moratoria_limite_dias}}',
    label: 'Limite Multa Moratória (dias)',
    description: 'Limite máximo de dias úteis para multa moratória (ex.: 30)',
  },
  {
    token: '{{multa_compensatoria_percentual}}',
    label: 'Multa Compensatória (%)',
    description: 'Percentual de multa compensatória (ex.: 10%)',
  },
  {
    token: '{{email_setor_contratacoes}}',
    label: 'E-mail Setor de Contratações',
    description: 'E-mail institucional do setor de contratações da Seccional',
  },
  {
    token: '{{data_extenso}}',
    label: 'Data por Extenso',
    description: 'Data de emissão do Aviso escrita por extenso',
  },
  {
    token: '{{autoridade_competente_nome}}',
    label: 'Autoridade Competente',
    description: 'Nome da Autoridade Competente (Delegado Seccional)',
  },
]

export const DEFAULT_CONTRACTING_NOTICE_SECTION_TEMPLATES: Record<string, string> = {
  general_info: 'Quadro Informativo Geral da Dispensa Eletrônica:',

  general_info__after_table: `Torna-se público que o Estado de São Paulo, por intermédio da ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.organUnit} (UGE ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.ugeCode}), sediada na ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.address}, realizará DISPENSA ELETRÔNICA COM DISPUTA, com critério de julgamento pelo MENOR PREÇO POR ITEM, com fundamento no art. 75, caput, inciso II, da Lei Federal nº 14.133, de 1º de abril de 2021, observando as disposições do Decreto Estadual nº 68.304, de 9 de janeiro de 2024, do Decreto Estadual nº 68.185, de 11 de dezembro de 2023, do Decreto Estadual nº 67.608, de 27 de março de 2023, e demais normas pertinentes, bem como as condições estabelecidas neste Aviso e em seus Anexos.`,

  object_description: [
    '1.1. O objeto do presente procedimento de dispensa eletrônica é a seleção da proposta mais vantajosa para a aquisição de {{tipo_material}} diversos, conforme condições, quantidades e exigências estabelecidas neste Aviso de Contratação Direta e em seus Anexos (especialmente no Anexo I – Termo de Referência).',
    '1.2. O objeto desta dispensa eletrônica é composto por itens autônomos, facultando-se ao fornecedor a participação em quantos itens forem de seu legítimo interesse comercial.',
    '1.3. O critério de julgamento adotado será o de MENOR PREÇO POR ITEM, observadas as especificações mínimas, padrões de qualidade e condições de fornecimento estabelecidas neste instrumento e no Termo de Referência.',
    '1.4. Em caso de divergência entre a descrição padrão do código CATMAT do sistema Compras.gov.br e as especificações detalhadas do Termo de Referência, prevalecerão sempre as disposições do Termo de Referência.',
    '1.5. O objeto desta contratação caracteriza-se como bem de qualidade comum, não se enquadrando como bem de luxo, em observância ao disposto no art. 20 da Lei Federal nº 14.133/2021 e no Decreto Estadual nº 67.985, de 27 de setembro de 2023.',
  ].join('\n\n'),

  price_registration:
    '2.1. A disciplina de registro de preços não se aplica ao presente procedimento, por tratar-se de dispensa eletrônica para aquisição imediata com entrega integral (remessa única).',

  participation: [
    `3.1. A participação na presente dispensa eletrônica dar-se-á exclusivamente por meio do Sistema de Dispensa Eletrônica, integrante do Sistema de Compras do Governo Federal – Compras.gov.br, disponível no endereço ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.portalUrl}.`,
    '3.2. O procedimento será divulgado no Compras.gov.br e no Portal Nacional de Contratações Públicas (PNCP), e encaminhado automaticamente aos fornecedores registrados no Sistema de Cadastramento Unificado de Fornecedores (SICAF), por mensagem eletrônica, na correspondente linha de fornecimento do objeto demandado (art. 9º do Decreto Estadual nº 68.304/2024).',
    '3.3. O fornecedor é responsável por qualquer transação efetuada diretamente ou por seu representante no Sistema, não cabendo ao provedor ou à Administração promotora a responsabilidade por danos decorrentes de uso indevido de senhas de acesso, ainda que por terceiros não autorizados (art. 27, I, do Decreto Estadual nº 68.304/2024).',
    '3.4. Nos termos do art. 4º da Lei Federal nº 14.133/2021 e da Lei Complementar Federal nº 123/2006, aplicar-se-ão as regras de tratamento favorecido para microempresas (ME), empresas de pequeno porte (EPP), microempreendedores individuais (MEI) e cooperativas equiparadas (art. 34 da Lei nº 11.488/2007 c/c art. 16 da Lei nº 14.133/2021):\n• Para os itens com valor estimado até R$ 80.000,00 (oitenta mil reais), a participação poderá ser destinada exclusivamente a ME/EPP e equiparadas, nos termos do art. 48, inciso I, da Lei Complementar nº 123/2006;\n• O tratamento favorecido restringe-se às pessoas jurídicas que, no ano-calendário da contratação, não tenham celebrado contratos com a Administração Pública cujos valores somados extrapolem o limite legal de receita bruta anual fixado no art. 3º da Lei Complementar nº 123/2006 (§ 2º do art. 4º da Lei nº 14.133/2021);{{clausula_ampla_concorrencia}}',
    '3.5. Não poderão disputar esta dispensa de licitação os fornecedores:\n• a) Que não atendam integralmente às condições deste Aviso e de seus Anexos;\n• b) Que não possuam representação legal no Brasil com poderes expressos para receber citação e responder administrativa ou judicialmente;\n• c) Que se enquadrem nas vedações do art. 14 da Lei Federal nº 14.133/2021;\n• d) Que mantenham vínculo de natureza técnica, comercial, econômica, financeira, trabalhista ou civil com dirigente do órgão contratante ou agente público responsável pela condução da dispensa, fiscalização ou gestão da contratação, bem como cônjuge, companheiro ou parente em linha reta, colateral ou por afinidade, até o terceiro grau (art. 14, inciso IV, da Lei nº 14.133/2021);\n• e) Empresas controladoras, controladas ou coligadas, concorrendo entre si;\n• f) Pessoas físicas ou jurídicas que, nos 5 (cinco) anos anteriores à divulgação deste Aviso, tenham sido condenadas judicialmente, com trânsito em julgado, por exploração de trabalho infantil, submissão de trabalhadores a condições análogas às de escravo ou contratação irregular de adolescentes;\n• g) Pessoas físicas ou jurídicas que se encontrem, ao tempo da contratação, impossibilitadas de licitar ou contratar em decorrência de sanção administrativa vigente aplicada pela Administração Pública competente ou por força de condenação por ato de improbidade administrativa;\n• h) Agente público do órgão contratante, extensiva a terceiro que atue como integrante de equipe de apoio, assessoria ou fiscalização (art. 9º, § 1º, da Lei nº 14.133/2021).',
    '3.6. Não será admitida a participação de pessoas jurídicas reunidas em consórcio, tendo em vista a baixa complexidade do objeto e a desnecessidade técnica de conjugação de esforços comerciais (art. 15 da Lei nº 14.133/2021).',
    '3.7. Será admitida a participação de sociedades cooperativas que preencham os requisitos do art. 16 da Lei Federal nº 14.133/2021 e do art. 34 da Lei Federal nº 11.488/2007.',
  ].join('\n\n'),

  initial_proposal: [
    '4.1. O ingresso na disputa da dispensa eletrônica ocorrerá mediante o cadastramento da proposta inicial de preços no sistema Compras.gov.br até a data e o horário assinalados para a abertura da sessão pública.',
    '4.2. O fornecedor interessado deverá registrar no sistema informatizado:\n• a) A descrição clara do objeto cotado;\n• b) A marca e o modelo do produto cotado;\n• c) O preço unitário e o valor total ofertado para o item.',
    '4.3. Nos preços propostos deverão estar computados todos os custos operacionais, tributos, fretes até o destino final, seguros, encargos sociais e quaisquer despesas diretas e indiretas necessárias à integral entrega dos materiais.',
    '4.4. A validade da proposta não poderá ser inferior a 60 (sessenta) dias corridos, contados a partir da data de sua apresentação no sistema.',
    '4.5. Por ocasião do cadastramento da proposta inicial, o fornecedor assinalará em campo próprio do sistema eletrônico o Termo de Aceitação das seguintes declarações obrigatórias:\n• a) Que inexistem fatos impeditivos para sua habilitação e que comunicará ocorrências supervenientes;\n• b) Que conhece e aceita as exigências e condições estabelecidas neste Aviso e seus Anexos;\n• c) Que assume inteira responsabilidade pela autenticidade e firmeza das operações efetuadas no sistema;\n• d) Que cumpre a reserva de cargos prevista em lei para pessoas com deficiência e para reabilitados da Previdência Social (art. 93 da Lei nº 8.213/1991);\n• e) Que não emprega menor de 18 anos em trabalho noturno, perigoso ou insalubre, nem menor de 16 anos em qualquer trabalho, salvo a partir de 14 anos na condição de aprendiz (art. 7º, XXXIII, da CF);\n• f) Que não submete trabalhadores a condições análogas às de escravo nem utiliza trabalho degradante ou forçado (art. 1º, III e IV, e art. 5º, III, da CF);\n• g) Que se enquadra na condição de ME/EPP e que a soma dos contratos firmados com a Administração no ano-calendário não extrapola o teto da receita bruta anual da LC nº 123/2006, quando for usufruir do tratamento diferenciado (art. 4º, §§ 2º e 3º, da Lei nº 14.133/2021).',
  ].join('\n\n'),

  bidding_phase: [
    '5.1. A partir da data e do horário previstos neste Aviso, a sessão pública será aberta automaticamente pelo Compras.gov.br para o envio de lances públicos, sucessivos e decrescentes.',
    '5.2. O lance deverá ser ofertado pelo valor unitário do item.',
    '5.3. O fornecedor somente poderá oferecer lance de valor inferior ao último lance por ele próprio registrado no sistema.',
    '5.4. Será admitida a oferta de lances intermediários (lances iguais ou superiores ao menor lance da disputa, desde que inferiores ao último lance ofertado pelo próprio fornecedor).',
    '5.5. O intervalo mínimo de diferença de valores entre os lances será de {{intervalo_minimo_lances}}, incidindo tanto sobre os lances intermediários quanto sobre o lance que cobrir a melhor oferta da sessão.',
    '5.6. Durante o envio de lances, os fornecedores serão informados, em tempo real, do menor lance registrado, mantendo-se o sigilo da identidade dos proponentes.',
    '5.7. O encerramento da fase de lances ocorrerá de forma automática e pontual no horário final fixado neste Aviso, sem prorrogação e sem a incidência de tempo aleatório (art. 12 do Decreto Estadual nº 68.304/2024).',
  ].join('\n\n'),

  proposal_judgment: [
    '6.1. Encerrada a fase de lances, a proposta mais bem classificada que permanecer acima do preço máximo estimado pela Administração poderá sofrer negociação eletrônica de condições mais vantajosas conduzida pelo responsável pelo procedimento, por meio de troca de mensagens no chat do sistema (art. 14 do Decreto Estadual nº 68.304/2024).',
    '6.2. Frustrada a negociação com o primeiro colocado ou sendo este desclassificado, a negociação poderá ser realizada com os fornecedores subsequentes, observada rigorosamente a ordem de classificação (art. 15 do Decreto Estadual nº 68.304/2024).',
    '6.3. Concluída a etapa de lances e negociação, será verificado se o fornecedor que ofertou o melhor preço atende às condições de participação, especialmente mediante consulta aos seguintes cadastros informativos e impeditivos oficiais:\n• a) Sistema de Cadastramento Unificado de Fornecedores – SICAF;\n• b) Cadastro Nacional de Empresas Inidôneas e Suspensas – CEIS (CGU);\n• c) Cadastro Nacional de Empresas Punidas – CNEP (CGU);\n• d) Cadastro Nacional de Condenações Cíveis por Ato de Improbidade Administrativa e Inelegibilidade – CNCIAI (CNJ);\n• e) Sistema Eletrônico de Aplicação e Registro de Sanções Administrativas – e-Sanções do Estado de São Paulo (www.esancoes.sp.gov.br);\n• f) Relação de apenados publicada pelo Tribunal de Contas do Estado de São Paulo – TCE-SP;\n• g) Cadastro Informativo de Créditos não Quitados do Setor Público Federal – CADIN Federal (Lei nº 10.522/2002 c/c art. 13, I, "c", da Lei Complementar Federal nº 225/2026);\n• h) Cadastro Informativo dos Créditos não Quitados de Órgãos e Entidades Estaduais – CADIN ESTADUAL (Lei Estadual nº 12.799/2008 e art. 18, parágrafo único, do Decreto Estadual nº 68.304/2024).',
    '6.4. A consulta ao cadastro CNCIAI/CNJ será estendida ao sócio majoritário da empresa participante, por força do art. 12 da Lei Federal nº 8.429/1992.',
    '6.5. Constatada a existência de Ocorrências Impeditivas Indiretas no SICAF, a Administração diligenciará para averiguar eventuais tentativas de burla decorrentes de vínculos societários ou confusão patrimonial, notificando previamente o fornecedor para manifestação (IN SEGES/MPDG nº 3/2018 c/c Decreto Estadual nº 67.608/2023).',
    '6.6. Constatada a existência de sanção impeditiva vigente ou pendência não suspensa no CADIN ESTADUAL, o fornecedor será declarado inabilitado.',
    '6.7. Estando regular a condição de participação, será analisada a conformidade técnica da proposta e a compatibilidade do preço final frente ao valor máximo admitido no Termo de Referência.',
    '6.8. A Administração poderá convocar o fornecedor melhor classificado para apresentar, no prazo estipulado no sistema (nunca inferior a 2 horas úteis), a proposta readequada ao lance vencedor e eventuais catálogos ou fichas técnicas para atestar a conformidade das especificações dos produtos (art. 16 do Decreto Estadual nº 68.304/2024).',
    '6.9. Será desclassificada a proposta que:\n• a) Contiver vícios insanáveis;\n• b) Não atender às especificações mínimas do Termo de Referência;\n• c) Apresentar preços unitários ou global superiores ao valor estimado pela Administração;\n• d) Apresentar valor manifestamente inexequível sem que sua viabilidade seja comprovada documentalmente após formalmente provocada pela Administração.',
    '{{clausula_amostras}}',
  ].join('\n\n'),

  qualification: [
    '7.1. Por se tratar de contratação para entrega imediata (prazo de até 30 dias contados da formalização), aplicar-se-á o RITO DE HABILITAÇÃO SIMPLIFICADA, exigindo-se exclusivamente os documentos estabelecidos no art. 18, inciso I, do Decreto Estadual nº 68.304/2024 e no item 8 do Termo de Referência:\n• a) Prova de regularidade com a Fazenda Estadual/Distrital de domicílio ou sede do fornecedor quanto ao ICMS e, nos termos da Lei Complementar nº 214/2025, quanto ao Imposto sobre Bens e Serviços (IBS);\n• b) Adicionalmente, para pessoas jurídicas:\n  • b.1) Prova de regularidade perante a Seguridade Social (Certidão Conjunta de Tributos Federais e Dívida Ativa da União – RFB/PGFN);\n  • b.2) Prova de inexistência de débitos perante a Justiça do Trabalho (Certidão Negativa de Débitos Trabalhistas – CNDT).',
    '7.2. A comprovação de habilitação será verificada preferencialmente mediante consulta direta ao SICAF, quanto aos documentos vigentes por ele abrangidos (art. 17, § 1º, do Decreto Estadual nº 68.304/2024).',
    '7.3. Havendo certidões vencidas no SICAF ou documentos não constantes do registro cadastral, o fornecedor será notificado para encaminhá-los em formato digital via sistema no prazo de {{prazo_habilitacao_horas}} horas (mínimo de 2 horas úteis), sob pena de inabilitação (art. 17, § 2º, do Decreto Estadual nº 68.304/2024).',
    '7.4. Se o participante for filial, os documentos de habilitação deverão estar em nome da filial, exceto aqueles que, por sua própria natureza, sejam comprovadamente emitidos centralizadamente em nome da matriz.',
    '7.5. Em caso de inabilitação do primeiro colocado, a Administração examinará a proposta subsequente e suas condições de habilitação, sucessivamente, até que seja obtida uma proposta válida e habilitada (art. 19 do Decreto Estadual nº 68.304/2024).',
  ].join('\n\n'),

  price_registration_minutes:
    '8.1. A disciplina deste item não se aplica ao presente certame, em razão de o objeto não ser processado mediante Sistema de Registro de Preços.',

  reserve_registry:
    '9.1. A disciplina deste item não se aplica ao presente certame, em razão de a contratação não envolver Sistema de Registro de Preços.',

  contracting: [
    '10.1. Homologado o procedimento pela Autoridade Competente, a formalização da contratação dar-se-á por meio da emissão da NOTA DE EMPENHO DE DESPESA, com fulcro no art. 95, incisos I e II, da Lei Federal nº 14.133/2021.',
    '10.2. O adjudicatário será convocado para retirar a Nota de Empenho ou acusar o seu recebimento por via eletrônica oficial (e-mail institucional) no prazo de {{prazo_retirada_empenho_dias}} dias úteis, contados do envio da notificação, sob pena de decadência do direito e aplicação de penalidade.',
    '10.3. O prazo de convocação para recebimento do empenho poderá ser prorrogado uma única vez, por igual período, mediante solicitação formal, fundamentada e aceita pela Administração.',
    '10.4. O recebimento da Nota de Empenho vincula formalmente o fornecedor aos termos deste Aviso, do Termo de Referência e de sua proposta final, substituindo integralmente a formalização de termo contratual autônomo.',
    '10.5. Previamente à emissão e envio da Nota de Empenho, a Administração procederá à nova checagem no CADIN ESTADUAL e no SICAF para atestar a plena manutenção das condições de regularidade fiscal e de contratar.',
    '10.6. Durante a vigência do compromisso, deverão ser rigorosamente respeitadas as disposições da Lei Federal nº 12.846/2013 (Lei Anticorrupção), do Decreto Estadual nº 69.588/2025, do Decreto Estadual nº 68.829/2024 e dos arts. 14 e 48, parágrafo único, da Lei nº 14.133/2021.',
  ].join('\n\n'),

  infractions_and_sanctions: [
    '11.1. O fornecedor que cometer quaisquer das condutas tipificadas no art. 155 da Lei Federal nº 14.133/2021 ficará sujeito às sanções administrativas previstas no art. 156 do mesmo diploma legal e no art. 24 do Decreto Estadual nº 68.304/2024, após regular processo administrativo em que sejam assegurados o contraditório e a ampla defesa.',
    '11.2. As infrações administrativas serão apenadas com:\n• a) Advertência: por inexecução parcial do ajuste que não cause grave prejuízo à Administração e quando não se justificar imposição de penalidade mais severa;\n• b) Multa moratória: de {{multa_moratoria_percentual}} por dia útil de atraso injustificado na entrega dos materiais, calculada sobre o valor da parcela em atraso, até o limite de {{multa_moratoria_limite_dias}} dias;\n• c) Multa compensatória: de {{multa_compensatoria_percentual}} calculada sobre o valor total da contratação (ou da parcela inadimplida), nas hipóteses de inexecução parcial grave ou inexecução total do ajuste;\n• d) Impedimento de licitar e contratar: com a Administração Pública Direta e Indireta do Estado de São Paulo, pelo prazo de até 3 (três) anos, nas hipóteses descritas nos incisos II a VII do caput do art. 155 da Lei nº 14.133/2021;\n• e) Declaração de inidoneidade para licitar ou contratar: com a Administração Pública de todos os entes federativos, pelo prazo de 3 (três) a 6 (seis) anos, nas condutas lesivas mais gravosas previstas nos incisos VIII a XII do art. 155 da Lei nº 14.133/2021.',
    '11.3. A sanção de multa não poderá ser inferior a 0,5% (cinco décimos por cento) nem superior a 30% (trinta por cento) do valor total contratado (art. 156, § 3º, da Lei nº 14.133/2021), podendo ser aplicada cumulativamente com advertência, impedimento de licitar ou declaração de inidoneidade.',
    '11.4. Previamente à aplicação de qualquer sanção, o fornecedor será notificado para apresentar defesa prévia no prazo de 15 (quinze) dias úteis, contados de sua intimação regular (art. 157 da Lei nº 14.133/2021).',
    '11.5. A recusa injustificada em receber a Nota de Empenho dentro do prazo assinalado caracterizará descumprimento total da obrigação, ensejando a apuração de penalidade de multa compensatória e o impedimento de licitar e contratar.',
  ].join('\n\n'),

  general_provisions: [
    '12.1. No caso de a sessão restar desclassificada ou inabilitada em sua totalidade (procedimento fracassado), ou sem o comparecimento de interessados (procedimento deserto), a Administração poderá adotar as medidas do art. 22 do Decreto Estadual nº 68.304/2024, inclusive:\n• a) Fixar prazo para que os fornecedores ajustem suas propostas ou saneiem a documentação de habilitação;\n• b) Republicar o Aviso com nova data de abertura;\n• c) Contratar diretamente o fornecedor que apresentou a melhor proposta na pesquisa de preços que serviu de parâmetro, observadas as condições de habilitação.',
    '12.2. Qualquer fornecedor poderá apresentar recurso administrativo contra os atos de julgamento de proposta e de habilitação ou inabilitação, no prazo preclusivo de 1 (um) dia útil, contado da divulgação do respectivo ato no sistema, em momento único (art. 20 do Decreto Estadual nº 68.304/2024).',
    '12.2.1. O prazo para apresentação de contrarrazões pelos demais participantes será de 1 (um) dia útil, contado da intimação da interposição recursal (art. 20, § 2º, do Decreto Estadual nº 68.304/2024).',
    '12.2.2. Os recursos deverão ser manifestados e protocolados diretamente por meio do sistema Compras.gov.br ou dirigidos formalmente ao e-mail institucional {{email_setor_contratacoes}}.',
    '12.3. Não havendo expediente público ou ocorrendo indisponibilidade técnica do sistema Compras.gov.br na data marcada, a abertura da sessão transferir-se-á automaticamente para o primeiro dia útil subsequente no mesmo horário.',
    '12.4. Todas as referências de tempo deste procedimento observarão rigorosamente o horário oficial de Brasília/DF.',
    '12.5. Para dirimir quaisquer questões decorrentes deste certame não resolvidas na esfera administrativa, fica eleito o Foro da Comarca da Capital do Estado de São Paulo (ou o foro privativo da Fazenda Pública da comarca local).',
    '12.6. Integram este Aviso de Contratação Direta os seguintes Anexos:\n• ANEXO I – Termo de Referência;\n  • ANEXO I.1 – Estudo Técnico Preliminar (ETP);\n• ANEXO II – Minuta / Modelo da Nota de Empenho de Despesa;\n• ANEXO III – Modelo de Proposta de Preços Readequada;\n• ANEXO IV – Modelos de Declarações Complementares do Fornecedor.',
  ].join('\n\n'),

  signatures: [
    `${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.municipality}, {{data_extenso}}.`,
    `__________________________________________________\n{{autoridade_competente_nome}}\nDelegado Seccional de Polícia – Dirigente da UGE ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.ugeCode}\nAutoridade Competente`,
  ].join('\n\n'),

  annex_iv_declaration: [
    '(A ser emitido em papel timbrado pelo fornecedor vencedor apenas se solicitado)',
    `À ${CONTRACTING_NOTICE_INSTITUTIONAL_DEFAULTS.organUnit}/SP\nRef.: Dispensa Eletrônica nº {{aviso_numero}} – Processo SEI-SP nº {{processo_sei}}`,
    'A empresa [Nome Empresarial], inscrita no CNPJ sob o nº [XX.XXX.XXX/0001-XX], por intermédio de seu representante legal abaixo qualificado, DECLARA expressamente, sob as penas da lei, para os devidos fins da presente contratação:',
    '1. Que cumpre integralmente as normas relativas à segurança e medicina do trabalho, nos termos do parágrafo único do artigo 117 da Constituição do Estado de São Paulo;\n2. Que se compromete a cumprir a Lei Estadual nº 12.684, de 26 de julho de 2007, a qual proíbe o uso, no Estado de São Paulo, de materiais, produtos ou artefatos que contenham quaisquer tipos de amianto/asbesto ou minerais com fibras de amianto em sua composição;\n3. Que, na eventualidade de fornecimento de itens derivados de minérios ou de madeira nativa, atenderá rigorosamente às inscrições validadas junto ao CADMINÉRIO (Decreto Estadual nº 67.409/2022) e ao CADMADEIRA (Decreto Estadual nº 66.819/2022).',
    '[Cidade/UF], [dia] de [mês] de [ano].',
    '__________________________________________________\n[Nome do Representante Legal]\n[Cargo / CPF]',
  ].join('\n\n'),
}

export const SAMPLE_CLAUSE_TEXT =
  '6.10. Caso haja previsão expressa no Termo de Referência exigindo a apresentação prévia de amostras para determinado item, o procedimento de remessa, avaliação e prazo observará rigorosamente os termos delineados no Anexo I.'
