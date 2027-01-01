# Versão 2.0 — pacote da virada (layout, formulário, servidor, manual)

**Início: 07/10/2026 · pedido do Weslley: "quando virarmos, já termos o pacote completo".**
Tudo é montado e testado no quadro **TESTE** (laboratório). O principal só muda no dia da virada (fase 5 do `PROJETO-SERVIDOR.md`).

## O que entra no pacote

| Parte | O que é | Onde está | Situação |
|---|---|---|---|
| **Layout** | visual do verso do card do Trello + revisão celular (texto 16 px, toque 48 px, botão principal fixo no rodapé) — proposta arquivada em 05–06/10 (artefato "Proposta visual do formulário") | tema `tt` em `apps-script/Formulario.html`; ligado para todos quando o formulário abre pelo servidor (`srv=1`, só TESTE) | 1ª etapa (CSS) pronta para publicar |
| **Formulário** | mesmas funções de hoje; no celular o pedido em 3 passos (Carro → Peças → Conferir), tipo da peça em chips grandes, quantidade com + e −, "Tirar foto" do orçamento como botão maior, tela de conferência antes de enviar, status do card no topo | `apps-script/Formulario.html` (fonte única) → `powerup/formulario.html` | a fazer (etapa 2 do layout) |
| **Servidor** | backend do formulário e do robô no Google Cloud (fases 3–4), login Google (3b), e-mail SMTP ligado só na virada | `servidor/` | fase 3a pronta no TESTE; 3b e 4 a fazer |
| **Velocidade** | maior problema do robô de hoje: medir cada ação (`/tarefas/execucoes`), escolher a região mais perto do Trello, guardar em memória o que não muda (quadro, listas, campos, etiquetas, usuário), chamadas em paralelo onde o robô espera à toa | `servidor/` | medição pronta; região e memória a decidir/fazer |
| **Manual** | os 4 guias por função (Consultor/Orçamentista, Comprador/Recebedor, Autorizador, Financeiro) refeitos com as telas novas, em linguagem simples, com foto de cada passo no celular | artefatos "Guia do …" (02/10) | a refazer quando as telas da etapa 2 fecharem |

## Ordem de trabalho

1. **Layout etapa 1 (CSS)** — visual novo + celular no TESTE. Equipe usa e aponta o que estranhar.
2. **Velocidade** — medir em São Paulo × EUA; mudar de região se ganhar; memória para o que não muda.
3. **Fase 3b** — login Google no formulário (precisa de cliques do Weslley no Google Cloud).
4. **Layout etapa 2** — pedido em 3 passos no celular, conferência, status no topo.
5. **Fase 4** — robô por webhook no TESTE, uma semana comparando com o Apps Script.
6. **Manual** — guias novos com as telas finais.
7. **Ensaio da virada** — lista de verificação, plano de volta (Apps Script em reserva), e-mail SMTP, token da conta do robô.

## Estrutura (08/10/2026 — aprovado pelo Weslley: "Sim")

Problema: os dados de um pedido moram em 4 lugares (texto da descrição, aba TRAVA, checklists, propriedades do robô), o
mesmo código existe em 3 cópias (robô no Google, cópia no servidor, formulário em 2 versões), o formulário conversa no
formato do Google ("função + dados") e duas sessões mexem no mesmo projeto ao mesmo tempo.

1. **O banco vira o dono dos dados; o Trello vira vitrine.** Tabelas de pedido, peça, cotação, autorização, compra,
   recebimento, fornecimento e histórico. Sem risco: (a) o servidor grava em paralelo (retrato a cada ação no card) e
   compara uma semana; (b) o formulário passa a LER do banco; (c) etapa por etapa passa a GRAVAR no banco, e o servidor
   escreve a descrição/checklists do Trello a partir dele. Fim da TRAVA, da vitrine × completa e da leitura do texto.
   → **(a) começou 08/10:** tabela `pedido_retrato` + `pedido_historico` (migração 007), retrato a cada ação no card do
   TESTE (webhook) e em lote por `/tarefas/retratar`; resumo em `/tarefas/pedidos`; peças em linhas na view `v_peca`.
2. **Regras escritas uma vez** (leitores, dias úteis, permissões, montagem da descrição) num núcleo com testes dos PDFs
   reais, usado pelo servidor e — enquanto existir — gerado para o Apps Script.
3. **Formulário servido pelo próprio servidor**, API com rotas claras (abrir card, lançar cotação…), **login Google** com
   papéis no banco (consultor, comprador, autorizador, financeiro, diretoria, por unidade), registro de quem fez o quê,
   conta própria do robô no Trello. Junta a fase 3b e as ideias "cara de aplicativo".
4. **Regras de trabalho:** uma sessão no sistema atual (Apps Script/principal), outra na 2.0 (servidor/TESTE);
   `docs/SESSOES.md` diz quem mexe em quê; principal só com testes passando e confirmação do Weslley.
5. **Segurança e acompanhamento:** painel de saúde (`/painel`, feito 08/10), cópia diária do banco (a fazer),
   documentação num lugar só (`docs/README.md`, feito 08/10).

Região (decidido na proposta de 08/10): fica **São Paulo** — com o banco dono dos dados, o que importa é servidor e banco
juntos; as gravações no Trello passam a ser em segundo plano. Sonda us-east4 pode ser apagada.

## Ideias guardadas para depois — "cara de aplicativo" (Weslley 07/10: boas, não perder)

1. **Ícone na tela inicial do celular** (app instalável, abre em tela cheia sem navegador e sem passar pelo Trello).
2. **Tela inicial = lista de cards** do nosso banco (placa grande, situação colorida, o que falta), filtros "Para cotar / Para autorizar / Para comprar / Chegando" e lupa por placa.
3. **Barra de botões fixa embaixo**: 🏠 Início · ➕ Pedido · 💰 Cotar · 📦 Chegou.
4. **Avisos no celular** ("peça do ARW5715 chegou", "3 cotações esperando você") que abrem direto no card (depende do item 1; no iPhone cada pessoa aceita).
5. **Ler pela câmera** o código de barras da nota/etiqueta na chegada para marcar o que chegou.

Feitas em 07/10 (celular, TESTE): teclado certo em cada campo, cotação nova num painel que sobe de baixo, faixa verde "Salvo ✓" com vibração, rascunho automático do pedido novo (oferece "Continuar de onde parou").

## Medição de velocidade (07/10/2026, sonda em us-east4)

| Daqui até… | São Paulo (hoje) | EUA, Virgínia (us-east4) |
|---|---|---|
| Trello (1 consulta) | ~190 ms | ~80 ms |
| Banco Neon (São Paulo) | ~5 ms | ~118 ms |

Uma ação típica do formulário faz ~17 consultas ao Trello e ~12 ao banco: São Paulo ≈ 3,3 s; EUA com banco em SP ≈ 2,8 s
(quase nada); **EUA com o banco também nos EUA ≈ 1,4 s (2,3× mais rápido)**. Junto vai a memória do que quase não muda
(publicada 07/10: tira ~4 das 17 consultas). Mudar exige banco novo no Neon nos EUA (cópia do atual) e trocar o segredo
DATABASE_URL — decisão do Weslley (dados passam a ficar nos EUA, como já ficam no Trello). **Adiada para 08/10/2026** (pedido dele); a sonda `compra-peca-sonda` (us-east4) fica parada até lá, sem custo.

## Decisões registradas

- 07/10/2026 — **direção do projeto (Weslley):** o Trello será aposentado; até lá vira só visualização do fluxo. Todo o trabalho da equipe passa a ser feito pelo nosso sistema (formulário/telas) e pelas automações — o servidor e o banco podem (e devem) concentrar cada vez mais coisa.
- 07/10/2026 — layout no celular (TESTE): aplicadas as 8 ideias — topo fixo com placa e etapa, pedido em 3 passos (Carro → Peças → Conferir), peça como cartão fechado, ajuda escondida em "❔ Ajuda", só a aba da etapa (outras em "⋯ Outras etapas"), botão grande de foto/PDF, quantidade com − e +, totais recolhidos, conferência antes de enviar e "👉 o que acontece agora" no fim. Só em tela até 640 px e só com `srv=1`.

- 09/10/2026 — **duas interfaces (Weslley):** celular (até 640 px) em 3 passos; computador no modelo R7 da proposta visual — página única com seções em cartões, coluna lateral com resumo do card, etapas, o que falta e Enviar; tela do comprador com todas as abas à vista. Só no TESTE (`srv=1`). Barra extra do Power-Up tirada no TESTE (um título e um Fechar).
- 13/10/2026 — **tela de pedido no computador (TESTE):** barra de cima numa faixa só (placa com cara de placa, situação, quem paga, Pedido novo, Detalhes, Ajuda); anexos e "Já está no card"; dados do carro em 3 linhas com obrigatórios verde/rosado; peças com faixa verde (orçamento) / amarela (à mão); lateral com resumo, etapas e o que falta; Enviar dizendo o que falta. Pedido Particular em card de seguradora pode ir com a parte da seguradora incompleta — só no TESTE; o principal segura a regra antiga.
- 14/10/2026 — **revisão da tela de pedido (TESTE):** análise de outro modelo (A01–A11) e modelo novo aplicados; 4 rodadas de avaliação independente (acabamento 9,7; acessibilidade WCAG 2.2 AA 10, axe sem violações; QA sem defeitos). Correção do valor digitado (A01) liberada também para o principal: mesma regra do servidor, ".5" = 0,50, valor inválido ou negativo segura o envio. Ponto de volta: `62f4c7e`. Decisões que não mudam sem o Weslley: Drive, pasta `Versão 2.0`, `LAYOUT-2.0-TELA-DE-PEDIDO.md`.
- 14/10/2026 — **telas do comprador no computador (TESTE):** Cotação, Autorizar, Compra, Recebimento, Retirada e Fornecimento com as mesmas diretrizes da tela de pedido (Weslley: "acredito que agora está bom nosso projeto, consegue replicar…"). Barra única, abas, peças com faixa de situação, cotações em tabela e coluna lateral com resumo, o que falta e o botão principal. Avaliação independente em rodadas (design, acessibilidade, QA); os envios são idênticos aos da tela clássica (`?v2=0`).
- 14/10/2026 — **interface pelo aparelho (Weslley: "use a requisição de aparelho para saber qual interface usar"):** celular e tablet (Android, iPhone, iPad, toque como entrada principal) abrem a interface de celular. Computador abre a de computador mesmo com zoom alto ou janela estreita, e ela se ajusta até 320 px (400%). Antes a escolha era pela largura (até 640 px = celular), e um notebook com zoom de ~200% caía no celular. Tablet ganhou os alvos de toque do celular. O celular ficou igual, pixel a pixel. Próximo passo pedido por ele: alinhar a interface de celular/app às mesmas diretrizes.
- 15/10/2026 — **telas do comprador concluídas (TESTE):** 9 rodadas de avaliação; na 9ª, design 9,6 (comprador) / 9,6 (pedido, inclusive zoom alto) e acessibilidade 9,8 / 9,6 — "sem defeitos relevantes" (QA até a 7ª rodada). Tabela de cotações em 2 andares, balão de confirmação preso ao botão, peça compacta no pedido com a lista de 541–700 px, tipo e marca em linhas próprias só quando a marca não cabe, "+ Adicionar peça" com foco e aviso. Acabamentos finais em `02fdb46`. Documentos e prints no Drive: `Versão 2.0/LAYOUT-2.0-TELAS-DO-COMPRADOR.md`, `AVALIACOES-2026-10-15.md`, `Prints telas do comprador 15-10 (02fdb46)`.
- 15/10/2026 — **base da API do Cilia ligada ao robô (`apps-script/CiliaApi.gs`):** PDF oficial da versão autorizada anexado no card e peças da API no lugar do OCR — testado no TESTE; no principal só com o OK do Weslley (`CL_LIGADO=SIM`), junto com a atualização das rotinas da madrugada.
- 07/10/2026 — falha achada no robô pode ser corrigida no robô principal e replicada no servidor (Weslley). Primeira: cor "CHASSI" (regra da cor).
- 07/10/2026 — e-mail pelo servidor só liga na virada.
- 07/10/2026 — velocidade é prioridade: otimizar no servidor assim que for viável.

## Auditoria das regras no TESTE 2.0 (09/10/2026)

Corrigido (3450318, ad304bd): avisos de regra voltaram a aparecer sempre (card já autorizado → peça nova volta para EM COTAÇÃO;
cotação devolvida e motivo; sem nº de ordem; obs. do pedido; peça já autorizada; quem autoriza; tipos pedidos); ajustes de layout
do computador valem só para as peças do pedido (Autorizar/Compra/Recebimento/Fornecimento voltaram a mostrar opções, rótulos e
botões de arquivo); Peça/Pneu de volta; "o que falta" (coluna lateral, cor da peça, passos do celular) vem da conferência do
próprio formulário (`coletar()`); mensagem final certa quando o card vai para FALTA DADOS; servidor com 1 instância.

Em aberto:
1. **Robô de ciclo não roda no TESTE** (fase 4): travas de descrição/checklist/coluna, prazos e etiquetas (ATRASADO, PARADO, SLA),
   arquivamento por "faturado", recriação de card excluído e leitura de anexo subido à mão — no TESTE nada disso acontece hoje.
2. Propriedades do script no servidor nascem vazias (compradores, autorizadores, financeiro, dias úteis extras usam o padrão do código) —
   copiar as reais do Apps Script.
3. Planilha (FORNECEDORES/TRAVA/EVENTOS) copiada uma vez; depois diverge do principal (aceitável no laboratório).
4. Rascunho do celular não guarda "não comprar"/motivo, complemento e valor do orçamento.
5. Dicas menores escondidas no 2.0 (erro de envio da capa, nomes dos arquivos enviados, explicação Salvar parcial/Enviar/Devolver).

- **10/11/2026 — Autorizar: peça não cotada ganha 🚫 Não comprar.** BBQ3D35 Retorno ficou preso em PENDENTE AUTORIZAR: o robô pedia
  "autorizar ou marcar 🚫 pela aba Autorizar", mas a camada 2.0 escondia o chip nas peças não cotadas (avaliação 19/10) e o chip só
  existia para a diretoria. Agora toda peça não cotada mostra "🚫 Não comprar · não cotada: <motivo do comprador>" com o motivo já
  preenchido; quem decide (consultor ou diretoria) confirma e envia — o servidor já aceitava a marca de qualquer um.
- **11/11/2026 — Comprador vê o aviso de quem autorizou.** ATV4G70 F350 Tokio: a observação geral da autorização ("comprar pelo CNPJ
  da WEV para refaturamento…") só ia para o comentário do card. Agora aparece em destaque — faixa amarela com barra vermelha,
  "⚠️ Aviso de quem autorizou — leia antes de comprar" — no topo das abas do comprador (computador e celular) e repetida dentro do
  balão "Registrar a compra de N peças?". Dado novo do servidor: `CARD.obsAutorizacao` (todas as autorizações valendo; devolução
  para cotação apaga). Só exibição; envios iguais. Direto no principal com OK do Weslley. 10h57 (Weslley: "vale também para outras
  obs gerais, do atendente ou autorização"): a observação geral do **pedido** (campo "Observações" do consultor, `CARD.obs` — o
  comprador também não via, só o 📝 na descrição) entra na mesma faixa, rotulada "Observação do pedido · quem pediu"; a de quem
  autorizou vem rotulada "Quem autorizou · nome · data". A da devolução segue no aviso próprio "↩️ Cotação devolvida".
- 15/12/2026 — **filtro de peças** (todas as abas com lista de peça, chave `FILTRO_PECAS`): peça filtrada não usa `display:none` — fica fora do fluxo e invisível com estilo na própria peça (`visibility`/`clip-path`, `!important`), para o `offsetParent` das conferências da 2.0 e o "o que falta" seguirem contando todas. Pular para peça escondida, coluna lateral, "marcar todas" e todo envio limpam o filtro; botão de envio com peça escondida pergunta antes (balão `alertdialog`). 16/12: o modo **Organizar** agrupa só com `order` de CSS na lista (`display:flex` coluna) — ordem real, numeração e envio iguais; o teclado segue a ordem real. O balão do envio é checado antes da regra da coluna lateral, porque no computador o Enviar pedido mora na coluna. 16/12 (05h30) — avaliações independentes: design 6,5 e acessibilidade 8 (de 10). Corrigido: ações em massa somem com peça escondida; barra mais baixa e na ordem do DOM (= Tab); bordas da busca/botões `#8590a2` (3:1, como `--borda-input`); aria-label sem emoji; painel do celular com X, alça, busca no alto e `role=status` próprio; fundo `inert` com painel ou balão aberto. Aceito: no Organizar a ordem do teclado/leitor segue a ordem real (os títulos são só visuais) — mover as peças no DOM arriscaria a ordem do envio.
- 16/12/2026 — **filtro de peças, avaliações independentes:** 1ª rodada design 6,5 / acessibilidade 8; 2ª 7,5 / 7 (foco perdido no "Limpar filtro"); 3ª 8 / 8,5. Correções finais: aviso falado lê o estado da aba certa, ✓ sem leitura em voz (`content: "✓" / ""`), borda azul só quando esconde peça, Esc na busca do painel do celular limpa antes de fechar. Aceito: no Organizar a leitura segue a ordem original; barra alta em 320 px.
- 16/12/2026 — **teste completo no quadro principal** (cards de teste ZZT9P16 e ZZT9P99, arquivados): filtro, Organizar e campos da peça em todas as abas, computador e celular. Correções: barra fica à vista ao trocar Filtrar/Organizar em lista curta (`FICA`/`SIG` por painel, porque a barra é refeita a cada desenho); no Organizar os títulos dos grupos ficam só para os olhos e cada peça ganha `aria-description` "Grupo X"; "Limpar filtro" com nome completo; campos da cotação em 560–779 px em grade de 4 colunas; Corrigir da Autorizar na linha do título; dica da placa quebra linha no cabeçalho do pedido. Notas finais: design 8,5/8, acessibilidade 8,5/9.
- 31/12/2026 — **ajustes do fluxo** (chave `AJUSTES_FLUXO`, classe `v2af`; bloco no fim de `Formulario.html`). Weslley: "corrigir os 9 graves e o visual do celular".
  1) Cotação no celular guarda rascunho no próprio aparelho por 3 dias (`localStorage` `v2_rasc_cot_<card>`, apagado ao salvar) e oferece Continuar / Descartar; sair da página com algo não salvo pergunta.
  2) Enviar uma aba com outra não salva abre o balão "Falta salvar: X"; a aba não salva ganha ponto vermelho. 3) Remover peça do pedido pergunta também no celular.
  4) Enviar autorização mostra nº de peças, total e as escolhas fora do menor preço antes de gravar. 5) Card ENCERRADO com compra sem nota indicada: a tela final e a lateral dizem quantas faltam.
  6) Fornecimento atrasado fica vermelho e sem prazo (ou EM COTAÇÃO / BO) amarelo; a lateral conta os dois. 7) Lista de erros da Cotação com número e nome da peça, clicável.
  8) Botão de enviar preso no rodapé em Cotação, Autorizar e Compra no celular. 9) "Não comprar" sem motivo diz qual peça, leva ao campo e o pinta.
  Visual do comprador no celular: ícones de traço, cartão da peça com cor por situação, cotação em uma linha com Editar / Tirar, "Comprar de" em lista, rótulos com maiúscula. Só tela: envios e robô iguais.
  Depois das avaliações independentes: o balão "Falta salvar" também oferece **Salvar as duas** (Fornecimento, Recebimento e Retirada; se faltar algo numa aba, a fila para nela sem perder nada); nota marcada e não salva conta como aba pendente; no celular o rodapé vira "Salvar notas" quando só há nota marcada; rascunho antigo não é apagado ao salvar outra cotação; tirar cotação pergunta; compra fora da autorização pede o motivo antes do balão, que mostra o total; devolução no celular usa balão próprio (era a caixa do navegador); folha da cotação abre com o cursor no fornecedor e o Pronto fica preso embaixo.
  Última rodada: envios que recarregam o card (prazo, compra cancelada, corrigir a peça, coleta, NF de devolução) avisam o que ainda não foi salvo; recebimento avisa da peça para coleta digitada e não registrada; frete por fornecedor entra no rascunho; rodapé da Compra no celular não quebra com o prazo aberto; no Autorizar do celular o teclado segue a ordem da tela. Salvar parcial da Compra avisa que a "cotação indisponível" preenchida só vai no Enviar compra.
  Completado no mesmo dia (Weslley: "tudo" = as duas telas e o robô), computador e celular: **rascunho do Pedido por placa** (`localStorage` `v2_rascunhos_pedido`, até 8, 3 dias; continuar um guarda o que já foi digitado; Descartar pergunta; enviar apaga só os da mesma placa); **prazo / previsão** com outra alteração na tela grava só o prazo e não recarrega (`V2_PREV_LOCAL`); **"não autorizar" lembrado** (`CARD.autRecusadas`, `p.recusas`; vale até mudar a cotação da peça ou devolver); a lateral do computador segura a altura do "o que falta" e a linha "Falta…" guarda o lugar enquanto se digita. Pedido no celular: vermelho só depois de tocar ou tentar seguir, ícones de traço, "Ex.:" nos exemplos, conferência sem linha em branco, botões e cartões no mesmo desenho do comprador.
  **Robô:** seguradora YOUSE reconhecida e "Jardim Porto Alegre" / cidade "Porto …" não vira PORTO (MME1B45); observação, motivo de não cotar e "(prazo alterado)" iguais não repetem a linha; limpeza de memória inclui `VDF_AUT_NAO_`. Testes: `servidor/test/ajustesRobo3112.test.ts`.
  **Retirar autorização** (as duas telas): marcar "Não autorizar" em peça já autorizada avisa na peça e, no balão, lista o que sai e quanto continua autorizado; o robô tira a linha AUTORIZADO, grava `NÃO AUTORIZADA:` e comenta "➖ Retirou a autorização". Peça já comprada não entra.
  **Voltar a comprar**: peça em "não comprar" volta pela aba Autorizar, com confirmação, e precisa de nova autorização. **Salvar parcial da Compra** com as peças só pré-marcadas pergunta antes (`V2_PRE_PARCIAL`), em vez de dizer que falta fornecedor.
  Visual: cartões da Cotação, Autorizar, Compra e Recebimento no celular com o nome alinhado ao lado do número, fornecedor e preço na linha de baixo e sem traço solto; "Excluir" do pedido no computador só com contorno.
  **Robô:** campo vazio no cabeçalho (`ANO:` sem valor) não pega mais a linha de baixo (o ano virava `CHASSI: …`).
  **2ª rodada de avaliação (31/12, 20 achados, todos corrigidos):**
  Robô: "Enviar autorização" só com "não comprar" ou complemento agora também envia o que já estava salvo como parcial e move o card; resposta e comentário trazem o total do card, não só o do último envio.
  Computador: abrir card existente tira da tela a pergunta da placa e os rascunhos (Continuar gravava dados de outro carro no card); Salvar parcial da autorização mostra nº de peças e total; só nota marcada = botão "Salvar notas"; "Alterações não salvas" some depois de salvar a nota; peça em "não autorizar" sem faixa verde; prazo só aceita inteiro de 0 para cima, com o erro no campo; o quadro do prazo rola para a vista.
  Celular: Compra parcial registra a peça que ficou marcada quando as outras foram para "ainda não comprar"; rodapé da Compra com prazo aberto não passa da largura; lista longa de erros não empurra o rodapé para fora da tela; peça em branco lista de uma vez código, descrição e tipo, com link, e a lista diminui ao preencher; Retirada e "Peças já recebidas" no desenho novo; foco visível no botão de foto.
  As duas: tela final diz o nome da peça em "não comprar" / complemento; peça retirada contada uma vez só; Ano sem asterisco no particular e no retorno.
  **3ª rodada de avaliação (31/12, 27 achados: 13 no computador e 14 no celular):**
  Robô: peça recusada na autorização não conta mais como "sem decisão" (linha própria "Não autorizada(s) agora"); `vdf_salvar` devolve `faltasCard`, o que ainda falta no card; textos sem asteriscos.
  As duas telas: quantidade 0 ou negativa segura também o Salvar parcial; a tela final do pedido parcial lista o que falta e leva a "Completar o pedido"; pedido parcial já completo mostra EM COTAÇÃO (antes dizia FALTA DADOS); compra parcial mostra o que fica de fora e oferece conferir todas juntas; kit conta como alteração não salva; salvar um card só apaga o rascunho da placa cujas peças já estão nele; previsão antiga não aparece em peça "em cotação, ainda sem prazo".
  Computador: contagem e valor da lateral falam das mesmas peças, com "N a confirmar"; passo "Notas das compras" só fecha com todas as notas; Fornecimento sem mudança diz "Nada a salvar nesta aba"; "Anexar" com o nome da peça; o foco volta ao botão do kit.
  Celular: "Salvar parcial" nos passos 1 e 2 do Pedido; lista de erros clicável, com todos os campos de uma vez e em vermelho, inclusive na recusa do servidor; Conferir separa seguradora e cliente, e o particular não trava pela parte da seguradora; Enviar compra com peça sem fornecedor oferece Salvar parcial; cotação sem prazo fica amarela; o kit entra no rascunho; a faixa de notas só cobra compra que já chegou.
  **4ª rodada (31/12, depois do teste no quadro real e de três reavaliações: computador, celular e robô):**
  Robô: observação do pedido que começa com `PEÇA:`, `COR:`, `PLACA:`, `ORDEM:`, `MODELO:` ou `TIPO:` não some mais do card; `vdf_autorizar` devolve `nadaNovo` e `naoAutorizadas` (nomes); compra parcial fora da autorização também comenta no card; devolução e retirada conferem o item antes de gravar.
  As duas telas: a tela final diz o nome da peça não autorizada, sem compra ou indisponível, e "todas compradas" só aparece quando é verdade; cotação sem prazo fica amarela e pergunta antes de salvar; Salvar parcial da compra com cotação indisponível aberta oferece "Enviar junto"; peça para coleta digitada oferece "Salvar as duas"; data de chegada no futuro é barrada antes do envio; a confirmação do navegador não aparece mais na devolução, e o balão diz a peça; nota com várias peças do mesmo fornecedor tem "Marcar as N de FORNECEDOR"; quadro de notas só fica vermelho para compra que já chegou; card com tudo recebido abre no Recebimento ou na Retirada; o próximo passo fala com quem está na tela.
  Computador: quadro vermelho do pedido leva ao campo e cada linha sai quando é corrigida; "Alterações não salvas" só com alteração de verdade; descartar a alteração não envia a compra junto; o balão do kit cabe em 800 px de altura e avisa quando o tipo não é o pedido.
  Celular: os passos do alto são atalhos; o PDF do orçamento só é cobrado no Enviar; o parcial cobra só a placa e a tela final lista tudo o que falta.
  **5ª passada (31/12, três reavaliações independentes da 4ª rodada):**
  Robô: peça já comprada não volta para AUTORIZADO COMPRA; recusa acompanha a descrição corrigida; pedido só com peça comprada e recusada não fica preso; comentário igual ao anterior não se repete; repetir só a observação não encerra a devolução.
  As duas telas: kit ou cotação nova da indisponível sem prazo pergunta antes, e quem autoriza lê "sem prazo" (era "0 dias úteis"); peça que voltou da compra diz "Voltou da compra"; a devolução avisa que as notas marcadas já foram salvas; Fornecimento não mostra data velha em peça sem prazo.
  Computador: Tab passa pelo prazo da cotação; Salvar parcial não pinta de vermelho a peça ainda não cotada; o erro da placa sai ao corrigir; "Alterar prazo autorizado" já põe o cursor no campo.
  Celular: Conferir lista o que falta e leva ao primeiro item; selos "Fora do pedido" e "Sem prazo"; aviso rápido amarelo quando algo ficou de fora.
  **6ª passada (31/12, cinco pontos que a avaliação deixou em aberto; computador e celular):** prazo acima de 90 dias úteis na cotação, no kit, na cotação nova da indisponível e na compra pergunta antes ("Prazo de 1.200 dias úteis. Está certo?" · Corrigir / Está certo, salvar), sem barrar; a "Menor cotação" não soma mais parte de kit com avulsa (robô, `vd_menorCotacaoPorPeca_`); no quadro "Kit ou avulsas?" as avulsas dizem "até 5 dias úteis · 1 sem prazo" ("sem prazo" só quando nenhuma tem); o balão da compra diz, por peça indisponível, "volta para autorização, com a cotação nova" ou "volta para cotação"; o aviso rápido (verde ou amarelo) aparece abaixo da barra do topo e não cobre mais a placa. Testes: `servidor/test/ajustesPequenos3112d.test.ts`. Na 3ª rodada da revisão (31/12): com uma peça de kit marcada indisponível e outra do mesmo kit marcada para comprar, o envio da compra abre o balão "Kit … : o kit só se compra inteiro" (marcar todas como indisponíveis ou cancelar) — a regra é do servidor, a tela só evita o envio que ele recusaria; e cotação única que é linha de kit não ganha o selo "💲 menor preço". Testes: `servidor/test/fluxosPendentes3112.test.ts`.
  Depois da reavaliação da 6ª passada: kit que perdeu uma peça (indisponível ou fora do pedido) não entra na "Menor cotação"; o robô devolve `totais.menor` (por peça: valor e kit) e a tela usa essa conta no selo "menor preço" e no "Fora do menor preço" do balão da autorização (kit escolhido é comparado inteiro com as avulsas); o aviso rápido só muda de lugar no celular (piso 12 px, teto 40% da janela), não segura o toque e no computador voltou para a direita; indisponível com cotação nova junto de outra sem diz "cotação nova guardada; vai para autorização depois de cotar a outra"; "alterar prazo autorizado" também pergunta acima de 90 dias úteis; no kit, Enter repetido em menos de 400 ms não confirma; avulsas dizem "até 5 dias úteis · 1 peça sem prazo".
  Depois da conferência em navegador real: clicar no quadro "Kit ou avulsas?" não dá mais erro de JS (rádio fora de `.item`); o quadro da cotação de kit não passa da janela (corpo com rolagem, botões sempre à vista, nos dois aparelhos); prazo do kit com ponto de milhar ("1.200 dias úteis"); o aviso rápido do celular entra só com opacidade, sem passar por cima da placa; o balão "o kit só se compra inteiro" abre com o foco no Cancelar.
  Acabamentos depois da 2ª conferência no ar: no celular o rodapé com três botões quebra o texto em duas linhas e a fileira de abas fica mais justa, com sombra na borda direita quando há aba escondida; no computador o botão principal da lateral não sobe mais quando o trecho de cima encolhe; prazo de 4 dígitos com ponto de milhar também nas linhas de cotação já salvas.
  Depois da 3ª conferência no ar: a lateral do computador nasce com folga e os botões ficam no pé dela, com o lugar de "Alterações não salvas" guardado (o botão principal não muda de lugar ao marcar um rádio; antes a lateral entrava no modo apertado e ele subia); na Compra, peça de kit marcada para comprar com a outra em "ainda não comprar" avisa antes ("Compre as duas juntas ou deixe as duas para depois."); sombra também na borda esquerda da fileira de abas do celular; previsão em outro ano aparece com o ano ("Previsão 04/02/2027").
  Depois da 4ª conferência no ar: a altura da lateral é medida do topo real dela (o pé fica 12 px acima do pé da janela; passava 34 px); no Salvar parcial o aviso do kit pela metade vem antes da pergunta das pré-marcadas; a linha "Comprado de … previsão" do computador também ganha o ano.
  Particular é um card por O.S.: o aviso de card existente no envio diz, por card, "outra O.S. (nº N)" ou "mesmo serviço: atualize este card"; a busca da placa mostra "O.S. N" ao lado do card e, em pedido particular de outra ordem, "Este pedido é de outra O.S.: será um card novo.".
- **Teste no real, 31/12**: a aba Recebimento pedia nota para compra da "WEV"; agora a tela e o robô seguem a mesma regra (WEV, WEV ESTOQUE e ESTOQUE dispensam).
