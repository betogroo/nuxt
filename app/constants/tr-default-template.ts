import { TR_INSTITUTIONAL_DEFAULTS } from '~/constants/tr-sections'

export interface TrTemplateVariable {
  token: string
  label: string
  description: string
}

export const TR_TEMPLATE_VARIABLES: TrTemplateVariable[] = [
  {
    token: '{{processo_sei}}',
    label: 'Processo SEI',
    description: 'Número do Processo SEI da demanda',
  },
  {
    token: '{{dispensa_numero}}',
    label: 'Dispensa Eletrônica nº',
    description: 'Número da disputa ou processo interno da demanda',
  },
  {
    token: '{{tipo_material}}',
    label: 'Tipo de Material',
    description: '"materiais de consumo" ou "materiais permanentes"',
  },
  {
    token: '{{tipo_material_titulo}}',
    label: 'Tipo de Material (Título)',
    description: '"Material de Consumo" ou "Material Permanente"',
  },
  {
    token: '{{vigencia_fim}}',
    label: 'Vigência Até',
    description: 'Data final de vigência (ex.: 31/12/2026)',
  },
  { token: '{{ano_pca}}', label: 'Ano do PCA', description: 'Ano de referência do PCA' },
  { token: '{{id_pca}}', label: 'ID PCA no PNCP', description: 'ID do PCA cadastrado na demanda' },
  {
    token: '{{data_pca}}',
    label: 'Data Publicação PNCP',
    description: 'Data de publicação no PNCP informada pelo usuário',
  },
  {
    token: '{{id_item_pca}}',
    label: 'ID do Item no PCA',
    description: 'ID do item no PCA informado pelo usuário',
  },
  {
    token: '{{classe_grupo_pca}}',
    label: 'Classe/Grupo PCA',
    description: 'Classe/Grupo no PCA (ou classes dos produtos)',
  },
  {
    token: '{{identificador_futura_contratacao}}',
    label: 'Identificador Futura Contratação',
    description: 'Identificador da Futura Contratação no PCA',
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
    token: '{{fonte_recursos}}',
    label: 'Fonte de Recursos',
    description: 'Fonte de recursos orçamentários (padrão 150010001)',
  },
  {
    token: '{{programa_trabalho}}',
    label: 'Programa de Trabalho',
    description: 'Programa de Trabalho da demanda (ou padrão)',
  },
  { token: '{{ptres}}', label: 'PTRES', description: 'Código PTRES da demanda (ou padrão)' },
  {
    token: '{{elemento_despesa}}',
    label: 'Elemento de Despesa',
    description: 'Elemento de despesa (33.90.30 para consumo / 44.90.52 para permanente)',
  },
  { token: '{{plano_interno}}', label: 'Plano Interno', description: 'Plano Interno (opcional)' },
  {
    token: '{{naturezas_despesa}}',
    label: 'Naturezas da Despesa',
    description: 'Códigos/nomes das naturezas de despesa dos produtos',
  },
  {
    token: '{{classes_catmat}}',
    label: 'Classes (CATMAT)',
    description: 'Classes vinculadas aos itens da demanda',
  },
  {
    token: '{{nota_reserva}}',
    label: 'Nota de Reserva',
    description: 'Número da Nota de Reserva da demanda',
  },
  {
    token: '{{data_extenso}}',
    label: 'Data por Extenso',
    description: 'Data de emissão por extenso',
  },
  {
    token: '{{servidor_responsavel_nome}}',
    label: 'Servidor Responsável',
    description: 'Nome do servidor responsável pela elaboração',
  },
  {
    token: '{{servidor_responsavel_cargo}}',
    label: 'Cargo / Função',
    description: 'Cargo/função do servidor responsável',
  },
  {
    token: '{{autoridade_competente_nome}}',
    label: 'Autoridade Competente',
    description: 'Nome da Autoridade Competente (Delegado Seccional)',
  },
]

export const DEFAULT_TR_SECTION_TEMPLATES: Record<string, string> = {
  general_conditions:
    '1.1. Aquisição de {{tipo_material}} diversos, nos termos da tabela abaixo, conforme condições e exigências estabelecidas neste Termo de Referência, de acordo com as subdivisões na forma de itens que compõem este instrumento:',

  general_conditions__after_table: [
    '1.1.1. Em caso de eventual divergência entre a descrição do item do catálogo do sistema Compras.gov.br (CATMAT) e as disposições deste Termo de Referência (incluindo a descrição detalhada do item inserida no sistema), prevalecerão as disposições e especificações estabelecidas neste Termo de Referência.',
    '1.1.2. Este Termo de Referência foi elaborado em conformidade com o Decreto Estadual nº 68.185, de 11 de dezembro de 2023 (art. 3º, § 1º, e art. 6º), bem como com o art. 6º, inciso XXIII, da Lei Federal nº 14.133/2021 e com o Decreto Estadual nº 68.304, de 09 de janeiro de 2024 (art. 4º, inciso II, e art. 8º).',
    '1.2. O objeto desta contratação caracteriza-se como bem de qualidade comum, não se enquadrando como bem de luxo, observando o disposto no art. 20 da Lei Federal nº 14.133/2021 e no Decreto Estadual nº 67.985, de 27 de setembro de 2023.',
    '1.3. O instrumento de celebração da contratação será substituído pela Nota de Empenho de Despesa, com fulcro no art. 95, incisos I e II, da Lei Federal nº 14.133/2021, cuja disciplina rege o fornecimento em conjunto com este Termo de Referência e o Aviso de Contratação Direta.',
    '1.4. O prazo de vigência da contratação terá início a partir do recebimento da Nota de Empenho pelo fornecedor e estender-se-á até {{vigencia_fim}} (ou até o integral cumprimento das obrigações de entrega, recebimento definitivo e liquidação da despesa), na forma do art. 105 da Lei Federal nº 14.133/2021.',
    'Subcontratação',
    '1.5. O Contratado não poderá subcontratar, ceder ou transferir, total ou parcialmente, o objeto contratual, nos termos do art. 6º, inciso I, alínea "c", e § 6º, do Decreto Estadual nº 68.185/2023.',
  ].join('\n\n'),

  necessity_foundation: [
    '2.1. A fundamentação da contratação e de seus quantitativos encontra-se pormenorizada em tópico específico do Estudo Técnico Preliminar (ETP), elaborado nos termos do Decreto Estadual nº 68.017, de 11 de outubro de 2023, apêndice deste Termo de Referência, em conformidade com o art. 6º, inciso II, do Decreto Estadual nº 68.185/2023.',
    '2.2. O objeto da contratação está previsto no Plano de Contratações Anual (PCA) de {{ano_pca}}, nos termos do Decreto Estadual nº 67.689, de 3 de maio de 2023, e do art. 4º do Decreto Estadual nº 68.185/2023, conforme detalhamento a seguir:',
    '• I) ID PCA no PNCP: {{id_pca}}',
    '• II) Data de publicação no PNCP: {{data_pca}}',
    '• III) Id do item no PCA: {{id_item_pca}}',
    '• IV) Classe/Grupo: {{classe_grupo_pca}}',
    '• V) Identificador da Futura Contratação: {{identificador_futura_contratacao}}',
  ].join('\n\n'),

  solution_description:
    '3.1. A descrição da solução como um todo, considerando o ciclo de vida do objeto e as diretrizes de sustentabilidade aplicáveis, encontra-se pormenorizada em tópico específico do Estudo Técnico Preliminar (ETP), apêndice deste Termo de Referência, nos termos do art. 6º, inciso III, do Decreto Estadual nº 68.185, de 11 de dezembro de 2023.',

  contracting_requirements: [
    'Sustentabilidade',
    '4.1. Além dos critérios de sustentabilidade eventualmente inseridos na descrição do objeto, devem ser atendidos os requisitos aplicáveis previstos na Política Estadual de Resíduos Sólidos (Lei Estadual nº 12.300/2006), na Política Estadual de Mudanças Climáticas (Lei Estadual nº 13.798/2009) e, de forma complementar, no Guia Nacional de Contratações Sustentáveis, em conformidade com o art. 6º, inciso IV, do Decreto Estadual nº 68.185/2023.',
    'Conformidade, Embalagem e Transporte',
    '4.2. O fornecedor vencedor deverá entregar os materiais rigorosamente de acordo com a marca, o modelo, as dimensões e demais especificações aceitas no procedimento de contratação direta, evitando atrasos na disponibilização dos itens ao Contratante decorrentes da devolução de mercadorias em desconformidade com a Nota de Empenho.',
    '4.3. Os materiais deverão ser novos, de primeiro uso, possuir identificação de fácil verificação das especificações aceitas e ser acondicionados em embalagens adequadas (preferencialmente recicláveis) que garantam sua integral proteção contra avarias, umidade e violações durante o transporte e o armazenamento.',
    'Garantia da Contratação',
    '4.4. Não haverá exigência da garantia da contratação prevista nos arts. 96 e seguintes da Lei Federal nº 14.133/2021, pelas razões constantes do Estudo Técnico Preliminar, considerando tratar-se de aquisição de bens comuns com entrega imediata e integral, de baixo risco operacional.',
  ].join('\n\n'),

  execution_model: [
    'Condições de Entrega',
    '5.1. O prazo de entrega dos materiais é de 20 (vinte) dias corridos, contados da data de recebimento da Nota de Empenho, em remessa única, no seguinte endereço: Rua Marechal Deodoro, nº 230, Centro, CEP 14.600-059 – São Joaquim da Barra/SP, em conformidade com o art. 6º, inciso V, do Decreto Estadual nº 68.185/2023.',
    '5.1.1. Os materiais serão recebidos no endereço constante no subitem anterior exclusivamente em dias úteis, nos horários compreendidos entre 08h30 e 11h30, e das 13h00 às 17h00.',
    '5.2. Caso não seja possível a entrega na data assinalada, o Contratado deverá comunicar as razões respectivas com pelo menos 05 (cinco) dias de antecedência para que qualquer pleito de prorrogação de prazo seja analisado pela Administração, ressalvadas situações comprovadas de caso fortuito e força maior.',
    '5.3. Todos os custos de frete, seguro, carga, descarga e manuseio até o local indicado correrão por conta e responsabilidade exclusiva do Contratado.',
    '5.4. Os materiais que possuam prazo de validade deverão ser entregues com, no mínimo, 75% (setenta e cinco por cento) do seu prazo de validade total a vencer na data da entrega. Para itens que indiquem apenas a data de fabricação, esta não poderá ser superior a 6 (seis) meses em relação à data da entrega.',
    'Garantia e Substituição de Bens com Vício',
    '5.5. O prazo de garantia dos bens é aquele estabelecido na Lei Federal nº 8.078/1990 (Código de Defesa do Consumidor), ou o prazo de garantia oferecido pelo fabricante, se superior, contado a partir do primeiro dia útil subsequente à data do recebimento definitivo do objeto.',
    '5.6. A garantia visa assegurar que os materiais fornecidos estejam livres de vícios ocultos, defeitos de fabricação ou inadequação para o uso a que se destinam, sem qualquer ônus adicional para o Contratante.',
    '5.7. Constatado qualquer vício ou defeito de fabricação durante o prazo de garantia, o Contratado será notificado para realizar a substituição integral do item ou lote defeituoso por produto novo, de primeiro uso e original, no prazo máximo de 05 (cinco) dias úteis, sem qualquer custo de transporte (logística reversa) para a Administração.',
    '5.8. A garantia legal ou contratual do objeto tem prazo de vigência próprio e desvinculado daquele fixado para a vigência da contratação, permitindo eventual aplicação de penalidades em caso de descumprimento de alguma de suas condições, mesmo depois de expirada a vigência contratual.',
  ].join('\n\n'),

  contract_management: [
    '6.1. A contratação deverá ser executada fielmente pelas partes, de acordo com as cláusulas avençadas, as normas da Lei Federal nº 14.133/2021 e o art. 6º, inciso VI, do Decreto Estadual nº 68.185/2023, respondendo cada parte pelas consequências de sua inexecução total ou parcial.',
    '6.2. Em caso de impedimento, ordem de paralisação ou suspensão da contratação, o cronograma de entrega será prorrogado automaticamente pelo tempo correspondente, anotadas tais circunstâncias mediante simples apostila.',
    '6.3. As comunicações entre o Contratante e o Contratado devem ser realizadas por escrito sempre que o ato exigir tal formalidade, admitindo-se o uso de mensagem eletrônica (e-mail) ou sistema oficial de tramitação de documentos para esse fim.',
    '6.4. O Contratante poderá convocar representante do Contratado para adoção de providências que devam ser cumpridas de imediato.',
    '6.5. Após a celebração da contratação (recebimento da Nota de Empenho), o Contratante poderá convocar o representante do Contratado para reunião inicial de alinhamento, por meio eletrônico ou presencial, para sanar dúvidas sobre o fluxo de entrega, apresentação de amostras (quando aplicável), plano de fiscalização e critérios de aceitação do objeto.',
    'Fiscalização',
    '6.6. A execução da contratação deverá ser acompanhada e fiscalizada pelo(s) fiscal(is) designado(s), ou pelos respectivos substitutos, nos termos do art. 117, caput, da Lei Federal nº 14.133/2021 e do Decreto Estadual nº 68.220, de 13 de dezembro de 2023.',
    'Fiscalização Técnica',
    '6.7. O fiscal técnico acompanhará a execução da contratação para que sejam cumpridas todas as condições estabelecidas neste Termo de Referência, de modo a assegurar os melhores resultados e a conformidade dos materiais entregues (Decreto Estadual nº 68.220/2023, art. 17).',
    '6.7.1. O fiscal técnico anotará no histórico de gerenciamento todas as ocorrências relacionadas à execução, com a descrição do que for necessário para a regularização das faltas ou dos defeitos observados (Lei Federal nº 14.133/2021, art. 117, § 1º, e Decreto Estadual nº 68.220/2023, art. 17, inciso II).',
    '6.7.2. O fiscal técnico realizará a conferência qualitativa e quantitativa dos materiais entregues (incluindo a avaliação de amostras, quando solicitadas), confrontando-os com as especificações técnicas exigidas, e manifestar-se-á quanto à aceitação ou rejeição do objeto (Decreto Estadual nº 68.220/2023, art. 17, inciso III).',
    '6.7.3. O fiscal técnico adotará medidas preventivas de controle da contratação, manifestando-se quanto à necessidade de suspensão da execução do objeto, quando cabível (Decreto Estadual nº 68.220/2023, art. 17, inciso IV).',
    '6.7.4. O fiscal técnico informará ao gestor da contratação, em tempo hábil, a situação que demandar decisão ou adoção de medidas que ultrapassem sua competência, para que adote as medidas necessárias e saneadoras, se for o caso (Lei Federal nº 14.133/2021, art. 117, § 2º).',
    '6.7.5. No caso de ocorrências que possam inviabilizar a execução da contratação nas datas aprazadas, o fiscal técnico comunicará o fato imediatamente ao gestor (Decreto Estadual nº 68.220/2023, art. 17, inciso II).',
    'Fiscalização Administrativa',
    '6.8. O fiscal administrativo verificará a manutenção das condições de habilitação do Contratado, acompanhará o empenho, o pagamento, eventuais glosas e a formalização de apostilamentos, solicitando quaisquer documentos comprobatórios pertinentes, caso necessário (Decreto Estadual nº 68.220/2023, art. 18, incisos II e III).',
    '6.8.1. Caso ocorra descumprimento das obrigações contratuais ou atraso na entrega, o fiscal administrativo atuará tempestivamente na solução do problema, reportando ao gestor para que tome as providências cabíveis, quando ultrapassar a sua competência (Decreto Estadual nº 68.220/2023, art. 18, inciso IV).',
    '6.8.2. Sempre que solicitado pelo Contratante, o Contratado deverá comprovar o cumprimento da reserva de cargos prevista em lei para pessoa com deficiência, para reabilitado da Previdência Social ou para aprendiz, bem como as reservas de cargos previstas em outras normas específicas, com a indicação dos empregados que preencherem as referidas vagas, nos termos do parágrafo único do art. 116 da Lei Federal nº 14.133/2021.',
    'Gestor da Contratação',
    '6.9. O gestor exercerá a atividade de coordenação dos atos de fiscalização técnica, administrativa e setorial e dos atos preparatórios à instrução processual visando, entre outros, à alteração, ao pagamento, à eventual aplicação de sanções e à extinção da contratação (Decreto Estadual nº 68.220/2023, art. 2º, inciso III).',
    '6.10. O gestor acompanhará a manutenção das condições de habilitação do Contratado, para fins de empenho de despesa e pagamento, e anotará os problemas que obstem o fluxo normal da liquidação e do pagamento da despesa no relatório de riscos eventuais (Decreto Estadual nº 68.220/2023, art. 16, inciso IX).',
    '6.11. O gestor emitirá documento comprobatório da avaliação realizada pelos fiscais técnico e administrativo quanto ao cumprimento de obrigações assumidas pelo Contratado, com menção ao seu desempenho na execução e a eventuais penalidades aplicadas, devendo constar do cadastro de atesto de cumprimento de obrigações (Decreto Estadual nº 68.220/2023, art. 16, inciso VI).',
    '6.12. O gestor tomará providências para a formalização de processo administrativo de responsabilização para fins de aplicação de sanções, a ser conduzido pela comissão de que trata o art. 158 da Lei Federal nº 14.133/2021, ou pelo agente ou setor com competência para tal, conforme o caso (Decreto Estadual nº 68.220/2023, art. 16, inciso VIII).',
    '6.13. O gestor deverá elaborar relatório final com informações sobre a consecução dos objetivos que tenham justificado a contratação e eventuais condutas a serem adotadas para o aprimoramento das atividades da Administração (Decreto Estadual nº 68.220/2023, art. 16, inciso VII e parágrafo único).',
    '6.14. O gestor deverá enviar a documentação pertinente ao setor competente para a formalização dos procedimentos de liquidação e pagamento, no valor dimensionado pela fiscalização e gestão nos termos da contratação.',
  ].join('\n\n'),

  measurement_and_payment: [
    'Recebimento',
    '7.1. Em conformidade com o art. 6º, inciso VII, do Decreto Estadual nº 68.185/2023 e o art. 140, inciso II, da Lei Federal nº 14.133/2021, os bens serão recebidos provisoriamente, de forma sumária, no ato da entrega, juntamente com a Nota Fiscal ou instrumento de cobrança equivalente, pelo(a) responsável pelo acompanhamento e fiscalização da contratação, para efeito de posterior verificação de sua conformidade com as especificações constantes neste Termo de Referência e na proposta.',
    '7.2. Os bens poderão ser rejeitados, no todo ou em parte, inclusive antes do recebimento provisório, quando em desacordo com as especificações constantes neste Termo de Referência e na proposta, devendo ser substituídos no prazo de 5 (cinco) dias úteis, a contar da notificação do Contratado, às suas custas, sem prejuízo da aplicação das penalidades cabíveis.',
    '7.3. O recebimento definitivo ocorrerá no prazo de até 10 (dez) dias úteis, a contar do recebimento da Nota Fiscal ou instrumento de cobrança equivalente pela Administração, após a verificação da qualidade e quantidade do material e consequente aceitação mediante termo detalhado ou ateste na Nota Fiscal.',
    '7.4. No caso de contratação decorrente de despesa cujo valor não ultrapasse o limite de que trata o inciso II do caput do art. 75 da Lei Federal nº 14.133/2021, o prazo máximo para o recebimento definitivo será reduzido à metade, ou seja, de até 5 (cinco) dias úteis.',
    '7.5. O prazo para recebimento definitivo poderá ser excepcionalmente prorrogado, de forma justificada, por igual período, quando houver necessidade de diligências para a aferição do atendimento das exigências contratuais.',
    '7.6. No caso de controvérsia sobre a execução do objeto, quanto à dimensão, qualidade e quantidade, se houver parcela incontroversa, deverá ser observado o teor do art. 143 da Lei Federal nº 14.133/2021, com a comunicação ao Contratado para emissão de Nota Fiscal/Fatura no que pertine à parcela incontroversa, para efeito de liquidação e pagamento.',
    '7.7. O prazo para a solução, pelo Contratado, de inconsistências na execução do objeto ou de saneamento da Nota Fiscal ou de instrumento de cobrança equivalente, verificadas pela Administração durante a análise prévia à liquidação de despesa, não será computado para os fins do recebimento definitivo.',
    '7.8. O recebimento provisório ou definitivo não excluirá a responsabilidade civil pela solidez e pela segurança dos bens nem a responsabilidade ético-profissional pela perfeita execução da contratação.',
    'Liquidação',
    '7.9. Recebida a Nota Fiscal ou documento de cobrança equivalente, correrá o prazo de 10 (dez) dias úteis para fins de liquidação, a contar de seu recebimento pela Administração, na forma desta seção, prorrogáveis por igual período, justificadamente, quando houver necessidade de diligências para a aferição do atendimento das exigências contratuais (art. 7º, inciso I, e §§ 2º e 3º, da Instrução Normativa SEGES/ME nº 77, de 4 de novembro de 2022, c/c o Decreto Estadual nº 67.608/2023).',
    '7.9.1. O prazo de que trata o subitem anterior será reduzido à metade (5 dias úteis), mantendo-se a possibilidade de prorrogação nele especificada, no caso de contratação decorrente de despesa cujo valor não ultrapasse o limite de que trata o inciso II do caput do art. 75 da Lei Federal nº 14.133/2021.',
    '7.10. Para fins de liquidação, o setor competente deverá verificar se a Nota Fiscal ou instrumento de cobrança equivalente apresentado expressa os elementos necessários e essenciais do documento, tais como, caso aplicáveis: a) o prazo de validade; b) a data da emissão; c) os dados da contratação/Nota de Empenho e do órgão contratante; d) o período respectivo de execução; e) o valor a pagar; e f) eventual destaque do valor de retenções tributárias cabíveis.',
    '7.11. Havendo erro na apresentação da Nota Fiscal ou instrumento de cobrança equivalente, ou circunstância que impeça a liquidação da despesa, esta ficará sobrestada até que o Contratado providencie as medidas saneadoras, reiniciando-se o prazo após a comprovação da regularização da situação, sem ônus ao Contratante.',
    '7.12. A Nota Fiscal ou instrumento de cobrança equivalente deverá ser obrigatoriamente acompanhado da comprovação da regularidade fiscal, constatada por meio de consulta on-line ao Sicaf ou, na impossibilidade de acesso ao referido Sistema, mediante consulta aos sítios eletrônicos oficiais ou à documentação mencionada no art. 68 da Lei Federal nº 14.133/2021.',
    '7.13. A Administração deverá realizar consulta ao Sicaf para: a) verificar a manutenção das condições de habilitação exigidas; b) identificar possível razão que impeça a contratação no âmbito do órgão ou entidade, tais como a proibição de contratar com o Poder Público, bem como ocorrências impeditivas indiretas (Instrução Normativa SEGES/MPDG nº 3, de 26 de abril de 2018, c/c Decreto Estadual nº 67.608/2023).',
    '7.14. Constatando-se, junto ao Sicaf, a situação de irregularidade do Contratado, será providenciada sua notificação, por escrito, para que, no prazo de 5 (cinco) dias úteis, regularize sua situação ou, no mesmo prazo, apresente sua defesa. O prazo poderá ser prorrogado uma vez, por igual período, a critério do Contratante.',
    '7.15. Não havendo regularização ou sendo a defesa considerada improcedente, o Contratante deverá comunicar aos órgãos responsáveis pela fiscalização da regularidade fiscal quanto à inadimplência do Contratado, bem como quanto à existência de pagamento a ser efetuado, para que sejam acionados os meios pertinentes e necessários para garantir o recebimento de seus créditos.',
    '7.16. Persistindo a irregularidade, o Contratante deverá adotar as medidas necessárias à extinção da contratação nos autos do processo administrativo correspondente, assegurada ao Contratado a ampla defesa.',
    '7.17. Havendo a efetiva execução do objeto, os pagamentos serão realizados normalmente, até que se decida pela extinção da contratação, caso o Contratado não regularize sua situação junto ao Sicaf.',
    'Prazo de pagamento',
    '7.18. O pagamento será efetuado no prazo de 30 (trinta) dias, contados da apresentação da Nota Fiscal ou documento de cobrança equivalente, desde que tenha sido finalizada a liquidação da despesa, conforme seção anterior, nos termos do art. 2º, inciso II, do Decreto Estadual nº 67.608/2023.',
    '7.19. No caso de atraso pelo Contratante, os valores devidos ao Contratado serão atualizados monetariamente na forma da legislação aplicável (art. 2º, inciso III, do Decreto Estadual nº 67.608/2023, c/c o art. 1º do Decreto Estadual nº 32.117/1990), bem como incidirão juros moratórios, à razão de 0,5% (meio por cento) ao mês, calculados pro rata temporis, em relação ao atraso verificado.',
    'Forma de pagamento',
    '7.20. O pagamento será realizado por meio de ordem bancária, para depósito em conta corrente bancária em nome do Contratado no Banco do Brasil S/A.',
    '7.20.1. Constitui condição para a realização dos pagamentos a inexistência de registros em nome do Contratado no Cadastro Informativo dos Créditos não Quitados de Órgãos e Entidades Estaduais – Cadin estadual, de que trata a Lei Estadual nº 12.799/2008, o qual deverá ser consultado por ocasião da realização de cada pagamento, nos termos do art. 18, parágrafo único, do Decreto Estadual nº 68.304/2024. O cumprimento desta condição poderá se dar pela comprovação, pelo Contratado, de que os registros estão suspensos, nos termos do art. 8º da Lei Estadual nº 12.799/2008.',
    '7.21. Será considerada data do pagamento o dia em que constar como emitida a ordem bancária para pagamento.',
    '7.22. O Contratante poderá, por ocasião do pagamento, efetuar a retenção de tributos determinada por lei, ainda que não haja indicação de retenção na Nota Fiscal apresentada ou que se refira a retenções não realizadas em meses anteriores.',
    '7.22.1. Independentemente do percentual de tributo inserido na planilha, quando houver, serão retidos na fonte, quando da realização do pagamento, os percentuais estabelecidos na legislação vigente.',
    '7.23. O Contratado regularmente optante pelo Simples Nacional, nos termos da Lei Complementar nº 123/2006, não sofrerá a retenção tributária quanto aos impostos e contribuições abrangidos por aquele regime. No entanto, o pagamento ficará condicionado à apresentação de comprovação, por meio de documento oficial, de que faz jus ao tratamento tributário favorecido previsto na referida Lei Complementar.',
  ].join('\n\n'),

  supplier_selection: [
    'Forma de Seleção e Critério de Julgamento',
    '8.1. O fornecedor será selecionado por meio da realização de procedimento de dispensa de licitação com disputa eletrônica, com fundamento na hipótese do art. 75, caput, inciso II, da Lei Federal nº 14.133/2021, no art. 6º, inciso VIII, do Decreto Estadual nº 68.185/2023 e nos arts. 4º, inciso II, e 8º do Decreto Estadual nº 68.304/2024, que culminará com a seleção da proposta de MENOR PREÇO POR ITEM.',
    'Forma de Fornecimento',
    '8.2. O fornecimento do objeto será integral (remessa única), com entrega imediata no prazo estabelecido no item 5 deste Termo de Referência.',
    'Verificação das Condições de Contratação (Cadastros de Sanções e Impedimentos)',
    '8.3. Previamente à celebração da contratação, a Administração verificará o eventual descumprimento das condições para contratação, especialmente quanto à existência de sanção que a impeça, mediante a consulta aos seguintes cadastros informativos oficiais: a) Sicaf; b) Cadastro Nacional de Empresas Inidôneas e Suspensas – Ceis (CGU); c) Cadastro Nacional de Empresas Punidas – Cnep (CGU); d) Cadastro Nacional de Condenações Cíveis por Ato de Improbidade Administrativa e Inelegibilidade – CNCIAI (CNJ); e) Sistema Eletrônico de Aplicação e Registro de Sanções Administrativas – e-Sanções; f) Relação de apenados publicada pelo Tribunal de Contas do Estado de São Paulo; e g) Cadastro Informativo de créditos não quitados do setor público federal – Cadin, de que trata a Lei Federal nº 10.522/2002, no que concerne à medida prevista no inciso I, alínea "c", do art. 13 da Lei Complementar nº 225/2026.',
    '8.4. Em relação a pessoa jurídica fornecedora, a consulta ao cadastro especificado na alínea "d" do subitem anterior será realizada também quanto a seu sócio majoritário, por força do art. 12 da Lei Federal nº 8.429/1992, que prevê, dentre as sanções impostas ao responsável pela prática de ato de improbidade administrativa, a proibição de contratar com o Poder Público, inclusive por intermédio de pessoa jurídica da qual seja sócio majoritário.',
    '8.5. Caso conste na Consulta de Situação do interessado a existência de Ocorrências Impeditivas Indiretas, o gestor diligenciará para verificar se houve fraude por parte das empresas apontadas no Relatório de Ocorrências Impeditivas Indiretas.',
    '8.6. Também constitui condição para a celebração da contratação, bem como para a realização dos pagamentos dela decorrentes, a inexistência de registros em nome do fornecedor no Cadastro Informativo dos Créditos não Quitados de Órgãos e Entidades Estaduais – Cadin estadual, de que trata a Lei Estadual nº 12.799/2008 e o art. 18, parágrafo único, do Decreto Estadual nº 68.304/2024. Esta condição será considerada cumprida se o devedor comprovar que os respectivos registros se encontram suspensos, nos termos do art. 8º, §§ 1º e 2º, da Lei Estadual nº 12.799/2008.',
    'Exigências de Habilitação (Rito Simplificado)',
    '8.7. Para fins de habilitação, por se tratar de contratação para entrega imediata (prazo de entrega de até 30 dias contados da ordem de fornecimento/recebimento da Nota de Empenho), somente será exigida, nos termos do art. 70, inciso III, da Lei Federal nº 14.133/2021 e do art. 18, inciso I, do Decreto Estadual nº 68.304/2024: a) Prova de regularidade com a Fazenda Estadual/Distrital do domicílio ou sede do fornecedor quanto ao ICMS e, nos termos da Lei Complementar nº 214/2025, quanto ao IBS, relativa à atividade em cujo exercício contrata ou concorre; b) Adicionalmente, no caso de pessoas jurídicas: b.1) Prova de regularidade perante a Seguridade Social (Certidão Conjunta RFB/PGFN); b.2) Prova de inexistência de débitos inadimplidos perante a Justiça do Trabalho (CNDT).',
    '8.7.1. Outras comprovações: Declaração subscrita por representante legal do fornecedor, atestando que não possui empregados executando trabalho degradante ou forçado, observando o disposto nos incisos III e IV do art. 1º e no inciso III do art. 5º da Constituição Federal (dispensada apresentação em separado se já declarada em campo próprio do sistema Compras.gov.br).',
    '8.8. A habilitação do interessado será verificada por meio do Sicaf, quanto aos documentos por ele abrangidos, nos termos do art. 17, § 1º, do Decreto Estadual nº 68.304/2024.',
    '8.8.1. É dever do interessado manter atualizada a respectiva documentação constante do Sicaf, ou encaminhar, quando solicitado pela Administração por meio do Sistema de Compras do Governo Federal e no prazo definido no Aviso de Contratação Direta, a respectiva documentação atualizada ou complementar (art. 17, § 2º, do Decreto Estadual nº 68.304/2024).',
    '8.9. Não serão aceitos documentos de habilitação com indicação de CNPJ/CPF diferentes, salvo aqueles legalmente permitidos.',
    '8.9.1. Se o interessado for a matriz, todos os documentos deverão estar em nome da matriz, e se o fornecedor for a filial, todos os documentos deverão estar em nome da filial, exceto no caso daqueles documentos que, pela própria natureza, comprovadamente, forem emitidos somente em nome da matriz.',
    '8.9.2. Serão aceitos registros de CNPJ de fornecedor matriz e filial com diferenças de números de documentos pertinentes a CND e a CRF/FGTS, quando for comprovada a centralização do recolhimento dessas obrigações.',
  ].join('\n\n'),

  value_estimation: [
    '9.1. O valor estimado total da contratação é de R$ {{valor_total}} ({{valor_extenso}}), conforme custos unitários referenciais apostos na tabela do item 1.1. O valor estimado da contratação foi definido com observância do disposto no Decreto Estadual nº 67.888, de 17 de agosto de 2023, e no art. 6º, inciso IX, do Decreto Estadual nº 68.185/2023.',
    '9.2. As memórias de cálculo, os parâmetros utilizados para a obtenção dos preços referenciais e os respectivos documentos que lhes dão suporte constam de documento separado nos autos do processo administrativo de contratação.',
    '9.3. O valor estimado definido neste Termo de Referência possui caráter público e servirá como critério de aceitabilidade de preço máximo para a contratação.',
  ].join('\n\n'),

  budget_adequacy: [
    '10.1. As despesas decorrentes da presente contratação correrão à conta de recursos específicos consignados no Orçamento do Estado de São Paulo, em conformidade com o art. 6º, inciso X, do Decreto Estadual nº 68.185, de 11 de dezembro de 2023.',
    '10.2. No presente exercício, a contratação será atendida pela seguinte dotação orçamentária:',
    `• I) Gestão/Unidade: ${TR_INSTITUTIONAL_DEFAULTS.managementUnit};`,
    '• II) Fonte de Recursos: {{fonte_recursos}};',
    '• III) Programa de Trabalho: {{programa_trabalho}} – PTRES: {{ptres}} ({{tipo_material_titulo}});',
    '• IV) Elemento de Despesa: {{elemento_despesa}};',
    '• V) Plano Interno: {{plano_interno}};',
    '• VI) Naturezas da Despesa (Subelementos): {{naturezas_despesa}};',
    '• VII) Classes (CATMAT): {{classes_catmat}};',
    '• VIII) Nota de Reserva: {{nota_reserva}}.',
  ].join('\n\n'),

  signatures: [
    `${TR_INSTITUTIONAL_DEFAULTS.municipality}, {{data_extenso}}.`,
    '{{servidor_responsavel_nome}}\n{{servidor_responsavel_cargo}}\nÁrea Requisitante / Equipe de Planejamento',
    'APROVO o presente Termo de Referência, nos termos da Lei Federal nº 14.133/2021 e do Decreto Estadual nº 68.185/2023.',
    `{{autoridade_competente_nome}}\nDelegado Seccional de Polícia – Dirigente da UGE ${TR_INSTITUTIONAL_DEFAULTS.ugeCode}`,
  ].join('\n\n'),
}
