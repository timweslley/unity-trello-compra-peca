/* ============================ RECEBIMENTO DE PEÇAS ============================
 * Aba 📦 Recebimento do formulário (qualquer membro do quadro): marca o que chegou nos checklists
 * PAGAS / PAGAS PARTICULAR / PAGAS COMPLEMENTO (compradas pela oficina) e FORNECIMENTO / FORNECIMENTO COMPLEMENTO (seguradora), com data de chegada, observação por
 * peça e anexos (fotos / nota) — cada anexo ligado a uma ou mais peças.
 * - O ✔ do item é a equipe registrando a chegada (o robô continua sem marcar ✔ sozinho).
 * - Comentário no card com chegada x previsão (atraso em dias úteis) e os anexos.
 * - Linha RECEBIMENTO por peça na planilha de eventos (prazo prometido x real por fornecedor).
 * - Tudo recebido (PAGAS + FORNECIMENTO) -> ENCERRADO COMPRAS/FORNEC. (se a coluna existir).
 */
var RC = { LISTA_FIM: 'ENCERRADO COMPRAS/FORNEC.', LOCAIS_MAX: 60 };

/* ---------- marcas no nome do item do checklist (10/10/2026, revisão) ----------
 * O comprador escrevia em comentário livre onde a peça ficou guardada ("parachoque em F1") e quem a retirou ("Leomar retirou o
 * paralama") — ~60 comentários em 5 dias que se perdiam. Agora o item do checklist carrega isso no fim do nome:
 *   "COD DESC - FORNECEDOR - R$ 100,00 · 📍 F1 · ✋ LEOMAR 10/10"   (· em vez de " - " para não mexer nas partes já lidas)
 * e "↩️ DEVOLVIDA dd/MM" quando a peça voltou ao fornecedor. rc_marcas_ lê, rc_comMarcas_ escreve. */
var RC_RE_MARCA = /\s*·\s*(📍|✋|↩️?|🔁)\s*([^·]*?)\s*(?=\s*·\s*(?:📍|✋|↩️?|🔁)|$)/g;   // ↩ com ou sem o seletor FE0F; 🔁 ex CÓDIGO = código antigo (27/10/2026)
function rc_marcas_(nome) {
  var out = { base: String(nome || ''), local: '', retirada: '', devolvida: '', exCodigo: '' }, m;
  var re = new RegExp(RC_RE_MARCA.source, 'g');
  while ((m = re.exec(out.base))) { if (m[1] === '📍') out.local = m[2]; else if (m[1] === '✋') out.retirada = m[2]; else if (m[1] === '🔁') out.exCodigo = String(m[2] || '').replace(/^ex\s+/i, '').trim(); else out.devolvida = m[2]; }
  out.base = out.base.replace(new RegExp(RC_RE_MARCA.source, 'g'), '').trim();
  return out;
}
function rc_comMarcas_(base, mk) {
  var s = String(base || '').trim();
  if (mk.local) s += ' · 📍 ' + mk.local;
  if (mk.retirada) s += ' · ✋ ' + mk.retirada;
  if (mk.devolvida) s += ' · ↩️ ' + mk.devolvida;
  if (mk.exCodigo) s += ' · 🔁 ex ' + mk.exCodigo;   // 27/10/2026 (Weslley, KPJ9A04): código antigo da peça fica no item
  return s;
}
/** Nome do item sem as marcas (para quem lê fornecedor/valor/previsão do nome). */
function rc_semMarcas_(nome) { return rc_marcas_(nome).base; }
function rc_normLocal_(s) { return vd_semAcento_(String(s || '')).replace(/[^A-Z0-9 \-\/]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16); }
/** Locais já usados (lista para o formulário sugerir): propriedade RC_LOCAIS. */
function rc_locais_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('RC_LOCAIS') || '[]'); } catch (e) { return []; } }
function rc_guardarLocais_(novos) {
  if (!novos.length) return;
  sg_secao_('RC_LOCAIS', function () {
    var l = rc_locais_();
    novos.forEach(function (x) { if (x && l.indexOf(x) < 0) l.push(x); });
    l.sort();
    try { PropertiesService.getScriptProperties().setProperty('RC_LOCAIS', JSON.stringify(l.slice(-RC.LOCAIS_MAX))); } catch (e) {}
  });
}
/** Troca as marcas de um item (licença de checklist pelo vd_api_). */
/** 23/12/2026 (revisão, 4º grupo): gravação em item de checklist que deu erro pode ter entrado (resposta perdida). Antes de dizer que
 *  não gravou, relê o card: `entrou(itens por id)`. Sem conseguir reler, o erro sai com `naoSei` (quem lê precisa conferir no card). */
function rc_gravarOuConferir_(cardId, token, gravar, entrou) {
  try { return gravar(); }
  catch (e) {
    if (e && e.codigo === 404) throw e;   // o item já não existe: outra pessoa tirou, não foi esta gravação
    var porId = rc_itensAgora_(cardId, token), r = porId && entrou(porId);
    if (r) { console.log('gravou apesar do erro: ' + e); return r; }
    if (!porId) e.naoSei = true;
    throw e;
  }
}
/** Itens de checklist do card agora, por id (null = não deu para ler). Tenta duas vezes; se acabou de falhar, uma só (Trello fora do ar não prende o envio). */
var RC_RELER_FALHOU = 0;
function rc_itensAgora_(cardId, token) {
  var vezes = Date.now() - RC_RELER_FALHOU < 30000 ? 1 : 2;
  for (var n = 0; n < vezes; n++) {
    if (n) Utilities.sleep(1500);
    try {
      var porId = {};
      (vd_api_('/cards/' + cardId, { cru: true, query: { fields: 'name', checklists: 'all', checkItem_fields: 'name,state,due' } }, token).checklists || []).forEach(function (k) { (k.checkItems || []).forEach(function (i) { porId[i.id] = i; }); });
      RC_RELER_FALHOU = 0;
      return porId;
    } catch (e) { console.log('reler o card: ' + e); }
  }
  RC_RELER_FALHOU = Date.now();
  return null;
}
/** "local de FAROL" para o aviso; sem certeza, manda conferir antes de repetir. */
function rc_falha_(oque, it, e) { return oque + ' de ' + String(it.base || it.nome || '').split(/\s+-\s+/)[0] + (e && e.naoSei ? RC_CONFIRA : e && e.codigo === 404 ? RC_JA_SAIU : ''); }
var RC_CONFIRA = ' (confira no card antes de repetir)';
var RC_JA_SAIU = ' (já saiu do card)';   // 404: outra pessoa devolveu ou cancelou no mesmo instante — reenviar não resolve
function rc_duvidas_(falhas) { return falhas.filter(function (x) { return x.indexOf(RC_CONFIRA) >= 0; }).map(function (x) { return x.replace(RC_CONFIRA, ''); }); }
function rc_txtNaoGravou_(falhas) {
  var saiu = falhas.filter(function (x) { return x.indexOf(RC_JA_SAIU) >= 0; }), nao = falhas.filter(function (x) { return x.indexOf(RC_CONFIRA) < 0 && saiu.indexOf(x) < 0; }), duv = rc_duvidas_(falhas);
  return (nao.length ? '\n⚠️ Não foi gravado (falha no Trello): ' + nao.join(' · ') : '') + (saiu.length ? '\n⚠️ Já tinha saído do card (não registrado de novo): ' + saiu.join(' · ').split(RC_JA_SAIU).join('') : '') + (duv.length ? '\n⚠️ Não deu para confirmar (o Trello não respondeu): ' + duv.join(' · ') + '. Confira no card.' : '');
}
function rc_nadaGravado_(falhas) {
  var tem = function (m) { return function (x) { return x.indexOf(m) >= 0; }; };
  var duv = rc_duvidas_(falhas), saiu = falhas.filter(tem(RC_JA_SAIU)).map(function (x) { return x.replace(RC_JA_SAIU, ''); }), nao = falhas.filter(function (x) { return !tem(RC_CONFIRA)(x) && !tem(RC_JA_SAIU)(x); });
  var txt = [];
  if (duv.length) txt.push('O Trello não respondeu e não deu para confirmar: ' + duv.join('; ') + '. Abra o card e veja se gravou antes de enviar de novo.');
  if (nao.length) txt.push(duv.length ? 'Não foi gravado: ' + nao.join('; ') + '.' : 'O Trello não aceitou: ' + nao.join('; ') + '. Espere alguns segundos e envie de novo' + (saiu.length ? ' só isso' : '') + '.');
  if (saiu.length) txt.push('Já saiu do card, não repita: ' + saiu.join('; ') + '. Outra pessoa pode ter devolvido ou cancelado agora.');
  return txt.join(' ');
}
/** Envio recusado sem certeza do que entrou: fica o rastro no card (se gravou mesmo, a marca não aparece sem explicação). */
function rc_comentarDuvida_(card, me, falhas, token, extra) {
  if (!rc_duvidas_(falhas).length) return;
  try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '⚠️ **GRAVAÇÃO NÃO CONFIRMADA** — ' + me.fullName + rc_txtNaoGravou_(falhas) + (extra || '') } }, token); } catch (e) { console.log('comentário da dúvida: ' + e); }
}
function rc_semRepetir_(lista) { var ja = {}; return (lista || []).filter(function (x) { if (!x || ja[x.id]) return false; ja[x.id] = 1; return true; }); }
function rc_cache_(k, v) { try { var c = CacheService.getScriptCache(); if (v === undefined) return c.get(k); if (v) c.put(k, v, 21600); else c.remove(k); } catch (e) {} return null; }
/** extra: outros campos do item (ex.: state) na mesma gravação do nome, para não ficar pela metade. */
function rc_gravarMarcas_(cardId, it, mk, token, extra) {
  var m = rc_marcas_(it.nome), novo = {};
  Object.keys(m).forEach(function (k) { novo[k] = m[k]; });
  Object.keys(mk).forEach(function (k) { novo[k] = mk[k]; });
  var nome = rc_comMarcas_(novo.base, novo);
  if (nome === it.nome && !extra) return nome;
  var pl = { name: nome }; Object.keys(extra || {}).forEach(function (k) { pl[k] = extra[k]; });
  rc_gravarOuConferir_(cardId, token, function () { return vd_api_('/cards/' + cardId + '/checkItem/' + it.id, { method: 'put', payload: pl }, token); },
    function (agora) { var i = agora[it.id]; return i && Object.keys(pl).every(function (k) { return i[k] === pl[k]; }) ? i : null; });
  it.nome = nome;
  return nome;
}

/**
 * Cancela a compra de uma peça (item PAGAS*): o item sai do checklist, fica o evento e o comentário; a peça volta a aparecer
 * como autorizada (sem compra) e o card volta para AUTORIZADO COMPRA se estava em FALTA CHEGAR (rc_reavaliarColuna_).
 * modo: 'cancelada' (fornecedor cancelou / compra desfeita) ou 'devolvida' (peça chegou errada/avariada e voltou ao fornecedor).
 */
function rc_cancelarCompra_(card, it, motivo, modo, token, me) {
  rc_gravarOuConferir_(card.id, token, function () { return vd_api_('/cards/' + card.id + '/checkItem/' + it.id, { method: 'delete' }, token); }, function (agora) { return !agora[it.id]; });
  var partes = rc_semMarcas_(it.nome).split(/\s+-\s+/);
  var e = { peca: partes[0], particular: it.lista === 'PAGAS PARTICULAR', fornecedor: partes.length >= 2 ? partes[1] : '',
    valor: vd_valorNum_(((partes[2] || '').match(/[\d.]+(?:,\d{1,2})?/) || [''])[0]), previsao: it.due || '',
    detalhe: (modo === 'devolvida' ? 'DEVOLVIDA AO FORNECEDOR' : 'COMPRA CANCELADA') + (motivo ? ': ' + motivo : '') + ' · ' + it.lista };
  try { ev_registrar_('COMPRA CANCELADA', card, me.username, [e], { detalhe: modo + (motivo ? ' — ' + motivo : '') }); } catch (x) {}
  try { rc_aposCancelar_(card, it, motivo, modo, token); } catch (x) { console.log('cancelar/ajustes: ' + x); }
  return (modo === 'devolvida' ? '↩️ ' : '❌ ') + partes[0] + (partes[1] ? ' (' + partes[1] + ')' : '') + ' — ' + (modo === 'devolvida' ? 'devolvida ao fornecedor' : 'compra cancelada') + (motivo ? ': ' + motivo : '') + ' · verificar compra do item';
}

/** 19/10/2026 (revisão completa do fluxo, ZZT9C01) — depois de cancelar/devolver uma compra (só com vd_ajustes1910_):
 *  • "⚠️ comprado antes da autorização do complementar" era daquela compra: sai da linha da peça se não sobrou outra compra dela;
 *  • a peça ganha a linha "OBS <peça>: (devolvida dd/MM · FORN) motivo" — o comprador vê na aba Compra por que precisa comprar de novo;
 *  • Data Entrega do card: maior previsão das peças ainda pendentes; sem nenhuma, a regra do robô (2 dias úteis a partir de agora).
 *  A compra já saiu do checklist quando esta função roda. */
function rc_aposCancelar_(card, it, motivo, modo, token) {
  if (!vd_ajustes1910_()) return;
  (card.checklists || []).forEach(function (k) { k.checkItems = (k.checkItems || []).filter(function (i) { return i.id !== it.id; }); });
  var nomeIt = vd_semAcento_(rc_semMarcas_(it.nome)), partes = rc_semMarcas_(it.nome).split(/\s+-\s+/);
  if (card.desc && !vd_ehVitrineSemCompleta_(card.desc)) {   // sem a descrição completa não regrava nada (só a Data Entrega)
    var an = vd_analisar_(card.desc, card.name);
    var peca = (an.pecas || []).filter(function (p) { return vd_casaItem_(nomeIt, vd_chavePeca_(p)); })[0];
    if (peca) {
      var k = vd_chavePeca_(peca), resto = [];
      (card.checklists || []).forEach(function (ck) { if (/^PAGAS/i.test(String(ck.name || '').trim())) (ck.checkItems || []).forEach(function (i) { resto.push(vd_semAcento_(i.name)); }); });
      var reler = function () { try { card.desc = vd_api_('/cards/' + card.id, { query: { fields: 'desc' } }).desc; } catch (x) {} };
      if (peca.compStatus === 'ANTECIPADO' && !resto.some(function (n) { return vd_casaItem_(n, k); })) {
        peca.compStatus = ''; peca.compPor = '';
        if (vdf_regravarLinhasPeca_(card, [peca], token)) reler();
      }
      var nomeP = peca.pneu ? 'PNEU ' + String(peca.medida || '').replace(/\s+/g, '') : vd_nomePeca_(peca);
      var quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM');
      var linha = 'OBS ' + nomeP + ': (' + (modo === 'devolvida' ? 'devolvida' : 'compra cancelada') + ' ' + quando + (partes[1] ? ' · ' + partes[1] : '') + ') ' + String(motivo || '').replace(/\s*\n\s*/g, ' ').trim();
      var div = vd_dividir_(card.desc);
      vd_gravarDesc_(card.id, div.bloco.replace(/\s+$/, '') + '\n\n' + (div.temMarcador ? div.resto.replace(/\s+$/, '') : VD.MARCADOR) + '\n' + linha, token);
      reler();
    }
  }
  // Data Entrega: a previsão da compra cancelada não vale mais
  var maior = '';
  (card.checklists || []).forEach(function (ck) {
    if (!/^(PAGAS|FORNECIMENTO)/i.test(String(ck.name || '').trim())) return;
    (ck.checkItems || []).forEach(function (i) { if (i.state !== 'complete' && i.due && (!maior || new Date(i.due) > new Date(maior))) maior = i.due; });
  });
  if (!maior) maior = new Date(du_somarUteis_(PZ.DIAS_SEM_PREVISAO, new Date().toISOString())).toISOString();
  vd_api_('/cards/' + card.id, { method: 'put', payload: { due: maior, dueComplete: false } }, token);
}

/**
 * ✔ marcado direto no Trello (trava de checklist, 10/10/2026): se quem marcou pode receber neste card, vira recebimento de hoje —
 * comentário 📦, evento RECEBIMENTO e coluna reavaliada. Devolve os ids dos itens aceitos (os outros a trava desfaz).
 * m = {card:{id,name,shortLink}, quem, nome, itens:[checkItem]}
 */
function ck_aceitarManual_(cardId, m) {
  var card = vd_api_('/cards/' + cardId, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return [];
  var me = { username: String(m.quem || '').toLowerCase(), fullName: m.nome || m.quem };
  if (!vdf_podeReceber_(me, card)) return [];
  var todos = vdf_itensRecebimento_(card), porId = {};
  todos.forEach(function (i) { porId[i.id] = i; });
  var hoje = rc_data_(''), linhas = [], evs = [], aceitos = [];
  (m.itens || []).forEach(function (ci) {
    var it = porId[ci.id];
    if (!it || !it.ok) return;   // já desmarcado de novo / item sumiu
    aceitos.push(it.id);
    if (it.devolvida && !/^PAGAS/.test(it.lista)) { try { rc_gravarMarcas_(card.id, it, { devolvida: '' }, null); } catch (e) {} }
    var atr = rc_atraso_(it.due, hoje);
    var atrTxt = atr === null ? '' : (atr > 0 ? ' · **' + atr + ' d.u. de atraso**' : (atr < 0 ? ' · ' + (-atr) + ' d.u. antes' : ' · no prazo'));
    linhas.push('✔ ' + it.base.split(/\s+-\s+/)[0] + ' — ' + Utilities.formatDate(hoje, 'America/Sao_Paulo', 'dd/MM') + atrTxt);
    var partes = it.base.split(/\s+-\s+/), ehPg = /^PAGAS/.test(it.lista);
    evs.push({ peca: partes[0], particular: it.lista === 'PAGAS PARTICULAR', fornecedor: ehPg && partes.length >= 2 ? partes[1] : (/^FORNECIMENTO/.test(it.lista) ? 'SEGURADORA (FO)' : ''),
      valor: ehPg ? vd_valorNum_(((partes[2] || '').match(/[\d.]+(?:,\d{1,2})?/) || [''])[0]) : '', previsao: it.due || '', dias: atr === null ? '' : atr,
      detalhe: 'chegou ' + Utilities.formatDate(hoje, 'America/Sao_Paulo', 'dd/MM/yyyy') + (atr === null ? '' : ' · atraso ' + atr + ' d.u.') + ' · ✔ marcado no Trello · ' + it.lista });
  });
  if (!aceitos.length) return [];
  var pend = todos.filter(function (i) { return !i.ok; });
  var movido = ''; try { movido = rc_reavaliarColuna_(card.id, null, m.quem); } catch (e) { console.log('✔ manual/coluna: ' + e); }
  try {
    vd_comentar_(card, '📦 **RECEBIMENTO** — ' + (m.nome || m.quem) + ' (✔ marcado no Trello)' + (movido ? ' → **' + movido + '**' : '') + '\n' + linhas.join('\n') +
      '\n_Dica: pela aba 📦 Recebimento dá para informar a data certa, onde guardou (📍) e anexar a nota._' +
      (pend.length ? '\n⏳ Falta chegar: ' + pend.map(function (i) { return i.base.split(/\s+-\s+/)[0]; }).join(', ') : '\n✅ Tudo recebido.'));
  } catch (e) {}
  try { ev_registrar_('RECEBIMENTO', card, m.quem, evs, { detalhe: '✔ marcado no Trello' }); } catch (e) {}
  try { vd_redesenhar_(card.id); } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return aceitos;
}

/* ---------- aba ✋ Retirada (10/10/2026, Weslley) ----------
 * Peça recebida que saiu do estoque: quem levou (funileiro, outra unidade, montagem) e quando. Mesma permissão do recebimento.
 * Marca "· ✋ QUEM dd/MM" no item; evento RETIRADA; desfazer com motivo. Card em ENCERRADO com TODAS as peças recebidas e
 * retiradas vai sozinho para ENTREGUES. p = {shortLink, itens:[idItem], quem, data:'aaaa-mm-dd', desfazer:[{id, motivo}]} */
function rc_quemLista_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('RC_QUEM') || '[]'); } catch (e) { return []; } }
function rc_guardarQuem_(q) {
  if (!q) return;
  sg_secao_('RC_QUEM', function () {
    var l = rc_quemLista_(); if (l.indexOf(q) >= 0) return;
    l.push(q); l.sort();
    try { PropertiesService.getScriptProperties().setProperty('RC_QUEM', JSON.stringify(l.slice(-RC.LOCAIS_MAX))); } catch (e) {}
  });
}
function vdf_salvarRetirada(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var ctx = vd_contexto_();
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (!vdf_podeReceber_(me, card)) return { ok: false, faltas: ['Em Toledo, a retirada é registrada pelo setor de compras (ou pela diretoria) — sua conta: ' + me.username + '.'] };
  var todos = vdf_itensRecebimento_(card), porId = {};
  todos.forEach(function (i) { porId[i.id] = i; });
  /* 12/11/2026 (Weslley, RHZ4D88 — "pode corrigir"): peça em devolução ao fornecedor (marca ↩️ no item de compra) não aceita
   * retirada. A guarnição comprada estava devolvida (NF 5435) e foi registrada como retirada no lugar da peça da seguradora. */
  var emDev = (p.itens || []).filter(function (id) { return porId[id] && porId[id].ok && porId[id].devolvida && /^PAGAS/.test(porId[id].lista); });
  var ids = (p.itens || []).filter(function (id) { return porId[id] && porId[id].ok && !porId[id].retirada && emDev.indexOf(id) < 0; });
  var desf = (p.desfazer || []).filter(function (x) { return x && porId[x.id] && porId[x.id].retirada; });
  var quem = vd_semAcento_(String(p.quem || '')).replace(/[^A-Z0-9 \-\/]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  var faltas = [];
  emDev.forEach(function (id) { faltas.push(pv_curto_(porId[id].base) + ': está em devolução ao fornecedor (↩️) — não entra na retirada. Se a peça usada foi a da seguradora, marque a retirada na linha dela.'); });
  if (ids.length && !quem) faltas.push('Informe quem retirou as peças.');
  desf.forEach(function (x) { if (!String(x.motivo || '').trim()) faltas.push(pv_curto_(porId[x.id].base) + ': escreva o motivo para desfazer a retirada.'); });
  if (p.data && new Date(p.data + 'T12:00:00').getTime() > Date.now() + 864e5) faltas.push('Data da retirada no futuro (' + p.data + ') — confira.');
  if (!ids.length && !desf.length && !faltas.length) faltas.push('Marque pelo menos uma peça retirada (só aparecem peças já recebidas).');
  if (faltas.length) return { ok: false, faltas: faltas };
  var quando = rc_data_(p.data), dd = Utilities.formatDate(quando, 'America/Sao_Paulo', 'dd/MM');
  var linhas = [], evs = [], evsD = [], naoGravou = [];   // 23/12/2026: uma peça que falha não derruba as outras (a 1ª ficava gravada sem comentário)
  ids.forEach(function (id) {
    var it = porId[id];
    try { rc_gravarMarcas_(card.id, it, { retirada: quem + ' ' + dd }, token); } catch (e) { console.log('retirada: ' + e); naoGravou.push(rc_falha_('retirada', it, e)); return; }
    it.retirada = quem + ' ' + dd;
    var pt = it.base.split(/\s+-\s+/);
    linhas.push('✋ ' + pt[0] + (it.local ? ' (estava em ' + it.local + ')' : ''));
    evs.push({ peca: pt[0], particular: it.lista === 'PAGAS PARTICULAR', fornecedor: /^PAGAS/.test(it.lista) && pt.length >= 2 ? pt[1] : (/^FORNECIMENTO/.test(it.lista) ? 'SEGURADORA (FO)' : ''),
      detalhe: 'retirada por ' + quem + ' em ' + Utilities.formatDate(quando, 'America/Sao_Paulo', 'dd/MM/yyyy') + (it.local ? ' · estava em ' + it.local : '') + ' · ' + it.lista });
  });
  desf.forEach(function (x) {
    var it = porId[x.id], motivo = String(x.motivo).replace(/\s*\n\s*/g, ' ').trim(), era = it.retirada;
    try { rc_gravarMarcas_(card.id, it, { retirada: '' }, token); } catch (e) { console.log('desfazer retirada: ' + e); naoGravou.push(rc_falha_('desfazer a retirada', it, e)); return; }
    it.retirada = '';
    var pt = it.base.split(/\s+-\s+/);
    linhas.push('↩️ retirada desfeita: ' + pt[0] + ' (era ' + era + ') — ' + motivo);
    evsD.push({ peca: pt[0], detalhe: 'RETIRADA DESFEITA (era ' + era + '): ' + motivo + ' · ' + it.lista });
  });
  if (naoGravou.length && !linhas.length) { rc_comentarDuvida_(card, me, naoGravou, token); return { ok: false, naoGravou: naoGravou, faltas: [rc_nadaGravado_(naoGravou)] }; }
  if (evs.length) rc_guardarQuem_(quem);
  // ENCERRADO -> ENTREGUES: até 05/11 exigia todas as peças retiradas; desde 06/11/2026 (Weslley) o que libera é a nota da compra
  // da oficina no card (rc_liberarEncerrado_) — a retirada é registro, não segura mais
  var movido = '', lista = vdf_nomeLista_(ctx, card.idList);
  var noEstoque = todos.filter(function (i) { return i.ok && !i.retirada && !(i.devolvida && /^PAGAS/.test(i.lista)); }), pendRec = todos.filter(function (i) { return !i.ok; });
  if (lista === RC.LISTA_FIM && todos.length) {
    try {
      var lib = rc_liberarEncerrado_(card, ctx, token, me.username);
      if (lib.movido) movido = lib.movido;
      else if (!noEstoque.length && rc_textoSegura_(lib)) linhas.push('⏳ O card fica em **' + RC.LISTA_FIM + '**: ' + rc_textoSegura_(lib));
    } catch (e) { console.log('retirada/coluna: ' + e); }
  }
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '✋ **RETIRADA** — ' + me.fullName + (evs.length ? ' · por **' + quem + '** em ' + dd : '') + (movido ? ' → **' + movido + '**' : '') + '\n' + linhas.join('\n') + rc_txtNaoGravou_(naoGravou) +
      (noEstoque.length ? '\n📦 Ainda no estoque: ' + noEstoque.map(function (i) { return i.base.split(/\s+-\s+/)[0] + (i.local ? ' (' + i.local + ')' : ''); }).join(', ') : (pendRec.length ? '' : '\n✅ Todas as peças retiradas.')) } }, token);
  } catch (e) {}
  try { if (evs.length) ev_registrar_('RETIRADA', card, me.username, evs, { detalhe: evs.length + ' peça(s) · ' + quem }); } catch (e) {}
  try { if (evsD.length) ev_registrar_('RETIRADA', card, me.username, evsD, { detalhe: 'desfeita' }); } catch (e) {}
  try { vd_redesenhar_(card.id, token); } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, n: evs.length, desfeitas: evsD.length, naoGravou: naoGravou, faltam: noEstoque.length, lista: movido || lista };
}

/** Aba Compra: ❌ compra cancelada. p = {shortLink, id (item PAGAS), motivo} */
function vdf_cancelarCompra(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_podeComprar_(me)) return { ok: false, faltas: ['Só o setor de compras (ou a diretoria) cancela uma compra — sua conta: ' + me.username + '.'] };
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  var it = vdf_itensRecebimento_(card).filter(function (i) { return i.id === p.id; })[0];
  if (!it || !/^PAGAS/.test(it.lista)) return { ok: false, faltas: ['Item de compra não encontrado (atualize a página).'] };
  if (it.ok) return { ok: false, faltas: ['Esta peça já foi recebida — se voltou ao fornecedor, use "↩️ devolvida" na aba 📦 Recebimento.'] };
  var motivo = String(p.motivo || '').replace(/\s*\n\s*/g, ' ').trim();
  if (!motivo) return { ok: false, faltas: ['Escreva o motivo do cancelamento — vai para o card.'] };
  var linha;
  try { linha = rc_cancelarCompra_(card, it, motivo, 'cancelada', token, me); }
  catch (e) {
    if (e && e.codigo === 404) return { ok: false, faltas: ['Esta compra já saiu do card (outra pessoa pode ter cancelado agora). Atualize a página e confira.'] };
    throw e;
  }
  var movido = ''; try { movido = rc_reavaliarColuna_(card.id, token, me.username, { semCompra: true }); } catch (e) { console.log('cancelar/coluna: ' + e); }
  try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '❌ **COMPRA CANCELADA** — ' + me.fullName + (movido ? ' → **' + movido + '**' : '') + '\n' + linha } }, token); } catch (e) {}
  try { vd_redesenhar_(card.id, token); } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, lista: movido || vdf_nomeLista_(vd_contexto_(), card.idList) };
}

/** 20/10/2026 (Weslley, ATP5105): passa item de compra de card antigo ("AVENIDA - RADIADOR - NOTUS - R$310") para o
 *  padrão novo ("RADIADOR NOTUS - AVENIDA - R$ 310,00") pela escrita oficial (com licença: a trava não desfaz).
 *  Só a diretoria. p = {shortLink, itens:[{id, nome}]}. Mantém ✔, data e as marcas 📍/✋/↩️ do item. */
function vdf_renomearPagas(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_ehAutorizador_(me)) return { ok: false, faltas: ['Só a diretoria renomeia itens de compra — sua conta: ' + me.username + '.'] };
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,idBoard,shortLink,shortUrl', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  var porId = {}; vdf_itensRecebimento_(card).forEach(function (i) { if (/^PAGAS/.test(i.lista)) porId[i.id] = i; });
  var faltas = [], feitos = [];
  (p.itens || []).forEach(function (x) {
    var it = porId[x && x.id], nome = String((x && x.nome) || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!it) { faltas.push('item ' + (x && x.id) + ' não está no PAGAS deste card'); return; }
    if (!nome || nome.length > 200) { faltas.push(it.nome + ': nome vazio ou longo demais'); return; }
    var novo = rc_comMarcas_(nome, rc_marcas_(it.nome));
    if (novo === it.nome) return;
    vd_api_('/cards/' + card.id + '/checkItem/' + it.id, { method: 'put', payload: { name: novo } }, token);
    feitos.push('• ' + it.base + ' → ' + nome);
  });
  if (faltas.length) return { ok: false, faltas: faltas, feitos: feitos.length };
  if (feitos.length) { try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🔄 **Compras do card antigo no padrão novo** — ' + me.fullName + '\n' + feitos.join('\n') } }, token); } catch (e) {} }
  try { vd_redesenhar_(card.id, token); } catch (e) {}
  return { ok: true, n: feitos.length, url: card.shortUrl };
}

/** 20/10/2026 (Weslley, RHM2H41): orçamento só de mão de obra — card sem peça nenhuma vai para ENCERRADO pela escrita
 *  oficial (a trava não devolve). Só a diretoria; recusa se o card tem peça no pedido ou item de checklist pendente.
 *  p = {shortLink, motivo} */
function vdf_encerrarSemPecas(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_ehAutorizador_(me)) return { ok: false, faltas: ['Só a diretoria encerra card sem peças — sua conta: ' + me.username + '.'] };
  var ctx = vd_contexto_();
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,idBoard,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  var an = vd_analisar_(card.desc, card.name), pend = vdf_itensRecebimento_(card).filter(function (i) { return !i.ok; });
  if ((an.pecas || []).length) return { ok: false, faltas: ['O card tem ' + an.pecas.length + ' peça(s) no pedido — use o fluxo normal (ou marque 🚫 Não comprar).'] };
  if (pend.length) return { ok: false, faltas: ['O card tem ' + pend.length + ' item(ns) de checklist ainda não recebido(s).'] };
  var motivo = String(p.motivo || '').replace(/\s*\n\s*/g, ' ').trim().slice(0, 300);
  if (!motivo) return { ok: false, faltas: ['Escreva o motivo — vai para o card.'] };
  var mv = vdf_moverPara_(card, ctx, RC.LISTA_FIM, token, me.username);
  try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🔒 **Encerrado sem peças** — ' + me.fullName + (mv ? ' → **' + mv + '**' : '') + '\n📝 ' + motivo } }, token); } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, lista: mv || vdf_nomeLista_(ctx, card.idList) };
}

/** Itens recebíveis do card: [{id, nome, ok, due, lista: PAGAS|FORNECIMENTO}] */
function vdf_itensRecebimento_(c) {
  var out = [];
  (c.checklists || []).forEach(function (k) {
    var nm = String(k.name || '').trim();
    var comp = /COMPLEMENTO/i.test(nm);
    var tipo = /^PAGAS/i.test(nm) ? (/PARTICULAR/i.test(nm) ? 'PAGAS PARTICULAR' : (comp ? 'PAGAS COMPLEMENTO' : 'PAGAS')) : (/FORNECIMENTO/i.test(nm) ? (comp ? 'FORNECIMENTO COMPLEMENTO' : 'FORNECIMENTO') : '');
    if (!tipo) return;
    (k.checkItems || []).forEach(function (i) {
      var mk = rc_marcas_(i.name);
      out.push({ id: i.id, nome: i.name, base: mk.base, local: mk.local, retirada: mk.retirada, devolvida: mk.devolvida, exCodigo: mk.exCodigo, ok: i.state === 'complete', due: i.due || '', lista: tipo });
    });
  });
  return out;
}

/** Dias úteis de atraso entre a previsão e a chegada (negativo = chegou antes). */
function rc_atraso_(dueIso, chegada) {
  if (!dueIso) return null;
  var d0 = new Date(dueIso), a = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), 12);
  var b = new Date(chegada.getFullYear(), chegada.getMonth(), chegada.getDate(), 12);
  if (a.getTime() === b.getTime()) return 0;
  var sinal = b > a ? 1 : -1, n = 0, d = new Date(a.getTime()), guarda = 0;
  while (du_chave_(d) !== du_chave_(b) && guarda++ < 400) { d.setDate(d.getDate() + sinal); if (du_ehUtil_(d)) n++; }
  return sinal * n;
}

function rc_data_(s) {
  var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  var h = new Date();
  var d = m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : new Date(h.getFullYear(), h.getMonth(), h.getDate(), 12);
  if (d.getTime() > Date.now() + 864e5) d = new Date(h.getFullYear(), h.getMonth(), h.getDate(), 12);   // sem data futura
  return d;
}

/**
 * p = {shortLink, itens:[{id, data:'aaaa-mm-dd', obs}], anexos:[{fileId, ids:[idItem...]}], geral}
 */
/** Recebimento: em Toledo só compras/diretoria; nas filiais (ou card sem unidade) também o consultor (qualquer membro). */
function vdf_podeReceber_(me, card) {
  if (vdf_podeComprar_(me)) return true;
  var u = ev_unidade_(card);   // campo "Unidade"; etiqueta só em card antigo
  return !/TOLEDO/i.test(u || '');
}
function vdf_salvarRecebimento(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var ctx = vd_contexto_();
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (!vdf_podeReceber_(me, card)) return { ok: false, faltas: ['Este card está com a Unidade TOLEDO — em Toledo, o recebimento é registrado pelo setor de compras (ou pela diretoria); sua conta: ' + me.username + '. Se o carro é de outra unidade, corrija o campo Unidade do card (ou peça ao consultor) e tente de novo.'] };
  var todos = vdf_itensRecebimento_(card), porId = {};
  todos.forEach(function (i) { porId[i.id] = i; });
  var itens = rc_semRepetir_(p.itens).filter(function (x) { return porId[x.id]; });
  var anexos = (p.anexos || []).filter(function (a) { return a && a.fileId; });
  // 10/10/2026: local no estoque de peça já recebida, retirada (quem levou) e devolução ao fornecedor
  var locais = rc_semRepetir_(p.locais).filter(function (x) { return porId[x.id] && porId[x.id].ok; });
  var retiradas = rc_semRepetir_(p.retiradas).filter(function (x) { return porId[x.id] && porId[x.id].ok && !(porId[x.id].devolvida && /^PAGAS/.test(porId[x.id].lista)); });
  var devolucoes = rc_semRepetir_(p.devolucoes).filter(function (x) { return porId[x.id] && porId[x.id].ok; });
  // 23/12/2026: tela aberta antes de um colega devolver/cancelar — o que ele já tirou é avisado (antes era ignorado sem dizer nada)
  var fora = [], nFora = { chegada: 0, local: 0, retirada: 0, 'devolução': 0 };
  [['chegada', p.itens], ['local', p.locais], ['retirada', p.retiradas], ['devolução', p.devolucoes]].forEach(function (g) {
    rc_semRepetir_(g[1]).forEach(function (x) {
      var it = porId[x.id];
      if (!it) nFora[g[0]]++;
      else if (g[0] === 'devolução' && !it.ok && it.devolvida) fora.push(rc_falha_(g[0], it, { codigo: 404 }));
    });
  });
  Object.keys(nFora).forEach(function (k) { if (nFora[k]) fora.push(k + ' de ' + nFora[k] + ' peça(s)' + RC_JA_SAIU); });
  if (!itens.length && !anexos.length && !locais.length && !retiradas.length && !devolucoes.length && fora.length) return { ok: false, naoGravou: fora, faltas: [rc_nadaGravado_(fora)] };
  if (!itens.length && !anexos.length && !locais.length && !retiradas.length && !devolucoes.length) return { ok: false, faltas: ['Marque pelo menos uma peça que chegou (ou anexe a nota/foto).'] };
  var faltas = [];
  retiradas.forEach(function (x) { if (!String(x.quem || '').trim()) faltas.push(pv_curto_(porId[x.id].nome) + ': informe quem retirou a peça.'); });
  devolucoes.forEach(function (x) { if (!String(x.motivo || '').trim()) faltas.push(pv_curto_(porId[x.id].nome) + ': escreva o motivo da devolução ao fornecedor.'); });
  if (faltas.length) return { ok: false, faltas: faltas };

  var linhas = [], evs = [], feitos = 0, locaisNovos = [], naoGravou = fora;   // naoGravou: o que o Trello recusou (tela e comentário, 23/12/2026)
  // data futura: antes virava "hoje" sem aviso (10/10/2026) — agora é erro
  var dataFutura = itens.filter(function (x) { return x.data && new Date(x.data + 'T12:00:00').getTime() > Date.now() + 864e5; });
  if (dataFutura.length) return { ok: false, faltas: dataFutura.map(function (x) { return pv_curto_(porId[x.id].nome) + ': data da chegada no futuro (' + x.data + ') — confira.'; }) };
  // 17/10/2026: marcar como recebido em paralelo (39 peças = ~20 s uma a uma). 23/12/2026: antes do resto — a chegada que o Trello
  // recusa fica de fora e as outras seguem (antes dava erro com parte gravada e sem comentário)
  var marcar = itens.map(function (x) { return porId[x.id]; }).filter(function (it) { return !it.ok; }), semChegar = {};
  if (marcar.length) {
    try { vd_apiLote_(marcar.map(function (it) { return { caminho: '/cards/' + card.id + '/checkItem/' + it.id, opts: { method: 'put', payload: { state: 'complete' } } }; }), token); }
    catch (e) {
      console.log('chegada: ' + e);
      var agora = rc_itensAgora_(card.id, token);
      marcar.forEach(function (it) { if (!agora || !agora[it.id] || agora[it.id].state !== 'complete') { semChegar[it.id] = 1; naoGravou.push(rc_falha_('chegada', it, { naoSei: !agora, codigo: agora && !agora[it.id] ? 404 : 0 })); } });
    }
    marcar.forEach(function (it) { if (!semChegar[it.id]) { it.ok = true; feitos++; } });
    itens = itens.filter(function (x) { return !semChegar[x.id]; });
  }
  itens.forEach(function (x) {
    var it = porId[x.id], quando = rc_data_(x.data), obs = String(x.obs || '').replace(/\s*\n\s*/g, ' ').trim(), local = rc_normLocal_(x.local);
    var compraEmDev = !!it.devolvida && /^PAGAS/.test(it.lista);   // 12/11/2026: ↩️ em item de compra = devolução aberta (seguradora passou a fornecer) — fica
    if (local) { try { rc_gravarMarcas_(card.id, it, compraEmDev ? { local: local } : { local: local, devolvida: '' }, token); locaisNovos.push(local); } catch (e) { console.log('local: ' + e); naoGravou.push(rc_falha_('local', it, e)); local = ''; } }
    else if (it.devolvida && !compraEmDev) { try { rc_gravarMarcas_(card.id, it, { devolvida: '' }, token); } catch (e) {} }
    var atr = rc_atraso_(it.due, quando);
    var atrTxt = atr === null ? '' : (atr > 0 ? ' · **' + atr + ' d.u. de atraso**' : (atr < 0 ? ' · ' + (-atr) + ' d.u. antes' : ' · no prazo'));
    linhas.push('✔ ' + it.base.split(/\s+-\s+/)[0] + ' — ' + Utilities.formatDate(quando, 'America/Sao_Paulo', 'dd/MM') + atrTxt + (local ? ' · 📍 ' + local : '') + (obs ? ' · 📝 ' + obs : ''));
    var partes = it.base.split(/\s+-\s+/);
    var ehPg = /^PAGAS/.test(it.lista);
    evs.push({ peca: partes[0], particular: it.lista === 'PAGAS PARTICULAR', fornecedor: ehPg && partes.length >= 2 ? partes[1] : (/^FORNECIMENTO/.test(it.lista) ? 'SEGURADORA (FO)' : ''),
      valor: ehPg ? vd_valorNum_(((partes[2] || '').match(/[\d.]+(?:,\d{1,2})?/) || [''])[0]) : '',
      previsao: it.due || '', dias: atr === null ? '' : atr,
      detalhe: 'chegou ' + Utilities.formatDate(quando, 'America/Sao_Paulo', 'dd/MM/yyyy') + (atr === null ? '' : ' · atraso ' + atr + ' d.u.') + (local ? ' · local ' + local : '') + (obs ? ' · ' + obs : '') + ' · ' + it.lista });
  });
  // local de peça já recebida
  locais.forEach(function (x) {
    var it = porId[x.id], local = rc_normLocal_(x.local);
    if (!local || local === it.local) return;
    try { rc_gravarMarcas_(card.id, it, { local: local }, token); locaisNovos.push(local); linhas.push('📍 ' + it.base.split(/\s+-\s+/)[0] + ' → ' + local); } catch (e) { console.log('local: ' + e); naoGravou.push(rc_falha_('local', it, e)); }
  });
  // retirada: quem levou a peça (funileiro, unidade, montagem) e quando
  var evsRet = [];
  retiradas.forEach(function (x) {
    var it = porId[x.id], quem = vd_semAcento_(String(x.quem || '')).replace(/[^A-Z0-9 \-\/]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24), quando = rc_data_(x.data);
    var marca = quem + ' ' + Utilities.formatDate(quando, 'America/Sao_Paulo', 'dd/MM');
    try { rc_gravarMarcas_(card.id, it, { retirada: marca }, token); } catch (e) { console.log('retirada: ' + e); naoGravou.push(rc_falha_('retirada', it, e)); return; }
    var partes = it.base.split(/\s+-\s+/);
    linhas.push('✋ ' + partes[0] + ' — retirada por ' + quem + ' em ' + Utilities.formatDate(quando, 'America/Sao_Paulo', 'dd/MM'));
    evsRet.push({ peca: partes[0], particular: it.lista === 'PAGAS PARTICULAR', fornecedor: /^PAGAS/.test(it.lista) && partes.length >= 2 ? partes[1] : (/^FORNECIMENTO/.test(it.lista) ? 'SEGURADORA (FO)' : ''), detalhe: 'retirada por ' + quem + ' em ' + Utilities.formatDate(quando, 'America/Sao_Paulo', 'dd/MM/yyyy') + (it.local ? ' · estava em ' + it.local : '') + ' · ' + it.lista });
  });
  // devolução ao fornecedor: peça PAGAS sai do checklist (compra cancelada, precisa de compra nova); peça FO volta a pendente
  var evsDev = [], devPagas = 0, devFeitas = 0;
  devolucoes.forEach(function (x) {
    var it = porId[x.id], motivo = String(x.motivo || '').replace(/\s*\n\s*/g, ' ').trim(), reg = null;
    try {
      // 23/12/2026: sem o registro no DEVOLUÇÕES a devolução não segue (a compra saía do card e ninguém cobrava a NF)
      if (!(it.devolvida && /^PAGAS/.test(it.lista))) {   // 12/11/2026: compra já em devolução (aberta pelo robô) não ganha um 2º item no DEVOLUÇÕES
        // reenvio depois de "não deu para confirmar": o registro da 1ª tentativa ficou no card e serve para esta
        var idReg = rc_cache_('RC_DEVREG_' + it.id);
        reg = (idReg && rc_devolucoes_(card).filter(function (d) { return d.id === idReg && !d.completo; })[0]) ||
          rc_registrarDevolucao_(card, it, motivo, !/^PAGAS/.test(it.lista), token);   // 21/10/2026: checklist DEVOLUÇÕES
      }
      if (/^PAGAS/.test(it.lista)) { linhas.push(rc_cancelarCompra_(card, it, motivo, 'devolvida', token, me)); devPagas++; delete porId[x.id]; todos = todos.filter(function (i) { return i.id !== it.id; }); }
      else {
        rc_gravarMarcas_(card.id, it, { local: '', retirada: '', devolvida: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM') }, token, { state: 'incomplete' });
        it.ok = false;
        var partesD = it.base.split(/\s+-\s+/);
        linhas.push('↩️ ' + partesD[0] + ' — devolvida (fornecimento da seguradora): ' + motivo + ' · verificar prazo do item');
        evsDev.push({ peca: partesD[0], fornecedor: 'SEGURADORA (FO)', detalhe: 'DEVOLVIDA: ' + motivo + ' · ' + it.lista });
      }
      devFeitas++; rc_cache_('RC_DEVREG_' + it.id, '');
    } catch (e) {
      console.log('devolução: ' + e);
      // a peça não saiu: o registro que acabou de entrar sai também, para o reenvio não deixar dois (sem certeza, fica)
      if (reg && reg.id && !e.naoSei) { try { vd_api_('/cards/' + card.id + '/checkItem/' + reg.id, { method: 'delete' }, token); } catch (eR) { console.log('devolução/desfazer registro: ' + eR); e.naoSei = true; } }
      if (reg && reg.id) rc_cache_('RC_DEVREG_' + it.id, e.naoSei ? reg.id : '');
      // 31/12/2026: 404 ao criar o registro da devolução não quer dizer que a PEÇA saiu do card — confere antes de dizer isso
      if (e && e.codigo === 404 && !e.naoSei) { var agD = rc_itensAgora_(card.id, token); if (!agD) e.naoSei = true; else if (agD[it.id]) e = { codigo: 0 }; }
      naoGravou.push(rc_falha_('devolução', it, e));
    }
  });
  rc_guardarLocais_(locaisNovos);

  // anexos: nome diz a quais peças se referem
  // 23/12/2026 (revisão, 3º grupo): arquivo que não entrou é avisado na tela e no comentário (antes só ia para o log)
  var nAnexos = 0, falhasAnexo = [];
  var anexosCard = anexos.length ? ax_anexos_(card.id, token) : [], placaCard = ax_placa_(card);
  var foLista = []; try { foLista = fo_lista_(); } catch (e) {}
  anexos.forEach(function (a) {
    var entrou = false, f = null;
    try {
      f = vdf_arquivoTemp_(a.fileId);
      var refs = (a.ids || []).map(function (id) { return porId[id] ? String(porId[id].nome).split(/\s+-\s+/)[0] : ''; }).filter(String);
      // fornecedor das peças marcadas (sufixo " - FORNECEDOR" do item), para o nome do anexo
      var forns = [];
      (a.ids || []).forEach(function (id) {
        if (!porId[id]) return;
        var nm = String(porId[id].nome), fo = nm.slice(pv_baseFo_(nm, foLista).length).replace(/^\s+-\s+/, '').split(/\s+[-—]\s+/)[0].trim();
        if (fo && !/\d{4,}/.test(fo) && forns.indexOf(fo) < 0) forns.push(fo);
      });
      var ehNf = /pdf|xml/i.test(f.getMimeType() || '') || /\.(pdf|xml)$/i.test(f.getName());
      // nome padronizado (05/10/2026): "📦 NF 12345 · PLACA · MARAJO · dd/MM" / "📸 · PLACA · recebimento · dd/MM"
      // nota: padrão das rotinas de NF — "NF <EMITENTE> - <nº> - <dd-mm emissão>.pdf" (13/10/2026, Weslley); sem leitura, o antigo
      var nfR = null;
      if (ehNf) {
        try {
          var txtNf = /xml/i.test(f.getMimeType() || '') || /\.xml$/i.test(f.getName()) ? f.getBlob().getDataAsString()
            : (f.getSize() <= 8 * 1024 * 1024 ? vd_ocr_(f.getBlob(), f.getName()) : '');
          nfR = ax_dadosNf_(txtNf);
        } catch (e) { console.log('nota do recebimento: ' + e); }
      }
      var soFoNf = (a.ids || []).length && (a.ids || []).every(function (id) { return porId[id] && /^FORNECIMENTO/.test(porId[id].lista || ''); });
      if (nfR && !nfR.emitente && forns.length) nfR.emitente = ax_emitente20_(forns[0]);
      var nome = ehNf
        ? (nfR ? ax_nomeNfRotina_(nfR, soFoNf, null, /xml/i.test(f.getMimeType() || '') || /\.xml$/i.test(f.getName()) ? '.xml' : '.pdf') : ax_nome_(AX.NF, placaCard, [forns.join(', ') || refs.slice(0, 2).join(', ')]))
        : ax_nome_(AX.FOTO, placaCard, ['recebimento', forns.join(', ') || refs.slice(0, 2).join(', ')]);
      var at = rc_anexar_(card.id, f.getBlob(), nome, anexosCard, token);
      entrou = true; nAnexos++;   // daqui em diante o arquivo está no card: erro no nome ou na limpeza não é "não entrou"
      if (at && at.id) { nome = ax_batizar_(card.id, at.id, nome, anexosCard, token, { semVersao: !ehNf, nomeAtual: nome }); anexosCard.push({ id: at.id, name: nome, date: new Date().toISOString() }); }
      // 16/11/2026: a nota fica ligada às peças compradas marcadas em "refere-se a" (rc_nfPecas_)
      if (ehNf && at && at.id && vdf_nfPecaLigada_()) {
        try { var nvL = {}; (a.ids || []).forEach(function (id) { if (porId[id] && /^PAGAS/.test(porId[id].lista || '')) nvL[id] = { a: at.id, n: nfR ? nfR.numero : '', q: me.username, e: rc_nfEmitenteDoNome_(nome) }; }); if (Object.keys(nvL).length) rc_nfPecasGravar_(card.id, nvL); } catch (eL) { console.log('nota indicada (recebimento): ' + eL); }
      }
      f.setTrashed(true);
    } catch (e) { console.log('recebimento/anexo: ' + e); if (!entrou) falhasAnexo.push(rc_nomeArq_(a.nome, f)); }
  });
  // nada entrou (só arquivo, ou só local/devolução que o Trello recusou): recusa, e a tela fica como está para enviar de novo
  if (!linhas.length && !nAnexos && (falhasAnexo.length || naoGravou.length)) rc_comentarDuvida_(card, me, naoGravou, token, rc_txtFalhaAnexo_(falhasAnexo));
  if (!linhas.length && !nAnexos && (falhasAnexo.length || naoGravou.length)) return { ok: false, falhasAnexo: falhasAnexo, naoGravou: naoGravou, faltas: (naoGravou.length ? [rc_nadaGravado_(naoGravou)] : []).concat(falhasAnexo.length ? [rc_nadaEntrou_(falhasAnexo)] : []) };

  var pend = todos.filter(function (i) { return !i.ok; });
  var movido = '';
  // só fecha o card se ele estiver em FALTA CHEGAR (peça da oficina ainda em cotação/compra não fica para trás)
  try { movido = rc_reavaliarColuna_(card.id, token, me.username, { semCompra: devFeitas > 0 }); } catch (e) { console.log('recebimento/coluna: ' + e); }
  // 06/11/2026: ficou em ENCERRADO (ou chegou lá) sem ir para ENTREGUES — diz o que falta (nota da compra da oficina)
  var seguraRec = '';
  if (!pend.length && (movido === RC.LISTA_FIM || (!movido && vdf_nomeLista_(ctx, card.idList) === RC.LISTA_FIM))) {
    try { var libR = rc_liberarEncerrado_({ id: card.id, name: card.name, idList: ctx.listas[RC.LISTA_FIM] }, ctx, token, me.username, { comentar: true }); if (libR.movido) movido = libR.movido; else seguraRec = rc_textoSegura_(libR); } catch (e) {}
  }
  try {
    var geral = String(p.geral || '').trim();
    var soMarcas = !itens.length && !anexos.length;   // só local/retirada/devolução: título diferente
    var txt = (soMarcas ? '📦 **PEÇAS — local / devolução** — ' : '📦 **RECEBIMENTO** — ') + me.fullName + (movido ? ' → **' + movido + '**' : '') + '\n' + (linhas.length ? linhas.join('\n') : '_(só anexos)_') +
      (nAnexos ? '\n📎 ' + nAnexos + ' anexo(s)' : '') + rc_txtFalhaAnexo_(falhasAnexo) + rc_txtNaoGravou_(naoGravou) +
      (geral ? '\n📝 ' + geral : '') +
      (pend.length ? '\n⏳ Falta chegar: ' + pend.map(function (i) { return i.base.split(/\s+-\s+/)[0]; }).join(', ') :
        // 19/10/2026 (revisão): compra devolvida saiu do checklist — "tudo recebido" enganava; a peça precisa de compra nova
        (vd_ajustes1910_() && devPagas ? '\n🔁 Falta comprar de novo a peça devolvida.' : (todos.length ? '\n✅ Tudo recebido.' : ''))) +
      (seguraRec ? '\n⏳ O card fica em **' + RC.LISTA_FIM + '**: ' + seguraRec : '');
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: txt } }, token);
  } catch (e) {}
  try { if (evs.length || nAnexos || itens.length) ev_registrar_('RECEBIMENTO', card, me.username, evs.length ? evs : null, { detalhe: nAnexos ? nAnexos + ' anexo(s)' : '' }); } catch (e) {}
  try { if (evsRet.length) ev_registrar_('RETIRADA', card, me.username, evsRet, { detalhe: evsRet.length + ' peça(s)' }); } catch (e) {}
  try { if (evsDev.length) ev_registrar_('DEVOLUÇÃO FO', card, me.username, evsDev, { detalhe: evsDev.length + ' peça(s)' }); } catch (e) {}
  try { vd_redesenhar_(card.id, token); } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, n: feitos, anexos: nAnexos, falhasAnexo: falhasAnexo, naoGravou: naoGravou, faltam: pend.length, locais: locaisNovos.length, retiradas: evsRet.length, devolucoes: devFeitas, lista: movido || vdf_nomeLista_(ctx, card.idList) };
}

/** Peça da oficina cotada, fora do PAGAS, sem autorização nem 🚫: {alvo: coluna de quem decide, txt} ou null. A que foi deixada em
 *  "não autorizar" sai com o nome certo (31/12/2026: o comentário dizia "sem decisão" para peça que a diretoria já tinha recusado). */
function rc_semDecisao_(card) {
  if (vd_legado_(card.id)) return null;
  try {
    var anP = vd_analisar_(card.desc, card.name), autsP = vd_autorizacoesDaDescricao_(card.desc, anP.pecas), pagasP = vdf_itensPagas_(card);
    var semDec = (anP.pecas || []).filter(function (x) {
      var k = vd_chavePeca_(x);
      return k && !x.naoComprar && !autsP.some(function (a) { return a.chave === k; }) && !pagasP.some(function (n) { return vd_casaPaga_(n, k); });
    });
    if (!semDec.length) return null;
    var faltamP = [], rec = [];
    try { faltamP = vdf_coberturaCotacao_(card.desc, semDec).faltam || []; } catch (e) {}
    try { rec = vdf_autRecusadas_(card.id, vd_cotacoesDaDescricao_(card.desc, anP.pecas).cotacoes, autsP); } catch (e) {}
    var recP = semDec.filter(function (x) { return rec.indexOf(vd_chavePeca_(x)) >= 0; }), semP = semDec.filter(function (x) { return recP.indexOf(x) < 0; });
    var soPartP = semDec.every(function (x) { return vdf_pecaParticular_(x, card, anP); });
    return { alvo: faltamP.length ? VD.LISTA_COTACAO : (soPartP ? VDF_LISTA_FINALIZADA : VDF_LISTA_PENDENTE),
      txt: 'tudo que foi comprado chegou, mas ' + [semP.length ? semP.length + ' peça(s) ainda sem decisão: ' + semP.map(vd_nomePeca_).join('; ') + ' — ' + (faltamP.length ? 'falta cotação do comprador' : 'autorizar ou marcar 🚫 não comprar pela aba ✅ Autorizar') : '',
        recP.length ? recP.length + ' peça(s) não autorizada(s): ' + recP.map(vd_nomePeca_).join('; ') + ' — marcar 🚫 não comprar (ou autorizar) pela aba ✅ Autorizar' : ''].filter(String).join(' · ') };
  } catch (e) { console.log('coluna/sem decisão: ' + e); return null; }
}

/**
 * Coluna certa pelo estado dos checklists PAGAS e FORNECIMENTO (chamado depois de toda escrita neles):
 *  - tudo recebido e card em FALTA CHEGAR                      -> ENCERRADO COMPRAS/FORNEC.
 *  - item pendente e card em ENCERRADO / ENTREGUES              -> FALTA CHEGAR (complemento / FO nova)
 *  - card sem peça da oficina, só FO, ainda em EM COTAÇÃO      -> FALTA CHEGAR (não tem o que cotar)
 * Card em qualquer outra coluna não é mexido (peça ainda em cotação/autorização/compra).
 * Retorna o nome da coluna para onde foi ('' se ficou).
 */
function rc_reavaliarColuna_(cardOuId, token, usuario, opt) {
  var id = typeof cardOuId === 'string' ? cardOuId : cardOuId.id;
  opt = opt || {};
  var card = vd_api_('/cards/' + id, { query: { fields: 'name,desc,idList,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name,state' } });
  if (vdf_cardProtegido_(card.name)) return '';
  // item FO com o mesmo código de uma peça da oficina: sai do checklist (a oficina venceu) antes de avaliar a coluna (07/10/2026)
  try {
    var foFora = cp_foNaOficina_(card, token, usuario ? '@' + usuario : '');
    if (foFora.length) card = vd_api_('/cards/' + id, { query: { fields: 'name,desc,idList,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name,state' } });
  } catch (e) { console.log('FO na oficina: ' + e); }
  // 17/10/2026 (teste das cópias): sem a descrição completa (só a vitrine) a análise não vê peça nenhuma e o card ia para
  // ENCERRADO como "sem peça para a oficina comprar". Sem a completa, as regras que leem as peças não valem (próximo ciclo).
  var semCompleta = vd_ehVitrineSemCompleta_(card.desc);
  if (semCompleta) console.log('coluna: ' + card.shortLink + ' sem descrição completa — só a regra dos checklists vale');
  var ctx = vd_contexto_(), lista = vdf_nomeLista_(ctx, card.idList);
  var itens = vdf_itensRecebimento_(card), pend = itens.filter(function (i) { return !i.ok; });
  // 05/11/2026 (Weslley, BBQ3D35 Jeep: "não tem peças a autorizar e não consigo voltar para FALTA CHEGAR"; regra dele de 28/10,
  // RAM9I31: "abrir a pendência de devolução e pôr em FALTA CHEGAR"): devolução aberta (item DEVOLUÇÕES aguardando NF) é
  // pendência de chegada — segura o card em FALTA CHEGAR (não encerra) e, sem peça para comprar, leva para lá.
  var devAbertas = []; try { devAbertas = rc_devolucoes_(card).filter(function (d) { return !d.ok; }); } catch (e) {}
  var pendOuDev = pend.length + devAbertas.length, txtDev = devAbertas.length ? ' · ' + devAbertas.length + ' devolução(ões) aguardando NF' : '';
  var alvo = '', soFo = '';
  // compra cancelada / peça devolvida ao fornecedor (10/10/2026): peça autorizada sem item PAGAS -> volta para AUTORIZADO COMPRA
  // (só quando quem chamou acabou de cancelar/devolver — opt.semCompra — para não mexer em card antigo com PAGAS fora do padrão)
  var semCompra = false;
  if (opt.semCompra && !semCompleta && (lista === VDF_LISTA_CHEGAR || lista === RC.LISTA_FIM || lista === 'ENTREGUES') && ctx.listas[VDF_LISTA_AUTORIZADO] && !vd_legado_(card.id)) {
    try {
      var anC = vd_analisar_(card.desc, card.name), autsC = vd_autorizacoesDaDescricao_(card.desc, anC.pecas), pagasC = vdf_itensPagas_(card);
      var naoC = {}; (anC.pecas || []).forEach(function (p) { if (p.naoComprar) naoC[vd_chavePeca_(p)] = 1; });
      semCompra = autsC.some(function (a) { return !naoC[a.chave] && !pagasC.some(function (n) { return vd_casaItem_(n, a.chave); }); });
    } catch (e) { console.log('coluna/sem compra: ' + e); }
  }
  if (semCompra) alvo = VDF_LISTA_AUTORIZADO;
  else if ((lista === VDF_LISTA_CHEGAR || (lista === RC.LISTA_FIM && opt.reavaliar)) && itens.length && !pend.length && !devAbertas.length) {
    if (lista === VDF_LISTA_CHEGAR) alvo = RC.LISTA_FIM;
    // 27/10/2026 (Weslley, ATP5105 — "encerrado mas não está completo, tem coisa sem autorizar"): peça da oficina cotada que
    // ninguém autorizou nem marcou 🚫 não comprar é "sem decisão" — tudo comprado chegou, mas o card NÃO encerra: volta para
    // quem decide (PENDENTE AUTORIZAR / COTAÇÃO FINALIZADA; EM COTAÇÃO se faltar cotação).
    var sdF = semCompleta ? null : rc_semDecisao_(card);
    if (sdF) { alvo = sdF.alvo; soFo = sdF.txt; }
  }
  else if (lista === VDF_LISTA_AUTORIZADO && !semCompleta) {
    // toda peça autorizada já está no PAGAS (ex.: a não autorizada foi removida do pedido)
    var anA = vd_analisar_(card.desc, card.name), autsA = vd_autorizacoesDaDescricao_(card.desc, anA.pecas);
    var pagas = vdf_itensPagas_(card);
    if (autsA.length && autsA.every(function (a) { return pagas.some(function (n) { return vd_casaPaga_(n, a.chave); }); })) {
      alvo = VDF_LISTA_CHEGAR;
      // 31/12/2026: tudo comprado E recebido passava por FALTA CHEGAR ("esperar as peças chegarem") e só depois seguia
      if (itens.length && !pendOuDev) { var sdA = rc_semDecisao_(card); alvo = sdA ? sdA.alvo : RC.LISTA_FIM; soFo = sdA ? sdA.txt : ''; }
    }
  }
  else if ((lista === RC.LISTA_FIM || lista === 'ENTREGUES') && pend.length) alvo = VDF_LISTA_CHEGAR;
  else if (lista === RC.LISTA_FIM && devAbertas.length && !vd_legado_(card.id)) { alvo = VDF_LISTA_CHEGAR; soFo = devAbertas.length + ' devolução(ões) aguardando NF'; }
  // sem peça da oficina para comprar (só FO, ou tudo marcado 🚫 não comprar) em qualquer coluna antes da compra:
  // não tem o que cotar/autorizar -> FALTA CHEGAR (FO pendente) ou ENCERRADO (nada a receber). 05/10/2026 (QPG1B84)
  // 16/11/2026 (AXY2C69 Fiesta HDI: as 2 peças viraram 🚫 não comprar em 26/10, checklist FORNECIMENTO vazio, e o card ficou 3
  // semanas em FALTA CHEGAR sem nada para chegar): a mesma regra vale em FALTA CHEGAR quando não há item nenhum de checklist.
  var chegarVazio = lista === VDF_LISTA_CHEGAR && !itens.length && !devAbertas.length;
  if (!alvo && !semCompleta && ([VD.LISTA_COTACAO, VD.LISTA_FALTA, VDF_LISTA_FINALIZADA, VDF_LISTA_PENDENTE, VDF_LISTA_AUTORIZADO].indexOf(lista) >= 0 || chegarVazio) &&
      itens.every(function (i) { return /^FORNECIMENTO/.test(i.lista) || i.ok; }) && !vd_legado_(card.id)) {   // card antigo (sem descrição do formulário) não é mexido; PAGAS já recebido não impede (13/10/2026, BBG3844: tudo 🚫 e compras antigas ✔)
    var an = vd_analisar_(card.desc, card.name);
    // 17/11/2026 (Weslley: "continuo com problemas com cards que não têm peça, eles ficam presos" — SFE3C96 Pulse Zurich, 4 dias
    // em EM COTAÇÃO com 0 peça: orçamento do Cilia só de mão de obra importado pelo robô): card validado SEM peça nenhuma — bloco
    // PEÇAS com a linha "nenhuma peça…", sem falta de dado, sem item de checklist, sem 🚫 e sem fornecimento na descrição — não
    // tem o que cotar nem o que chegar: ENTREGUES, pela regra de 06/11. Se a descrição diz que há fornecimento e o checklist
    // não existe (AYZ5A19), o card NÃO é mexido: falta a peça da seguradora no checklist, é caso de conferir.
    var semNada = false;
    try {
      var blocoSN = vd_limpar_(vd_dividir_(card.desc).bloco);
      semNada = !an.pecas.length && !itens.length && !(an.naoComprar || []).length && !devAbertas.length && !(an.faltas || []).length &&
        /(^|\n)_?NENHUMA PE[ÇC]A/i.test(blocoSN) && !/FORNECIMENTO[^\n]*:\s*\**\s*[1-9]/i.test(blocoSN);
    } catch (eSN) { semNada = false; }
    // 17/11/2026 (Weslley, AYZ5A19 S10 · O.S. 2666: "esse vamos colocar em FALTA DADOS pra equipe ajustar"): a descrição diz
    // que há fornecimento da seguradora, mas não existe item nenhum de checklist (a peça se perdeu) — o card não tem o que
    // esperar em FALTA CHEGAR: volta para FALTA DADOS, onde o validador diz o que falta (vd_faltaFoSemItem_).
    var foSemItem = false;
    try { foSemItem = (chegarVazio || (lista === VD.LISTA_COTACAO && !itens.length && !devAbertas.length)) && !an.pecas.length && !(an.naoComprar || []).length && !!vd_foDeclarado_(card.desc); } catch (eFS) { foSemItem = false; }
    if (foSemItem) {
      alvo = VD.LISTA_FALTA;
      soFo = 'a descrição diz que há peça da seguradora, mas o checklist FORNECIMENTO está vazio — lançar a peça de novo pelo formulário (✏️ EDITAR/INCLUIR PEÇA)';
    } else
    if (semNada) {
      alvo = 'ENTREGUES';
      soFo = 'orçamento sem peça de troca nem fornecimento (só mão de obra) · nada a comprar nem a receber';
    } else
    if (!an.pecas.length && (itens.length || (an.naoComprar || []).length || devAbertas.length) && (!chegarVazio || (an.naoComprar || []).length)) {
      // 06/11/2026 (Weslley): "se não tiver peça a comprar nem a fornecer pode ir direto para ENTREGUES" — sem item nenhum de
      // checklist (nada comprado, nada da seguradora) e sem devolução, não passa por ENCERRADO
      alvo = pendOuDev ? VDF_LISTA_CHEGAR : (itens.length ? RC.LISTA_FIM : 'ENTREGUES');
      soFo = 'sem peça para a oficina comprar' + ((an.naoComprar || []).length ? ' (' + an.naoComprar.length + ' marcada(s) 🚫 não comprar)' : '') +
        (pend.length ? ' · ' + pend.length + ' peça(s) da seguradora para chegar' : (itens.length ? ' · fornecimento todo recebido' : ' · nada a fornecer nem a receber')) + txtDev;
    }
  }
  // toda peça da oficina JÁ COMPRADA (está no PAGAS) e o resto 🚫 não comprar, mas o card voltou para antes da compra
  // (ex.: orçamento complementar trouxe peça nova que a diretoria marcou não comprar — RAM9I31, 13/10/2026):
  // não tem o que cotar -> FALTA CHEGAR (falta receber) ou ENCERRADO (tudo recebido)
  if (!alvo && !semCompleta && [VD.LISTA_COTACAO, VD.LISTA_FALTA, VDF_LISTA_FINALIZADA, VDF_LISTA_PENDENTE, VDF_LISTA_AUTORIZADO].indexOf(lista) >= 0 &&
      itens.length && !vd_legado_(card.id)) {
    try {
      var anJ = vd_analisar_(card.desc, card.name), pagasJ = vdf_itensPagas_(card);
      if ((anJ.pecas || []).length && pagasJ.length && !(anJ.faltas || []).length &&
          anJ.pecas.every(function (p) { return pagasJ.some(function (n) { return vd_casaItem_(n, vd_chavePeca_(p)); }); })) {
        alvo = pendOuDev ? VDF_LISTA_CHEGAR : RC.LISTA_FIM;
        soFo = 'toda peça da oficina já comprada' + ((anJ.naoComprar || []).length ? ', ' + anJ.naoComprar.length + ' marcada(s) 🚫 não comprar' : '') +
          (pend.length ? ' · ' + pend.length + ' peça(s) para chegar' : ' · tudo recebido') + txtDev;
      }
    } catch (e) { console.log('coluna/já comprado: ' + e); }
  }
  /* 18/11/2026 (Weslley, ATV4G70 F350 · O.S. 2802, na conferência dos cards em cotação): o card voltou para EM COTAÇÃO em 16/11
   * (marcaram um item 🚫 como complemento) sem ter peça para cotar — 5 compradas e 1 já autorizada sem compra — e o robô
   * cobrava cotação atrasada do Compras. Nada para cotar e o que falta comprar já está autorizado → AUTORIZADO COMPRA. */
  if (!alvo && !semCompleta && [VD.LISTA_COTACAO, VD.LISTA_FALTA].indexOf(lista) >= 0 && !vd_legado_(card.id)) {
    try {
      var anA = vd_analisar_(card.desc, card.name), pagasA = vdf_itensPagas_(card);
      if ((anA.pecas || []).length && !(anA.faltas || []).length) {
        var autsA = vd_autorizacoesDaDescricao_(card.desc, anA.pecas);
        var faltaComprarA = anA.pecas.filter(function (p) { var k = vd_chavePeca_(p); return !pagasA.some(function (n) { return vd_casaItem_(n, k); }); });
        if (faltaComprarA.length && faltaComprarA.every(function (p) { var k = vd_chavePeca_(p); return autsA.some(function (x) { return x.chave === k; }); })) {
          alvo = VDF_LISTA_AUTORIZADO;
          soFo = 'nada para cotar: ' + faltaComprarA.length + ' peça(s) já autorizada(s) — verificar compra do item ' +
            faltaComprarA.slice(0, 6).map(function (p) { return vd_chavePeca_(p); }).join(', ') + (faltaComprarA.length > 6 ? ', …' : '');
        }
      }
    } catch (e) { console.log('coluna/autorizada sem compra: ' + e); }
  }
  /* 26/10/2026 (Weslley, AYT6699: "mudei para seguradora e continua em COTAÇÃO FINALIZADA, deveria ir para PENDENTE AUTORIZAR"):
   * quem paga mudou depois da cotação e ninguém autorizou ainda — COTAÇÃO FINALIZADA (só peça particular: o consultor autoriza)
   * ↔ PENDENTE AUTORIZAR (tem peça da seguradora: a diretoria autoriza), a mesma regra do "Enviar cotação". */
  // 24/11/2026: card com a etiqueta APROVAÇÃO DIRETORIA (consultor/comprador pediu a autorização da diretoria) fica em PENDENTE AUTORIZAR
  if (!alvo && !semCompleta && (lista === VDF_LISTA_FINALIZADA || lista === VDF_LISTA_PENDENTE) && !vd_legado_(card.id) && !(lista === VDF_LISTA_PENDENTE && vdf_naDiretoria_(card))) {
    try {
      var anT = vd_analisar_(card.desc, card.name);
      // 27/10/2026 (FOB8723): quem decide = peças que ainda esperam decisão (fora do PAGAS); se não sobrou nenhuma, todas.
      // A cobertura de cotação também é só delas (peça comprada antes da autorização não tem linha de cotação).
      var autsT = vd_autorizacoesDaDescricao_(card.desc, anT.pecas);
      var pendT = vdf_pecasAguardandoDecisao_(card, anT, autsT), baseT = pendT.length ? pendT : anT.pecas;
      // autorização "aberta" = autorizada e ainda não comprada (a diretoria já decidiu, espera a compra): aí não mexe
      var pagasT = vdf_itensPagas_(card), autAberta = autsT.some(function (a) { return !pagasT.some(function (n) { return vd_casaItem_(n, a.chave); }); });
      if ((anT.pecas || []).length && !autAberta && !vdf_coberturaCotacao_(card.desc, baseT).faltam.length) {
        var soPartT = baseT.every(function (x) { return vdf_pecaParticular_(x, card, anT); });
        var certaT = soPartT ? VDF_LISTA_FINALIZADA : VDF_LISTA_PENDENTE;
        if (certaT !== lista) { alvo = certaT; soFo = soPartT ? 'pedido particular: quem autoriza é o consultor' : 'tem peça da seguradora: quem autoriza é a diretoria'; }
      }
    } catch (e) { console.log('coluna/quem paga: ' + e); }
  }
  // 06/11/2026: card já em ENCERRADO sem outro destino — a nota da compra da oficina libera para ENTREGUES (rc_liberarEncerrado_)
  if (!alvo && lista === RC.LISTA_FIM && !opt.semLiberar) {
    try { return rc_liberarEncerrado_(card, ctx, token, usuario, { comentar: true }).movido; } catch (e) { console.log('coluna/liberar: ' + e); return ''; }
  }
  if (!alvo || !ctx.listas[alvo]) return '';
  var movido = vdf_moverPara_(card, ctx, alvo, token, usuario || 'robô');
  if (movido && (lista !== VDF_LISTA_CHEGAR || alvo !== RC.LISTA_FIM || opt.varredura)) {   // FALTA CHEGAR → ENCERRADO já tem o "✅ Tudo recebido" do recebimento (na varredura não há: comenta)
    try {
      vd_comentar_(card, '↪️ Card → **' + movido + '** (' + (semCompra ? 'peça autorizada sem compra — verificar compra do item' : soFo || (alvo === VDF_LISTA_CHEGAR ? (pend.length ? pend.length + ' peça(s) para chegar' + txtDev : (devAbertas.length ? devAbertas.length + ' devolução(ões) aguardando NF' : 'peça autorizada já comprada')) : 'tudo recebido')) + ').');
    } catch (e) {}
  }
  // 06/11/2026: chegou em ENCERRADO com a nota da compra já no card (anexada no mesmo recebimento) → segue para ENTREGUES
  if (movido === RC.LISTA_FIM && !opt.semLiberar) {
    try { card.idList = ctx.listas[RC.LISTA_FIM]; var lib = rc_liberarEncerrado_(card, ctx, token, usuario, { comentar: true }); if (lib.movido) movido = lib.movido; } catch (e) { console.log('coluna/liberar: ' + e); }
  }
  return movido;
}

/* ===================== ENCERRADO → ENTREGUES: a nota da compra da oficina libera (06/11/2026, Weslley) =====================
 * "Nos cards de compra encerrada apenas as notas de compra de oficina são obrigatórias para seguir para ENTREGUES; notas de
 * fornecimento não — ajuste a regra para os cards não ficarem represados ali."
 * Antes o card só saía de ENCERRADO quando TODAS as peças (inclusive as da seguradora) eram marcadas ✋ retiradas, ou por
 * tempo (15 dias, moverEncerrados_). Agora: tudo recebido · sem devolução aguardando NF · toda compra da oficina (checklist
 * PAGAS*) com nota fiscal anexada no card → ENTREGUES. Vale na hora (recebimento, retirada, NF de devolução) e numa varredura
 * da coluna a cada 10 min (nota anexada pela rotina de NF ou à mão no card). A retirada deixa de segurar o card. Nota de
 * fornecimento (NF FORNECIMENTO) não é exigida nem conta. A regra dos 15 dias (moverEncerrados_, Código.gs, 07h) passa pela
 * mesma régua desde 11/11/2026 (antes mandava sem nota para ENTREGUES e a varredura devolvia 10 min depois — vai-e-volta diário).
 * Nota ↔ compra: pelo nome do anexo (padrão das rotinas — "NF <EMITENTE> - nº - dd-mm", "📦 NF nº · PLACA · FORN · dd/MM",
 * "NF ML - vendedor - produto - dd-mm", "NFS-e nº - …"): uma palavra do emitente/fornecedor (3+ letras, fora das genéricas)
 * igual a uma palavra do fornecedor do item PAGAS ("CÓDIGO DESC - FORNECEDOR - R$ …") ou o código da peça no nome da nota;
 * "NF ML" cobre MERCADO LIVRE. Sem palavra em comum a nota não cobre a peça e o card espera (e a varredura tenta de novo). */
var RC_NF = {
  CADA_MIN: 10,
  GENERICAS: /^(NF|NFE|NFSE|DANFE|NOTA|FISCAL|LTDA|EPP|EIRELI|MEI|COMERCIO|COMERCIAL|INDUSTRIA|INDUSTRIAL|DISTRIBUIDORA|DISTRIBUICAO|AUTO|AUTOMOTIVA|AUTOMOTIVO|AUTOMOTIVOS|AUTOPECAS|AUTOPECA|PECAS|PECA|ACESSORIOS|ACESSORIO|IMPORTADORA|IMPORTACAO|IMPORT|VEICULOS|VEICULO|SERVICOS|SERVICO|CENTER|CENTRO|BRASIL|DOS|DAS|COM|PARA|RESUMO|PDF|XML|FORNECIMENTO|DEVOLUCAO|FILIAL|MATRIZ|GRUPO|CIA|THE|AND|NOVA|NOVO|SUL|NORTE|SAO|SANTA|SANTO)$/
};
/** Palavras úteis de um texto (sem acento, maiúsculas, 3+ letras, sem placa, número, data e palavras genéricas). */
function rc_nfPalavras_(s) {
  var t = vd_semAcento_(String(s || '')).toUpperCase().replace(/\.(PDF|XML|JPE?G|PNG)$/i, '');
  var out = [];
  if (/\bML\b/.test(t)) out.push('MERCADO', 'LIVRE');   // "NF ML - …" e fornecedor "ML" (card antigo) = MERCADO LIVRE
  t.replace(/\b[A-Z]{3}\d[A-Z0-9]\d{2}\b/g, ' ').split(/[^A-Z0-9]+/).forEach(function (w) {
    if (w.length < 3 || /^\d+$/.test(w) || RC_NF.GENERICAS.test(w) || out.indexOf(w) >= 0) return;
    out.push(w);
  });
  return out;
}
/** Fornecedor que é o estoque próprio (WEV ESTOQUE / ESTOQUE WEV / ESTOQUE): compra sem nota fiscal. */
// 19/11/2026 (Weslley, RNG0J11 Doblo · O.S. 2528: "sim, dispensar"): compra lançada só como "WEV" também é do estoque próprio.
var RC_NF_ESTOQUE = /^(WEV(\s+ESTOQUE)?|ESTOQUE\s+WEV|ESTOQUE)$/;
/* 23/12/2026 (Weslley, FRT3D94, TBC1J76, TBC6C99): compra SEM NOTA FISCAL. EDSON e EDSON HONDA nunca dão nota: a compra não entra na
 * régua. Os demais fornecedores só peça por peça, autorizada pela diretoria (vdf_compraSemNota) — fica em RC_NFP_<card> como
 * { idItem: {s: 1, q: quem, d: 'dd/MM/yyyy HH:mm'} }, no mesmo lugar da nota indicada; indicar uma nota depois desfaz a dispensa. */
var RC_SEM_NOTA_FORN = /^EDSON(\s+HONDA)?$/;
/** Parte do nome do item que é só valor/forma de pagamento ("R$ 5,00", "2X R$ 5,00", "BOLETO"): não é fornecedor. Texto já sem acento e em maiúsculas. */
var RC_SO_VALOR = /^(\d+\s*X\s*)?(R\$\s*)?[\d.,]*(\s*\d+\s*X)?(\s*(PIX|BOLETO|CARTAO|DINHEIRO))?$/;
/** O fornecedor do item nunca dá nota. Vale para "PEÇA - EDSON - R$ x" e para o item antigo escrito junto ("… usado edson/500,00"). */
function rc_fornSemNota_(base) {
  var t = vd_semAcento_(String(base || '').replace(/[–—]/g, ' - ')).toUpperCase().replace(/[()]/g, ' ').replace(/\bEDSON\s*\/\s*HONDA\b/g, 'EDSON HONDA').replace(/\s+/g, ' ').trim();
  var pt = t.split(/\s+-\s+/).map(function (p) { return p.replace(/\.$/, '').trim(); }).filter(function (p) { return p && !RC_SO_VALOR.test(p); });
  // fornecedor separado por " - ": é a última parte (ou a primeira, no card antigo "FORN - PEÇA"); "JOSE EDSON" e "IMPERIAL/EDSON" não são ele
  if (pt.length >= 2) return RC_SEM_NOTA_FORN.test(pt[pt.length - 1]) || (pt.length === 2 && RC_SEM_NOTA_FORN.test(pt[0]));
  return /[\s\/\-]EDSON(\s+HONDA)?\s*[\/\-]?\s*(R\$\s*)?[\d.,]*(\s*(PIX|BOLETO|CARTAO|DINHEIRO))?$/.test(pt[0] || '');
}
/** Anexo que é nota fiscal de compra da oficina (não de fornecimento nem de devolução). */
function rc_nfDeCompra_(a) {
  var n = String((a && a.name) || '');
  return !!(a && a.isUpload !== false) && ax_ehNota_(n) && !/FORNECIMENTO|DEVOLU/i.test(n);
}
/** 13/11/2026 (Weslley, serão de 12/11 + "era melhor conferir pelo conteúdo"): PDF que o Compras arrastou para o card com o
 *  nome que veio (a chave da NF-e, "DANFE - 23070", "IMPERIAL", "scan_….pdf") é CANDIDATO a nota — só passa a contar depois
 *  que o robô LÊ o arquivo, confirma que é nota fiscal e o batiza "NF <EMITENTE> - nº - dd-mm" (rc_lerNotasMao_). Fica de fora
 *  o que o sistema já nomeou (orçamento, FO, cotação, comprovante, foto), link, fornecimento e devolução. */
function rc_nfCandidata_(a) {
  if (!a || a.isUpload === false) return false;
  var n = String(a.name || ''), arq = String(a.fileName || String(a.url || '').split('/').pop() || '');
  if (ax_ehNota_(n) || /FORNECIMENTO|DEVOLU/i.test(n)) return false;
  if (/^(📄|🚚|💬|🛒|📸|📦|✏️|💰)/.test(n) || /^(https?:|ORC|ORÇ|Cilia\b|HDI\b)/i.test(n) || /\(antigo\)\s*$/i.test(n)) return false;
  return /\.pdf$/i.test(arq) || /\.pdf\b/i.test(n) || /pdf/i.test(a.mimeType || '');
}
/** Lê (até `max` por chamada, dentro do prazo) os PDFs candidatos do card ainda não lidos; o que for nota fiscal é batizado
 *  no padrão das rotinas e passa a valer na régua. Devolve quantos candidatos AINDA faltam ler (0 = tudo conferido).
 *  A leitura fica guardada (aba ANEXOS): candidato já lido que não era nota não é lido de novo e não conta. */
var RC_NF_LEITURAS = { max: 4, feitas: 0 };
/** 24/12/2026 (revisão): OCR/Drive fora do ar devolve {erro} e o PDF contava como "lido, não é nota" — card ENTREGUE voltava para
 *  ENCERRADO com a nota no card. Agora segura o card e tenta de novo; PDF que falha 10 vezes em 6 h é ilegível mesmo e para de segurar. */
function rc_nfErroConta_(idAnexo) {
  try { var c = CacheService.getScriptCache(), k = 'rc_nferr_' + idAnexo, n = +(c.get(k) || 0) + 1; c.put(k, String(n), 21600); return n <= 10; } catch (e) { return true; }
}
/* ============================ NOTA INDICADA POR PEÇA (16/11/2026) ============================
 * Weslley (16/11, 10h34): "o atendente tem que lançar a nota e indicar a peça que está baixando; o automático era só para
 * aquela vez". Até aqui o "refere-se a:" da aba Recebimento só dava nome ao arquivo — a ligação nota ↔ peça não ficava
 * guardada, e a régua conferia por fornecedor. Agora a ligação fica em RC_NFP_<card> = { idItemPAGAS: {a: idAnexo, n: nº, q: quem} }
 * e, com a regra ligada, cada compra da oficina só conta com nota quando tem uma nota INDICADA para ela (anexo ainda no card).
 * Liga: quadro TESTE, ou VD_NF_PECA=SIM no principal (com OK). Só vale para card em que TODAS as compras foram lançadas depois
 * de VD_NF_PECA_DESDE (data da virada): card com compra anterior segue a regra de antes — nada volta em massa. */
/* 16/11/2026 10h48 — Weslley: "1 o compras deve indicar, e precisa aparecer pra ele as notas que já estão anexadas · 2 pode ser":
 * ligado no principal (desligar: VD_NF_PECA=NAO + PU_CFG.NF_PECA: 'teste'). Virada: compras lançadas a partir de 16/11 12h00. */
function vdf_nfPecaLigada_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_NF_PECA', 'SIM') !== 'NAO'; } catch (e) { return false; } }
function rc_nfPecaDesde_() { try { var d = Date.parse(vd_prop_('VD_NF_PECA_DESDE', '2026-11-16T15:00:00Z')); return isNaN(d) ? 0 : d; } catch (e) { return 0; } }
function rc_nfPecas_(cardId) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('RC_NFP_' + cardId) || '{}') || {}; } catch (e) { return {}; } }
/** novos = { idItem: {a, n, q} | null (tira a ligação) } */
function rc_nfPecasGravar_(cardId, novos) {
  sg_secao_('RC_NFP_' + cardId, function () {
    var o = rc_nfPecas_(cardId);
    Object.keys(novos).forEach(function (k) { if (novos[k]) o[k] = novos[k]; else delete o[k]; });
    PropertiesService.getScriptProperties().setProperty('RC_NFP_' + cardId, JSON.stringify(o));
  });
}
function rc_nfNumeroDoNome_(nome) {
  var s = String(nome || ''), m = s.match(/\s-\s0*(\d{1,9})\s-\s\d{2}-\d{2}/); if (m) return m[1];
  var c = s.match(/(?:^|\D)(\d{44})(?:\D|$)/); return c ? String(+c[1].slice(25, 34)) : '';   // arquivo com a chave da NF-e no nome
}
/* 23/12/2026 (Weslley): a ligação nota ↔ peça ficava presa ao anexo — trocar o arquivo por outro da MESMA nota (nota crua pela
 * batizada, cópia repetida apagada) deixava a compra "sem nota" e o card voltava de coluna. O anexo ligado saiu do card e existe
 * UMA nota de compra com o mesmo número: a ligação vale para ela. Devolve uma cópia das ligações com o anexo certo. */
/** 23/12/2026 (AYI7B07, AOA0H08, BCK3G37): número e emitente de uma nota — do nome ou, se o nome não traz o número ("NF ML + resumo - …",
 *  "scan.pdf"), da leitura já guardada. Não lê o arquivo; sem leitura guardada, vem vazio. */
function rc_nfDadosNota_(a) {
  var n = rc_nfNumeroDoNome_(a.name), e = rc_nfEmitenteDoNome_(a.name);
  if (!n) try { var r = JSON.parse(vd_anxGet_(a.id) || 'null'); if (r && r.nf && +r.nf.numero) { n = String(+r.nf.numero); e = r.nf.emitente || ''; } } catch (x) {}
  return { n: n, e: e };
}
/** Ligação cujo anexo saiu do card (número conhecido, e nenhuma nota do card provou ser a mesma). */
function rc_nfQuebradas_(card, ligas) {
  var tem = {}; (card.attachments || []).forEach(function (a) { tem[a.id] = 1; });
  return Object.keys(ligas).filter(function (k) { return ligas[k] && ligas[k].a && !tem[ligas[k].a] && +ligas[k].n; });
}
/** Lê as notas sem número no nome quando há ligação quebrada: a nota trocada pode ser uma delas. Devolve quantas faltam ler. */
function rc_lerNotasTrocadas_(card, fim) {
  var faltam = 0;
  if (!rc_nfQuebradas_(card, rc_nfPecasCard_(card)).length) return 0;
  (card.attachments || []).forEach(function (a) {
    if (!rc_nfDeCompra_(a) || rc_nfNumeroDoNome_(a.name) || !a.url || !vd_anexoLegivel_(a) || vd_anxTem_(a.id)) return;
    if (RC_NF_LEITURAS.feitas >= RC_NF_LEITURAS.max || (fim && Date.now() > fim - 12 * 1000)) { faltam++; return; }
    RC_NF_LEITURAS.feitas++;
    try { var r = vd_lerAnexoTrello_(a, { nfCods: true }); if (!r || (r.erro && rc_nfErroConta_(a.id))) faltam++; } catch (e) { faltam++; console.log('nota trocada ' + card.shortLink + ': ' + e); }
  });
  return faltam;
}
function rc_nfPecasCard_(card) {
  var o = rc_nfPecas_(card.id), out = {}, tem = {}, porNum = {}, base = {};
  var chE = function (e) { return rc_nfPalavras_(e).sort().join(' ') || String(e || ''); };   // "IMPERIAL" = "IMPERIAL COM DE PECAS LTDA"
  var quebrou = rc_nfQuebradas_(card, o).length > 0;   // só então vale a pena abrir a leitura guardada das notas
  (card.attachments || []).forEach(function (a) {
    tem[a.id] = 1; if (!quebrou || !rc_nfDeCompra_(a) || /^\s*NFS-?e\b/i.test(String(a.name || ''))) return;
    var d = rc_nfDadosNota_(a); if (d.n) (porNum[d.n] = porNum[d.n] || []).push({ id: a.id, e: chE(d.e) });
  });
  (card.checklists || []).forEach(function (k) { (k.checkItems || []).forEach(function (i) { base[i.id] = String(i.name || ''); }); });
  Object.keys(o).forEach(function (k) {
    var l = o[k]; if (!l) return; var c = {}; Object.keys(l).forEach(function (x) { c[x] = l[x]; });
    if (c.a && !tem[c.a] && +c.n) {
      // só a nota do MESMO emitente (guardado na ligação); ligação antiga, sem emitente: TODAS as palavras do fornecedor da peça.
      // Mesmo número de emitentes diferentes, ou emitente que não bate: não adivinha, a compra volta a pedir a nota
      var cand = porNum[String(+c.n)] || [], emit = {}; cand.forEach(function (g) { emit[g.e] = 1; });
      var pt = vd_semAcento_(String(base[k] || '')).toUpperCase().split(/\s*·\s*/)[0].split(/\s+-\s+/).filter(function (p) { return !RC_SO_VALOR.test(p.trim()); }), ref = pt.length >= 2 ? rc_nfPalavras_(pt[pt.length - 1]) : [];
      if (cand.length && Object.keys(emit).length === 1 && (c.e ? chE(c.e) === cand[0].e : ref.length && ref.every(function (w) { return cand[0].e.split(' ').indexOf(w) >= 0; }))) c.a = cand[0].id;
    }
    out[k] = c;
  });
  return out;
}
/** Emitente no nome da nota ("NF IMPERIAL - 123 - 20-12.pdf" → "IMPERIAL"); '' quando o nome não segue o padrão. */
function rc_nfEmitenteDoNome_(nome) {
  var m = vd_semAcento_(String(nome || '')).toUpperCase().match(/^\s*NF\s+(.+?)\s+-\s+0*\d{1,9}\s+-\s+\d{2}-\d{2}/); return m ? m[1].replace(/\s+/g, ' ').trim() : '';
}
/** O anexo "de" foi trocado pelo "para" (mesmo arquivo): as peças ligadas acompanham. */
function rc_nfTrocarAnexo_(cardId, de, para) {
  var o = rc_nfPecas_(cardId), nv = {}; Object.keys(o).forEach(function (k) { if (o[k] && o[k].a === de) nv[k] = { a: para, n: o[k].n, q: o[k].q, e: o[k].e || '' }; });
  if (Object.keys(nv).length) rc_nfPecasGravar_(cardId, nv);
}
/**
 * Compra da oficina autorizada SEM NOTA (só diretoria), ou volta a exigir a nota. p = {shortLink, id: idItemPAGAS, tirar: bool}
 */
function vdf_compraSemNota(token, p) {
  var me = vdf_usuario_(token); p = vdf_entrada_(p);
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,isUpload,fileName,url,mimeType,bytes,date' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (!vdf_ehAutorizador_(me)) return { ok: false, faltas: ['Só a diretoria autoriza uma compra sem nota.'] };
  var it = vdf_itensRecebimento_(card).filter(function (i) { return i.id === String(p.id || '') && /^PAGAS/.test(i.lista); })[0];
  if (!it) return { ok: false, recarregar: true, faltas: ['Esta compra não está mais no card. Nada foi alterado.'] };
  var antes = rc_nfPecas_(card.id)[it.id], l = rc_nfPecasCard_(card)[it.id], tirar = !!p.tirar, tem = {}; (card.attachments || []).forEach(function (a) { tem[a.id] = 1; });
  var mudou = !!(tirar && l && l.a);   // a tela ainda mostrava "sem nota", mas alguém já indicou a nota
  if (!mudou && (tirar ? !(l && l.s) : !!(l && l.s))) return { ok: true, nada: true };
  var jaTem = !tirar && l && l.a && tem[l.a];
  if (!jaTem && !mudou) sg_secao_('RC_NFP_' + card.id, function () {
    var o = rc_nfPecas_(card.id), x = o[it.id];   // relê aqui dentro: outra pessoa pode ter indicado a nota neste instante
    if (!tirar && x && x.a && (tem[x.a] || x.a !== (antes || {}).a)) { jaTem = true; return; }
    if (tirar && !(x && x.s)) { mudou = true; return; }   // alguém indicou a nota agora: não apaga a dela
    if (tirar) delete o[it.id]; else o[it.id] = { s: 1, q: me.username, d: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') };
    PropertiesService.getScriptProperties().setProperty('RC_NFP_' + card.id, JSON.stringify(o));
  });
  if (mudou) return { ok: false, recarregar: true, faltas: ['Outra pessoa acabou de mudar a nota desta compra. Nada foi alterado.'] };
  if (jaTem) return { ok: false, recarregar: true, faltas: ['Esta compra já tem nota indicada. Nada foi alterado.'] };
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: (tirar ? '🧾 **VOLTA A EXIGIR NOTA** — ' : '🧾 **COMPRA AUTORIZADA SEM NOTA** — ') + me.fullName + ' (' + me.username + ')\n- ' + it.base } }, token);
  } catch (e) { console.log('compra sem nota/comentário: ' + e); }
  try { ev_registrar_('RECEBIMENTO', card, me.username, [{ peca: String(it.base).split(/\s+-\s+/)[0], detalhe: tirar ? 'volta a exigir nota' : 'compra autorizada sem nota' }], { detalhe: 'compra sem nota' }); } catch (e) {}
  var movido = ''; try { movido = rc_reavaliarColuna_(card.id, token, me.username, { reavaliar: true }); } catch (e) { console.log('compra sem nota/coluna: ' + e); }
  return { ok: true, movido: movido };
}
/**
 * Indica a quais peças compradas uma nota QUE JÁ ESTÁ NO CARD se refere (sem subir o arquivo de novo).
 * p = {shortLink, idAnexo, ids:[idItemPAGAS...]} — as peças marcadas ficam ligadas à nota; as que estavam ligadas a ela e
 * saíram da lista perdem a ligação. vistas (opcional, 31/12/2026): peças que a tela sabia estar nesta nota; só elas podem ser soltas,
 * para a tela desatualizada não apagar a peça que um colega acabou de ligar. Sem o campo, vale a lista completa.
 */
function vdf_indicarNota(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_nfPecaLigada_()) return { ok: false, faltas: ['Esta opção ainda não está ligada neste quadro.'] };
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,isUpload,fileName,url,mimeType,bytes,date' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (!vdf_podeReceber_(me, card)) return { ok: false, faltas: ['Em Toledo, a nota é lançada pelo setor de compras (ou pela diretoria) — sua conta: ' + me.username + '.'] };
  var at = (card.attachments || []).filter(function (a) { return a.id === p.idAnexo; })[0];
  if (!at || at.isUpload === false) return { ok: false, faltas: ['Não achei esta nota no card. Feche e abra o card de novo.'] };
  if (!(rc_nfDeCompra_(at) || rc_nfCandidata_(at))) return { ok: false, faltas: ['Este anexo não é nota fiscal de compra da oficina.'] };
  var pagas = vdf_itensRecebimento_(card).filter(function (i) { return /^PAGAS/.test(i.lista); });
  var ids = (p.ids || []).map(String), liga = rc_nfPecasCard_(card), nv = {}, entrou = [], saiu = [];
  var dadosNf = rc_nfDadosNota_(at), vistas = Array.isArray(p.vistas) ? p.vistas.map(String) : null;
  pagas.forEach(function (i) {
    var sel = ids.indexOf(i.id) >= 0, ja = liga[i.id] && liga[i.id].a === at.id, nomeP = String(i.base || i.nome).split(/\s+-\s+/)[0];
    if (sel && !ja) { nv[i.id] = { a: at.id, n: dadosNf.n, q: me.username, e: dadosNf.e }; entrou.push(nomeP + (liga[i.id] && liga[i.id].s ? ' (estava autorizada sem nota)' : '')); }
    else if (!sel && ja && (!vistas || vistas.indexOf(i.id) >= 0)) { nv[i.id] = null; saiu.push(nomeP); }
  });
  if (!entrou.length && !saiu.length) return { ok: true, nada: true, n: 0 };
  rc_nfPecasGravar_(card.id, nv);
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🧾 **NOTA INDICADA** — ' + me.fullName + ' (' + me.username + '): «' + at.name + '»' +
      (entrou.length ? '\n✔ É a nota de: ' + entrou.join('; ') : '') + (saiu.length ? '\n✖ Deixou de ser a nota de: ' + saiu.join('; ') : '') } }, token);
  } catch (e) { console.log('nota indicada/comentário: ' + e); }
  try { ev_registrar_('RECEBIMENTO', card, me.username, entrou.concat(saiu).map(function (n) { return { peca: n, detalhe: 'nota indicada' }; }), { detalhe: 'nota indicada: ' + at.name }); } catch (e) {}
  var movido = ''; try { movido = rc_reavaliarColuna_(card.id, token, me.username, { reavaliar: true }); } catch (e) { console.log('nota indicada/coluna: ' + e); }
  return { ok: true, n: entrou.length, tirou: saiu.length, movido: movido };
}
/** 16/11/2026 (régua por peça): códigos lidos de uma nota já guardada no cache de leitura; null = conteúdo não lido. */
function rc_nfCodsCache_(idAnexo) {
  try { var v = vd_anxGet_(idAnexo); if (!v) return null; var r = JSON.parse(v); return r && r.nf && Array.isArray(r.nf.cods) ? r.nf.cods : null; } catch (e) { return null; }
}
/** Lê (com o mesmo limite por varredura das notas anexadas à mão) as notas de compra do card que ainda não têm os códigos
 * guardados — só em card com 2+ compras com código, que é onde a conferência por peça muda alguma coisa. */
function rc_lerCodsNotas_(card, fim) {
  try {
    var comCod = vdf_itensRecebimento_(card).filter(function (i) { return /^PAGAS/.test(i.lista) && /\d/.test(String(i.base || '').split(/\s+/)[0]); }).length;
    if (comCod < 1) return;   // 19/11/2026: com 1 compra com código o conteúdo da nota também decide (baixa pelo código)
    (card.attachments || []).filter(function (a) { return rc_nfDeCompra_(a) && a.url && vd_anexoLegivel_(a) && !rc_nfCodsCache_(a.id); }).forEach(function (a) {
      if (RC_NF_LEITURAS.feitas >= RC_NF_LEITURAS.max || (fim && Date.now() > fim - 12 * 1000)) return;
      RC_NF_LEITURAS.feitas++;
      try { vd_lerAnexoTrello_(a, { nfCods: true }); } catch (e) { console.log('códigos da nota ' + card.shortLink + ': ' + e); }
    });
  } catch (e) { console.log('códigos das notas: ' + e); }
}
function rc_lerNotasMao_(card, fim) {
  var cand = (card.attachments || []).filter(function (a) { return rc_nfCandidata_(a) && a.url && vd_anexoLegivel_(a); });
  var faltam = 0;
  cand.forEach(function (a) {
    var jaLido = vd_anxTem_(a.id);
    if (!jaLido && (RC_NF_LEITURAS.feitas >= RC_NF_LEITURAS.max || (fim && Date.now() > fim - 12 * 1000))) { faltam++; return; }
    try {
      if (!jaLido) RC_NF_LEITURAS.feitas++;
      var r = vd_lerAnexoTrello_(a);
      if (!r) { if (!jaLido) faltam++; return; }   // o Trello não entregou o arquivo: tenta na próxima varredura
      if (r.erro) { if (rc_nfErroConta_(a.id)) faltam++; return; }   // 24/12/2026: leitor fora do ar não é "não é nota"
      if (!r.nf || r.orcamento) return;   // lido e não é nota fiscal: não conta
      var nm = ax_nomeNfRotina_(r.nf, ax_nfDeFornecimento_(card, r.nf.emitente), a.date), de = a.name;
      if (nm !== a.name && ax_renomear_(card.id, a.id, nm, null)) { try { ax_madRegistrar_(card.id, a.id, de, nm); } catch (e) {} a.name = nm; }
    } catch (e) { console.log('ler nota anexada à mão ' + card.shortLink + ': ' + e); if (!jaLido) faltam++; }
  });
  return faltam;
}
/** Compras da oficina (PAGAS*) × notas no card, por FORNECEDOR: {pagas, fornecedores, cobertos:[forn], faltam:[forn], notas}
 *  1º pela palavra em comum (nome da nota × fornecedor do item / código da peça); 2º por contagem: o apelido do checklist
 *  muitas vezes não é a razão social da nota (HYUNDAI CASCAVEL × VETOR AUTOMOVEIS; FIAT JEEP CASCAVEL × FIPAL), então
 *  fornecedor sem palavra em comum fica coberto se sobrar nota não usada por outro fornecedor (uma nota por fornecedor). */
/** true quando a e b diferem em no máximo uma letra (troca, sobra ou falta) — erro de digitação no nome do fornecedor. */
function rc_umaLetra_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 8) return false;
  var i = 0; while (i < a.length && i < b.length && a.charAt(i) === b.charAt(i)) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
function rc_notasOficina_(card) {
  var pagas = vdf_itensRecebimento_(card).filter(function (i) { return /^PAGAS/.test(i.lista); });
  // NFS-e (serviço) só cobre fornecedor com palavra em comum — não entra na contagem (06/11/2026: NRQ8F23 saiu com a NFS-e da
  // AUTOX cobrindo a compra da DIPAUTO)
  // 18/11/2026 (Weslley, TBD4H07 Saveiro: "tá aparecendo muita coisa" antes de ENTREGUES — o card foi e voltou 3 vezes no dia):
  // o Compras subia de novo as MESMAS duas notas; enquanto a cópia estava no card ela contava como "nota sobrando" e liberava
  // o card; o robô apagava a cópia (anexo repetido) e a varredura devolvia o card para ENCERRADO. Anexo com o mesmo nome e o
  // mesmo tamanho de outro conta UMA vez.
  var vistasNf = {};
  var notas = (card.attachments || []).filter(rc_nfDeCompra_).filter(function (a) {
    var k = vd_semAcento_(String(a.name || '')).toUpperCase().replace(/\s+/g, ' ').replace(/\s+V\d+$/, '').trim() + '|' + (a.bytes || '');
    if (vistasNf[k]) return false; vistasNf[k] = 1; return true;
  }).map(function (a) { return { id: a.id, nome: a.name, pal: rc_nfPalavras_(a.name), usada: false, servico: /^NFS-?e\b/i.test(String(a.name || '')) }; });
  var forns = [], porForn = {}, doEstoque = 0, semNotaAut = 0, comprasNf = [], ligaP = {};
  try { ligaP = rc_nfPecasCard_(card); } catch (e) {}
  // cadastro de fornecedores (nome/apelidos): decide qual parte do item é o fornecedor — padrão novo "CÓDIGO DESC - FORN - R$",
  // card antigo "FORN - DESC - R$valor" (FIAT FIPAL - LANTERNA TRAS LD - R$655; ML - RADAR DIANT USADO - R$925)
  var cad = {}, lista = []; try { lista = fo_lista_(); lista.forEach(function (f) { cad[fo_norm_(f.nome)] = 1; (f.apelidos || []).forEach(function (a) { cad[fo_norm_(a)] = 1; }); }); } catch (e) {}
  // palavras da razão social do cadastro (coluna Cadastro): "SULPAR" ↔ "SGA VEICULOS E PECAS", "VETOR AUTOMOVEIS = HYUNDAI CASCAVEL" —
  // entra como chave do fornecedor o cadastro cujo nome/apelido é o fornecedor do item, ou cujo texto contém todas as palavras dele
  var palavrasCadastro = function (forn) {
    var nf = fo_norm_(forn), pal = rc_nfPalavras_(forn), out = [];
    if (!nf) return out;
    lista.forEach(function (f) {
      var txt = fo_norm_(f.nome) + ' | ' + (f.apelidos || []).map(fo_norm_).join(' | ') + ' | ' + fo_norm_(f.cadastro || '');
      var bate = fo_norm_(f.nome) === nf || (f.apelidos || []).some(function (a) { return fo_norm_(a) === nf; }) ||
        (pal.length && pal.every(function (w) { return (' ' + txt + ' ').indexOf(' ' + w + ' ') >= 0; })) ||
        // 18/11/2026 (TBD4H07): "VW CAS" no item × "VW CASCAVEL" no cadastro — nome abreviado no checklist. Com 2+ palavras, vale
        // a palavra inteira ou o COMEÇO de uma palavra do nome/apelido do cadastro (mín. 3 letras), todas no mesmo nome.
        (nf.split(/\s+/).length >= 2 && [f.nome].concat(f.apelidos || []).some(function (nm) {
          var ws = fo_norm_(nm).split(/\s+/);
          return nf.split(/\s+/).every(function (w) { return ws.some(function (x) { return x === w || (w.length >= 3 && x.indexOf(w) === 0); }); });
        }));
      if (bate) rc_nfPalavras_(f.nome + ' ' + (f.apelidos || []).join(' ') + ' ' + (f.cadastro || '')).forEach(function (w) { if (out.indexOf(w) < 0) out.push(w); });
    });
    return out;
  };
  pagas.forEach(function (i) {
    var pt = i.base.split(/\s+-\s+/), codigo = vd_semAcento_(String(pt[0] || '')).toUpperCase().split(/\s+/)[0];
    var iForn = pt.length >= 2 ? (cad[fo_norm_(pt[1])] ? 1 : (cad[fo_norm_(pt[0])] ? 0 : 1)) : -1;
    // 16/11/2026 (BBE0G95 Peugeot 208, item antigo "RETROVISOR DIR ML MATRIZ US - 450,00"): a parte escolhida era o VALOR — o robô
    // cobrava nota do "fornecedor 450,00" para sempre. Valor não é fornecedor: o item vale pelas palavras dele (como o item sem " - ").
    if (iForn >= 0 && /^[R$\s\d.,]+$/.test(pt[iForn])) iForn = -1;
    var forn = iForn >= 0 ? vd_semAcento_(pt[iForn]).toUpperCase().replace(/\s+/g, ' ').trim() : '(sem fornecedor)';
    // 13/11/2026 (Weslley: "WEV ESTOQUE pode dispensar a nota"): peça do estoque próprio não tem nota fiscal de compra —
    // não entra na régua (SWQ0F73, DPJ2D42, RHH0C51, BAI8D21 ficavam presos em ENCERRADO por causa dela)
    if (RC_NF_ESTOQUE.test(forn)) { doEstoque++; return; }
    if (rc_fornSemNota_(i.base) || (ligaP[i.id] && ligaP[i.id].s)) { semNotaAut++; return; }   // 23/12/2026: compra sem nota
    // 19/11/2026 (AZV7F58 Clio · O.S. 2363: "coloquei todas as notas… mas não saiu do encerrado"): duas compras no mesmo fornecedor,
    // uma digitada "GAUCHO FOZ" e a outra "CAUCHO FOZ" — contavam como dois fornecedores e faltava sempre uma nota.
    // Nome com 8+ letras que difere de outro do card em UMA letra (trocada, a mais ou a menos) é o mesmo fornecedor.
    if (iForn >= 0 && !porForn[forn] && forn.length >= 8) { var igual = forns.filter(function (g) { return rc_umaLetra_(g, forn); })[0]; if (igual) forn = igual; }
    comprasNf.push({ id: i.id, forn: forn, peca: String(pt[0] || '').trim() });
    if (!porForn[forn]) { porForn[forn] = { chaves: iForn >= 0 ? rc_nfPalavras_(pt[iForn]).concat(palavrasCadastro(pt[iForn])) : [], cods: [], n: 0 }; forns.push(forn); }
    porForn[forn].n++;
    var codN = codigo.replace(/[^A-Z0-9]/g, '');
    if (iForn > 0 && codN.length >= 6 && /\d/.test(codN) && porForn[forn].cods.indexOf(codN) < 0) porForn[forn].cods.push(codN);
    if (iForn < 0) rc_nfPalavras_(i.base).forEach(function (w) { if (porForn[forn].chaves.indexOf(w) < 0) porForn[forn].chaves.push(w); });
    if (iForn !== 0 && codigo && codigo.length >= 4 && /\d/.test(codigo) && porForn[forn].chaves.indexOf(codigo) < 0) porForn[forn].chaves.push(codigo);
  });
  // 16/11/2026 (nota indicada por peça): regra ligada e todas as compras do card posteriores à virada — cada compra precisa de
  // uma nota indicada para ela (aba 📦 Recebimento → Nota fiscal → "refere-se a"), com o anexo ainda no card. Nada de palavra/contagem.
  try {
    if (vdf_nfPecaLigada_() && comprasNf.length && comprasNf.every(function (c) { return cp_idEpoca_(c.id) * 1000 >= rc_nfPecaDesde_(); })) {
      var temAx = {}; (card.attachments || []).forEach(function (a) { temAx[a.id] = 1; });
      var semInd = comprasNf.filter(function (c) { return !(ligaP[c.id] && temAx[ligaP[c.id].a]); });
      return { porPeca: true, pagas: pagas.length - doEstoque - semNotaAut, estoque: doEstoque, semNota: semNotaAut, fornecedores: forns.length, cobertos: [], faltam: semInd.map(function (c) { return c.forn + ' — ' + c.peca; }), faltamN: semInd.length, notas: notas.length };
    }
  } catch (e) { console.log('nota indicada por peça: ' + e); }
  /* 28/12/2026 (Weslley, BBV4D31 Ranger: as 5 compras com nota indicada e o card preso em ENCERRADO): card com compra anterior à
   * virada ignorava a indicação — o farol está na nota da CAUNETO com outro código. A compra COM nota indicada (anexo ainda no card)
   * conta com nota em qualquer data; a que não tem indicação segue a regra por fornecedor, abaixo. */
  var notaLigada = {}, semLiga = {};   // semLiga: fornecedor → códigos das compras sem nota indicada
  if (vdf_nfPecaLigada_()) {
    var noCard = {}; (card.attachments || []).forEach(function (a) { noCard[a.id] = 1; });
    comprasNf.forEach(function (c) { if (ligaP[c.id] && noCard[ligaP[c.id].a]) { c.ligada = true; notaLigada[ligaP[c.id].a] = 1; } });
  }
  comprasNf.forEach(function (c) { if (!c.ligada) (semLiga[c.forn] = semLiga[c.forn] || []).push(vd_semAcento_(c.peca).toUpperCase().split(/\s+/)[0].replace(/[^A-Z0-9]/g, '')); });
  var cobertos = [], faltam = [];
  forns.forEach(function (f) {
    var ch = porForn[f].chaves, n = null;
    for (var k = 0; k < notas.length && !n; k++) if (notas[k].pal.some(function (w) { return ch.indexOf(w) >= 0; })) n = notas[k];
    if (n) { n.usada = true; cobertos.push(f); } else faltam.push(f);
  });
  /* 19/11/2026 (Weslley: "ler o conteúdo das notas e dar a baixa fiscal no que for possível"): fornecedor sem nota PELO NOME
   * (nome digitado errado no item — "IMPEIRAL", "MAHEMAR" —, razão social fora do cadastro) fica coberto quando TODAS as peças
   * dele têm código e todos esses códigos estão dentro de alguma nota do card (conteúdo lido, nf.cods). */
  try {
    var lidas = notas.map(function (n) { return { n: n, cods: rc_nfCodsCache_(n.id) || [] }; }).filter(function (x) { return x.cods.length; });
    if (lidas.length && faltam.length) {
      // a nota que traz o código (código genérico tipo 0000001 não prova nada); ela passa a contar como usada
      var notaDo = function (k) {
        if (/^0*\d{0,3}$/.test(k)) return null;
        var x = lidas.filter(function (l) { return l.cods.some(function (c) { return c === k || (c.length > k.length && c.indexOf(k) >= 0); }); })[0];
        return x ? x.n : null;
      };
      faltam = faltam.filter(function (f) {
        var pf = porForn[f];
        if (!pf.cods.length || pf.cods.length !== pf.n) return true;
        var ns = pf.cods.map(notaDo);
        if (ns.some(function (n) { return !n; })) return true;
        ns.forEach(function (n) { n.usada = true; });
        cobertos.push(f); return false;
      });
    }
  } catch (e) { console.log('régua pelo conteúdo: ' + e); }
  // nota sobrando: duas notas do mesmo emitente (SGA 100175 e SGA 101802) contam uma só — não cobrem dois fornecedores diferentes
  var contaLivres = function () {
    var emitentes = {};
    // 16/11/2026 (BBE0G95): nota do Mercado Livre sobrando ("NF ML - …") é de compra do ML — não cobre outro fornecedor sem nota (DIPAUTO)
    notas.filter(function (n) { return !n.usada && !n.servico && n.pal.indexOf('MERCADO') < 0; }).forEach(function (n) { emitentes[n.pal.slice(0, 2).join(' ') || n.nome] = 1; });
    return Object.keys(emitentes).length;
  };
  var faltamN = Math.max(0, faltam.length - contaLivres());
  // 28/12/2026: só quando a regra por fornecedor reprova (o que ela já aceitava continua aceito): fornecedor com todas as compras
  // indicadas está coberto, e nota indicada para uma compra não sobra para cobrir outro fornecedor
  if (faltamN && Object.keys(notaLigada).length) {
    notas.forEach(function (n) { if (notaLigada[n.id]) n.usada = true; });
    faltam = faltam.filter(function (f) { if (semLiga[f]) return true; cobertos.push(f); return false; });
    faltamN = Math.max(0, faltam.length - contaLivres());
  }
  if (faltam.length && !faltamN) { cobertos = cobertos.concat(faltam); faltam = []; }
  /* 16/11/2026 (Weslley, BDD4D27 Sandero Yelum: 2 peças lançadas na OPEN TOLEDO, compradas em lojas diferentes — a 1ª nota
   * liberou o card para ENTREGUES sem a 2ª; "alterar no principal"): conferência POR PEÇA. Fornecedor coberto, com 2 ou mais
   * peças com código: se o código de pelo menos uma peça está dentro das notas dele (prova de que as notas trazem o código do
   * card) e o de outra não está em nota nenhuma do card, essa outra está SEM NOTA. Só vale quando todas as notas do fornecedor
   * têm o conteúdo lido (nf.cods); peça sem código, fornecedor de código próprio (paralelo: nenhum código bate) ou nota sem
   * leitura = regra de antes. */
  var semNotaPeca = [];
  try {
    var codsNota = {}, todosCods = [];
    notas.forEach(function (n) { var cs = rc_nfCodsCache_(n.id); codsNota[n.id] = cs; if (cs) todosCods = todosCods.concat(cs); });
    var temCod = function (k) { return todosCods.some(function (c) { return c === k || (c.length > k.length && c.indexOf(k) >= 0); }); };
    forns.forEach(function (f) {
      var pf = porForn[f];
      if (cobertos.indexOf(f) < 0 || (pf.cods || []).length < 2) return;
      // 19/11/2026 (ATP5105 Gol, O.S. 2045 — saiu de ENTREGUES de madrugada): no Mercado Livre/Shopee cada compra é de um vendedor e
      // cada um escreve a nota do seu jeito — o código de uma peça aparecer numa nota não prova que a outra nota traria o dela.
      // Marketplace fica na regra de antes (nota pelo nome).
      if (/MERCADO\s*LIVRE|MERCADOLIVRE|^ML$|SHOPEE/.test(vd_semAcento_(String(f || '')).toUpperCase())) return;
      var dele = notas.filter(function (n) { return n.pal.some(function (w) { return pf.chaves.indexOf(w) >= 0; }); });
      if (!dele.length || dele.some(function (n) { return !codsNota[n.id]; })) return;
      var achou = pf.cods.filter(temCod), falta = pf.cods.filter(function (k) { return !temCod(k) && (semLiga[f] || []).indexOf(k) >= 0; });
      if (achou.length && falta.length) semNotaPeca.push({ forn: f, cods: falta });
    });
  } catch (e) { console.log('régua por peça: ' + e); }
  semNotaPeca.forEach(function (x) { faltamN += x.cods.length; faltam.push(x.forn + ' — peça ' + x.cods.join(', ')); });
  // faltamN = quantas compras ainda estão sem nota; faltam = fornecedores sem nota identificada pelo nome (lista inteira quando sobra alguma)
  return { semNotaPeca: semNotaPeca, pagas: pagas.length - doEstoque - semNotaAut, estoque: doEstoque, semNota: semNotaAut, fornecedores: forns.length, cobertos: cobertos, faltam: faltam, faltamN: faltamN, notas: notas.length };
}
/**
 * Card em ENCERRADO: libera para ENTREGUES quando tudo foi recebido, não há devolução aguardando NF e toda compra da oficina
 * tem nota no card. Devolve {movido, pendRec, devAbertas, faltamNf, notas}. opt.comentar: deixa o "↪️ Card → ENTREGUES" no card.
 * O card precisa vir com checklists (e anexos — se não vier, busca).
 */
function rc_liberarEncerrado_(card, ctx, token, usuario, opt) {
  opt = opt || {};
  var r = { movido: '', pendRec: [], devAbertas: [], faltamNf: [], faltamN: 0, notas: 0 };
  if (!card || vdf_cardProtegido_(card.name || '') || !ctx.listas['ENTREGUES']) return r;
  if (vdf_nomeLista_(ctx, card.idList) !== RC.LISTA_FIM) return r;
  if (!card.attachments || !card.checklists || false) {
    card = vd_api_('/cards/' + card.id, { query: { fields: 'name,idList,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,isUpload,fileName,url,mimeType,bytes,date' } }, token);
  }
  var todos = vdf_itensRecebimento_(card);
  if (!todos.length) {
    // 06/11/2026 (Weslley): "se não tiver peça a comprar nem a fornecer pode ir direto para ENTREGUES" — só mão de obra, tudo 🚫,
    // encerrado sem peças: sem item de checklist, sem peça por comprar no pedido e sem devolução → ENTREGUES. Card antigo (sem
    // descrição oficial) e pedido com peça ainda por comprar ficam (regra dos 15 dias).
    try {
      if (vd_legado_(card.id)) return r;
      var cD = vd_api_('/cards/' + card.id, { query: { fields: 'name,desc' } }, token);
      if (vd_ehVitrineSemCompleta_(cD.desc)) return r;
      var anD = vd_analisar_(cD.desc, cD.name);
      if ((anD.pecas || []).some(function (p) { return !p.naoComprar; }) || (anD.faltas || []).length) return r;
      try { r.devAbertas = rc_devolucoes_(card).filter(function (d) { return !d.ok; }); } catch (e) {}
      if (r.devAbertas.length) return r;
      r.movido = vdf_moverPara_(card, ctx, 'ENTREGUES', token, usuario || 'robô');
      if (r.movido && opt.comentar) { try { vd_comentar_(card, '↪️ Card → **' + r.movido + '** (sem peça a comprar nem a fornecer' + ((anD.naoComprar || []).length ? ' · ' + anD.naoComprar.length + ' marcada(s) 🚫 não comprar' : '') + ').'); } catch (e) {} }
    } catch (e) { console.log('liberar sem itens ' + card.shortLink + ': ' + e); }
    return r;
  }
  r.pendRec = todos.filter(function (i) { return !i.ok; });
  try { r.devAbertas = rc_devolucoes_(card).filter(function (d) { return !d.ok; }); } catch (e) {}
  if (vd_anxIndisponivel_()) { r.faltamNf = ['conferência das notas indisponível agora — o robô confere de novo em até 10 min']; r.faltamN = 1; return r; }
  var nf = rc_notasOficina_(card);
  r.faltamNf = nf.faltam; r.faltamN = nf.faltamN; r.notas = nf.notas; r.porPeca = !!nf.porPeca;
  if (r.pendRec.length || r.devAbertas.length || r.faltamNf.length) return r;
  r.movido = vdf_moverPara_(card, ctx, 'ENTREGUES', token, usuario || 'robô');
  if (r.movido && opt.comentar) {
    try { vd_comentar_(card, '↪️ Card → **' + r.movido + '** (tudo recebido' + (nf.pagas ? ' · ' + nf.pagas + ' compra(s) da oficina com nota no card' : (nf.estoque || nf.semNota ? '' : ' · só fornecimento da seguradora, sem compra da oficina')) + (nf.estoque ? ' · ' + nf.estoque + ' peça(s) do estoque, sem nota' : '') + (nf.semNota ? ' · ' + nf.semNota + ' compra(s) sem nota' : '') + ').'); } catch (e) {}
  }
  return r;
}
/** Texto curto do que ainda segura o card em ENCERRADO (para o comentário da retirada/devolução). */
function rc_textoSegura_(r) {
  if (!r) return '';
  if (r.pendRec.length) return r.pendRec.length + ' peça(s) ainda não recebida(s)';
  if (r.devAbertas.length) return 'NF de devolução pendente — ' + r.devAbertas.map(function (d) { return d.peca; }).join('; ');
  if (r.faltamNf.length && r.porPeca) return 'falta indicar a nota fiscal de ' + r.faltamN + ' compra(s) da oficina (' + r.faltamNf.join('; ') + ') — aba 📦 Recebimento → Nota fiscal: anexe a nota e marque a peça que ela baixa';
  if (r.faltamNf.length) return 'falta anexar a nota fiscal de ' + r.faltamN + ' compra(s) da oficina (fornecedor sem nota identificada: ' + r.faltamNf.join('; ') + ') — aba 📦 Recebimento → Nota fiscal';
  return '';
}
/** Varredura da coluna ENCERRADO a cada RC_NF.CADA_MIN minutos (dentro do ciclo de 1 min): nota anexada pela rotina de NF ou à mão. */
function rc_varrerEncerrado_() {
  if (!vd_ligado_() || vd_modo_() !== 'ATIVO') return;
  if (new Date().getMinutes() % RC_NF.CADA_MIN !== 0) return;
  var ctx = vd_contexto_(), idEnc = ctx.listas[RC.LISTA_FIM];
  if (!idEnc || !ctx.listas['ENTREGUES']) return;
  if (vd_anxIndisponivel_()) { console.log('varredura da nota pulada: leituras guardadas dos anexos indisponíveis agora'); return; }
  var cards = vd_api_('/lists/' + idEnc + '/cards', { query: { fields: 'name,idList,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,isUpload,fileName,url,mimeType,bytes,date' } }) || [];
  var fim = vd_prazo_(40 * 1000), n = 0;
  RC_NF_LEITURAS.feitas = 0;
  cards.forEach(function (c) {
    if (Date.now() > fim) return;
    try {
      // nota anexada à mão: confere o conteúdo e batiza antes de decidir (só com tudo recebido — senão a nota ainda não segura nada)
      if (!vdf_cardProtegido_(c.name || '') && !vdf_itensRecebimento_(c).some(function (i) { return !i.ok; })) { rc_lerNotasMao_(c, fim); rc_lerCodsNotas_(c, fim); rc_lerNotasTrocadas_(c, fim); }
      var lib = rc_liberarEncerrado_(c, ctx, null, 'robô', { comentar: true });
      if (lib.movido) { n++; return; }
      // 06/11/2026 (AAZ0E84 Cherokee: em ENCERRADO desde 22/10 com devolução aguardando NF — a regra de 05/11 leva para FALTA
      // CHEGAR, mas só rodava numa ação do formulário): devolução aberta ou item pendente → reavalia (→ FALTA CHEGAR)
      if ((lib.devAbertas.length || lib.pendRec.length) && !vd_legado_(c.id)) { if (rc_reavaliarColuna_(c.id, null, 'robô', { semLiberar: true })) n++; }
    } catch (e) { console.log('varredura ENCERRADO ' + c.shortLink + ': ' + e); }
  });
  // 06/11/2026 (ATZ2D85 Fit): item FO apagado do checklist à mão depois de tudo recebido — o Butler ("todos os checklists
  // completos em FALTA CHEGAR → ENCERRADO") só dispara no ✔, e o robô só reavaliava a coluna numa ação do formulário; o card
  // ficou em FALTA CHEGAR com tudo ✔ desde 30/10. Agora a varredura também olha FALTA CHEGAR: tudo ✔ → reavalia (→ ENCERRADO → ENTREGUES).
  var idChegar = ctx.listas[VDF_LISTA_CHEGAR], m = 0;
  if (idChegar && Date.now() < fim) {
    var pendentes = vd_api_('/lists/' + idChegar + '/cards', { query: { fields: 'name,idList,shortLink,desc', checklists: 'all', checkItem_fields: 'name,state' } }) || [];
    pendentes.forEach(function (c) {
      if (Date.now() > fim || vdf_cardProtegido_(c.name || '')) return;
      var its = vdf_itensRecebimento_(c);
      // 16/11/2026 (AVO4E81): item FO pendente de peça que o pedido marca 🚫 não comprar — a reavaliação confere com o orçamento
      // mais novo (cp_foNaOficina_) e tira o item se a peça passou para a oficina. Só esses cards com pendência são reavaliados.
      var foNao = its.some(function (i) {
        if (i.ok || !/^FORNECIMENTO/.test(i.lista)) return false;
        var cod = vd_semAcento_(String(i.base || '')).toUpperCase().split(/\s+/)[0];
        if (cod.length < 4 || !/\d/.test(cod)) return false;
        return String(c.desc || '').split('\n').some(function (l) { return l.indexOf(cod) >= 0 && /🚫|N[ÃA]O COMPRAR/i.test(l); });
      });
      if (its.some(function (i) { return !i.ok; }) && !foNao) return;   // 16/11/2026: sem item nenhum também reavalia (AXY2C69: tudo 🚫 não comprar)
      try { if (rc_reavaliarColuna_(c.id, null, 'robô', { reavaliar: true, varredura: true })) m++; } catch (e) { console.log('varredura FALTA CHEGAR ' + c.shortLink + ': ' + e); }
    });
  }
  // 06/11/2026 (Weslley, 17h25: "card entregue faltando nota de compra de peça da oficina precisa voltar para ENCERRADO"): só
  // card do fluxo novo (não legado) e fora da etiqueta SEM COBRANÇA FATURAMENTO; os antigos ficam na fila do faturamento.
  var v = 0;
  try { v = rc_devolverEntregues_(ctx, fim); } catch (e) { console.log('varredura ENTREGUES: ' + e); }
  // 10/11/2026 (Weslley, TBX4I16 Pilkington): pedido particular parado em PENDENTE AUTORIZAR (seguradora) vai para COTAÇÃO
  // FINALIZADA, "como os outros particulares, com autorização pelo atendente" — pega os que entraram antes da regra das vidraçarias
  var pf = 0;
  try { pf = rc_particularParaFinalizada_(ctx, fim); } catch (e) { console.log('varredura PENDENTE AUTORIZAR: ' + e); }
  v += pf;
  if (n || m || v) console.log('varredura: ENCERRADO → ENTREGUES pela nota ' + n + ' · FALTA CHEGAR com tudo ✔ reavaliado ' + m + ' · ENTREGUES sem nota → ENCERRADO ' + v);
  return n + m + v;
}
/** PENDENTE AUTORIZAR → COTAÇÃO FINALIZADA: pedido PARTICULAR (inclusive PILKINGTON/CARGLASS/AUTOGLASS/MAXPAR) no caminho da seguradora. */
function rc_particularParaFinalizada_(ctx, fim) {
  var idPend = ctx.listas[VDF_LISTA_PENDENTE], idFin = ctx.listas[VDF_LISTA_FINALIZADA];
  if (!idPend || !idFin) return 0;
  var cards = vd_api_('/lists/' + idPend + '/cards', { query: { fields: 'name,desc,idList,shortLink,shortUrl,labels' } }) || [];
  var n = 0;
  cards.forEach(function (c) {
    if (Date.now() > fim || vdf_cardProtegido_(c.name || '') || vd_legado_(c.id)) return;
    var an = vd_analisar_(c.desc || '', c.name || '');
    if (an.dados.tipo !== 'PARTICULAR') return;   // misto/seguradora fica: a diretoria decide
    if (vdf_naDiretoria_(c)) return;   // 24/11/2026: enviado à diretoria de propósito — fica
    var movido = vdf_moverPara_(c, ctx, VDF_LISTA_FINALIZADA, null, 'robô');
    if (!movido) return;
    n++;
    try { vd_comentar_(c, '↪️ Card → **' + movido + '** (pedido particular' + (an.dados.pagador ? ' — ' + an.dados.pagador : '') + ': autorização pelo atendente, como os demais particulares).'); } catch (e) {}
  });
  return n;
}
/** ENTREGUES → ENCERRADO: compra da oficina sem nota no card (fluxo novo). Devolve quantos voltaram. */
function rc_devolverEntregues_(ctx, fim) {
  var idEnt = ctx.listas['ENTREGUES'], idEnc = ctx.listas[RC.LISTA_FIM];
  if (!idEnt || !idEnc) return 0;
  var cards = vd_api_('/lists/' + idEnt + '/cards', { query: { fields: 'name,idList,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,isUpload,fileName,url,mimeType,bytes,date' } }) || [];
  var v = 0;
  cards.forEach(function (c) {
    if (Date.now() > fim || vdf_cardProtegido_(c.name || '')) return;
    if (typeof fat_semCobranca_ === 'function' && fat_semCobranca_(c.labels)) return;   // card só para guardar nota (insumo/estoque)
    var itens = vdf_itensRecebimento_(c);
    if (!itens.some(function (i) { return /^PAGAS/.test(i.lista); })) return;   // sem compra da oficina: nada a cobrar
    var nf = rc_notasOficina_(c);
    if (!nf.faltamN) return;
    if (vd_legado_(c.id)) return;   // card antigo: fica na fila do faturamento (decisão 06/11)
    // 13/11/2026: antes de devolver, lê os PDFs anexados à mão (nota de verdade é batizada e passa a contar); enquanto houver
    // candidato por ler o card fica — só volta para ENCERRADO depois de conferido o conteúdo de todos
    if (rc_lerNotasMao_(c, fim) > 0) return;
    if (rc_lerNotasTrocadas_(c, fim) > 0) return;   // 23/12/2026: a nota ligada foi trocada por outro arquivo — confere antes de devolver
    nf = rc_notasOficina_(c);
    if (!nf.faltamN) return;
    var movido = vdf_moverPara_(c, ctx, RC.LISTA_FIM, null, 'robô');
    if (!movido) return;
    v++;
    try { vd_comentar_(c, '↪️ Card → **' + movido + '** (entregue sem a nota fiscal de ' + nf.faltamN + ' compra(s) da oficina — fornecedor sem nota identificada: ' + nf.faltam.join('; ') + '. Anexe a nota pela aba 📦 Recebimento → Nota fiscal; com ela o card volta sozinho para ENTREGUES).'); } catch (e) {}
  });
  return v;
}

/* ===================== Devoluções ao fornecedor — checklist DEVOLUÇÕES (21/10/2026, Weslley) =====================
 * Toda peça devolvida (compra da oficina OU fornecimento da seguradora) vira um item no checklist "DEVOLUÇÕES":
 *   "↩️ PEÇA - FORNECEDOR - R$ valor · devolvida dd/MM · aguardando NF"   (data do item = data da devolução)
 * O COMPRADOR confirma a data, informa o nº da NF de devolução e anexa o PDF (vdf_salvarDevolucao): o item fica ✔ e o nome
 * termina em "· NF nº dd/MM". Enquanto houver devolução sem NF, o card NÃO vai para ENTREGUES (segura em ENCERRADO).
 * Prazo: SLA_DIAS_NF_DEVOLUCAO (3 d.u.) depois da devolução → ⏰ para o setor de compras, uma vez por item. */
var RC_DEV = { LISTA: 'DEVOLUÇÕES', RX: /^DEVOLU[ÇC][ÕO]ES/i, AGUARDA: 'aguardando NF', RX_CANC: /·\s*devolução cancelada\s+\d{1,2}\/\d{1,2}/i, RX_SEMNF: /·\s*sem NF de devolução\s+\d{1,2}\/\d{1,2}/i };

function rc_checklistDev_(card, token) {
  var k = (card.checklists || []).filter(function (c) { return RC_DEV.RX.test(String(c.name || '').trim()); })[0];
  if (k) return k;
  k = vd_api_('/cards/' + card.id + '/checklists', { method: 'post', payload: { name: RC_DEV.LISTA, pos: 'bottom' } }, token);
  k.checkItems = []; card.checklists = (card.checklists || []).concat([k]);
  return k;
}
/** Cria o item da devolução. it = item do PAGAS/FORNECIMENTO (nome com marcas), motivo, fo = fornecimento da seguradora. */
function rc_devLigado_() { try { return vd_board_() === VD.BOARD_PADRAO || vd_prop_('RC_DEV_PRINCIPAL', 'SIM') !== 'NAO'; } catch (e) { return false; } }   // 21/10/2026 21h33: ligado no principal com OK do Weslley (desligar: propriedade RC_DEV_PRINCIPAL=NAO)
function rc_registrarDevolucao_(card, it, motivo, fo, token, quando, opt) {
  if (!rc_devLigado_()) return null;
  var k = rc_checklistDev_(card, token);
  var partes = rc_semMarcas_(it.nome).split(/\s+-\s+/), hoje = quando || new Date();
  var ddmm = Utilities.formatDate(hoje, 'America/Sao_Paulo', 'dd/MM');
  // 21/12/2026 (Weslley, TCL9H02 S10 · forro do teto devolvido ao WEV ESTOQUE: "pq fica pendente a nf de dev da wev? sendo que ela
  // foi desobrigada?"): devolução ao estoque próprio (WEV / WEV ESTOQUE) não tem NF de devolução (regra de 19/11) — o item já
  // nasce ✔ e "sem NF de devolução", em vez de ficar "aguardando NF" no card para sempre (o botão de dispensar recusava: "já resolvida").
  var estoque = !fo && rc_devEstoque_(partes[1]);
  var nome = '↩️ ' + partes[0] + ' - ' + (fo ? 'SEGURADORA (FO)' : (partes[1] || '?')) + (partes[2] && !fo ? ' - ' + partes[2] : '') +
    ' · ' + ((opt && opt.verbo) || 'devolvida') + ' ' + ddmm + (motivo ? ' (' + String(motivo).replace(/\s*·\s*/g, ' ').slice(0, 60) + ')' : '') +
    (estoque ? ' · sem NF de devolução ' + ddmm + ' (estoque próprio)' : ' · ' + RC_DEV.AGUARDA);
  var due = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 15).toISOString();
  var pl = { name: nome.slice(0, 16000), due: due, pos: 'bottom' }; if (estoque) pl.checked = 'true';
  var jaTinha = {}; (k.checkItems || []).forEach(function (i) { jaTinha[i.id] = 1; });
  var novo = rc_gravarOuConferir_(card.id, token, function () { return vd_api_('/checklists/' + k.id + '/checkItems', { method: 'post', payload: pl }, token); },
    function (agora) { return Object.keys(agora).map(function (id) { return agora[id]; }).filter(function (i) { return i.name === pl.name && !jaTinha[i.id]; })[0]; });
  k.checkItems.push(novo);
  return novo;
}
/** Itens do checklist DEVOLUÇÕES (pendentes = sem NF). */
function rc_devolucoes_(card) {
  var out = [];
  (card.checklists || []).forEach(function (k) {
    if (!RC_DEV.RX.test(String(k.name || '').trim())) return;
    (k.checkItems || []).forEach(function (i) {
      var m = String(i.name || '').match(/\s*·\s*NF\s+(\S+)\s+(\d{1,2}\/\d{1,2})\s*$/i);
      // 19/11/2026 (Weslley, ATP5105 Gol · O.S. 2045: "wev e wev estoque não exige nota de devolução"): peça que volta para o
      // estoque próprio não tem NF de devolução — a devolução já conta como resolvida (não segura o card).
      var estoqueDev = rc_devEstoque_(String(String(i.name || '').replace(/^↩️\s*/, '').split(/\s+-\s+/)[1] || ''));
      out.push({ id: i.id, nome: i.name, completo: i.state === 'complete', peca: String(i.name || '').replace(/^↩️\s*/, '').split(/\s+-\s+/)[0], ok: i.state === 'complete' || estoqueDev, estoque: estoqueDev, due: i.due || '',
        dueIso: i.due ? Utilities.formatDate(new Date(i.due), 'America/Sao_Paulo', 'yyyy-MM-dd') : '', nf: m ? m[1] : '', nfData: m ? m[2] : '',
        cancelada: RC_DEV.RX_CANC.test(String(i.name || '')), semNf: RC_DEV.RX_SEMNF.test(String(i.name || '')) || (estoqueDev && i.state !== 'complete') });
    });
  });
  return out;
}
/** Fornecedor da devolução é o estoque próprio (WEV / WEV ESTOQUE / ESTOQUE): não há NF de devolução (19/11/2026). */
function rc_devEstoque_(forn) {
  var f = vd_semAcento_(String(forn || '').split(/\s*·\s*/)[0]).toUpperCase().replace(/\s+/g, ' ').trim();
  return RC_NF_ESTOQUE.test(f);
}
function rc_devolucoesPendentes_(card) { return rc_devolucoes_(card).filter(function (d) { return !d.ok; }); }

/** Arquivo que não entrou no card (recebimento, NF de devolução, fornecimento): nome, trecho do comentário e recusa (23/12/2026). */
function rc_nomeArq_(nome, f, padrao) {
  var n = typeof nome === 'string' ? nome : '';
  if (!n.trim() && f) { try { n = String(f.getName() || ''); } catch (e) {} }
  return n.replace(/\s+/g, ' ').trim().slice(0, 80) || padrao || 'arquivo';
}
/** Anexa e devolve o anexo. Se a resposta do Trello se perdeu, confere no card antes de acusar: o arquivo pode ter entrado, e
 *  mandar de novo faria dois iguais. Só vale anexo com o nome enviado, que não estava na lista e criado agora. */
function rc_anexar_(cardId, blob, nome, jaNoCard, token) {
  var t0 = Date.now();
  try { return vd_api_('/cards/' + cardId + '/attachments', { method: 'post', multipart: { file: blob, name: nome } }, token); }
  catch (e) {
    var achado = ax_anexos_(cardId, token).filter(function (a) {
      return a.name === nome && new Date(a.date).getTime() >= t0 - 60000 && !(jaNoCard || []).some(function (j) { return j.id === a.id; });
    })[0];
    if (!achado) throw e;
    console.log('anexo entrou apesar do erro: ' + e); return achado;
  }
}
function rc_txtFalhaAnexo_(falhas) { return falhas.length ? '\n⚠️ Arquivo que não entrou no card (falha ao anexar): ' + falhas.join(' · ') : ''; }
function rc_nadaEntrou_(falhas) { return 'Nada foi gravado: o arquivo não entrou no card (' + falhas.join('; ') + '). Envie de novo; se falhar outra vez, recarregue a página e anexe o arquivo de novo.'; }

/** p = {shortLink, itens:[{id, data:'aaaa-mm-dd', nf, fileIds:[...], nomes:[...]}]} (nomes: na ordem de fileIds, para o aviso) — comprador (quem pode receber). */
function vdf_salvarDevolucao(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var ctx = vd_contexto_();
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,date' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (!vdf_podeReceber_(me, card)) return { ok: false, faltas: ['Só quem registra recebimento neste card (comprador / diretoria) informa a NF de devolução.'] };
  var devs = rc_devolucoes_(card), porId = {}; devs.forEach(function (d) { porId[d.id] = d; });
  var itens = rc_semRepetir_(p.itens).filter(function (x) { return porId[x.id]; });
  if (!itens.length) return { ok: false, faltas: ['Nenhuma devolução marcada.'] };
  var faltas = [];
  itens.forEach(function (x) {
    if (!String(x.nf || '').trim()) faltas.push(porId[x.id].peca + ': informe o nº da NF de devolução.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(x.data || ''))) faltas.push(porId[x.id].peca + ': informe a data da devolução.');
  });
  if (faltas.length) return { ok: false, faltas: faltas };
  var placa = vd_analisar_(card.desc, card.name).dados.placa || vd_placaDoTexto_(card.name) || '';
  var linhas = [], nAnexos = 0, falhasAnexo = [], naoGravou = [], evs = [], anexosCard = (card.attachments || []).slice();
  itens.forEach(function (x) {
    var d = porId[x.id], nf = String(x.nf).trim().replace(/\s+/g, ''), dt = x.data.split('-');
    var ddmm = dt[2] + '/' + dt[1], due = new Date(+dt[0], +dt[1] - 1, +dt[2], 15).toISOString();
    var base = String(d.nome).replace(/\s*·\s*aguardando NF\s*$/i, '').replace(/\s*·\s*NF\s+\S+\s+\d{1,2}\/\d{1,2}\s*$/i, '');
    var nomeNovo = base + ' · NF ' + nf + ' ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM');
    var forn = String(d.nome).replace(/^↩️\s*/, '').split(/\s+-\s+/)[1] || '';
    var nItem = 0, duvida = false;
    // 23/12/2026: item que não gravou continua "aguardando NF" — nada dele é registrado (nem o arquivo, para o reenvio não duplicar).
    // Sem certeza, o arquivo entra: se o ✔ gravou, a tela não oferece mais a peça e a nota ficaria perdida.
    try {
      rc_gravarOuConferir_(card.id, token, function () { return vd_api_('/cards/' + card.id + '/checkItem/' + d.id, { method: 'put', payload: { name: nomeNovo.slice(0, 16000), state: 'complete', due: due } }, token); },
        function (agora) { var i = agora[d.id]; return i && i.state === 'complete' && i.name === nomeNovo.slice(0, 16000) ? i : null; });
    } catch (e) { console.log('devolução/item: ' + e); naoGravou.push(rc_falha_('NF ' + nf, { base: d.peca }, e)); if (!e.naoSei) return; duvida = true; }
    var temArq = (x.fileIds || []).some(Boolean);
    (x.fileIds || []).forEach(function (fid, iArq) {
      if (!fid) return;
      var entrou = false, f = null;
      try {
        f = vdf_arquivoTemp_(fid);
        if (rc_cache_('RC_NFDUV_' + fid)) { entrou = true; nItem++; if (!duvida) { nAnexos++; f.setTrashed(true); } return; }   // já entrou na tentativa que não deu para confirmar
        var ext = /\.xml$/i.test(f.getName()) ? '.xml' : (/\.pdf$/i.test(f.getName()) || /pdf/i.test(f.getMimeType() || '') ? '.pdf' : '');
        var nome = '↩️ NF DEVOLUÇÃO ' + nf + AX.SEP + placa + AX.SEP + forn.split(/\s*\(/)[0].trim() + AX.SEP + ddmm + ext;
        var at = rc_anexar_(card.id, f.getBlob(), nome, anexosCard, token);
        entrou = true; nAnexos++; nItem++;
        if (at && at.id) { try { nome = ax_batizar_(card.id, at.id, nome, anexosCard, token, { semVersao: false, nomeAtual: nome }); } catch (e) {} anexosCard.push({ id: at.id, name: nome, date: new Date().toISOString() }); }
        if (duvida) rc_cache_('RC_NFDUV_' + fid, '1'); else f.setTrashed(true);   // o reenvio ainda precisa achar o arquivo
      } catch (e) { console.log('devolução/anexo: ' + e); if (!entrou) falhasAnexo.push(rc_nomeArq_((x.nomes || [])[iArq], f, 'NF ' + nf)); }
    });
    if (duvida) return;
    linhas.push('↩️ ' + d.peca + ' (' + forn + ') — devolvida em ' + ddmm + ' · NF ' + nf + (nItem ? ' anexada' : (temArq ? ' (o arquivo não entrou)' : ' (sem anexo)')));
    evs.push({ peca: d.peca, fornecedor: forn, detalhe: 'NF DEVOLUÇÃO ' + nf + ' · devolvida ' + ddmm });
  });
  if (naoGravou.length && !linhas.length) {
    rc_comentarDuvida_(card, me, naoGravou, token, (nAnexos ? '\n📎 ' + nAnexos + ' anexo(s)' : '') + rc_txtFalhaAnexo_(falhasAnexo));
    return { ok: false, naoGravou: naoGravou, falhasAnexo: falhasAnexo, faltas: [rc_nadaGravado_(naoGravou)].concat(falhasAnexo.length ? ['O arquivo também não entrou (' + falhasAnexo.join('; ') + '). Se a NF estiver gravada no card, anexe o arquivo direto nele.'] : []) };
  }
  try { ev_registrar_('DEVOLUÇÃO', card, me.username, evs, { detalhe: 'NF de devolução · ' + evs.length + ' peça(s)' }); } catch (e) {}
  // liberou? tudo recebido, sem devolução pendente e nota da compra da oficina no card -> ENTREGUES (06/11/2026: retirada não segura mais)
  var movido = '', segura = '';
  try {
    // 31/12/2026 (revisão, ZZT9B21): a NF de devolução era a última pendência e o card ficava em FALTA CHEGAR até a varredura de
    // 10 min — só olhava ENCERRADO. Agora reavalia a coluna na hora, como cancelar e dispensar a devolução já fazem.
    try { movido = rc_reavaliarColuna_(card.id, token, me.username, { reavaliar: true }) || ''; } catch (e) { console.log('devolução/reavaliar: ' + e); }
    var c2 = vd_api_('/cards/' + card.id, { query: { fields: 'name,idList,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,isUpload,fileName,url,mimeType,bytes,date' } });
    if (vdf_nomeLista_(ctx, c2.idList) === RC.LISTA_FIM) {
      var lib = rc_liberarEncerrado_(c2, ctx, token, me.username);
      if (lib.movido) movido = lib.movido; else segura = rc_textoSegura_(lib);
    }
    card.idList = c2.idList;
  } catch (e) { console.log('devolução/coluna: ' + e); }
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '↩️ **NF DE DEVOLUÇÃO** — ' + me.fullName + (movido ? ' → **' + movido + '**' : '') + '\n' + linhas.join('\n') + (nAnexos ? '\n📎 ' + nAnexos + ' anexo(s)' : '') + rc_txtFalhaAnexo_(falhasAnexo) + rc_txtNaoGravou_(naoGravou) + (segura ? '\n⏳ O card fica em **' + RC.LISTA_FIM + '**: ' + segura : '') } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, n: evs.length, anexos: nAnexos, falhasAnexo: falhasAnexo, naoGravou: naoGravou, pendentes: rc_devolucoesPendentes_(card).length - evs.length, lista: movido || vdf_nomeLista_(ctx, card.idList) };
}

/** 17/11/2026 (Weslley, RAM9I31 TIGGO 2 · O.S. 1924: "olha esse e ajusta de uma vez"). A devolução foi aberta em 28/10 porque a
 *  seguradora passou a fornecer o radiador que a oficina já tinha comprado; em 05/11 o complemento autorizou as DUAS peças e a
 *  compra da oficina ficou valendo — mas não havia como desfazer a devolução e o card ficou em FALTA CHEGAR cobrando uma NF
 *  de devolução que nunca vai existir. Agora quem registra recebimento (comprador / diretoria) CANCELA a devolução, com motivo:
 *  o item do checklist DEVOLUÇÕES fica (registro) com "· devolução cancelada dd/MM (motivo)" e ✔, a marca "↩️ A DEVOLVER" sai
 *  da compra (PAGAS*), fica o comentário de registro e o evento, e a coluna é reavaliada.
 *  p = {shortLink, id (item do checklist DEVOLUÇÕES), motivo}. */
/** 31/12/2026 (revisão, ZZT9B21): a devolução marcada por engano foi cancelada, mas a peça continuava com a observação
 *  "OBS <peça>: (devolvida dd/MM · FORN) motivo" (rc_aposCancelar_) — o comprador lia que a peça tinha sido devolvida. Tira a
 *  última linha dessas da peça (devolução anterior, com NF, fica). Sem a descrição completa não regrava nada. */
function rc_tirarObsDevolvida_(card, peca, token, dev, outrasAbertas) {
  var c = vdf_comCompleta_({ id: card.id, name: card.name, desc: card.desc });
  try { var cmp = vd_completa_(card.id); if (cmp) c.desc = cmp; } catch (e) {}
  if (!c.desc || vd_ehVitrineSemCompleta_(c.desc)) return false;
  var div = vd_dividir_(c.desc);
  if (!div.temMarcador) return false;
  var nz = function (t) { return vd_semAcento_(vd_limpar_(String(t || ''))).replace(/\s+/g, ' ').trim(); };
  // 31/12/2026 (3ª rodada): a observação do pneu é "OBS PNEU <medida>:" e o item da devolução traz "PNEU <medida> <marca>" — o
  // pneu casa pela medida. Com outra devolução ABERTA da mesma peça, só sai a observação desta (mesma data e motivo); sem
  // conseguir dizer qual é, não tira nenhuma.
  var pneu = /^PNEUS?(\s|$)/.test(nz(peca)), medida = pneu ? vd_medidaNorm_(peca) : '';
  var ini = nz('OBS ' + String(peca || '') + ': (devolvida ');
  var ls = String(div.resto).split('\n'), cand = [];
  ls.forEach(function (l, i) {
    var n = nz(l), k = n.indexOf(': (DEVOLVIDA ');
    if (n.indexOf('OBS ') !== 0 || k < 0) return;
    if (pneu ? (medida && /^OBS PNEUS? /.test(n) && vd_medidaNorm_(n.slice(0, k)) === medida) : n.indexOf(ini) === 0) cand.push(i);
  });
  if (!cand.length) return false;
  var mD = String((dev && dev.nome) || '').match(/·\s*devolvida\s+(\d{1,2}\/\d{1,2})(?:\s*\(([^)]*)\))?/i);
  var exatas = mD ? cand.filter(function (i) { var n = nz(ls[i]); return n.indexOf('(DEVOLVIDA ' + mD[1] + ' ') >= 0 || n.indexOf('(DEVOLVIDA ' + mD[1] + ')') >= 0; }) : [];
  if (mD && mD[2] && exatas.length > 1) { var comMot = exatas.filter(function (i) { return nz(ls[i]).indexOf(nz(mD[2])) >= 0; }); if (comMot.length) exatas = comMot; }
  var alvo = exatas.length ? exatas[exatas.length - 1] : (outrasAbertas ? -1 : cand[cand.length - 1]);
  if (alvo < 0) return false;
  ls.splice(alvo, 1);
  var nova = div.bloco.replace(/\s+$/, '') + '\n\n' + ls.join('\n').replace(/\s+$/, '');
  vd_gravarDesc_(card.id, nova, token);
  card.desc = nova;
  return true;
}

function vdf_cancelarDevolucao(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var ctx = vd_contexto_();
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (!vdf_podeReceber_(me, card)) return { ok: false, faltas: ['Só quem registra recebimento neste card (comprador / diretoria) cancela devolução.'] };
  var d = rc_devolucoes_(card).filter(function (x) { return x.id === String(p.id || ''); })[0];
  if (!d) return { ok: false, faltas: ['Não achei esta devolução no card. Atualize a página e tente de novo.'] };
  if (d.ok) return { ok: false, faltas: [d.cancelada ? 'Esta devolução já foi cancelada.' : 'Esta devolução já tem NF informada — não dá para cancelar.'] };
  var motivo = String(p.motivo || '').replace(/\s+/g, ' ').replace(/\s*·\s*/g, ' ').trim();
  if (motivo.length < 5) return { ok: false, faltas: ['Escreva o motivo do cancelamento da devolução.'] };
  var ddmm = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM');
  var base = String(d.nome).replace(/\s*·\s*aguardando NF\s*$/i, '');
  var nomeNovo = base + ' · devolução cancelada ' + ddmm + ' (' + motivo.slice(0, 80) + ')';
  try { vd_api_('/cards/' + card.id + '/checkItem/' + d.id, { method: 'put', payload: { name: nomeNovo.slice(0, 16000), state: 'complete' } }, token); }
  catch (e) { return { ok: false, faltas: ['Não consegui gravar no card: ' + e] }; }
  // a compra da oficina volta a valer: sai a marca "↩️ A DEVOLVER" do item do PAGAS* (mesma peça)
  var compra = null;
  (card.checklists || []).forEach(function (k) {
    if (!/^PAGAS/i.test(String(k.name || '').trim())) return;
    (k.checkItems || []).forEach(function (i) {
      if (compra) return;
      var mk = rc_marcas_(i.name);
      if (mk.base.split(/\s+-\s+/)[0].trim() === d.peca) compra = { id: i.id, nome: i.name, marcas: mk, recebida: i.state === 'complete' };
    });
  });
  if (compra && /DEVOLVER/i.test(compra.marcas.devolvida || '')) { try { rc_gravarMarcas_(card.id, compra, { devolvida: '' }, token); } catch (e) { console.log('cancelar devolução/marca: ' + e); } }
  var forn = String(d.nome).replace(/^↩️\s*/, '').split(/\s+-\s+/)[1] || '';
  forn = forn.split(/\s*·\s*/)[0];
  try { rc_tirarObsDevolvida_(card, d.peca, token, d, rc_devolucoes_(card).filter(function (x) { return x.id !== d.id && !x.ok && x.peca === d.peca; }).length); } catch (e) { console.log('cancelar devolução/obs: ' + e); }
  try { ev_registrar_('DEVOLUÇÃO', card, me.username, [{ peca: d.peca, fornecedor: forn, detalhe: 'devolução CANCELADA · ' + motivo.slice(0, 120) }], { detalhe: 'devolução cancelada' }); } catch (e) {}
  var movido = '', segura = '';
  try {
    movido = rc_reavaliarColuna_(card.id, token, me.username, { reavaliar: true }) || '';
    var c2 = vd_api_('/cards/' + card.id, { query: { fields: 'name,idList,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,isUpload,fileName,url,mimeType,bytes,date' } });
    if (vdf_nomeLista_(ctx, c2.idList) === RC.LISTA_FIM) {
      var lib = rc_liberarEncerrado_(c2, ctx, token, me.username);
      if (lib.movido) movido = lib.movido; else segura = rc_textoSegura_(lib);
    }
    card.idList = c2.idList;
  } catch (e) { console.log('cancelar devolução/coluna: ' + e); }
  var aviso = compra ? '' : 'A compra desta peça não está mais no checklist PAGAS — se a peça ficou com a oficina, lance a compra de novo pelo formulário.';
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '↩️ **DEVOLUÇÃO CANCELADA** — ' + me.fullName + (movido ? ' → **' + movido + '**' : '') +
      '\n- ' + d.peca + (forn ? ' (' + forn + ')' : '') + ' — a peça fica com a oficina; não haverá NF de devolução.' +
      '\n- Motivo: ' + motivo.slice(0, 300) + (aviso ? '\n⚠️ ' + aviso : '') + (segura ? '\n⏳ O card fica em **' + RC.LISTA_FIM + '**: ' + segura : '') } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, peca: d.peca, aviso: aviso, pendentes: rc_devolucoesPendentes_(card).length - 1, lista: movido || vdf_nomeLista_(ctx, card.idList) };
}

/** 19/11/2026 (Weslley, FMR7E11 Volvo XC60 · O.S. 2415: "farol foi comprado e devolvido, fornecedor não mandou nota mas como
 *  devolvemos não precisamos, eu preciso de um botão") — a peça FOI devolvida e não haverá NF de devolução (o fornecedor nem
 *  emitiu a nota da compra; compra desfeita no marketplace; volta ao estoque próprio). Desde 19/11 11h38 quem registra recebimento no card pode dispensar (antes só a diretoria). O item do
 *  checklist DEVOLUÇÕES fica ✔ com "· sem NF de devolução dd/MM (motivo)"; a compra continua cancelada; o card é reavaliado.
 *  p = {shortLink, id, motivo} */
function vdf_dispensarNfDevolucao(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var ctx = vd_contexto_();
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  // 19/11/2026 11h38 (Weslley: "pode habilitar esse processo para quem recebe as peças"): vale para quem registra recebimento no card
  if (!vdf_podeReceber_(me, card)) return { ok: false, faltas: ['Só quem registra recebimento neste card (comprador / diretoria) fecha uma devolução sem nota.'] };
  var d = rc_devolucoes_(card).filter(function (x) { return x.id === String(p.id || ''); })[0];
  if (!d) return { ok: false, faltas: ['Não achei esta devolução no card. Atualize a página e tente de novo.'] };
  // 21/12/2026: devolução ao estoque próprio já conta como resolvida (d.ok), mas o item ficava "aguardando NF" sem ✔ no card —
  // aqui ela pode ser fechada para o card mostrar o certo (TCL9H02).
  if (d.ok && !(d.estoque && !d.completo)) return { ok: false, faltas: ['Esta devolução já está resolvida.'] };
  var motivo = String(p.motivo || '').replace(/\s+/g, ' ').replace(/\s*·\s*/g, ' ').trim();
  if (motivo.length < 5) return { ok: false, faltas: ['Escreva por que não vai ter nota de devolução.'] };
  var ddmm = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM');
  var nomeNovo = String(d.nome).replace(/\s*·\s*aguardando NF\s*$/i, '') + ' · sem NF de devolução ' + ddmm + ' (' + motivo.slice(0, 80) + ')';
  try { vd_api_('/cards/' + card.id + '/checkItem/' + d.id, { method: 'put', payload: { name: nomeNovo.slice(0, 16000), state: 'complete' } }, token); }
  catch (e) { return { ok: false, faltas: ['Não consegui gravar no card: ' + e] }; }
  var forn = String(d.nome).replace(/^↩️\s*/, '').split(/\s+-\s+/)[1] || '';
  forn = forn.split(/\s*·\s*/)[0];
  try { ev_registrar_('DEVOLUÇÃO', card, me.username, [{ peca: d.peca, fornecedor: forn, detalhe: 'devolução SEM NF (diretoria) · ' + motivo.slice(0, 120) }], { detalhe: 'devolução sem NF' }); } catch (e) {}
  var movido = '', segura = '';
  try {
    movido = rc_reavaliarColuna_(card.id, token, me.username, { reavaliar: true }) || '';
    var c2 = vd_api_('/cards/' + card.id, { query: { fields: 'name,idList,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,isUpload,fileName,url,mimeType,bytes,date' } });
    if (vdf_nomeLista_(ctx, c2.idList) === RC.LISTA_FIM) {
      var lib = rc_liberarEncerrado_(c2, ctx, token, me.username);
      if (lib.movido) movido = lib.movido; else segura = rc_textoSegura_(lib);
    }
    card.idList = c2.idList;
  } catch (e) { console.log('devolução sem NF/coluna: ' + e); }
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '↩️ **DEVOLUÇÃO SEM NOTA** — ' + me.fullName + (movido ? ' → **' + movido + '**' : '') +
      '\n- ' + d.peca + (forn ? ' (' + forn + ')' : '') + ' — peça devolvida; a diretoria dispensou a NF de devolução.' +
      '\n- Motivo: ' + motivo.slice(0, 300) + (segura ? '\n⏳ O card fica em **' + RC.LISTA_FIM + '**: ' + segura : '') } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, peca: d.peca, pendentes: rc_devolucoesPendentes_(card).length - 1, lista: movido || vdf_nomeLista_(ctx, card.idList) };
}

/** 21/10/2026 (Weslley: "os que ainda não foram entregues dá pra incluir") — diretoria inclui no checklist DEVOLUÇÕES uma devolução
 *  feita antes do controle existir (ou registrada fora do formulário). p = {shortLink, peca, fornecedor, valor, data:'aaaa-mm-dd', motivo, fo} */
/** 27/10/2026 (diretoria): reavalia a coluna de um card pelo caminho oficial (licença das travas) — inclusive card em ENCERRADO
 *  com peça sem decisão (ATP5105). p = {shortLink}. Devolve {movido, lista}. */
function vdf_reavaliarColuna(token, p) {
  var me = vdf_usuario_(token);
  if (!vdf_ehAutorizador_(me)) return { ok: false, faltas: ['Só a diretoria reavalia a coluna.'] };
  p = vdf_entrada_(p);
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,idList,shortLink,shortUrl' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  var movido = '';
  try { movido = rc_reavaliarColuna_(card.id, token, me.username, { reavaliar: true }); } catch (e) { return { ok: false, faltas: ['Não consegui reavaliar: ' + e] }; }
  var ctx = vd_contexto_();
  return { ok: true, url: card.shortUrl, nome: card.name, movido: movido, lista: movido || vdf_nomeLista_(ctx, card.idList) };
}
function vdf_incluirDevolucao(token, p) {
  var me = vdf_usuario_(token);
  if (!vdf_ehAutorizador_(me)) return { ok: false, faltas: ['Só a diretoria inclui devolução antiga.'] };
  p = vdf_entrada_(p);
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (!String(p.peca || '').trim() || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.data || ''))) return { ok: false, faltas: ['Informe a peça e a data da devolução.'] };
  var dt = p.data.split('-'), quando = new Date(+dt[0], +dt[1] - 1, +dt[2], 12);
  var nomeIt = String(p.peca).trim() + (p.fo ? '' : ' - ' + String(p.fornecedor || '?').trim() + (p.valor ? ' - R$ ' + String(p.valor).trim() : ''));
  var ja = rc_devolucoes_(card).some(function (d) { return d.peca === String(p.peca).trim(); });
  if (ja) return { ok: false, faltas: ['Esta peça já está no checklist DEVOLUÇÕES.'] };
  var novo = rc_registrarDevolucao_(card, { nome: nomeIt }, String(p.motivo || '').trim(), !!p.fo, token, quando);
  if (!novo) return { ok: false, faltas: ['Controle de devoluções desligado neste quadro.'] };
  try { ev_registrar_('DEVOLUÇÃO', card, me.username, [{ peca: String(p.peca).trim(), fornecedor: p.fo ? 'SEGURADORA (FO)' : String(p.fornecedor || ''), detalhe: 'incluída no checklist DEVOLUÇÕES (devolvida ' + dt[2] + '/' + dt[1] + ')' }], { detalhe: 'inclusão pela diretoria' }); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, item: novo.name };
}

/** 12/11/2026 (Weslley, RHZ4D88: a seguradora mandou a grade e o recobrimento que a oficina já tinha resolvido; as peças ficaram
 *  no estoque esperando o fornecedor recolher e o card não tinha onde registrar isso). Peça da SEGURADORA que chegou sem estar em
 *  nenhum orçamento do card: entra no checklist DEVOLUÇÕES como "↩️ PEÇA - SEGURADORA (FO) · chegou dd/MM (motivo) · aguardando NF"
 *  e fecha pela seção "Devoluções ao fornecedor — NF" (nº da NF ou do comprovante de coleta). Quem registra: quem pode receber
 *  no card. O card não muda de coluna por isto. p = {shortLink, peca, motivo, local, data:'aaaa-mm-dd'} */
function vdf_incluirColetaFo(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due' } });
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (!vdf_podeReceber_(me, card)) return { ok: false, faltas: ['Sua conta (' + me.username + ') não registra recebimento neste card.'] };
  var peca = vd_semAcento_(String(p.peca || '')).replace(/[^A-Z0-9 \-\/.,]/g, ' ').replace(/\s+-\s+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  var motivo = String(p.motivo || '').replace(/\s*\n\s*/g, ' ').replace(/[·()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 44);
  var local = rc_normLocal_(p.local), faltas = [];
  if (peca.length < 3) faltas.push('Escreva qual peça chegou (código e nome).');
  if (!motivo) faltas.push('Escreva por que a peça vai voltar (ex.: seguradora mandou a mais; a oficina já tinha a peça).');
  if (p.data && !/^\d{4}-\d{2}-\d{2}$/.test(String(p.data))) faltas.push('Data da chegada inválida.');
  else if (p.data && new Date(p.data + 'T12:00:00').getTime() > Date.now() + 864e5) faltas.push('Data da chegada no futuro (' + p.data + ') — confira.');
  if (peca && rc_devolucoes_(card).some(function (d) { return !d.ok && vd_semAcento_(d.peca) === peca; })) faltas.push('Esta peça já está nas devoluções deste card.');
  if (faltas.length) return { ok: false, faltas: faltas };
  var quando = rc_data_(p.data), dd = Utilities.formatDate(quando, 'America/Sao_Paulo', 'dd/MM');
  var novo = rc_registrarDevolucao_(card, { nome: peca }, (local ? 'em ' + local + ' — ' : '') + motivo, true, token, quando, { verbo: 'chegou' });
  if (!novo) return { ok: false, faltas: ['O controle de devoluções está desligado neste quadro.'] };
  if (local) { try { rc_guardarLocais_([local]); } catch (e) {} }
  var placa = ''; try { placa = vd_placaDoTexto_(card.name) || ''; } catch (e) {}
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '📦↩️ **PEÇA DA SEGURADORA FORA DO ORÇAMENTO** — ' + me.fullName + (placa ? ' · ' + placa : '') +
      '\n- ' + peca + ' — chegou em ' + dd + (local ? ' · 📍 ' + local : '') + '\n📝 ' + motivo +
      '\n_Aguardando coleta: fica no checklist DEVOLUÇÕES até informar a NF ou o comprovante de coleta (aba 📦 Recebimento → Devoluções ao fornecedor)._' } }, token);
  } catch (e) {}
  try { ev_registrar_('DEVOLUÇÃO FO', card, me.username, [{ peca: peca, fornecedor: 'SEGURADORA (FO)', detalhe: 'chegou fora do orçamento em ' + dd + (local ? ' · ' + local : '') + ' — aguardando coleta: ' + motivo }], { detalhe: 'peça da seguradora fora do orçamento' }); } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, peca: peca, lista: vdf_nomeLista_(vd_contexto_(), card.idList) };
}
