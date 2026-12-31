/* Configuração do Power-Up "Pedido de Peça Unity".
 * URL_APP  = web app do Apps Script (implantação atual) — servidor (doPost {fn,args}).
 * URL_FORM = formulário estático no GitHub Pages (abre em <1 s; chama URL_APP por fetch).
 * CHAVE    = chave de API do Trello usada pelo Apps Script (a mesma; o token
 *            gerado aqui precisa ser dessa chave para o robô aceitar).
 */
window.PU_CFG = {
  URL_APP: 'https://script.google.com/macros/s/AKfycbwkTI6PgPTe8OgIcyxzk5oysMvK2BvWwIQEdh5vhOY2n44KlVJvmeHdXTU1HQ3I5BoQew/exec',
  URL_FORM: 'https://timweslley.github.io/unity-trello-compra-peca/powerup/formulario.html',
  /* 07/10/2026: servidor próprio (Google Cloud Run). Só os quadros listados em QUADROS_SERVIDOR usam ele;
   * os demais (o principal) continuam no Apps Script (URL_APP). */
  URL_SERVIDOR: 'https://compra-peca-858550421734.southamerica-east1.run.app/api',
  QUADROS_SERVIDOR: ['ZX4gRmnX'],
  /* 16/10/2026: quadros que abrem o formulário 2.0 (visual e telas novas) sem passar pelo servidor (gravações no Apps Script).
   * VIRADA DO PRINCIPAL: acrescentar 'oH4TbTqb' aqui E ligar a propriedade VD_V2=SIM no Apps Script. Voltar: tirar os dois. */
  QUADROS_V2: ['oH4TbTqb'],   // 17/10/2026 03h57 — virada do principal (Weslley: "faça já")
  /* 07/10/2026: no quadro PRINCIPAL, leituras de navegação (abrir, carregar card, buscar placa) pelo servidor próprio,
   * com volta automática ao Apps Script se ele não responder. Por usuário; 'todos' libera a equipe inteira. */
  /* 09/10/2026 16:10 — DESLIGADO até o servidor corrigir: o trabalhador do servidor guarda a aba TRAVA (descrição
   * completa dos cards) em memória e nunca relê — devolvia cotações/autorizações velhas ao formulário (TBU8D71, BAT9F19:
   * "sem cotação lançada" na aba Autorizar com a cotação já no card). Ver docs/LEITURA-PELO-SERVIDOR.md.
   * Antes: 'todos' (08/10/2026 23:20). Para religar: 'todos' ou { usuarios: ['timweslley'] }.
   * 09/10/2026 16:30 — RELIGADO para todos: causa achada e corrigida no servidor (f72afe5 — variáveis globais do robô,
   * como VD_CMP_MEM, agora nascem de novo a cada chamada); 10 cards do principal conferidos, cotações iguais ao Google.
   * Para desligar de novo: { usuarios: [] }. */
  LEITURA_SERVIDOR: 'todos',
  /* 10/10/2026 (pedido do Weslley: abrir card < 1 s): no principal, o servidor guarda o card/a TRAVA e só confere com uma consulta
   * leve se mudou (resposta igual à do Google; 50 cards conferidos). Primeiro só estes usuários; depois 'todos'.
   * Para desligar: { usuarios: [] }. */
  LEITURA_GUARDADA: 'todos',   // 10/10/2026 17:12 — Weslley liberou para a equipe toda (antes: timweslley, christianfarias23)
  /* 17/10/2026 (Weslley 03h57: "fazer imediatamente"): gravações do principal pelo servidor, com as propriedades e a planilha
   * do robô do Google (passo 2 da virada). Primeiro só quem está na lista; depois 'todos'. Desligar: { usuarios: [] }. */
  GRAVACAO_SERVIDOR: 'todos',   // 17/10 08h35 — RELIGADO (Weslley: "fazer já") com as licenças das travas indo ao Apps Script (3bafc2b)
  /* 19/10/2026: botões "📋 Copiar lista para WhatsApp" (Cotação) e "Pedidos por fornecedor" (Compra) — só leitura.
   * 'teste' = só no quadro TESTE; 'todos' = liga no principal (com OK do Weslley); qualquer outro valor desliga. */
  COPIAR_WHATS: 'todos',   // 20/10/2026 00h10 — Weslley: "colocar no principal" (voltar: 'teste')
  /* 19/10/2026: telas que faltavam no padrão 2.0 — resultado do envio, carregando, erro ao abrir e login.
   * 'teste' = só no quadro TESTE; 'todos' = liga no principal (com OK do Weslley); qualquer outro valor desliga. */
  TELAS_FINAIS: 'todos',   // 20/10/2026 00h10 — Weslley: "colocar no principal" (voltar: 'teste')
  /* 20/10/2026: visual 2.0 da seção e da janela do Power-Up: 'todos' liga no principal (sem a chave: só no TESTE). */
  SECAO_V2: 'todos',
  /* 20/10/2026: ajustes visuais do celular (topo sem corte, previsão como selo + "Chegou tudo" no recebimento, botão do rodapé
   * sem corte, barra do WhatsApp sem subtítulo). 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley). */
  VISUAL_CEL: 'todos',   // 20/10/2026 23h20 — Weslley: "se tiver ok dá pra por no principal" (conferido no TESTE nas 4 telas; voltar: 'teste')
  /* 22/10/2026 (Weslley): peça particular/retorno sem código precisa de foto da peça (📷 em cada peça do pedido).
   * 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley + propriedade VD_FOTO_PECA=SIM no robô); outro valor desliga. */
  FOTO_PECA: 'todos',   // 19/11/2026 01h22 — Weslley: "os 2" (ligar no principal; voltar: 'teste' + propriedade =NAO no robô)
  /* 26/10/2026 (Weslley): aba Cotação — comprador corrige o código da peça (botão "Código") e põe obs. em cada cotação.
   * 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley); outro valor desliga (a obs. já gravada continua aparecendo). */
  COT_CODIGO_OBS: 'todos',   // 26/10/2026 11h09 — Weslley: "pode publicar no principal" (voltar: 'teste')
  /* 27/10/2026 (Weslley): cotação de KIT — um preço para várias peças, valor dividido entre elas; na autorização, kit × avulsas.
   * 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley); outro valor desliga (o selo 🧩 das linhas já gravadas continua). */
  COT_KIT: 'todos',   // 27/10/2026 13h50 — Weslley: "aplica a melhora no principal do kit" (voltar: 'teste')
  /* 21/12/2026 (Weslley, LMR7G19 GLE 63): a diretoria passa peça JÁ COMPRADA para particular (ou volta para a seguradora) no
   * "Editar/Incluir peça" — antes travava com "cancele a compra primeiro". A compra (PAGAS) continua no card; só muda quem paga.
   * 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley); outro valor desliga. */
  PART_COMPRADA: 'todos',   // 21/12/2026 — Weslley: "altere a configuração para eu poder fazer isso" (voltar: 'teste')
  /* 12/11/2026 (Weslley, RHZ4D88): aba Recebimento — "Chegou peça da seguradora que não está no card?" (peça a mais, aguarda
   * coleta; vira pendência no checklist DEVOLUÇÕES). 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley). */
  COLETA_FO: 'todos',   // 12/11/2026 11h41 — Weslley: "pode fazer as correções" (conferido no TESTE no computador e no celular, card ZZT9H01; voltar: 'teste')
  /* 12/11/2026 (Weslley, RHZ4D88): conta do Compras abrindo pedido ou incluindo peça informa "Quem liberou este pedido?"
   * (balão no envio; o nome vai para o comentário do card e para os eventos). 'teste' = só no TESTE; 'todos' = principal
   * (com OK do Weslley + propriedade VD_LIBERADO_POR=SIM no robô); outro valor desliga. */
  /* 13/11/2026 (Weslley, BBW5I86): aba Autorizar — a diretoria corrige código/descrição da peça ("✏️ Corrigir"), vale na hora
   * (vdf_corrigirPeca). 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley + VD_AUT_CORRIGIR=SIM no robô). */
  AUT_CORRIGIR: 'todos',   // 19/11/2026 01h22 — Weslley: "os 2" (ligar no principal; voltar: 'teste' + propriedade =NAO no robô)
  /* 16/11/2026 (Weslley): "Precisa de nota de refaturamento?" no pedido novo/edição; com Sim, a compra só é registrada com a
   * confirmação de nota no CNPJ (vdf_salvarCompra). 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley +
   * propriedade VD_REFAT=SIM no robô); outro valor desliga. */
  REFATURAMENTO: 'todos',   // 19/11/2026 01h03 — Weslley: "aplique no principal a alteração pendurada no testes" (conferido no TESTE no computador e no celular; voltar: 'teste' + VD_REFAT=NAO)
  /* 16/11/2026 (Weslley: "o atendente tem que lançar a nota e indicar a peça que está baixando"): aba Recebimento mostra as
   * notas do card para indicar a peça, e nota nova só segue com peça marcada; a régua (servidor) exige nota indicada por
   * compra. 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley + VD_NF_PECA=SIM e VD_NF_PECA_DESDE no robô). */
  NF_PECA: 'todos',   // 16/11/2026 10h48 — Weslley: "o compras deve indicar… pode ser" (voltar: 'teste' + VD_NF_PECA=NAO)
  /* 17/11/2026 (Weslley, RAM9I31): botão "Cancelar devolução" na aba Recebimento (peça ficou com a oficina; motivo obrigatório).
   * 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley). O servidor (vdf_cancelarDevolucao) já aceita nos dois. */
  /* 19/11/2026 (Weslley, FMR7E11): botão "Fechar sem nota" na devolução (peça devolvida, sem NF de devolução) — só a diretoria vê.
   * 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley). O servidor (vdf_dispensarNfDevolucao) já aceita nos dois. */
  /* 24/11/2026 (Weslley, QNC6B37): botão "Enviar para a diretoria autorizar" no card particular em COTAÇÃO FINALIZADA
   * (consultor ou comprador). 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley). O servidor já aceita nos dois. */
  /* 25/11/2026 (Weslley, SEB0J49): compra antes de a autorização ser enviada (PENDENTE AUTORIZAR / COTAÇÃO FINALIZADA),
   * com motivo por peça; fica no card como FORA DA AUTORIZAÇÃO. 'teste' = só no TESTE; 'todos' = principal (com OK do
   * Weslley + propriedade VD_COMPRA_ANTES_AUT=SIM no robô). */
  /* 27/11/2026 (Weslley): fornecedores cotados que NÃO TÊM a peça (NT) aparecem na faixa amarela do topo, junto das demais
   * observações (Autorizar, Compra…). Só exibição. 'teste' = só no TESTE; 'todos' = principal. */
  /* 27/11/2026 (Weslley: "falha grave"): bloco "Carro" (modelo, ano, motor, chassi com Copiar, cor, seguradora, sinistro) no
   * topo das abas de quem cota, autoriza e compra. Só exibição. 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley). */
  /* 27/11/2026 (Weslley, ATP5105): quem escolheu "Card novo … (retorno interno)" não recebe de novo a pergunta "Já existe card
   * aberto… criar OUTRO card?" no envio (segue direto; só pergunta se já houver card de RETORNO aberto para o carro).
   * 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley). */
  /* 01/12/2026 (Weslley: "preciso ter campos de custo separado por custo da peça, frete, e impostos, precisamos somar também"):
   * cotação com Peça + Frete + Impostos e o custo total somado (o total é o valor oficial da cotação); frete de um fornecedor
   * para várias peças é rateado pelo servidor. 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley; desligar no robô:
   * propriedade VD_CUSTO_DET=NAO). A abertura já gravada aparece sempre. */
  CUSTO_DETALHADO: 'todos',   // 01/12/2026 21h — Weslley: "após novo teste de ponta a ponta dar como ok podemos levar ao principal" (conferido no TESTE no computador e no celular, card ZZT9C01; voltar: 'teste' + VD_CUSTO_DET=NAO)
  /* 01/12/2026 (Weslley, ATV4G70: "meu comprador deve poder marcar isso também, hoje isso só eu posso"): o comprador marca
   * 🚫 Não comprar com motivo — botão em cada peça na aba Autorizar e caixinha "não vamos mais comprar" no cancelamento da compra.
   * 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley + propriedade VD_NC_COMPRADOR=SIM no robô). */
  NC_COMPRADOR: 'todos',   // 01/12/2026 21h35: ligado no principal com o OK do Weslley
  /* 10/12/2026 (Weslley, BCB8218): "Retorno" num card de seguradora/particular abre a lista das peças que vão para um card novo
   * de retorno — peça paga (orçamento da seguradora, complemento autorizado ou já comprada) é COPIADA; peça manual (complemento
   * não autorizado, seguradora sem orçamento, particular) é TRANSFERIDA (sai do card de origem depois que o retorno é criado).
   * 'teste' = só no TESTE; 'todos' = principal (com OK do Weslley). */
  RETORNO_PECAS: 'todos',   // 23/12/2026: ligado no principal com o OK do Weslley
  // 15/12/2026 (Weslley): filtro de peças acima da lista em Pedido, Cotação, Autorizar, Compra, Recebimento e Retirada
  // (situação, tipo, quem paga, busca; no celular abre um painel de baixo). 'teste' = só no TESTE; 'todos' = principal (com OK dele).
  // 16/12/2026 06h42: Weslley deu OK ("Ligar no principal") depois das 3 rodadas de avaliação.
  FILTRO_PECAS: 'todos',
  // 16/12/2026 (Weslley): campo do fornecedor menor na cotação nova, lista suspensa de sugestões na marca e na descrição da peça,
  // linha da peça mais baixa (pedido no computador e no celular). Só aparência. 'teste' = só no TESTE; 'todos' = principal (com OK dele).
  // 16/12/2026 06h43: Weslley deu OK ("Ligar no principal") depois da avaliação independente de design e acessibilidade.
  CAMPOS_PECA: 'todos',
  RETORNO_DIRETO: 'todos',   // 27/11/2026 18h20 — Weslley: "Ligar no principal" (conferido no TESTE no computador, card ZZT9C01; voltar: 'teste')
  /* 27/11/2026 (Weslley): aba Autorizar — o consultor também marca 🚫 Não comprar com motivo ("cliente não autorizou") nas peças
   * que ele autoriza; particular puro com tudo 🚫 e nada comprado é arquivado. 'teste' = só no TESTE; 'todos' = principal
   * (com OK do Weslley + propriedade VD_NC_CONSULTOR=SIM no robô). */
  NC_CONSULTOR: 'todos',   // 27/11/2026 23h37 — Weslley: "Pode" (conferido no TESTE no computador, card TST7N27; voltar: 'teste' + VD_NC_CONSULTOR=NAO)
  CARRO_TOPO: 'todos',   // 27/11/2026 12h35 — Weslley: "pode fazer" (conferido no TESTE no computador e no celular, card ZZT9C01; voltar: 'teste')
  NT_AVISO: 'todos',   // 27/11/2026 12h35 — Weslley: "pode fazer" (conferido no TESTE no computador e no celular, card ZZT9C01 e DEM2A02; voltar: 'teste')
  AJUSTES_FLUXO: 'todos',   // 31/12/2026 — Weslley: "corrigir os 9 graves e o visual do celular" (voltar: 'teste' ou apagar a linha)
  COMPRA_ANTES_AUT: 'todos',   // 25/11/2026 16h31 — Weslley: "pode" (conferido no TESTE no computador, card ZZT9C01; voltar: 'teste' + VD_COMPRA_ANTES_AUT=NAO)
  ENVIAR_DIRETORIA: 'todos',   // 24/11/2026 09h29 — Weslley: "1 ligar" (conferido no TESTE no computador e no celular, card AAZ0E84)
  COMPRA_SEM_NOTA: 'todos',   // 23/12/2026 (Weslley): diretoria autoriza compra sem nota, peça por peça (vdf_compraSemNota). Ligado no principal em 23/12/2026 com OK dele
  DEV_SEM_NF: 'todos',   // 19/11/2026 11h19 — Weslley: "ok habilitar" (conferido no TESTE no computador e no celular, card ZZT9H01; voltar: 'teste')
  CANCELAR_DEVOLUCAO: 'todos',   // 17/11/2026 22h23 — Weslley: "pode aplicar direto no principal" (voltar: 'teste')
  LIBERADO_POR: 'todos',   // 12/11/2026 12h19 — Weslley: "pode ligar já" (voltar: 'teste' + VD_LIBERADO_POR=NAO)
  CHAVE: '0a1a64b229b408a84f2e1d673a3c1da5',
  NOME: 'Pedido de Peça Unity',
  /* true só depois que o Apps Script v23 (rid anti-duplicação no doPost) estiver implantado:
   * libera chamadas em paralelo também nas gravações. */
  SERVIDOR_RID: true,
  /* visual novo (tema "trello") em avaliação: só estes usuários veem; vazio = ninguém */
  TEMA_TRELLO_USUARIOS: []   // 05/10/2026: visual arquivado — ninguém vê o tema; para testar de novo, pôr o usuário aqui
};
