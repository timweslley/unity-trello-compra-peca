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
