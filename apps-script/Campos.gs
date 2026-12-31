/* ============================ CAMPOS PERSONALIZADOS ============================
 * O robô cria (se faltar) e preenche os campos do card a partir do pedido — o título continua
 * PLACA CARRO COR SEGURADORA, só para leitura visual; os campos são o dado organizado
 * (filtros, visão Tabela/Painel do Trello e, no futuro, a migração para o sistema interno).
 *   Unidade (lista) · Seguradora (lista, aprende opção nova) · Tipo (SEGURADORA / PARTICULAR / RETORNO / MISTO)
 *   Placa · Consultor · Total seguradora · Total particular · Total retorno (oficina paga, 09/10/2026) · Total seg+part (soma dos três) · Nº Ordem (já usado no quadro; não é preenchido)
 * Totais (R$): valor de cada peça = o COMPRADO (checklists PAGAS*) quando já comprada; senão o AUTORIZADO.
 *   Peça particular (PAGAS PARTICULAR / "| PARTICULAR") vai no Total particular; o resto (inclusive complemento) no seguradora.
 * Atualiza depois de cada ação do formulário e quando o robô confere o card.
 * Preencher tudo de uma vez: cf_sincronizarTodos(). Desligar: CF_LIGADO = NAO.
 */
var CF = {
  CAMPOS: [
    // mesmos nomes do quadro principal (as regras do Butler que põem os membros da unidade esperam estes)
    { nome: 'Unidade', tipo: 'list', opcoes: ['TOLEDO', 'RONDON', 'CASCAVEL', 'MOURÃO'] },
    { nome: 'Seguradora', tipo: 'list', opcoes: ['PARTICULAR', 'RETORNO'] },
    { nome: 'Tipo', tipo: 'list', opcoes: ['SEGURADORA', 'PARTICULAR', 'RETORNO', 'MISTO'] },
    { nome: 'Placa', tipo: 'text' },
    { nome: 'Consultor', tipo: 'text' },
    { nome: 'Total seguradora', tipo: 'number' },
    { nome: 'Total particular', tipo: 'number' },
    { nome: 'Total retorno', tipo: 'number' },
    { nome: 'Total seg+part', tipo: 'number', antigo: 'Total comprado' },
    { nome: 'Nº Ordem', tipo: 'text', naoPreencher: true }
  ]
};

function cf_ligado_() { return vd_prop_('CF_LIGADO', 'SIM') !== 'NAO'; }

/** Definições do quadro {nome: {id, tipo, opcoes:{TEXTO: idOpcao}}}, criando o que faltar. Cache 6 h. */
function cf_defs_(semCache) {
  var board = vd_board_(), cache = CacheService.getScriptCache(), k = 'cf_defs2_' + board;
  if (!semCache) { try { var c = cache.get(k); if (c) return JSON.parse(c); } catch (e) {} }
  var b = vd_api_('/boards/' + board, { cru: true, query: { fields: 'id' } });
  var atuais = vd_api_('/boards/' + board + '/customFields', { cru: true }) || [];
  var defs = {};
  CF.CAMPOS.forEach(function (cfg, i) {
    var f = atuais.filter(function (x) { return String(x.name || '').trim().toUpperCase() === cfg.nome.toUpperCase(); })[0];
    // campo com nome antigo (ex.: "Total comprado"): renomeia em vez de criar outro
    if (!f && cfg.antigo) {
      var velho = atuais.filter(function (x) { return String(x.name || '').trim().toUpperCase() === cfg.antigo.toUpperCase(); })[0];
      if (velho) { try { f = vd_api_('/customFields/' + velho.id, { method: 'put', payload: { name: cfg.nome } }); } catch (e) { f = velho; } }
    }
    if (!f) {
      var corpo = { idModel: b.id, modelType: 'board', name: cfg.nome, type: cfg.tipo, pos: 'bottom', display_cardFront: false };
      if (cfg.tipo === 'list') corpo.options = cfg.opcoes.map(function (o, j) { return { value: { text: o }, color: 'none', pos: j + 1 }; });
      f = vd_api_('/customFields', { method: 'post', payload: corpo });
    }
    var d = { id: f.id, tipo: f.type, opcoes: {} };
    (f.options || []).forEach(function (o) { d.opcoes[String((o.value && o.value.text) || '').toUpperCase()] = o.id; });
    defs[cfg.nome] = d;
  });
  try { cache.put(k, JSON.stringify(defs), 21600); } catch (e) {}
  return defs;
}

/** Id da opção (cria a opção se a lista ainda não tem). */
function cf_opcao_(defs, campo, texto) {
  var d = defs[campo]; texto = String(texto || '').trim().toUpperCase();
  if (!d || !texto) return '';
  if (d.opcoes[texto]) return d.opcoes[texto];
  // unidade: usa a opção que o quadro já tem (RONDON / MARECHAL C. RONDON, MOURÃO / CAMPO MOURÃO) em vez de criar outra
  if (campo === 'Unidade') {
    var chaveU = /RONDON/.test(texto) ? 'RONDON' : /MOUR/.test(texto) ? 'MOUR' : texto;
    var achou = Object.keys(d.opcoes).filter(function (k) { return k.indexOf(chaveU) >= 0; })[0];
    if (achou) return d.opcoes[achou];
    texto = chaveU === 'MOUR' ? 'MOURÃO' : chaveU;
    if (d.opcoes[texto]) return d.opcoes[texto];
  }
  var o = vd_api_('/customFields/' + d.id + '/options', { method: 'post', payload: { value: { text: texto }, color: 'none', pos: 'bottom' } });
  d.opcoes[texto] = o.id;
  try { CacheService.getScriptCache().remove('cf_defs2_' + vd_board_()); } catch (e) {}
  return o.id;
}

/**
 * Totais do card por grupo (seg = seguradora, part = particular, tot = seg+part):
 *   cot = soma da menor cotação de cada peça (kit só inteiro: vd_menorCotacaoPorPeca_) · aut = soma autorizada · comp = soma comprada (PAGAS*)
 *   valor = por peça, o comprado quando já comprada, senão o autorizado.
 * c = card com desc completa, name, labels e checklists.
 */
/** 15/10/2026 (Weslley: "digita o da unidade" — na cotação o comprador digita o valor da UNIDADE): os totais multiplicam pela
 *  quantidade da peça (antes somavam o valor de uma unidade: 2 × R$ 236,00 dava R$ 236,00). Ligado no quadro TESTE; no
 *  principal só com VD_TOTAIS_QTD=SIM (OK do Weslley depois do teste). */
function vd_totaisPorQtd_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_TOTAIS_QTD', 'SIM') === 'SIM'; } catch (e) { return false; } }   // principal: LIGADO com o OK do Weslley (15/10 17h57: "unidade"); VD_TOTAIS_QTD=NAO desliga
function vd_qtdNum_(q) { var n = parseFloat(String(q == null ? '' : q).replace(',', '.')); return n > 0 ? n : 1; }

/**
 * Menor cotação de cada peça, respeitando o kit (31/12/2026): o kit só se compra com todas as peças juntas, então o total não
 * pode somar a parte rateada do kit de uma peça com a cotação avulsa de outra. Para cada conjunto de peças ligadas por kit, vale
 * o caminho mais barato entre "kit inteiro" e "melhor avulsa de cada peça"; caminho que deixa peça sem preço perde para o que
 * dá preço a todas (kit sem avulsa de uma das peças = vale o kit, como no quadro "Kit ou avulsas?" da tela).
 * Kit "órfão" não conta: se alguma peça do kit saiu das cotações (ficou indisponível) ou não está mais no pedido, as linhas que
 * sobraram dele são ignoradas (o kit declara quantas peças tem em kit.n) — senão a parte do kit de uma peça voltava a somar sozinha.
 * pecas = [{chave, q}] · cots = cotações lidas ({chave, valor, kit:{id, n}}). Devolve {chave: valor da unidade} (sem cotação = fora).
 * kitDe (opcional) = objeto que recebe {chave: id do kit} das peças em que o caminho mais barato é o kit (a tela usa nos selos).
 */
function vd_menorCotacaoPorPeca_(pecas, cots, kitDe) {
  var qtd = {}, avulsa = {}, kits = {}, ids = [], out = {}, decl = {}, noCard = {};
  (pecas || []).forEach(function (p) { if (p.chave) qtd[p.chave] = p.q > 0 ? p.q : 1; });
  (cots || []).forEach(function (x) {
    if (!x || isNaN(x.valor)) return;
    if (x.kit && x.kit.id) { if (!noCard[x.kit.id]) noCard[x.kit.id] = {}; noCard[x.kit.id][x.chave] = 1; if (+x.kit.n > 0) decl[x.kit.id] = Math.max(decl[x.kit.id] || 0, +x.kit.n); }
    if (!qtd[x.chave]) return;
    if (!x.kit || !x.kit.id) { if (avulsa[x.chave] == null || x.valor < avulsa[x.chave]) avulsa[x.chave] = x.valor; return; }
    if (!kits[x.kit.id]) { kits[x.kit.id] = {}; ids.push(x.kit.id); }
    var m = kits[x.kit.id]; if (m[x.chave] == null || x.valor < m[x.chave]) m[x.chave] = x.valor;
  });
  Object.keys(avulsa).forEach(function (k) { out[k] = avulsa[k]; });
  // kit inteiro = pelo menos 2 peças, todas no pedido, e tantas quantas o kit declara
  ids = ids.filter(function (id) { var n = Object.keys(kits[id]).length; return n >= 2 && n === Object.keys(noCard[id]).length && (!decl[id] || n >= decl[id]); });
  if (!ids.length) return out;
  // conjuntos de kits que dividem alguma peça são decididos juntos
  var grupoDe = {}, grupos = [];
  ids.forEach(function (id) {
    var meus = Object.keys(kits[id]), achados = [];
    meus.forEach(function (k) { if (grupoDe[k] != null && achados.indexOf(grupoDe[k]) < 0) achados.push(grupoDe[k]); });
    var g = achados.length ? achados[0] : grupos.push({ ids: [], chaves: [] }) - 1;
    achados.slice(1).forEach(function (o) { grupos[o].ids.forEach(function (i) { grupos[g].ids.push(i); }); grupos[o].chaves.forEach(function (k) { grupos[g].chaves.push(k); grupoDe[k] = g; }); grupos[o] = { ids: [], chaves: [] }; });
    grupos[g].ids.push(id);
    meus.forEach(function (k) { if (grupoDe[k] == null) { grupoDe[k] = g; grupos[g].chaves.push(k); } });
  });
  grupos.forEach(function (G) {
    if (!G.ids.length) return;
    var n = Math.min(G.ids.length, 10), melhor = null;   // mais de 10 kits cruzados no mesmo card: os primeiros bastam (não acontece na prática)
    for (var mask = 0; mask < (1 << n); mask++) {
      var esc = {}, ok = true;
      for (var i = 0; i < n && ok; i++) {
        if (!(mask & (1 << i))) continue;
        var m = kits[G.ids[i]];
        Object.keys(m).forEach(function (k) { if (esc[k] != null) ok = false; else esc[k] = m[k]; });   // dois kits não levam a mesma peça
      }
      if (!ok) continue;
      var sem = 0, tot = 0;
      G.chaves.forEach(function (k) { var v = esc[k] != null ? esc[k] : avulsa[k]; if (v == null) sem++; else tot += v * qtd[k]; });
      if (!melhor || sem < melhor.sem || (sem === melhor.sem && tot < melhor.tot - 0.004)) melhor = { sem: sem, tot: tot, esc: esc, mask: mask };
    }
    G.chaves.forEach(function (k) { var v = melhor.esc[k] != null ? melhor.esc[k] : avulsa[k]; if (v == null) delete out[k]; else out[k] = v; });
    if (kitDe) for (var j = 0; j < n; j++) { if (melhor.mask & (1 << j)) Object.keys(kits[G.ids[j]]).forEach(function (k) { kitDe[k] = G.ids[j]; }); }
  });
  return out;
}

function vd_totais_(c) {
  var porQtd = vd_totaisPorQtd_();
  var an = vd_analisar_(c.desc || '', c.name || '');
  var cardPart = an.dados.tipo === 'PARTICULAR' || (/\bPARTICULAR\b/i.test(c.name || '') && !an.pecas.some(function (p) { return !p.particular; }));
  var cardRet = an.dados.tipo === 'RETORNO';   // oficina paga: grupo próprio (09/10/2026)
  var z = function () { return { cot: 0, aut: 0, comp: 0, valor: 0, nAut: 0, nComp: 0 }; };
  var T = { seg: z(), part: z(), ret: z() };
  var grupo = function (p) { return cardPart || p.particular ? 'part' : cardRet ? 'ret' : 'seg'; };
  var cots = [], auts = [];
  try { cots = vd_cotacoesDaDescricao_(c.desc || '', an.pecas).cotacoes; } catch (e) {}
  try { auts = vd_autorizacoesDaDescricao_(c.desc || '', an.pecas); } catch (e) {}
  // itens comprados (PAGAS, PAGAS PARTICULAR, PAGAS COMPLEMENTO)
  var itens = [];
  (c.checklists || []).forEach(function (k) {
    var nm = String(k.name || '').trim();
    if (!/^PAGAS/i.test(nm)) return;
    (k.checkItems || []).forEach(function (it) {
      var m = String(it.name).match(/R\$\s*([\d.]+(?:,\d{1,2})?)/);
      itens.push({ nome: vd_semAcento_(it.name), valor: m ? vd_valorNum_(m[1]) : 0, part: /PARTICULAR/i.test(nm), usado: false });
    });
  });
  // 31/12/2026: kit só vale inteiro — a menor cotação não mistura a parte do kit de uma peça com a avulsa de outra
  var menorKit = {}, menor = vd_menorCotacaoPorPeca_(an.pecas.map(function (p) { return { chave: vd_chavePeca_(p), q: porQtd ? vd_qtdNum_(p.qtd) : 1 }; }), cots, menorKit);
  an.pecas.forEach(function (p) {
    var g = T[grupo(p)], k = vd_chavePeca_(p), q = porQtd ? vd_qtdNum_(p.qtd) : 1;
    if (menor[k] != null) g.cot += menor[k] * q;
    var a = auts.filter(function (x) { return x.chave === k; })[0];
    if (a && !isNaN(a.valor)) { g.aut += a.valor * q; g.nAut++; }
    var it = itens.filter(function (x) { return !x.usado && k && vd_casaItem_(x.nome, k); })[0];
    if (it) { it.usado = true; g.comp += it.valor * q; g.nComp++; g.valor += it.valor * q; }
    else if (a && !isNaN(a.valor)) g.valor += a.valor * q;
  });
  // compra que não casou com peça da lista (card antigo): entra pelo nome do checklist
  itens.forEach(function (it) { if (it.usado) return; var g = T[cardPart || it.part ? 'part' : cardRet ? 'ret' : 'seg']; g.comp += it.valor; g.valor += it.valor; g.nComp++; });
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  ['seg', 'part', 'ret'].forEach(function (k) { ['cot', 'aut', 'comp', 'valor'].forEach(function (f) { T[k][f] = r2(T[k][f]); }); });
  T.tot = {}; ['cot', 'aut', 'comp', 'valor', 'nAut', 'nComp'].forEach(function (f) { T.tot[f] = r2(T.seg[f] + T.part[f] + T.ret[f]); });
  // menor cotação de cada peça já com a regra do kit: a tela marca o selo "menor preço" e o "fora do menor preço" por aqui, sem refazer a conta
  T.menor = {}; Object.keys(menor).forEach(function (k) { T.menor[k] = { v: menor[k], kit: menorKit[k] || '' }; });
  T.temPart = cardPart || an.pecas.some(function (p) { return p.particular; });
  T.temSeg = !cardPart && an.pecas.some(function (p) { return !p.particular; });
  return T;
}

/** Texto da opção do campo "Unidade" do card (TOLEDO / RONDON / CASCAVEL / MOURÃO / SERVOPA) ou ''. Lê card.customFieldItems; se não veio, busca. */
function cf_unidadeDoCard_(c) {
  if (!c || !c.id) return '';
  var d = cf_defs_()['Unidade']; if (!d) return '';
  var itens = c.customFieldItems;
  if (!itens) { try { itens = vd_api_('/cards/' + c.id + '/customFieldItems', { cru: true }) || []; } catch (e) { return ''; } }
  var it = itens.filter(function (x) { return x.idCustomField === d.id; })[0];
  if (!it || !it.idValue) return '';
  var nome = ''; Object.keys(d.opcoes).forEach(function (k) { if (d.opcoes[k] === it.idValue) nome = k; });
  return nome;
}
/** Opções do campo "Unidade" para o formulário: [{id, name}], na ordem das unidades. */
function cf_opcoesUnidade_() {
  var d = cf_defs_()['Unidade']; if (!d) return [];
  var ordem = ['TOLEDO', 'RONDON', 'CASCAVEL', 'MOURÃO'];
  return Object.keys(d.opcoes).map(function (k) { return { id: d.opcoes[k], name: k }; })
    .sort(function (a, b) { var ia = ordem.indexOf(a.name), ib = ordem.indexOf(b.name); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.name.localeCompare(b.name); });
}
/** Grava a opção (id) no campo "Unidade" do card. */
function cf_gravarUnidade_(cardId, idOpcao) {
  var d = cf_defs_()['Unidade']; if (!d || !idOpcao) return false;
  vd_api_('/cards/' + cardId + '/customField/' + d.id + '/item', { method: 'put', payload: { idValue: idOpcao } });
  return true;
}

/** Valores calculados do card. */
function cf_valores_(c) {
  var an = vd_analisar_(c.desc || '', c.name || '');
  var tipo = vd_semSeguradora_(an.dados.tipo) ? an.dados.tipo : (an.pecas.some(function (p) { return p.particular; }) ? 'MISTO' : 'SEGURADORA');
  var seg = vd_rotuloSeguradora_(an.dados.tipo, String(an.dados.seguradora || '').trim().toUpperCase());
  if (!seg) { var mt = (c.name || '').trim().split(/\s+/); var ult = mt[mt.length - 1]; if (VD_SEGURADORAS.some(function (s) { return s[0] === ult; })) seg = ult; }
  var T = null; try { T = vd_totais_(c); } catch (e) { console.log('totais: ' + e); }
  var num = function (v) { return T && v ? v : ''; };
  var consultor = '';
  try { consultor = vd_criador_(c.id, c.customFieldItems); } catch (e) {}   // 17/12/2026: passa os campos — campo mudou, recalcula na hora
  return {
    'Unidade': cf_unidadeDoCard_(c) ? undefined : (ev_unidadeEtiqueta_(c) || undefined),   // o campo é a fonte; só preenche de etiqueta (card antigo) quando está vazio
    'Seguradora': seg,
    'Tipo': an.pecas.length || an.dados.tipo ? tipo : '',   // 06/10/2026: a chave estava dentro de um comentário e o campo nunca era preenchido
    'Placa': an.dados.placa || vd_placaDoTexto_(c.name || '') || '', 'Consultor': consultor ? '@' + consultor : '',
    'Total seguradora': T ? num(T.seg.valor) : undefined,
    'Total particular': T ? num(T.part.valor) : undefined,
    'Total retorno': T ? num(T.ret.valor) : undefined,
    'Total seg+part': T ? num(T.tot.valor) : undefined
  };
}

/** Atualiza os campos de um card (só o que mudou). */
function cf_sincronizar_(cardId) {
  if (!cf_ligado_() || !vd_ligado_() || vd_modo_() !== 'ATIVO') return 0;
  try {
    var c = vd_api_('/cards/' + cardId, { query: { fields: 'name,desc,labels,idBoard', checklists: 'all', checkItem_fields: 'name,state', customFieldItems: 'true' } });
    if (vdf_cardProtegido_(c.name || '') || /^\s*AVISO\b/i.test(c.name || '')) return 0;
    var defs = cf_defs_(), vals = cf_valores_(c), n = 0;
    var atual = {}; (c.customFieldItems || []).forEach(function (i) { atual[i.idCustomField] = i; });
    CF.CAMPOS.forEach(function (cfg) {
      if (cfg.naoPreencher) return;
      var d = defs[cfg.nome], v = vals[cfg.nome];
      if (!d || v === undefined) return;
      var it = atual[d.id], corpo = null;
      if (d.tipo === 'list') {
        var idO = v ? cf_opcao_(defs, cfg.nome, v) : '';
        if ((it && it.idValue) === (idO || undefined) || (!it && !idO)) return;
        corpo = idO ? { idValue: idO } : { idValue: '' };
      } else if (d.tipo === 'number') {
        var num = v === '' ? '' : String(v);
        if ((it && it.value && it.value.number) === num || (!it && num === '')) return;
        corpo = num === '' ? { value: '' } : { value: { number: num } };
      } else {
        if ((it && it.value && it.value.text) === v || (!it && !v)) return;
        corpo = v ? { value: { text: v } } : { value: '' };
      }
      vd_api_('/cards/' + c.id + '/customField/' + d.id + '/item', { method: 'put', payload: corpo });
      n++;
    });
    return n;
  } catch (e) { console.log('campos: ' + e); return 0; }
}

/** Roda na mão: cria os campos e preenche todos os cards do quadro. */
function cf_sincronizarTodos() {
  cf_defs_(true);
  var cards = vd_api_('/boards/' + vd_board_() + '/cards', { cru: true, query: { fields: 'name' } });
  var n = 0, fim = Date.now() + 5 * 60 * 1000;
  cards.forEach(function (c) { if (Date.now() < fim) n += cf_sincronizar_(c.id); });
  Logger.log('campos atualizados: ' + n + ' em ' + cards.length + ' card(s)');
}
