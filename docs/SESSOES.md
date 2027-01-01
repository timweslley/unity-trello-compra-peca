# Quem está mexendo em quê (sessões do Claude)

Duas sessões trabalham neste repositório. **Ler no começo e atualizar no fim de cada sessão.** Antes de mexer em área
da outra, deixar um recado aqui e no commit.

| Área | Dona | Arquivos | Observação |
|---|---|---|---|
| Sistema atual (quadro principal, robô Apps Script, formulário do principal) | sessão "principal" (`session_01Ai6vA1XhngqNJoRAtdQEHG`) | `apps-script/**`, `powerup/config.js`, `tools/**` | publicar no principal só com testes passando e confirmação do Weslley |
| Versão 2.0 (servidor, banco, quadro TESTE, visual do celular `srv=1`) | sessão "servidor" (`session_01Y4tyLcET1od5jWa86cF21v`) | `servidor/**`, `.github/workflows/servidor.yml`, `docs/PROJETO-SERVIDOR.md`, `docs/VERSAO-2.0.md`, bloco "VERSÃO 2.0 — CELULAR" no fim de `apps-script/Formulario.html` | o servidor recopia `apps-script/` sozinho a cada publicação |
| Módulo Cilia (API oficial, 1 rodada/dia → schema `cilia` + PDFs no Drive) | sessão "rotina Unity" (`session_01V3UsjLPFDHbDqsEXaHXecZ`) | `cilia/**`, `.github/workflows/cilia.yml` | não toca `servidor/`; usa o mesmo projeto GCP, a conta `compra-peca-run` e o mesmo Postgres em schema próprio `cilia` |
| Orçamentos dos portais (HDI, SOMA) para o robô — tradutores no PC | sessão "servidor" (`session_01Y4tyLcET1od5jWa86cF21v`) | `portais/**` | base na pasta `Rotina Unity/Orçamentos/HDI` (e `…/SOMA`) do Drive; o robô lê pelo `CiliaApi.gs` (`CL_BASES`) |
| Leitura do principal pelo servidor | combinada | `tools/estatico_chamar.js` (cliente) × `servidor/src/index.ts` `/api?quadro=principal` | ver `docs/LEITURA-PELO-SERVIDOR.md` |

## Em andamento
- 30/12 — **sessão "principal"** (Weslley, AYT6G99, O.S. 3395: "não consigo comprar parcial neste carro"; escolheu mudar a regra): peça com
  autorização enviada é comprada com o card em EM COTAÇÃO, que fica na coluna até o resto ser cotado (`vdf_salvarCompra`, `vdf_autsEnviadas_`,
  `compraEmCotacao` na tela). Testes em `servidor/test/compraEmCotacao.test.ts`.
- 23/12 — **sessão "principal"** (SEB0J49): gravação da memória do robô que falhou e é refeita não passa mais por cima de gravação mais nova da
  mesma chave (`servidor/src/gas/propsPendentes.ts`). Teste em `servidor/test/propsPendentes.test.ts`.
- 23/12 — **sessão "principal"** (Weslley: a leitura do servidor mostrava "nenhuma nota ligada à peça" mesmo havendo): a leitura do principal passa
  a usar a memória completa do robô, a mesma das gravações; sem ela, dá erro e a tela vai ao Google (`servidor/src/gas/leituraProps.ts`). Teste em `servidor/test/leituraProps.test.ts`.
- 23/12 — **sessão "principal"**: compra sem nota (EDSON sempre; demais pela diretoria), ligação nota ↔ peça que acompanha a troca do anexo
  e aba ESTADO com conferência antes de apagar as Propriedades (OK do Weslley em 23/12 para ligar os botões, `COMPRA_SEM_NOTA: 'todos'`, e a aba no principal: aba criada na planilha e `est_ligado_` com padrão SIM; `EST_ABA = NAO` desliga). Testes: `compraSemNota.test.ts`,
  `estadoAba.test.ts`.
- 23/12 — **sessão "principal"** (Weslley: "retorno é sempre a oficina que paga"): RETORNO de carro de concessionária deixa de virar
  FORNECIMENTO (`vd_nomeCss_`, `vdf_salvar`, `ehCss`). `RETORNO_PECAS` ligado no principal (`'todos'`), com o OK dele. Testes em `servidor/test/retornoConcessionaria.test.ts`.
- 23/12 — **sessão "principal"** (Weslley: "ja resolve tudo agora no almoço"): peças para o retorno — a transferência passou da tela para o
  servidor (`apps-script/Retorno.gs`), depois que a avaliação independente achou perda de peça e de dado; e, no celular, marcar Retorno num card
  aberto agora avisa. `RETORNO_PECAS` continua `'teste'`. Testes em `servidor/test/retornoPecas.test.ts`.
- 23/12 — **sessão "principal"** (Weslley: "Pode"): formulário, 5º grupo — comentário recusado pelo Trello é tentado de novo e avisado na tela final
  (num ponto só: `vd_api_` + `doPost`), e peça que outra pessoa já tirou do card não deixa registro em dobro nem manda repetir. Testes em
  `servidor/test/revisaoFormulario5.test.ts`.
- 23/12 — **sessão "principal"** (Weslley: "Pode testar"): formulário, 4º grupo da revisão — chegada, local, retirada, devolução e ✔ da NF de
  devolução que o Trello recusa agora aparecem na tela e no comentário (antes só no log), e o que não gravou não é dado como feito. Regra em
  `ESPECIFICACAO-SISTEMA.md`; testes em `servidor/test/revisaoFormulario4.test.ts`.
- 16/10 18h40 — **sessão "servidor"** (Weslley 17h21: "siga com alinhamento celular… usar gpt e gemini"): formulário 2.0 no
  **celular** (só `srv=1`, TESTE) alinhado ao computador — barra de cima numa linha com menu ⋯, avisos e resumo em Detalhes,
  tipo do pedido curto, placa só leitura na edição, leitura de anexo recolhida, abas numa faixa, rodapé numa linha, recebimento
  que abre ao marcar Chegou (commits `f9ce077` e `97b6859`; avaliação do GPT e do Gemini em 2 rodadas). Proposta do sistema
  próprio no Google (sem Trello) escrita pelo Fable e publicada como documento para o Weslley decidir — nada construído.
- 16/10 17h — **sessão "servidor"** (Weslley 16h59, print do ARW5715 no TESTE: "botão excluir tá aparecendo assim"): no formulário
  2.0 (só `srv=1`), a linha de ações da peça da diretoria (Excluir, Comp., Não comprar, Obs., p/ particular) passava por cima do "?"
  e do fim dos tipos. Agora a 2.0 mede cada peça (`acoesCabem`): se não cabe, aperta como no zoom de 125%; se ainda não cabe, os
  botões descem para a linha de baixo. Nada muda na tela clássica do principal.
- 16/10 15h30 — **sessão "servidor"** (Weslley 15h21: "verifica e se for caso pode fazer", placas com 2 cards abertos): **TAN7H81**
  — o card "TAN7H81 CRONOS BRANCO BRADESCO" (25/05, sem O.S. e sem peça) era do mesmo carro e sinistro do card da O.S. 878
  (Mourão): orçamento do Cilia de 02/06, NF FIPAL 180216 e fotos copiados para o da O.S. 878, comentário nos dois e o de 25/05
  arquivado (só quadro; nada no código). **TLH0A28** — não unifiquei: são duas ordens diferentes (O.S. 472, manutenção de maio, e
  O.S. 1001, sinistro SURA de julho); o desempate pela seguradora do `CiliaApi.gs` põe o PDF do Cilia no card SURA.
- 16/10 15h20 — **sessão "servidor"** (OK do Weslley às 15h16 no plano do AYK0H85: "pode seguir"): `CiliaApi.gs` — com 2+ cards
  abertos da placa, desempata pela seguradora no fim do título (só se um card bater) e, sem desempate, tenta de novo por até 3 dias
  (antes desistia na hora; marcas antigas "vários cards" voltam para a fila na próxima leitura da base). No quadro: o card
  "AYK0H85 FIESTA PRATA PARTICULAR" (aberto por engano em 13/10) foi unificado no da O.S. 1891 (checklist PAGAS PARTICULAR +
  comentário) e arquivado; o robô anexa o PDF final da Bradesco (1964521.3) no card da O.S. 1891 na próxima leitura.
- 16/10 12h — **recado da sessão "servidor" para a "principal"** (Weslley 11h16, NPG5429: "verifica se não era peças de
  complemento autorizado pelo orçamentista (antes da aut da seguradora) se for o robô precisa entender isso e não duplicar peça
  já comprada"): mexi no `Complemento.gs` — `cp_conhecidas_` passa a ler também o checklist **COMPLEMENTO** do jeito antigo
  (compra do complementar antes da autorização) e `cp_comparar_` conta como já tem o código que está num checklist de compra
  (PAGAS…, COMPLEMENTO) **antes** do casamento pela descrição (`textosCompra`). Teste no simulador com o caso real.
- 16/10 08h — **sessão "servidor"**: tradutor do SOMA pronto (`portais/pc/soma-base.mjs` + teste com dados inventados), conferido
  com o relatório real de 16/10 (3 peças da oficina e 7 FO, totais iguais aos do relatório). Cópia em `Rotina Unity/ferramentas`; a
  tarefa agendada da madrugada passa a rodar o tradutor depois de guardar o `Websoma_<PLACA>.txt` (alimenta só
  `Orçamentos/SOMA/SOMA-HOJE.json`). **O robô continua sem ler a base do SOMA** (`CLS_LIGADO` padrão NAO) e a rotina segue anexando
  o PDF do SOMA como antes. Nada mudou em `apps-script/`.
- 15/10 18h10 — **recado da sessão "servidor" para a "principal" e a "rotina Unity"** (OK do Weslley às 17h57: "1 liga / 2 unidade"):
  **base HDI LIGADA no principal** (`CL_BASES` HDI `padrao: 'SIM'`; `CLH_LIGADO=NAO` desliga) — a 1ª leitura registra "li a base do HDI"
  e só trata laudo que mudar dali em diante; a rotina da madrugada passa a só alimentar `Orçamentos/HDI/HDI-HOJE.json` (skills salvas
  15h29). **Totais × quantidade ligados no principal** (`vd_totaisPorQtd_` padrão SIM; `VD_TOTAIS_QTD=NAO` desliga). Mexi também na
  parte clássica do `Formulario.html` (só isso): `textoTotais` multiplica pela QTD (`CARD.totaisQtd`, novo em `vdf_carregarCard`) e o
  campo da cotação diz "Valor unitário (R$) · orç. unit." na peça com mais de 1 unidade.
- 15/10 18h — **recado da sessão "servidor" para todas**: a publicação do servidor (workflow "Servidor") ficou **presa das 13h53 às
  17h52** na montagem da imagem (`b6bbdf0`); as publicações seguintes ficaram na fila e foram canceladas uma pela outra. Cancelei a
  presa; `9b80f64` foi publicado no Cloud Run às ~18h com tudo o que entrou em `apps-script/` à tarde (inclusive `bae9763` e `1aa9a56`).
  Quem testou pelo servidor (quadro TESTE ou leitura do principal) entre 13h53 e 18h estava com o código de 13h52. O workflow agora tem
  tempo máximo (30 min na publicação, 15 na imagem — `3fc7a9b`).
- 15/10 16h — **recado da sessão "servidor" para a "principal"**: na aba PAINEL da planilha do robô (atualizada 15/10 07:44), a linha
  "Peças recebidas" (seção 1) aparece como **10600%** — o número (106) ficou com o formato `0%` da linha de baixo ("Recebidas no
  prazo"). O `pn_atualizar()` atual não põe % nessa linha; vale conferir se o formato vem de uma versão antiga ou de regra que o
  `clearFormats()` não limpa. Não mexi no `Painel.gs`.
- 15/10 16h — sessão "servidor": 2ª rodada do GPT e do Gemini nas telas 2.0 (só `srv=1`, quadro TESTE) — linha nova em branco
  neutra, atalho do que falta com zoom alto, "Orç. unit." e total da peça com 2 unidades, "Cancelar", legenda "* obrigatório",
  situação travada na peça recebida (commit 2ff568f). Nada muda na tela clássica do principal.
- 15/10 15h — **recado da sessão "servidor" para a "principal" e a "rotina Unity"** (Weslley 13h52: "a rotina de orçamentos também
  contempla HDI e SOMA, pra fazermos em uma etapa apenas os anexos e lançamentos"): `CiliaApi.gs` passou a tratar **três bases**
  (`CL_BASES`: Cilia, HDI, SOMA) com a mesma fila e as mesmas regras; o Cilia segue igual (testes t1–t3 do simulador), **HDI e SOMA
  desligadas no principal** (`CLH_LIGADO`/`CLS_LIGADO`, padrão NAO). Pasta nova `portais/` (tradutor `hdi-base.mjs` do HTML do portal
  HDI → `Rotina Unity/Orçamentos/HDI/HDI-HOJE.json`; cópia em `Rotina Unity/ferramentas`). `Anexos.gs`: com a base HDI ligada, o batismo guarda
  "laudo <v>" do PDF da rotina. Versão esperando o card nascer: tenta a cada 15 min (antes, a cada ciclo). Teste HDI no TESTE
  (`CL.TESTE_V='3'`) roda sozinho quando achar a base.
- 15/10 15h — **recado da sessão "servidor" para a "rotina Unity"** (Weslley: "colocar Cilia dentro da mesma pasta, vamos organizar
  melhor nossas pastas"): a pasta `Rotina Unity/Cilia` (compartilhada com sistema@) foi **renomeada para `Rotina Unity/Orçamentos`**, com
  as subpastas `Cilia` (o conteúdo de antes — mesmos arquivos, mesmos ids no Drive), `HDI` e `SOMA`. Mudei `cilia/pc/rodar.ps1`,
  `instalar.ps1`, o comentário do `sincronizar-pc.mjs` e o `cilia/README.md`; no PC, `%USERPROFILE%\UnityCilia\rodar.ps1` já aponta
  para a pasta nova (cópia do anterior em `rodar.ps1.antes-15-10`). O "ç" vai como `[char]0x00E7` (o PowerShell 5 lê .ps1 sem BOM
  como ANSI).
- 15/10 14h — **`CiliaApi.gs` LIGADO no principal** (OK do Weslley: "podemos seguir com 1"): `CL.LIGADO_PADRAO = 'SIM'`; sinistro HDI não recebe PDF do Cilia; card em ENTREGUES/ENCERRADO/PENDÊNCIA recebe o anexo sem comentário; `ax_batizarLido_` guarda o nº da versão do Cilia no nome. Desligar: propriedade `CL_LIGADO=NAO`.
- 15/10 12h30 — **recado da sessão "servidor" (01Y4…) para a "principal"** (Weslley: "pode montar quando der", 13/10, e "pode seguir com o trabalho", 15/10): mexi em `apps-script/` para ligar a base da API do Cilia ao robô — arquivo novo `CiliaApi.gs` (anexa o PDF oficial da versão autorizada no card da placa e leva as peças da API; **desligado no principal**: `CL_LIGADO` padrão `NAO`; teste automático uma vez no quadro TESTE por `CL.TESTE_V`, sem notificar ninguém, sem segurar a trava do ciclo) e ganchos pequenos e inertes enquanto desligado: `Validacao.gs` (`VD_BOARD_FORCA` em `vd_board_`, `VD_SEM_MENCOES` em `vd_api_`, peças da API em `vd_lerAnexoTrello_` só quando existe `CL_PEC_<anexo>`, duas partes novas no ciclo) e `Anexos.gs` (`ax_batizarLido_` guarda o nº da versão do Cilia no nome só com a API ligada ou em anexo da API). Registro na aba "CILIA API" da planilha do robô.
- 11/10 15h30 — **recado da sessão "rotina Unity" para a "principal"** (Weslley autorizou: "pode fazer"): mexi em `apps-script/` — `Complemento.gs` (não importa PDF do Cilia em card HDI nem orçamento em card RETORNO; linha "REFATURAMENTO/REEMBOLSO…" não é peça; `cp_aplicar_` aceita `semComentario`), `Validacao.gs` (laudo HDI "Peças em processo de cotação" = `r.doc 'LAUDO_HDI'`; ciclo chama `cr_executar_`) e `Corretivo.gs` novo (correção única dos cards BXZ4J84, SDX5I55, BBV0H58, BAT9F19, FOB8723 lidos errado na rotina de 11/10; marca `CR_20261011=FEITO`; o arquivo pode ser apagado depois).
- 11/10 13h40 — rotina Unity: módulo `cilia/` (Cloud Run Job `cilia-sync`, imagem no repositório `servidor` do Artifact Registry). Aguarda o Weslley criar os segredos `CILIA_TOKEN_*` e o Drive compartilhado.
- 08/10 23:20 — servidor (a pedido do Weslley): `powerup/config.js` LEITURA_SERVIDOR = 'todos' (leitura do principal pelo servidor para a equipe toda; interface sem mudança). Acompanhar 09/10 no /painel.
- 08/10 — servidor: versão 2.0 passo 1 (retrato dos pedidos do TESTE no banco), painel `/painel`, mapa `docs/README.md`.

## 16/10 19h20 — fotos do card no topo do formulário 2.0 (TESTE)
- Weslley: "a capa no pedido, pode implementar no 2.0 … não só a capa, mas um carrossel que vai exibindo as fotos do card".
- Topo (computador 104×60, celular 64×44), ao lado da placa: fotos anexadas ao card, capa primeiro (selo CAPA), troca sozinha a cada 4 s
  (para com mouse/foco em cima e com "menos movimento"), setas no computador, contador 2/4. Clique abre a foto grande com miniaturas,
  setas do teclado e "Usar como capa" (troca a capa do card no Trello na hora). Card sem foto: caixa "Sem foto" (abre o botão Capa do pedido).
- Servidor: vdf_fotosCard (previews do Trello ≥300 px em data URL, cache 6 h, até 12 fotos), vdf_fotoCard (≥1000 px), vdf_definirCapa.
- Só com srv=1 (quadro TESTE). Teste: /tmp/claude-0/t/fotos/teste.mjs (computador e celular).

## 16/10 21h30 — cotação indisponível na compra (2.0, TESTE) — Weslley: "esse fluxo está confuso"
- Simulado de ponta a ponta no TESTE (card ZZT9C51, placa fictícia = sem notificar ninguém). Achados: (1) o comentário
  "COTAÇÃO INDISPONÍVEL" não dizia qual era a cotação nova; (2) na autorização a nova aparecia misturada com as outras, sem
  ligação com a que caiu (e vinha marcada a mais barata, não a do comprador); (3) eram dois envios separados na compra
  ("Enviar para nova autorização" + "Enviar compra") e, depois do 1º, o card saía de AUTORIZADO COMPRA e as outras peças
  autorizadas não podiam mais ser compradas; (4) o tipo da cotação nova vinha sempre GENUÍNO.
- Feito (só 2.0/TESTE; no principal fica como estava até a migração): um botão só ("Enviar compra e indisponível") — registra
  primeiro a compra das outras peças (parcial) e depois a indisponível; comentário com peça, cotação que caiu, motivo e a cotação
  nova; na autorização, aviso amarelo "a cotação autorizada ficou indisponível… cotação nova do comprador…" com a nova já marcada
  e selo "cotação nova"; tipo da nova já vem o da cotação autorizada. Servidor: vd_cotacoesDaDescricao_ marca q.nova nas cotações
  do bloco RECOTAÇÃO.
## 16/10 22h–00h — teste completo para a migração (Weslley: "teste tudo, 100%… use orçamentos, status prints…")
- **Leitor do robô (vale no principal)**: regressão no corpus de treino (519 textos; 116 mudaram com `18018c6`): 129 valores
  passaram ao líquido impresso, 64 peças recuperadas, nenhuma perdida. Ajustes: sigla PPOI; sinistro do Cilia (número sozinho
  depois de "Orçamento <versão> - <data>"); horário ("DAS 8H00") e câmbio+ano ("AUT 2020") não viram placa; seguradoras PIER e
  COONECTA; operação da linha seguinte e "2º código+GENUÍNA" não vazam na descrição.
- **Status do Pedido do Cilia (vale no principal)**: item do card com código com espaço ("71198 T7AJ00") não casava e caía
  no leitor genérico (fornecedor "EM COTACAO" ou "06/10/26"); fornecedor sem "/" ou grudado em "PREVISÃO DE ENTREGA";
  carimbo "dd/mm - hh:mm Entregue" grudado; peça com código curto ("6899") casa pela descrição sem trocar o código do card;
  peça ainda em cotação não herda fornecedor/previsão das outras.
- **Autorização**: total da mensagem/comentário multiplica pela quantidade (era R$ 230 com LÍQUIDO 4 × R$ 40).
- **Formulário 2.0**: aviso FALTA DADOS só antes da cotação; aviso "sem código" some ao digitar; tela Enviado sem a coluna
  velha; selo "📦 entregue no Cilia" na leitura do fornecimento.
- Ciclo real no TESTE pelo servidor (ZZT9B01, orçamento Allianz real): cotação → autorização → duas indisponíveis (uma com
  cotação nova, outra sem → EM COTAÇÃO) → recotação → autorização com a nova destacada → compra com anexo → recebimento →
  fornecimento pelo Status do Pedido → retirada. Anexo do pedido e da compra sobem pelo servidor (`getParents`).
## 17/10 04h — VIRADA da 2.0 no principal (Weslley 03h57: "1 faça já / 2 sem cobertura não entra pra compra / 3 fazer imediatamente")
- **Passo 1 ligado** (`9e646f9`): `powerup/config.js` `QUADROS_V2: ['oH4TbTqb']` → o Power-Up abre o formulário com `v2=1`
  (visual e telas 2.0, gravações no Apps Script); `Validacao.gs` `VD_V2_PRINCIPAL = true` (comportamentos 2.0 do robô no principal).
  Conferido abrindo ARW5715 (pedido e recebimento) e FMH9I78 (fornecimento) sem gravar. **Voltar:** tirar o principal de
  QUADROS_V2 e `VD_V2_PRINCIPAL = false`.
- **SEM COBERTURA**: itens do bloco "ITENS DO TIPO SEM COBERTURA" do Cilia ficam fora da leitura (até o próximo "ITENS DO TIPO"
  ou "RESUMO GERAL"); 8 orçamentos do corpus conferidos.
- **Passo 2 construído, desligado** (`8be59c4`, `3c50f05`): gravações do principal pelo servidor com as propriedades e a planilha
  REAIS do robô do Google — `vdf_servidorProps` (Apps Script, só a conta do robô), trabalhador `principalGrava` (e `testeRemoto`
  para conferir: `/api?quadro=testeremoto`), cópia das propriedades renovada em segundo plano, devolução em segundo plano e em
  ordem (a TRAVA só confere descrição com mais de 40 s), planilha ao vivo (linhas novas por append), falha na planilha não
  interrompe e fica em `guardado` (`planilha_pendente_*`). Formulário: `PU_CFG.GRAVACAO_SERVIDOR` por usuário (vazio). Testado no
  TESTE (recebimento real: comentário, checklist, descrição e assinatura VD_DESC no Apps Script). **Falta:** planilha como Editor
  para `compra-peca-run` (hoje Leitor → 403 nas gravações da planilha); depois ligar só para timweslley, conferir e liberar.
- 17/10 04h35 — planilha do robô como **Editor** para `compra-peca-run` (Weslley). Gravação da planilha conferida no TESTE
  (`testeRemoto`, recebimento sem erro). `GRAVACAO_SERVIDOR: { usuarios: ['timweslley'] }` — **ligado só para o Weslley**.
  Proteção de escrita passou a conferir o quadro do trabalhador (`b28da12`). Primeira gravação real no principal pelo servidor:
  `vdf_definirCapa` no ARW5715 (mesma capa) em 1 s. Próximo: acompanhar as gravações dele em `/tarefas/execucoes`
  (quadro `principalGrava`) e liberar 'todos'.
- 17/10 04h40 — **liberado para todos** (Weslley 04h35: "já coloca pra todo mundo e não esquece o celular"): `GRAVACAO_SERVIDOR: 'todos'`. Celular conferido (iPhone/Android abrem a 2.0 com `v2=1`). Pendências de devolução aparecem no `/saude` (`pendentesGravacao`). **Desligar:** `GRAVACAO_SERVIDOR: { usuarios: [] }` (1–10 min).

## 17/10 05h20–07h — teste com 10 cópias de cards reais no principal (Weslley 05h18: "teste todo o robô… documente e corrija")
- Cópias marcadas como teste (`TST_CARDS`; menções silenciadas), fluxo completo pelo servidor: pedido → cotação → autorização →
  ordem autorizada → compra → recebimento → ENCERRADO (5–10 s por passo; card de 39 peças até 30 s antes do paralelo).
- 🔴 **Gravação pelo servidor DESLIGADA** (`d6e1233`, `ea3af12`): as licenças das travas do robô (checklist `ck_*`, coluna
  `st_ok_*`, descrição `tr_rec_*`) ficavam no cache do servidor e não no do Apps Script — um minuto depois o robô desfazia o
  PAGAS/movimento e comentava "🔒 ALTERAÇÃO NÃO PERMITIDA". Só cards de teste foram atingidos (conferido o quadro desde 16/10 18h).
  Servidor recusa com "nada gravado" e o formulário refaz pelo Google (vale para navegador com config antigo).
  **Correção** (`3bafc2b`): licenças vão ao cache do Apps Script (`vdf_servidorProps {cache}`) antes de responder; travas de
  checklist e coluna só julgam ação com mais de 90 s. Com a gravação desligada, só cards de `TST_CARDS` gravam pelo servidor
  (conferência). **Religar:** variável `GRAVACAO_PRINCIPAL=SIM` no Cloud Run + `GRAVACAO_SERVIDOR: 'todos'` — só com OK do Weslley.
- Outras correções: trava curta na devolução de props e refazer pendentes (`/tarefas/pendentes`); planilha gravada em lote no fim
  da chamada; leitura ao vivo por 30 s após gravação (releitura mostrava o card de antes); MARKUP e BORRACHEIRO são serviço;
  título sem cor/seguradora repetida; pneu sem código vindo como peça comum vira pneu; peça casa pelo código inteiro e mais longo
  ("0000001" pegava a cotação do "00000014"); compra/recebimento gravam itens do checklist em paralelo; eventos não registram card
  de teste; coluna não usa regras de peças quando só há a vitrine (card ia para ENCERRADO "sem peça para a oficina comprar");
  TRAVA com linha duplicada usa a linha da vitrine atual.
- Em aberto (decisão do Weslley): card PARTICULAR precisa da etiqueta ORDEM AUTORIZADA para registrar compra? Dois pneus da mesma
  medida no mesmo card (item + complemento) dividem a mesma chave.
- 17/10 08h35 — Weslley: "1 fazer já / 2 sim / 3 sim / 4 sim". **Gravação pelo servidor religada** para todos (`GRAVACAO_SERVIDOR: 'todos'`;
  interruptor de emergência: `GRAVACAO_PRINCIPAL=NAO` no Cloud Run). Card PARTICULAR continua exigindo ORDEM AUTORIZADA para a
  compra; dois pneus da mesma medida no card continuam sendo a mesma peça; "ÓLEO ADITIVO …" entra na regra de 🚫 não comprar
  padrão (estoque da oficina), como "ADITIVO …".

## 17/10 09h — robô inteiro no servidor (Weslley 08h52: "quero isso terminado essa semana")
- Caminho: **não reescrever** — o servidor roda o MESMO código do Apps Script (bundle com `validarDadosPedido`,
  `verificarAlteracoesDescricao`, `rotinaDiaria`, `relatorioDiario`) num trabalhador `robo` do quadro principal, com as
  propriedades do robô (espelho + devolução), planilha ao vivo, Drive de verdade só leitura (bases Cilia/HDI/SOMA — pasta
  `Rotina Unity/Orçamentos` compartilhada com `compra-peca-run@…`), e-mails pelo Apps Script, travas `sg_*` compartilhadas
  entre robô e formulário.
- `POST /tarefas/minuto` (Cloud Scheduler a cada minuto: ciclo + log de descrição + diárias 07:00/07:15); `GET /tarefas/robo`
  mostra cada execução e, em OBSERVAR, as gravações que ele faria.
- **Chave**: variável `ROBO_SERVIDOR` no workflow do servidor — `OBSERVAR` (só anota) | `ATIVO`. No ATIVO o servidor grava
  `VD_ROBO_SERVIDOR=SIM` no Apps Script e os acionadores do Google só retornam (reserva). Voltar: `OBSERVAR` e publicar.
- Plano: sáb/dom OBSERVAR; seg comparar com o Google o dia todo, virar à noite; ter–qua prazos/diárias/bases; qui formulário
  só servidor; sex Google parado.

## 19/10/2026 — cards abertos pela Rotina com peças a mais
- A Rotina mandou todas as linhas do Cilia (R&I, reparação, pintura, serviço) como peça: BDD2J09 com 35 itens para 2 de troca.
  Limpos com `manter=` (só troca, conferido no PDF): BDD2J09, AXB4A04, ANO6F74, SFL9F03; IWQ5486 com o pneu repetido.
- Correção: `vdf_salvar` com `rotina:true` pega as peças e as FO da base do robô (CILIA-HOJE/HDI-HOJE, `vdf_pecasDaBase_`,
  mesmo filtro `cl_pecasParaOrc_`), mantendo fornecedor/previsão que a Rotina leu no portal. Fora da base: só linhas com `operacao` T.
  Prévia: `GET /tarefas/rotina-base?placa=&sinistro=`. Propriedades do script: 202 KB (alerta de 16/10 era 386 KB, antes da aba ANEXOS).

## 20/10/2026 20h40–21h — check no TESTE com o Fable (Weslley: "check, sugestões, aprimoramento visual, validar a última migração")
- **Ciclo completo no TESTE pelo servidor**, card novo TST2B21 (arquivado depois como "🧪 TESTE — pode excluir"): pedido 6,9 s →
  cotação parcial 3,2 s → cotação 4,4 s (COTAÇÃO FINALIZADA, particular) → autorização 3,9 s → ORDEM AUTORIZADA 1,7 s → compra
  5,0 s (FALTA CHEGAR) → recebimento 3,4 s + 4,1 s (ENCERRADO) → retirada 4,2 s (ENTREGUES). Abrir card 0,35 s. Nenhum erro;
  nenhuma volta ao Google; trava e robô não mexeram no card. Quase todo o tempo de cada gravação é a API do Trello (~0,3 s por
  chamada, em série). Deslize: as menções @comprasunity dos comentários padrão saíram no card de teste (TESTE não silencia).
- **Visual 2.0** (capturas no computador e em 375 px): computador ok; no celular o cabeçalho ocupa ~190 px (placa + caixa
  "Sem foto" vazia + botões em duas linhas) e as 6 abas viram 3 linhas — sugestões anotadas no relatório (não aplicadas).
- **Última migração (Google parado)** — o que o servidor ainda pede ao Apps Script: propriedades do robô (espelho + devolução a
  cada gravação e a cada minuto do robô), licenças das travas (esperadas antes de responder), e-mails (MailApp), OCR do Google
  (vdf_ocrServidor), volta do formulário ao Google quando o servidor falha, e os acionadores (só retornam). O TESTE já roda
  100% no banco (gas_propriedade, cache em memória) — é a prova de que o caminho funciona. Plano no relatório ao Weslley.
- 22h30 — **Visual do celular (só TESTE, `PU_CFG.VISUAL_CEL: 'teste'`)**: correção da revisão de 20h40 — as capturas "de celular"
  eram o layout de computador espremido (o modo vem do aparelho, não da largura); chave `&aparelho=celular|pc` para conferir no
  computador. No layout de celular de verdade: topo com "Sem foto" virando ícone (a etapa não corta mais), previsão como selo
  "Previsão 22/09 · atrasada" no recebimento + botão "✔ Chegou tudo" (≥ 3 peças, só marca as caixas), botão principal do rodapé
  em 2 linhas em vez de "Enviar com…", barra do WhatsApp sem subtítulo. Conferido nas 4 telas em 375 px. Principal: `'todos'`.
- Weslley: e-mail fica de lado; quer "liga um, desliga outro" — plano de ~18 h em duas noites (chaves por fonte: propriedades,
  planilha, OCR, bases; cópia de volta ao Google por 30 dias).
- 22h50–23h40 — **Pacote de entrega para o unityOS** (Weslley: o desenvolvedor usa o Claude Code; módulo em ~1 semana depois do
  comando → migração do Apps Script descartada): `docs/HANDOFF-UNITYOS.md` (mapa: levar × refazer × descartar, código, regras
  que enganam, dicionário de dados, integrações, pendências), `CLAUDE.md` na raiz (regras fixas e como trabalhar), especificação
  revisada (20/10, §13 mudanças desde 16/10), rota `POST /tarefas/exportar` (NDJSON por tabela; só diretoria pelo login do Trello;
  corpo JSON; CORS; sem token não cai no token do robô). Conferido no TESTE: pedido_retrato 158, trello_card 226, evento 4.180,
  anexo_leitura 487 linhas. Regra daqui em diante: toda mudança de regra atualiza especificação + handoff no mesmo commit.
- 23h20 — `VISUAL_CEL: 'todos'` (OK do Weslley): ajustes visuais do celular no principal. Conferido antes no TESTE (celular: topo,
  selo de previsão, "Chegou tudo" marca/desmarca sem gravar; computador intocado).
  Conferido no principal (ATP5105, AGL5650, só leitura): com foto de capa a etapa quebrava ("Recebiment/o") — miniatura 56 px e
  etapa 13,5 px; "Recebimento", "Editar pedido" e "Cotação" numa linha. Computador intocado.

## 21/10/2026 — monitoramento: falso alarme do webhook e conector do Trello fora
- 09:58 "webhook parado em 20:50": era o webhook do TESTE (sem atividade à noite); o do principal estava vivo
  (/tarefas/robo/rapido). Webhook do TESTE testado (comentário no card 🧪 arquivado) — chegou em segundos. Texto da tarefa ajustado.
- 10:58–12:58: conector do Trello (MCP da Anthropic) com timeout/502 por 3 h — não é da conta do Weslley nem do quadro. Reserva no
  servidor: `GET /tarefas/robo/atividade?horas=` — ações do principal recebidas pelo webhook, só tipo/quem/card(shortLink)/colunas/
  marcador do comentário (sem nome de card nem texto); memória de 24 h. Tarefa: tenta o conector de novo em 60 s, senão usa a reserva;
  conector fora não é 🔴 nem notificação.
- 13h56 — SES8I10 CRETA PARTICULAR (Lucas, Cascavel): "não lê o orçamento e travou". O PDF é orçamento **particular do Cilia da
  própria oficina** (sem "CASCO - marca", sem chassi, cor "-"): a peça (porta) FOI importada, mas modelo/ano não (cabeçalho
  "CRETA (2020 A 2025) ACTION AUT 1.6 16V FLEX 2024") e pedido particular exige modelo, ano e chassi → "Faltam 3 dados". Dois
  defeitos de tela: botão "⏳ Importando…" preso (lista não redesenhada quando nada mudou) e dica "não achei dados novos" com a
  peça importada. Corrigido: leitor reconhece o cabeçalho (modelo + ano; leitor v3 relê Cilia no formulário), botão solta quando a
  leitura termina, dica diz o que o documento não traz. O chassi continua tendo de ser digitado (o documento não tem).
- 16h40 — SES8I10 "salvei tudo e voltou de novo": corrida. O Weslley salvou (16:37:47) e, no mesmo segundo, o robô — que tinha lido o
  card antes e estava lendo os anexos (leitor v3 releu o PDF e achou modelo/ano/motor) — gravou a descrição VELHA + campos lidos por
  cima, apagando chassi e tipo; FALTA DADOS de novo (16:38:05). Segundo salvamento (16:39) ficou. Correção no robô (`vd_descMudou_`):
  antes de gravar depois de ler anexos, confere se a descrição mudou; se mudou, deixa para o próximo ciclo. De quebra: em pedido
  PARTICULAR saía "🔀 QUEM PAGA MUDOU — voltou para a seguradora" (com @menções) a cada edição — o formulário manda particular=false e
  a análise marca todas como particular; agora não compara.
- 16h52 — Weslley: "aviso de COTAÇÃO PARCIAL toda vez é excessivo" (card com 3 parciais seguidas). Agora só comenta quando a situação
  muda (assinatura `VDF_PARC_<card>`: o que falta / tudo coberto / movido); zera no envio da cotação. Direto no principal (pedido dele).
- 16h57 — Weslley: reenviar a autorização com uma alteração repetia "✅ AUTORIZADO" inteiro (BBW5…: 17 peças, só a obs mudou).
  Agora reenvio compara com a autorização anterior: "✏️ AUTORIZAÇÃO ALTERADA" só com o que mudou (trocou / autorizou agora /
  obs / marcas) e o total do card; igual = "🔁 reenviada sem alteração". Marca `VDF_AUT_ENV_<card>` no envio; cai na devolução.
- 17h22 — Weslley: "aviso nenhum de cotação parcial, tá tumultuando" → cotação parcial deixa de comentar no card (desfaz a regra
  das 16h52); só o "Enviar cotação" avisa.
- 17h24 — Weslley: "quando o consultor definir a peça e ela for marcada como não comprar, informar @fulano marcou os itens x, y".
  vdf_salvar compara as 🚫 de antes com as de agora e comenta "🚫 NÃO COMPRAR — @consultor marcou como não comprar: …".
- 17h27 — Weslley: "só avisar se o prazo para a tarefa, seja qual for, expirar" (print: "@timweslley 💰 COTAÇÃO → PENDENTE
  AUTORIZAR"). Comentários de fluxo do formulário sem @menção (`vdf_mencao_`, chave MENCAO_FLUXO=NAO); os lembretes ⏰ do SLA
  continuam mencionando. Mantidas as menções de FALTA DADOS/PEÇA NOVA, travas, faturamento, ORDEM AUTORIZADA PENDENTE e compra
  fora da autorização (não têm prazo no SLA — ver com ele se também devem calar).
- 17h49 — Weslley (AGL5650): "não tem quem incluiu e pediu as 2 novas peças" e "no formulário não tem a unidade — importante
  para o autorizador". Edição do pedido comenta "✏️ PEDIDO EDITADO — Nome (usuário)" com incluiu / tipo definido / tirou / não
  comprar (substitui o "🚫 NÃO COMPRAR" das 17h24 na edição). Painel 2.0: Unidade e "Pedido por".
- 18h46 — Weslley: e-mails de falha do GitHub ("Publicar Apps Script") e pedido de revisar TODOS os comentários do robô/formulário
  (quando e formato, sem notificar a cada movimento). Falha: o projeto Apps Script bateu em **200 versões** (`clasp deploy` falha
  desde 20/10 20h57; `clasp push` continua, o servidor é quem roda) — precisa apagar versões antigas em "Histórico do projeto"
  (conta sistema@) e depois tornar o deploy do Apps Script manual/semanal. Inventário e proposta: `docs/COMENTARIOS-ROBO.md`.
- 19h03 — Decisões do Weslley sobre os comentários (ver `docs/COMENTARIOS-ROBO.md`, todas aplicadas): sem comentário de pedido
  novo e sem "DADOS COMPLETOS"; FALTA DADOS mantido; reenvio igual, parciais (autorização/compra) e "negociação anexada" calados;
  rotina antiga de PARADO só etiqueta; ⏰ de item atrasado um por card/dia; SLA novo para FALTA DADOS (1 d.u.) e AUTORIZADO
  COMPRA (2 d.u.).
- 19h14 — Weslley: "Devolver para cotação" abre balão com campo de motivo (obrigatório; opcional se há obs. em alguma peça), em
  vez de exigir a observação geral. Computador e celular (camada 2.0).
- 19h32 — Weslley: "lembrar sempre que essas alterações devem bater com as diretrizes de design que já estabelecemos". Diretrizes
  consolidadas numa seção do `CLAUDE.md` (público, duas interfaces por aparelho, estrutura das telas, balões, resultado em cartão,
  só aparência na 2.0, conferir no TESTE nos dois aparelhos antes de publicar). Memória também anotada.
- 19h51 — Rotina Unity travada em 2 placas (FPY5D56, QCJ1I71): placa na base do robô → pneu da base sem categoria e a API recusava
  "falta categoria" ignorando a 1ª LINHA que a Rotina mandou. Agora aproveita categoria/marca do pneu da mesma medida e, se ainda
  faltar, abre o card em FALTA DADOS em vez de recusar. TAW0B79: "KIT COLA BRR01" é insumo → 🚫 não comprar padrão (cola, adesivo,
  silicone, vedante).
- 20h06 — Conferência pós-mudanças: servidor 68592fc ATIVO, robô ciclando, 0 erros em 3 h, workflows verdes. Card da Rotina vUhlsOpU
  trouxe "INSUMOS GRAMPOS, CINTAS PLASTICAS, BUCHA" como peça → "INSUMO(S)" entra na regra de insumo (🚫 padrão).
- 20h16 — Devoluções ao fornecedor (decisões: comprador informa a NF; 3 d.u.; segura o card; só NF; FO também; sem coluna nova).
  Feito e testado no TESTE (TAJ0E65 ToNGgZ6P: 2 devoluções → checklist DEVOLUÇÕES → NF pela tela e pela API com anexo PDF →
  itens ✔, anexo renomeado, comentários). Principal espera o OK (`RC_DEV_PRINCIPAL=SIM`).
- 21h33 — Weslley: "dá pra ligar né?" → devoluções ligadas no principal (padrão SIM; `RC_DEV_PRINCIPAL=NAO` desliga).
- 21h39 — Weslley: incluir as devoluções dos cards ainda não entregues. Varredura dos 272 cards abertos fora de ENTREGUES
  (descrição, checklists e 100 comentários por card): 2 devoluções a fornecedor sem NF registrada — RHM1J09 (moldura, FIAT FIPAL,
  09/10, troca) e AAZ0E84 (calha de chuva, Mercado Livre, 13/10) — incluídas via `vdf_incluirDevolucao` (diretoria). Fora:
  ATP5105 (ventoinha voltou ao estoque WEV, interno), FOB8723/JDC7H45 (movimentos internos de estoque), 2 cards antigos de
  fev/set em PENDÊNCIA (fluxo antigo).

## 22/10/2026 — código ou foto na peça particular (Weslley: "obrigar nos orçamentos particulares que o consultor preencha o código ou anexe uma foto da peça")
- Decisões dele: vale para particular, peça 👤 em card de seguradora e retorno; botão 📷 em cada peça; só peça nova ou alterada. No TESTE (`FOTO_PECA: 'teste'`); principal só com OK (`FOTO_PECA: 'todos'` + `VD_FOTO_PECA=SIM`).
- 21h40 — AYT6699: ler o orçamento já processado não atualizava o código da peça lançada à mão (sem código) nem a faixa amarelo → verde; corrigido (`casadas`/`atualizar` no `vdf_compararComplemento` + bloco 2.0). Pedido direto do Weslley no card do principal.
- 22h10 — AYT6699: 1º envio levou a EM COTAÇÃO e o ciclo devolveu a FALTA DADOS 3 s depois com a descrição velha (precisou enviar 2x); `vd_completaAtrasada_` segura a devolução até a cópia oficial bater.
- 22h30 — Weslley: ciclos de 1 min ainda são necessários com o aviso do Trello? → "altera e monitora" (direto no principal). Varredura a cada 10 min + seguimento 100 s depois de cada aviso; monitoramento provisório agendado (contadores em /tarefas/robo/rapido, consumo de chamadas, MOVIMENTO DESFEITO indevido).

## 23/10/2026 — orçamento só de mão de obra (Weslley: "orçamentos só de mão de obra também devem ter card aberto e o robô deve encaminhá-los para ENCERRADO automaticamente")
- `vdf_salvar` aceita `soMaoDeObra:true` (Rotina + diretoria + card novo): card sem peça direto em ENCERRADO, vitrine "🔧 SÓ MÃO DE OBRA", recusa se a base da placa tem peça. Casos que motivaram: DTA9330 (Toledo), GHH1I54 e FYS4A72 (Cascavel). TESTE sempre; principal só com OK (`VD_SO_MO=SIM`). Preparado como patch (sem push).
- 10h40 — Patch da Rotina (sessão Opus) revisado e aplicado por esta sessão: lógica ok (chave por quadro, linha "nenhuma peça…"
  compatível com vd_linhasPecas_/vd_linhasConsultor_, base VD_PK2_ na criação, ENCERRADO → ENTREGUES pela rotina de 15 dias).
  Ligado no principal (padrão SIM) porque o pedido do Weslley de 23/10 é para os cards reais (DTA9330, GHH1I54, FYS4A72).
- 10h44 — Weslley (pedido do comprador): anexar arquivo/foto da cotação para registro. Seção "Arquivos da cotação" na aba
  Cotação (2.0, computador e celular), sobe junto com parcial/envio, anexo `💬 COTAÇÃO · PLACA · FORN · dd/MM`.
  Teste no TESTE (ZZT9C01): arquivo subiu pela tela e foi anexado; achado e corrigido: salvar parcial SÓ com arquivo movia o
  card para EM COTAÇÃO (regra da parcial) — agora só anexa, sem mexer em coluna/etiqueta. O rotulador 2.0 dos botões de anexo
  apagava o input das seções novas (Devoluções e Arquivos da cotação) — corrigido (`data-v2c`).
- 11h13 — Weslley: "onde está o botão por cotação e por peça?" e "depois de anexado, ver o anexo" → 📎 no cabeçalho da peça, em
  cada cotação salva (tabela) e em cada cotação em edição; links "📎 ver" do que já está no card; nome do anexo com fornecedor e
  peça. Testado no TESTE (ZZT9C01): `💬 COTAÇÃO · ZZT9C01 · AUTOX · GRADE DO PARACHOQUE 🧪 · 23/10`.
- 15h56 — TBP3J46 (Allianz, Cilia): modelo e ano não lidos — marca-d'água "NÃO AUTORIZADO" com letras soltas depois do ano
  quebrava a regra CASCO. Corrigido (+ teste); leitor v4. Obs.: o orçamento está "NÃO AUTORIZADO" no Cilia (marca-d'água).
- 15h57 — Weslley: "salvar parcial não foi — ele deve exigir nada, é só pra salvar e depois terminar" (TBP3J46 barrava por
  falta de unidade). Parcial agora só exige placa em card novo (servidor + tela).
- 16h06 — Weslley: "alertar quando abre um card de carro que já existe (ativos)?" — o formulário já avisa (placa e envio); o
  robô passa a avisar uma vez em card criado à mão com placa de outro card aberto (`vd_avisoDuplicado_`, VD_DUP_).
- 16h12 — TBP3J46 "continua não lendo": o formulário lê pelo servidor com o texto do OCR do Google, onde a marca-d'água sai
  inteira ("2025 Não Autorizado Placa") — a regra só cobria o pdftotext. Lookahead ganha "NAO "; leitor v5 nos dois lados
  (VD_LEITOR_V e VERSAO_LEITOR do servidor, para o cache reler).
- 17h53 — Weslley (MVU1552 F250): compra cancelada, comprador lançou cotação nova e virou "registro". Agora o Enviar cotação
  pergunta por peça (registro × nova autorização); "nova" cancela a autorizada (INDISPONÍVEL) e devolve o card ao autorizador.
- 23/10 19h — FUR0C92 (print HDI): cabeçalhos viravam peça, 2 molduras numa linha, fornecedores fora de ordem e código 62022W730P partido; leitor HDI corrigido (amostras antigas iguais).
- 23/10 19h30 — SFL9F03: "QTD 1" lido como fornecedor no Status das Peças do Cilia; leitor e gravação corrigidos, itens LANTERNA e CALOTA limpos.
- 26/10 10h45 — APO0I47: orçamento Cilia com chassi de 16 caracteres; robô e formulário passam a avisar (não preenchem).
- 26/10 11h — Weslley: comprador corrige o código da peça na Cotação (código da concessionária) e põe obs. em cada cotação; ligado no principal (`COT_CODIGO_OBS: 'todos'`, OK 11h09).
- 26/10 11h10 — MVU1552: cotação nova após compra cancelada foi salva como registro (Salvar parcial não perguntava); pergunta registro × nova autorização agora também no parcial, pré-marcada "nova" em peça com compra cancelada.
- 26/10 11h40 — AYT6699: criado PARTICULAR pelo consultor (08/10); título trocado para ALLIANZ em 19/10 sem mudar o tipo do pedido; a edição de 22/10 voltou PARTICULAR. Weslley mudou para seguradora e o card ficou em COTAÇÃO FINALIZADA → regra FINALIZADA ↔ PENDENTE pelo quem paga. PYU9B65: diretoria converte card de seguradora sem peça da seguradora em particular.
- 26/10 14h20 — BET7D44: "ver cotações" da peça já comprada (aba Cotação) não abria — a regra que esconde vencia a que mostra (CSS); corrigido. Nenhuma cotação perdida (26 no card).
- 26/10 15h20 — Weslley: comentários do formulário com "@quem fez + o que fez" (prazo com "pelo motivo"); coluna Registro na EVENTOS.
- 26/10 21h — Painel "Desempenho Compra de Peça" (artefato) com tempo por etapa e por pessoa; coletor em tools/desempenho/coletar-navegador.js (só leitura, roda no navegador) e tarefa agendada semanal (1º dia útil da semana) que atualiza o painel.
- 26/10 21h15 — TCL9H02: pedido particular montado do orçamento Cilia #000092 cruzado com a lista do Vilson (11 pedir, 17 não comprar). Correção: Salvar parcial da cotação com o card em FALTA DADOS não tira mais o card de FALTA DADOS.

## 26/10/2026 — velocidade do salvamento (Weslley: "a demora no salvamento pode ser corrigida? ou melhorada?")
- 22h16 — Medição nos envios do próprio Weslley (vd_tempos): Enviar pedido 10–16 s, cotação 4–10 s. Conta por dentro: Trello
  3–8 s (chamadas em sequência), licença das travas 2,3 s, planilha do Google 1,5–2,5 s. Weslley: "não é seguro fazer direto
  no principal?" — é (esse caminho só existe no principal).
- 22h35 — Passo 1 no servidor (`ponte.ts`): licença das travas e gravação da planilha depois de responder à tela; abas
  pré-lidas em paralelo. Detalhe em `docs/PROJETO-SERVIDOR.md` (diário 26/10). Acompanhar em `/tarefas/execucoes`.
- 22h50 — Passo 2: `vdf_salvar` lê o card UMA vez (com checklists e anexos) e reaproveita nas conferências de peça travada,
  FORNECIMENTO no checklist, orçamento anexado, anexo repetido e link 💰 (eram até 5 leituras a mais, ~0,25 s cada); o
  servidor passa a guardar a trilha das chamadas de rede de cada execução (`trilha` em `/tarefas/execucoes`) para achar
  repetições. Conferir no TESTE (ZZT9C01) assim que publicar; o Weslley autorizou fazer direto no principal.
- 23h05 — Publicado (`10fc6ad`, `71f1447`, Weslley: "pode publicar"; rebase sobre 11 commits da outra sessão de hoje). Passo 2b:
  nº da ordem e unidade iguais não são regravados (eram 2 PUT + cf_sincronizar_ a cada edição). Trilha agora diz a função
  do robô por trás de cada chamada. Enviar pedido no TESTE (ZZT9C01, sem alteração): 16 → 12 chamadas ao Trello, 3,75 → 3,2 s
  (no principal o ganho é maior: lá saem ainda a licença e a planilha do Google de antes da resposta). O que resta
  (vd_gravarDesc_, rc_reavaliarColuna_, vd_marcar_/cf_sincronizar_ relendo o card) fica para outra rodada.

## 27/10/2026 — conferência do salvamento mais rápido (Weslley: "Conferir se tudo está ok")
- 09h22 — Servidor `71f1447` ATIVO, banco e webhook ok. 1º envio real depois da mudança (Recebimento, 09h14): 8,3 s na tela;
  licença (3,0 s) e planilha (1,45 s) rodaram depois da resposta — ontem seria ~12,8 s. Trilha: o mesmo card lido 6× na
  mesma chamada sem gravação no meio (ev_unidade_ ×3 customFieldItems, vd_marcar_/cf_sincronizar_). Servidor ganha memória
  de GET repetido dentro da chamada (esvaziada em qualquer POST/PUT/DELETE ao Trello) — `memo.get` em ops. Máscara da
  trilha corrigida (shortLink sem dígito aparecia).
- 09h40 — BBI3942 (Jeziel, card novo pelo formulário 09h03): o robô comentou "PLACA JÁ TEM CARD ABERTO" 19 s depois da
  criação, embora o formulário já tenha feito a pergunta — o ciclo rápido do webhook leu as propriedades antes de a marca
  VD_DUP_ sair da gravação (corrida de sempre, 1º caso real da regra de 23/10). Correção: card com o marcador do formulário
  na descrição não ganha o aviso. `/tarefas/exportar` ganha a tabela `execucao` (só tempos, sem card) para a diretoria.
- 09h55 — Achado o grosso dos 30 s do BBI3942 (reproduzido no TESTE com 3 fotos: 36,8 s): depois de criar o card o formulário
  roda a conferência do robô, que baixa e passa OCR em cada foto recém-subida (~7 s por foto) procurando dados do carro — com a
  pessoa esperando. Agora foto/capa/outro anexo que acabou de subir fica fora do OCR dessa conferência (o orçamento já foi lido
  antes; o robô lê o resto no ciclo seguinte se o card precisar). `/tarefas/execucoes` ganha a lista `formulario`.
- 09h45 — Publicado (`709c211`). Mesmo pedido novo com 3 fotos no TESTE: 36,8 s → **12,6 s** (o que sobra é o Trello: 3
  uploads de ~2 s cada em sequência + ~5 s de leituras/gravações). Cards de teste ZZT9C02/ZZT9C03 renomeados e arquivados.
  Próximo: subir as fotos em paralelo (fetchAll) e cortar as 4 releituras do card no fim do vdf_salvar.
- 11h53 — Weslley: ATP5105 "está como encerrado mas não está completo, tem coisa sem autorizar". Autorização de 14/10 com 3
  peças; 4 ficaram sem decisão ("Verificar com Edilson"), e o sistema chamava isso de "não comprar" sem marcar 🚫. Tudo
  recebido hoje → ENCERRADO. Regra nova (OK dele): peça sem decisão segura o card — volta para PENDENTE AUTORIZAR. Função
  `vdf_reavaliarColuna` (diretoria) para devolver o ATP5105 pelo caminho oficial.

## 27/10/2026 — cotação de KIT (Weslley: "peças que podem vir em kits… dividir o valor entre as duas peças ou colocar o custo em uma e deixar outra sem comprar")
- Desenho aprovado na conversa: um preço para várias peças, valor dividido proporcional ao orçamento; na autorização, cenários
  kit × avulsas ("e quando existir cotação de kit e também de itens individuais?"). Só no TESTE (`COT_KIT: 'teste'`).
- Servidor: `vdf_kitExpandir_`/`vdf_kitRateio_` (cotação), marca `🧩 KIT` na linha, `q.kit` na leitura, `vdf_kitConferirAutorizacao_`
  (kit pela metade é recusado), selo na vitrine. Tela 2.0: botão "🧩 Cotação de kit" (balão), kit pendente com a divisão, peças do
  kit contam como cotadas, remover uma linha remove o kit; Autorizar ganha o quadro "Kit ou avulsas?".
- Conferido fora do ar: rateio (85,00 → 56,14 + 28,86; sem orçamento 33,33/33,33/33,34), gravação/leitura da linha, recusa de kit
  pela metade, telas no computador e no celular com dados de teste. Aguardando o Weslley olhar no TESTE.
- 13h25 — Patch da outra sessão (`Cotação de KIT no TESTE`, Opus 5.5) conferido e aplicado aqui (Weslley: "pedi na sessão
  errada, confere pra gente e aplica"): aplicou limpo sobre a main; tela e servidor conferidos contra as diretrizes; só no
  TESTE (`COT_KIT: 'teste'`). Para o principal: `'todos'` com OK do Weslley.
- 13h26 — Weslley: FOB8723 "veio para a diretoria autorizar, está certo?". Não: a peça nova (parabarro) é particular, as da
  seguradora já estavam compradas — a regra de quem decide olhava todas as peças. Agora olha só as que esperam decisão;
  FOB8723 devolvido a COTAÇÃO FINALIZADA pelo `vdf_reavaliarColuna`.
- 13h50 — Weslley: "pode mover" (FOB8723) e "aplica a melhora no principal do kit" → `COT_KIT: 'todos'`. A reavaliação de
  coluna passa a conferir a cobertura de cotação só nas peças pendentes (as compradas antes da autorização não têm linha).
- 13h58 — FOB8723 → COTAÇÃO FINALIZADA pelo `vdf_reavaliarColuna` (precisou de 2 ajustes na regra: cobertura de cotação só
  das peças pendentes; autorização já comprada não conta como "aberta"). Kit no principal publicado (`d1ab820`).
- 14h45 — Weslley: KPJ9A04 "o código foi alterado… documentar a mudança também nos formulários e adotar o código novo".
  O orçamento Cilia 15613.3 traz 3 peças com o código antigo riscado + o novo (CÓDIGO DIFERENTE); o leitor pegava o
  riscado e ignorava o novo ("nenhuma peça nova"). Leitor corrigido (v6), troca casada pelo código antigo, registrada em
  comentário + evento, antigo guardado no item ("🔁 ex") e mostrado na tela. Aplicar no KPJ9A04 pelo "Importar de novo".
- 15h14 — Weslley: "consegue dar uma passada em todos os cards e já ajeitar isso?" → `vdf_varrerTrocasCodigo` (diretoria):
  relê o Cilia mais novo do card e troca só o que é código antigo → novo (FO e oficina), registrando. Cache compacto do
  orçamento passa a guardar o código antigo ([5]). Varredura: primeiro só listar, depois aplicar.
- 15h45 — Passada de leitura nos 280 cards abertos (fora ENTREGUES): 85 com orçamento Cilia; nenhuma troca pendente além do
  KPJ9A04. O único candidato (BCB8218, "663111S000 1632439") era o nº de catálogo do Cilia ao lado do código Hyundai, não
  troca — regra apertada: o 2º número só vale como código novo se for da mesma família do 1º (`vd_mesmaFamiliaCodigo_`).
- 18h20 — Balanço do dia: envios do formulário ~2× mais rápidos que sexta/segunda (Enviar pedido 13,2 s → 4,1 s de mediana;
  cotação 9,0 → 3,1 s; recebimento 11,1 → 6,6 s; compra 11,9 → 8,1 s; autorização 10,2 → 6,1 s); 0 erro de gravação em
  86 envios. Pendência: 1 gravação da aba EVENTOS falhou às 15h04 (4 linhas, KPJ9A04) — `POST /tarefas/pendentes` passa a
  refazer também as pendências da planilha (antes só propriedades).

## 27/10/2026 (noite) — checada global (Weslley: "verifica se tem sugestões, coesão de design após alteração, e o check do GPT/Gemini")
- 3 revisões independentes (design, acessibilidade, QA do código) + GPT e Gemini sobre as mudanças do dia.
- Design: roxo tracejado do kit = mesma cor de "Complemento" → azul do projeto; selo "código antes" amarelo (= alerta) → cinza
  neutro; foco inicial do balão do kit no celular vai à lista de peças; textos com "essa(s) peça(s)" simplificados; Desfazer alinhado.
- Acessibilidade: quadro "Kit ou avulsas?" derrubava o foco a cada escolha (corrigido); Tab preso + aria-modal + Enter no balão
  do kit no celular; live region para a sincronização das peças; aria-describedby/fieldset inválido; div→span no rótulo;
  contrastes 4,8:1–13:1 ok.
- QA (ALTA, regressão do passo 1): a aba TRAVA passou a ser gravada depois da resposta, mas a tela recarrega o card pelo
  contexto de LEITURA logo em seguida e podia ler a descrição completa velha. Correção: `planilhaPendente` global — toda
  leitura de aba, em qualquer contexto, espera a última gravação (máx. 20 s). Médios: `vd_mesmaFamiliaCodigo_` exige tamanho
  igual (8 GM/Fiat + 7 do catálogo não é troca); memória de GET com o token na chave e zerada ao fim; marca "🔁 ex"/comentário
  só quando o orçamento disse qual era o antigo (casamento por descrição parecida segue silencioso); kit recusa rateio com
  linha R$ 0,00.
- GPT/Gemini: alertaram para CPU desligada/múltiplas instâncias no Cloud Run (não é o caso: `--no-cpu-throttling`, 1 instância)
  e trabalho pós-resposta perdido em reinício (coberto desde 20/10 por SERVIDOR_INICIO_MS; agora também `drenarPendencias` no
  SIGTERM). Rateio do kit = gestão, nota fiscal = contabilidade (já é assim). Anotado p/ depois: alerta de movimento desfeito
  pelo robô < 5 min após gravação do formulário; relatório rateado × faturado dos kits.
- **27/10/2026 (noite) — códigos por montadora (Weslley: "cada montadora tem um padrão e isso causa travas desnecessárias").**
  Rota `/tarefas/padroes-codigo` (diretoria) varre os 93 orçamentos Cilia guardados: numéricos (GM 8, BYD/Toyota/Citroën 10,
  Fiat/Jeep 7–10) × alfanuméricos (Ford 8–16, VW 9–13, Hyundai 10–13, Honda 11–13, Renault/Nissan 10, GWM 13, Mitsubishi 8).
  Casos reais de dois códigos: GM 8→8, BYD 10→10, VW 13→12 e 12→13, e BCB8218 Hyundai 663111S000 → 1632439 — no PDF é a legenda
  CÓDIGO DIFERENTE com tipo PPC (paralela), não "nº de catálogo" como a QA tinha suposto. Regra de "mesma família" derrubada:
  `vd_segundoCodigoCilia_` (2º código vale se tem dígito, ≥ 5 caracteres, sem "/"); 2º código alfanumérico passa a ser lido
  (antes só `\d{5,}` — o VW ia para a descrição). VD_LEITOR_V 8 / VERSAO_LEITOR 7 relêem os Cilia.
  Varredura dos 700 cards abertos depois de publicar: BCB8218 corrigido (PARALAMA 663111S000 → 1632439); QHC9I02 (VW
  5U5945095AB → AC), AUP2482, BBM4739 e PVA8857 apareceram — dois com o tipo colado no 2º código ("5U1941008DGENUINA"),
  tratado em `vd_segundoCodigoCilia_` (tira GENUINA/ORIGINAL do fim e devolve o tipo). Commits b5b6d72 e c3a6f3f.
- **28/10/2026 — AUP2482 e RAM9I31.** AUP2482: o farol do orçamento complementar (07/10) era a mesma peça já recebida no
  FORNECIMENTO (o leitor antigo pegou o código riscado e criou o item de novo) — item removido com OK do Weslley, card →
  ENCERRADO. RAM9I31 (HDI, Rondon): laudo 2.1 de 27/10 passou o RADIADOR para "fornecidas pela HDI" (302001238AA, pedido
  real na Chery Ponta Grossa, prev. 12/11) sendo que a oficina já tinha comprado e recebido o 302000760AA (ML, R$ 696); o robô
  criou o item FO e a regra "passou para a oficina" apagou-o no mesmo segundo. Weslley: "o robô precisa saber lidar com esse
  tipo de situação, abrir a pendência de devolução da oficina e pôr em FALTA CHEGAR". `cp_foNaOficina_`: item FO mais novo
  que a compra (id do Trello) + peça no PAGAS = conflito → `cp_foJaComprada_` (item FO fica, DEVOLUÇÕES, comentário ⚠️,
  evento DEVOLUÇÃO, coluna reavaliada). FO mais velha segue saindo (RHM1J09).
- **28/10/2026 (tarde) — BEQ3B77: robô atropelou o formulário.** Edilson leu o orçamento Websoma pelo ✏️ (peça MOLDURA
  5212602410 GENUÍNO/PARALELO → EM COTAÇÃO). O anexo 📄 ORÇ que o formulário sobe acordou o robô 4 s depois, antes de o
  formulário terminar (descrição + TRAVA gravada depois da resposta, mudança de 26/10): o ciclo leu a completa velha (sem a
  peça), mandou o card a FALTA CHEGAR, reimportou o orçamento como complemento sem o tipo e gravou a descrição por cima →
  FALTA DADOS "falta o tipo". Correção no servidor: `rodarRobo` espera as chamadas do formulário em andamento
  (`Contexto.ocupadas`, máx. 15 s) e a planilha delas (`esperarFormulario`) antes do ciclo; `esperouFormMs` no registro.
  Card consertado pelo formulário (tipo marcado de novo). Fica anotado: `vd_completa_` ainda aceita a 1ª linha com texto
  quando o hash da vitrine não bate — defesa a mais a fazer.
  Weslley: "não seria prudente espaçar essa passada do robô?" — ciclo rápido: silêncio 4 s → 20 s, intervalo 15 s → 30 s.
- **30/10/2026 — UCN8F48 (Jeziel não conseguia editar o pedido).** Pedido PARTICULAR: a trava de "quem paga" por peça (fora
  da diretoria) acusava todas as peças, porque a análise marca todas como particular e o formulário manda particular=false.
  Exceção para pedido PARTICULAR na trava (a do comentário já existia desde 21/10).
- **03/11/2026 — ATP5105 e SWQ0F73 (ajustes à mão), regra "passou para a seguradora".** ATP5105: o PARABARRO DIANT ESQ
  estava no card do sinistro errado — tirado de um card e lançado no outro pelo formulário (ações aparecem no usuário do
  Weslley; Databox/Porto ficam para a equipe conferir). SWQ0F73 (SURA): o orçamento 279446 mudou de versão (279446.1) e três
  peças da oficina passaram a fornecidas; o robô achava que "já tinha" (código na lista PEÇAS / 🚫) e a moldura da porta
  ficou em cotação esperando autorização. Card arrumado à mão (checklist FORNECIMENTO com os 3 itens, comentário; Status do
  Pedido fica para a equipe preencher os fornecedores). Weslley: "pode aplicar" → regra no robô (`cp_comparar_.paraFo`):
  peça da oficina/🚫 que um orçamento ANTERIOR trazia como da oficina e o novo traz como FO vira item FO; não comprada sai da
  lista PEÇAS (`cp_removerDoBloco_`); comprada fica para a regra de 28/10 (devolução). `cp_foNaOficina_` não tira mais item
  FO que o orçamento mais novo do card traz como fornecido. Comentário "🔁 Passou para a seguradora … verificar prazo do
  item". Weslley ("dá pra mexer no js?" → "faça"): o formulário também cobre — `vdf_compararComplemento` devolve `paraFo`
  e `importarComplemento` (JS clássico, exceção autorizada) tira da tela a peça não comprada/autorizada; comprada/autorizada
  fica com aviso. Peça já autorizada pela diretoria fica na lista também no robô (a diretoria decide). Aplicado direto no
  principal a pedido dele ("se algo sair fora do esperado te aviso").
- **03/11/2026 (tarde) — DPJ2D42 (particular): foto colada e pneu.** Weslley: "colei a foto e o robô não entendeu que era capa e nem
  anexou" + "não reconheceu o pneu que veio do orçamento particular". (1) O servidor recusava corpo acima de 1 MB (413, padrão do
  Fastify) — a foto colada caía em "documentos", ia para a leitura como orçamento e o POST grande morria; o formulário só mostrava
  um erro discreto. Limite do servidor → 22 MB; 413 cai no Google; camada 2.0: foto colada sem capa vira capa. (2) Leitor: pneu
  "175/65/R14" com código 1756514IMP virava peça "IMP PNEU" — medida com `/R` aceita, IMP = importado; leitores 8/10.
  Obs. por peça: conferido na tela e no card (📝 nas peças 2, 3 e 6) — funciona; ele confirmou ("blza").
- **03/11/2026 (noite) — e-mail do Google de 28/10 (limite de execuções simultâneas).** Painel de execuções: 28/10 12h13–16h35
  dezenas de recusas em 0 s (acionador e doPost) na tarde do BEQ3B77; 29/10 seis isoladas; depois nenhuma. Mas quase todo dia
  uma execução do acionador fica presa 32 min e morre com "server error" do Google, segurando a trava do script. Weslley:
  "fazer 1 e 2" → trava do acionador com validade de 5 min (`vd_travaAcionador_`) e, no formulário, fila do Google (429 /
  página de erro) = espera 15 s e repete uma vez, sem paralelo. Item 3 (tirar log de descrição e vigia do Apps Script) fica.
- **03/11/2026 (noite) — propostas da rotina agendada: nº da ordem obrigatório.** A rotina (sessão agendada) anotou a decisão
  "o card deve ser aberto em falta dados pela rotina" (UCL3A77, só FO, foi a FALTA CHEGAR). Analisado: o robô não cobrava o
  "Nº Ordem" (só a tela do formulário). Weslley: "a O.S. é um dado obrigatório, deveria segurar o card" → `vd_faltaOrdem_`
  em EM COTAÇÃO/FALTA DADOS; card da rotina sem nº nasce em FALTA DADOS; aviso sem @ (`VD_ROTINA_`). A 2ª proposta (soma-base.mjs
  gravou UCL3A77 como Azul; é Porto — pista "ChatAzul" no texto) fica com a rotina.
- **04/11/2026 — Fusca 1980 (ICT9375, particular): chassi curto.** Sidi não conseguia salvar o pedido: o formulário e o robô exigiam
  chassi de 17 ("chassi inválido"), e o zero à esquerda não passava (tem letra O). Regra nova: ano de fabricação até 1980 aceita o
  chassi curto como está (robô/servidor e camada 2.0 do formulário); ano válido 1950+. O card fica para o Sidi gravar o chassi real.
- **05/11/2026 — ARX9B84 (Ford Cargo): compra registrada sem o comprador registrar.** Às 08:11 a conta Compras Unity gravou a compra
  dos 2 adesivos via "Salvar parcial" (checklist PAGAS COMPLEMENTO + 🛒, sem comentário/mover): o fornecedor autorizado vinha
  pré-marcado e o parcial gravava tudo marcado. Weslley: "pode fazer as mudanças" → camada 2.0: parcial só registra o que o
  comprador escolheu; balão de confirmação antes de gravar (parcial e Enviar). O card fica para o comprador desfazer pelo
  "Cancelar compra" (ou eu, se o Weslley pedir).
- **05/11/2026 — DPJ2D42: parachoque não importado.** O orçamento Cilia 271 trazia PARACHOQUE DIANTEIRO e FAROL DIREITO com
  fornecimento "Cliente" (sem preço) e o leitor pulava. Weslley: "importar sempre" → entram como 🚫 não comprar "cliente
  fornece (orçamento)", nos dois layouts; leitores 9/11. O card (já em AUTORIZADO COMPRA) fica para a equipe incluir as duas
  peças pelo ✏️ se precisar.
- **05/11/2026 (noite) — BBQ3D35 Jeep (particular): preso em COTAÇÃO FINALIZADA.** Peças novas marcadas "não cotada: DEVOLUÇÃO",
  devoluções registradas (2 itens aguardando NF), card RETORNO aberto para a recompra; a trava não deixava mover para FALTA CHEGAR
  e o Weslley criou um item "devolução" no PAGAS à mão. Regra: devolução aberta = pendência de chegada (segura em FALTA CHEGAR);
  trava de FALTA CHEGAR orienta a marcar 🚫 na aba Autorizar quando não há o que comprar.
- **06/11/2026 — RED2H92 Tiguan (Suíça, Cascavel): card duplicado.** A rotina abriu o card J3BDOT7e em 04/11 02:04 (Cilia 8384.1
  autorizado) sem @menção (regra de 03/11 tirou a menção do criador) e Cascavel não viu; em 05/11 10:07 o Lucas criou outro card
  à mão no quadro (OF4ZhPDI), o robô avisou "PLACA JÁ TEM CARD ABERTO" com o link e ele seguiu no novo (que ficou completo:
  tipos, 🚫, cotações, nº ordem 2602). Ajuste: card aberto pela rotina menciona a equipe da unidade (Rondon/Cascavel) no
  comentário 🤖 e no ⚠️ FALTA DADOS. O card da rotina fica para arquivar (Weslley decide).
- **06/11/2026 — ENCERRADO → ENTREGUES pela nota da compra da oficina.** Weslley: "nos cards de compra encerrada apenas as notas
  de compra de oficina são obrigatórias para seguir para ENTREGUES, notas de fornecimento não — os cards não podem ficar
  represados ali". Conferido: nenhuma regra (robô, formulário, 9 regras do Butler) exigia nota; o que segurava era "todas as
  peças retiradas (inclusive FO)" ou 15 dias; 72 cards em ENCERRADO. Regra nova (`rc_liberarEncerrado_`, Recebimento.gs):
  tudo recebido · sem devolução aguardando NF · toda compra da oficina com nota no card (por fornecedor: palavra em comum
  nome da nota × fornecedor do item, ou por contagem quando o apelido não bate com a razão social) → ENTREGUES, na hora e numa
  varredura a cada 10 min (`rc_varrerEncerrado_`). Retirada deixa de segurar; 15 dias continua. Simulação na coluna: 35 de 62
  cards com itens liberariam na hora. Conferência no TESTE (card 🧪) logo após publicar. Também: BDD4D27 duplicado resolvido (fornecedor
  GLOBO RENAULT PR copiado para o P7FXn1hN, qFcGK2GP arquivado); RED2H92: J3BDOT7e excluído (mesmo sinistro); TDG0A13 são
  dois serviços (HDI + parabrisa particular) — legítimo.
- **06/11/2026 — ATZ2D85 Fit (Yelum) parado em FALTA CHEGAR com tudo ✔.** O item FO 74218 GRADE DO PAINEL DO LIMPADOR (TAKAI, atrasado
  desde 22/10) sumiu do checklist (apagado à mão, sem registro na API; a descrição ainda diz 4 FO) e o Butler só dispara no ✔;
  a retirada de 30/10 não reavalia FALTA CHEGAR. A varredura de 10 min passa a olhar FALTA CHEGAR com tudo ✔ → ENCERRADO (→ ENTREGUES
  se tiver nota). Falta saber se a GRADE chegou (não está no card).
- **06/11/2026 — "tínhamos um sistema de proteção para essas exclusões" (ATZ2D85).** A trava de checklist existe e sabe desfazer
  exclusão, mas lê o histórico do quadro pela API — e o Trello não guarda lá `createCheckItem`, `deleteCheckItem` nem
  `updateCheckItem` (confirmado: 12 createCheckItem no webhook hoje, zero no histórico desde 03/11; um item incluído por MCP às
  15:05 também não foi desfeito). Só ✔ e checklist criado/apagado chegavam à trava. Correção: o servidor guarda essas ações do
  webhook (principal e TESTE) em memória e as mescla na resposta de `/boards/{id}/actions` para o robô; `since` por id delas vira
  data (+1 ms). Item apagado volta com a previsão do retrato. O item 74218 GRADE DO PAINEL DO LIMPADOR foi devolvido ao checklist
  FORNECIMENTO do ATZ2D85 à mão (pendente, sem previsão) — equipe confirma se chegou.
- **06/11/2026 — conferência da regra da nota (17h).** 38 cards foram de ENCERRADO para ENTREGUES; 39 ficaram (28 sem nota,
  10 sem item de checklist — regra dos 15 dias —, 1 devolução aberta); nenhum segurado indevidamente. Dois casos de benefício da
  dúvida (AZP3324 ok: FIAT FIPAL TOLEDO e FIPAL TOLEDO são a mesma nota; NPG5429: IMPERIAL coberta por nota sem emitente no nome).
  Refinado: palavras do cadastro de fornecedores (razão social) entram no casamento e notas sobrando contam por emitente.
- **06/11/2026 17h25 — "card entregue faltando nota de compra da oficina volta para ENCERRADO".** Em ENTREGUES: 479 cards, 204 sem
  compra da oficina, 152 com nota, 123 sem nota pelo nome do anexo — 6 do fluxo novo (NRQ8F23, FMR7E11, AZV7F58, BBI3942 wAx4fFXb,
  AYG5I02, BAT9F19) e 117 antigos (mar–set). Weslley: só os do fluxo novo voltam; os antigos ficam na fila do faturamento. Regra
  nova `rc_devolverEntregues_` na varredura; NFS-e sai da contagem (NRQ8F23 tinha saído com a NFS-e da AUTOX cobrindo a DIPAUTO);
  madrugada passa a ler anexos de ENCERRADO (scan de nota vira "NF …" e libera o card).
- **06/11/2026 17h35 — AAZ0E84 Cherokee particular em ENCERRADO com check em aberto.** É a devolução ao ML de 13/10 aguardando NF
  (checklist DEVOLUÇÕES); a compra nova chegou 22/10 e o ✔ direto no Trello levou o card a ENCERRADO antes da regra de 05/11. A
  varredura de 10 min agora reavalia card de ENCERRADO com devolução aberta ou item pendente → FALTA CHEGAR.
- **06/11/2026 17h36 — "sem peça a comprar nem a fornecer vai direto para ENTREGUES".** Card sem item de checklist e sem peça por comprar
  (tudo 🚫, só mão de obra, encerrado sem peças) não fica em ENCERRADO esperando 15 dias: vai para ENTREGUES na reavaliação e na
  varredura (9 cards hoje: BAW0F20, AZQ7D86, SMC5F18, BCV0H02, QCU5097…; o Chevette de 2024 é legado e fica).
- **09/11/2026 — ICT9375 Fusca: três peças com código 0000 viraram uma só na cotação.** A chave da peça é o código quando existe;
  "0000" passou pela regra de código fraco (tem dígito e 4 caracteres) e FAROL, PARALAMA e MOLDURA ficaram com a mesma chave — a
  tela de cotação mostrou "0000 FAROL DIREITO" três vezes e a cotação do farol (ML AUTOLUMENS R$ 144) foi para as três. Agora
  código de enchimento = sem código (chave pela descrição, item sem o 0000, FALTA DADOS pede código real ou ACESSORIO). No card, o
  comprador refaz a cotação do farol depois de publicar (as linhas antigas apontam para a chave 0000 e caem).
- **10/11/2026 — TBX4I16 T-Cross Pilkington.** Weslley: PILKINGTON, CARGLASS, AUTOGLASS e MAXPAR são particulares. O robô tinha
  cobrado orçamento da seguradora e nº da ordem e a cotação foi para PENDENTE AUTORIZAR. Agora esses nomes no lugar da seguradora
  = tipo PARTICULAR (robô e formulário), mantendo o nome no cabeçalho. Weslley (00h57): mover para COTAÇÃO FINALIZADA como os outros particulares, com
  autorização pelo atendente — a varredura passa a levar pedido PARTICULAR parado em PENDENTE AUTORIZAR para COTAÇÃO FINALIZADA.
- **10/11/2026 12h40 — BBQ3D35 Retorno preso em PENDENTE AUTORIZAR.** Duas peças "não cotadas" (cliente vai trazer / não precisa)
  sem saída na aba Autorizar (chip 🚫 escondido pela 2.0 e só da diretoria); Weslley tentou mover à mão e a trava devolveu. Camada
  2.0: peça não cotada ganha o chip 🚫 com o motivo preenchido. Regra de negócio não muda (quem decide continua decidindo).
- **10/11/2026 22h40 — servidor perdeu o Drive/planilha (regra nova do Workspace: sem compartilhamento externo).** A conta de serviço
  segue listada como editora, mas `drive-teste` devolve vazio e `rotina-base` não acha nada. Weslley escolheu a opção 2: o servidor
  age como usuário interno `sistema@unitycs.com.br` por delegação em todo o domínio (`planilha.ts` tokenGoogle: signJwt + troca;
  fallback para a conta de serviço; estado em `/saude` e `/tarefas/google-identidade`). Falta a parte do Admin (passo a passo no
  README do servidor). Robô no Trello não foi afetado; gravações na planilha ficam pendentes até lá.
- **11/11/2026 08h — log das conferências: vai-e-volta robô × robô às 07:00.** A rotina diária (`moverEncerrados_`, 15 dias) mandou 5
  cards sem nota para ENTREGUES e a varredura da nota devolveu todos às 07:10 (EUC2D77, OLM4E55, RHR9A41, BBO2G03, QAX3J48 — nota da
  IMPERIAL faltando); repetiria toda manhã. Agora a saída por prazo passa pela mesma régua (`rc_liberarEncerrado_`); sem nota o card
  fica, sem comentário; card antigo sem item de checklist continua saindo pelo prazo. Log sem falha de gravação/robô desde 06/11; a
  trava desfazendo ✔ manual em item de devolução (BXZ4J84, AAZ0E84, TSGh8EE4) está certa — aviso à equipe: devolução fecha pela aba 📦.
- **11/11/2026 10h15 — publicação do Apps Script bloqueada pela regra nova do Workspace.** O `clasp deploy` falhou com "ANYONE access has
  been disabled by your domain administrator": a implantação web do formulário é "qualquer pessoa, mesmo anônima" e a restrição de
  compartilhamento externo (10/11) impede renová-la (a URL atual seguia respondendo). Solução do Weslley: UO **Sistemas** (dentro de
  UNITY) só com `sistema@unitycs.com.br`, com "Compartilhamento fora da organização: ATIVADO" (restante da empresa continua restrito).
  Workflow rodado de novo: versão 535 publicada.
- **11/11/2026 10h45 — ATV4G70 F350 Tokio: aviso de quem autorizou não chegava ao comprador.** Weslley escreveu na observação geral da
  autorização "peças devem ser compradas pelo CNPJ da WEV para refaturamento…"; ia só para o comentário do card — a aba Compra
  pulava a linha `OBS GERAL`. Agora o servidor devolve `obsAutorizacao` e a 2.0 mostra em destaque no topo das abas do comprador e
  no balão "Registrar a compra". Direto no principal (Weslley: "é grave, preciso ajustar"). 10h57: vale também para a observação
  geral do pedido (consultor/atendente) — mesma faixa, rotulada por origem; a da devolução já tinha aviso próprio.
- **11/11/2026 12h40 — ATV4G70: robô desfez compra do formulário e apagou o PAGAS (monitor das 11:57).** Linha do tempo: 10:57:07
  o Compras registrou a compra (PAGAS criado, card → FALTA CHEGAR); 11:00:12 a trava devolveu para AUTORIZADO COMPRA e apagou o
  PAGAS "criado à mão"; 11:03 outra passagem desfez esse movimento ("sem retrato para refazer"). Causa: deploy do servidor
  (781f12b) às 10:57 — duas instâncias do Cloud Run rodando o ciclo de 1 min, licenças das travas só na memória de cada uma;
  a instância que julgou não era a que tinha a licença (mesmo padrão de BBQ3D35 10/11 e SEB0J49 09:00, sempre na hora de um
  deploy). Correções: (1) licenças (`st_ok_`/`ck_`/`tr_rec_`) na tabela `licenca` do banco, compartilhadas; (2) só a
  instância líder (`robo_lider` em `guardado`, validade 100 s, renovada a cada minuto) roda o robô — ciclo de 1 min e
  ciclo rápido; (3) rede de segurança nas duas travas: comentário do formulário no card até 3 min da ação = ação do
  formulário (`lic_formularioAgiu_`). Weslley refez a compra pelo formulário às 12:38 (PAGAS de volta, 5 itens).
- **12/11 (madrugada)** — Proteção contra exclusão: card **vazio** (sem descrição guardada e sem compra registrada) não é
  mais recriado — voltava só o título com o aviso ♻️ (Weslley: "se eles foram excluídos vazios dá pra manter a exclusão").
  Card com descrição ou compra continua voltando. Evento novo `CARD VAZIO EXCLUÍDO`.
- **12/11 (madrugada)** — Regra CSS (toda peça vira FO) deixa de ser só ZACARIAS: lista `VD_CSS` = ZACARIAS, FANCAR, GERMANO
  (Weslley confirmou as duas; achadas nos títulos dos cards: FANCAR 6, GERMANO 8). Fornecedor do item FO = nome do título.
- **12/11 (manhã)** — RHZ4D88 (O.S. 2270, Yelum): a guarnição comprada no ML estava em devolução (seguradora passou a fornecer,
  NF 5435) e foi registrada como retirada no lugar da peça da seguradora; a grade e o recobrimento que a seguradora mandou a mais
  não tinham onde ser registrados. Correções: (1) compra em devolução leva a marca `↩️ A DEVOLVER dd/MM` no item do PAGAS, não
  entra na retirada e aparece com ↩️ na descrição e no formulário; (2) seção "Chegou peça da seguradora que não está no card?" na
  aba Recebimento (`vdf_incluirColetaFo`, chave `COLETA_FO`) — pendência no DEVOLUÇÕES até a NF/comprovante de coleta.
- **12/11 (11h30)** — ACQ0B71 (10:14–10:17): o Butler (conta do robô) encerrou o card com o checklist completo; em 16 s duas peças
  foram desmarcadas à mão e a trava de coluna devolveu o card para FALTA CHEGAR dizendo "não pode ser movido à mão" com
  menção a @timweslley. A volta estava certa (peça sem ✔); o aviso, não. Agora movimento FALTA CHEGAR → ENCERRADO feito pela
  conta do robô que deixa de valer volta com "↩️ O card voltou… N peça(s) ficaram sem ✔", sem menção (`st_ehRobo_`).
- **12/11 (11h41)** — Weslley: "pode fazer as correções". `COLETA_FO` ligada no principal (`'todos'`), conferida no TESTE nos dois
  aparelhos (ZZT9H01: peça fictícia registrada para coleta, item no DEVOLUÇÕES, fechada com comprovante); aviso da trava de
  coluna (ACQ0B71) publicado. RHZ4D88: a versão do orçamento anexada em 30/10 trazia as 3 peças como fornecidas pela Yelum
  e o robô não agiu (a regra de 03/11 ainda não existia); retirada da guarnição acertada para a peça da seguradora.
- **12/11 (11h50)** — Weslley (RHZ4D88, peças incluídas pela conta do Compras sem registro de quem pediu): "não precisa travar, o
  comprador pode registrar pedidos orais, mas podemos exigir que seja informado quem liberou o pedido". Conta do Compras abrindo
  pedido ou incluindo peça informa quem liberou (balão no envio; nome no comentário e no evento). Só no TESTE
  (`LIBERADO_POR: 'teste'`); principal com `VD_LIBERADO_POR=SIM` e o OK dele.
- **12/11 (12h19)** — Weslley: "pode ligar já e coloca o monitoramento pra avisar". "Quem liberou o pedido" ligado no principal em
  dois passos (chave da tela, depois a exigência no servidor, para o cache do Pages não deixar o Compras sem o balão).
  Não houve teste de ponta a ponta com a conta do Compras antes de ligar — acompanhar os primeiros usos.
- **12/11 (18h30)** — BBW5I86: título com "TOKIO MARINE" cinco vezes. Seguradora com mais de uma palavra não saía do fim do
  título em `vdf_partesTitulo_` e cada edição do pedido colava o nome de novo. Corrigido (o nome inteiro sai, repetido ou não);
  Weslley: "pode".
- **12/11 (19h20)** — Varredura dos 766 cards abertos: 8 com a seguradora duas vezes no título (antes e depois da cor). Regra
  estendida à seguradora de uma palavra (sai depois de separar a cor; "Q5 AZUL AZUL" não muda) e títulos acertados. Weslley: "sim".
- **13/11 (14h20)** — APH8961 e o serão de 12/11 (Compras moveu ~13 cards de ENCERRADO para ENTREGUES e o robô devolveu por falta
  de nota): (a) aba Recebimento — a nota/foto de várias peças lista também as peças que já chegaram (antes vinha vazia em card
  com tudo recebido e o envio ficava preso) + atalho "marcar todas"; (b) Weslley: "WEV ESTOQUE pode dispensar a nota" — peça do
  estoque próprio fica fora da régua da nota (`RC_NF_ESTOQUE`).
- **13/11 (14h40)** — Causa do serão de 12/11: as notas ESTAVAM nos 15 cards, anexadas à mão pelo Compras (arquivo com a chave da
  NF-e, "DANFE", ou só o nome do fornecedor), e a régua só reconhecia nome batizado pelo sistema/rotinas. `rc_nfClasse_` passa a
  reconhecer (leitura do robô); testado com os nomes reais dos anexos dos 15 cards. Weslley: "dar o ok pelas notas anexadas".
- **13/11 (15h20)** — Weslley: "era melhor conferir pelo conteúdo". O aceite da nota pelo NOME do arquivo (14h40, liberou ~19 cards
  de ENCERRADO) sai: a varredura de 10 min agora LÊ os PDFs anexados à mão, batiza os que são nota fiscal e só esses contam
  (`rc_nfCandidata_`/`rc_lerNotasMao_`). Os cards liberados pelo nome são conferidos em ENTREGUES; sem nota de verdade voltam.
- **13/11 (15h55)** — BBW5I86 ("PNEU 215 60 17" incluído como peça comum; Weslley: "podia ter uma opção pra transformar em pneu"):
  botão "🛞 É pneu" na linha da peça cuja descrição começa com PNEU (a tela 2.0 do computador escondia a troca Peça/Pneu):
  troca a linha para pneu e preenche medida, quantidade e marca lidas da descrição. Weslley: "pode".
- **13/11 (16h20)** — Weslley: "não tenho a opção de corrigir uma descrição e/ou código na tela de autorização" → "✏️ Corrigir" na
  aba Autorizar (diretoria; `vdf_corrigirPeca`; vale na hora; cotações e autorização seguem a peça). Só no TESTE
  (`AUT_CORRIGIR: 'teste'`). Também: "RG PEÇAS" cadastrado na aba FORNECEDORES (ARX9B84, card antigo "FORN - DESC").
- **13/11 (16h45)** — BBV4D31 (Ranger, Tokio): pedido da seguradora salvo parcial SEM nº da ordem ficou 7 min em EM COTAÇÃO
  (16h27–16h34) e só foi para FALTA DADOS porque alguém anexou uma imagem. Causa: a conferência do salvar lia o card sem o
  campo Nº Ordem, card com menos de 2 min ficava de fora e o robô só reconfere card com atividade. Agora o salvar passa o nº
  digitado (`_ordemForm`) e a falta vale na hora. Regra de 03/11 (O.S. obrigatória) restabelecida.
- **16/11 (manhã)** — Nota de refaturamento (Weslley: "o consultor informa se será necessário nota de refaturamento; com essa
  opção a compra com o CNPJ fica obrigatória"): opção no pedido novo/edição, marca `**REFATURAMENTO:**` na descrição, aviso ao
  comprador e caixa obrigatória "Comprei com nota no CNPJ…" na compra (servidor recusa sem ela). Só no TESTE
  (`PU_CFG.REFATURAMENTO: 'teste'`, `vdf_refatLigada_`); principal espera o OK.
- **16/11 (09h45)** — Falhas do robô vistas pelo Weslley: BBE0G95 (item antigo do PAGAS lido com o valor "450,00" como
  fornecedor — a régua cobrava nota para sempre; e nota do ML sobrando cobria a DIPAUTO) e AXY2C69 (card 3 semanas em FALTA
  CHEGAR sem nada para chegar: as 2 peças viraram 🚫 não comprar e o FORNECIMENTO ficou vazio).
- **16/11 (10h)** — AVO4E81 (Celta, Yelum): calota no FORNECIMENTO vinda da versão antiga do orçamento (20/10); a de 30/10
  passou a peça para a oficina e o consultor marcou 🚫 não comprar. O robô agora tira o item FO nesse caso.
- **16/11 (10h15)** — Publicadas com OK do Weslley (09h52) as correções de BBE0G95, AXY2C69 e AVO4E81, e a régua da nota
  por peça (BDD4D27: uma nota da OPEN cobria duas peças compradas em lojas diferentes).
- **16/11 (11h)** — Nota indicada por peça (Weslley: "o atendente tem que lançar a nota e indicar a peça que está baixando;
  o automático era só para aquela vez"): a ligação nota ↔ peça passa a ficar guardada, a régua exige nota indicada por compra
  e a aba Recebimento mostra as notas do card para indicar a peça. Só no TESTE (`PU_CFG.NF_PECA`, `vdf_nfPecaLigada_`).
- **16/11 (11h30)** — Nota indicada por peça ligada no principal (OK do Weslley 10h48). Vale para card com todas as compras
  lançadas a partir de 16/11 12h00; os demais seguem a régua por fornecedor. Conferido no TESTE (TST1R16) nos dois aparelhos.
- **16/11 (11h35)** — BBP7A67 (Civic, Zurich): a rotina gravou o fornecimento do emblema às 10h34, no meio de um deploy, e a
  trava desfez às 10h36 (duas instâncias; a rede de segurança pelo comentário não conhecia "atualizou o fornecimento").
  Lista de verbos completada (OK do Weslley 11h30). O "google ok=false" das 10h43 foi do mesmo deploy.
- **17/11 (22h)** — Card sem peça preso (Weslley): SFE3C96 (Pulse, Zurich) ficou 4 dias em EM COTAÇÃO com orçamento só de mão
  de obra importado pelo robô — a regra "sem peça vai para ENTREGUES" exigia item de checklist ou 🚫. Agora card validado sem
  peça nenhuma segue para ENTREGUES. AYZ5A19 (S10, Zacarias) fica: a descrição cita 1 peça de fornecimento sem checklist.
- **17/11 (22h)** — RAM9I31 (Tiggo 2, HDI, O.S. 1924): devolução do radiador do ML aberta em 28/10 não tinha como ser desfeita
  → `vdf_cancelarDevolucao` + botão na aba Recebimento (`CANCELAR_DEVOLUCAO: 'todos'`, OK 22h23). AYZ5A19 (S10, O.S. 2666): o formulário
  adotou o checklist "FORNECIMENTO ZACARIAS" feito à mão e a trava apagou-o com a peça dentro (nome da peça perdido) →
  formulário só usa checklist de nome oficial; trava escreve os itens no comentário antes de apagar.
  OK do Weslley 22h23 para publicar tudo (inclusive o card só de mão de obra → ENTREGUES, SFE3C96). Regra nova: fornecimento
  declarado na descrição sem item no checklist volta para FALTA DADOS (AYZ5A19).
- **18/11 (10h40)** — Weslley: "confere todos os cards em cotação, parece ter anomalia". AYZ5A19 tinha voltado de FALTA DADOS para
  EM COTAÇÃO às 22h30 (a espera de 10 min da regra nova deixava o validador liberar o card e não reconferia) → corrigido.
  ATV4G70 (O.S. 2802) parado em EM COTAÇÃO sem nada a cotar → regra "nada para cotar e peça autorizada → AUTORIZADO COMPRA".
  ARX9B84 (O.S. 2214): orçamento da CARROCERIA (Cilia 1973851) entrou como complemento no card do CASCO (1973850), mesmo nº de
  sinistro → a rotina do Cilia passa a comparar nº do orçamento + cobertura antes de anexar.
- **18/11 (18h30)** — UBD7A27 (Tracker HDI): item FO de peça 🚫 ficou 5 dias segurando o card porque a regra só usava a leitura
  guardada do orçamento → passa a ler o anexo na hora. O PDF do laudo 2.1 que a rotina anexou em 11/11 tem acentos quebrados e o
  robô não o reconheceu como orçamento (a ver na rotina).
- **18/11 (20h)** — Weslley: "checa as colunas antes de entregue, tá aparecendo muita coisa". TBD4H07 ia e voltava entre ENCERRADO e
  ENTREGUES (nota repetida contava como sobra; "VW CAS" não batia com "VW CASCAVEL") → régua corrigida.
- **19/11 (00h30)** — Publicadas a régua (anexo repetido, "VW CAS"), "WEV" dispensa nota (RNG0J11). Lendo o histórico do monitoramento de
  hora em hora (não vinha sendo acompanhado nesta sessão): ACZ5D61 perdeu o item FO DEFLETOR SUP DO RADIADOR em 18/11 08h08
  (comparação por descrição) → corrigido (posição tem de ser a mesma) e item reposto.
- **19/11 (01h10)** — Padronização de nomes sob demanda (`vdf_padronizarAnexos`): foto com nome escrito por alguém ("ORDEM DE SERVIÇO 2616")
  não vira mais "📸 PLACA · dd/MM" (só nome automático: trello123…, WhatsAppImage…, IMG-…-WA…); "↩️ NF DEVOLUÇÃO …" entra no padrão (BBN4J04).
- **19/11 (01h30)** — Nota de refaturamento ligada no principal (Weslley 01h03: "aplique no principal a alteração pendurada no testes"): `PU_CFG.REFATURAMENTO: 'todos'` e `vdf_refatLigada_` ligada por padrão. RNG0J11: compra do líquido relançada (complemento liberado pelo atendente). BCT3G24: PDF do laudo HDI 5.0 trocado pelo legível.
- **19/11 (01h50)** — Ligados no principal (Weslley 01h22: "os 2"): **corrigir código/descrição na aba Autorizar** (`AUT_CORRIGIR`) e
  **foto obrigatória da peça particular/retorno sem código** (`FOTO_PECA`) — chaves em 'todos' e servidor ligado por padrão
  (desligar: `VD_AUT_CORRIGIR=NAO` / `VD_FOTO_PECA=NAO`). Conferência das diretrizes visuais no TESTE (celular e computador): 3 acertos de
  aparência na camada 2.0 (toque de 44 px na miniatura e nos links de anexo; nº da peça como selo na aba Autorizar; letras de 12 px no topo).
- **19/11 (08h20)** — Régua por peça não vale para marketplace (Mercado Livre/Shopee): ATP5105 (O.S. 2045) saiu de ENTREGUES à 01h40
  porque a nota de um vendedor do ML trazia o código da peça e a de outro não. Marketplace volta à regra da nota pelo nome.
- **19/11 (09h30)** — Devolução **sem nota** (Weslley, FMR7E11 Volvo XC60 · O.S. 2415: farol comprado no Mercado Livre e devolvido, sem
  nota de compra nem de devolução): `vdf_dispensarNfDevolucao` (só diretoria, motivo obrigatório) fecha o item do checklist DEVOLUÇÕES com
  "· sem NF de devolução dd/MM (motivo)". Botão "Fechar sem nota" na aba Recebimento atrás de `PU_CFG.DEV_SEM_NF: 'teste'`.
- **19/11 (10h10)** — Card de concessionária (CSS): reler o orçamento pelo formulário (`vdf_lerAnexoCard`) já devolve tudo como fornecimento —
  a tela mostrava "passou de fornecida para oficina" nas 16 peças do TBA8F60 (Onix Zacarias, O.S. 2955). FMR7E11: devolução fechada sem nota → ENTREGUES.
- **19/11 (11h00)** — Régua da nota: fornecedor digitado com uma letra diferente em outra compra do mesmo card ("GAUCHO FOZ" × "CAUCHO FOZ",
  AZV7F58 Clio · O.S. 2363) conta como o mesmo fornecedor — o card ficava em ENCERRADO pedindo uma nota a mais.
- **19/11 (11h15)** — Devolução para o estoque próprio (WEV / WEV ESTOQUE) não exige NF de devolução (Weslley, ATP5105 Gol · O.S. 2045):
  `rc_devolucoes_` já devolve a devolução como resolvida; a tela mostra "estoque próprio — não precisa de nota de devolução".
- **19/11 (11h40)** — Botão "Fechar sem nota" (devolução sem NF, só diretoria) ligado no principal (Weslley 11h19: "ok habilitar"); no celular os
  balões de devolução (cancelar / fechar sem nota) viraram painel que sobe de baixo, com botões de 48 px.
- **19/11 (11h55)** — "Fechar sem nota" (devolução sem NF) liberado para quem registra recebimento no card (Weslley 11h38), não só a diretoria.
  Título do card: seguradora no meio do nome do carro (TBA8F60 "ONIX BRADESCO ZACARIAS BRANCA BRADESCO") deixa de repetir.
- **19/11 (14h20)** — Servidor: leitura da planilha (TRAVA/EVENTOS para o banco) tenta de novo com a delegação quando dá 403 — o erro "espelho planilha 403" do monitor (16/11) vinha da queda momentânea para a conta de serviço logo após deploy. Ramo `planilha-403-retry`, entra na próxima publicação.
- **19/11 (16h15)** — Vai-e-volta de 9 cards ENTREGUES↔ENCERRADO às 15h20/15h30 (monitor 15h57): a limpeza da aba ANEXOS apagava tudo
  antes de regravar e a varredura da régua da nota decidiu sem os códigos lidos das notas. Limpeza grava antes de apagar a sobra;
  sem as leituras (`vd_anxIndisponivel_`) a régua não move card. Junto: leitura da planilha pelo servidor tenta de novo no 403.
- **20/11 (09h45)** — Banco (Neon) sem cota desde 19/11 22h40: o agendador não conseguia ler a marca "já rodou hoje" e rodava a rotina
  diária + relatório de exceções a cada minuto (180+ e-mails). Marca também na memória da instância; com o banco fora, a diária só
  roda na 1ª hora depois do horário dela.
- **20/11 (10h05)** — Neon com plano pago (Weslley, 09h53; fica no Neon). Servidor: a migração/partida do banco tenta de novo a cada 30 s — a instância que subiu com o banco fora ficava respondendo "banco ainda iniciando" para sempre.
- **20/11 (10h20)** — Anexo repetido: quando a nota subida pelo formulário é o mesmo arquivo de um PDF sem nome de nota já no card, o que fica herda o nome da nota (QJB6D45 Fusion ficou preso em ENCERRADO com a nota da RUFATO como "241958.pdf").
- **24/11 (09h50)** — "Enviar para a diretoria autorizar" (Weslley, QNC6B37 Peugeot 208 particular · O.S. 2959): `vdf_enviarDiretoria` põe a etiqueta
  APROVAÇÃO DIRETORIA e leva o card de COTAÇÃO FINALIZADA para PENDENTE AUTORIZAR; o robô não o devolve enquanto tiver a etiqueta e o
  lembrete cobra a diretoria. Botão na aba Cotação/Autorizar atrás de `PU_CFG.ENVIAR_DIRETORIA: 'teste'`.
- **24/11 (10h00)** — "Enviar para a diretoria" ligado no principal (Weslley 09h29) e, com a etiqueta APROVAÇÃO DIRETORIA, só a diretoria autoriza. REL5J72: pneu e roda deixaram de ser particulares; roda lançada como WEV ESTOQUE (R$ 1,00) e recebida.
- **24/11 (15h30)** — Mesmo código em duas linhas do orçamento (SEB5A18 S10 HDI · O.S. 2728: adesivo da lateral DIREITA e ESQUERDA da caçamba, código
  25798301): cotação/autorização/compra andam pelo código e as duas viravam uma. Agora as linhas são juntadas (`vd_juntarMesmoCodigo_`):
  uma linha, quantidade somada, descrição "… DIR E ESQ …".
- **25/11 (SEB0J49 TRACKER ALLIANZ, O.S. 2840)** — Compra travava em PENDENTE AUTORIZAR mesmo com "quem liberou" e motivo preenchidos (regra de 07/10: compra só depois de a autorização ser enviada; a tela mostrava os campos e o botão ficava em "Falta a autorização"). Weslley: o fluxo de compra fora da autorização tem de seguir. Agora, com a cotação no card (PENDENTE AUTORIZAR / COTAÇÃO FINALIZADA), a compra entra com o motivo em cada peça, fica como FORA DA AUTORIZAÇÃO (comentário menciona a diretoria, inclusive no Salvar parcial) e o card segue para FALTA CHEGAR. Conferido no TESTE (ZZT9C01, computador) e **ligado no principal às 16h31** (Weslley: "pode"); desligar: `COMPRA_ANTES_AUT: 'teste'` + `VD_COMPRA_ANTES_AUT=NAO`.
- **27/11** — Fornecedores cotados que **não têm a peça** (NT) só apareciam na aba Cotação; quem autoriza não via. Agora entram na faixa amarela do topo ("Cotados que não têm a peça: …"), junto das demais observações, em todas as abas do comprador/diretoria (não no balão da compra). Só exibição; chave `NT_AVISO` — conferido no TESTE (computador e celular) e ligado no principal às 12h35 (Weslley: "pode fazer").
- **27/11** — Dados do carro (modelo, ano, motor, chassi, cor, seguradora, sinistro) não apareciam para quem cota, autoriza e compra — nem no "Detalhes"; era preciso abrir a edição do pedido ou o card. Bloco **Carro** fixo no topo das abas do comprador/diretoria, com botão Copiar no chassi e "não informado" no campo vazio. Só exibição; chave `CARRO_TOPO` — conferido no TESTE (ZZT9C01, computador e celular) e ligado no principal às 12h35 (Weslley: "pode fazer").
- **27/11 (ATP5105 GOL PRATA PORTO)** — Pedido novo de **retorno** pelo botão "Card novo … (retorno interno)": no envio o aviso "Já existe card aberto… criar OUTRO card?" repetia a pergunta, com "Atualizar o card…" em azul (um toque ali abria o card antigo no lugar do retorno). Vindo desse botão, com o tipo em Retorno, o envio segue direto; continua perguntando se já houver card de RETORNO aberto para o carro. Chave `RETORNO_DIRETO` — conferido no TESTE (ZZT9C01) e ligado no principal às 18h20 (Weslley: "Ligar no principal").
- **27/11** — Aba Autorizar: o **consultor** passa a ter o 🚫 Não comprar com motivo (ex.: "cliente não autorizou") nas peças que ele autoriza — antes só a diretoria tinha, e o consultor precisava abrir a edição do pedido. **Particular puro** (não retorno) em que todas as peças ficaram 🚫, sem nada autorizado, comprado, fornecido ou em devolução, é **arquivado** com o comentário "🗄️ CARD ARQUIVADO" (Weslley decidiu: vale no lugar do ENTREGUES da regra de 06/11 para esse caso); havendo outras peças, fluxo normal. Chave `NC_CONSULTOR` + `VD_NC_CONSULTOR` — conferido no TESTE (TST7N27, computador, login da diretoria) e ligado no principal às 23h37 (Weslley: "Pode"); falta conferir com login real de consultor e no celular.
- **01/12 (UBJ9J41 ONIX · O.S. 3200)** — Orçamento detalhado do Soma/Porto (regulação BrasilReg) **liberado só de mão de obra** (só "PEÇAS - RECUPERAR" / "MONTAGEM - DESMONTAGEM" / serviços, sem "PEÇAS - TROCA" nem lista de fornecidas) não era reconhecido: o robô cobrava "orçamento autorizado", o formulário travava em "Falta o orçamento" e o card ficava preso em FALTA DADOS. O leitor passa a reconhecer como WEBSOMA com zero peça e a marca `soMaoDeObra` (só com "LIBERADO" no documento); a validação aceita como orçamento autorizado, grava a linha "só mão de obra" e o card segue pela regra de 06/11 e 17/11 (nada a comprar nem a receber → ENTREGUES). PDF recente não reconhecido pelo leitor antigo é relido uma vez (`VD_LEITOR_V` 12). Falha de leitura — direto no principal (Weslley: "pode fazer direto no principal e verificar").
- **01/12 (19h30)** — **Custo detalhado da cotação** (Weslley: "preciso ter campos de custo separado por custo da peça, frete, e impostos, precisamos somar também… peça frete e imposto bastam"): cada cotação ganha Frete e Impostos (por unidade, opcionais) e o Custo total somado; o total passa a ser o valor da cotação (autorização, compra, PAGAS e economia contra o orçamento usam o total, sem mudar as contas). Frete de um fornecedor para várias peças é rateado pelo servidor (valor × quantidade). A abertura fica na linha da cotação ("🧾 PEÇA … + FRETE … + IMP …"), na vitrine, em selo nas três abas e em três colunas novas da aba EVENTOS. Linhas antigas = tudo é peça. Chave `CUSTO_DETALHADO` + `VD_CUSTO_DET` — **só no TESTE**; fases 2 (sugestão de impostos) e 3 (conferência com a nota) ficam para depois. Na fila, logo depois: comprador poder marcar 🚫 Não comprar (ATV4G70 ficou um dia em AUTORIZADO COMPRA esperando a diretoria).
- **01/12 (UBJ9J41 · AVZ3I63)** — Três acertos pedidos pelo Weslley, direto no principal: **(1) seguradora pelo orçamento (regra geral: "manter a unidade dada pelo consultor e corrigir a seguradora pelo orçamento")** — quando o orçamento do card nomeia a seguradora sem dúvida (rótulo "Seguradora: NOME" do Soma/Porto ou um único "NOME Seguros/Seguradora" do Cilia) e o card traz outra seguradora conhecida, o robô corrige descrição, título e campo, comenta "🔁 Seguradora corrigida pelo orçamento" uma vez por orçamento (se a diretoria voltar atrás, não insiste); não mexe em PARTICULAR/RETORNO, em card cuja "seguradora" não é da lista (concessionária) nem na unidade; chave `VD_SEG_ORC` (NAO desliga). **(2) pneu** — a marca escrita depois da medida ("PNEU 265/65R17 ROADCRUZA RA1100") passa a ser lida; antes o card pedia "categoria ou marca" com a marca no orçamento. **(3) card só de mão de obra** importado pelo robô sem a marca de M.O. agora aceita edição pelo formulário (seguradora, ordem, unidade) e ganha a marca; o robô também grava a marca ao importar esse orçamento em card que já tinha a linha "nenhuma peça". `VD_LEITOR_V` 13.
- **01/12 (20h45)** — Custo detalhado: **avaliação independente antes de ir ao principal** (Weslley: "faça uma avaliação independente sua, gpt e gemini") — agente de QA, agente de design/acessibilidade, GPT e Gemini. Os quatro acharam o mesmo defeito no rateio do frete por fornecedor (frete negativo na última peça; a linha gravada perdia o prazo — caso de R$ 63,61 em 5 peças) → rateio refeito (para baixo, por unidade, sobra só onde cabe) com testes dos casos. Também: frete em dois lugares recusado; servidor recusa frete/impostos em quadro sem a chave; tela segura o envio se a coleta falhar; quantidade ≠ 1 mostra "N peças = total" e pede o valor de 1 peça; campo inválido vermelho também no celular; rótulo "Peça" mantém o "orç."; selo com "impostos" por extenso. Segue **só no TESTE**.
- **01/12 (21h30)** — Custo detalhado, pedidos do Weslley depois da avaliação: frete/impostos podem ser digitados **das N peças juntas** (padrão) ou de 1 peça — o servidor divide; **frete do pedido redividido na autorização** quando só parte das peças fica com o fornecedor ("não é possível recalcular automaticamente o frete diluindo o valor na peça autorizada?" — marca `· 🚚 PEDIDO <id> R$ <frete>` na cotação e `vdf_freteRedividir_`); a **cotação nova da indisponível** tem os três campos ("peça substituta precisa também ter as 3 infos"). Só no TESTE; teste de ponta a ponta no card ZZT9C01 🧪 antes de o Weslley autorizar a ida ao principal.
- **01/12 (21h10)** — **Custo detalhado ligado no principal** (Weslley: "após novo teste de ponta a ponta dar como ok podemos levar ao principal"; economia contra o orçamento fica sobre o total; régua das notas passa a comparar com o valor da peça). Teste refeito no TESTE pela tela (ZZT9C01, peças TESTE0004 ×2 e TESTE0005): cotação com frete do pedido R$ 30 (12 + 18), autorização só da peça ×2 com o fornecedor → frete redividido (R$ 56,00 → R$ 65,00 por peça), compra da outra peça, cotação indisponível com substituta 52 + frete 6 + imposto 1 das 2 juntas → R$ 55,50; celular conferido (campo inválido vermelho com o texto). Junto: a peça comprada mostra a abertura na vitrine; o aviso "frete não redividido" só sai quando o envio mexe no pedido; `CUSTO_DETALHADO: 'todos'` e `VD_CUSTO_DET` ligado por padrão (voltar: `'teste'` + `VD_CUSTO_DET=NAO`).
- **01/12 (21h20)** — **Comprador marca 🚫 Não comprar** (Weslley, ATV4G70 F350 · O.S. 2802: "meu comprador deve poder marcar isso também, hoje isso só eu posso"; depois: "pode fazer"): em qualquer peça da oficina ainda não comprada, com motivo; só essa marca (não autoriza nem marca complemento). Tela: botão na aba Autorizar e caixinha "Não vamos mais comprar esta peça" no cancelamento da compra (cancela e marca num passo só). Chave `NC_COMPRADOR` + `VD_NC_COMPRADOR` — **só no TESTE**; a regra do servidor tem teste automático com a conta do Compras simulada (não há login do Compras para conferir pela tela).
- **01/12 (21h35)** — **Não comprar do comprador ligado no principal** (Weslley: "pode", depois do teste no card ZZT9C01 do TESTE): `NC_COMPRADOR: 'todos'` e `vdf_ncCompradorLigada_` ligada por padrão (`VD_NC_COMPRADOR=NAO` desliga). Mesma sessão: preços da cotação nova lado a lado (Peça | Frete | Impostos | Custo total) e botão do não comprar só em peça não comprada.
- **01/12 (22h)** — Varredura do monitor (16/11 a 01/12, 141 execuções) × diário: 7 tipos sem tratamento. Feitos os dois que notificam a equipe errado, **só no TESTE**: aviso ⚠️ FALTA DADOS sem rajada (`VD_FD_CALMA`) e lembrete ⏰ com data antiga quando o card volta à coluna (`PZ_COL_REVALIDA`). Ficam na fila: anexos ✏️/💰 duplicados na criação, RHH0C51 vai-e-volta ENTREGUES↔FALTA DADOS, movimento em dobro formulário × robô, "💰 0 cotação(ões)", card arquivado que volta de coluna (MME1B45), etiquetas da queda do banco de 20/11.
- **01/12 (22h40)** — Link do formulário anexado uma vez só (`VD_LINK_UNICO`, só no TESTE): releitura dos anexos na hora de anexar + limpeza do repetido na passada de hora em hora (jrwkuGdz, nQ3Z4VUq em 01/12).
- **01/12 (22h50)** — Investigação das pendências do monitor (agente, só leitura): RHH0C51 = leitura em lote da TRAVA ficava com a última linha do card (corrigido, vale no principal); "💰 0 cotação(ões)" = envio só com observação/justificativa (texto novo, só TESTE, `VD_COT_RESUMO`); movimento em dobro no recebimento = regra do Butler (pendente de decisão do Weslley); queda do banco de 20/11 = etiqueta tirada de card (PARADO/CONFERIR FATURAMENTO), reposta pela diária seguinte — 50 cards de ENTREGUES conferidos sem resíduo.
- **01/12 (23h55)** — Teste real no TESTE (card eEuGxWuH · ZZT9D01, agente): aviso ⚠️ FALTA DADOS — mesma lista não repete (passou), lista diferente em menos de 5 min é segurada (passou); o aviso do estado final pelo ciclo NÃO pôde ser visto porque **o robô do servidor só roda no quadro principal** (contexto ROBO em `servidor/src/gas/ponte.ts`; no TESTE só o formulário reage). Ajustes feitos por causa do teste: o salvar não marca o card como conferido quando o aviso foi segurado, e o ciclo revisita os cards de `VD_FD_PEND`. Entrada na coluna (`PZ_COL_REVALIDA`) e link único (`VD_LINK_UNICO`): só teste automático. Nada disso ligado no principal.
- **02/12 (00h05)** — Weslley: "1 e 2" → ligados no principal os quatro acertos do monitor (aviso ⚠️ sem rajada, entrada na coluna, link único, resumo da cotação); cada um desliga com a chave em `NAO`. Acompanhar pelo monitor de 02/12 (primeiro ciclo relê a entrada na coluna dos cards com atividade).
- **02/12 (00h15)** — Butler do principal conferido (só leitura, nada alterado): a regra FALTA CHEGAR → ENCERRADO já tem a condição da lista; o movimento em dobro vem do atraso de segundos do Butler. Fica para decisão: desligar a regra ou o robô curar na hora.
- **02/12 (00h15)** — Weslley: "Desligar o Butler" → regra "all checklists completed in FALTA CHEGAR → ENCERRADO" desligada no quadro principal (não apagada). Motivo: movimento em dobro com o formulário (AZY4984 18/11, RNG0J11 19/11). Acompanhar no monitor se algum card fica em FALTA CHEGAR com tudo ✔ por mais de 10 min.
- **02/12 (20h20)** — Weslley (AXJ3164 · TnKjdkEX, pneu "IMPORTADO" sem marca em PENDENTE AUTORIZAR): **pneu de seguradora precisa da marca**; a regra antiga (categoria ou marca) fica só para particular; vale do AUTORIZADO COMPRA para trás; **direto no principal** ("2 direto no principal"). Formulário recusa, robô manda para FALTA DADOS, varredura devolve os cards já cotados/autorizados; pneu comprado fica como está. Desliga com `VD_PNEU_MARCA=NAO`. Acompanhar no monitor quantos cards voltaram para FALTA DADOS.
- **07/12 (20h)** — Weslley (APZ6563 · nrXT7raT, Parati Mapfre: orçamento Cilia com o chassi errado, card devolvido a FALTA DADOS sem saída): **chassi diferente do anexo passa a ser confirmado no formulário** (pergunta ao salvar; `VD_CHOK_<card>`; comentário ✅ CHASSI CONFIRMADO); o robô não devolve mais o card depois da confirmação. Escolheu "confirmar no formulário" (qualquer um que edita) e "direto no principal". Desligar: `VD_CHASSI_CONF=NAO`.
- **10/12 (14h30)** — Weslley (BCB8218 HB20 · card 4813, foto do balão "O retorno vai num card próprio"): "transformar peça de particular ou seguro para retorno — peça paga copia, manual (seguro ou particular) transfere". Balão do Retorno vira lista de peças com 📋 Copia / ➡️ Transfere; card de retorno pelo caminho de sempre; peças transferidas saem do card de origem depois que o retorno é criado. Chave `RETORNO_PECAS: 'teste'` (principal só com OK).
- **10/12 (15h10)** — Weslley: "levar as cotações e manter em cotação" → as cotações das peças levadas ao retorno são gravadas no card novo como salvar parcial (fica em EM COTAÇÃO). Continua `RETORNO_PECAS: 'teste'`.
- **15/12 (17h)** — Weslley (APP1J43 Focus SURA 283819.1, só mão de obra, O.S. 3335 sem card: a base trazia PNEU GODRIDE 195/65 R15 e um suporte do para-choque marcados como estimativa, a API recusou duas vezes): "ajustar o robô" → `cl_pecasParaOrc_` ignora as linhas com `cobertura` "estimated" (`CL.COBERTURA_FORA`); vale para o anexo do Cilia, a base da Rotina (`vdf_pecasDaBase_`) e a checagem de só mão de obra. Falha de leitura: direto no principal.
- **15/12 (17h40)** — Weslley: "um filtro no formulário onde tem as peças, pra filtrar por tipo, comprada etc." → barra de filtro nas abas Cotação, Autorizar e Compra (situação com contagem, tipo, quem paga, busca); volta para "Todas" antes de enviar. Só aparência (camada 2.0). Chave `FILTRO_PECAS: 'teste'` (principal só com OK).
- **15/12 (17h20)** — Filtro de peças, versão do plano aprovado ("Pode fazer no TESTE"): a barra da sessão anterior (só Cotação/Autorizar/Compra, `display:none`) foi trocada por uma só para todas as abas com peça (Pedido, Cotação, Autorizar, Compra, Recebimento, Retirada), botões de várias escolhas, painel de baixo no celular, peça escondida sem `display:none` (o "o que falta" continua contando) e balão antes de enviar com peça escondida. Continua `FILTRO_PECAS: 'teste'`.
- **16/12 (05h)** — Weslley: "O nome do fornecedor tem um campo muito grande. A marca de peça também deve ter uma lista suspensa sugerível como no fornecedor, o nome da peça também quando digitado" e "a linha da peça está ocupando um espaço vertical muito longo" → camada 2.0 "campos da peça": cotação nova numa linha (406–464 → 312 px), listas de sugestão na marca e na descrição, peça do pedido no computador de 269 → 151 px e peça aberta no celular de 898 → ~748 px. Só aparência. Chave `CAMPOS_PECA: 'teste'` (principal só com OK).
- **16/12 (02h)** — Filtro de peças, pedidos do Weslley: Situação e Tipo sempre à vista; "o nome dos filtros deve ser o mesmo do botão" (nomes por aba) e "pode ser uma escolha do usuário, filtrar ou organizar" (modo Organizar, guardado no aparelho); "fazer um teste independente antes de me propor no principal". O teste independente achou o Enviar pedido da coluna do lado (computador) sem o balão das peças escondidas (a regra da coluna limpava o filtro antes) — corrigido; também busca em qualquer ordem, só espaço não conta, aviso de parte vazia. Reteste: balão ok no Pedido (computador e celular) e no Recebimento. Continua `FILTRO_PECAS: 'teste'`.
- **16/12 (05h20)** — Weslley: "A linha de pedido pode ser mais compacta, tá feio" e "temos diretrizes de layout e design, está obedecendo?" → peça do pedido no computador com lista larga em 2 andares (124 → 88 px): botão "📷 Foto" no fim da 1ª linha, coluna da foto com largura fixa para alinhar os campos entre as peças; mantidas as decisões de 14/10 (cores dos tipos, Excluir vermelho escrito, Não comprar em 2 linhas). Continua `CAMPOS_PECA: 'teste'`.
- **16/12 (05h30)** — Filtro de peças, avaliações independentes de design (6,5) e acessibilidade (8) que deviam ter vindo antes de mostrar ao Weslley ("eu não preciso ficar te lembrando"): corrigidos "Chegou tudo"/"marcar todas" com peça escondida, barra mais baixa, aviso de parte vazia com Limpar, contraste das bordas, painel do celular (X, busca no alto, aviso falado), fundo inerte; barra só com 5 peças ou mais. CLAUDE.md: as duas avaliações passam a ser obrigatórias antes de mostrar qualquer mudança de tela. Continua `FILTRO_PECAS: 'teste'`.
- **16/12 (06h30)** — Filtro de peças: 2ª e 3ª rodadas das avaliações (design 8, acessibilidade 8,5), correções em 0b11d96 e a5cd38c, prints no Drive. Ainda só no TESTE; principal espera o OK do Weslley.
- **16/12 (06h45)** — Filtro de peças LIGADO no quadro principal (`FILTRO_PECAS: 'todos'`), com o OK do Weslley ("Ligar no principal").
- **16/12 (05h45)** — Weslley pediu a avaliação independente de design e acessibilidade dos campos da peça ("Rodar a revisão"): nada bloqueia; corrigidos a ordem do Tab da cotação nova (Link → Obs. → Print, Cancelar por último), os rótulos cortados no celular e do código no computador (voltam a quebrar linha), a Marca mais larga na cotação em tela estreita e o botão da foto com o número da peça para o leitor de tela. Continua `CAMPOS_PECA: 'teste'`.
- **16/12 (06h43)** — Weslley: "Ligar no principal" → `CAMPOS_PECA: 'todos'` (campos da peça valendo no quadro principal; filtro de peças ligado no mesmo horário pela outra tarefa, mantido).
- **16/12 (07h30)** — Weslley: "Faça um teste completo com um card teste no principal e avalie independentemente" → dois cards de teste no quadro principal (ZZT9P16 🧪 e ZZT9P99 🧪): Pedido → Cotação → Autorizar → Compra → Recebimento → Retirada, no computador e no celular, com o filtro, o Organizar e os campos da peça. Avaliação independente: design 7,5 (filtro) e 6,5 (campos), acessibilidade 8 e 8,5; reavaliação depois das correções 8,5 e 8, acessibilidade 8,5 e 9. Corrigidos (4e92bec…c237816): dica da placa sobre o cabeçalho do pedido, Corrigir da Autorizar na linha do título, faixa branca da peça sem Chegou no celular, campos da cotação em 560–779 px (fornecedor mais largo, Custo total alinhado), "Limpar filtro", botão do celular com "Organizado por …", títulos dos grupos para o leitor de tela (`aria-description`), dica do Tab, barra fica à vista ao trocar de modo em lista curta, aviso no singular. Ficou como sugestão: encurtar o texto de ajuda do Custo total. Os dois cards foram arquivados; prints no Drive (Teste completo no principal 16-12).
- **17/12 (01h50)** — Weslley: "Ajusta rotina pra colocar o @ certo" (BCK3G47, SFF0D64, AXU5J21: campo Consultor nascia "@sidi"; AIQ7948 com "@conferente85", fora do quadro). Causa: `vd_criador_` aceitava qualquer texto do campo com cara de usuário e `cf_valores_` gravava "@" + texto. Agora o campo só vale com membro do quadro; apelido que bate com um membro só vira o @ dele (sidi/SID → @sidcleimalmann1); o resto cai em quem criou o card; o cache do criador guarda o texto do campo e recalcula quando ele muda (`vd_criador2_`). Correção de leitura de nome, direto no principal. Desligar: `VD_CONSULTOR_MEMBRO=NAO`. Teste `consultorCampo.test.ts`.
- **21/12 (10h40)** — Weslley (aviso "script cheio": Propriedades em 403 KB de ~500 KB, subindo ~6 KB/dia): limpeza diária passa a apagar `VD_DESC_`/`VD_DUP_`/`VDF_AUT_ENV_` de card fechado, `PZ_DIA_` velho e `MG_REL`/`TST_PRINCIPAL_REL`; `AX_MAD_REN` até ~3 KB; `QT_DIA_` 3 dias. Direto no principal (só limpeza, OK dele). Próximo passo combinado: tirar `PZ_COL_`/`PZ_AT_`/`SLA_` das Propriedades (TESTE primeiro).
- **21/12 (11h20)** — Item 2 do mesmo aviso: estado por card (`PZ_COL_`/`PZ_AT_`/`SLA_*`) vai para a aba ESTADO da planilha (`Estado.gs`, `est_props_`), ligado só no TESTE; no principal fica atrás de `EST_ABA = SIM`, esperando o OK do Weslley depois da conferência no TESTE.
- **21/12 (16h00)** — Weslley (LMR7G19 GLE 63, card ZZ3OeYaC): "preciso poder mudar pra particular mesmo depois de comprada". No "Editar/Incluir peça" a diretoria passa peça JÁ COMPRADA entre seguradora e particular (antes: "cancele a compra primeiro"); a compra (PAGAS) continua no card e o aviso diz isso. O servidor já aceitava (diretoria não passa pela trava de peça). Chave `PU_CFG.PART_COMPRADA` = `todos` por pedido dele ("altere a configuração para eu poder fazer isso"); voltar: `teste`. Sem conferência no TESTE nem revisão de design/acessibilidade (mudança só de regra, sem tela nova).
- **21/12 (17h20)** — Weslley (TCL9H02 S10, forro do teto devolvido ao WEV ESTOQUE: "pq fica pendente a nf de dev da wev? sendo que ela foi desobrigada?"; OK "PODE"): a regra de 19/11 já tirava a devolução ao estoque próprio da trava de coluna, mas o item do checklist DEVOLUÇÕES nascia "aguardando NF" sem ✔, o ⏰ de NF de devolução ia cobrar e o botão "sem NF" recusava ("já resolvida"). Agora o item ao WEV/WEV ESTOQUE já nasce ✔ "sem NF de devolução dd/MM (estoque próprio)", o ⏰ não cobra e o botão fecha os itens antigos. Direto no principal com OK dele.
- **22/12 (23h50)** — "PEÇA NOVA" falsa em 13 cards às 23h38 (ICT9375, BBV4D31, RHR3E14, SEB5A18…; OK do Weslley para publicar: "1 sim"): a pré-leitura da aba TRAVA falhou, ficou guardada e as 77 leituras do ciclo falharam juntas; sem a completa, `vd_conferirPosCotacao_` julgou a vitrine e mandou os cards de ENCERRADO/ENTREGUES para FALTA DADOS (voltaram sozinhos até 23h41). Agora card só com a vitrine espera o próximo ciclo, erro de leitura não vai para o cache da completa e a pré-leitura que falhou é refeita (`ponte.ts`). Falha de leitura: direto no principal. Teste `vitrineSemCompleta.test.ts`. **Pendente antes de `EST_ABA=SIM`**: no principal o servidor não cria aba nova (`aba.criar`) e descarta a gravação, mas a migração apaga as Propriedades — criar a aba ESTADO antes.
- 23/12 (00h15) — Weslley: "otimizar código e execução possível sem perda de função". Medido em `/tarefas/execucoes`: o tempo do salvar é fila de leituras do MESMO card (~0,2 s cada) e, na varredura do robô, 12 colunas em fila. Novo `servidor/src/gas/adiantar.ts`: o servidor lembra as leituras que cada função pede em seguida e dispara em paralelo; o código do robô não mudou (não gasta versão do Apps Script). Desligar: `ADIANTAR_LEITURAS=NAO` no Cloud Run. Conferir em `/tarefas/execucoes` → `ops.adiantadas` (n = usadas, ms = disparadas à toa).
- 23/12 (00h45) — Weslley: o robô tratava "farol de milha" e "farol" como a mesma peça com o lado igual. Causa: `cp_similar_` aceita metade das palavras em comum (FAROL × FAROL MILHA = 0,5). Corrigido na própria `cp_similar_` (Complemento.gs); teste `servidor/test/farolMilha.test.ts`. Comparados 17.020 pares de nomes antes/depois: só mudou farol × farol de milha/neblina/auxiliar. Em aberto: `mg_mesmaBase_` (Migracao.gs, pedido ANTIGO em texto livre) é mais solta de propósito e ainda junta os dois.
- 23/12 (memória no banco, ETAPA 1) — Weslley: a memória do robô (Propriedades do Script, limite de 500 KB do Google; medido 390 KB) deve ir para o banco. Nesta etapa o Google continua valendo e nada é lido do banco: `servidor/src/gas/memoria.ts` grava também em `memoria_robo` (migração 012) o que o servidor manda para o Google e compara os dois lados a cada 30 min (`memoria_conferencia`, só contagens). Diferença só conta se a mesma aparece em duas conferências seguidas; aí é registrada e o banco é acertado pelo Google. Token, chave e senha não são copiados. Falha do banco não chega ao robô. Desligar: `MEMORIA_BANCO=NAO`. Acompanhar: `GET /tarefas/robo/memoria`. Teste `servidor/test/memoria.test.ts`. Não mexe em `apps-script/`. Próximas etapas (ler do banco; limpar o Google) só com OK do Weslley e depois de dias sem diferença.
- 23/12 (revisão do formulário, 1º GRUPO) — gravações que apagavam dado ou furavam permissão e respondiam "ok", reproduzidas em simulador (frequência em produção não medida). (1) leitura da TRAVA falhou → `vdf_comCompleta_` tenta de novo e recusa (toda gravação do formulário e o abrir card); (2) `vdf_valoresOrcamento` trava e relê o card antes de gravar; (3) a tela manda `basePecas` (peças ao abrir) e `vdf_salvar` recusa se entrou peça depois; (4) trocar a seguradora para CARGLASS/PILKINGTON/AUTOGLASS/MAXPAR conta como mudar o tipo (só diretoria); (5) falha de leitura do Trello em compra, card novo, nova autorização e não comprar → recusa; (6) queda de conexão: a tela pergunta pelo rid (`vdf_estadoPedido`, `servidor/src/gas/pedidos.ts`, migração 013) em vez de gravar de novo pelo Google; pergunta também depois de 60 s sem resposta (envio sem arquivo). Teste `servidor/test/revisaoFormulario.test.ts` (no código anterior falha). Em aberto, 2º GRUPO: pedido novo no celular leva dados do card anterior; tela recarrega durante a digitação; envio com arquivo subindo; FO/anexo que falha sem aviso; peça sem código casada por pedaço do nome; compra repetida; Devolver ativo durante Enviar autorização; compra aceita + indisponível recusada sem dizer que a compra entrou; balão da compra no celular; fornecimento recusado perde os documentos; motivo digitado perdido em erro no balão de devolução.
- 23/12 (revisão do formulário, 2º GRUPO) — o que a tela dizia que entrou e não entrou, e trabalho perdido no meio do pedido. Servidor (`FormularioServidor.gs`, `Validacao.gs`): peça já no PAGAS não é comprada de novo (recusa antes de gravar, resposta `jaCompradas`); 🚫 não comprar em peça comprada recusado também para diretoria/consultor; `vd_casaPaga_` = casamento exato do item PAGAS ("FAROL" × "FAROL AUXILIAR"; código inteiro, formato antigo com [CÓD]), inclusive na vitrine; peça de FORNECIMENTO ou arquivo que falhou volta em `falhasFo`/`falhasAnexo` e no comentário "⚠️ NÃO ENTROU NO CARD". Tela: gravação espera o arquivo terminar de subir (depois de 2 min avisa e o clique seguinte grava sem ele); acesso ao Trello vencido volta com tudo digitado (`voltarDoLogin`, `form.html`); balões do celular presos embaixo da tela com Tab preso; "Pedido novo" e "abrir outro card" perguntam antes de descartar; rascunho guarda orçamento, arquivos, fotos e marcas; importar o orçamento de novo não repete peça; a tela não recarrega sozinha se o comprador mexeu. **Cuidado:** `gerar_formulario_estatico.py` descarta o que fica entre `/* Leituras: se o Google prender` e `function telaLogin()` — código novo ali não chega à página. Compra em que o Trello falha numa peça: as que entraram ficam registradas (motivo, evento, comentário) e só a que faltou volta (`naoEntrou`/`falhasCompra`). Regra do PAGAS comparada com a antiga em 760 peças reais do quadro (só leitura): nenhuma peça comprada deixou de ser reconhecida. Avaliação independente antes das últimas correções: design 8, acessibilidade 8, QA 7,5; os pontos apontados para corrigir antes foram corrigidos. **Em aberto:** teclado do celular pode cobrir os botões do balão com campo de texto (conferir em aparelho). Teste `servidor/test/revisaoFormulario2.test.ts`.
- 23/12 (revisão do formulário, 3º GRUPO) — arquivo que não entrava no card no recebimento, na NF de devolução e no fornecimento só ia para o log, e a tela dizia "registrado". Agora `vdf_salvarRecebimento`, `vdf_salvarDevolucao` e `vdf_atualizarFornecimento` devolvem `falhasAnexo`, e a tela e o comentário dizem qual arquivo faltou. Só arquivo e nenhum entrou → recusa sem comentar, a tela fica pronta para enviar de novo. Antes de acusar, `rc_anexar_` confere no card se o arquivo entrou com a resposta perdida (o reenvio duplicaria). Tela final: com arquivo de fora, o próximo passo é anexá-lo; nome comprido quebra a linha no celular. `FORN_ARQS` é esvaziado ao trocar de card. Avaliação independente antes das correções finais: design 7,5, acessibilidade 7,5, QA 8,5; pontos apontados corrigidos. **Em aberto (já existia):** falha ao gravar local, retirada, devolução ou o ✔ do item da NF de devolução ainda só vai para o log. Teste `servidor/test/revisaoFormulario3.test.ts`.
- 23/12 (09h40) — Weslley: revisar a coluna FALTA DADOS (falso positivo, erro de leitura, leitura incompleta). Lidos os 20 cards e os orçamentos anexados, sem mexer em card. Corrigido no leitor (`Orcamento.gs`, `VD_LEITOR_V` 14): número/letra colados no código do Cilia (BAC4C86, UBF2C91), tipo PG/PO (BDQ4E27) e cor azul lida como seguradora AZUL (RWE9J76). Testes em `servidor/test/leitores.test.ts`.
- 23/12 (10h) — Weslley: de onde saiu o MJH0051 (Rondon) aberto sem PDF. A rotina abriu pelo laudo HDI 0.0; o PDF estava no Drive, mas o laudo de versão única vem sem data na base e o robô o deu como "versão antiga", desistindo antes de o card nascer. Agora sem data vale o dia da leitura (`cl_quandoVersao_`) e o laudo marcado por engano ganha mais uma chance. Menção nos avisos do card da Rotina: usuário da casa em Cascavel e Mourão, Jeziel/Edilson em Rondon (`VD_EQUIPES_AVISO`, sem mexer em quem autoriza); o comentário de abertura não marcava ninguém porque lia a Unidade antes de ela ser gravada. Toledo: Mariana e Sidclei. Testes em `servidor/test/avisosRotina.test.ts`.
- 23/12 (12h) — Weslley: AVP1C05 (O.S. 2612), kit homocinética "sumiu". Não sumiu: tinha sido cotado, comprado e recebido no card de RETORNO, e o laudo HDI 6.0 o trouxe como peça nova no card HDI (risco de compra em dobro; ele marcou 🚫). O complemento agora avisa quando a peça nova já foi comprada em outro card aberto da placa. Testes em `servidor/test/compraOutroCard.test.ts`.
- 23/12 (15h45) — Weslley: corrigir a causa das diferenças Google × banco antes da etapa 2. Causa: rotina gravando ligação de nota (`vdf_indicarNota`) direto no endereço do Google, sem passar pelo servidor; além do banco atrasado, a cópia da memória no servidor (até 5 min) podia fazer a gravação seguinte no mesmo card apagar a ligação. Agora o `doPost` repassa a gravação ao servidor (`vdf_repassar_`, `FormularioServidor.gs`; desligar `VD_REPASSE=NAO`). Rotina nova: gravar pelo servidor (`URL_SERVIDOR` com `quadro=principal&grava=1` e rid). Limite: o que o Google gravar com o servidor fora só chega ao banco na conferência seguinte. Não explicadas: 3 diferenças de `VD_DESC`/`LIC_SRV`. Testes em `servidor/test/repasse.test.ts`.
- 23/12 (17h) — Weslley: religar as peças cuja nota ligada tinha saído do card. A cópia repetida foi trocada por "NF ML + resumo", sem o número no nome, e a ligação não acompanhou. Religadas pelo servidor em AYI7B07, AOA0H08, BCK3G37, QJB6D45 (2) e AYT6699; a do SEY7F61 a equipe já tinha feito. Correção em `Recebimento.gs` (número e emitente da leitura guardada). Conferido no texto real de 16 notas ML: o número lido bate com a chave da NF-e em todas. Limite: ligação antiga, sem emitente guardado, em compra "MERCADO LIVRE" não passa sozinha. Testes em `servidor/test/compraSemNota.test.ts`.
- 24/12 — Weslley: nova revisão do robô e do formulário. Robô: 5 defeitos de falha de leitura tratada como "não tem"; servidor: gravação da equipe apagada pelo ciclo do robô, memória perdida com o Google fora ou no deploy, rotas sem login, token em erro, relatório diário marcado sem rodar. Formulário: tela antiga desfazia mudança de colega; recebimento perdido na recarga; tela em branco quando a recarga falha; arquivo do card indo para o retorno. Testes em `servidor/test/revisaoFormulario2412.test.ts`, `servidor/test/revisaoRobo2412.test.ts` e `revisaoServidor2412.test.ts`. Medido no banco (30 dias): 36 de 1.710 gravações terminaram com o robô no meio de um ciclo (teto do defeito).
- 28/12 — Weslley: BBV4D31 (Ranger) com as 5 notas indicadas e preso em ENCERRADO. Causa: compras de 16/11 10h19, antes da virada das 12h; a régua ignorava a indicação e o farol está na nota da CAUNETO com outro código. Corrigido em `rc_notasOficina_` (`Recebimento.gs`): compra com nota indicada conta em qualquer data. Testes em `servidor/test/notaIndicadaCardMisto.test.ts`.
- 29/12 — Weslley: TBR8I78 (Strada), pneu do complemento entrou em cotação sem a casa informar a marca. Causa: a marca lida do PDF valia como informada. Decisão: "sempre confirmar" — pneu de seguradora lido pelo robô entra sem a marca, com marca e modelo do orçamento na observação, e o card espera em FALTA DADOS (`VD_PNEU_CONFIRMA`). Corrigidos junto: aviso marcava o Weslley em card da Rotina, pedia "marcar o tipo" para pneu e perdia o modelo. Testes em `servidor/test/pneuConfirmaRobo.test.ts`.
- 29/12 — Weslley: levantar o que outras sessões deixaram para trás. Branches todas já na `main`, sem PR aberto, chaves da tela todas em `todos`. Já resolvido (a anotação de 23/12, 3º grupo, ficou velha): falha ao gravar local, retirada, devolução ou ✔ da NF já é avisada (`naoGravou`). Corrigido: `mg_mesmaBase_` (pedido antigo que volta à cotação) juntava farol e farol de milha. Teste em `servidor/test/farolMilha.test.ts`.
- 29/12 — Weslley: "dá mais uma revisada nele" (robô desde 24/12). Corrigido: aviso ⚠️ FALTA DADOS repetido quando a lista só diminuiu ou quando a peça já tinha saído em 🆕 PEÇA NOVA (`vd_fdSoDiminuiu_`, `VD_FD_SO_NOVO`); texto "0 peça(s) para chegar" (agora diz a devolução que espera NF ou "peça autorizada já comprada"); peça convertida em cartão no Trello passa a voltar ao checklist (`ck_normalizar_`, AVL6479). Testes em `servidor/test/avisoSoNovo.test.ts` e `servidor/test/pecaConvertidaEmCartao.test.ts`.
- 30/12 — Weslley: RZS1J24 (O.S. 3540), kits diferentes viraram uma peça só. Causa: "PARALELO" digitado no campo código das quatro; `vd_juntarMesmoCodigo_` tratou como código igual. `vd_codigoUtil_` (`FormularioServidor.gs`) passa a ignorar código sem nenhum número, como o leitor do card já fazia. Código real repetido continua somando. Testes em `servidor/test/chavePeca.test.ts`.
- 31/12 — Weslley: RZS1J24 (O.S. 3540), dificuldade para indicar as notas. Causa: um Salvar por nota, e cada um recarregava o card, apagando as marcas das outras notas. Agora um só `Salvar notas` (`Formulario.html`, camada NOTA INDICADA POR PEÇA), com a tela travada até recarregar e confirmação para retirar. Testes em `servidor/test/salvarNotasJuntas.test.ts`.
- 31/12 — Weslley: "terminar a revisão" (6ª passada dos ajustes do fluxo). Cinco pontos em aberto da avaliação independente: prazo acima de 90 dias úteis pergunta antes de salvar (cotação, kit, cotação nova da indisponível, compra); "Menor cotação" com kit deixa de misturar parte do kit com avulsa (`vd_menorCotacaoPorPeca_`, `Campos.gs`); prazo das avulsas no quadro do kit diz quantas estão sem prazo; balão da compra diz para onde volta cada peça indisponível; aviso rápido abaixo da barra do topo. Testes em `servidor/test/ajustesPequenos3112d.test.ts`. Falta conferir no TESTE nos dois aparelhos e passar pelas avaliações independentes.
- 31/12 — Weslley: corrigir os defeitos achados nos testes de ponta a ponta (pneu, devolução, complemento, kit). Pneu comprado pelo formulário (PAGAS) conta como comprado e a marca escrita depois não vira peça nova; card em FALTA DADOS por marca do pneu não recebe autorização nem compra (`vdf_travaMarcaPneu_`); API com categoria e marca grava a marca; NF de devolução reavalia a coluna na hora; cancelar devolução tira a observação "(devolvida …)"; complemento pelo formulário avisa peça já comprada em outro card; kit só sai e só vale inteiro (`vdf_cotacaoIndisponivel`, `vdf_kitConferirAutorizacao_`, `vdf_salvarCompra`). Testes em `servidor/test/fluxosPendentes3112.test.ts`. Não foi feito: reaproveitar sozinha a nota ligada ao item antigo na compra refeita.
- 31/12 — Weslley: 3ª rodada da revisão (achados do avaliador independente), tudo com teste em `servidor/test/fluxosPendentes3112.test.ts`. Kit: autorização antiga por kit desfeito não recusa mais o envio da diretoria — a peça deixa de estar autorizada, com comentário (`vdf_autorizar`, `vdf_kitSituacao_`); kit só se compra inteiro (`vdf_salvarCompra`) e a tela avisa antes de enviar (camada 2.0, `kitPartido`); texto próprio quando a outra peça do kit saiu do pedido e quando a peça não está autorizada. Pneu: card em FALTA DADOS só por marca de pneu já comprado sai sozinho no ciclo (`vd_conferirCard_` olha o PAGAS do card candidato); item antigo do PAGAS e medida escrita de outro jeito valem (`vd_medidaNorm_`). Devolução: cancelar tira a observação do pneu (pela medida) e só a da devolução cancelada. Selo "menor preço" não sai em cotação única de kit. Falta publicar e conferir no TESTE.
- 31/12 — Weslley: 4ª rodada da revisão. "Enviar autorização" sem escolha nova em card com peça órfã de kit desfeito gravava a descrição e respondia recusa — agora responde ok, comenta ("✏️ AUTORIZAÇÃO — … nenhuma peça autorizada neste envio" + "🧩 Kit desfeito") e move o card; só quem pode autorizar a peça tira a autorização dela; pneu comprado exige o trecho começando por PNEU; medida aceita "185/65-15" e ignora código de peça. Testes em `servidor/test/fluxosPendentes3112.test.ts`.
- 31/12 — Weslley: "pode fazer por sinistro também" (MME1B45, O.S. 3589: orçamento da seguradora anexado no card particular antigo da placa). O robô (`cl_acharCard_`, Cilia/HDI/SOMA) não aceita card comprovadamente de outro serviço (particular, outro sinistro ou outra O.S.) — resultado `outroServico`, uma linha na aba CILIA API, nada anexado; atrás da chave `VD_CARD_POR_SINISTRO` (TESTE ligado, principal desligado até o OK). `vdf_buscarPlaca` e a recusa `duplicado` de `vdf_salvar` trazem sinistro, ordem, seguradora, particular e `mesmoServico`. Testes em `servidor/test/cardPorSinistro.test.ts`. A tela ainda não usa os campos novos.
- 31/12 — revisão independente do "card por sinistro": regra estreitada — o robô só recusa card claramente PARTICULAR (título sem seguradora nenhuma; vidro e "Tipo: particular" solto não contam); sinistro diferente em card de seguradora anexa como sempre e avisa na aba; sinistro lido só do campo de cabeçalho, com sufixo de item tolerado; resgate por anexo vale para Cilia, HDI e SOMA; Nº da O.S. saiu da regra do robô; orçamento recusado fica na fila até 30 dias (1×/hora depois de 24 h) e a rotina lê por `vdf_orcamentosSemCard`; principal sem a chave `VD_CARD_POR_SINISTRO` roda em modo sombra (só registra). `vdf_buscarPlaca` lê o Nº Ordem só dos cards achados.
- 31/12 — Weslley decidiu: (2) orçamento de outro serviço o robô só registra; (3) card da mesma seguradora sem sinistro nem O.S. = mesmo serviço; (4) particular é um card por O.S. — `vdf_salvar` não recusa mais como `duplicado` o pedido particular cuja O.S. é diferente da de todos os cards particulares da placa (`vdf_classeServico_`); sem o nº em um dos lados fica como antes. Teste em `servidor/test/cardPorSinistro.test.ts`.
- 31/12 — revisão do "particular por O.S.": o Nº da O.S. passa a ser comparado número a número (`vdf_ordemNums_`: "2008/2" e "2008 e 2009" têm o 2008 em comum = mesma O.S.; "2.008" e " 2 008 " = 2008); só é "outra O.S." (card novo sem confirmação) quando cada lado tem um único número e eles diferem — mais de um número e nenhum em comum fica na dúvida (recusa de sempre); pedido de vidro (CARGLASS/PILKINGTON/AUTOGLASS/MAXPAR) não entra na regra. Teste em `servidor/test/cardPorSinistro.test.ts`.
