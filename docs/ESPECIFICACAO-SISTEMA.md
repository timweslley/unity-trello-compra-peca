# Compra de Peça — Especificação do sistema (para reimplementação em servidor próprio)

**Grupo Unity · versão deste documento: 20/10/2026** · mapa de entrega para o unityOS em `HANDOFF-UNITYOS.md`

Este documento descreve **o que o sistema faz hoje** — fluxo, regras de negócio, modelo de dados, integrações e
cálculos — de forma independente da tecnologia atual (Google Apps Script + Trello). Ele foi levantado diretamente
do código e é mantido junto com ele: **toda mudança de regra deve atualizar este arquivo no mesmo commit.**
A seção 12 explica como mantê-lo e a seção 11 propõe a arquitetura para o servidor próprio.

Onde aparece `(Arquivo.gs:função)` é a referência ao código atual, para quem precisar conferir o detalhe.

---

## 1. Visão geral

O sistema controla a **compra de peças da oficina** (funilaria/pintura de sinistros) do Grupo Unity, em 4 unidades
(Toledo, Marechal C. Rondon, Cascavel, Campo Mourão). Cada **carro em reparo = um card** no quadro Trello
"Compra de Peça". O card nasce pelo formulário do consultor e percorre colunas até as peças chegarem e o serviço
ser faturado.

Três grupos de pessoas:

| Papel | Quem | O que faz |
|---|---|---|
| **Consultor** (qualquer membro do quadro) | consultores das unidades | abre o pedido, anexa o orçamento da seguradora, inclui/edita peças, autoriza só as peças *particulares* que ele mesmo lançou, confirma recebimento fora de Toledo |
| **Comprador** (setor de compras) | `VD_COMPRADORES` (padrão `comprasunity, timweslley, christianfarias23`) | cota, registra compra, atualiza fornecimento da seguradora, recebe peças |
| **Diretoria / autorizador** | `VD_AUTORIZADORES` (padrão `timweslley, comercialunity, christianfarias23`) | autoriza/devolve cotações, tem todos os poderes, funções administrativas |
| **Financeiro** | `FAT_USUARIOS` (padrão `financeirounity, christianfarias23`) | confirma faturamento ("faturado") |

Dois tipos de peça em cada card:
- **Peça da oficina** — a oficina compra (cota → autoriza → compra → recebe).
- **Peça FO (fornecida pela seguradora)** — a seguradora manda; só se acompanha fornecedor, previsão e chegada.

E três origens de pedido: **SEGURADORA** (precisa do orçamento aprovado em anexo), **PARTICULAR** (cliente paga;
pode ter peça particular dentro de um pedido de seguradora = pedido **MISTO**) e **RETORNO** (09/10/2026: retrabalho/garantia —
a **oficina paga**; sem seguradora e sem orçamento obrigatório, código opcional como no particular; peças vão no checklist `PAGAS`
comum e **quem autoriza é a diretoria**, como na seguradora; título `PLACA CARRO COR RETORNO`; `**TIPO:** RETORNO` na descrição;
campo `Seguradora` = RETORNO, `Tipo` = RETORNO, total em `Total retorno`). O botão "🔁 card novo com os dados deste carro" já
marca o pedido como RETORNO.
**Peças para o retorno (10/12/2026, Weslley, BCB8218)**: num card de SEGURADORA ou PARTICULAR, marcar "Retorno" no formulário
(computador, camada 2.0) abre a lista das peças do card; as escolhidas vão para um **card novo de RETORNO** (dados do carro
copiados, nº da ordem nova a informar). **Peça paga é COPIADA** (fica no card de origem): do orçamento da seguradora (não
complemento, card com orçamento), complemento já AUTORIZADO pela seguradora ou peça já COMPRADA. **Peça manual é TRANSFERIDA**
(sai do card de origem): complemento ainda não autorizado, peça de card da seguradora sem orçamento, peça particular. Desde 23/12/2026
quem faz a transferência é o **servidor** (`Retorno.gs`), no mesmo `vdf_salvar` que cria o retorno (`p.levar`), com o card de origem
lido e travado na hora: se a peça mudou, foi autorizada (só a diretoria tira), já saiu ou a placa é outra, **recusa antes de criar**.
Sai só a linha escolhida (quantidade menor no retorno: a diferença fica na origem); peça comprada no meio do caminho fica na origem;
peça excluída, 🚫 ou trocada por outra no retorno fica na origem. Se a retirada falhar, a tela final e um comentário no retorno avisam. Card que ficaria vazio: copiar ou mudar o card todo para Retorno.
**Cotações vão junto** (Weslley, 10/12: "levar as cotações e manter em cotação"): as cotações e obs. do comprador das peças
escolhidas são gravadas no card de retorno como "💾 salvar parcial" (`vdf_salvarCotacao` parcial) — o card fica em EM COTAÇÃO
e o comprador confere e envia; peça achada no card novo pelo código/descrição/medida; custo detalhado (peça/frete/impostos)
vai aberto. Só compras/diretoria lança cotação: para os demais a tela avisa que o comprador cota de novo.
No **celular**, marcar Retorno num card aberto mostra a mesma lista (ou, com a chave desligada, o aviso de que o retorno vai num card
próprio; até 23/12 não avisava e o envio atualizava o card aberto). Testes: `retornoPecas.test.ts`. Chave `PU_CFG.RETORNO_PECAS`: `'todos'` desde 23/12/2026 (OK do Weslley).

**Filtro de peças (15/12/2026, Weslley: "um filtro no formulário onde tem as peças, pra filtrar por tipo, comprada etc., pra
facilitar tanto pro consultor, comprador e autorizador")**: camada 2.0, uma barra "Filtrar peças" logo acima da lista de peças em
✏️ Pedido (itens da seguradora e do particular), 💰 Cotação, Autorizar, 🛒 Compra, 📦 Recebimento e ✋ Retirada (aparece com 5 peças
ou mais). Botões com a contagem, em grupos: **Situação** — Sem cotação · Cotada (tem cotação) · Autorizada
(falta comprar) · Comprada (falta chegar: travada COMPRADA, item em PAGAS ou recebível PAGAS sem ✔) · Chegou (recebível com ✔) · Da
seguradora (FO, recebível FORNECIMENTO pendente) · 🚫 Não comprar · Nova (peça ainda não enviada, no pedido); **Tipo** — Genuíno,
Original, Paralelo, Usado, Pneu, Sem tipo (peça com dois tipos entra nos dois); **Quem paga** — Seguradora, Particular, Complemento;
e **busca** por código ou nome (sem acento, palavras em qualquer ordem; no pedido lê também o que está digitado; só espaço não conta).
**Nomes de cada tela (16/12, Weslley: "o nome dos filtros deve ser o mesmo do botão")**: o botão usa a palavra que a aba mostra na
peça — Pedido "🔒 COMPRADA"; Cotação "⚠️ Sem cotação", "✔ Já comprada"; Autorizar "Para autorizar", "✓ Comprado"; Compra "Esperando
autorização", "Para comprar", "✓ Comprado"; Recebimento "Compradas pela oficina", "Já recebidas", "Fornecidas pela seguradora"; Retirada
"No estoque", "Já retiradas"; tipos em maiúsculas (GENUÍNO, PARALELO…). **Filtrar ou Organizar (16/12)**: a barra começa com a escolha
FILTRAR / ORGANIZAR. Organizar agrupa a lista na tela por Situação, Tipo ou Quem paga (títulos "GENUÍNO · 3"), sem esconder peça e
sem mudar a ordem real, o número da peça nem o que é enviado (só `order` de CSS); sempre há uma opção escolhida (peça com dois tipos
fica no primeiro). A escolha (modo e critério) fica guardada no aparelho por aba (`localStorage` `v2fpOrg`); "Limpar filtro" limpa os
botões e a busca e mantém o modo. Parte da lista que o filtro esvazia mostra "Nenhuma peça aqui com esse filtro" (e "as que servem estão mais abaixo", quando é o caso) com o link "Limpar filtro". Enquanto o filtro esconde peça, "marcar todas" (Retirada) e "Chegou tudo" (Recebimento) somem, para não marcar peça que não se vê. Dentro do grupo vale qualquer botão marcado;
entre grupos, todos. Situação e Tipo aparecem sempre, mesmo com um valor só (16/12, Weslley não achava "comprada" nem
"genuína/paralelo"); Tipo só com "Sem tipo" e Quem paga com um valor só não aparecem. Mostra "X de Y peças · Limpar"; título de grupo sem peça
à vista some junto. Computador: faixa compacta — na 1ª linha Filtrar/Organizar, busca (e "Organizar por") e o resultado; na 2ª os botões do filtro (tela estreita: busca inteira numa linha e cada grupo de botões rola de lado). Celular/tablet: botão "Filtrar peças" (44 px, ícone de funil) com o resultado ao lado, que abre um painel de baixo para cima
com X para fechar, busca no alto e "Ver N peças". Cada aba tem o seu filtro; card novo começa sem filtro.
**Só aparência — o envio é o mesmo.** A peça filtrada fica escondida na tela mas continua na página (a coluna "o que falta" e as
conferências continuam vendo todas). Ir para uma peça escondida (clique no "o que falta", erro do envio), usar a coluna lateral ou
"marcar todas"/"Chegou tudo" limpa o filtro antes. Enviar ou Salvar parcial com peça escondida (também o Enviar pedido da coluna do lado, no computador) pergunta num balão: "N peças estão
escondidas pelo filtro — Ver todas as peças / Enviar assim mesmo" (as escondidas vão do jeito que estão). Chave
`PU_CFG.FILTRO_PECAS` = `'todos'` (ligado no principal em 16/12/2026 com OK do Weslley).

**Campos da peça (16/12, Weslley).** Cotação nova no computador: o fornecedor deixou de ocupar meia linha (Fornecedor, Tipo,
Marca, Prazo e Cancelar numa linha só; Link e Obs. lado a lado); a explicação do custo total aparece só na primeira cotação nova
da tela. Marca (pedido e cotação) e descrição da peça têm lista suspensa de sugestões: o que já foi digitado neste aparelho, o que
está no card e uma lista base de marcas e nomes comuns; dá para digitar qualquer coisa fora da lista. Pedido no computador (lista
de 541 a 700 px): código, descrição, quantidade e valor numa linha, tipo/marca na segunda, botões e foto na terceira; lista mais larga: dois andares (campos e botão "📷 Foto" na primeira, tipos e ações na segunda; a linha da foto volta para baixo quando falta foto ou já tem foto). Celular:
cabeçalho da peça aberta em duas linhas (rótulos quebram linha em vez de cortar). Na cotação nova o Tab segue Fornecedor, Tipo,
Marca, Prazo, custos, Link, Obs., Print e, por último, Cancelar; o botão da foto diz o número da peça ao leitor de tela. **Só
aparência — o envio é o mesmo.** Chave `PU_CFG.CAMPOS_PECA`: `'todos'` desde 16/12 06h43 (OK do Weslley depois da avaliação
independente de design e acessibilidade); para voltar só ao TESTE, `'teste'`.

### 1.1 Componentes atuais

| Componente | Tecnologia hoje | Papel |
|---|---|---|
| Robô (ciclo de 1 min + rotinas diárias) | Google Apps Script, gatilhos de tempo | lê o quadro, valida, move cards, trava alterações, lê anexos (OCR), avisa |
| Servidor do formulário | Apps Script web app (`doPost`, JSON) | todas as gravações feitas pelas pessoas |
| Formulário | HTML/JS estático no GitHub Pages (`powerup/formulario.html`), aberto pelo Power-Up do Trello ou por link no card | pedido, cotação, autorização, compra, recebimento, fornecimento |
| Banco | **o próprio Trello** (descrição, checklists, anexos, etiquetas, campos personalizados) + planilha Google (backup, eventos, fornecedores) + Propriedades do Script (estado/caches) | ver seção 4 |
| Identidade | token Trello do usuário (precisa ser membro do quadro) | quem gravou cada coisa |

### 1.2 Glossário

- **Vitrine**: descrição resumida que o Trello mostra. **Completa**: descrição oficial em formato estruturado,
  guardada na planilha (aba TRAVA). O robô converte uma na outra.
- **Peça nova**: linha de peça que não existia (detectada por assinatura — seção 4.2.4).
- **Chave da peça**: código (ou descrição, sem código) que liga peça ↔ cotação ↔ autorização ↔ item do checklist.
- **PAGAS / FORNECIMENTO**: checklists do card com as peças compradas pela oficina / fornecidas pela seguradora.
- **Complemento**: orçamento complementar da seguradora (peças a mais que o orçamento original).
  **Aditivo** (de radiador / arrefecimento) que vem no orçamento entra **🚫 não comprar por padrão** — motivo "ESTOQUE DA OFICINA
  (PADRÃO)" — no robô e no formulário; só vale enquanto ninguém marcou tipo (com tipo marcado, alguém decidiu comprar). 13/10/2026, Weslley.
  **Ler de novo** no formulário um orçamento que **já está no card e já foi processado** (batizado `📄 ORÇ`/`📄 ORÇ+` ou já visto
  pelo robô) não traz peça nenhuma de volta — as peças dele contam como conhecidas (compradas no fluxo antigo, tiradas de
  propósito). Só anexo novo, ainda não processado, é comparado como complemento (13/10/2026, BDK2J49).
  **Situação do complementar na seguradora** (09/10/2026, Weslley): peça ➕ complemento de pedido de **seguradora** só é
  comprada com uma das duas situações informadas — `COMPL: AUTORIZADO` (seguradora autorizou o complementar e ele foi
  importado na ordem do Databox) ou `COMPL: ANTECIPADO NOME` (compra antes da autorização, liberada pelo orçamentista — diz
  quem). Compras marca na aba Compra (obrigatório ao escolher fornecedor; `vdf_salvarCompra` recusa sem isso); a diretoria
  pode marcar AUTORIZADO antes, na aba Autorizar (`marcas[].complStatus`). Peça comprada antecipada fica com
  "⚠️ comprado antes da autorização (liberado por NOME)" na vitrine até alguém marcar que a seguradora autorizou/importou
  (aba Compra, caixa "✔ seguradora autorizou…", enviada com `complementos[]`). Vale na linha da peça (`| COMPL: …`), não se
  perde ao reenviar o pedido, e cada marcação gera comentário. Particular e retorno não têm isso (e nesses cards o bloco "Fornecimento da seguradora" e a aba FO ficam escondidos no formulário, salvo se já houver item FO). **Robô**: o lembrete de
  faturamento em ENTREGUES lista os complementares comprados antecipados ainda sem confirmação, e o comentário "faturado" **não
  arquiva** o card enquanto houver um ("Não arquivei: … verificar autorização e importação no Databox do item X").
- **NT**: fornecedor consultado que "não tem" a peça.
- **d.u.**: dias úteis.

---

## 2. Fluxo (máquina de estados)

### 2.1 Colunas, em ordem

1. `ESPERA/NÃO AUTORIZADO` — estacionamento; o robô nunca tira card daqui (só comenta)
2. `FALTA DADOS PARA COTAR` (no quadro principal chama-se "FALTA DADOS PARA COTAÇÃO"; o sistema normaliza)
3. `EM COTAÇÃO`
4. `COTAÇÃO FINALIZADA` — só pedidos 100 % particulares (o consultor autoriza)
5. `PENDENTE AUTORIZAR`
6. `AUTORIZADO COMPRA`
7. `FALTA CHEGAR`
8. `ENCERRADO COMPRAS/FORNEC.`
9. `ENTREGUES`
10. `PENDÊNCIA DE FATURAMENTO` e `PENDÊNCIA TRATADA - FATURAR` — financeiro (só monitoradas: etiqueta PARADO)

**Colunas travadas** (só se entra pela ação certa): 4, 5, 6, 7, 8. Movimento manual para elas é desfeito.
**Colunas livres**: 1, 9, 10 e qualquer outra.
**Cards ignorados**: título contém "NOVO PEDIDO DE PEÇA" ou começa com "AVISO"; "sem compra de peça" na parte do pedido (o texto antigo guardado abaixo de `=== COTAÇÃO (compras) ===` não conta — 13/10/2026, RAM9I31); cards legados (anteriores à virada,
sem descrição completa). O card fixo "➕ NOVO PEDIDO DE PEÇA" fica **sempre em primeiro** na coluna dele: o robô guarda
onde ele está (`VD_FIXO`, varredura completa) e o devolve ao topo quando um card entra na coluna; o formulário (card novo,
mover) e a trava de colunas também o reposicionam na hora (07/10/2026).

### 2.2 Transições

| De → Para | Disparo | Condição | Efeito |
|---|---|---|---|
| (novo) → EM COTAÇÃO | formulário `vdf_salvar` | card novo normal | card criado no nome do consultor; links ✏️/💰 anexados; validação imediata |
| (novo) → FALTA DADOS | formulário, modo "rotina" (só diretoria) | tem peça da oficina sem dados | comentário "🤖 Card aberto pela Rotina Unity" |
| (novo) → ENCERRADO | formulário, modo "rotina" + `soMaoDeObra:true` (só diretoria, card novo; 23/10/2026 — chave `vdf_soMaoDeObraLigada_`: TESTE sempre, principal com `VD_SO_MO=SIM`) | orçamento autorizado **só de mão de obra**: nenhuma peça de TROCA nem FO (nem na base de orçamentos da placa) e `orcamento.origem` informado | bloco PEÇAS com a linha "_nenhuma peça pela oficina — orçamento só de mão de obra…_"; vitrine "🔧 SÓ MÃO DE OBRA"; comentário "🤖 Card aberto pela Rotina Unity — orçamento só de mão de obra… vai direto para ENCERRADO para registro e faturamento." Daí segue o fluxo normal: 15 dias em ENCERRADO sem item pendente → ENTREGUES (`moverEncerrados_`), cobrança de ENTREGUES e «faturado» como qualquer card |
| (novo ou edição) → FALTA DADOS | formulário, botão **💾 Salvar parcial** no pedido (13/10/2026, qualquer usuário) | grava mesmo com tudo faltando (23/10/2026: só a placa num card novo, para o título; unidade, carro e peças podem ficar para depois) | o robô deixa/leva o card em FALTA DADOS e comenta o que falta |
| EM COTAÇÃO → FALTA DADOS | robô (`vd_conferirCard_`) | alguma **falta** (2.3) | "@criador ⚠️ **FALTA DADOS** — corrigir para seguir: …" (só quando o conjunto de faltas muda) |
| FALTA DADOS → EM COTAÇÃO | robô | tudo completo | "✅ **DADOS COMPLETOS** → **EM COTAÇÃO**" + o que leu dos anexos |
| EM COTAÇÃO → EM COTAÇÃO (fica) | comprador `vdf_salvarCotacao` com `parcial=true` (botão **💾 Salvar parcial**, 07/10/2026) | grava o que já tem, sem exigir cobertura | etiqueta laranja `COTAÇÃO PARCIAL`; comentário "💾 COTAÇÃO PARCIAL salva" sem menções; o card não anda |
| EM COTAÇÃO → COTAÇÃO FINALIZADA | comprador `vdf_salvarCotacao` | todas as peças são particulares | comentário "💰 **COTAÇÃO**" |
| EM COTAÇÃO → PENDENTE AUTORIZAR | comprador `vdf_salvarCotacao` (botão **✅ Enviar cotação**) | toda peça com cotação ou "SEM COTAÇÃO: motivo" (somando o que foi salvo parcialmente; enviar sem novidade vale) — se faltar, recusa e sugere Salvar parcial | idem; menciona o comprador/consultor |
| PENDENTE/FINALIZADA (fica) | autorizador `vdf_autorizar` com `parcial=true` (botão **💾 Salvar parcial**, 07/10/2026) | grava as autorizações escolhidas | linhas `AUTORIZADO:`; comentário "💾 AUTORIZAÇÃO PARCIAL salva" sem menções; o card não anda |
| PENDENTE/FINALIZADA → AUTORIZADO COMPRA | autorizador `vdf_autorizar` (botão **✅ Enviar autorização**; pode vir sem escolha nova, só para fechar o que foi salvo) | pedido misto só move quando seguradora **e** particular têm ≥ 1 autorização | linhas `AUTORIZADO:` na descrição; "✅ **AUTORIZADO**" mencionando o comprador |
| (não move) | comprador `vdf_salvarCotacao` em peça **já autorizada/comprada** (07/10/2026; vale com os dois botões) | toda cotação do envio é de peça autorizada, sem remoção nem "sem cotação" junto | **cotação de registro**: vai para a descrição e para a vitrine ("📝 também cotado"); autorização, coluna e etiqueta não mudam; comentário "📝 COTAÇÃO DE REGISTRO" sem menções. Trocar fornecedor autorizado continua pela "cotação indisponível" |
| qualquer → EM COTAÇÃO | `vdf_devolverCotacao` | motivo obrigatório; com peça já comprada devolve só as sem compra (14/10/2026, BBM4739) — bloqueado só se **todas** já foram compradas | bloco `DEVOLVIDA PARA COTAÇÃO` anula autorizações (menos as das compradas, `MANTIDA (comprada)`); "↩️ **COTAÇÃO DEVOLVIDA**" |
| AUTORIZADO → EM COTAÇÃO / PENDENTE / FINALIZADA | comprador `vdf_cotacaoIndisponivel` | sem cotação nova → EM COTAÇÃO; com nova → PENDENTE (ou FINALIZADA se só particular) | linha `INDISPONÍVEL:`; "⚠️ **COTAÇÃO INDISPONÍVEL**" |
| AUTORIZADO (fica) | comprador `vdf_salvarCompra` com `parcial=true` (botão **💾 Salvar parcial**, 07/10/2026) | exige etiqueta `ORDEM AUTORIZADA` e card **em AUTORIZADO COMPRA ou adiante** (autorização parcial é rascunho: antes de a diretoria enviar, a compra é recusada — revisão 07/10/2026) | itens no checklist PAGAS*; "💾 COMPRA PARCIAL salva · falta comprar N"; fora da autorização idem abaixo |
| EM COTAÇÃO (fica) (30/12/2026, AYT6G99: complemento novo sem cotação segurava a compra da peça já autorizada; mesma chave da linha abaixo) | comprador `vdf_salvarCompra`, com Salvar parcial ou Enviar compra | exige etiqueta `ORDEM AUTORIZADA` e **autorização enviada** (`vdf_autsEnviadas_`: data do bloco AUTORIZAÇÃO até a do último envio, `VDF_AUT_ENV_`; a salva como parcial é rascunho); só a cotação autorizada, sem compra fora da autorização | itens no checklist PAGAS*; o card fica em EM COTAÇÃO enquanto houver peça por cotar ou autorizar (o comentário do Enviar diz quais); sem nenhuma, segue para FALTA CHEGAR |
| PENDENTE AUTORIZAR / COTAÇÃO FINALIZADA → FALTA CHEGAR (25/11/2026, SEB0J49; ligado no principal em 25/11 16h31; desligar: chave `COMPRA_ANTES_AUT='teste'` + `VD_COMPRA_ANTES_AUT=NAO`) | comprador `vdf_salvarCompra` | **compra antes de a autorização ser enviada**: toda peça da gravação com motivo (`just`); nas outras colunas sem autorização enviada continua recusada | itens no checklist PAGAS*; "🛒 **COMPRA**" com ⚠️ FORA DA AUTORIZAÇÃO ("sem autorização" ou "antes de a autorização ser enviada") mencionando a diretoria — sai também no Salvar parcial |
| AUTORIZADO → FALTA CHEGAR (ou direto ENCERRADO se tudo já foi recebido — 13/10/2026) | comprador `vdf_salvarCompra` (botão **✅ Enviar compra**; pode vir sem compra nova) | exige etiqueta `ORDEM AUTORIZADA`; **toda peça autorizada comprada** (senão recusa e sugere Salvar parcial; 🚫 não comprar e "sem cotação" nunca são pendência) | itens no checklist PAGAS*; "🛒 **COMPRA**"; compra fora da autorização exige justificativa e menciona a diretoria |
| FALTA CHEGAR → ENCERRADO | `vdf_salvarRecebimento` → `rc_reavaliarColuna_` | todos os itens PAGAS* e FORNECIMENTO* com ✔ | "📦 **RECEBIMENTO**" com atraso por peça |
| FALTA CHEGAR → ENCERRADO | varredura a cada 10 min (`rc_varrerEncerrado_`, 06/11/2026 — ATZ2D85: item FO apagado do checklist à mão depois de tudo recebido; o Butler só dispara no ✔ e o robô só reavaliava numa ação do formulário) | tudo ✔ no checklist e card parado em FALTA CHEGAR | "↪️ Card → ENCERRADO (tudo recebido)" e, com nota, segue para ENTREGUES |
| 2–6 → FALTA CHEGAR ou ENCERRADO | `rc_reavaliarColuna_` | card **sem peça da oficina** (só FO ou tudo 🚫 não comprar; PAGAS antigo já ✔ não impede — 13/10/2026, BBG3844) | FALTA CHEGAR se há FO pendente, senão ENCERRADO; "↪️ Card → X" |
| ENCERRADO/ENTREGUES → FALTA CHEGAR | `rc_reavaliarColuna_` (complemento, fornecimento, edição) | apareceu item a receber | "↪️" |
| ENCERRADO → FALTA CHEGAR | varredura a cada 10 min (06/11/2026 — AAZ0E84 Cherokee parado em ENCERRADO desde 22/10 com devolução aguardando NF) | item pendente ou devolução aberta (regra de 05/11), card não legado | "↪️ Card → FALTA CHEGAR (N devolução(ões) aguardando NF)" |
| 2–6 → FALTA CHEGAR ou ENCERRADO | `rc_reavaliarColuna_` (também chamado pelo robô antes de mandar FALTA DADOS → EM COTAÇÃO) | **toda peça da oficina já está no PAGAS** e o resto é 🚫 não comprar (ex.: complementar trouxe peça nova que a diretoria marcou não comprar — RAM9I31, 13/10/2026; vale também para card que já está em EM COTAÇÃO quando a peça é marcada 🚫 pela edição — AUX4331) | FALTA CHEGAR se falta receber, senão ENCERRADO; "↪️ Card → X (toda peça da oficina já comprada…)" |
| pós-cotação → FALTA DADOS / EM COTAÇÃO | robô `vd_conferirPosCotacao_` | **peça nova** na descrição (incompleta → FALTA DADOS; completa → EM COTAÇÃO) | "🆕 **PEÇA NOVA** (estava em X) → …" |
| pós-cotação → EM COTAÇÃO | robô | card já tinha cotação/compra e tem peça da oficina sem cotação/autorização/compra | "🆕 **PEÇA SEM COTAÇÃO** (estava em X) → **EM COTAÇÃO**" |
| **ENCERRADO → ENTREGUES** | `rc_liberarEncerrado_` (06/11/2026, Weslley: "só as notas de compra da oficina são obrigatórias para seguir para ENTREGUES; notas de fornecimento não") — na hora (recebimento, retirada, NF de devolução, reavaliação de coluna) e na **varredura da coluna a cada 10 min** (`rc_varrerEncerrado_`: nota anexada pela rotina de NF ou à mão) | tudo recebido · sem devolução aguardando NF · **toda compra da oficina (PAGAS\*) com nota fiscal no card** — por fornecedor: nota (`ax_ehNota_`, fora `NF FORNECIMENTO`/`NF DEVOLUÇÃO`) com palavra em comum com o fornecedor do item (ou o código da peça; `NF ML`/`ML` = MERCADO LIVRE), e pelas palavras do **cadastro de fornecedores** (nome, apelidos e razão social da aba FORNECEDORES: SULPAR ↔ SGA VEICULOS, HYUNDAI CASCAVEL ↔ VETOR AUTOMOVEIS); sem palavra em comum, **por contagem** (nota sobrando, contada por emitente, cobre fornecedor sem nota — benefício da dúvida: NPG5429 saiu com a nota "NF 93328 NPG5429 COROLLA" sem emitente cobrindo a IMPERIAL). Limite conhecido: a regra lê só o nome do anexo; nota sem emitente no nome conta como de qualquer fornecedor. Card antigo "FORN - DESC - R$" reconhece o fornecedor pelo cadastro. FO não precisa de nota nem de retirada; **retirada não segura mais** (era "todas as peças retiradas", 10/10). Card sem item de checklist fica para a regra dos 15 dias | "↪️ Card → **ENTREGUES** (tudo recebido · N compra(s) da oficina com nota no card)"; quando fica, o comentário da ação diz "⏳ O card fica em ENCERRADO: falta anexar a nota fiscal de N compra(s)…" |
| PENDENTE AUTORIZAR → COTAÇÃO FINALIZADA | varredura a cada 10 min (`rc_particularParaFinalizada_`, 10/11/2026, Weslley — TBX4I16) | pedido com tipo PARTICULAR (inclusive PILKINGTON/CARGLASS/AUTOGLASS/MAXPAR) que caiu no caminho da seguradora; misto/seguradora fica | "↪️ Card → COTAÇÃO FINALIZADA (pedido particular — PILKINGTON: autorização pelo atendente, como os demais particulares)" |
| **ENTREGUES → ENCERRADO** | varredura a cada 10 min (`rc_devolverEntregues_`, 06/11/2026 17h25, Weslley: "card entregue faltando nota de compra de peça da oficina precisa voltar para ENCERRADO") | card do **fluxo novo** (não legado — os antigos ficam na fila do faturamento, decisão dele), sem etiqueta `SEM COBRANÇA FATURAMENTO`, com compra da oficina (PAGAS) sem nota pela mesma regra acima; NFS-e (serviço) só cobre fornecedor com palavra em comum, não entra na contagem | "↪️ Card → ENCERRADO (entregue sem a nota fiscal de N compra(s) da oficina — fornecedor sem nota identificada: …)"; com a nota anexada o card volta sozinho para ENTREGUES (o Butler comenta de novo para o financeiro) |
| **2–6 / ENCERRADO → ENTREGUES direto** | `rc_reavaliarColuna_` e varredura (`rc_liberarEncerrado_`, 06/11/2026 17h36, Weslley: "se não tiver peça a comprar nem a fornecer pode ir direto para ENTREGUES") | nenhum item de checklist (nada comprado, nada da seguradora), nenhuma peça por comprar no pedido (tudo 🚫 ou só mão de obra), sem devolução aberta, card não legado | "↪️ Card → ENTREGUES (sem peça a comprar nem a fornecer · N marcada(s) 🚫 não comprar)" — antes passava por ENCERRADO e esperava 15 dias |
| ENCERRADO → ENTREGUES | rotina diária 7 h (`moverEncerrados_`) | > 15 dias em ENCERRADO e checklists completos **e** a mesma régua da nota (`rc_liberarEncerrado_`; 11/11/2026 — antes não olhava nota e a varredura devolvia 10 min depois: vai-e-volta diário em EUC2D77, OLM4E55, RHR9A41, BBO2G03, QAX3J48). Sem nota o card fica, sem comentário. Só card antigo sem item de checklist sai pelo prazo | "↪️ Card → ENTREGUES (tudo recebido · N compra(s) da oficina com nota no card)" **13/11/2026:** peça do **WEV ESTOQUE** (estoque próprio) não precisa de nota e fica fora da régua. Nota anexada à mão (PDF arrastado para o card, com qualquer nome) só vale depois de **conferida pelo conteúdo**: a varredura de 10 min lê o arquivo (`rc_lerNotasMao_`, até 4 leituras por varredura), e o que for nota fiscal é batizado `NF <EMITENTE> - nº - dd-mm` e entra na régua; o que não for nota não conta. Card em ENTREGUES só volta para ENCERRADO depois de lidos todos os PDFs candidatos (13/11/2026, Weslley: "era melhor conferir pelo conteúdo"). |
| ENCERRADO → FALTA CHEGAR | rotina diária | > 15 dias e item pendente | "Movido automaticamente…" |
| ENCERRADO/ENTREGUES/PENDÊNCIA DE FATURAMENTO/PENDÊNCIA TRATADA → **arquivado** | robô `fat_executar_` | comentário afirmativo com "faturado" (sem "?"; negação só conta a até 2 palavras antes — "não faturado", "ainda não foi faturado" — ou "faturado não"; "faturado, sem desconto" vale) **ou "fechado/fechada" junto de OK / O.S. / ordem** ("OK fechada", "O.S. fechada", "fechado" sozinho; "porta fechada" não) sem nenhuma negação, por usuário de `FAT_USUARIOS`, checklists completos, sem complementar antecipado pendente | evento FATURADO; se falha a condição responde "🧾 Não arquivei: …" |
| idem, **arquivado à mão** por usuário de `FAT_USUARIOS` (10/10/2026) | robô `fat_executar_` (ação `updateCard:closed`) | arquivar = "faturado": mesmas condições; **card antigo** (anterior à virada) só ganha o evento, sem conferir ✔ | evento FATURADO ("arquivado à mão"); se falta ✔ ou há complementar antecipado pendente, o card é **desarquivado** com "🧾 Desarquivei o card: …" |
| FALTA CHEGAR → ENCERRADO pela conta do robô (Butler) que deixa de valer | robô `st_executar_` | no julgamento (90 s depois) há peça sem ✔ | volta para FALTA CHEGAR com "↩️ O card voltou… N peça(s) ficaram sem ✔", sem menção e sem "à mão" (12/11/2026, ACQ0B71) |
| card excluído → recriado | robô `exc_executar_` | quem excluiu não é admin do quadro nem está em `EXC_LIVRES` | recria na mesma coluna com título + descrição completa; "♻️ Card recuperado"; e-mail. **Card vazio** (sem descrição guardada e sem compra registrada) não é recriado: a exclusão fica valendo e só entra o evento `CARD VAZIO EXCLUÍDO` (12/11/2026, Weslley) |

### 2.3 Validação do pedido ("faltas")

Verificadas pelo robô a cada ciclo nos cards com atividade (varredura completa a cada 30 min):
placa válida; modelo, ano e chassi (17 caracteres válidos) — dispensados quando o orçamento foi importado;
lista de peças no padrão; tipo da peça (GENUÍNO/ORIGINAL/PARALELO/USADO, máx. 2); código da peça (exceto
particular e "não comprar"); orçamento da seguradora anexado (exceto PARTICULAR; vale também o `📄 ORÇ`/`📄 ORÇ+` já anexado ao card — card migrado do fluxo antigo não tem a marca na descrição, 13/10/2026); carro no título; chassi do anexo
igual ao da descrição. O robô também **lê os anexos por OCR** e completa placa/chassi/ano/modelo/cor/seguradora/
sinistro e importa as peças do orçamento (seção 6).

### 2.4 Travas (integridade)

- **Colunas** (`st_executar_`): movimento manual para coluna travada, ou de travada para EM COTAÇÃO/FALTA DADOS,
  é desfeito (card volta ao topo da origem) com "@quem 🔒 … O card voltou para X". Exceções aceitas: licença dada
  pelo formulário/robô (240 s, consumida no 1º uso; **desde 11/11/2026 a licença vive no banco do servidor — tabela
  `licenca` — compartilhada entre as instâncias, e só a instância líder roda o robô**: no deploy do ATV4G70 duas
  instâncias rodaram juntas e a da licença não era a que julgou — compra do formulário desfeita e PAGAS apagado);
  **comentário do próprio formulário no card até 3 min antes/depois da ação** ("@fulano registrou compra — 🛒 **COMPRA**",
  "lançou a cotação", "autorizou", "editou o pedido", "marcou…" — `lic_formularioAgiu_`, vale também para a trava de
  checklist); ida para ESPERA e volta para a mesma coluna; FALTA CHEGAR →
  ENCERRADO à mão quando tudo tem ✔; volta à mão para EM COTAÇÃO/FALTA DADOS quando há peça sem cotação
  (robô confirma com "✔ Card em X (movido por @u) — peça(s) aguardando cotação"). A marca "veio de X para a ESPERA"
  (`ST_ESP_`) é apagada sempre que o card sai da ESPERA por caminho aceito (volta para X, licença, coluna livre) e quando
  entra na ESPERA vindo de coluna livre (10/10/2026 — antes ficava para sempre e devolvia o card indevidamente numa
  passagem seguinte).
- **Descrição** (`tr_executar_`): edição manual é restaurada da cópia oficial; aviso no máximo 1×/h por card.
- **Checklist** (`ck_executar_`): nome, data, item ou checklist alterado à mão é desfeito. **Até 06/11/2026 só via ✔ e checklist criado/apagado**: o Trello não guarda no histórico (`/boards/{id}/actions`) item incluído, apagado ou renomeado (`createCheckItem`/`deleteCheckItem`/`updateCheckItem` só chegam pelo webhook) — no ATZ2D85 um item FO apagado à mão ficou sem ser refeito. Agora o servidor guarda essas ações do webhook em memória (`servidor/src/trello/acoesChecklist.ts`, 3 h) e as junta à resposta do histórico que o robô lê (`since` por id dessas ações vira data); o item apagado volta com a previsão do retrato (aba CHECKLISTS). Vale do deploy em diante (memória). **✔ marcado à mão** num item
  - **Peça convertida em cartão (29/12/2026, AVL6479)**: "Converter em cartão" no menu do item tirava a peça do checklist sem a trava ver (a ação é `convertToCardFromCheckItem`, em que `card` é o cartão novo e `cardSource` o card do carro). Agora `ck_normalizar_` põe a ação no formato das outras: a peça volta ao checklist com a previsão e o ✔ do retrato, o cartão criado é **arquivado** (nunca excluído, e só depois de a peça voltar) e o aviso sai no card do carro.
  PAGAS*/FORNECIMENTO* por quem pode receber naquele card vale como **recebimento de hoje** (10/10/2026, 36 ✔ desfeitos em
  5 dias): comentário "📦 RECEBIMENTO — Fulano (✔ marcado no Trello)" com atraso x previsão e a dica da aba, evento
  RECEBIMENTO, coluna reavaliada (`ck_aceitarManual_`; `CK_ACEITA_OK = NAO` volta a desfazer). Quem não pode receber (ex.:
  consultor em Toledo) continua tendo o ✔ desfeito. Desmarcar ✔ à mão continua sendo desfeito.
- **Exclusão**: ver 2.2. Para tirar um card do quadro, **arquivar**.

### 2.5 Prazos, etiquetas e avisos automáticos

| O quê | Regra |
|---|---|
| `due` do card | maior previsão entre os itens de checklist pendentes (`pz_executar_` a cada 5 min, também em card legado; `pv_dueCard_` após mudanças). Sem previsão de peça: **entrada na coluna + 2 dias úteis** (`PZ.DIAS_SEM_PREVISAO`; recalculado a cada troca de coluna; prazo posto à mão só é trocado quando a coluna muda ou quando é anterior à entrada na coluna). "Todas recebidas → a maior previsão de todas" só vale em coluna concluída: card que **volta ao fluxo com peça nova** (TBU8D71, 09/10/2026) não herda a previsão velha e cai na regra de entrada na coluna + 2 d.u. Em ENCERRADO/ENTREGUES/PENDÊNCIA (de faturamento, tratada, **ordem de serviço/comercial e fiscal** — 08/10/2026) o prazo fica **concluído** (`dueComplete`); se o card volta, desconclui. ESPERA não ganha prazo. Em FALTA CHEGAR, quando esse prazo sem previsão vence, o robô comenta uma vez por prazo "⏰ Prazo do card vencido sem previsão de peça — verificar prazo do item X · verificar compra do item Y" (`PZ_SEMPREV_`) (07/10/2026) |
| Etiqueta `ATRASADO` (laranja) | item FORNECIMENTO com previsão vencida sem ✔; comentário "⏰ Fornecimento atrasado — verificar prazo do item X (previsão dd/MM)" **uma vez por item + previsão** (`PZ_FOAV_<card>`; etiqueta tirada e posta de novo não repete); sai sozinha |
| Etiqueta `COTAÇÃO PARCIAL` (laranja) | há peça sem cotação nem justificativa |
| Etiqueta `ORDEM AUTORIZADA` | marcada pelo comprador (`vdf_marcarOrdemAutorizada`); obrigatória para registrar compra; remove `ORDEM NAO AUTORIZADA` |
| Etiqueta `PARADO` (vermelha) | card nas colunas de PENDÊNCIA há > 7 dias sem atividade (rotina 7 h) |
| Etiqueta `CONFERIR FATURAMENTO` (amarela) | ENTREGUES há > 5 dias |
| Etiqueta `SEM COBRANÇA FATURAMENTO` | posta pelas **rotinas de NF** nos cards que abrem em ENTREGUES só para guardar uma nota **sem carro a faturar** (insumo, estoque, material da casa — 10/10/2026, Weslley; **carro de frota/revisão NÃO leva a etiqueta: é conferido pelo faturamento normalmente**, 11/10/2026): o card fica **fora de toda cobrança de faturamento** — sem lembrete no card, fora do resumo diário, sem `CONFERIR FATURAMENTO` (tirada se já tiver) e fora do relatório diário (`fat_semCobranca_`). Arquivar/«faturado» continua funcionando normalmente |
| **SLA** (de hora em hora, dia útil 8–18 h; **cada pendência é avisada uma vez só** desde 10/10/2026 — nova entrada na etapa ou nova previsão é pendência nova; `SLA_REPETIR_DU` = N volta a repetir) | EM COTAÇÃO > 2 d.u. → avisa `SLA_COTAR`; PENDENTE/FINALIZADA > 2 d.u. → `SLA_AUTORIZAR` (ou o consultor, se particular); ENTREGUES > 7 d.u. → `FAT_USUARIOS` no card **uma vez** + **resumo** no card fixo do quadro com todos os cards vencidos por idade, num **único comentário atualizado no lugar** a cada dia útil (editar não notifica de novo; `FAT_RESUMO_ID`; comentário apagado → cria outro; `sla_resumoFaturamento_`; `FAT_RESUMO = NAO` desliga; só atualiza quando a coluna inteira foi varrida) — 10/10/2026, antes saía um lembrete por card por dia; item **PAGAS** sem ✔ 1 d.u. após a previsão → `SLA_RECEBER` (FO atrasada fica só com o aviso "⏰ Fornecimento atrasado" — antes saíam os dois) ("verificar compra do item X" / "verificar prazo do item X"). A entrada na coluna vem do cache `PZ_COL_` (1 chamada ao histórico só na 1ª vez por coluna) |
| Rotina diária 7 h (`rotinaDiariaNucleo_`) | etiquetas `PARADO` e `CONFERIR FATURAMENTO` como acima; o comentário de cobrança em ENTREGUES e o cálculo de prazo antigo (`atualizarPrazos_`) foram desligados em 10/10/2026 (duplicavam o SLA e o `pz_executar_`; `ROT_PRAZOS_ANTIGOS = SIM` religa o segundo); a menção vem de `FAT_USUARIOS` |
| Relatório diário (e-mail 7h15, `REL_EMAILS`) | HTML por unidade: FO vencida; PAGAS sem ✔ > 10 dias; FALTA DADOS parado ≥ 1 dia; ENTREGUES > 5 dias |

### 2.6 Regras de texto nos comentários (definidas por Weslley)

Nunca escrever "seguir com compra/fornecimento", "cotar/comprar" nem "faturado" (essa palavra dispara o
arquivamento). Peça da oficina → "verificar compra do item X"; peça FO → "verificar prazo do item X".

---

## 3. Permissões

| Ação | Quem pode |
|---|---|
| Abrir/editar pedido | qualquer membro do quadro |
| Alterar/remover peça já AUTORIZADA ou COMPRADA; mudar tipo do pedido; passar peça seguradora ↔ particular | só diretoria |
| Modo "rotina" (peça sem tipo/código) | só diretoria |
| Cotação, compra, cotação indisponível, ordem autorizada, alterar previsão, fornecimento | comprador ou diretoria |
| Autorizar peça da seguradora | diretoria |
| Autorizar peça particular | diretoria, quem lançou a peça (`partPor`) ou o criador do card |
| Devolver cotação | diretoria; consultor quando todas as peças são particulares e dele |
| Receber | comprador/diretoria; **qualquer membro** se a unidade do card não é TOLEDO |
| Confirmar faturamento | `FAT_USUARIOS` |
| Excluir card sem recriação | admin do quadro ou `EXC_LIVRES` |
| Padronizar anexos, remover repetidos, ver consumo | diretoria |

Gravações: uma por vez por usuário (lock 25 s); `rid` por requisição torna o reenvio idempotente (o formulário
repete chamadas lentas em paralelo).

---

**Régua da nota e coluna — correções de 16/11/2026.** (1) Item antigo do PAGAS no formato "PEÇA FORNECEDOR - valor"
(BBE0G95: "RETROVISOR DIR ML MATRIZ US - 450,00"): a parte depois do " - " é valor, não fornecedor — o item vale pelas
palavras dele, como o item sem " - ". (2) Nota "NF ML - …" sobrando não cobre fornecedor sem nota que não seja o Mercado
Livre. (3) Card em FALTA CHEGAR sem item nenhum de checklist, sem devolução aberta e com toda peça 🚫 não comprar (AXY2C69)
vai para ENTREGUES — a regra de 06/11 ("sem peça a comprar nem a fornecer pode ir direto para ENTREGUES") passa a valer
também nessa coluna, e a varredura de FALTA CHEGAR reavalia card sem item. (4) Item FO pendente de peça marcada 🚫 não comprar
sai do FORNECIMENTO quando o orçamento **mais novo** do card traz o código como peça da oficina (AVO4E81: calota fornecida
na versão de 20/10 e da oficina na de 30/10, mesmo nº); se o mais novo ainda fornece, ou não há leitura guardada, nada muda.

**Régua da nota POR PEÇA (16/11/2026, Weslley, BDD4D27 Sandero Yelum — "alterar no principal").** As duas peças estavam
lançadas na OPEN TOLEDO e foram compradas em lojas diferentes; a primeira nota liberou o card para ENTREGUES sem a segunda.
Agora, depois da conferência por fornecedor: fornecedor coberto com **2 ou mais peças com código** — se o código de pelo
menos uma está dentro das notas dele (prova de que a nota traz o código do card) e o de outra não aparece em **nenhuma nota
do card**, essa outra conta como compra sem nota (`fornecedor — peça CÓDIGO` no aviso). Só vale quando todas as notas desse
fornecedor têm o conteúdo lido (`nf.cods`, guardado na leitura do anexo; a varredura de ENCERRADO lê as que faltam, no mesmo
limite de leituras). Peça sem código, fornecedor de código próprio (paralelo/usado: nenhum código bate) ou nota sem leitura
= regra de antes (por fornecedor). Card que já está em ENTREGUES com leitura antiga não é mexido.

**Card validado sem peça nenhuma (17/11/2026, Weslley: "continuo com problemas com cards que não têm peça, eles ficam
presos" — SFE3C96 Pulse Zurich, 4 dias em EM COTAÇÃO com 0 peça).** Orçamento importado só de mão de obra em card que já
existia: bloco PEÇAS com a linha "nenhuma peça…", sem falta de dado, sem item de checklist, sem 🚫 e sem fornecimento na
descrição → **ENTREGUES** direto (regra de 06/11), de qualquer coluna antes da compra e de FALTA CHEGAR. Se a descrição
diz que há fornecimento e o checklist FORNECIMENTO não existe (AYZ5A19), o card não é mexido — falta registrar a peça.

**Nota INDICADA por peça (16/11/2026 — ligada no principal às 11h30 com OK do Weslley: "o compras deve indicar, e precisa
aparecer pra ele as notas que já estão anexadas"; virada = compras lançadas a partir de 16/11 12h00, `VD_NF_PECA_DESDE`;
desligar: `VD_NF_PECA=NAO` + `PU_CFG.NF_PECA: 'teste'`). Vale também para a nota que a rotina da madrugada anexa (Qive,
Mercado Livre): aparece no quadro "Notas deste card" e só conta depois de indicada.** Weslley (16/11, 10h34): "o atendente tem que lançar a nota e indicar a peça
que está baixando; o automático era só para aquela vez". Até aqui o "refere-se a:" da aba 📦 Recebimento só dava nome ao
arquivo. Agora: (1) a ligação nota ↔ peça comprada fica guardada (`RC_NFP_<card>`: item do PAGAS → anexo), gravada no
recebimento e por `vdf_indicarNota` (aba Recebimento → quadro "Notas deste card": marca de qual peça é cada nota que já
está no card, sem subir de novo; comentário `🧾 NOTA INDICADA`); (2) a régua (`rc_notasOficina_`) só considera a compra com
nota quando há nota indicada para ela e o anexo continua no card — sem palavra em comum, contagem ou leitura do conteúdo;
peça do WEV ESTOQUE segue dispensada; (3) nota nova (PDF/XML) na aba Recebimento só é enviada com peça marcada. **Virada**:
a regra nova só vale para card em que todas as compras foram lançadas depois de `VD_NF_PECA_DESDE`; card com compra anterior
segue a regra de antes (por fornecedor) — nada volta de ENTREGUES em massa.
**Card com compra anterior à virada (28/12/2026, BBV4D31):** a compra que tem nota indicada, com o anexo ainda no card, conta com nota em
qualquer data; só a que não tem indicação segue a regra por fornecedor. A indicação só entra quando a regra por fornecedor reprova, então
o que ela já aceitava continua aceito; nota indicada para uma compra não sobra para cobrir outro fornecedor.
**Um Salvar para todas as notas (31/12/2026, Weslley, RZS1J24):** cada nota tinha o seu Salvar; salvar uma recarregava o card e apagava as marcas
das outras, e a peça recém-salva aparecia desmarcada por instantes. Agora o quadro "Notas deste card" tem um botão **Salvar notas**, que grava uma nota
por vez (`vdf_indicarNota`) com a tela travada até o card recarregar. Marca não salva sobrevive à recarga; marcar a peça numa nota tira da outra;
deixar compra sem nota pede confirmação; se uma nota falhar, as já gravadas ficam e as outras marcas continuam na tela.
Registrar recebimento com marcação pendente grava as notas antes. Se outra pessoa mudou a nota da peça, vale a dela e a tela avisa; `vdf_indicarNota`
aceita `vistas` (o que a tela sabia estar na nota) e só solta peça dessa lista; sem o campo, `ids` continua sendo a lista completa.

**Compra sem nota (23/12/2026, Weslley):** compra do **EDSON** / **EDSON HONDA** nunca tem nota e não entra na régua (`rc_fornSemNota_`,
inclusive item antigo escrito junto, "… usado edson/500,00"). Outro fornecedor: só peça por peça, autorizada pela **diretoria** no quadro
"Notas deste card" (`vdf_compraSemNota`; grava quem e quando em `RC_NFP_<card>` e comenta `🧾 COMPRA AUTORIZADA SEM NOTA`; dá para voltar
a exigir; indicar uma nota desfaz a dispensa). Botões: `PU_CFG.COMPRA_SEM_NOTA` (`'todos'` desde 23/12/2026, com OK do Weslley).
**A ligação acompanha a nota, não o arquivo (23/12/2026):** se o anexo ligado saiu do card e há uma nota de compra com o mesmo número **e do mesmo
emitente** (guardado na ligação, campo `e`; ligação antiga: todas as palavras do fornecedor da peça; NFS-e não vale), a
ligação vale para ela (`rc_nfPecasCard_`); cópia repetida que o robô apaga passa a ligação para a que fica (`rc_nfTrocarAnexo_`). Duas
notas diferentes com o mesmo número: não adivinha, a compra fica sem nota indicada.

**Nota de refaturamento (16/11/2026 no TESTE; **ligada no principal em 19/11/2026 01h03**, OK do Weslley — desligar: `VD_REFAT=NAO` + `PU_CFG.REFATURAMENTO: 'teste'`).**
No pedido novo e no ✏️ Editar, o consultor responde "🧾 Precisa de nota de refaturamento?" (Não / Sim + de qual empresa é o
CNPJ, opcional — só o nome curto, nunca o número). Com Sim, a descrição oficial ganha `**REFATURAMENTO:** SIM — CNPJ <EMPRESA>`
(cabeçalho, depois do sinistro), a vitrine mostra `🧾 NOTA DE REFATURAMENTO — comprar com nota no CNPJ da <EMPRESA>` e o card
recebe um comentário de registro (marcou / retirou). A marca não se perde quando o robô importa o orçamento nem quando o
pedido é regravado por quem não manda o campo (tela antiga, Rotina). **Compra**: em card com a marca, `vdf_salvarCompra` só
grava compra com `cnpjOk` — a caixa obrigatória "Comprei com nota no CNPJ…" do balão de confirmação (sem ela o servidor devolve
`pedeCnpj` e a tela pergunta em balão); a confirmação sai no comentário da compra. O comprador vê a marca na faixa de avisos
e no resumo lateral. Não muda a régua da nota (ENCERRADO → ENTREGUES).

**Quem liberou o pedido (12/11/2026 — ligado no principal às 12h19, Weslley: "pode ligar já"; desligar: `VD_LIBERADO_POR=NAO` + `PU_CFG.LIBERADO_POR: 'teste'`).**
A conta do Compras (comprador que **não** é diretoria) pode abrir pedido e incluir peça — pedido oral —, mas o envio só sai com
o nome de **quem liberou** (`p.liberadoPor`, 3 letras ou mais, até 60 caracteres, sem `@`). Vale para card novo com peça e para
card existente quando entram mais peças do que saem (corrigir código/descrição ou trocar uma peça por outra não pede); vale
também no salvar parcial. Quando é a única falta, `vdf_salvar` devolve `pedeLiberadoPor` e a tela 2.0 pergunta em balão
("Quem liberou este pedido?") e reenvia. O nome fica no card (`🗣️ Liberado por: …` no `✏️ PEDIDO EDITADO`, ou
`🗣️ PEDIDO ABERTO PELO COMPRAS` em card novo) e no detalhe do evento (`liberado por …`). Atendente, diretoria e Rotina: nada muda.

**Corrigir peça pela aba Autorizar (13/11/2026 — só no TESTE; principal com `VD_AUT_CORRIGIR=SIM` + `PU_CFG.AUT_CORRIGIR: 'todos'`, com OK do Weslley).**
A diretoria corrige o **código** e/ou a **descrição** de uma peça direto na aba Autorizar (`vdf_corrigirPeca`, botão "✏️ Corrigir"):
vale na hora, regrava a linha da peça no pedido e as linhas dela abaixo do marcador (cotações, OBS, autorização) e troca a
assinatura na base de "peça nova" — a peça não vira nova nem volta para cotação. Não vale para peça já comprada (o item do
PAGAS leva o nome antigo) nem para pneu. Comentários: `✏️ DESCRIÇÃO CORRIGIDA NA AUTORIZAÇÃO` e `🔁 CÓDIGO CORRIGIDO NA COTAÇÃO`
(o mesmo da troca de código do comprador); eventos `DESCRIÇÃO CORRIGIDA` / `CÓDIGO CORRIGIDO`.

## 4. Modelo de dados (como vive no Trello hoje)

> Para o servidor próprio, isto vira tabelas (seção 11.3). Aqui está o formato atual, necessário para **migrar**
> os cards existentes e para o período de convivência.

### 4.1 Título e etiquetas

- Título: `PLACA CARRO COR SEGURADORA` (ex.: `RHV1E04 CRUZE PRATA SURA`); pedido particular → `… PARTICULAR`; retorno → `… RETORNO`.
  Carro = nome curto digitado. Placa: `^[A-Z]{3}\d[A-Z0-9]\d{2}$` (antiga e Mercosul equivalentes).
- Seguradoras conhecidas: HDI, PORTO, AZUL, ITAU, YELUM, SANCOR, BRADESCO, ALLIANZ, TOKIO, MAPFRE, SURA, ZURICH,
  SUHAI, MITSUI, EZZE, DARWIN, AMERICAS, SOMPO, GENERALI, ALFA, JUSTOS. No orçamento, vale primeiro o nome colado em
  "Seguradora/Seguros" (cabeçalho), depois qualquer menção solta (e-mail `@hdi-yelum` não faz a Yelum virar HDI).
- Unidade: campo personalizado `Unidade` (TOLEDO, RONDON, CASCAVEL, MOURÃO); cards antigos, por etiqueta.

### 4.2 Descrição (formato "completa")

Separador: linha `=== COTAÇÃO (compras) ===`. Acima, o **bloco do consultor**; abaixo, o **log de cotação/
autorização** (só cresce).

A completa fica na aba `TRAVA` da planilha (coluna E); no Trello aparece a **vitrine**. Toda leitura troca a vitrine
pela completa (`vd_trocarPelaCompleta_`), com cache de 6 h **validado pelo hash da vitrine** (09/10/2026, TBU8D71): se a
vitrine que veio do Trello mudou, o cache não vale e a completa é relida — sem isso o servidor próprio, que mantém o
cache na memória dele, devolvia cotações velhas ao formulário por até 6 h. Na aba Autorizar, peça que já está no checklist
`PAGAS` (card antigo migrado com a compra feita) aparece como "✔ já comprado" e fica fora da autorização.

```
**MODELO:** …            **ANO:** …          **MOTOR/VERSÃO:** …
**CHASSI:** …            **PLACA:** …        **TIPO:** PARTICULAR|RETORNO   (só nesses tipos)
**COR:** …               **SEGURADORA:** …   **SINISTRO:** …
**REFATURAMENTO:** SIM — CNPJ <EMPRESA>   (só quando o pedido precisa de nota de refaturamento; 16/11/2026)

**PEÇAS:**
1. CÓDIGO | DESCRIÇÃO | TIPO[/TIPO2][ | QTD n][ | COMPLEMENTO dd/mm][ | COMPL: AUTORIZADO|ANTECIPADO nome][ | PARTICULAR @user][ | NÃO COMPRAR: motivo][ | ORÇ R$ 1.234,56][ | OBS: texto][ | FOTO]
2. PNEU | 195/65R15 | IMPORTADO|1ª LINHA|<marca>[ mesmos sufixos]
   (pedido de SEGURADORA: o 3º campo tem de ser a MARCA — 02/12/2026; categoria só vale em particular/retorno)
   (ou "_nenhuma peça pela oficina — somente fornecimento da seguradora_")

**FORNECIMENTO (seguradora):** N peça(s) — ver checklist FORNECIMENTO
**FORNECIMENTO COMPLEMENTO:** N peça(s) — ver checklist FORNECIMENTO COMPLEMENTO
**OBS:** observação geral
_Pedido enviado por Nome pelo formulário em dd/MM/yyyy HH:mm_
_Orçamento importado (CILIA|HDI|WEBSOMA)_

=== COTAÇÃO (compras) ===
**COTAÇÃO dd/MM/yyyy - Nome**
REMOVIDA: FORN - NOME PEÇA - R$ 140,00
**FORNECEDOR**
NOME PEÇA - TIPO MARCA - R$ 1.234,56 - 3 dias úteis - [🔗 link](https://…)
**FORNECEDOR - NT**
OBS NOME PEÇA: texto
SEM COTAÇÃO NOME PEÇA: motivo
**AUTORIZAÇÃO dd/MM/yyyy HH:mm - Nome**
AUTORIZADO: FORN - NOME PEÇA - R$ 95,50
OBS GERAL: (autorização) texto
**DEVOLVIDA PARA COTAÇÃO dd/MM/yyyy HH:mm - Nome**
MANTIDA (comprada): CHAVE DA PEÇA
**RECOTAÇÃO dd/MM/yyyy - Nome**
INDISPONÍVEL: FORN - NOME PEÇA - R$ 140,00 - motivo
```

`OBS GERAL: (autorização) …` — a observação geral de quem autorizou vai para o comentário "✅ AUTORIZADO · 📝 …" **e** (11/11/2026, ATV4G70 Tokio: "comprar pelo CNPJ da WEV para refaturamento") (27/11/2026: acima dela, o bloco **Carro** — modelo, ano, motor, chassi com Copiar, cor, seguradora, sinistro — chave `CARRO_TOPO`) (27/11/2026: a mesma faixa mostra também os fornecedores marcados NT na cotação — "Cotados que não têm a peça", chave `NT_AVISO`) é devolvida ao formulário (`obsAutorizacao`, lida por `vd_obsAutorizacoes_` — todas as autorizações ainda valendo; uma `DEVOLVIDA PARA COTAÇÃO` apaga as anteriores). A camada 2.0 mostra em destaque (faixa amarela com barra vermelha, "⚠️ Aviso de quem autorizou — leia antes de comprar") no topo das abas do comprador e dentro do balão de confirmação da compra. Antes o comprador que registrava a compra pelo formulário não via. A mesma faixa traz a **observação geral do pedido** (`**OBS:**` do bloco, escrita pelo consultor — `obs` da resposta do card), que também só aparecia na descrição.

Atributos da peça: `pneu, codigo, descricao, tipos[], medida, categoria, marca, qtd, particular, partPor,
complemento, compData, naoComprar, naoMotivo, valorOrc (líquido unitário no orçamento), obs`.
Regras: `QTD` só quando > 1; `|` dentro de texto vira `/`; peça "NÃO COMPRAR" fica fora de cotação, autorização,
compra, totais e coluna (só registro); `COMPLEMENTO` e `NÃO COMPRAR` não convivem; marcar complemento tira o
não comprar.

**Vitrine** (o que o Trello exibe): cabeçalho em 2 linhas, lista de peças com estado por peça
(🛒 comprada · ✅ autorizada com economia 🟢/🟡/🔴 · cotações · ⛔ não cotada · ⏳ aguardando), peças não
comprar riscadas, grupos 🛡️ seguradora / 👤 particulares, resumo do fornecimento.

**Assinatura de peça** (detecção de peça nova / trava): texto da linha sem numeração, sem `| ORÇ` e sem `| OBS`,
sem acentos, maiúsculas → hash curto guardado por card (`VD_PK2_`). Editar observação ou valor do orçamento não
conta como peça nova; marcar/desmarcar `| COMPLEMENTO` numa peça existente também não (07/10/2026) — o card não volta
para cotação. Mudar descrição, quantidade ou tipo conta como peça nova, **mas o formulário pergunta a quem editou** se a mudança exige nova cotação; respondendo "só acerto", a peça vai em `manterCotacao`, não é tratada como nova, o card fica onde está, cotações/autorizações seguem o código/descrição novos e o card recebe "✏️ Peça alterada sem nova cotação" (07/10/2026).

**Complemento automático**: peça incluída à mão num pedido que tem orçamento da seguradora (importado agora ou já no card) nasce marcada como ➕ complemento (não está no orçamento); quem inclui pode desmarcar (07/10/2026).

**FO que também está na oficina**: item FORNECIMENTO pendente com o mesmo código de uma peça da lista PEÇAS — ou com a mesma descrição (`cp_similar_`) de uma peça ➕ complemento da oficina, caso do orçamento complementar que troca a peça de FO para oficina com código novo (QPG1B84, 07/10/2026) — sai do checklist (a oficina venceu), com comentário "🔁 Passou para a oficina"; roda ao reavaliar a coluna (formulário) e no robô (07/10/2026, RHM1J09). Assinatura de trava (peça autorizada/comprada não pode mudar): `P|CÓD|DESC|TIPOS|QTD`.
**Seguradora passou a fornecer peça que a oficina já comprou (28/10/2026, Weslley, RAM9I31: "o robô precisa saber lidar com esse tipo de situação, abrir a pendência de devolução da oficina e pôr em FALTA CHEGAR")**: quando o item FORNECIMENTO que casa com a peça da oficina é **mais novo que a compra** (laudo novo trouxe a peça como fornecida; idade pelo id do Trello, `cp_idEpoca_`) e a peça está no PAGAS, o item FO **fica**, a compra da oficina entra no checklist **DEVOLUÇÕES** (↩️ "… · devolvida dd/MM (seguradora passou a fornecer) · aguardando NF"), o card recebe o comentário "⚠️ SEGURADORA PASSOU A FORNECER PEÇA JÁ COMPRADA PELA OFICINA — PLACA … verificar devolução do item X ao fornecedor Y" e o evento DEVOLUÇÃO, e a coluna é reavaliada (FO pendente → FALTA CHEGAR). Uma vez por peça (com a devolução já aberta nada se repete). Item FO **mais velho** que a compra continua saindo como antes (a oficina venceu, RHM1J09). `cp_foJaComprada_`. **12/11/2026 (Weslley, RHZ4D88):** o item da compra no PAGAS ganha a marca `· ↩️ A DEVOLVER dd/MM` — com ela a peça **não entra na retirada** (`vdf_salvarRetirada` recusa; antes a guarnição devolvida foi dada como retirada no lugar da peça da seguradora), aparece na descrição do card como "↩️ devolução ao fornecedor" e no formulário com o selo "↩️ em devolução ao fornecedor"; mexer no local não apaga a marca e marcar "devolvida ao fornecedor" nela não abre um 2º item no DEVOLUÇÕES.
**Peça da seguradora que chegou fora do orçamento (12/11/2026, Weslley, RHZ4D88)**: a seguradora mandou a grade e o recobrimento que o orçamento trazia como da oficina; as peças ficaram no estoque esperando coleta e o card não tinha onde registrar. Aba 📦 Recebimento → seção **"Chegou peça da seguradora que não está no card?"** (camada 2.0, chave `PU_CFG.COLETA_FO`): peça, motivo, local e data → `vdf_incluirColetaFo` (quem pode receber no card) cria no checklist DEVOLUÇÕES o item `↩️ PEÇA - SEGURADORA (FO) · chegou dd/MM (em LOCAL — motivo) · aguardando NF`, comenta "📦↩️ PEÇA DA SEGURADORA FORA DO ORÇAMENTO" e registra o evento DEVOLUÇÃO FO. Fecha pela seção "Devoluções ao fornecedor — NF" (nº da NF ou do comprovante de coleta). O card não muda de coluna por isto (em ENCERRADO, a devolução pendente segura como as demais).
**Peça da oficina que a versão nova do orçamento passa para a seguradora (03/11/2026, Weslley, SWQ0F73: "puxou peças de fornecimento para compra")**: o orçamento 279446 mudou de versão (279446.1) e três peças da lista da oficina viraram fornecidas pela SURA; o robô achava que "já tinha" (código na lista PEÇAS / 🚫) e não mexia — a moldura da porta ficou em cotação esperando autorização. Agora, no complemento do robô (`cp_comparar_` → `paraFo`): peça que o orçamento novo traz como **FO**, que **um orçamento anterior do card trazia como da oficina** (`oficinaAntes`, pelo cache de leitura — peça que a diretoria mandou a oficina comprar com o orçamento dizendo FO desde sempre, caso RHM1J09, não volta por aqui) e que **não está no checklist FORNECIMENTO** vira item FO; se ainda **não foi comprada** (código fora de PAGAS/COMPLEMENTO), a linha dela **sai da lista PEÇAS** (`cp_removerDoBloco_`, renumera; também a 🚫 não comprar) e a assinatura da base é atualizada; se **já foi comprada**, a linha fica e a reavaliação da coluna cai na regra de 28/10 (devolução). Comentário "🔁 Passou para a seguradora: … · verificar prazo do item" e a coluna é reavaliada. Em `cp_foNaOficina_`, item FO cujo código o **orçamento mais novo** do card (cache) traz como fornecido **não sai** mais pela regra "FO que também está na oficina" — a seguradora é quem fornece; se a peça da oficina está no PAGAS, é o conflito de 28/10. Peça já **autorizada** pela diretoria (não comprada) fica na lista (a autorização é decisão dela; o comentário avisa "diretoria decide se tira do pedido"). Pelo **formulário** (✏️ ler orçamento, inclusive orçamento já processado relido): `vdf_compararComplemento` devolve `paraFo` e `importarComplemento` tira da tela a peça não comprada/autorizada (a lista vai sem ela no Enviar; o aviso diz "🔁 Passou para a seguradora"); comprada/autorizada fica na tela com aviso; o Enviar registra as linhas no comentário. Exceção única de regra no JS clássico depois da camada 2.0 — autorizada pelo Weslley em 03/11.
**Equipe de consultores por unidade (14/10/2026, Weslley)**: Rondon = @jeziel + @edilsontibes1; Cascavel = @laisalmeida9 (Natan/Laís) + @lucasmoreira50 (`VDF_EQUIPES_PADRAO`; muda pela propriedade `VD_EQUIPES`, formato `RONDON: a, b; CASCAVEL: c`). Qualquer consultor da equipe da unidade do card (campo Unidade) autoriza as peças particulares e devolve cotação como o consultor — também em pedidos antigos abertos por outra conta (ex.: @unitycarservicemarechal) — e é quem o sistema menciona (cotação, autorização aguardando, SLA de autorização, peça nova, quem paga mudou). Unidade sem equipe (Toledo, Mourão): vale quem lançou a peça / criou o card. Membros do card por unidade continuam nas regras do Butler. **Avisos do card aberto pela Rotina** (abertura e ⚠️ FALTA DADOS; 23/12/2026, Weslley): marca Rondon = @jeziel + @edilsontibes1, Cascavel = @cascavelunity, Mourão = @campomouraounitycarservice , Toledo = @marimatos26 + @sidcleimalmann1 (`VDF_AVISO_PADRAO`; muda pela propriedade `VD_EQUIPES_AVISO`). É só menção: não dá permissão de autorizar.
**Seguradora × particular por peça (14/10/2026, Weslley, NPG5429)**: peça incluída à mão (✏️ EDITAR) em card de seguradora pergunta **quem paga** — ➕ Seguradora (complemento) ou 👤 Cliente (particular) — e o envio não sai sem a resposta (antes virava complemento sozinha). A **diretoria** tem em cada peça o botão **👤 p/ particular** / **🛡️ p/ seguradora** (move entre as listas sem perder o que foi digitado; a particular fica para o consultor do pedido autorizar); peça já comprada não muda (cancelar a compra antes). O servidor já recusava essa troca de quem não é diretoria. Na edição só uma lista aparece por vez (seguradora ou particular): um aviso mostra quantas peças a outra lista tem, com o botão **Ver peças particulares / da seguradora**. Ao gravar, a troca de quem paga vira comentário no card: "🔀 **QUEM PAGA MUDOU** — nome" com as peças que passaram para particular (menciona o consultor que autoriza) e as que voltaram para a seguradora.
**Pedido PARTICULAR e a trava de "quem paga" (30/10/2026, UCN8F48, Jeziel)**: fora da diretoria, a trava "só a diretoria passa a peça entre seguradora e particular" vale só em pedido de seguradora — em pedido PARTICULAR toda peça é do cliente e o formulário não manda a marca por peça, então a comparação acusava todas as peças e o consultor não conseguia editar o pedido (mesma exceção já aplicada ao comentário QUEM PAGA MUDOU em 21/10).
**FO revertida para a oficina no orçamento novo (14/10/2026, JDC7H45)**: peça do orçamento importado que vem como da OFICINA e casa **pelo código** com item do FORNECIMENTO — mesmo já ✔ (usaram peça do estoque) — entra na lista PEÇAS como ➕ complemento e o item sai do FORNECIMENTO ("🔁 Passou de fornecida para oficina"); vale também para orçamento **já processado** relido pelo formulário (só pelo código). Pela descrição parecida, só item ainda não entregue. Leitor Cilia: código com ponto no fim (`1312791700. BRAÇO OSCILANTE`) é lido (antes a peça sumia). Orçamento Cilia guardado pelo leitor antigo é relido quando alguém o lê pelo formulário (`VD_LEITOR_V` = 2; o robô continua usando o guardado).
**Peça revertida que a seguradora entrega mesmo assim (14/10/2026, Weslley: recusar/devolver)**: cada reversão fica registrada no card (propriedade `FO_REV_<id>`, também recuperada dos comentários "🔁 Passou para a oficina"); o comentário da reversão avisa "recusar na entrega"; a aba 📦 Recebimento mostra o quadro **🔁 Passaram para a oficina** com os botões **🚫 Recusei na entrega** / **↩️ Chegou e devolvi** (`vdf_foRevertidas` / `vdf_foRevertidaDevolvida`, quem pode receber) → comentário "↩️ **FO REVERTIDA RECUSADA|DEVOLVIDA** — peça" e evento DEVOLUÇÃO FO. A peça não volta para o FORNECIMENTO. Peça tirada do estoque: sem controle de reposição por enquanto (Weslley, 14/10).
**Foto colada no pedido vira capa (03/11/2026, Weslley, DPJ2D42: "colei a foto e o robô não entendeu que era capa e nem anexou")**: imagem colada com Ctrl+V no pedido (fora de uma peça e fora da tela do comprador), sem capa escolhida ainda, vai para o campo da **capa** (`ARQ_ALVO`, camada 2.0) — antes ia para "documentos do pedido" e era lida como orçamento. Com capa já escolhida, ou PDF junto, segue como antes. O anexo sumia porque o **servidor recusava corpo acima de 1 MB** (limite padrão do Fastify, 413) — foto de celular colada passa fácil disso; agora o limite é 22 MB (arquivo de até 15 MB em base64) e, se ainda voltar 413, o formulário manda pelo Google ("nada gravado").
**Marca do pneu obrigatória em pedido de seguradora (02/12/2026, Weslley — AXJ3164: "PNEU 185/65R15 IMPORTADO" chegou cotado a PENDENTE AUTORIZAR sem marca)**: em pedido de **seguradora** o pneu precisa da **marca**; só a categoria (IMPORTADO / 1ª LINHA) vira a falta "falta a marca do pneu" e o card fica em FALTA DADOS. "Marca" genérica (IMPORT, IMP, NACIONAL, QUALQUER, SEM MARCA…) não conta. A regra antiga (categoria **ou** marca) continua só no **particular** (pedido PARTICULAR ou peça 👤 particular) e no retorno. Fica de fora: pneu 🚫 não comprar e pneu **já comprado** (linha `COMPRADO:`). Vale no formulário (`vdf_salvar` recusa; a Rotina abre o card em FALTA DADOS), na conferência do robô (EM COTAÇÃO / FALTA DADOS, e peça nova em card que já andou) e, **do AUTORIZADO COMPRA para trás**, numa varredura do ciclo (`vd_pneuSemMarcaVarrer_`): card em PENDENTE AUTORIZAR, COTAÇÃO FINALIZADA ou AUTORIZADO COMPRA com pneu de seguradora sem marca volta para FALTA DADOS e recebe o aviso ⚠️ normal no ciclo seguinte. Ligada direto no principal por decisão dele; desliga com a propriedade `VD_PNEU_MARCA=NAO`. Funções: `vd_faltaMarcaPneu_`, `vd_marcaGenerica_`, `vd_pneusSemMarca_` (`Validacao.gs`); teste `servidor/test/pneuMarcaSeguradora.test.ts`. **Revisão de 31/12/2026**: (1) "pneu já comprado" vale também para a compra feita pelo formulário — item do pneu (mesma medida) no checklist PAGAS, sem linha `COMPRADO:`; item "↩" (em devolução) não conta. A varredura lê o PAGAS só do card candidato; `vdf_salvar` passa o PAGAS a `vd_analisar_` (`opts.pagas`, `opts.descCompras`). (2) Escrever ou trocar a marca de um pneu já comprado (mesma medida e quantidade) não é peça nova: o card fica onde está e a base de peça nova acompanha a marca; o item do PAGAS fica com o nome da compra (o sistema não renomeia item de compra em correção de descrição). (3) Card em FALTA DADOS com pneu de seguradora sem marca e não comprado não recebe autorização nem compra: `vdf_autorizar` e `vdf_salvarCompra` recusam com "PNEU <medida>: falta a marca do pneu — o card está em FALTA DADOS PARA COTAR. Abra o pedido no formulário (✏️ editar/incluir peça), escreva a marca do pneu (ex.: PIRELLI) e envie; depois disso o card volta a andar." e `vdf_carregarCard` devolve `podeAutorizar: false` (`vdf_travaMarcaPneu_`, mesmo teste da varredura — `vd_pneusSemMarcaCard_`; envio só com a marca 🚫 não comprar passa; particular, retorno, pneu 👤/🚫, pneu comprado, card antigo e card em outra coluna ficam de fora). (4) API com categoria E marca do pneu no mesmo envio: fica a marca (marca genérica não derruba a categoria). Testes em `servidor/test/fluxosPendentes3112.test.ts`. **3ª rodada (31/12/2026)**: a conferência do ciclo (`vd_conferirCard_`) também olha o PAGAS — só quando a falta da marca aparece, lê os checklists daquele card — e o card em FALTA DADOS só por marca de pneu já comprado sai sozinho, para onde estava no fluxo (`vd_destinoPneuPago_`: peça por cotar → EM COTAÇÃO; cotada sem autorização → PENDENTE AUTORIZAR; senão AUTORIZADO COMPRA e a reavaliação de sempre). Pneu comprado é reconhecido também no item antigo do PAGAS ("FORN - [CÓD] PNEU … - R$", "2 PNEU …", "(x2)") e com a medida escrita de outro jeito ("185/65/15", "185/65 R15", "185 65 15"): a medida é normalizada dos dois lados (`vd_medidaNorm_`) e precisa estar no trecho da peça, que tem de começar por PNEU (antes só quantidade e código: "VALVULA DE PNEU 185/65R15" não conta). Medida aceita também "185/65-15" e só vale com cara de pneu (largura 125–355 terminada em 5, perfil 25–95, aro 10–24): código de peça como "8K0 941 03 04" não é medida.
**Pneu de seguradora lido pelo robô espera confirmação (29/12/2026, Weslley — TBR8I78: "sempre confirmar")**: o complemento trouxe o pneu com a marca escrita no PDF, a marca lida valeu como informada e o pneu foi para EM COTAÇÃO sem ninguém da casa conferir (e o modelo se perdeu). Agora o pneu que o **robô** lê do orçamento entra **sem a marca**, com marca e modelo na observação da peça (`OBS: ORÇAMENTO: GOODYEAR EFFICIENTGRIP`); a regra de 02/12 segura o card em FALTA DADOS até alguém escrever a marca no formulário — escrever é confirmar. Vale no complemento e no card antigo que volta (`cp_aplicar_`), no 1º orçamento (`vd_importarOrcamento_`) e no card aberto pela Rotina (`vdf_salvar` com `rotina`), mesmo que a Rotina mande a marca. Fica de fora: particular, retorno, 🚫 não comprar, pneu que já estava no card e o que a pessoa envia pelo formulário. Muda a regra de 01/12 (AVZ3I63), em que a marca lida bastava. O aviso pede para confirmar o pneu (antes: "marcar o tipo", que pneu não tem) e, em card aberto pela Rotina, marca a casa (`vdf_quemAvisar_`) também no complemento e na PEÇA NOVA. A leitura guardada do anexo passa a levar a descrição do pneu (5º campo); leitura antiga segue valendo, só sem o modelo. Desliga com `VD_PNEU_CONFIRMA=NAO`. Funções: `vd_pneuAConfirmar_`, `vd_pneuTextoOrc_`, `vd_pneuDoOrc_`; teste `servidor/test/pneuConfirmaRobo.test.ts`.

**Pneu com medida "175/65/R14" e código IMP (03/11/2026, DPJ2D42, orçamento particular)**: o Cilia do orçamentista trouxe "PNEU 175/65/R14 · Cód: 1756514IMP"; a medida com barra **e** R não casava e a peça virava "IMP PNEU · 1756514". `vd_pneuDaDescricao_` aceita `/R`; "IMP" solto = categoria IMPORTADO. `VERSAO_LEITOR` 8, `VD_LEITOR_V` 10.
**Trava do acionador com validade e fila no Google (03/11/2026, Weslley; e-mail do Google de 28/10 "limite de execuções simultâneas")**: quase todo dia uma execução do acionador do Apps Script (`validarDadosPedido`/`verificarAlteracoesDescricao`) fica presa 32 min e morre com "server error" do Google; presa, segurava a trava do script e as execuções seguintes esperavam até 30 s e pulavam a vez (meia hora sem log de descrição e sem vigia; em 28/10, com o BEQ3B77 e as repetições do formulário por cima, o projeto passou de 800 simultâneas e dezenas de execuções foram recusadas em 0 s das 12h13 às 16h35). Agora `vd_travaAcionador_`: espera curta (2–5 s), quem toma a trava anota a hora no cache (`vd_trava_acionador`) e, se a trava está ocupada há mais de 5 min (`VD_TRAVA_PRESA_MS`), a execução presa é dada por abandonada e a nova segue. No formulário (`chamarGoogle`), resposta 429 ou página de erro de "execuções simultâneas" não dispara chamadas em paralelo: espera 15 s e repete uma vez; depois avisa "o Google está com fila". Fica para depois (item 3): tirar o log de descrição e o vigia do Apps Script.
**Nº da ordem (Databox) obrigatório segura o card (03/11/2026, Weslley, UCL3A77: "a O.S. é um dado obrigatório, deveria segurar o card")**: o campo personalizado "Nº Ordem" era exigido só pela tela do formulário; card aberto pela Rotina a partir do portal (antes de existir a O.S.) ou criado direto no Trello passava sem ele — o UCL3A77 (só FO) foi a FALTA CHEGAR sem nº. Agora, na conferência de EM COTAÇÃO / FALTA DADOS (`vd_conferirCard_` → `vd_faltaOrdem_`), campo vazio = falta "nº da ordem (Databox) — abra a O.S. e informe o nº pelo ✏️": o card fica em FALTA DADOS até alguém preencher pelo formulário; depois segue sozinho (só FO → FALTA CHEGAR). Pedido PARTICULAR fora (no formulário o nº é opcional nele, 13/10). Tolerância de 2 min para card recém-criado (o formulário grava o nº logo depois); card antigo fora, como sempre; card lido sem os campos personalizados não acusa. Card da rotina sem nº já **nasce** em FALTA DADOS (`vdf_salvar`, `semOrdem`) com a linha no comentário 🤖; propriedade `VD_ROTINA_<id>` marca o card da rotina; o aviso ⚠️ FALTA DADOS dele e o comentário 🤖 mencionam a **equipe da unidade** (`vdf_equipeDoCard_`: Rondon/Cascavel) e ninguém quando a unidade não tem equipe (o criador é o usuário do Weslley) — 06/11/2026, RED2H92: Cascavel não viu o card da rotina e abriu outro à mão. Cards já além de EM COTAÇÃO sem nº não são puxados de volta (relatar, não mover).
**Chassi curto de carro antigo (04/11/2026, Weslley; Fusca 1980 ICT9375 — Sidi: "chassi do Fusca são 6 dígitos, no Trello tem que ser 17")**: carro com ano de fabricação **até 1980** (o padrão VIN de 17 é de 1981) pode ter o chassi curto, escrito como está no documento (5 a 17 letras/números, pode ter I/O/Q, sem zeros à esquerda). `vd_chassiValido_(chassi, ano)` + `vd_anoAntigo_` no robô/servidor (vale para a falta "chassi inválido", que agora explica a regra); ano válido passa a aceitar 1950+ (`vd_anoValido_`). Formulário (camada 2.0): com o ano até 1980 preenchido, a dica do campo diz "chassi curto aceito" e "falta chassi (17 caracteres)" sai das faltas; sem o ano, a dica pede para preencher o ano. Tela clássica (`?v2=0`) continua exigindo 17.
**Compra: confirmação e parcial só com escolha do comprador (05/11/2026, Weslley; ARX9B84 Ford Cargo — comprador: "a compra foi registrada sem eu registrar")**: na aba Compra o fornecedor autorizado vem pré-marcado em cada peça e o "Salvar parcial" gravava como comprado tudo o que estava marcado (ele abriu a aba para marcar a situação do complementar e salvou; sem comentário e sem mover, só o checklist PAGAS COMPLEMENTO e o 🛒 na descrição). Camada 2.0: (1) **Salvar parcial** registra compra só da peça em que o comprador **escolheu/confirmou** o fornecedor (`change` real no seletor); o pré-marcado fica como sugestão e o balão avisa quais ficaram de fora; o resto do parcial (situação do complementar, prints) segue; (2) antes de gravar (parcial ou Enviar compra) um **balão** lista o que vai ser registrado como compra e pede confirmação. O envio ao servidor (`vdf_salvarCompra`) não mudou; `?v2=0` segue como antes. Desfazer compra registrada por engano: botão **Cancelar compra** na peça (aba Compra, com motivo) — o card volta a AUTORIZADO COMPRA.
**Fornecimento CLIENTE no orçamento entra como 🚫 cliente fornece (05/11/2026, Weslley, DPJ2D42: "não importou o parachoque" → "importar sempre")**: peça do Cilia com fornecimento **Cliente** (o cliente traz a peça; sem preço) ficava fora do card desde 08/10. Agora entra na lista da oficina marcada **🚫 não comprar — "cliente fornece (orçamento)"**: fica visível no card e, se a oficina tiver de comprar, o consultor tira o 🚫 pelo ✏️. Vale nos dois layouts do Cilia (`COD:` e padrão — no padrão a linha "CLIENTE - - -" também deixava de casar e podia desalinhar os preços seguintes) e em pedido de seguradora ou particular. O cache do orçamento guarda a marca (`vd_orcCompacto_[6]`). `VERSAO_LEITOR` 9, `VD_LEITOR_V` 11. Reler pelo formulário um orçamento **já processado** (regra de 13/10: nada da oficina entra de novo) abre exceção para a peça 🚫 "cliente fornece" que o card não tem — entra como registro, sem cotação (`vdf_compararComplemento`).
**Devolução aberta segura o card em FALTA CHEGAR (05/11/2026, Weslley, BBQ3D35 Jeep: "não tem peças a autorizar e não consigo voltar para FALTA CHEGAR"; regra dele de 28/10)**: item do checklist DEVOLUÇÕES **aguardando NF** é pendência de chegada em `rc_reavaliarColuna_`: FALTA CHEGAR não encerra enquanto houver devolução aberta; card em ENCERRADO com devolução aberta volta a FALTA CHEGAR; "sem peça para a oficina comprar" / "toda peça já comprada" vão para FALTA CHEGAR (não ENCERRADO) enquanto a devolução não tiver NF. Peça "⛔ não cotada" continua sendo decisão pendente: para o card sair de COTAÇÃO FINALIZADA sem compra, a diretoria marca as peças 🚫 não comprar na aba ✅ Autorizar (a mensagem da trava de FALTA CHEGAR agora diz isso).
**Cancelar devolução (17/11/2026, Weslley, RAM9I31 TIGGO 2 · O.S. 1924: "olha esse e ajusta de uma vez")**: devolução aberta em 28/10 (seguradora passou a fornecer o radiador que a oficina já tinha comprado); em 05/11 o complemento autorizou as duas peças e a compra da oficina ficou valendo — o card seguia em FALTA CHEGAR pedindo uma NF de devolução que não vai existir. `vdf_cancelarDevolucao` (quem registra recebimento: comprador / diretoria; motivo obrigatório): o item do checklist DEVOLUÇÕES **fica** (registro) com `· devolução cancelada dd/MM (motivo)` e ✔; a marca `↩️ A DEVOLVER` sai da compra (PAGAS*); comentário `↩️ DEVOLUÇÃO CANCELADA` (sem menção) + evento DEVOLUÇÃO; a coluna é reavaliada (e liberada, se cair em ENCERRADO). Devolução com NF informada não se cancela. Se a compra já não está no PAGAS, o retorno e o comentário avisam para lançar a compra de novo. Tela: botão "Não vai devolver? Cancelar devolução" em cada devolução pendente (aba 📦 Recebimento, camada 2.0, balão com motivo), chave `PU_CFG.CANCELAR_DEVOLUCAO` = `todos` (OK do Weslley 17/11 22h23: "pode aplicar direto no principal"). **31/12/2026**: ao cancelar, a observação "OBS <peça>: (devolvida dd/MM · FORN) motivo" que a devolução tinha deixado na peça sai (`rc_tirarObsDevolvida_`; só a última, e só com a descrição completa lida). A nota que estava ligada ao item antigo do PAGAS continua tendo de ser indicada de novo na compra refeita: a ligação é pelo id do item e não guarda de qual peça era. **NF de devolução (31/12/2026)**: `vdf_salvarDevolucao` reavalia a coluna na hora (`rc_reavaliarColuna_` com `reavaliar`, depois `rc_liberarEncerrado_`), como cancelar e dispensar já faziam — o card não espera mais a varredura de 10 min em FALTA CHEGAR. **3ª rodada (31/12/2026)**: a observação do pneu casa pela medida ("OBS PNEU 185/65R15:" × item "PNEU 185/65R15 PIRELLI"); com outra devolução aberta da mesma peça, sai só a observação da devolução cancelada (mesma data e motivo) — sem conseguir dizer qual é, não tira nenhuma (`rc_tirarObsDevolvida_`).
**Checklist feito à mão: nada se perde (17/11/2026, Weslley, AYZ5A19 S10 · O.S. 2666: "precisamos salvar o que tem antes de apagar, o que tinha nele?")**: em 28/10 o Compras criou o card e um checklist "FORNECIMENTO ZACARIAS" à mão; 3 min depois salvou o pedido pelo formulário, que **adotou** esse checklist (valia qualquer nome com "FORNECIMENTO") e a trava apagou o checklist inteiro, com a peça dentro — o card ficou em FALTA CHEGAR sem item e o nome da peça não ficou em lugar nenhum (o Trello não guarda item de checklist apagado). Agora: (1) `vdf_checklistFornecimento_` só usa e só compara checklists com o **nome oficial** (`FORNECIMENTO` / `FORNECIMENTO COMPLEMENTO`) — com checklist à mão no card, cria o oficial; (2) a trava, antes de apagar checklist criado à mão, lê os itens e escreve-os no comentário `🔒 ALTERAÇÃO NÃO PERMITIDA` e no evento CHECKLIST DESFEITO (`— tinha N item(ns): …`); se não conseguir ler, não apaga.
**Régua da nota: baixa pelo código da peça dentro da nota (19/11/2026, Weslley: "ler o conteúdo das notas e dar a baixa fiscal no que for possível na coluna de encerrados")**: fornecedor sem nota identificada pelo nome fica coberto quando todas as peças dele no PAGAS têm código e todos esses códigos aparecem no conteúdo de alguma nota do card (leitura guardada `nf.cods`). Resolve nome de fornecedor digitado errado no item ("IMPEIRAL", "MAHEMAR") e razão social fora do cadastro. A leitura do conteúdo das notas passa a ser feita também em card com uma só compra com código.
**Item FO só sai por descrição se a posição for a mesma (19/11/2026, ACZ5D61 Basalt · O.S. 2826, alerta do monitoramento de 18/11)**: em `cp_foNaOficina_`, a comparação por descrição (peça ➕ complemento da oficina com código diferente) exigia só "nenhum eixo de posição em conflito" — DEFLETOR **SUP** DO RADIADOR (FO) casou com DEFLETOR **DIR** DO RADIADOR (oficina) e o item FO foi apagado, sumindo com a peça do card. Agora os dois lados têm de ter exatamente a mesma posição (mesmos eixos e valores).
**"WEV" sozinho dispensa nota (19/11/2026, Weslley, RNG0J11 Doblo · O.S. 2528: "sim, dispensar")**: compra lançada com fornecedor `WEV` vale como `WEV ESTOQUE` na régua da nota (estoque próprio, sem nota fiscal de compra). O card ia e voltava de ENTREGUES cobrando nota do "WEV" e o Compras chegou a registrar devolução da peça para sair do laço.
**Régua da nota: anexo repetido conta uma vez e fornecedor abreviado bate com o cadastro (18/11/2026, Weslley, TBD4H07 Saveiro · "tá aparecendo muita coisa" antes de ENTREGUES)**: o card foi ENCERRADO → ENTREGUES → ENCERRADO três vezes no dia. As duas notas certas estavam no card (T.O. Belfiori = IMPERIAL; Vox = VW CASCAVEL), mas o item "VW CAS" (abreviado) não batia com o cadastro "VW CASCAVEL"; quando o Compras subia as mesmas notas de novo, a cópia contava como "nota sobrando" e liberava o card, o robô apagava a cópia (anexo repetido) e a varredura devolvia. Agora (`rc_notasOficina_`): anexo com mesmo nome e mesmo tamanho conta uma vez; fornecedor do item com 2+ palavras casa com nome/apelido do cadastro por palavra inteira ou começo de palavra (mín. 3 letras).
**Item FO de peça 🚫 não comprar: o robô lê o orçamento se não tiver a leitura guardada (18/11/2026, Weslley, UBD7A27 Tracker HDI · "ao ler novamente pelo formulário ele não tinha lido")**: a regra de 16/11 (AVO4E81) só consultava a leitura **guardada** do orçamento mais novo; orçamento que entra pelo formulário com o card já em FALTA CHEGAR não tem leitura guardada (o robô só lê anexo de card em cotação), e o item FO da guia 52200686 segurou o card de 13/11 a 18/11. Agora, sem leitura guardada e com item FO pendente de peça 🚫, `cp_foNaOficina_` lê o anexo na hora.
**Nada para cotar e peça já autorizada → AUTORIZADO COMPRA (18/11/2026, Weslley, ATV4G70 F350 · O.S. 2802, conferência dos cards em cotação)**: card em EM COTAÇÃO / FALTA DADOS, sem falta de dado, em que toda peça ainda não comprada já está autorizada (nada esperando cotação nem decisão) vai para **AUTORIZADO COMPRA** com `↪️ … (nada para cotar: N peça(s) já autorizada(s) — verificar compra do item …)`. Antes só havia a regra "toda peça já comprada"; com uma autorizada sem compra o card ficava em EM COTAÇÃO e o robô cobrava cotação atrasada.
**Dois orçamentos do Cilia para a mesma placa (18/11/2026, Weslley, ARX9B84 CARGO BRADESCO · O.S. 2214: "é novo sinistro, o sistema achou que era o mesmo")**: o Cilia tinha 1973850 (CASCO, o do card) e 1973851 (CARROCERIA, o baú) com o **mesmo nº de sinistro**; a versão 1973851.2 entrou no card do casco como complemento. Agora, antes de anexar, a rotina do Cilia compara a identidade do orçamento (`cl_idOrc_`: nº sem a versão + cobertura do cabeçalho do PDF, guardada na leitura do anexo em `ci`): se o card tem orçamento do Cilia com **outro número e outra cobertura**, não anexa nem importa — comenta no card (registro, sem menção) que é outro orçamento e que precisa de card próprio, e registra na aba CILIA API. Número diferente com a mesma cobertura (orçamento refeito) segue como antes. Com dois cards abertos da placa, decide o que já tem versão daquele nº de orçamento nos anexos.
**Fornecimento na descrição sem item no checklist → FALTA DADOS (17/11/2026, Weslley, AYZ5A19: "esse vamos colocar em falta dados pra equipe ajustar")**: pedido só com fornecimento da seguradora (nenhuma peça da oficina, nenhuma 🚫) cuja descrição declara N peça(s) de fornecimento e o card não tem item em checklist nenhum: em FALTA CHEGAR a reavaliação leva para **FALTA DADOS** (`↪️ Card → FALTA DADOS (…lançar a peça de novo pelo formulário)`); em FALTA DADOS/EM COTAÇÃO o validador mantém a falta "peça da seguradora: a descrição diz N peça(s)…, mas o checklist FORNECIMENTO está vazio" (`vd_faltaFoSemItem_`; card mexido há menos de 3 min é reconferido no ciclo seguinte — o formulário grava a descrição antes do checklist. Corrigido em 18/11: com a espera de 10 min sem reconferência o AYZ5A19 saiu de FALTA DADOS para EM COTAÇÃO 2 min depois de entrar; a reavaliação agora também tira esse caso de EM COTAÇÃO). Relançada a peça pelo formulário, o card segue sozinho.
**Placa puxada do orçamento (15/10/2026, Weslley, RHR9A41)**: ao ler um documento no pedido, o formulário preenche a placa vazia com a `placaSug` do servidor (`vdf_respostaLeitura_`): a placa "com rótulo" (logo depois de PLACA, no Cilia) se for única; senão a única placa achada; senão a única que não tem cara de ano (ex.: "4X4 AUT 2022" no modelo virava a placa falsa AUT2022 e, com duas placas, nada era preenchido).
**Card com 📄 ORÇ anexado e sem peças (15/10/2026, Weslley, RHR9A41)**: o orçamento anexado pelo robô (API do Cilia) só conta como "já importado" se o card tem peças (ou itens de fornecimento). Sem peças, o ✏️ EDITAR lê sozinho o 📄 ORÇ mais novo e importa as peças como pedido novo (antes ficava "importado", o PDF não era lido nem pelo "ler" e a peça digitada virava ➕ complemento); a exigência de orçamento anexado continua satisfeita por esse anexo.
**Observação da peça na descrição (15/10/2026, Weslley, BET7D44)**: a observação escrita na peça no pedido (campo Observação, gravada como `| OBS:` na descrição completa) aparece na vitrine do card como "📝 texto" logo abaixo da peça — inclusive nas 🚫 não comprar. Os cards que já tinham observação são regravados uma vez só, aos poucos, pelo ciclo do robô (`vd_obsVitrine_`, propriedade `VD_OBSVIT`; a descrição completa não muda).
**Código ou foto na peça particular/retorno (22/10/2026, Weslley)**: onde o código é opcional — pedido PARTICULAR, peça 👤 particular em card de seguradora e pedido de RETORNO — a peça nova (ou com descrição mudada) precisa do **código** ou de uma **foto da peça**. Cada peça ganha "📷 Foto da peça" no pedido (camada 2.0); a foto sobe com o pedido, vai para o card como "📸 PLACA · peça DESCRIÇÃO · dd/mm" e a linha ganha `| FOTO` (fora da assinatura: não é peça nova; a vitrine mostra "📷 foto"). Peça que já estava no card fica como está; pneu, 🚫 não comprar e card aberto pela Rotina não entram. Regra no servidor (`vdf_salvar`, `vdf_fotoPecaLigada_`): sempre no TESTE; no principal com a propriedade `VD_FOTO_PECA=SIM` + `FOTO_PECA: 'todos'` no `powerup/config.js` (hoje `'teste'`).

**Orçamento só de mão de obra (23/10/2026, Weslley: "orçamentos só de mão de obra também devem ter card aberto e o robô deve encaminhá-los para ENCERRADO automaticamente"; DTA9330, GHH1I54, FYS4A72)**: a Rotina Unity abre o card pela API (`vdf_salvar` com `rotina:true` + `soMaoDeObra:true`, diretoria, card novo). Sem peça nenhuma: não exige peça nem PDF anexado, mas exige `orcamento.origem` (vira a linha "_Orçamento importado (…)_", que dispensa modelo/ano/chassi como em todo orçamento importado). Recusa (com o motivo) se a placa tem orçamento na base do robô com peça de TROCA ou FO, ou se veio peça/FO no pedido. O bloco PEÇAS leva `_nenhuma peça pela oficina — orçamento só de mão de obra (sem peça de troca nem fornecimento)_` (`VD_SO_MO_LINHA`, lida por `vd_soMaoDeObra_`): por começar com "nenhuma peça" o robô não acusa "lista de peças no padrão" e a linha não é peça nova nas colunas depois da cotação. A base de peças (`VD_PK2_`) é registrada na criação. Editar o card sem peça (unidade, ordem, OBS) pela API mantém a marca; incluir peça tira a marca e o card volta a EM COTAÇÃO pela regra de peça nova. A tela do formulário ainda pede "Adicione pelo menos uma peça" ao editar esse card (validação da tela clássica, não mexida). Chave: `vdf_soMaoDeObraLigada_` — sempre no TESTE; no principal com a propriedade `VD_SO_MO=SIM`; sem ela `soMaoDeObra` é ignorado e vale a recusa de sempre. (Card já aberto sem peça continua indo para ENCERRADO por `vdf_encerrarSemPecas`, 20/10.)
**Ler o orçamento num card com peças lançadas à mão (22/10/2026, Weslley, AYT6699)**: no ✏️ EDITAR, ler (ou "Importar de novo") o orçamento compara com as peças do card também quando o anexo já foi processado: a peça que o orçamento traz (casada pelo código ou pela descrição, `cp_comparar_` → `casadas`) passa a aparecer como **do orçamento** (faixa verde) e, se foi lançada **sem código**, recebe o código e o valor do orçamento (antes só a peça que já tinha código era atualizada, e reler um orçamento já processado não atualizava nada). Só grava no Enviar. Ao abrir o card, peça com valor do orçamento em card com orçamento aparece como do orçamento (antes complemento e peça de card particular eram sempre "incluída à mão").
**Robô não devolve para FALTA DADOS com descrição velha (22/10/2026, Weslley, AYT6699)**: o formulário salvou e levou o card para EM COTAÇÃO; 3 s depois o ciclo do robô, com a descrição completa anterior na mão, devolveu o card para FALTA DADOS sem comentário (o aviso era o mesmo) — foi preciso enviar 2 vezes. Antes de devolver para FALTA DADOS um card mexido nos últimos 5 min, o robô confere (`vd_completaAtrasada_`) se a cópia oficial (aba TRAVA) bate com a vitrine do Trello e com a descrição que ele leu; se não bate, não mexe e não marca o card como visto — o próximo ciclo olha de novo.
**Ciclo do robô pelo aviso do Trello (22/10/2026, Weslley: "altera e monitora", direto no principal)**: card que mudou → ciclo em segundos pelo webhook (como antes) e um **seguimento 100 s depois** (as travas de coluna/checklist julgam movimento com mais de 90 s; licença vale 4 min). O despertador de 1 min do servidor continua (chave do Google, rotinas diárias), mas a **varredura do quadro** roda só a cada 10 min (minuto múltiplo de 10, para os prazos de 5 em 5 continuarem), de madrugada (3h–5h59, anexos antigos) a cada minuto, e sempre que passar de 10,5 min sem ciclo. Aviso de "robô parado" passou de 10 para 25 min. Voltar ao jeito antigo: `ROBO_VARREDURA_MIN = 1` em `servidor/src/gas/ponte.ts`. Contadores em `GET /tarefas/robo/rapido` (seguimentos, varreduras, pulados).
**Print "Peças do sinistro" da HDI lido em colunas (23/10/2026, Weslley, FUR0C92)**: (1) cabeçalho com dados na mesma linha ("Prev.Entrega 20/10/26", "Entrega Fornecedor 20/10/26 …") não vira mais peça; (2) duas peças na mesma linha (a 1ª palavra se repete: "MOLDURA … DIR … MOLDURA … ESQ …") viram duas; (3) nas linhas das colunas Entrega/Fornecedor/Tel/E-mail, cada data seguida de nome é o fornecedor da próxima peça, na ordem do portal (uma linha com um fornecedor logo depois da peça é dessa peça); a data dessas células não marca entrega; (4) concessionária "MARCA cidade UF" sozinha na linha ("Servopa VW Curitiba PR") não é peça; (5) código Mitsubishi "62022W730P" não é mais partido em "62022 W730P" (a separação de código grudado só vale quando vem palavra depois dos dígitos).
**"QTD 1" não é fornecedor (23/10/2026, Weslley, SFL9F03)**: no Status das Peças do Cilia lido por OCR, a linha depois de "FORNECEDOR" podia ser a quantidade ("QTD 1") e o item FO ficava "LANTERNA TRASEIRA ESQ - QTD 1". Agora o leitor pula a quantidade, `vdf_atualizarFornecimento` ignora fornecedor "QTD n" e o sufixo " - QTD n" que já estava em item sai do nome base (`pv_baseFo_`).
**Chassi diferente do anexo — confirmação no formulário (07/12/2026, Weslley, APZ6563: "o chassi do orçamento está errado e agora o card voltou para falta dados")**: chassi da descrição diferente do que o orçamento/documento anexado traz continua devolvendo o card a FALTA DADOS, **até alguém confirmar**. Ao salvar pelo ✏️ EDITAR com chassi diferente do anexo já lido, `vdf_salvar` recusa (`{ok:false, chassiDiverge:{digitado, anexos}}`) e a tela pergunta: "o certo é o que eu digitei" (reenvia com `chassiConfirmado:true`) ou "usar o do anexo". Confirmado, grava a propriedade `VD_CHOK_<card>` = chassi, comenta `✅ CHASSI CONFIRMADO — Nome (usuário) …` (sem menção) e o robô não barra mais esse chassi nesse card (trocar o chassi de novo pede nova confirmação). Qualquer membro que edita o pedido pode confirmar. Ligado direto no principal (OK do Weslley em 07/12); desligar a pergunta: propriedade `VD_CHASSI_CONF=NAO`.

**Chassi do orçamento com tamanho errado (26/10/2026, Weslley, APO0I47)**: quando o documento traz o chassi com tamanho diferente de 17 (ex.: "9BWB05W58P078022", 16 — erro do próprio orçamento), ele continua não sendo preenchido, mas o robô avisa no comentário do card ("ℹ️ o anexo … traz o chassi … com 16 caracteres (chassi tem 17) — confira no documento do carro e preencha pelo ✏️ EDITAR") e a leitura no formulário mostra o mesmo aviso (`vd_extrair_` → `chassiInvalido`). Vale para leituras novas; anexo já lido antes fica com a leitura guardada.
**Autorizar com peça ainda sem cotação (16/10/2026, Weslley, NPG5429)**: peça do card sem cotação, sem justificativa "sem cotação", sem autorização e fora dos checklists PAGAS (ex.: complemento novo que acabou de entrar em EM COTAÇÃO) segura o card: "Enviar autorização" sem escolha nova é recusado com o aviso da peça pendente; autorização com escolha nova é gravada, mas o card não vai para AUTORIZADO COMPRA ("⏳ Aguarda: cotação do comprador: …"). Antes o fechamento das autorizações antigas levava o card para AUTORIZADO COMPRA com a peça sem cotar.
**Cache de leitura de anexos na planilha (16/10/2026, alerta "Propriedades do script em 386 KB")**: a leitura guardada de cada anexo (antes `VD_ANX3_<anexo>` nas Propriedades do script — 181 KB de 445 KB, limite ~500 KB) fica na aba **ANEXOS** da planilha de controle (`vd_anxGet_` / `vd_anxSet_` / `vd_anxTem_`, com memória da execução e CacheService na frente; até 45 KB por leitura, então orçamento grande também guarda as peças). As `VD_ANX3_` antigas são lidas normalmente e migram aos poucos no ciclo (`vd_anxMigrar_`, 80 por volta; `VD_ANX_`/`VD_ANX2_` de versões velhas são apagadas). A limpeza diária tira da aba as leituras de anexo que não está mais em card aberto. O "Consumo" da diretoria (`vdf_consumo`) mostra o uso das propriedades por prefixo.

**Chave da peça**: código sem espaços; sem código → descrição sem acento; pneu → `PNEU <medida>`. Item de
checklist casa pelo prefixo `chave + ' '` (código/pneu) ou `chave + ' - '` (descrição).

### 4.3 Cotação / autorização / compra

- Cotação: fornecedor (normalizado pelo cadastro), tipo+marca, valor, **prazo em dias úteis**, link opcional (guardado sem
  o rastreio — AliExpress só `/item/<id>.html`, Mercado Livre/Shopee/Amazon só o caminho, demais sem `utm_`/`spm` etc.; parênteses
  viram `%28 %29`; até 1 500 caracteres — 07/10/2026; a cotação nova da "cotação indisponível" também aceita link),
  OBS por peça, `SEM COTAÇÃO <peça>: motivo`, `NT` por fornecedor, `REMOVIDA:` tira a cotação igual mais recente.
  **Obs. da cotação** (26/10/2026): `… - prazo - 📝 texto - [🔗 link](url)` — a obs. do comprador naquela cotação fica entre o
  prazo e o link (uma linha, sem link nem marcação, até 200 caracteres; `vdf_notaCot_`); aparece na vitrine, na Cotação, na
  Autorização e na Compra. **Código corrigido pelo comprador** (26/10/2026): `p.codigos=[{chave, codigo}]` no `vdf_salvarCotacao`
  (sozinho ou com a cotação) troca o código da peça na linha do pedido e em toda linha do card que é dessa peça (cotações, OBS,
  SEM COTAÇÃO, autorização; peça sem código ganha o código antes da descrição); a base de peça nova (`VD_PK2_`) troca a
  assinatura antiga pela nova (não é peça nova); evento `CÓDIGO CORRIGIDO` e comentário `🔁 CÓDIGO CORRIGIDO NA COTAÇÃO`.
  Recusa: pneu, peça já comprada (PAGAS/COMPRADO), código inválido (4–40, com número) ou de outra peça do card.
  Toda peça precisa de cotação **ou** justificativa para o card seguir.
  **Cotação de KIT** (27/10/2026, TESTE — chave `PU_CFG.COT_KIT`): `p.kits=[{chaves:[2+], fornecedor, tipo, marca, valor, dias,
  nota}]` no `vdf_salvarCotacao` vira **uma linha por peça** com o valor **rateado** (`vdf_kitRateio_`: proporcional ao valor
  líquido do orçamento × qtd; sem orçamento em alguma peça, partes iguais; centavos que sobram na última; o valor da linha é o da
  unidade) e a marca `… - prazo - 🧩 KIT <id> R$ <total> (<n> peças) - 📝 obs - [🔗 link]` (lida em `vdf_tirarLinkCot_` → `q.kit
  {id,total,n}`). Recusa: menos de 2 peças, pneu, peça já autorizada, fornecedor/valor/prazo inválidos. Remover uma linha do kit
  na tela remove todas as linhas do kit (vão como `REMOVIDA:` de cada peça).
- Autorização: vale a mais recente por peça; `DEVOLVIDA PARA COTAÇÃO` anula todas, menos as listadas logo abaixo em `MANTIDA (comprada): <chave>` (peças já no PAGAS); `INDISPONÍVEL` do mesmo
  fornecedor anula a daquela peça. A cotação autorizada tem de existir no card (mesmo fornecedor e valor).
  **Kit** (27/10/2026): o kit se autoriza inteiro — se a escolha final (nova ou já autorizada) de uma peça é a linha de um kit,
  todas as peças do kit têm de estar no mesmo kit (`vdf_kitConferirAutorizacao_`; senão falta "Kit X cobre A + B: autorize todas
  pelo kit, ou escolha outra cotação para cada uma"). Na tela (TESTE), quadro **"Kit ou avulsas?"** antes das peças: A) kit ·
  B) avulsas (melhor cotação sem kit de cada peça; "incompleto" se faltar) · C) não autorizar; já vem marcado o mais barato.
  A compra segue por peça com o valor rateado (a soma fecha com a nota do kit).
  **Kit desfeito não vale (31/12/2026)**: a "cotação indisponível" de uma peça de kit só entra junto com a das outras peças do
  kit ainda não compradas, no mesmo envio (`vdf_cotacaoIndisponivel`: "Kit X R$ total (n peças): o kit só vale inteiro. Marque a
  cotação indisponível também em …"). Card que já estava com o kit desfeito (menos linhas do kit que o "(n peças)" da marca): a
  peça que sobrou não é autorizada pelo kit (`vdf_kitConferirAutorizacao_`) nem comprada (`vdf_salvarCompra`); a saída é a
  cotação indisponível dela ou outra cotação.
  **Kit só se compra inteiro (31/12/2026, 3ª rodada)**: `vdf_salvarCompra` recusa a compra de uma peça pela linha do kit quando
  outra peça do mesmo kit não está no mesmo envio (pelo kit) nem já no PAGAS ("esta cotação é do kit X R$ total (n peças) — o
  kit só se compra inteiro. Marque também a compra de … pelo kit, neste mesmo envio. Se alguma peça do kit não está mais
  disponível, abra "cotação autorizada indisponível" em todas as peças do kit."). Na tela (camada 2.0, `kitPartido`), peça do
  kit marcada indisponível + outra do mesmo kit marcada para comprar abre o balão "o kit só se compra inteiro" antes de enviar
  (marcar todas como indisponíveis ou cancelar); a regra é do servidor. Kit desfeito na compra: o texto diz o motivo — "a
  cotação de outra peça do kit não está mais disponível" ou "outra peça do kit saiu do pedido (foi removida ou marcada 🚫 não
  comprar)" (`vdf_kitSituacao_`) — e a saída que a tela tem: peça autorizada, "cotação autorizada indisponível" com a cotação
  nova; peça sem autorização, outra cotação na aba Cotação. Na autorização (`vdf_kitConferirAutorizacao_`), a conferência do
  kit vale só para o que o envio toca (escolha nova por linha de kit; peça de kit retirada ou marcada 🚫): autorização antiga
  por kit desfeito não recusa o envio — no "Enviar autorização" a peça deixa de estar autorizada (linha `INDISPONÍVEL: … - kit
  desfeito, …` no bloco da autorização, evento COTAÇÃO INDISPONÍVEL, comentário "🧩 Kit desfeito — … precisa de nova cotação e
  nova autorização (verificar compra do item …)"); sem outra cotação o card vai para EM COTAÇÃO, com outra cotação fica
  esperando a escolha. Peça já comprada não perde a autorização; "Salvar parcial" não mexe. Só quem pode autorizar a peça
  tira a autorização dela (consultor enviando a peça particular dele não mexe na da seguradora). Vale também no envio SEM
  escolha nova (responde ok, comenta e move); envio em que nada foi autorizado sai como "✏️ AUTORIZAÇÃO — … · nenhuma peça
  autorizada neste envio", não "✅ AUTORIZADO · 0 peça(s)".
  Selo "💲 menor preço" (camada 2.0): cotação única não ganha selo, mesmo sendo linha de kit.
- Compra: **não vai para a descrição** — vira item no checklist `PAGAS` (`PAGAS PARTICULAR`, `PAGAS COMPLEMENTO`)
  com nome `CÓDIGO DESCRIÇÃO - FORNECEDOR - R$ x` e `due` = previsão (data ou hoje + dias úteis).
  "Fora da autorização" (sem autorização, fornecedor/valor/prazo diferente) exige justificativa, vai no comentário
  e no evento. Linha legada `COMPRADO:` só é lida.
- Recebimento: `state = complete` no item + data; atraso em d.u. (negativo = antes); foto/NF anexada.

### 4.4 Checklists

| Nome | Conteúdo | Item |
|---|---|---|
| `PAGAS` / `PAGAS PARTICULAR` / `PAGAS COMPLEMENTO` | compras da oficina | `CÓDIGO DESCRIÇÃO - FORN - R$ x`, due = previsão, ✔ = recebida |
| `FORNECIMENTO` / `FORNECIMENTO COMPLEMENTO` | peças FO | `CÓDIGO DESCRIÇÃO[ (xN)][ - FORNECEDOR][ - EM COTAÇÃO, AINDA SEM PRAZO | — B.O. NO PORTAL (dd/MM)]`, due = previsão (situação B.O./em cotação **tira a data**, 07/10/2026), ✔ = entregue |

Regra do fornecimento (06/10/2026): item já recebido com data **não muda a previsão** (fornecedor/código/descrição
ainda atualizam; avisa); sem data anterior → grava sem motivo; **motivo obrigatório só quando a nova previsão
é posterior** à antiga. Rotina (diretoria) usa motivo automático "portal da seguradora".

**CSS — concessionárias (regra fixa, 08/10/2026, Weslley; lista ampliada em 12/11/2026: ZACARIAS, FANCAR, GERMANO —
"toda concessionária que atendemos desta forma igual"; o fornecedor do item FO é o nome achado no título, `vd_nomeCss_`):**
nos carros que a oficina faz para a **ZACARIAS** (concessionária CSS) e para as demais da lista, as
peças são **sempre fornecidas (FO)**, seja qual for a seguradora. Reconhecimento: `ZACARIAS` no título do card ou no nome do
carro do pedido (`VD_CSS`, `vd_cardCss_`). Efeito: toda peça de orçamento (lida pelo robô — `cp_doAnexo_` — ou enviada pelo
formulário — `vdf_salvar`, inclusive complemento) vai para o checklist `FORNECIMENTO` com fornecedor `ZACARIAS`
(`vd_orcCss_`, `vd_pecaParaFo_`); nada entra na lista da oficina, exceto peça **particular** ou 🚫 não comprar. No formulário,
peça de card CSS não exige código/tipo nem orçamento anexado (vira FO). Caso-base: SEZ6D14 (Youse).
**Exceção — RETORNO (23/12/2026, Weslley: "retorno é sempre a oficina que paga, erro operacional"):** pedido ou card de RETORNO
nunca segue a regra CSS, mesmo de concessionária: as peças ficam na lista da oficina, o card abre em `EM COTAÇÃO` e as exigências da
tela são as do retorno comum. Caso-base: AWN1H12.

### 4.5 Anexos

Anexo lido pelo botão do formulário é renomeado na hora; o cache curto de orçamento grande guarda que é orçamento (antes não guardava e o anexo nunca era renomeado — 13/10/2026, UIC5G94).
**Nome das notas (13/10/2026, Weslley):** o mesmo padrão das rotinas de NF — `NF <EMITENTE 20> - <nº sem zeros> - <dd-mm da emissão>.pdf` e `NF FORNECIMENTO - <EMITENTE 20> - <nº> - <dd-mm>.pdf` (nota de peça fornecida pela seguradora: fornecedor só nos itens FORNECIMENTO). Vale para a nota subida no 📦 Recebimento (lê XML ou DANFE; sem leitura fica o `📦 NF · …` antigo) e para nota anexada à mão, renomeada na madrugada (`ax_dadosNf_`: XML nNF/xNome/dhEmi; DANFE "RECEBEMOS DE … OS PRODUTOS", Nº 000.000.000, DATA DA EMISSÃO). Os `📦 NF · …` antigos também passam ao padrão.
**Madrugada (3h–5h59 — depois da Rotina Unity das 1h59 —, dentro do ciclo de 1 min — `ax_madrugada_`, 13/10/2026, Weslley; até 150 leituras por noite, o resto na noite seguinte; cada renomeação fica em `AX_MAD_REN` (card, anexo, de, para) para desfazer):** cards abertos fora de ENCERRADO/ENTREGUES; lê (OCR) os PDFs sem nome padrão e nunca lidos e batiza pelo que são; orçamento mais velho que outro 📄 ORÇ do card vira `📄 ORÇ · … (antigo)`; o não reconhecido fica como está e não é relido (a leitura fica guardada). Resumo de cada noite em `AX_MAD_LOG`. Teste num card: `vdf_anexosAntigosCard` (diretoria).
Nomes padronizados: `📄 ORÇ · PLACA · SEGURADORA · Sistema · dd/MM`, `📄 ORÇ+` (complementar),
`🚚 FO · PLACA · Status do Pedido Cilia · dd/MM`, `📦 NF nº · PLACA · FORN · dd/MM`, `📸 PLACA · capa|recebimento · dd/MM`,
`🛒 COMPRA · PLACA · FORN · PEÇA · dd/MM` (print/arquivo da negociação e pagamento, aba Compra, 08/10/2026; sem versão);
repetição do tipo ganha ` v1`, ` v2`…; cópia idêntica (MD5) é apagada; máx. 6 anexos legíveis por card, 15 MB.
**Regra 08/10/2026 (Weslley): tudo o que for colado/anexado no formulário vai para o card, exceto cópia idêntica** — na aba
Compra a conferência de MD5 é feita antes de anexar (o repetido é descartado e citado no comentário). Anexo que o próprio
sistema batizou como `📦 NF`, `📸` ou `🛒 COMPRA` não passa pelo OCR do robô (não é orçamento). O mesmo vale para as **notas que as rotinas de NF anexam em lote** (`NF <EMITENTE> - <nº> - dd-mm.pdf`,
`NF FORNECIMENTO - …`, `NF ML + resumo - …`, `NFS-e <nº> - …`; `ax_ehNota_`, 10/10/2026): nem o ciclo do complementar nem a
validação do card leem esses PDFs, e card em FALTA DADOS não ganha "📄 Li o anexo mas não reconheci" por causa de uma nota.
Quem batiza: o robô ao ler anexo novo subido à mão (módulo complemento; leitura que falhou é tentada de novo em até
3 ciclos, `CP_RETRY`), o formulário ao anexar, e **o "📎 Ler" da aba Fornecimento** quando reconhece o documento
(Status do Pedido Cilia / Peças HDI) e acha peças do card (07/10/2026, ATX2884).
Links anexados ao card: `✏️ EDITAR/INCLUIR PEÇA` (`?card=<shortLink>`) e `💰 COTAÇÃO/COMPRA/RECEBIMENTO`
(`&modo=compras`).

**Power-Up** (`powerup/`): o Trello reaproveita o iframe da seção do card ao trocar de card, mudando só o `#contexto`
do endereço (sem recarregar) — a biblioteca guarda o contexto lido na abertura. A seção e o popup recarregam no
`hashchange` e conferem o card do hash contra o da biblioteca antes de abrir o formulário (07/10/2026, BXZ4J84 abria AUX4331).

### 4.6 Campos personalizados

`Unidade` (lista), `Seguradora` (lista, aprende), `Tipo` (SEGURADORA/PARTICULAR/RETORNO/MISTO), `Placa`, `Consultor`
(@criador — sempre um membro do quadro desde 17/12/2026; regra no "criador" do card, abaixo), `Total seguradora`, `Total particular`, `Total retorno`, `Total seg+part` (soma dos três; por peça: valor comprado, senão autorizado),
`Nº Ordem` (só pelo formulário, dígitos).

### 4.7 Planilha (hoje) → tabelas (futuro)

| Aba | Colunas | Uso |
|---|---|---|
| backup | Data, Quadro, Card, Link, Motivo, Descrição original | antes de o robô reescrever |
| `TRAVA` | Card id, Assinatura, Quando, Vitrine (D), **Completa (E)** | fonte de verdade da descrição |
| `EVENTOS` | Data/hora, Evento, Card, Link, Placa, Unidade, Tipo do pedido, Peça, Particular, Fornecedor, Valor, Prazo d.u., Previsão, Usuário, Detalhe, Quadro | **histórico analítico** (uma linha por peça) |
| `FORNECEDORES` | Nome, Apelidos (`\|`), Código Databox, CNPJ, Cadastro, Usos, Último uso, Origem | cadastro com normalização de nome |
| `CHECKLISTS` | Card, JSON, Atualizado | retrato para a trava |
| `PAINEL` | indicadores (seção 8) | |

Tipos de evento: PEDIDO, PEDIDO EDITADO, PEÇA NOVA, COTAÇÃO, AUTORIZAÇÃO, DEVOLUÇÃO, COMPRA, RECEBIMENTO, COLUNA,
MOVIMENTO DESFEITO, CHECKLIST DESFEITO, ALERTA PRAZO, COMPLEMENTO, COTAÇÃO INDISPONÍVEL, PREVISÃO, FORNECIMENTO,
FATURADO, CARD EXCLUÍDO E RECRIADO, CARD VAZIO EXCLUÍDO.

### 4.8 Estado interno (Propriedades do Script hoje)

Por card: `VD_PK2_` (assinaturas), `VD_NOVAS_`, `VD_SIG_` (faltas já avisadas), `VD_AT_` (última atividade|coluna),
`VD_DESC_` (hash da descrição), `PZ_AT_`, `ST_ESP_` (origem antes de ESPERA), `SLA_*`. Por anexo: `VD_ANX3_<id>`
(cache de leitura, v3). Marcas de histórico por módulo: `TR_ACT, ST_ULTIMA, CK_DESDE, EXC_ULTIMA, FAT_ULTIMA,
CP_ACT, NU_ACT`. Cota: `QT_DIA_<data>`. Falhas: `FALHAS_<rotina>`, `FALHAS_T_<rotina>`.

Limpeza diária (`sd_limparPropriedades_`, dentro da conferência das 7h50): tudo o que é por card de card fechado/arquivado/legado
(`VD_PK2_, VD_AT_, VD_SIG_, VD_NOVAS_, VD_DESC_AV_, PZ_AT_, PZ_COL_, PZ_SEMPREV_, ST_ESP_, SLA_<card>_` — em card **antigo
aberto** ficam `SLA_` e `PZ_COL_`, que o SLA de faturamento usa), o cache de anexo (`VD_ANX3_`) de anexo que não está em card
aberto (e com mais de 48 h) e os avisos por item (`SLA_I_<item>_…`) cujo item não existe mais em card aberto (10/10/2026 —
antes o cache de anexos e os avisos por item nunca saíam; o limite de 500 KB das propriedades derrubava o núcleo). Gravar o
cache de anexo nunca derruba a leitura (erro engolido).
21/12/2026 (aviso "Propriedades em 403 KB"): a limpeza também apaga `VD_DESC_`, `VD_DUP_` e `VDF_AUT_ENV_` de card
fechado (antes ficavam para sempre), `PZ_DIA_` de outro dia e os relatórios de execução manual `MG_REL`/`TST_PRINCIPAL_REL`;
o registro de/para da madrugada (`AX_MAD_REN`) guarda até ~3 KB e o consumo diário (`QT_DIA_`) 3 dias.

**Estado por card na aba ESTADO (21/12/2026, Weslley — `Estado.gs`)**: `PZ_COL_`, `PZ_AT_`, `SLA_<card>_…`, `SLA_I_` e `SLA_DEV_`
(~150 KB das Propriedades) saem das Propriedades e ficam na aba **ESTADO** da planilha de controle (chave · valor com `~` · quando).
`sla_executar_` e `pz_executar_` usam `est_props_()` (mesma cara das Propriedades; só essas chaves vão para a aba); chave que ainda
está nas Propriedades é levada para a aba ao ser lida, e `est_migrar_` leva até 400 por execução. A limpeza diária aplica à aba as
mesmas regras (card/item fechado sai; card antigo aberto fica só com `SLA_`/`PZ_COL_`). Sempre no quadro TESTE; no principal,
ligada por padrão desde 23/12/2026 (OK do Weslley), se a aba existir; `EST_ABA = NAO` volta (pode repetir 1 lembrete por card).

**Prazo do ciclo** (10/10/2026): o acionador de 1 min abre um prazo único de 5 min (`VD.CICLO_MS`, `vd_cicloIniciar_`); o núcleo
tem até 3 min deixando 90 s de reserva, e complemento (60 s), prazos (40 s) e SLA (40 s) recebem o menor entre o seu limite e o
que resta (`vd_prazo_`); parte com menos de 30 s restantes é pulada ("pulado (ciclo cheio)" no log de tempos). O Google mata a
execução aos 6 min sem `finally` nem alarme — antes o pior caso passava disso.

**Cópia oficial antes do Trello** (10/10/2026): `vd_gravarDesc_` grava a completa na TRAVA **antes** do PUT no Trello; se a
planilha falhar, nada muda no card e quem salvou vê "Não consegui guardar a descrição na planilha de controle…"; se o Trello
falhar depois, a TRAVA volta ao que era (senão o reenvio leria a completa nova e duplicaria a cotação). Completa acima de
45.000 caracteres (limite da célula: 50.000) gera e-mail à diretoria uma vez por dia por card. Trechos ler-modificar-gravar
compartilhados entre formulários (`CP_VISTOS`, `RC_LOCAIS`, linha nova na TRAVA) rodam num mutex curto de cache (`sg_secao_`).

Histórico com `since` (`vd_acoesQuadro_`): direto no Trello o limite sobe para 1000 (o Trello devolve as N mais novas; com 100,
depois de horas parado, as ações mais antigas da janela ficavam para trás e os marcadores pulavam por cima delas).

Correções menores de 10/10/2026 (revisão): a varredura completa do núcleo é por tempo (`NU_COMPLETA_EM`, a cada 30 min),
não mais pelo minuto do relógio; vitrine acima de 16.000 caracteres perde os links de anúncio e, se ainda passar, é cortada
com aviso (o Trello recusa > 16.384); "Enviar cotação" é recusado em card em FALTA DADOS (salvar parcial continua);
"SEM COTAÇÃO" de bloco anterior cai quando a peça ganha cotação depois; compra exige prazo em dias úteis (cotação sem prazo
pede o prazo na hora); card com toda peça "sem cotação" em PENDENTE AUTORIZAR explica a saída (🚫 não comprar por peça ou
devolver); diretoria que tira do pedido peça já comprada tira também o item PAGAS (comentário 🗑️ + evento COMPRA
CANCELADA); data de chegada no futuro é erro; o "criador" do card vem do campo personalizado **Consultor** quando
preenchido com um **membro do quadro** (`@usuario` — a diretoria pode corrigir no card; desde 17/12/2026 o texto que não
é usuário do quadro não vale: apelido que bate com um membro só vira o @ dele — "sidi"/"SID" → @sidcleimalmann1 —, e o
resto, como "@conferente85" ou "Bruno" com dois Brunos no quadro, é ignorado; `vd_consultorDoCampo_`; o robô regrava o
campo com o @ certo na passada seguinte; `VD_CONSULTOR_MEMBRO = NAO` volta à regra antiga, que aceitava qualquer texto
com cara de usuário), senão da criação, e se quem criou é da diretoria usa
"_Pedido enviado por Fulano_" procurando o nome entre os membros do quadro (`vd_membroPorNome_`); trava do formulário é
**por card** (cache, até 2 min, solta no fim da chamada — `sg_travarCard_`), só card novo usa a trava geral; id do quadro
em cache (menos 1 chamada por gravação); a trava de descrição só lê todas as propriedades quando há card a conferir;
`vd_legado_` fora do ciclo lê só a completa daquele card.

---

## 5. Formulário (telas e ações)

Uma página, aberta com `?card=<shortLink>` (modo consultor) ou `&modo=compras` (modo compras). Login = token do
Trello do usuário (guardado no navegador).

| Tela / aba | Ação no servidor | Conteúdo |
|---|---|---|
| Pedido novo / ✏️ Editar | `vdf_salvar` | tipo (seguradora/particular), unidade, carro, placa, modelo, ano, motor, chassi, cor, seguradora, sinistro, nº ordem; anexos (orçamento → importa peças e FO por OCR; foto de capa); peças (código, qtd, valor no orçamento, descrição, tipo 1–2, ➕ complemento, 🚫 não comprar + motivo, **observação da peça**); pneus; obs geral. Duplicidade de placa aberta pede confirmação: **atualizar** o card existente, **🔁 card novo com os dados deste carro (retorno interno)** — copia carro, cor, modelo, ano, motor, chassi, seguradora, sinistro e unidade; nº da ordem e peças ficam em branco; a observação ganha "RETORNO INTERNO — card anterior: … (link)" (09/10/2026) — ou card novo em branco. Card criado à mão sem dados do carro (ex.: "PLACA CARRO RETORNO INTERNO") aberto pelo Power-Up: o formulário puxa modelo, ano, motor, chassi, cor e unidade de outro card aberto da mesma placa, só nos campos vazios (09/10/2026) |
| 💰 Cotação | `vdf_salvarCotacao` (`parcial` true/false) | por peça: fornecedor (autocompleta do cadastro), tipo/marca, valor, prazo d.u., link, **obs. da cotação** (26/10), obs da peça, "sem cotação: motivo", **✏️ Código** (comprador corrige o código da peça — balão, vai com o salvar; `p.codigos`, 26/10); NT por fornecedor; remover cotação. Dois botões: **Salvar parcial** (guarda aos poucos, card fica em EM COTAÇÃO) e **Enviar cotação** (exige cobertura total; card anda) |
| ✅ Autorizar | `vdf_autorizar` (`escolhas`, `marcas`, `parcial`), `vdf_devolverCotacao` | por peça: escolher cotação (menor preço pré-marcada; selos 💲 menor preço / ⏱ menor prazo; valor do orçamento e economia), não autorizar, obs; obs geral; devolver com motivo. **Diretoria** também marca ➕ complemento / 🚫 não comprar (com motivo) direto na aba (07/10/2026): troca só a linha da peça na descrição, atualiza a base de peça nova, comenta; só marcas sem autorização reavalia a coluna. Peça já autorizada com a mesma cotação marcada **não é reenviada** (revisão 07/10/2026) |
| 🛒 Compra | `vdf_salvarCompra` (`parcial`, `compras[].anexos`, `anexosExtra`), `vdf_cotacaoIndisponivel`, `vdf_marcarOrdemAutorizada`, `vdf_avisarSolicitante`, `vdf_alterarPrevisao` | marcar peças compradas (previsão por data ou d.u.), links 🔗 dos anúncios informados na cotação (na linha da autorizada e abaixo da lista, 07/10/2026), **print/arquivo da negociação e pagamento por peça** (escolher arquivo ou Ctrl+V na peça; sobe na hora, vai para o card no Salvar parcial/Enviar como `🛒 COMPRA · …`, mesmo em peça ainda sem compra escolhida; 08/10/2026), justificar fora da autorização, cotação indisponível + nova cotação, ordem autorizada, aviso ao solicitante (Databox), alterar prazo autorizado com motivo |
| 📦 Recebimento | `vdf_salvarRecebimento` | ✔ por item com data (data futura é erro), **📍 onde guardou** (prateleira; sugere os locais já usados — `RC_LOCAIS`), obs, foto/NF da peça; obs geral. Bloco **Peças já recebidas** (10/10/2026): por peça, **📍 local**, **✋ retirada** (quem levou — funileiro, unidade, montagem — e quando) ou **↩️ devolvida ao fornecedor** (motivo): peça PAGAS devolvida tem a **compra cancelada** (item sai do checklist, evento COMPRA CANCELADA, card volta para AUTORIZADO COMPRA, precisa de compra nova); peça FO devolvida volta a pendente com a marca "↩️ DEVOLVIDA dd/MM" (evento DEVOLUÇÃO FO). Local e retirada ficam no fim do nome do item (`· 📍 D3 · ✋ LEOMAR 10/10`), aparecem na vitrine ao lado do 🛒 e geram evento RETIRADA |
| ✋ Retirada | `vdf_salvarRetirada` (10/10/2026, Weslley) | peças já recebidas e ainda no estoque (com 📍 local); marca várias, **quem retirou** (sugere os nomes já usados — `RC_QUEM`) e data (futuro é erro); grava `· ✋ QUEM dd/MM` no item, evento RETIRADA, comentário "✋ RETIRADA" com o que ainda está no estoque; **desfazer** retirada com motivo. Mesma permissão do recebimento (Toledo: compras/diretoria; filiais: também o consultor). **Desde 06/11/2026 a retirada é só registro**: o card em ENCERRADO vai para ENTREGUES pela nota da compra da oficina (`rc_liberarEncerrado_`, 2.2), não pela retirada (até 05/11: todas as peças retiradas → ENTREGUES). A aba só aparece com peça recebida; a retirada saiu do bloco "Peças já recebidas" do Recebimento (lá ficam local e devolução) |
| 🛒 Compra — **❌ compra cancelada** | `vdf_cancelarCompra` (10/10/2026) | peça comprada ainda não recebida: motivo obrigatório; item PAGAS sai, evento COMPRA CANCELADA, comentário "❌ COMPRA CANCELADA … verificar compra do item", card em FALTA CHEGAR volta para AUTORIZADO COMPRA (`rc_reavaliarColuna_` com `semCompra`) |
| 🚚 Fornecimento | `vdf_atualizarFornecimento`, `vdf_lerFornecimento`, `vdf_lerFornecimentoAnexo` | por item FO: fornecedor, previsão, situação (em cotação / B.O.), motivo (só se adiar); leitura de "Status do Pedido" (Cilia/HDI/Soma) por upload ou de anexo já no card; peças FO novas do documento |
| Todas as abas | — | links 📎 dos anexos originais; atalho de upload do fornecimento; **colar com Ctrl+V** (print, foto, PDF ou arquivo copiado) vai para o campo de anexo mais próximo do último clique, senão para o da aba aberta (07/10/2026) |

Funções de leitura: `vdf_abrir`, `vdf_iniciar`, `vdf_buscarPlaca`, `vdf_carregarCard`, `vdf_lerDocumento`,
`vdf_lerAnexoCard`, `vdf_valoresOrcamento`. Administrativas (diretoria): `vdf_padronizarAnexos`,
`vdf_padronizarQuadro`, `vdf_removerRepetidos`, `vdf_textoAnexo`, `vdf_consumo`.

---

## 6. Leitura de documentos (OCR) — o que se extrai

Hoje: PDF/imagem → Google Drive → Google Docs OCR (pt). No servidor próprio: `pdftotext` para PDF com texto,
Tesseract/serviço de OCR para imagem e PDF escaneado.

| Documento | Como reconhece | O que extrai |
|---|---|---|
| Orçamento **HDI** | seções `PEÇAS FORNECIDAS PELA OFICINA` / `PELA HDI`; `VEICULO: … ANO PLACA:` | código, descrição, qtd, unitário, desconto % → líquido; placa, chassi, ano, modelo, cor, sinistro; FO |
| Orçamento **Websoma/Soma/Porto** | `PEÇAS - TROCA (…)`, `LISTA DAS PEÇAS FORNECIDAS PELA SEGURADORA`, `LICENCA:` | código, descrição, tipo (REPOSIÇÃO/GENUÍNO…), qtd, bruto, desconto, líquido; FO com fornecedor/prazo da tabela STATUS DE ENTREGA |
| Orçamento **Websoma/Porto detalhado** (08/10/2026, ATP5105) | mesma seção (ou só `LISTA DAS PEÇAS FORNECIDAS PELA SEGURADORA`, quando o PDF é só a lista de FO), códigos VW espaçados (`5U4/ 831055/D /CTR`) | leitor próprio `vd_websomaDetalhado_`: compacta o código (`5U4/831055/D/CTR`), descrição entre parênteses ou não, ignora `- Val. aaaa/aaaa` e `*` antes do tipo, junta complemento sem número (cor: "PRETO SATIN"), e quando vários códigos vêm seguidos antes das descrições casa-os em fila (código solto na linha também vale). O texto é cortado em blocos entre os preços (`TIPO QDE VLR DESC% VLR`): cada bloco vira um ou mais itens (começam num código — inclusive `93286309//`, Toyota `64780 0A120 C0`, `SOMA009` — ou em `NOME (DESCRIÇÃO` depois de um `- VAL.`) e cada preço sai para o item mais antigo da fila, porque o OCR às vezes traz 2–3 itens seguidos e só depois os preços. Linha de ajuste de desconto (`DEVOLUÇÃO DESC. PEÇAS DE 24% PARA 15%`) consome o preço e some. O mesmo relatório pode vir com número em formato inglês (`1 1,528.39 14.00 1,314.42 0.50 4.00`, "PAGE 1 OF 3"), sem coluna TIPO e com sub-itens de R&I embaixo da peça (`37417 FORRO DA PORTA DT LE 0.50 0.00 … TOTAL: 0.50 0.00`) — os sub-itens são descartados e os números convertidos (treino 2025, 08/10/2026). Palavra repetida ("PORTA PORTA PORTA DIANTEIRA") vira uma e descrição impressa em duas colunas ("PORTA DIANTEIRA LE PORTA DIANT", "LAT. EXT. COMPLETO LE LAT. EXT. COMPLETO LE") fica só a primeira. Nome curto do carro pula NOVO/NOVA ("NOVO GOL" → GOL) |
| Orçamento **Tokio/Cilia layout DESCRICAO/CODIGO** (08/10/2026) | `DESCRICAO/CODIGO FORNECIMENTO` + `COD:` | linhas `T … qtd descrição COD: código OFICINA/SEGURADORA/CLIENTE R$ bruto % desc R$ líquido`; CLIENTE fica fora; valor = líquido |
| Orçamento **Cilia** em fila (08/10/2026) | idem Cilia | quando o OCR imprime dois itens e depois os dois preços, cada preço (`OFICINA`/`SEGURADORA`) casa com o item mais antigo da fila; tipo colado no código e 2º código colado na descrição são separados |
| Orçamento **HDI** (08/10/2026) | idem HDI | aceita código Ford com espaços, página cortada (sem total), cabeçalho até `DESCONTO (%)`; OCR que cola palavras ("PARALAMADIANT") é separado. PDF "Exibir Sinistro" salvo do navegador vem com texto ilegível (fonte quebrada) → **não lê**; a equipe deve anexar o print |
| **Pneu** | só quando a descrição começa com `PNEU(S)`/`JOGO DE PNEUS`/`KIT PNEUS` ou traz medida (`185/65R15`) | medida, marca, categoria — "CALOTA DA RODA" ou "RODA DE AÇO" não viram pneu (08/10/2026) |
| Orçamento **Cilia** | `FORNECIMENTO` + coluna T; `CASCO - MARCA - MODELO (..) ANO`. Se o PDF tem o cabeçalho `TITULO FORNECIMENTO PRECO` é Cilia mesmo que o resumo cite "PEÇAS FORNECIDAS PELA OFICINA" (08/10/2026) | idem; `OFICINA`/`SEGURADORA` separa oficina/FO; siglas de tipo (GENUINA, ORIGINAL, PRO, PPO, PPG, PPC, PAR, GE = genuína, OR = original, PG, PO…); valor líquido = preço × (1 − desconto %) (número seguido de % é desconto, 07/10/2026) |
| **Peças do sinistro** (portal HDI, PDF ou print) | `PEÇAS DO SINISTRO` / `Peças do Laudo` | tabela sem código: descrição, Prev.Entrega, Entrega, Fornecedor (tel./e-mail); linhas "Fornecido pela Oficina" ignoradas; casa com os itens FO do card **pela descrição** (`cp_similar_`); aceita texto em linha ou em colunas; ícones de ordenação do portal (☐ □ ▸) e rodapé (SAIR/FECHAR/INTRANET) ignorados; vários fornecedores numa linha só são separados por contato; data na linha de baixo é da peça de cima (07/10/2026, BXZ4J84 print); PDF lido pelo Google com a tabela inteira numa linha só (cabeçalho na frente) é quebrado em uma peça por linha depois de cada e-mail; o casamento usa a melhor nota entre todas as combinações (não a ordem do card) e prefere o fornecedor que o item já traz ("… - LUSON") (13/10/2026, UIC5G94) |
| Itens FO com **código grudado na descrição** ("5Q0919275CGRUSENSOR DE …") | qualquer documento de fornecimento | separa pelo código que o documento traz (maior começo da palavra que aparece no texto, com 4+ dígitos) antes de casar (13/10/2026, STG3I57). Na aba 🚚 Fornecimento, o item colado vem como **código novo** (código + descrição separados) e o Salvar fornecimento reescreve o nome. Orçamento lido/importado com esse código **reescreve o item** como `CÓDIGO DESCRIÇÃO` (não duplica; dois itens com o mesmo código ficam com a descrição mais parecida — `vdf_foColado_`, `cp_itemColado_`) |
| **Status do Pedido** (Cilia) | `STATUS DAS PEÇAS|PREVISÃO DE ENTREGA|STATUS DO PEDIDO` | por peça: código (`^[A-Z0-9]{6,20}$`, ≥4 dígitos), descrição, fornecedor (linha com " / " ou após "FORNECEDOR"; palavras de STATUS nunca viram fornecedor), previsão (só datas sem hora), entregue/data |
| **Pareceres** do Status do Pedido (Cilia) | cabeçalho `Fluxo: N \| Criado por: … \| Data de Criação: dd/mm/aaaa - hh:mm` | a tabela pode ficar parada enquanto a mediadora registra o prazo novo nos pareceres (ATX2884, 07/10/2026). Só frases conhecidas viram dado: "prazo … do(s) item(ns) A; B foi alterado para dd/mm/aaaa pelo motivo M", "Novo Prazo: dd/mm" + "Motivo do atraso: M", "alterado para sem previsão", "Registrado B.O para o(s) item(ns) … Laudo: L", "Os Itens A,B … previsão de entrega para o dia dd/mm/aaaa". Regra: vale o parecer **mais novo que a "Última Atualização" da tabela** (sem essa data: só parecer que adia); por peça (código ou descrição similar) → previsão = prazo do parecer, **motivo já preenchido** ("M (parecer Cilia de dd/MM)"); "sem previsão"/B.O. → situação **B.O.**; peça do card que sumiu da tabela e tem parecer de B.O. entra só com a situação. Peça já entregue não muda. Texto livre fora dessas frases é ignorado (não dispara regra) |
| O.S. Databox / CRLV | `MARCA: MODELO: ANO:` | placa, chassi, ano, modelo |
| NF/DANFE/XML | `<nNF>` ou OCR | número da NF para o nome do anexo |

Serviços e códigos internos (`^0{2,}\d+$`, `^SOMA\d+$`) ficam fora. Valor líquido unitário entra como `ORÇ R$`.
Orçamento importado na edição de um card que já tem peças **ou só itens de FORNECIMENTO/PAGAS** é tratado como complementar
(antes, card só com fornecimento caía na importação de pedido novo e o orçamento era lido como se fosse do zero — 13/10/2026, UIC5G94).
Item em branco na tela (o formulário abre um vazio) não conta como peça nem trava o envio; card que já tem fornecimento pode ser reenviado sem peça da oficina (13/10/2026, UIC5G94).
Reler um orçamento **já processado** do card não traz peça da oficina, mas traz peça **fornecida** pela seguradora que não está em nenhum checklist FORNECIMENTO (13/10/2026, UIC5G94 — VENTOINHA).
Reler pelo formulário um orçamento **antigo** do card (existe outro PDF de orçamento/laudo anexado depois dele — notas, fotos e documentos 🚚 não contam) não traz nada: ele foi substituído pelo mais novo (13/10/2026, UIC5G94: o Cilia de 11/09 tinha tudo pela oficina e o laudo HDI 2.1 passou tudo para fornecimento).
**Peça nova já comprada em outro card da placa (23/12/2026, AVP1C05)**: a peça da oficina que o complemento traz é comparada com as compras (PAGAS*, COMPLEMENTO, COMPRADAS) dos outros cards **abertos** da mesma placa — mesmo código de 6+ letras/números ou descrição parecida (`cp_talvezMesma_`: a regra do complemento, ou a descrição curta contida na outra com o mesmo lado), sem contar peça devolvida, pneu nem FORNECIMENTO. Achou: aviso no comentário do complemento e `OBS: CONFERIR: já comprada no card …` na linha da peça (o comprador e quem autoriza veem). É só aviso: a peça entra do mesmo jeito e a equipe decide o 🚫. Vale no robô e no complemento importado pelo formulário (`cp_compradasEmOutroCard_`). **31/12/2026**: no complemento importado pelo formulário o comentário `📄 ORÇAMENTO COMPLEMENTAR` passa a trazer a linha "⚠️ Já comprada em outro card da placa", igual ao do robô — `vdf_salvar` confere de novo no envio (`cp_compradasEmOutroCard_` em cópias das peças novas; nada que venha da tela é usado).
Orçamento complementar (ORÇ+): compara com as peças existentes → ➕ oficina nova, 📦 FO nova, 🔁 já pedida,
🔁 passou de FO para oficina (sai do checklist), 🔄 atualizada (código/descrição/valor). Peça da oficina marcada
🚫 **não comprar** (mesmo código ou mesma descrição) conta como já conhecida e **não volta** como complemento — o
consultor já decidiu por ela (09/10/2026, STG3I57: o robô repetiu dois alojamentos "não comprar"). Também conta como já
comprada a peça que está no checklist **COMPLEMENTO** do jeito antigo (peça do complementar comprada ANTES de a seguradora
autorizar, liberada pela diretoria/orçamentista) — antes só PAGAS e FORNECIMENTO contavam; e código que já está num checklist
de compra (PAGAS, PAGAS COMPLEMENTO, COMPLEMENTO) conta como comprado **antes** de casar pela descrição com outra peça do card
(16/10/2026, NPG5429 — Weslley: "o robô precisa entender isso e não duplicar peça já comprada": o reservatório comprado em
setembro voltou como peça nova e a grade ESQ comprada em setembro casou com a "GRADE DO PARACHOQUE DIANT"). O PDF de orçamento
que o **formulário** leu e importou (`orc`/`orc+`) é marcado como já visto (`CP_VISTOS`) em todo salvamento, não só no
complementar: antes, orçamento subido pelo formulário mais de 30 min depois do card criado era relido pelo robô como
complementar. Leitura que não serve não fica em silêncio (10/10/2026): PDF anexado em card em FALTA DADOS que não é
reconhecido como orçamento → "📄 Li o anexo «x» mas não reconheci um orçamento…"; orçamento de **outra placa** → "📄 O anexo
«x» é um orçamento da placa Y, não deste card" (uma vez por anexo).

**Peças pela API oficial do Cilia (15/10/2026, `CiliaApi.gs` — LIGADO no principal com o OK do Weslley; `CL_LIGADO=NAO` desliga; testado antes no TESTE)**: a rodada
diária da API (00h15, no PC do Weslley, `cilia/pc`) grava `CILIA-HOJE.json` e os PDFs oficiais na pasta `Rotina Unity/Orçamentos/Cilia` do Drive
dele (compartilhada com sistema@). Para cada versão autorizada/supervisão baixada, o robô acha o card aberto da placa (RETORNO, AVISO e
card fixo fora; vários cards → pelo nº do sinistro na descrição e, depois, pela seguradora no fim do título — só quando um
único card bate, a cor no meio do título não conta (16/10/2026, AYK0H85: "… PARTICULAR" e "… BRADESCO" abertos); **card PARTICULAR não recebe orçamento de sinistro (31/12/2026, MME1B45, O.S. 3589: o único card da placa era antigo e PARTICULAR e recebeu o orçamento da seguradora; regra estreitada na revisão do mesmo dia)** — quando o orçamento tem sinistro (5+ dígitos), o card claramente PARTICULAR não é aceito nem entra no desempate, salvo se traz esse sinistro ou já tem anexo deste orçamento (Cilia: mesmo nº sem a versão; HDI: já tem laudo; SOMA: o nº do orçamento — `cl_temAnexoDoOrc_`). Particular (`vdf_servicoDoCard_`) é só: título sem NENHUMA seguradora conhecida em qualquer posição ("HDI PARTICULAR", "HDI/PARTICULAR" não são), card que não é de vidro (AUTOGLASS/CARGLASS/MAXPAR/PILKINGTON = dúvida) e a marca vinda do título (palavra PARTICULAR, inclusive "PARTICULAR TOLEDO"), do `**TIPO:** PARTICULAR` do cabeçalho padrão ou do rótulo da vitrine — linha solta "Tipo: particular a franquia" não conta. Sem card compatível → `outroServico`: não anexa nem importa, registra UMA linha por orçamento na aba ("não anexei: a placa tem card, mas de outro serviço (particular): abrir card deste sinistro", com o card que existe na coluna Card e sinistro, orçamento e shortLink no detalhe) e o orçamento **não é encerrado**: fica na fila (a cada 15 min nas primeiras 24 h, depois 1 vez por hora, até `CL.OS_DIAS` = 30 dias) e entra sozinho quando nascer card compatível da placa (no máximo `CL.OS_MAX` = 15 presos: passou, o mais antigo sai com a linha "… desisti: fila cheia"; erro na conferência nova = segue como o publicado; o registro da aba é gravado antes da fila); a rotina diária lê os que estão esperando por `vdf_orcamentosSemCard(token)` (só leitura: placa, base, casa, orçamento, sinistro, desde, motivo, cards). **Sinistro diferente em card de seguradora não recusa**: anexa como sempre e grava uma vez por orçamento "anexei, mas o sinistro do card (X) é diferente do orçamento (Y): conferir"; entre vários cards, sinistro igual continua desempatando. Sinistro do card: só do campo de cabeçalho (linha que começa por SINISTRO / Nº SINISTRO, ou a linha da vitrine) — "DATA DO SINISTRO", datas e números com menos de 5 dígitos não contam; comparação por dígitos, sem zeros à esquerda, "contém" nos dois sentidos, e pelo número principal sem o sufixo de item ("…-1" × "…-2" é o mesmo). O Nº da O.S. não entra na regra do robô (a base não traz). Na dúvida fica como antes; nome de seguradora não decide. Vale para as três bases (a mesma `cl_acharCard_`). Chave `VD_CARD_POR_SINISTRO` (propriedade do script): TESTE sempre ligada; principal com `SIM` a regra vale, com `NAO` nada muda nem registra, e **sem a chave roda em MODO SOMBRA** — o robô faz exatamente como o publicado e só grava na aba "sombra: com a regra ligada eu NÃO anexaria aqui (card particular × orçamento com sinistro Y)", uma por orçamento, para medir antes de ligar; sem como decidir →
não anexa, registra e tenta de novo a cada 15 min por até 3 dias, para a equipe arquivar o card que sobrou — versão antiga, de mais de
20 dias, desiste na hora — versão sem data na base (laudo HDI único) conta do dia em que a rotina a leu (23/12/2026, MJH0051); até 16/10 desistia sempre na hora e essas marcas antigas ganham mais uma chance na próxima leitura) e anexa
`Cilia - Orçamento <nº.versão> - <PLACA>.pdf`, sem repetir (nº da versão no nome de um anexo, ou orçamento anexado depois da autorização
dessa versão). As peças do anexo são as da API (só **troca**; serviço e código interno 000000x como no PDF; `fornece` SEGURADORA = FO;
valor unitário líquido; **linha de estimativa fica de fora** — `cobertura`/budgeting_type "estimated" é peça orçada pela oficina
que a seguradora não aprovou, fora dos totais e do PDF; 15/12/2026, APP1J43 SURA 283819.1 — vale também para a base que a Rotina
usa ao abrir card, `vdf_pecasDaBase_`, e para a checagem de "só mão de obra") guardadas em `CL_PEC_<anexo>` e usadas por `vd_lerAnexoTrello_` — o OCR do PDF só completa chassi, cor e a
dica de tipo pelo código. Card com lista → complemento por `cp_doAnexo_` (mesmas regras: sinistro HDI e card de RETORNO não importam);
card sem lista → o ciclo importa ao ler o anexo; ESPERA/NÃO AUTORIZADO → anexa e comenta para quem criou o card verificar (não move);
card antigo → só anexa; card em ENTREGUES/ENCERRADO/PENDÊNCIA → anexa sem comentário; **sinistro HDI → não anexa** (vale o PDF do portal HDI). Todo arquivo novo lido gera a linha "li a base do Cilia" no registro (a rotina da madrugada usa para saber que o robô está ligado). Batizado do anexo guarda o nº da versão (`📄 ORÇ+ · PLACA · SEG · Cilia 1993730.2 · dd/MM`). Registro na aba
"CILIA API" da planilha do robô. Com as peças da API, item FO que o orçamento novo **ainda traz como FO** não entra na regra da "FO
revertida para a oficina" (BCB8218, 15/10/2026: "FAIXA SUP DA PORTA" casava pela descrição com "FAIXA DA COLUNA DA PORTA").

**Orçamentos HDI e SOMA na mesma etapa (15/10/2026 — Weslley: "a rotina de orçamentos também contempla orçamentos fora do Cilia, que
são HDI e SOMA, pra fazermos daí em uma etapa apenas os anexos e lançamentos")**: HDI e SOMA não têm API oficial; a rotina da madrugada
lê o orçamento no portal (HDI Prestador por fetch na aba logada; Websoma) e grava na pasta `Rotina Unity/Orçamentos` do Drive (a antiga
`Rotina Unity/Cilia` renomeada, já compartilhada com sistema@, com as subpastas `Cilia`, `HDI` e `SOMA` — Weslley 15/10: "colocar Cilia
dentro da mesma pasta, vamos organizar melhor nossas pastas"), **no mesmo
formato do `CILIA-HOJE.json`**: `HDI/HDI-HOJE.json` + `HDI/PDF/<casa>/<PLACA> - HDI - laudo <v>.pdf` (o tradutor `portais/pc/hdi-base.mjs`
transforma o HTML salvo do portal em dados — casa pelo CNPJ do login, versão do laudo, status, peças "Fornecidas pela HDI" = FO e
"pela Oficina", valor unitário líquido; laudo com as peças "em processo de cotação" na HDI não dispara) e
`SOMA/SOMA-HOJE.json` + `SOMA/PDF/<casa>/<PLACA> - <Marca> - SOMA <nº.versão>.pdf` (16/10/2026: o tradutor `portais/pc/soma-base.mjs`
lê o texto do "ORÇAMENTO DETALHADO" que a rotina guarda do iframe do Websoma — `Websoma_<PLACA>.txt`, um pedaço por linha — mais o
`relatorio<nº>.pdf` do "Imprimir": sinistro, placa, casa pelo CNPJ da oficina, nº do orçamento e versão (`versao_baixada` =
`<nº>.<versão>`, como no Cilia), status (`LIBERADO` dispara) com a data de "REPARO LIBERADO … Por: … - dd/mm/aaaa hh:mm", peças de
"PEÇAS - TROCA (COMPRA PELA OFICINA)" = OFICINA e "LISTA DAS PEÇAS FORNECIDAS PELA SEGURADORA" = FO, cada uma com o unitário líquido
(o 2º "Vlr" do relatório é o TOTAL líquido da linha: confere com unitário × qtd), código Ford compactado como o leitor do PDF faz
(`JB3Z/8311/D`); "STATUS DE ENTREGA", "RECUPERAR", "MONTAGEM", serviços e resumo não são peça; rodapé de página no meio da lista é
pulado; marca pelo texto — Azul e Itaú faturam pelo CNPJ da Porto (REY5B95: faturamento "PORTO SEGURO CIA…", "Fale com: ChatAzul",
card "… AZUL"), o nome do faturamento fica em `seguradora_faturamento`; sem nome, telefone, endereço, e-mail ou regulador na base.
Conferido com o relatório real de 16/10 — 3 peças da oficina e 7 FO, totais iguais aos do relatório). O `CiliaApi.gs` trata as três bases do mesmo jeito (`CL_BASES`: mesma fila, mesmas regras, mesmo registro na aba
"CILIA API", com a versão "HDI laudo 1.0"); cada base liga sozinha — `CL_LIGADO` (Cilia), `CLH_LIGADO` (HDI), `CLS_LIGADO` (SOMA) — **HDI
ligada no principal desde 15/10 17h57; SOMA desligada** até a base juntar alguns orçamentos reais e o OK do Weslley. Anexo `HDI - Orçamento laudo <v> - <PLACA>.pdf`, sem repetir (o "…_laudo1.0.pdf"
anexado pela rotina conta), peças com origem HDI (vale a regra do laudo HDI no complemento). Base que ainda não existe ou pasta não
compartilhada com sistema@: o robô procura de novo a cada 6 h, sem erro. Versão esperando o card nascer: nova tentativa a cada 15 min
(antes era a cada ciclo de 1 min). Teste no TESTE (`CL.TESTE_V = '3'` e `'4'`, só HDI): rodou em 15/10 às 15h29 e 16h28 — PDF
"HDI - Orçamento laudo <v> - <PLACA>.pdf" anexado em 10 cards do TESTE (cards antigos: só o anexo; card em ESPERA: comentário sem
notificar); o teste registra na aba quando espera a base e quando termina. **Ao ligar uma base de portal** (HDI, SOMA), a 1ª leitura
marca o início (`CLH_DESDE_`/`CLS_DESDE_` = agora): vale só o laudo que mudar daqui para frente — os que já estavam na base a rotina já
anexou (no Cilia continua valendo a rodada do dia). **HDI LIGADA no principal em 15/10/2026 às 17h57** (OK do Weslley: "1 liga";
`CLH_LIGADO=NAO` desliga): a 1ª leitura registra "li a base do HDI" e, a partir daí, a rotina da madrugada só alimenta a base e não
anexa mais o PDF da HDI (o robô anexa e lança).

Tipos de evento novos (10/10/2026): RETIRADA, COMPRA CANCELADA, DEVOLUÇÃO FO.

**Treino do leitor** (`Treino.gs`, 08/10/2026): o robô percorre os cards (quadro principal + sistema antigo + arquivados),
pega os PDFs de orçamento anexados (ignora NF, 📸, 🛒, 🚚 e nomes de nota/boleto/comprovante), faz OCR e guarda o texto em
lotes JSON na pasta `Treino do leitor de orçamento` do Drive do robô (compartilhada só com a diretoria — nunca no
repositório, que é público). Funções: `vdf_treinoLeitor` (coleta por rodadas de 4 min, retoma de onde parou),
`vdf_treinoResumo` (quantos por tipo e ano), `vdf_treinoAmostrar` (amostra estratificada por tipo × ano),
`vdf_treinoAvaliar` (roda o leitor atual sobre os textos e aponta os suspeitos: sem peça, sem código, valor zero,
descrição curta; filtros por classe e por ano — Weslley, 08/10/2026: **só os orçamentos de 2026 bastam** para o treino). Serve para testar o leitor em todos os layouts antes de publicar uma mudança.

---

## 7. Cadastro de fornecedores

Nome canônico + apelidos + código Databox + CNPJ + contagem de uso. Ao digitar, o sistema resolve pelo nome ou
apelido normalizado (sem acento, só A–Z0–9); nome novo é cadastrado com origem "formulário (usuário)".
Sufixos de fornecedor nos itens FO ("- MEDIADORA - PRISMATEC / MARAJO") são reconhecidos e encurtados.

---

## 8. Cálculos e indicadores

- **Dias úteis**: pula sáb/dom e feriados nacionais (01/01, 21/04, 01/05, 07/09, 12/10, 02/11, 15/11, 20/11,
  25/12), municipais (19/03 e 10/10 Campo Mourão; 25/07 e 31/10 M. C. Rondon; 14/11 Cascavel; 14/12 Toledo),
  móveis (Carnaval −48/−47, Sexta Santa −2, Corpus Christi +60 da Páscoa) e extras configuráveis.
- **Atraso de recebimento** = d.u. entre previsão e chegada (negativo = antes).
- **Economia sobre o orçamento** = (orç − cot)/orç: < 20 % ruim 🔴, 20–30 % médio 🟡, > 30 % bom 🟢.
- **Totais do card**: por peça, valor comprado (se comprada) senão autorizado; separados seguradora/particular. **Vezes a quantidade da
  peça** (15/10/2026, OK do Weslley às 17h57: o valor da cotação é da unidade — "digita o da unidade"): menor cotação, autorizado e
  comprado multiplicam pela QTD (`vd_totaisPorQtd_`; `VD_TOTAIS_QTD=NAO` desliga no principal); a tela clássica soma igual (`textoTotais`,
  `CARD.totaisQtd`) e o campo da cotação diz "Valor unitário (R$) · orç. unit." quando a peça tem mais de 1 unidade.
  **Menor cotação com kit** (31/12/2026): o kit só vale com todas as peças juntas, então o total não soma a parte do kit de uma peça
  com a avulsa de outra. Para cada conjunto de peças ligadas por kit vale o mais barato entre o kit inteiro e a soma das melhores
  avulsas; se falta avulsa de alguma peça, vale o kit (`vd_menorCotacaoPorPeca_`, `Campos.gs`; é o que a lateral e a tabela de totais mostram).
- **Painel** (30 dias): pedidos, cotados, autorizados, devoluções, peças e valor comprado, compras fora da
  autorização, % recebidas no prazo, travas desfeitas; por fornecedor: peças, valor, atraso médio, % no prazo;
  tempo mediano por etapa (pedido→cotação→autorização→compra→recebimento); últimas compras fora da autorização;
  movimentos desfeitos por usuário.

---

## 9. Comunicação

- **Comentários no card** (com o token de quem agiu, ou do robô): catálogo em 2.2/2.4/2.5. Menções: criador do
  card (faltas, peça nova), 1º comprador (cotação/autorização), diretoria (compra fora da autorização),
  `SLA_*`, quem fez a ação (travas).
- **E-mails**: card excluído e recriado; relatório diário de exceções (7h15); alertas de falha do robô (2ª falha
  seguida; conferência diária 7h50); cota do Google estourada.
- **Log de descrição** (quadro principal): "✏️ Autor alterou a descrição … ❌ Removido / ✅ Adicionado".

---

## 10. Configuração (parâmetros)

| Parâmetro | Padrão | Significado |
|---|---|---|
| `VD_BOARD` | `ZX4gRmnX` (teste) / `oH4TbTqb` (principal) | quadro em uso |
| `VD_MODO` / `VD_LIGADO` | ATIVO / SIM | OBSERVAR = só relata, não grava |
| `VD_URL_FORM` | GitHub Pages | URL do formulário |
| `VD_COMPRADORES`, `VD_AUTORIZADORES`, `FAT_USUARIOS`, `EXC_LIVRES` | ver seção 1 | papéis |
| `SLA_LIGADO`, `SLA_DIAS_COTAR` 2, `SLA_DIAS_AUTORIZAR` 2, `SLA_DIAS_FATURAR` 7, `SLA_DIAS_RECEBER` 1, `SLA_COTAR`, `SLA_AUTORIZAR`, `SLA_RECEBER` | | prazos e destinatários |
| `ST_TRAVA`, `CK_TRAVA`, `VD_TRAVA_DESC`, `EXC_PROTEGER`, `FAT_LIGADO`, `CP_LIGADO`, `CF_LIGADO`, `EV_LIGADO` | SIM | liga/desliga módulos |
| `VD_VITRINE`, `VD_DIAS_UTEIS`, `VD_ACOES_COMPARTILHADAS` | SIM | |
| `VD_FOTO_PECA` | SIM desde 19/11/2026 (no TESTE vale sempre) | código/foto na peça particular (22/10) |
| `VD_SO_MO` | SIM (ligado no principal em 23/10 10h40) | card da Rotina para orçamento só de mão de obra (23/10) |
| `EXC_EMAIL`, `REL_EMAILS` | weslley.santos@…; + christian.farias@… | destinos |
| `DU_EXTRAS`, `DU_REMOVER` | | feriados |

---

## 11. Proposta para o servidor próprio

### 11.1 Por que sair do Apps Script

Hoje o robô **consulta o Trello a cada minuto** (polling) e cada chamada do formulário passa por um "web app" do
Google que às vezes demora 1–2 min para acordar (medido: 10–17 % das chamadas em 29/09/2026). O formulário
compensa repetindo chamadas em paralelo, mas a experiência fica irregular e há cota diária de chamadas.

### 11.2 Arquitetura sugerida

```
Trello ──webhooks (eventos em tempo real)──▶  API própria (Node.js/TypeScript ou Python)  ◀── Formulário (mesmo HTML, só troca a URL)
                                                     │
                                       PostgreSQL (fonte de verdade) ── fila de tarefas (OCR, leitura de anexos)
                                                     │
                                       Trello continua como "tela" da equipe (cards, colunas, comentários)
```

- **Webhooks do Trello** no lugar do ciclo de 1 min: cada ação (mover card, editar descrição, checklist, anexo,
  comentário) chega em milissegundos. Mantém-se uma varredura de segurança a cada 30 min.
- **Banco próprio** como fonte de verdade (hoje é a planilha TRAVA + descrição). O Trello passa a ser visualização
  e caixa de comentários; a descrição vira só a vitrine (gerada pelo servidor).
- **Mesmo formulário**: o `powerup/formulario.html` fala JSON com `fn` + `args`; basta apontar para a nova URL e
  manter os mesmos nomes de função (`vdf_*`) e respostas. Isso permite migrar sem reensinar a equipe.
- **Autenticação**: continuar com o token do Trello do usuário (o servidor valida contra o quadro) ou login
  Google Workspace (unitycs.com.br) — mais simples para a equipe.
- **OCR**: `pdftotext` + Tesseract (ou Google Vision/Document AI por chamada) numa fila, com cache por hash do
  arquivo.
- **Hospedagem**: VPS pequena (2 vCPU/4 GB) ou Cloud Run; Postgres gerenciado; backup diário.
- **E-mail**: SMTP do Workspace.

### 11.3 Tabelas mínimas

`card` (id_trello, placa, carro, cor, seguradora, unidade, tipo, modelo, ano, motor, chassi, sinistro, n_ordem,
coluna, criador, obs, criado_em) · `peca` (card_id, ordem, pneu, codigo, descricao, tipos, medida, categoria,
marca, qtd, particular, part_por, complemento, comp_data, nao_comprar, nao_motivo, valor_orc, obs, assinatura,
trava) · `cotacao` (peca_id, fornecedor_id, tipo, marca, valor, dias_uteis, link, obs, usuario, data, removida_em)
· `sem_cotacao` (peca_id, motivo, usuario, data) · `nt` (card_id, fornecedor_id, data) · `autorizacao` (peca_id,
cotacao_id, usuario, data, anulada_em) · `devolucao` (card_id, usuario, data, motivo, obs por peça) ·
`compra` (peca_id, fornecedor_id, valor, previsao, fora_autorizacao, justificativa, usuario, data, recebida_em,
atraso_du, obs) · `fornecimento` (card_id, complemento, codigo, descricao, qtd, fornecedor, previsao, situacao,
entregue_em, historico de previsões com motivo) · `anexo` (card_id, id_trello, tipo, nome, hash, leitura JSON) ·
`fornecedor` (nome, apelidos, cod_databox, cnpj, usos) · `evento` (= aba EVENTOS) · `config` (parâmetros da
seção 10) · `usuario` (username trello, nome, papéis, unidade).

### 11.4 Ordem de migração sugerida

1. Servidor novo recebe os webhooks e **só observa** (grava banco, não move nada) — compara com o robô atual.
2. Formulário aponta para o servidor novo; o Apps Script continua só com as travas.
3. Servidor assume travas e movimentos; Apps Script desligado (`VD_LIGADO=NAO`).
4. Importação dos cards antigos: descrição completa (aba TRAVA) + checklists + eventos → tabelas.

---

## 12. Como manter este documento

- Toda mudança de **regra** (fluxo, permissão, formato de linha, cálculo, parâmetro) atualiza a seção
  correspondente **no mesmo commit** do código, com a data.
- O histórico de decisões fica no `git log` (mensagens em português descrevem o porquê); este arquivo descreve o
  estado atual, não a história.
- Uma cópia é mantida no Drive em `Claude/Sistema Trello Compra de Peça/` junto com o `ESTADO-SISTEMA-TRELLO.md`
  (estado operacional/pendências). Para entregar ao desenvolvedor: este arquivo + acesso ao repositório.

## 13. Mudanças de regra desde 16/10/2026 (resumo; o detalhe está nas seções e no `git log`)

- **17/10** — Versão 2.0 ligada no quadro principal; gravações do formulário pelo servidor; itens "SEM COBERTURA" do orçamento Cilia não entram para compra; card PARTICULAR continua exigindo ORDEM AUTORIZADA; dois pneus da mesma medida no card são a mesma peça; "ÓLEO ADITIVO…" é 🚫 não comprar padrão.
- **19/10** — Robô do principal roda no servidor (Google em reserva). Rotina abre cards só com peças de TROCA da base do Cilia/HDI. Lista de cotação para WhatsApp por tipo de fornecedor (CSS/concessionária, lataria, mecânica, pneu) e pedidos de compra por fornecedor. Print HDI: fornecedor só por palavras de empresa; linha de fornecedor e REFATURAMENTO não são peça.
- **20/10** — Marcas do complementar (`COMPL:`/`COMPLEMENTO dd/mm`) e a observação geral (`OBS:`) não contam como peça nova. Comentário repetido no mesmo card em < 3 min não é postado. Lembrete de faturamento no card só para cards entrados em ENTREGUES a partir de 20/10 15:30. Card arquivado por faturamento: só o Weslley desarquiva (o robô arquiva de novo e avisa). Retorno pode nascer de card **arquivado** da mesma placa e puxa a foto de capa. Comprador pode cotar **tipo diferente do pedido** (aviso "fora do pedido" para quem autoriza). Diretoria pode renomear itens de compra de card antigo para o padrão novo e encerrar card sem peça nenhuma (orçamento só de mão de obra). Leitor do **relatório de peças novo do Cilia** (fornecedor = bloco FORNECIMENTO + "nome - CNPJ"; previsão e entrega pelos pareceres). Na aba Cotação, peça já comprada (item no PAGAS) aparece fechada "✔ Já comprada".
- **21/10** — Leitor reconhece o cabeçalho do orçamento particular do Cilia ("MODELO (2020 A 2025) versão ANO"). Robô não grava descrição montada a partir de leitura velha: se alguém salvou pelo formulário enquanto ele lia os anexos, deixa o card para o próximo ciclo (SES8I10: a gravação do consultor era apagada e o card voltava a FALTA DADOS). Em pedido PARTICULAR não sai o comentário "QUEM PAGA MUDOU" (toda peça é do cliente). "Salvar parcial" da cotação **não comenta** no card (17h22: "tá tumultuando"); o aviso sai só no "Enviar cotação". **Autorização reenviada** em card já autorizado (marca `VDF_AUT_ENV_` ou card em AUTORIZADO COMPRA): compara escolha por escolha — só o que mudou entra na descrição e sai em "✏️ AUTORIZAÇÃO ALTERADA" (🔁 trocou fornecedor/valor, ➕ autorizou agora, obs, marcas) com o total do card; reenvio idêntico = "🔁 Autorização reenviada sem alteração", sem menção. Devolver para cotação apaga a marca. Edição do pedido gera "✏️ PEDIDO EDITADO — Nome (usuário)" com o que mudou: ➕ incluiu (peça · tipo), 🏷️ tipo definido/trocado, ➖ tirou do pedido, 🚫 não comprar (motivo) — só o que mudou nesta gravação; pedido novo com 🚫 gera "🚫 NÃO COMPRAR — Nome marcou…". Painel lateral 2.0 mostra **Unidade** e **Pedido por** (quem criou o card). **19h03 (revisão dos comentários, `docs/COMENTARIOS-ROBO.md`)**: "✅ DADOS COMPLETOS" não sai mais (só importação do orçamento / ℹ️ divergência); autorização reenviada igual, AUTORIZAÇÃO PARCIAL, COMPRA PARCIAL e "negociação anexada" não comentam; rotina antiga de card PARADO só põe a etiqueta; os três ⏰ de item atrasado viram um por card por dia; prazos novos no SLA: FALTA DADOS 1 d.u. (@criador) e AUTORIZADO COMPRA sem compra 2 d.u. (@compras). **Comentários de fluxo do formulário não mencionam ninguém** (COTAÇÃO, AUTORIZADO/ALTERADA, DEVOLVIDA, INDISPONÍVEL, QUEM PAGA MUDOU, NÃO COMPRAR): quem tem de agir é avisado só pelo lembrete de prazo do robô (⏰ SLA: cotar 2 d.u., autorizar 2 d.u., faturar 7 d.u., previsão de item). Voltar: `MENCAO_FLUXO = SIM`. Continuam mencionando: FALTA DADOS / PEÇA NOVA (robô → consultor), travas, faturamento, ORDEM AUTORIZADA PENDENTE e compra fora da autorização.
- **23/10** — Orçamento autorizado **só de mão de obra** ganha card: a Rotina abre com `soMaoDeObra:true` direto em ENCERRADO (vitrine "🔧 SÓ MÃO DE OBRA"); recusa se a base da placa tem peça de troca/FO. TESTE sempre; principal ligado em 23/10 10h40 (desligar: `VD_SO_MO=NAO`).
- **01/12 (UBJ9J41 ONIX · O.S. 3200)** — Orçamento detalhado do Soma/Porto (regulação BrasilReg) **liberado só de mão de obra** (só "PEÇAS - RECUPERAR" / "MONTAGEM - DESMONTAGEM" / serviços, sem "PEÇAS - TROCA" nem lista de fornecidas) não era reconhecido: o robô cobrava "orçamento autorizado", o formulário travava em "Falta o orçamento" e o card ficava preso em FALTA DADOS. O leitor passa a reconhecer como WEBSOMA com zero peça e a marca `soMaoDeObra` (só com "LIBERADO" no documento); a validação aceita como orçamento autorizado, grava a linha "só mão de obra" e o card segue pela regra de 06/11 e 17/11 (nada a comprar nem a receber → ENTREGUES). PDF recente não reconhecido pelo leitor antigo é relido uma vez (`VD_LEITOR_V` 12). Falha de leitura — direto no principal (Weslley: "pode fazer direto no principal e verificar").
- **01/12 (UBJ9J41 · AVZ3I63)** — Três acertos pedidos pelo Weslley, direto no principal: **(1) seguradora pelo orçamento (regra geral: "manter a unidade dada pelo consultor e corrigir a seguradora pelo orçamento")** — quando o orçamento do card nomeia a seguradora sem dúvida (rótulo "Seguradora: NOME" do Soma/Porto ou um único "NOME Seguros/Seguradora" do Cilia) e o card traz outra seguradora conhecida, o robô corrige descrição, título e campo, comenta "🔁 Seguradora corrigida pelo orçamento" uma vez por orçamento (se a diretoria voltar atrás, não insiste); não mexe em PARTICULAR/RETORNO, em card cuja "seguradora" não é da lista (concessionária) nem na unidade; chave `VD_SEG_ORC` (NAO desliga). **(2) pneu** — a marca escrita depois da medida ("PNEU 265/65R17 ROADCRUZA RA1100") passa a ser lida; antes o card pedia "categoria ou marca" com a marca no orçamento. **(3) card só de mão de obra** importado pelo robô sem a marca de M.O. agora aceita edição pelo formulário (seguradora, ordem, unidade) e ganha a marca; o robô também grava a marca ao importar esse orçamento em card que já tinha a linha "nenhuma peça". `VD_LEITOR_V` 13.
- **23/10 (10h44)** — Aba Cotação aceita **arquivos da cotação** (print, foto, PDF) com botão 📎 **por peça**, **por cotação** (salva ou em edição) e geral no fim da aba: sobem na hora e vão com o Salvar parcial ou o Enviar cotação (`vdf_salvarCotacao`, `p.anexos` com chave da peça e fornecedor) para o card como `💬 COTAÇÃO · PLACA · FORN · PEÇA · dd/MM` (repetido não sobe; salvar só com arquivo não mexe na coluna). O que já está no card aparece como link **📎 ver** na peça / na cotação (casado pelo nome). O comentário COTAÇÃO lista os anexos (📎 Cotação: …).
- **23/10 (15h56)** — Leitor Cilia: a marca-d'água "NÃO AUTORIZADO" sai do PDF com letras soltas logo depois do ano ("2025 N AO AU TO R IZ Placa…") e modelo/ano não eram lidos (TBP3J46, Allianz); regra aceita pedaços de 1–3 letras depois do ano. `VD_LEITOR_V = 4` (orçamentos Cilia são relidos quando o card abre).
- **23/10 (15h57)** — **Salvar parcial do pedido não exige mais nada** (Weslley: "é só pra salvar e depois terminar"): só a placa num card novo (título); sem carro o título nasce `PLACA COR SEGURADORA`; sem peça o card fica em FALTA DADOS com o robô pedindo a lista. Antes exigia placa, unidade, carro e uma peça.
- **23/10 (16h06)** — **Card novo de placa que já tem card aberto**: o formulário já avisa ao digitar a placa e ao enviar ("Já existe card…"); agora o robô também avisa, uma vez, no card criado **fora do formulário** (à mão no Trello) com placa de outro card aberto: "@criador ⚠️ PLACA JÁ TEM CARD ABERTO — PLACA: [card](link) (coluna) …". Só cards criados nos últimos 2 dias; cards abertos pelo formulário/Rotina são marcados como já conferidos (`VD_DUP_<id>`).
- **23/10 (17h53, MVU1552)** — **Cotação nova em peça já autorizada**: no Enviar cotação a tela pergunta, por peça, se é **só registro** (como antes: autorização e coluna não mudam) ou se **precisa de nova autorização**; neste caso (`p.reautorizar`) a cotação autorizada vira linha `INDISPONÍVEL: FORN - PEÇA - valor - nova cotação pelo comprador…` num bloco RECOTAÇÃO (mesmo mecanismo da "cotação indisponível"), o card volta para PENDENTE AUTORIZAR / COTAÇÃO FINALIZADA e o comentário COTAÇÃO traz "🔁 Nova autorização necessária". Peça já comprada não entra (cancelar a compra antes). Caso típico: compra cancelada → comprador recota.
- **26/10 (11h)** — Aba Cotação (2.0, chave `COT_CODIGO_OBS`, ligada no principal às 11h09 com OK do Weslley): o comprador **corrige o código da peça** (botão ✏️ Código → balão; vai com o Salvar parcial / Enviar cotação; peça comprada não troca) e põe **obs. em cada cotação** (`- 📝 texto` na linha da cotação). Ver §4.3. **MVU1552**: a pergunta "só registro × nova autorização" (cotação nova em peça já autorizada) vale também no **Salvar parcial** (antes o parcial virava registro sem perguntar) e, em peça com compra cancelada/devolvida, já vem marcada **nova autorização**; escolhida no parcial, a cotação é enviada.
- **26/10 (11h40)** — **Quem paga trocado com o card esperando autorização** (AYT6699): COTAÇÃO FINALIZADA ↔ PENDENTE AUTORIZAR seguem a regra do Enviar cotação (só peça particular → COTAÇÃO FINALIZADA; tem peça da seguradora → PENDENTE AUTORIZAR) quando ninguém autorizou ainda e toda peça está cotada; vale no salvar do pedido (`rc_reavaliarColuna_`) e na conferência do robô (`vd_conferirPosCotacao_`), com comentário de registro. **Converter card de seguradora em particular** (PYU9B65): card de seguradora sem peça da seguradora + diretoria — marcar Particular converte o card inteiro (cabeçalho aparece, seguradora/sinistro saem, título … PARTICULAR); a marca `| PARTICULAR @quem` sair da linha não é peça nova. Com peça da seguradora continua o pedido particular separado.
- **26/10 (15h20)** — Comentários do formulário assinados com `@usuario <o que fez>` (ex.: "@comprasunity registrou compra", "@fulano alterou o prazo de X de 22/10 para 03/11 pelo motivo: …"); EVENTOS ganha a coluna 17 **Registro** com a frase. Ver `docs/COMENTARIOS-ROBO.md`.
- **26/10 (21h15)** — Cotação **Salvar parcial** com o card em FALTA DADOS grava a cotação e o card **fica em FALTA DADOS** (antes ia para EM COTAÇÃO com o pedido incompleto e o robô devolvia).
- **27/10/2026 — velocidade do salvamento.** (1) Licença das travas e gravação da planilha do robô saem depois da resposta
  à tela. (2) `vdf_salvar` lê o card uma vez (checklists, anexos, campos) e não regrava nº da ordem/unidade iguais. (3) GET
  repetido ao Trello dentro da mesma chamada responde da memória. (4) Foto/capa/outro anexo recém-subido não passa pelo OCR
  na conferência feita pela gravação do formulário — o robô lê no ciclo seguinte se o card ainda precisar de dado do carro.
  (5) Card criado pelo formulário não recebe o aviso "PLACA JÁ TEM CARD ABERTO" do robô (o formulário já perguntou).
- **27/10/2026 — peça sem decisão não deixa o card encerrar (Weslley, ATP5105).** Peça da oficina cotada que ninguém
  autorizou nem marcou 🚫 não comprar é "sem decisão" (o comentário da autorização passa a dizer "⏳ Sem decisão: N peça(s)",
  não mais "não comprar"). Com tudo que foi comprado recebido, o card só vai para ENCERRADO se toda peça estiver resolvida
  (comprada, 🚫 ou fornecimento); senão volta para PENDENTE AUTORIZAR (COTAÇÃO FINALIZADA se só particular; EM COTAÇÃO se
  faltar cotação) com o comentário "↪️ Card → … (tudo que foi comprado chegou, mas N peça(s) ainda sem decisão: …)".
  `vdf_reavaliarColuna` (diretoria) reavalia a coluna de um card pelo caminho oficial, inclusive em ENCERRADO.
- **27/10/2026 — quem decide é definido pelas peças que ainda esperam decisão (Weslley, FOB8723).** No Enviar cotação e na
  reavaliação de coluna, "só particular → COTAÇÃO FINALIZADA (consultor) / tem seguradora → PENDENTE AUTORIZAR (diretoria)"
  olha só as peças sem 🚫, sem autorização e fora do PAGAS (`vdf_pecasAguardandoDecisao_`); peça da seguradora já comprada
  não leva o card à diretoria por causa de uma particular nova.
- **27/10/2026 — código da peça alterado (Weslley, KPJ9A04: "quero que o robô altere e registre a alteração").**
  Leitor Cilia: linha com dois códigos ("1 52141759 52055306 GENUÍNA PARACHOQUE…", legenda CÓDIGO DIFERENTE) = antigo
  riscado + novo; o novo vale (`codigo`) e o antigo vai em `codigoAntigo` (leitor v8 / servidor v7). **O novo não precisa
  ser da família do antigo** (27/10 à noite, Weslley: "cada montadora tem um padrão e isso causa travas desnecessárias";
  PDFs conferidos: GM 8→8, BYD 10→10 em JDC7H45, VW troca o sufixo 6EA8374785AP → 6EA837478A5AP, Hyundai → paralela PPC
  663111S000 → 1632439 em BCB8218). O 2º só não é código quando é palavra de tipo/descrição: sem dígito, menos de 5
  caracteres ou medida de pneu com "/"; tipo colado no fim ("5U1941008DGENUINA") é separado (`vd_segundoCodigoCilia_`).
  Levantamento dos 93 orçamentos Cilia (rota `/tarefas/padroes-codigo`, diretoria): GM/Fiat/Jeep/BYD/Toyota/Citroën
  numéricos (7–10 dígitos), Ford/VW/Hyundai/Honda/Renault/Nissan/GWM/Mitsubishi alfanuméricos (8–16) — nenhuma regra por
  montadora é segura. Complementar e
  checklist FORNECIMENTO casam a peça pelo código antigo (além da descrição) e trocam o código do item; o antigo fica no
  item como marca `· 🔁 ex ANTIGO` (`rc_marcas_`/`exCodigo`), o card recebe o comentário "🔁 CÓDIGO ALTERADO NO FORNECIMENTO —
  orçamento X: DESC: antigo → novo" e o evento CÓDIGO CORRIGIDO. Vale também para a troca vinda do Status do Pedido (marca
  🔁 ex no item; o comentário 🚚 já dizia "código → novo"). Formulário (2.0): selo "🔁 código antes: X" nas abas Recebimento,
  Retirada e Fornecimento. Reler um orçamento já processado também aplica a troca quando o antigo está no checklist.

- **Pagador particular com nome de empresa** (10/11/2026, Weslley — TBX4I16 T-Cross): **PILKINGTON, CARGLASS, AUTOGLASS e MAXPAR** no lugar da seguradora (título ou cabeçalho) tornam o pedido **PARTICULAR** mesmo que o formulário diga SEGURADORA (`vd_pagadorParticular_`): sem orçamento Cilia/HDI/Websoma obrigatório, nº da ordem opcional, cotação vai para COTAÇÃO FINALIZADA e o consultor autoriza; o nome da empresa fica no título/cabeçalho e no campo Unidade/Seguradora (`an.dados.pagador`). **Código de enchimento** (09/11/2026, ICT9375 Fusca): "0000", "000", "XXXX", "----", "N/A" não identificam a peça — valem como *sem código* (`vd_codigoVazio_`/`vd_codigoDeEnchimento_`): a chave da peça passa a ser a descrição, o item de checklist nasce sem o 0000 e o FALTA DADOS diz "código \"0000\" não identifica a peça — buscar no Cilia ou escrever ACESSORIO". Antes, três peças com 0000 viravam uma chave só e a cotação do farol caía no paralama e na moldura.
- **19/11 (01h10)** — Nomes de anexo: a padronização sob demanda da diretoria só rebatiza como foto (`📸 PLACA · dd/MM`) a imagem com **nome automático** do aparelho; imagem com nome escrito por alguém fica como está. `↩️ NF DEVOLUÇÃO nº · …` conta como nome no padrão.
- **19/11 (01h50)** — No quadro principal desde 19/11/2026 (OK do Weslley): correção de código/descrição pela aba Autorizar (`vdf_corrigirPeca`; desligar `VD_AUT_CORRIGIR=NAO` + `PU_CFG.AUT_CORRIGIR: 'teste'`) e peça particular/de retorno sem código só entra com **foto da peça** (desligar `VD_FOTO_PECA=NAO` + `PU_CFG.FOTO_PECA: 'teste'`).
- **19/11 (08h20)** — Régua da nota **por peça** (16/11) não se aplica a compra de marketplace (Mercado Livre, Shopee): cada compra é de um vendedor diferente; vale a nota pelo nome (ATP5105).
- **19/11 (09h30)** — **Devolução sem nota** (FMR7E11): quando a peça foi devolvida e não haverá NF de devolução, **quem registra recebimento no card** (comprador / diretoria — liberado em 19/11 11h38; antes só a diretoria) fecha a pendência com motivo obrigatório (`vdf_dispensarNfDevolucao`): o item do checklist DEVOLUÇÕES fica ✔ com "· sem NF de devolução dd/MM (motivo)", sai o comentário `↩️ DEVOLUÇÃO SEM NOTA` e o card é reavaliado. A compra continua cancelada. Botão na aba Recebimento, ligado no principal em 19/11/2026 11h19 (`PU_CFG.DEV_SEM_NF: 'todos'`). **21/12/2026 (TCL9H02):** devolução ao estoque próprio (WEV / WEV ESTOQUE, `rc_devEstoque_`) já nasce ✔ com "· sem NF de devolução dd/MM (estoque próprio)", não entra no ⏰ de NF de devolução, e o botão fecha item antigo que ficou "aguardando NF".
- **19/11 (11h00)** — Régua da nota: nomes de fornecedor do mesmo card com 8+ letras que diferem em **uma letra** (digitação) são o mesmo fornecedor (`rc_umaLetra_`; AZV7F58 "GAUCHO FOZ" × "CAUCHO FOZ").
- **19/11 (11h15)** — **Devolução ao estoque próprio** (fornecedor WEV / WEV ESTOQUE / ESTOQUE): não exige NF de devolução — não segura o card em FALTA CHEGAR/ENCERRADO (Weslley, ATP5105).
- **19/11 (11h55)** — Título do card (`vdf_partesTitulo_`): o nome da seguradora sai de qualquer posição do nome do carro (menos da 1ª palavra), não só do fim — em card de concessionária ele ficava antes do nome da concessionária e repetia (TBA8F60).
- **19/11 (16h15)** — Régua da nota: se as leituras guardadas dos anexos (aba ANEXOS) estiverem indisponíveis ou vazias no quadro principal, a varredura de 10 min é pulada e `rc_liberarEncerrado_` não libera — o card não muda de coluna por nota sem os dados (9 cards foram e voltaram em 19/11 15h20). A limpeza diária da aba grava o que fica antes de apagar a sobra.
- **20/11 (10h20)** — Anexo repetido (`ax_removerRepetido_`): se o arquivo novo tem nome de nota e o antigo igual não tem (nem nome padrão), o antigo é rebatizado com o nome do novo antes de o novo ser apagado — a régua da nota passa a contá-lo (QJB6D45).
- **24/11 (09h50)** — **Enviar para a diretoria autorizar** (QNC6B37): em pedido particular com a cotação pronta (COTAÇÃO FINALIZADA), o consultor do card ou o comprador pode pedir a autorização da diretoria (`vdf_enviarDiretoria`, recado opcional). O card recebe a etiqueta **APROVAÇÃO DIRETORIA** e vai para PENDENTE AUTORIZAR; com a etiqueta, `rc_reavaliarColuna_` e `rc_particularParaFinalizada_` não o devolvem para COTAÇÃO FINALIZADA, a cotação reenviada volta para PENDENTE AUTORIZAR e o lembrete ⏰ de autorização menciona a diretoria. A etiqueta sai quando o card deixa PENDENTE AUTORIZAR (`vdf_moverPara_`). Com a etiqueta, **só a diretoria autoriza** (o consultor deixa de poder — Weslley, 24/11 09h29). Botão ligado no principal em 24/11/2026 09h29 (`PU_CFG.ENVIAR_DIRETORIA: 'todos'`).
- **24/11 (15h30)** — **Mesmo código em mais de uma linha** (peça de lado diferente com o mesmo código — SEB5A18): ao importar o orçamento (robô, complemento, leitura do formulário) e ao gravar o pedido, linhas com o mesmo código e a mesma situação (particular / não comprar / complemento) viram **uma linha com a quantidade somada**; a descrição junta os lados ("ADESIVO DA LATERAL DIR E ESQ DA CAÇAMBA"). Código de enchimento e pneu não entram (`vd_juntarMesmoCodigo_`). Desde 30/12/2026, texto sem nenhum número ("PARALELO", "S/C") também não conta como código: a peça fica identificada pela descrição (RZS1J24).

**Card novo com placa que já tem card aberto (27/11/2026, ATP5105)**: o servidor só cria com `criarMesmoAssim` (senão devolve `duplicado` e a tela pergunta "criar OUTRO card?"). Pedido de RETORNO aberto pelo botão "Card novo … (retorno interno)" já manda `criarMesmoAssim` — a escolha foi feita antes; a pergunta só volta se existir card de RETORNO aberto para o carro. Chave `RETORNO_DIRETO` (conferido no TESTE com o ZZT9C01; ligado no principal em 27/11 18h20). **31/12/2026**: `vdf_buscarPlaca` devolve também, por card aberto, `sinistro`, `ordem`, `seguradora` e `particular` (opcionais; o Nº Ordem é lido só dos cards achados — uma chamada por card, no máximo 5 —, não do quadro inteiro), e a recusa `duplicado` traz esses campos e `mesmoServico` (true = bate o sinistro ou o nº da O.S. enviado; false = comprovadamente outro serviço; null = dúvida), com o texto dizendo qual é o caso ("Já existe card deste mesmo sinistro: … Atualize aquele card." / "Já existe card desta placa, mas é de outro serviço (particular / sinistro X): … Para abrir o card deste sinistro, confirme criar outro card."). Quando recusa e o `criarMesmoAssim` não mudaram. **Particular é um card por O.S. (31/12/2026, Weslley: "por O.S." — MME1B45 tem cinco O.S. particulares)**: pedido PARTICULAR novo × card particular da placa, os dois com Nº Ordem preenchido e diferente = outro serviço; se TODOS os cards abertos da placa forem assim, o card novo nasce sem a recusa `duplicado`. Nº Ordem igual = mesmo serviço (recusa, "Atualize aquele card"); Nº Ordem faltando em um dos lados, ou card de seguradora, = dúvida, recusa de sempre (o texto separa "outro serviço (particular, O.S. N)" do card em dúvida). Só na API do formulário; o robô do Cilia não olha O.S.; não depende da chave `VD_CARD_POR_SINISTRO`. **Nº da O.S. com mais de um número (31/12/2026, revisão)**: a comparação é número a número ("2008/2", "2008 e 2009"; "2.008" e " 2 008 " valem 2008) — algum número em comum = mesma O.S.; só é "outra O.S." quando cada lado tem um único número e eles diferem; mais de um número em algum lado e nenhum em comum = dúvida (recusa de sempre). Pedido de vidro (PARTICULAR com CARGLASS/PILKINGTON/AUTOGLASS/MAXPAR) não entra na regra "por O.S.": fica a dúvida.

**🚫 Não comprar pelo consultor e arquivamento do particular recusado (27/11/2026)**: em `vdf_autorizar`, quem não é diretoria pode mandar em `p.marcas` só `{chave, naoComprar:true, motivo}` e só nas peças que pode autorizar (`vdf_podeAutorizarPeca_`), com motivo de pelo menos 3 letras. Depois das marcas, se o card é **particular puro** (não RETORNO), ficou sem nenhuma peça a decidir (`an.pecas` vazio, todas em `an.naoComprar`), sem linha de autorização e sem item em nenhum checklist, `vdf_arquivarRecusado_` comenta "🗄️ **CARD ARQUIVADO** — …" com os motivos e arquiva o card (exceção à regra de 06/11, que levava a ENTREGUES). Nos demais casos vale `rc_reavaliarColuna_`. Chaves: `NC_CONSULTOR` (tela) e `VD_NC_CONSULTOR` (servidor); ligado no principal em 27/11/2026 23h37.

**🚫 Não comprar pelo comprador (01/12/2026 — no principal desde as 21h35, com o OK do Weslley; desliga com `VD_NC_COMPRADOR=NAO` + `NC_COMPRADOR: 'teste'`)**: o comprador (lista `VD_COMPRADORES`, sem ser diretoria) marca 🚫 NÃO COMPRAR com motivo (mínimo 3 letras) em **qualquer peça da oficina ainda não comprada** — seguradora ou particular. Em `vdf_autorizar`, um envio só com marcas `{chave, naoComprar:true, motivo}` e sem escolhas passa mesmo sem ele poder autorizar o card (`soNcComp`); com escolha de cotação ou marca de complemento continua recusado. Peça que está no PAGAS é recusada ("cancele a compra antes"). Depois da marca vale o caminho de sempre (comentário "✏️ Peças marcadas na autorização — … 🚫 Não comprar: PEÇA (motivo)", `vdf_arquivarRecusado_`, `rc_reavaliarColuna_`); o comentário menciona a equipe do card (ou quem abriu o pedido) quando as menções do fluxo estão ligadas (`MENCAO_FLUXO`). Na tela: botão "🚫 Não comprar" em cada peça da aba Autorizar (balão com o motivo, grava na hora) e, em "compra cancelada" da aba Compra, a caixinha "Não vamos mais comprar esta peça" — a tela cancela a compra (`vdf_cancelarCompra`) e em seguida marca 🚫 com o mesmo motivo (vale também para a diretoria); se a marca falhar, o resultado avisa que a compra foi cancelada e a peça não ficou como não comprar. Chaves: `NC_COMPRADOR` (tela, `'teste'`) e `VD_NC_COMPRADOR` (servidor: no TESTE sempre; no principal só com `SIM`). Origem: ATV4G70 (O.S. 2802) ficou um dia em AUTORIZADO COMPRA porque só a diretoria podia marcar a peça cuja compra o comprador tinha cancelado.

**🧾 Custo detalhado da cotação: peça + frete + impostos (01/12/2026)**: cada cotação pode abrir o custo em três partes — **peça**, **frete** e **impostos** (só essas; Weslley: "peça, frete e imposto bastam"), todas **por unidade**. O comprador informa a peça no campo de valor de sempre e, se houver, frete e impostos; `vdf_salvarCotacaoBase_` recebe `cotacoes[].frete` / `cotacoes[].impostos` e `vdf_custoFechar_` soma: o **valor da linha passa a ser o total** (peça + frete + impostos). É o total que vale em tudo o que já usava o valor da cotação — menor preço, economia contra o orçamento (faixas 20/30 %), autorização, compra, item do PAGAS e totais do card —, por isso nenhuma dessas contas mudou. A abertura fica na própria linha da cotação, depois do prazo: `… - R$ 1.313,00 - 10 dias úteis - 🧾 PEÇA R$ 1.248,00 + FRETE R$ 50,00 + IMP R$ 15,00` (lida por `vdf_tirarLinkCot_` → `q.custo = {peca, frete, imp}`). Cotação sem frete nem imposto é gravada como antes, sem a marca; linha antiga = tudo é peça (nada é recalculado). **Frete de um fornecedor para várias peças**: `p.fretes = [{fornecedor, valor}]` — o servidor divide o valor entre as peças cotadas com esse fornecedor **naquele envio**, na proporção de valor da peça × quantidade (mesma conta do kit; a última peça fica com o resto), só nas cotações que vieram sem frete próprio; duas opções da mesma peça no mesmo fornecedor recebem a mesma parte. É recusado quando não há cotação do fornecedor no envio, quando o valor é inválido ou quando as cotações dele já têm frete. Kit não abre custo (o valor do kit é o total). A abertura aparece na vitrine do card (`· 🧾 peça R$ … + frete R$ … + imp. R$ …`), como selo na Cotação, na Autorização e na Compra, e na aba EVENTOS em três colunas novas (R–T: `Peça (R$)`, `Frete (R$)`, `Impostos (R$)`), preenchidas em COTAÇÃO, AUTORIZAÇÃO e COMPRA quando a cotação tem abertura — a coluna `Valor` (K) continua sendo o total; o espelho do banco ainda lê só A:P. Preço de peça particular ao cliente (cotação × 1,6): passa a ser sobre o **custo total**. Impostos são digitados; sugestão automática (ST/DIFAL pela UF do fornecedor) e conferência com a nota fiscal ficam para as fases 2 e 3. **Revisão independente de 01/12 (agentes de QA e design, GPT e Gemini) — acertos**: o rateio do frete por fornecedor arredonda cada parte **para baixo**, por unidade, e reparte a sobra só onde cabe — nunca sai frete negativo nem se distribui mais que o frete (quando a quantidade não divide, podem ficar de fora alguns centavos); frete em **dois lugares** para o mesmo fornecedor (numa cotação e na caixa do pedido) é recusado; se chegar frete/impostos num quadro **sem a chave**, o servidor recusa em vez de gravar só a peça; a tela segura o envio se não conseguir juntar frete/impostos às cotações; com quantidade diferente de 1 a tela diz quantas peças são, pede o valor de UMA peça e mostra o total das N. **Limites conhecidos**: o frete do pedido é dividido só entre as cotações do mesmo envio (e redividido na autorização, ver adiante); edição pela tela clássica ou com a chave desligada mantém o total e perde a abertura; **o valor em PAGAS/compra passa a ser o total** (peça + frete + impostos), diferente do valor do item na nota fiscal. **Complementos de 01/12 (noite), pedidos pelo Weslley depois da avaliação**: (1) **frete e impostos das N peças juntas ou de 1 peça** — com quantidade diferente de 1 a tela pergunta e manda `custoDe: 'todas' | 'uma'` (padrão `todas`); em `todas` o servidor divide pela quantidade (`vdf_custoPorUnidade_`, no centavo) — a linha continua guardando valores por unidade. (2) **Frete do pedido redividido na autorização** — o rateio por fornecedor grava um código do pedido na marca: `… + IMP R$ 0,00 · 🚚 PEDIDO F1A2 R$ 80,00` (`q.custo.grupo = {id, total}`). Em `vdf_autorizar`, `vdf_freteRedividir_` olha cada pedido: quando **todas** as peças dele já têm decisão (autorizada em algum fornecedor ou 🚫 não comprar) e só parte ficou com o fornecedor do pedido, o frete inteiro é redividido entre essas (valor da peça × quantidade, `vdf_custoRatear_`): entra na descrição o bloco `COTAÇÃO dd/MM/aaaa - frete do pedido redividido na autorização` com `REMOVIDA:` da linha antiga e a linha nova (total novo), e a autorização sai com o valor novo — inclusive para peça autorizada antes (aparece em AUTORIZAÇÃO ALTERADA); o comentário leva `🚚 Frete do pedido FORN R$ x redividido entre N peça(s)… PEÇA R$ a → R$ b`. Não redivide (só avisa no comentário) se alguma dessas peças já foi comprada ou se quem autoriza não pode autorizar todas; enquanto houver peça do pedido sem decisão, espera. Se nada for gravado (autorização recusada), a descrição não muda. (3) **Cotação indisponível**: a cotação nova aceita `frete`, `impostos` e `custoDe` e grava a mesma marca 🧾. A peça **comprada** continua mostrando a abertura na vitrine (`🛒 FORN · R$ total · previsão … · 🧾 peça R$ … + frete R$ … + imp. R$ …`): o PAGAS guarda o total e a nota fiscal traz só a peça — a régua nota × card das rotinas compara com o valor da **peça**. **Ligado no principal em 01/12/2026 (21h)** — Weslley: "após novo teste de ponta a ponta dar como ok podemos levar ao principal"; teste refeito pela tela no card ZZT9C01. Chaves: `CUSTO_DETALHADO: 'todos'` (tela) e `VD_CUSTO_DET` (servidor, ligado por padrão; desligar com `NAO` + chave da tela em `'teste'`).

**Aviso ⚠️ FALTA DADOS sem rajada (01/12/2026, no principal desde 02/12/2026 00h05, com o OK do Weslley — `VD_FD_CALMA=NAO` desliga)**: monitor de 17/11 a 01/12 (EPU6J15: 2 avisos em 25 s só com menções diferentes; PXuQU3rQ: 4 avisos em 6 min na criação pela Rotina). `vd_fdCalma_` guarda em `VD_FDT_<card>` a hora e a lista de faltas do último aviso: mesma lista há menos de 10 min → não comenta de novo; lista diferente há menos de 5 min → segura e o próximo ciclo avisa o estado final (o card fica marcado para ser olhado de novo); card aberto pela Rotina há menos de 3 min → espera o orçamento entrar. A coluna muda na hora — só o comentário espera.

**Aviso ⚠️ FALTA DADOS só do que é novo (29/12/2026 — `VD_FD_SO_NOVO=NAO` desliga)**: com o card já em FALTA DADOS PARA COTAR, se a lista de faltas só diminuiu (alguém preencheu parte) ou se o que falta já saiu no aviso 🆕 PEÇA NOVA, o robô não marca a equipe de novo (`vd_fdSoDiminuiu_`). Falta que ainda não tinha sido avisada continua avisando na hora. Pedido recém-importado segue como antes.

**Entrada na coluna quando o card sai e volta (01/12/2026, no principal desde 02/12/2026 00h05, com o OK do Weslley — `PZ_COL_REVALIDA=NAO` desliga)**: monitor de 19 a 26/11 (AZV7F58: "ENTREGUES há 11 d.u." 1 h depois de entrar; AWF9286: "AUTORIZADO COMPRA há 5 d.u." 40 min depois da compra cancelada). `PZ_COL_<card>` passa a guardar `coluna|entrada|última atividade`; se o card mexeu desde a última conferência, `pz_entradaColuna_` relê o histórico (1 chamada) e pega a entrada mais recente na coluna. Trello fora na releitura: fica com a data que já tinha.

**Link do formulário anexado uma vez só (01/12/2026, no principal desde 02/12/2026 00h05, com o OK do Weslley — `VD_LINK_UNICO=NAO` desliga)**: os anexos ✏️ EDITAR/INCLUIR PEÇA e 💰 COTAÇÃO/COMPRA/RECEBIMENTO saíam em dobro na criação do card (formulário e ciclo do robô anexando quase juntos; pendência de 20/10, monitor 25/11–01/12). `vd_anexarLink_` relê os anexos do card na hora e só anexa se o link ainda não existe (usada pelo formulário, pela criação da Rotina e pela conferência do robô); a passada de hora em hora (`vd_garantirLinks_`) tira o link repetido e deixa o primeiro.

**Cópia oficial lida em lote — card com duas linhas na TRAVA (01/12/2026, vale no principal: falha de leitura)**: RHH0C51 (wUzPOKId) recebeu "🆕 PEÇA NOVA → FALTA DADOS" com o texto da importação de 21/10 e voltou sozinho em 30 s a 4 min (12, 13, 17 e 23/11). A gravação (`tr_guardarLote_`) atualiza a primeira linha do card e a leitura por card (`vd_completa_`) fica com a primeira com texto, mas a leitura em lote (`vd_completasTodas_`) ficava com a última — velha ou vazia. Agora as três usam a primeira com texto. A existência das duas linhas na TRAVA desse card não foi conferida na planilha (dedução pelo código e pelos comentários idênticos).

**Card lido sem a descrição completa não é julgado (22/12/2026, vale no principal: falha de leitura)**: se a leitura da aba TRAVA falha, o robô fica só com a vitrine. `vd_conferirPosCotacao_` e `vd_conferirCard_` (nesta, só card já conferido antes) pulam o card, sem mover, comentar nem trocar a base de peças, e olham de novo no próximo ciclo; o erro não é guardado no cache da completa, e o servidor refaz a pré-leitura que falhou.
- **24/12/2026 — falha de leitura nunca vale como "não tem" (revisão; nenhuma regra de negócio muda).** Complemento que falhou (planilha, arquivo do Trello ou leitor fora do ar) volta para a fila até 10 vezes (`CP.TENTATIVAS`); versão do Cilia só é anexada com a descrição completa na mão; card só de fornecimento ou só 🚫 também é reconhecido como "vitrine sem a completa"; nota com o leitor fora do ar segura o card em ENTREGUES (até 10 falhas em 6 h por PDF); comparar complemento no formulário recusa sem a completa.
- **24/12/2026 — quem salva no meio do ciclo do robô não é sobrescrito.** A última descrição completa gravada fica num cache comum ao robô e ao formulário (`vd_cmpg_<card>`, 1 h, com a assinatura da vitrine); `vd_completa_` olha nele antes da planilha guardada na memória do ciclo, se foi gravada depois que o ciclo leu a planilha.
- **24/12/2026 — memória do robô: gravação vale até o Google confirmar.** O lote vai ao banco (`props_pendentes_*`) antes de ir ao Google e sai quando ele confirma; a cada renovação o servidor relê os pendentes; linha que sumiu já foi entregue. Lote de outra instância só é refeito depois de 5 min (deploy). A conferência acerta a chave que difere duas vezes seguidas, mesmo com valor diferente; `QT_*` não conta como diferença. **Antes da etapa 2:** a limpeza diária (`sd_limparPropriedades_`) precisa rodar pelo servidor — hoje ela apaga só no Google e o banco se acerta depois (85 chaves em 24/12, 11h19Z).
- **24/12/2026 — tela aberta antes não desfaz o que um colega mudou.** `vdf_carregarCard` devolve `basePedido` (assinatura de cada peça, da OBS e dos dados do carro) e `vdf_salvar` recusa (`mudouNoCard`) só o que a tela desfaria: 🚫 não comprar, quantidade, tipo, quem paga, observação, peça tirada, dados do carro. Fazer a mesma mudança na tela ou reabrir o card libera. Sem `basePedido` (rotina, tela antiga) e em carro de concessionária vale como antes.
- **24/12/2026 — recebimento em andamento.** Com "Chegou", anexo ou devolução ainda não confirmados, salvar nota ou autorizar sem nota pede para confirmar ou desfazer antes (a recarga apagava tudo). Se a recarga do card falhar, a tela continua no mesmo card com o botão Atualizar. Montar retorno espera o arquivo terminar de subir.
- **24/12/2026 — rotas `/tarefas/*` que gravam em card, leem anexo ou mandam e-mail pedem login da diretoria** (`Authorization: Bearer <token do Trello>`): `limpar-rotina`, `rotina-base`, `ler-forn` e `robo?fn=` diferente de `validarDadosPedido`. O diagnóstico não mostra mais o número do pedido (`rid`) e o token do robô não aparece em mensagem de erro.
- **23/12/2026 — leituras adiantadas (velocidade, sem mudar regra).** Nas gravações do formulário pelo servidor, as leituras do mesmo card que a função costuma pedir em seguida saem em paralelo; na varredura do robô, as colunas. Só GET, mesma URL e mesma autorização, dentro da própria chamada; erro ou status ≠ 200 → lê ao vivo; qualquer gravação descarta o adiantado, e depois de gravação que muda o card nada mais é adiantado. O histórico do card (conferência de comentário repetido) nunca é adiantado.
- **23/12/2026 — memória do robô também no banco (etapa 1, cópia conferida; nenhuma regra muda).** Quem vale continua sendo o Google (Propriedades do Script). O servidor grava a mesma coisa em `memoria_robo` em segundo plano e compara os dois lados a cada 30 min; diferença confirmada em duas conferências seguidas fica em `memoria_conferencia` e o banco é acertado pelo Google. Nada é lido do banco para decidir. Token, chave e senha nunca são copiados. Desligar: `MEMORIA_BANCO=NAO`; acompanhar: `GET /tarefas/robo/memoria`.
- **23/12/2026 — formulário não grava por cima do que não conseguiu ler.** Sem a descrição completa (falha da planilha), sem o PAGAS ou sem a busca da placa, a gravação é recusada com "Nada foi alterado — envie de novo". Peça que entrou no pedido depois que a tela abriu não é apagada: o salvar é recusado e diz qual peça. Trocar a seguradora para CARGLASS, PILKINGTON, AUTOGLASS ou MAXPAR em pedido existente é mudar o tipo para particular: só a diretoria. Conexão que cai durante o envio: a tela confere com o servidor se a gravação entrou (número do pedido, guardado 2 dias em `pedido_gravacao`) e só refaz pelo Google quando o servidor garante que não chegou; sem resposta, pede para conferir o card.
- **23/12/2026 — farol de milha não é o farol principal (Weslley).** Na comparação por descrição (`cp_similar_`), quando as duas falam em FAROL e só uma tem MILHA, NEBLINA ou AUXILIAR, são peças diferentes, mesmo com o lado igual. Vale também para moldura/suporte do farol. Código igual continua casando como antes.
- **23/12/2026 — peça já comprada e envio que ficou pela metade.** Peça que já está no PAGAS não é comprada de novo: a compra é recusada inteira, diz qual peça, e nada é gravado (para trocar o fornecedor, cancelar a compra antes). 🚫 Não comprar em peça comprada é recusado para todos. A peça só casa com o item do PAGAS pelo código inteiro ou pelo nome inteiro ("FAROL" não é "FAROL AUXILIAR"). Se uma peça do FORNECIMENTO ou um arquivo não entrar no card, o resto é gravado e a tela e o comentário dizem o que faltou. Nenhuma gravação sai com arquivo ainda subindo; depois de 2 minutos a tela avisa e o envio seguinte vai sem ele. Acesso ao Trello vencido no meio do trabalho não apaga o que foi digitado.
- **23/12/2026 — arquivo que não entrou no card (recebimento, NF de devolução e fornecimento).** O que foi marcado é gravado, e a tela final e o comentário do card dizem qual arquivo ficou de fora ("⚠️ Arquivo que não entrou no card"). Se o envio só tinha arquivo e nenhum entrou, é recusado sem comentário e a tela fica como está para enviar de novo. Na NF de devolução o comentário só diz "anexada" quando a nota entrou. Documento de fornecimento lido num card não vai para outro card aberto em seguida na mesma tela.
- **23/12/2026 — chegada, local, retirada, devolução e NF de devolução que o Trello recusou.** Uma peça que falha não derruba as outras: o que gravou fica, com comentário e evento, e a tela final e o comentário dizem o que faltou ("⚠️ Não foi gravado"). Se nada gravou, o envio é recusado sem comentário. Devolução é tudo ou nada: sem o registro no checklist DEVOLUÇÕES a peça não sai do PAGAS/FORNECIMENTO, e se a peça não sai o registro é desfeito. NF de devolução recusada continua "aguardando NF" e o arquivo dela não é anexado. Antes de dizer que não gravou, o servidor relê o card (a resposta pode ter se perdido); se não conseguir reler (duas tentativas), manda conferir no card antes de repetir e deixa o comentário "⚠️ GRAVAÇÃO NÃO CONFIRMADA"; nesse caso a nota da devolução é anexada mesmo assim, e o reenvio (até 6 h) aproveita o registro e o arquivo da primeira tentativa. Compra que outra pessoa cancelou no mesmo instante não é cancelada de novo.
- **23/12/2026 — comentário que o Trello recusou, em qualquer envio do formulário.** O que foi gravado fica; o servidor tenta comentar mais uma vez (texto igual de há pouco não repete) e, se não entrar, a tela avisa "⚠️ Um comentário não entrou no card" com o texto pronto para copiar (em balão, nos envios sem tela final). Se a resposta se perdeu e não der para conferir, não repete: diz que não deu para confirmar. Vale só para o formulário, não para o ciclo do robô. **Mesma peça devolvida por duas pessoas:** a trava por card atende uma gravação por vez; se a compra saiu do card no meio do envio, o segundo registro no DEVOLUÇÕES é desfeito e a tela diz que a peça já tinha saído, sem mandar repetir. Vale também para quem envia com a tela aberta antes de o colega devolver.
- **23/12/2026 — leitura do orçamento Cilia (revisão da coluna FALTA DADOS; nenhuma regra muda).** (1) Número solto colado na descrição (`921021S000 11FAROL DIREITO`) não é código novo: a peça entra com o código da coluna. Antes entrava como `11FAROL`, e o complemento cobrava a mesma peça outra vez (BAC4C86). (2) Código terminado em letra e colado na descrição (`727127804RPARABRISA`) mantém a letra (UBF2C91). (3) `PG` = genuína e `PO` = original (legenda do PDF), também coladas na descrição (BDQ4E27). (4) A cor AZUL do carro não é lida como seguradora AZUL (RWE9J76). O que já está gravado nos cards não muda sozinho.
- **23/12/2026 — gravação direta no endereço do Google é repassada ao servidor (nenhuma regra muda).** Com o robô no servidor (`VD_ROBO_SERVIDOR=SIM`), o `doPost` do Apps Script manda a gravação ao servidor e devolve a resposta dele (`vdf_repassar_`), para a memória do robô ter um só gravador. Grava no Google só quando é certo que o servidor não gravou: não respondeu à sonda, disse "nada gravado", recusou o tamanho ou nunca recebeu o pedido. Resposta perdida → pergunta pelo número do pedido (rid); sem confirmação, manda conferir o card, sem gravar de novo. Ficam no Google as leituras, as funções que o servidor chama lá e as que criam acionador (`VDF_SO_GOOGLE`). Desligar: propriedade `VD_REPASSE=NAO`.
- **23/12/2026 — a ligação nota ↔ peça acompanha a nota trocada mesmo sem o número no nome do arquivo.** Quando o anexo ligado sai do card, a ligação passa para a nota de mesmo número e mesmo emitente; se o nome não traz o número ("NF ML + resumo - …"), valem o número e o emitente da leitura já guardada (`rc_nfDadosNota_`). Ainda não lida: a varredura lê antes de devolver o card para ENCERRADO (`rc_lerNotasTrocadas_`). Indicar a nota passa a guardar o número e o emitente lidos. Número ou emitente diferente: não adivinha, a compra volta a pedir a nota.

**Resumo do comentário 💰 COTAÇÃO (01/12/2026, no principal desde 02/12/2026 00h05, com o OK do Weslley — `VD_COT_RESUMO=NAO` desliga)**: envio sem cotação nova (salvas antes aos poucos) mas com observação, justificativa de "sem cotação" ou remoção dizia "0 cotação(ões) em 0 peça(s)" (STG3I57 18/11, ELR8A21 19/11). `vdf_resumoCotacao_` passa a dizer "enviada (salva antes aos poucos) · N observação(ões)…".

**Pendente de decisão — movimento em dobro no recebimento (AZY4984 18/11, RNG0J11 19/11)**: a regra do Butler "todos os checklists completos em FALTA CHEGAR → ENCERRADO" dispara 3–4 s depois do último ✔ e pode cair depois de o formulário já ter levado o card a ENTREGUES (o card volta a ENCERRADO e a varredura de 10 min recoloca, com o comentário "↪️ Card → ENTREGUES" repetido). Conferido na tela do Butler em 02/12/2026: a regra JÁ tem a condição (`when all checklists are completed in a card in list "FALTA CHEGAR", move the card to the top of list "ENCERRADO COMPRAS/FORNEC."`) — o Butler avalia a condição na hora do ✔ e move segundos depois, quando o formulário já levou o card adiante. **Decisão do Weslley (02/12/2026 00h13): regra do Butler DESLIGADA no quadro principal** (Automação → Regras → "Habilitar neste quadro" desmarcado; a regra não foi apagada). Daqui em diante FALTA CHEGAR → ENCERRADO é só do formulário (`rc_reavaliarColuna_`, na hora) e da varredura do robô a cada 10 min (`rc_varrerEncerrado_`): ✔ dado fora do formulário (rotina, API) espera a varredura. Para voltar atrás, religar a regra na mesma tela.
