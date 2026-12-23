/* ============================ PEÇAS PARA O CARD DE RETORNO (23/12/2026) ============================
 * O formulário abre um card de RETORNO levando peças de um card que já existe (camada "PEÇAS PARA O RETORNO" do Formulario.html):
 *   copia     = a peça fica no card de origem e vai também para o retorno;
 *   transfere = a peça sai do card de origem.
 * Antes a TELA regravava o card de origem depois de criar o retorno, com a lista de peças que tinha lido ao abrir. A avaliação
 * independente reproduziu peça sumindo dos dois cards (duas linhas de mesmo código), mudança de colega desfeita, nota de
 * refaturamento perdida, foto do retorno indo para a origem e, com a resposta perdida, a tela dizendo o contrário do que ocorreu.
 * Agora vai tudo no MESMO vdf_salvar que cria o retorno (p.levar), com o card de origem lido na hora:
 *   1. rt_plano_ confere antes de criar qualquer coisa — peça que mudou, foi autorizada ou não está mais lá: recusa e nada é gravado;
 *   2. rt_tirar_ tira da origem só as LINHAS escolhidas (quantidade menor no retorno: a diferença fica na origem);
 *   3. rt_cotacoes_ leva as cotações (só compras/diretoria lança cotação — regra de sempre).
 * p.levar = { origem: shortLink, itens: [{ acao, de: {peça na origem}, para: {peça no retorno} }] } */

function rt_num_(v) { var n = parseFloat(String(v == null || v === '' ? 1 : v).replace(',', '.')); return isNaN(n) || n <= 0 ? 1 : n; }

/** Linhas do bloco PEÇAS com a peça já lida: [{peca, idx (linha no bloco), nao}] — na ordem do card. */
function rt_linhas_(card, an) {
  var lp = vd_linhasPecas_(an.div.bloco), ip = 0, inao = 0;
  return lp.linhas.map(function (l, k) {
    var sig = vd_sigItem_(l), p = an.pecas[ip];
    if (p && p.sig === sig) { ip++; return { peca: p, idx: lp.idx[k], nao: false }; }
    return { peca: an.naoComprar[inao++] || {}, idx: lp.idx[k], nao: true };
  });
}

/** A linha da origem que é esta peça: mesma chave e mesma situação (complemento, particular); entre iguais, a mais parecida
 *  (quantidade, descrição, marca, valor). Nunca devolve linha já usada. */
function rt_achar_(de, linhas, card, an) {
  var k = vd_chavePeca_(de), t = function (v) { return vd_semAcento_(String(v || '')).replace(/\s+/g, ' ').trim(); }, melhor = null, pontos = -1;
  linhas.forEach(function (l) {
    var x = l.peca;
    if (l.nao || l.usada || !k || vd_chavePeca_(x) !== k || !!x.complemento !== !!de.complemento || vdf_pecaParticular_(x, card, an) !== !!de.particular) return;
    var n = (rt_num_(x.qtd) === rt_num_(de.qtd) ? 4 : 0) + (t(x.descricao) === t(de.descricao) ? 4 : 0) + (t(x.marca) === t(de.marca) && t(x.categoria) === t(de.categoria) ? 4 : 0)
      + (vd_valorOrcTxt_(x.valorOrc) === vd_valorOrcTxt_(de.valorOrc) ? 1 : 0) + (t(x.obs) === t(de.obs) ? 1 : 0);
    if (n > pontos) { pontos = n; melhor = l; }
  });
  if (melhor) melhor.usada = true;
  return melhor;
}

/** Lê o card de origem agora e diz o que vai acontecer. Não grava nada. faltas = motivo para não criar o retorno. */
function rt_plano_(p, me, token) {
  var lv = p.levar || {}, sl = String(lv.origem || '');
  if (!/^[A-Za-z0-9]{6,24}$/.test(sl)) throw new Error('Card de origem inválido.');
  var card = vdf_comCompleta_(vd_api_('/cards/' + sl, { query: { fields: 'name,desc,idBoard,idList,shortLink,shortUrl,labels,closed', checklists: 'all', checkItem_fields: 'name,state,due' } }));
  if (card.idBoard !== sg_idQuadro_()) throw new Error('O card de origem não é do quadro do formulário.');
  if (vdf_cardProtegido_(card.name)) return { faltas: ['O card de origem é o card fixo do quadro.'] };
  var r = { card: card, faltas: [], sumiram: [], copia: [], transf: [], jaComprada: [], tirar: [], cots: [], obs: [] };
  var an = r.an = vd_analisar_(card.desc, card.name);
  if (card.closed) r.faltas.push('O card ' + card.name + ' foi arquivado depois que você montou o retorno.');
  if (!vd_mesmaPlaca_(an.dados.placa || '', vd_normPlaca_(p.dados && p.dados.placa) || '')) r.faltas.push('A placa do retorno é diferente da placa do card ' + card.name + '.');
  var auts = vd_autorizacoesDaDescricao_(card.desc, an.pecas);
  var linhas = r.linhas = rt_linhas_(card, an), dir = vdf_ehAutorizador_(me), chNova = {};
  if ((lv.itens || []).length > 80) { r.faltas.push('São ' + lv.itens.length + ' peças: leve no máximo 80 de cada vez para o retorno.'); return r; }   // cortar a lista deixava peça nos dois cards
  (lv.itens || []).forEach(function (it) {
    if (!it || !it.de || !it.para) return;
    var l = rt_achar_(it.de, linhas, card, an), nome = vd_nomePeca_(it.de);
    if (!l) { r.sumiram.push(nome); return; }   // vale também para "copia": a peça pode ter sido corrigida na origem
    var trava = vdf_travaPeca_(l.peca, auts, card), ch = vd_chavePeca_(l.peca);
    if (it.acao === 'transfere' && trava === 'COMPRADA') { r.jaComprada.push(nome); r.copia.push(nome); }   // comprada no meio: fica na origem, a compra é de lá
    else if (it.acao === 'transfere' && trava && !dir) { r.faltas.push(nome + ': foi autorizada no card ' + card.name + ' — só a diretoria tira de lá.'); return; }
    else if (it.acao === 'transfere') {
      var q0 = rt_num_(l.peca.qtd), q1 = rt_num_(it.para.qtd), resta = Math.round((q0 - q1) * 100) / 100;
      r.tirar.push({ linha: l, resta: resta > 0 ? resta : 0 });
      r.transf.push(nome + (resta > 0 ? ' (' + q1 + ' de ' + q0 + ')' : ''));
    } else r.copia.push(nome);
    if (!chNova[ch]) chNova[ch] = vd_chavePeca_(it.para);
  });
  if (r.sumiram.length) {   // resposta perdida e a pessoa enviou de novo: diz qual retorno já existe
    var ja = [];
    try { ja = vdf_buscarPlaca(token, an.dados.placa).filter(function (c) { return !c.arquivado && c.shortLink !== card.shortLink && /RETORNO/i.test(c.nome || ''); }); } catch (e) {}
    r.faltas.push(r.sumiram.join('; ') + (r.sumiram.length > 1 ? ': não estão mais' : ': não está mais') + ' no card ' + card.name + '. ' +
      (ja.length ? 'Já existe o card ' + ja.map(function (c) { return c.nome + ' (' + c.lista + ')'; }).join(' e ') + ': veja se a peça já está lá, antes de criar outro.' : 'Alguém mudou o card depois que você abriu: abra de novo e confira.'));
  }
  if (r.tirar.length) {
    var saem = r.tirar.filter(function (x) { return !x.resta; }).length;
    var temFo = /(^|\n)FORNECIMENTO\b/i.test(vd_limpar_(an.div.bloco)) || (card.checklists || []).some(function (k) { return /^(FORNECIMENTO|PAGAS)/i.test(String(k.name || '').trim()) && (k.checkItems || []).length; });
    if (saem >= linhas.length && !temFo) r.faltas.push('O card ' + card.name + ' ficaria sem nenhuma peça. Deixe pelo menos uma lá.');
  }
  var ct = vd_cotacoesDaDescricao_(card.desc, an.pecas), vBR = function (n) { return (Math.round(+n * 100) / 100).toFixed(2).replace('.', ','); };
  r.cots = (ct.cotacoes || []).filter(function (q) { return q && chNova[q.chave]; }).map(function (q) {
    var o = { chave: chNova[q.chave], fornecedor: q.fornecedor, tipo: q.tipo || '', marca: q.marca || '', valor: vBR(q.custo ? q.custo.peca : q.valor), dias: q.dias === '' || q.dias == null ? '' : String(q.dias), link: q.link || '', nota: q.nota || '' };
    if (q.custo) { o.frete = q.custo.frete ? vBR(q.custo.frete) : ''; o.impostos = q.custo.imp ? vBR(q.custo.imp) : ''; }
    return o;
  });
  r.obs = (ct.obs || []).filter(function (o) { return o && chNova[o.chave]; }).map(function (o) { return { chave: chNova[o.chave], texto: o.texto }; });
  return r;
}

/** Linhas da observação do retorno: de onde cada peça veio. */
function rt_obs_(r) {
  return (r.copia.length ? ' · PEÇAS COPIADAS DO CARD ANTERIOR: ' + r.copia.join('; ') : '') + (r.transf.length ? ' · PEÇAS TRANSFERIDAS DO CARD ANTERIOR: ' + r.transf.join('; ') : '');
}

/** Retorno criado: tira as peças do card de origem (lido de novo). Devolve o plano que valeu; erro = nada saiu. */
function rt_tirar_(p, me, token, novo, ctx) {
  var r = rt_plano_(p, me, token);
  if (r.faltas.length) throw new Error(r.faltas.join(' · '));
  if (!r.tirar.length) return r;
  var card = r.card, div = r.an.div, linhas = div.bloco.split('\n'), fora = {};
  r.tirar.forEach(function (x) {
    if (!x.resta) { fora[x.linha.idx] = 1; return; }
    var q = {}; Object.keys(x.linha.peca).forEach(function (k) { q[k] = x.linha.peca[k]; }); q.qtd = String(x.resta);
    linhas[x.linha.idx] = vd_linhaPeca_(q, 0);
  });
  var n = 0, ultima = -1, saiu = [];
  r.linhas.forEach(function (l) { ultima = Math.max(ultima, l.idx); if (!fora[l.idx]) { linhas[l.idx] = linhas[l.idx].replace(/^\s*(?:\d+\s*[.)\-]|[-•*])\s*/, ''); linhas[l.idx] = (++n) + '. ' + linhas[l.idx]; } });
  linhas.forEach(function (l, i) { if (!fora[i]) saiu.push(l); if (i === ultima && !n) saiu.push('_nenhuma peça pela oficina — somente fornecimento da seguradora_'); });
  var bloco = saiu.join('\n').replace(/\s+$/, '');
  vd_backup_(card, 'peças levadas para o retorno ' + novo.shortLink + ' por ' + me.username);
  try { vd_gravarDesc_(card.id, bloco + '\n\n' + (div.temMarcador ? div.resto : VD.MARCADOR), token); }
  catch (e) {   // resposta perdida: só diz que não saiu depois de olhar o card
    var ln = function (b) { return vd_linhasPecas_(b).linhas.map(function (l) { return String(l).replace(/^\s*(?:\d+\s*[.)\-]|[-•*])\s*/, '').trim(); }).join('\n'); };
    var ver = vd_api_('/cards/' + card.id, { query: { fields: 'name,desc' } });
    if (ln(vd_analisar_(ver.desc, ver.name).div.bloco) !== ln(bloco)) throw e;
  }
  var lista = vdf_nomeLista_(ctx, card.idList);
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '➡️ **PEÇAS TRANSFERIDAS PARA O RETORNO** — ' + me.fullName + ' (' + me.username + '): ' + r.transf.join('; ') + ' · [' + novo.name + '](' + novo.shortUrl + ')' } }, token);
  } catch (e) { console.log('retorno/comentário: ' + e); }
  try { ev_registrar_('PEDIDO EDITADO', card, me.username, r.tirar.map(function (x) { return ev_peca_(x.linha.peca); }), { detalhe: 'transferida para o retorno ' + novo.shortLink }); } catch (e) {}
  try {
    if (vdf_ehPosCotacao_(lista)) { vd_pkSet_(card.id, vd_linhasConsultor_(bloco).map(vd_sigItem_)); rc_reavaliarColuna_(card.id, token, me.username); }
    else if (card.idList === ctx.listas[VD.LISTA_COTACAO] || card.idList === ctx.listas[VD.LISTA_FALTA]) {
      var c2 = vd_api_('/cards/' + card.id, { query: { fields: 'name,desc,idList,shortLink,shortUrl,dateLastActivity,labels', attachments: 'true', attachment_fields: 'name,fileName,mimeType,isUpload,bytes,url,date' } });
      vd_conferirCard_(c2, ctx); vd_marcar_(c2);
    }
  } catch (e) { console.log('retorno/coluna da origem: ' + e); }
  return r;
}

/** Cotações das peças levadas, gravadas como "salvar parcial" (o retorno fica em EM COTAÇÃO para o comprador conferir). */
function rt_cotacoes_(r, novo, token) {
  if (!r.cots.length && !r.obs.length) return { n: 0 };
  var c = vdf_comCompleta_(vd_api_('/cards/' + novo.id, { query: { fields: 'name,desc' } })), tem = {};
  vd_analisar_(c.desc, c.name).pecas.forEach(function (x) { tem[vd_chavePeca_(x)] = 1; });
  var cots = r.cots.filter(function (q) { return tem[q.chave]; }), obs = r.obs.filter(function (o) { return tem[o.chave]; });
  if (!cots.length && !obs.length) return { n: 0 };
  var g = vdf_salvarCotacao(token, { shortLink: novo.shortLink, cotacoes: cots, nt: [], obs: obs, semCot: [], remover: [], parcial: true });
  return g && g.ok ? { n: cots.length } : { n: 0, falta: ((g && g.faltas) || ['erro ao gravar']).join(' · ') };
}

/** Depois que o retorno nasceu: tira da origem e leva as cotações. Falha não derruba o retorno (já criado): vai na resposta e no card. */
function rt_concluir_(p, plano, me, token, novo, ctx) {
  var out = { origem: plano.card.name, url: plano.card.shortUrl, transferidas: [], copiadas: plano.copia, jaComprada: plano.jaComprada, cotacoes: 0, erro: '', faltaCot: '' };
  try { var r = rt_tirar_(p, me, token, novo, ctx); out.transferidas = r.transf; out.copiadas = r.copia; out.jaComprada = r.jaComprada; }
  catch (e) {
    out.erro = String((e && e.message) || e).slice(0, 300);
    if (plano.transf.length) {
      out.naoSairam = plano.transf;
      try { vd_api_('/cards/' + novo.id + '/actions/comments', { method: 'post', payload: { text: '⚠️ **PEÇAS NOS DOIS CARDS** — o retorno foi criado, mas estas peças não saíram do card [' + plano.card.name + '](' + plano.card.shortUrl + '): ' + plano.transf.join('; ') + '. Tirar de lá pelo ✏️ EDITAR/INCLUIR PEÇA para não comprar duas vezes.' } }, token); } catch (e2) {}
    }
  }
  try { var q = rt_cotacoes_(plano, novo, token); out.cotacoes = q.n; out.faltaCot = q.falta || ''; }
  catch (e) { out.faltaCot = String((e && e.message) || e).slice(0, 200); }
  return out;
}
