/**
 * FORMULÁRIO DE PEDIDO DE PEÇA (web app)
 * O consultor entra com a própria conta do Trello; o card é criado/alterado
 * no nome dele. Usa as funções vd_ de Validacao.gs e Orcamento.gs.
 * Funções chamadas pela página começam com vdf_ (sem "_" no fim).
 */

function doGet(e) {
  var t = HtmlService.createTemplateFromFile('Formulario');
  t.cfg = {
    chave: vd_cred_().key,
    urlApp: vd_prop_('VD_URL_FORM', VD.URL_FORM),
    teste: vd_board_() === VD.BOARD_PADRAO,
    tipos: VD.TIPOS,
    categPneu: VD.CATEG_PNEU
  };
  return t.evaluate()
    .setTitle('Pedido de Peça — Unity')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ---------- API JSON para o formulário hospedado no GitHub Pages (powerup/formulario.html) ----------
 * POST com corpo text/plain {fn, args}; responde {ok:true, r} ou {ok:false, erro}.
 * Só as funções vdf_ públicas passam. Sem OPTIONS/preflight: por isso text/plain. */
var VDF_API = ['vdf_servidorProps', 'vdf_limparCardRotina', 'vdf_rotinaPecasBase', 'vdf_orcamentosSemCard', 'vdf_abrir', 'vdf_iniciar', 'vdf_buscarPlaca', 'vdf_carregarCard', 'vdf_lerDocumento',
  'vdf_salvarCotacao', 'vdf_salvarCompra', 'vdf_salvar', 'vdf_subirArquivo', 'vdf_lerAnexoCard', 'vdf_autorizar', 'vdf_devolverCotacao', 'vdf_salvarRecebimento', 'vdf_indicarNota', 'vdf_compraSemNota', 'vdf_cotacaoIndisponivel', 'vdf_compararComplemento', 'vdf_alterarPrevisao', 'vdf_atualizarFornecimento', 'vdf_lerFornecimento', 'vdf_lerFornecimentoAnexo', 'vdf_avisarSolicitante', 'vdf_marcarOrdemAutorizada', 'vdf_padronizarAnexos', 'vdf_padronizarQuadro', 'vdf_padronizarQuadroStatus', 'vdf_textoAnexo', 'vdf_removerRepetidos', 'vdf_consumo', 'vdf_valoresOrcamento', 'vdf_treinoLeitor', 'vdf_treinoResumo', 'vdf_treinoAmostrar', 'vdf_treinoAvaliar', 'vdf_treinoAssinatura', 'vdf_cancelarCompra', 'vdf_salvarRetirada', 'vdf_testeMarcar', 'vdf_propsServidor', 'vdf_anexosAntigosCard', 'vdf_previaFornecimento', 'vdf_foRevertidas', 'vdf_foRevertidaDevolvida', 'vdf_incluirColetaFo', 'vdf_corrigirPeca', 'vdf_fotosCard', 'vdf_fotoCard', 'vdf_definirCapa', 'vdf_ocrServidor', 'vdf_renomearPagas', 'vdf_encerrarSemPecas', 'vdf_salvarDevolucao', 'vdf_cancelarDevolucao', 'vdf_dispensarNfDevolucao', 'vdf_enviarDiretoria', 'vdf_incluirDevolucao', 'vdf_reavaliarColuna', 'vdf_varrerTrocasCodigo'];

/* ---------- repasse ao servidor (23/12/2026, Weslley: "corrigir a causa") ----------
   Rotina que gravava direto neste endereço mudava a memória do robô sem o servidor saber: a cópia dele (até 5 min) ficava velha,
   a gravação seguinte no mesmo card podia apagar a ligação nota ↔ peça, e o banco ficava diferente do Google. Agora, com o robô
   no servidor, a gravação que chega aqui é repassada a ele. Grava aqui só quando é CERTO que o servidor não gravou: não
   respondeu à sonda (nada foi enviado), disse "nada gravado", recusou o tamanho ou nunca recebeu o pedido (rid descartado).
   Na dúvida pergunta pelo rid e, sem resposta, manda conferir o card — nunca grava duas vezes. Desligar: VD_REPASSE = NAO. */
var VDF_SERVIDOR = 'https://compra-peca-858550421734.southamerica-east1.run.app/api?quadro=principal&grava=1';
var VDF_REPASSE = { passo: 3000, mudo: 40000, total: 200000 };
/** Ficam no Google: leituras, o que o próprio servidor chama aqui (repassar daria volta sem fim) e o que cria acionador. */
var VDF_SO_GOOGLE = ['vdf_servidorProps', 'vdf_propsServidor', 'vdf_ocrServidor', 'vdf_iniciar', 'vdf_abrir', 'vdf_buscarPlaca', 'vdf_carregarCard',
  'vdf_lerDocumento', 'vdf_lerAnexoCard', 'vdf_lerFornecimento', 'vdf_lerFornecimentoAnexo', 'vdf_textoAnexo', 'vdf_valoresOrcamento', 'vdf_previaFornecimento',
  'vdf_compararComplemento', 'vdf_fotosCard', 'vdf_fotoCard', 'vdf_foRevertidas', 'vdf_consumo', 'vdf_padronizarQuadro', 'vdf_padronizarQuadroStatus',
  'vdf_treinoLeitor', 'vdf_treinoResumo', 'vdf_treinoAmostrar', 'vdf_treinoAvaliar', 'vdf_treinoAssinatura'];
function vdf_postServidor_(corpo) {
  var r = qt_fetch_(VDF_SERVIDOR, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify(corpo), muteHttpExceptions: true });
  var j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  return { status: r.getResponseCode(), j: j && typeof j === 'object' && 'ok' in j ? j : null };
}
/** Resposta do servidor ({ok, r|erro}) ou null = não passou por lá, gravar aqui. */
function vdf_repassar_(fn, args, rid) {
  if (VDF_SO_GOOGLE.indexOf(fn) >= 0 || !vd_roboNoServidor_() || vd_prop_('VD_REPASSE', 'SIM') === 'NAO') return null;
  try {   // sonda sem número de pedido: só vê se o servidor responde, não registra nada
    var s = vdf_postServidor_({ fn: 'vdf_estadoPedido' });
    if (s.status !== 200 || !s.j || !s.j.ok) return null;
  } catch (e) { return null; }
  rid = rid || Utilities.getUuid();
  var nada = function (j) { return !j.ok && /nada gravado/i.test(j.erro || ''); };
  try {
    var x = vdf_postServidor_({ fn: fn, args: args, rid: rid });
    if (x.status === 413) return null;
    if (x.status < 500 && x.j && (x.j.ok || !/^Erro no servidor/.test(x.j.erro || ''))) return nada(x.j) ? null : x.j;
  } catch (e) { console.log('repasse ' + fn + ': ' + e); }
  var ini = Date.now(), ultima = ini;
  while (Date.now() - ultima < VDF_REPASSE.mudo && Date.now() - ini < VDF_REPASSE.total) {
    var est = null;
    try { var q = vdf_postServidor_({ fn: 'vdf_estadoPedido', rid: rid }); est = q.j && q.j.ok && q.j.r; } catch (e) {}
    if (est && est.estado === 'nada') return null;
    if (est && est.estado === 'feito') { try { var f = JSON.parse(est.resposta); return nada(f) ? null : f; } catch (e) {} }
    if (est && est.estado === 'rodando') ultima = Date.now();
    Utilities.sleep(VDF_REPASSE.passo);
  }
  return { ok: false, erro: 'Não consegui confirmar se a gravação entrou (servidor sem resposta). Confira o card no Trello antes de enviar de novo.' };
}

function doPost(e) {
  var out, rid = '', cache = null;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = String(req.fn || '');
    if (VDF_API.indexOf(fn) < 0) throw new Error('Função não permitida: ' + fn);
    if (qt_pausada_()) throw new Error('⏸️ O Google limitou as chamadas do sistema por hoje (cota diária). Nada se perdeu — tente de novo em ' + Utilities.formatDate(new Date(qt_pausadaAte_()), 'America/Sao_Paulo', 'HH:mm') + '; o sistema volta sozinho.');
    qt_parte_('formulário ' + fn);
    /* rid = número do pedido que grava. Às vezes o Google trava uma chamada ~2 min
     * (DEADLINE_EXCEEDED ao carregar o projeto) e o formulário tenta de novo com o mesmo rid:
     * se a primeira chegou a rodar, devolve o mesmo resultado em vez de gravar duas vezes. */
    rid = /^[\w-]{8,64}$/.test(String(req.rid || '')) ? 'vdf_rid_' + req.rid : '';
    if (rid) {
      cache = CacheService.getScriptCache();
      var prev = cache.get(rid);
      for (var k = 0; prev === 'RODANDO' && k < 20; k++) { Utilities.sleep(1500); prev = cache.get(rid); }
      if (prev === 'RODANDO') throw new Error('O pedido anterior ainda está sendo gravado. Aguarde um minuto e confira o card antes de repetir.');
      if (prev) return ContentService.createTextOutput(prev).setMimeType(ContentService.MimeType.JSON);
      cache.put(rid, 'RODANDO', 300);
    }
    VD_NO_FORM = true; VD_COMENT_FALHOU = []; VD_COMENT_DUVIDA = false;
    out = vdf_repassar_(fn, req.args || [], rid ? String(req.rid) : '');   // 23/12/2026: quem grava é o servidor; null = grava aqui mesmo
    if (!out) {
      var r = globalThis[fn].apply(null, req.args || []);
      if (VD_COMENT_FALHOU.length && r && typeof r === 'object' && !Array.isArray(r) && r.ok !== false) { r.semComentario = VD_COMENT_FALHOU.join('\n\n').slice(0, 15000); if (VD_COMENT_DUVIDA) r.comentarioIncerto = true; }   // gravou, mas a equipe não foi avisada no card (23/12/2026)
      out = { ok: true, r: r === undefined ? null : r };
    }
  } catch (err) {
    out = { ok: false, erro: String((err && err.message) || err) };
  } finally {
    VD_NO_FORM = false;
    try { sg_destravar_(); } catch (e3) {}   // trava por card (10/10/2026)
  }
  try { qt_registrar_('formulário'); } catch (e2) {}
  var txt = JSON.stringify(out);
  if (rid && cache) {
    try { if (out.ok && txt.length < 90000) cache.put(rid, txt, 600); else cache.remove(rid); } catch (e2) {}
  }
  return ContentService.createTextOutput(txt).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- servidor próprio (10/10/2026, Weslley autorizou) ----------
   O servidor próprio LÊ o quadro principal (abrir formulário, carregar card) e precisa das listas e configurações que só
   existem aqui nas Propriedades do Script — sem elas, por exemplo, as sugestões de local de estoque e de quem retira vinham
   vazias. Só leitura, só as chaves abaixo (nunca token/chave do Trello), e só para quem é membro do quadro. */
var VDF_PROPS_SERVIDOR = ['RC_LOCAIS', 'RC_QUEM', 'VD_COMPRADORES', 'VD_AUTORIZADORES', 'FAT_USUARIOS', 'DU_EXTRAS', 'DU_REMOVER',
  'VD_DIAS_UTEIS', 'SLA_DIAS_COTAR', 'SLA_DIAS_AUTORIZAR', 'SLA_DIAS_RECEBER', 'SLA_DIAS_FATURAR', 'SLA_REPETIR_DU', 'TST_CARDS',
  'VD_FIXO', 'VD_VITRINE', 'VD_TRAVA_DESC'];
/**
 * 17/10/2026 — gravações do quadro principal pelo servidor (passo 2 da virada): o servidor roda o mesmo código e precisa ver e
 * gravar as MESMAS propriedades do robô (assinaturas da TRAVA VD_DESC_*, marcadores, travas de duplicata). Só a conta do
 * próprio robô (o token do script) pode usar. op = {ler:true} → todas as propriedades; op = {set:{k:v}, del:[k]} → grava com a
 * trava do script (a mesma do robô e do formulário).
 */
function vdf_servidorProps(token, op) {
  var me = vdf_usuario_(token), dono = vd_api_('/members/me', { query: { fields: 'id' } });
  if (!me || !dono || me.id !== dono.id) throw new Error('Só o servidor (conta do robô).');
  var p = PropertiesService.getScriptProperties();
  op = op || {};
  if (op.ler) return p.getProperties();
  // 17/10/2026: e-mails do robô rodando no servidor (alarmes, relatório diário) saem pela conta do robô
  if (op.emails && op.emails.length) {
    op.emails.slice(0, 20).forEach(function (m) {
      var o = { to: String(m.para || ''), subject: String(m.assunto || ''), body: String(m.corpo || '') };
      if (m.html) o.htmlBody = String(m.html);
      if (m.nome) o.name = String(m.nome);
      if (o.to) MailApp.sendEmail(o);
    });
    if (!op.set && !op.del && !op.cache) return { ok: true, emails: op.emails.length };
  }
  // 17/10/2026: licenças das travas do robô gravadas pelo servidor (ck_* = lista de horários, junta com a que já existe)
  if (op.cache) {
    var cs = CacheService.getScriptCache(), ks = Object.keys(op.cache), atual = cs.getAll(ks), nc = 0;
    ks.forEach(function (k) {
      if (!/^(ck_|st_ok_|tr_rec_)/.test(k)) return;
      var x = op.cache[k] || {}, v = String(x.v || '');
      if (/^(ck_|tr_rec_)/.test(k)) { var a1 = [], a2 = []; try { a1 = JSON.parse(atual[k] || '[]'); } catch (e) {} try { a2 = JSON.parse(v || '[]'); } catch (e) {}
        v = JSON.stringify(a1.concat(a2).filter(function (t, i, arr) { return arr.indexOf(t) === i; }).slice(/^ck_/.test(k) ? -40 : -12)); }
      // 19/10/2026: licença de coluna é contador — a do servidor SOMA à que já está aqui (a do robô não se perde)
      if (/^st_ok_/.test(k)) v = String((parseInt(atual[k], 10) || 0) + 1);
      cs.put(k, v, Math.min(+x.seg || 600, 21600)); nc++;
    });
    if (!op.set && !op.del) return { ok: true, cache: nc };
  }
  // 17/10/2026: o ciclo do robô segura a trava do script por minutos — esperar por ela fazia a devolução falhar (VD_DESC não
  // chegava). Tenta a trava por 3 s e grava de qualquer jeito (setProperties é atômico por chamada).
  var lock = LockService.getScriptLock(), travou = false;
  try { travou = lock.tryLock(3000); } catch (e) {}
  try {
    var set = op.set || {}, n = 0;
    if (Object.keys(set).length) { p.setProperties(set, false); n += Object.keys(set).length; }
    (op.del || []).forEach(function (k) { p.deleteProperty(k); n++; });
    return { ok: true, n: n, trava: travou };
  } finally { if (travou) lock.releaseLock(); }
}

function vdf_propsServidor(token) {
  vdf_usuario_(token);
  var p = PropertiesService.getScriptProperties(), out = {};
  VDF_PROPS_SERVIDOR.forEach(function (k) { var v = p.getProperty(k); if (v !== null) out[k] = v; });
  return out;
}

/* ---------- segurança: token do consultor precisa ser membro do quadro ---------- */

function vdf_usuario_(token) {
  if (!token) throw new Error('LOGIN: entre com sua conta do Trello.');
  var me;
  try {
    me = vd_api_('/members/me', { query: { fields: 'fullName,username' } }, token);
  } catch (e) {
    throw new Error('LOGIN: seu acesso ao Trello expirou. Entre de novo.');
  }
  var cache = CacheService.getScriptCache();
  var chave = 'vdf_membros_' + vd_board_();
  var membros = cache.get(chave);
  if (!membros) {
    membros = JSON.stringify(vd_api_('/boards/' + vd_board_() + '/members', { query: { fields: 'username' } }).map(function (m) { return m.id; }));
    cache.put(chave, membros, 600);
  }
  if (JSON.parse(membros).indexOf(me.id) < 0) {
    throw new Error('Sua conta do Trello (' + me.username + ') não participa do quadro. Peça para ser adicionado.');
  }
  VDF_ME = { username: me.username, fullName: me.fullName, token: token };   // 26/10/2026: assinatura "@usuario fez…" dos comentários
  return me;
}

/* 26/10/2026 (Weslley): "registrar os eventos do formulário com o @ de quem fez a alteração — @fulano registrou compra,
 * @fulano alterou o prazo x pelo motivo z". Todo comentário do formulário (postado com o token de quem usa a tela) passa a
 * começar com "@usuario <o que fez> — 📄 **TÍTULO**…"; o "— Nome" depois do título sai (quem fez já está no @).
 * Vale só para comentário com o token de quem está no formulário; comentário do robô fica como está.
 * Desligar: propriedade VD_ASSINAR_COMENT = NAO. */
var VDF_ME = null;
var VDF_ACOES = [
  [/CÓDIGO CORRIGIDO/, 'corrigiu o código'], [/COTAÇÃO DE REGISTRO/, 'registrou cotação (só registro)'],
  [/COTAÇÃO INDISPONÍVEL/, 'marcou cotação indisponível'], [/COTAÇÃO DEVOLVIDA/, 'devolveu para cotação'], [/^COTAÇÃO$/, 'lançou a cotação'],
  [/AUTORIZAÇÃO ALTERADA/, 'alterou a autorização'], [/^AUTORIZADO$/, 'autorizou'], [/Peças marcadas na autorização/i, 'marcou peças na autorização'],
  [/ORDEM AUTORIZADA PENDENTE/, 'conferiu a ordem no Databox'], [/^ORDEM AUTORIZADA$/, 'marcou ordem autorizada'],
  [/^COMPLEMENTAR$/, 'registrou o complementar'], [/^COMPLEMENTO$/, 'marcou complemento'],
  [/COMPRA PARCIAL/, 'registrou compra (parcial)'], [/COMPRA CANCELADA/, 'cancelou a compra'], [/^COMPRA$/, 'registrou compra'],
  [/QUEM PAGA MUDOU/, 'mudou quem paga'], [/PEDIDO EDITADO/, 'editou o pedido'], [/^NÃO COMPRAR$/, 'marcou não comprar'],
  [/Peça removida do pedido/i, 'removeu peça com compra'], [/Peça alterada sem nova cotação/i, 'alterou peça sem nova cotação'],
  [/PREVISÃO ALTERADA/, 'alterou o prazo'], [/^FORNECIMENTO$/, 'atualizou o fornecimento'], [/FO REVERTIDA/, 'registrou FO revertida'],
  [/^RETIRADA$/, 'registrou retirada'], [/NF DE DEVOLUÇÃO/, 'registrou NF de devolução'], [/^RECEBIMENTO$/, 'registrou recebimento'],
  [/^PEÇAS — local/, 'registrou local/devolução de peça'], [/Encerrado sem peças/i, 'encerrou sem peças'], [/Compras do card antigo/i, 'passou as compras para o padrão novo']
];
function vdf_assinarComentario_(texto, token) {
  if (!VDF_ME || !token || token !== VDF_ME.token || !VDF_ME.username || vd_prop_('VD_ASSINAR_COMENT', 'SIM') === 'NAO') return texto;
  var t = String(texto || ''), u = String(VDF_ME.username), nome = String(VDF_ME.fullName || '');
  var m = t.match(/^((?:@[\w.\-]+\s+)*)(\S+\s+)?\*\*([^*\n]+)\*\*/);   // menções já existentes + emoji + **TÍTULO**
  if (!m) return t;
  if (new RegExp('^@' + u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s', 'i').test(t)) return t;   // já assinado
  var titulo = m[3].trim(), acao = '';
  VDF_ACOES.some(function (a) { if (a[0].test(titulo)) { acao = a[1]; return true; } return false; });
  if (!acao) return t;
  var resto = t.slice(m[0].length), esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  if (nome) resto = resto.replace(new RegExp('^\\s*(?:—\\s*|marcad[oa]s? por\\s+)' + esc(nome) + '(?:\\s*\\(' + esc(u) + '\\))?'), '');
  return (m[1] || '') + '@' + u + ' ' + acao + ' — ' + (m[2] || '') + '**' + titulo + '**' + resto;
}

/** Quem pode registrar COMPRA (aba Compra): propriedade VD_COMPRADORES = usernames do Trello separados por vírgula. */
var VDF_COMPRADORES_PADRAO = 'comprasunity,timweslley,christianfarias23';
function vdf_ehComprador_(me) {
  var lista = String(vd_prop_('VD_COMPRADORES', VDF_COMPRADORES_PADRAO)).toLowerCase().split(/[,;\s]+/).filter(String);
  return lista.indexOf(String(me.username || '').toLowerCase()) >= 0;
}

/** Quem autoriza compra: propriedade VD_AUTORIZADORES = usernames separados por vírgula. Pedido PARTICULAR: também o consultor que criou o card. */
var VDF_AUTORIZADORES_PADRAO = 'timweslley,comercialunity,christianfarias23';   // Weslley, Vilson (Comercial Unity) e Cris
function vdf_ehAutorizador_(me) {
  var lista = String(vd_prop_('VD_AUTORIZADORES', VDF_AUTORIZADORES_PADRAO)).toLowerCase().split(/[,;\s]+/).filter(String);
  return lista.indexOf(String(me.username || '').toLowerCase()) >= 0;
}
/** Cotação, compra, cotação indisponível, previsão e fornecimento: setor de compras OU diretoria (diretoria faz tudo). */
function vdf_podeComprar_(me) { return !!me && (vdf_ehComprador_(me) || vdf_ehAutorizador_(me)); }
function vdf_ehParticular_(card, an) {
  return (an.dados.tipo === 'PARTICULAR') || /PARTICULAR/i.test((card.labels || []).map(function (l) { return l.name; }).join(' ')) || /\bPARTICULAR\b/i.test(card.name || '');
}
/** Peça particular? (pedido todo particular, ou peça marcada PARTICULAR dentro do pedido de seguradora) */
function vdf_pecaParticular_(peca, card, an) { return !!(peca && peca.particular) || vdf_ehParticular_(card, an); }

/* ---------- equipe de consultores por unidade (14/10/2026, Weslley) ----------
 * Rondon agora é Jeziel + Edilson (não mais a conta @unitycarservicemarechal); Cascavel é Natan/Laís + Lucas.
 * Qualquer consultor da equipe da unidade do card autoriza as peças particulares e é quem o sistema menciona — inclusive em
 * pedidos antigos abertos por outra conta. Unidade sem equipe: vale quem lançou a peça / criou o card, como antes.
 * Para mudar sem código: propriedade VD_EQUIPES no formato "RONDON: jeziel, edilsontibes1; CASCAVEL: …". */
var VDF_EQUIPES_PADRAO = 'RONDON: jeziel, edilsontibes1; CASCAVEL: laisalmeida9, lucasmoreira50';
function vdf_equipes_() {
  var out = {};
  String(vd_prop_('VD_EQUIPES', VDF_EQUIPES_PADRAO)).split(';').forEach(function (bloco) {
    var m = bloco.match(/^\s*([^:]+):\s*(.*)$/); if (!m) return;
    out[vd_semAcento_(m[1]).trim()] = m[2].toLowerCase().split(/[,\s]+/).map(function (u) { return u.replace(/^@/, '').trim(); }).filter(String);
  });
  return out;
}
var VDF_EQUIPE_MEM = {};
/** Usernames da equipe da unidade do card ([] se a unidade não tem equipe ou o card não tem unidade). */
function vdf_equipeDoCard_(card) {
  if (!card || !card.id) return [];
  if (VDF_EQUIPE_MEM[card.id]) return VDF_EQUIPE_MEM[card.id];
  var eq = [];
  try {
    var d = cf_defs_()['Unidade'];
    if (d) {
      var itens = card.customFieldItems || vd_api_('/cards/' + card.id + '/customFieldItems', { cru: true }) || [];
      var it = itens.filter(function (i) { return i.idCustomField === d.id; })[0], nome = '';
      if (it && it.idValue) Object.keys(d.opcoes).forEach(function (k) { if (d.opcoes[k] === it.idValue) nome = vd_semAcento_(k).trim(); });
      eq = (nome && vdf_equipes_()[nome]) || [];
    }
  } catch (e) { console.log('equipe da unidade: ' + e); }
  VDF_EQUIPE_MEM[card.id] = eq;
  return eq;
}
/* ---------- quem é marcado nos avisos do card aberto pela Rotina (23/12/2026, Weslley: "usuário da casa para Cascavel e Mourão e
 * Jeziel ou Edilson em Rondon") ---------- Só menção: NÃO dá permissão de autorizar peça particular (isso é VD_EQUIPES, acima).
 * Toledo = Mariana e Sidclei (Weslley, 23/12: "os 2"). Mudar sem código: propriedade VD_EQUIPES_AVISO, mesmo formato. */
var VDF_AVISO_PADRAO = 'TOLEDO: marimatos26, sidcleimalmann1; RONDON: jeziel, edilsontibes1; CASCAVEL: cascavelunity; MOURAO: campomouraounitycarservice';
function vdf_casaChave_(nome) {
  var n = vd_semAcento_(nome).trim();
  return /MOUR/.test(n) ? 'MOURAO' : /RONDON|MARECHAL/.test(n) ? 'RONDON' : /CASCAVEL/.test(n) ? 'CASCAVEL' : /TOLEDO/.test(n) ? 'TOLEDO' : n;
}
/** Usernames a marcar. idOpcao = unidade escolhida no pedido (card recém-criado ainda não tem o campo gravado). */
function vdf_avisarCasa_(card, idOpcao) {
  try {
    var nome = '';
    if (idOpcao) { var d = cf_defs_()['Unidade']; if (d) Object.keys(d.opcoes).forEach(function (k) { if (d.opcoes[k] === idOpcao) nome = k; }); }
    if (!nome && card) nome = cf_unidadeDoCard_(card);
    if (!nome) return [];
    var casa = vdf_casaChave_(nome), us = [];
    vd_prop_('VD_EQUIPES_AVISO', VDF_AVISO_PADRAO).split(';').forEach(function (b) {
      var m = b.match(/^\s*([^:]+):\s*(.*)$/); if (!m || vdf_casaChave_(m[1]) !== casa) return;
      us = m[2].toLowerCase().split(/[,\s]+/).map(function (u) { return u.replace(/^@/, ''); }).filter(String);
    });
    return us;
  } catch (e) { console.log('avisar a casa: ' + e); return []; }
}
/** Card aberto pela Rotina? Marca VD_ROTINA_; sem ela (execução que começou antes do card), o comentário de abertura — só se quem criou é da diretoria. */
function vdf_cardDaRotina_(card, criador, props) {
  try { if (props.getProperty('VD_ROTINA_' + card.id)) return true; } catch (e) {}
  if (!criador || !vdf_ehAutorizador_({ username: criador })) return false;
  try {
    return (vd_api_('/cards/' + card.id + '/actions', { query: { filter: 'commentCard', limit: 1000, fields: 'data' } }) || [])
      .some(function (a) { return /Card aberto pela Rotina Unity/.test(((a.data || {}).text) || ''); });
  } catch (e) { return false; }
}
/** Quem marcar num aviso do robô: quem criou o card; card aberto pela Rotina → a casa. Vários vêm como "a @b" (a frase põe o 1º @). */
function vdf_quemAvisar_(card, props) {
  var quem = vd_criador_(card.id);
  try { if (vdf_cardDaRotina_(card, quem, props)) quem = vdf_avisarCasa_(card).join(' @'); } catch (e) {}   // 23/12/2026: usuário da casa (VD_EQUIPES_AVISO)
  return quem;
}
/** Quem autoriza / é avisado pela peça particular: a equipe da unidade; sem equipe, quem lançou a peça (ou criou o card). */
function vdf_donosPart_(card, peca, criador) {
  var eq = vdf_equipeDoCard_(card);
  if (eq.length) return eq.slice();
  var u = (peca && peca.partPor) || criador || '';
  return u ? [u] : [];
}

/** Pode autorizar ESTA peça? Diretoria sempre. Peça particular: também o consultor que a lançou
 *  (ou quem criou o card). Peça da seguradora: só a diretoria. criador = username (opcional, evita nova leitura). */
function vdf_podeAutorizarPeca_(me, card, an, peca, criador) {
  if (!me) return false;
  if (vdf_ehAutorizador_(me)) return true;
  // 24/11/2026 09h29 (Weslley: "não, daí só a diretoria"): card enviado à diretoria (etiqueta APROVAÇÃO DIRETORIA) — o consultor não autoriza mais
  try { if (vdf_naDiretoria_(card)) return false; } catch (e) {}
  if (!vdf_pecaParticular_(peca, card, an)) return false;
  var u = String(me.username || '').toLowerCase();
  if (peca && peca.partPor && peca.partPor === u) return true;
  if (vdf_equipeDoCard_(card).indexOf(u) >= 0) return true;   // consultor da equipe da unidade (14/10/2026)
  if (criador === undefined) { try { criador = vd_criador_(card.id); } catch (e) { criador = ''; } }
  return String(criador || '').toLowerCase() === u;
}

/** Pode abrir a aba Autorizar? (pode autorizar pelo menos uma peça) */
function vdf_podeAutorizar_(me, card, an) {
  if (!me) return false;
  if (vdf_ehAutorizador_(me)) return true;
  var criador; try { criador = vd_criador_(card.id); } catch (e) { criador = ''; }
  try { if (vdf_naDiretoria_(card)) return false; } catch (e) {}   // 24/11/2026: enviado à diretoria — só ela autoriza
  if (!an.pecas.length) return vdf_ehParticular_(card, an) && (String(criador || '').toLowerCase() === String(me.username || '').toLowerCase() || vdf_equipeDoCard_(card).indexOf(String(me.username || '').toLowerCase()) >= 0);
  return an.pecas.some(function (x) { return vdf_podeAutorizarPeca_(me, card, an, x, criador); });
}

/** Pode devolver a cotação? Diretoria; ou o consultor, só se TODAS as peças forem particulares e dele. */
function vdf_podeDevolver_(me, card, an) {
  if (!me) return false;
  if (vdf_ehAutorizador_(me)) return true;
  var criador; try { criador = vd_criador_(card.id); } catch (e) { criador = ''; }
  return an.pecas.length > 0 && an.pecas.every(function (x) { return vdf_podeAutorizarPeca_(me, card, an, x, criador); });
}

function vdf_iniciar(token) {
  var me = vdf_usuario_(token);
  var board = vd_api_('/boards/' + vd_board_(), { query: { fields: 'name,shortUrl' } });
  var labels = cf_opcoesUnidade_();   // opções do campo personalizado "Unidade"
  return {
    nome: me.fullName, usuario: me.username, quadro: board.name, urlQuadro: board.shortUrl, unidades: labels, comprador: vdf_podeComprar_(me), diretoria: vdf_ehAutorizador_(me),
    cfg: { teste: vd_board_() === VD.BOARD_PADRAO, tipos: VD.TIPOS, categPneu: VD.CATEG_PNEU }
  };
}

/* abre o formulário numa chamada só: dados do usuário + card (quando é edição).
 * Todas as leituras do Trello vão em paralelo (fetchAll) — ~5 chamadas viram 1 rodada. */
function vdf_abrir(token, shortLink) {
  if (!token) throw new Error('LOGIN: entre com sua conta do Trello.');
  var base = 'https://api.trello.com/1', b = vd_board_();
  function req(url, tk) { return { url: base + url, method: 'get', muteHttpExceptions: true, headers: { Authorization: vd_auth_(tk) } }; }
  // quadro e listas quase não mudam: cache de 10 min (06/10/2026 — abrir o formulário era a maior fatia do consumo diário)
  var cacheB = CacheService.getScriptCache(), kB = 'vdf_abrir_base_' + b, baseTxt = null;
  try { baseTxt = cacheB.get(kB); } catch (e) {}
  var reqs = [req('/members/me?fields=fullName,username', token)];
  if (!baseTxt) reqs.push(req('/boards/' + b + '?fields=id,name,shortUrl'), req('/boards/' + b + '/lists?fields=name&filter=all'));
  var iCard = reqs.length;
  if (shortLink) reqs.push(req('/cards/' + encodeURIComponent(shortLink) + '?fields=name,desc,idBoard,idList,shortLink,shortUrl,idLabels,labels&checklists=all&checkItem_fields=name,state,due&attachments=true&attachment_fields=name,fileName,mimeType,isUpload,bytes,url,date&customFieldItems=true'));
  var rs = qt_fetchAll_(reqs);
  if (rs[0].getResponseCode() >= 300) throw new Error('LOGIN: seu acesso ao Trello expirou. Entre de novo.');
  for (var i = 1; i < rs.length; i++) {
    if (rs[i].getResponseCode() >= 300) throw new Error('Trello ' + rs[i].getResponseCode() + ': ' + rs[i].getContentText().slice(0, 120));
  }
  var me = JSON.parse(rs[0].getContentText());
  var board, listas;
  if (baseTxt) { var bs = JSON.parse(baseTxt); board = bs.board; listas = bs.listas; }
  else {
    board = JSON.parse(rs[1].getContentText()); listas = JSON.parse(rs[2].getContentText());
    try { cacheB.put(kB, JSON.stringify({ board: board, listas: listas }), 600); } catch (e) {}
  }
  var labels = cf_opcoesUnidade_();   // opções do campo personalizado "Unidade" (cache próprio)
  // membro do quadro? (mesma regra de vdf_usuario_, com o cache)
  var cache = CacheService.getScriptCache(), chave = 'vdf_membros_' + b, membros = cache.get(chave);
  if (!membros) {
    membros = JSON.stringify(vd_api_('/boards/' + b + '/members', { query: { fields: 'username' } }).map(function (m) { return m.id; }));
    cache.put(chave, membros, 600);
  }
  if (JSON.parse(membros).indexOf(me.id) < 0) throw new Error('Sua conta do Trello (' + me.username + ') não participa do quadro. Peça para ser adicionado.');
  var info = {
    nome: me.fullName, usuario: me.username, quadro: board.name, urlQuadro: board.shortUrl, unidades: labels, comprador: vdf_podeComprar_(me), diretoria: vdf_ehAutorizador_(me),
    cfg: { teste: b === VD.BOARD_PADRAO, tipos: VD.TIPOS, categPneu: VD.CATEG_PNEU }
  };
  var card = null;
  if (shortLink) {
    var c = JSON.parse(rs[iCard].getContentText());
    if (c.idBoard !== board.id) throw new Error('Este card não é do quadro do formulário.');
    var lst = listas.filter(function (l) { return l.id === c.idList; })[0];
    ax_padronizarCard_(c, token);   // card antigo aberto no formulário: anexos já lidos ganham o nome padronizado (05/10/2026)
    card = vdf_montarCard_(c, lst ? lst.name : '', me);
  }
  return { info: info, card: card };
}

/** O card tem um orçamento reconhecido pelo sistema anexado (batizado "📄 ORÇ · …" ou "📄 ORÇ+ · …")? (13/10/2026) */
function vd_temOrcAnexo_(atts) { return (atts || []).some(function (a) { return /^📄 ORÇ\+? · /.test(String((a && a.name) || '')); }); }

/* ---------- peça travada: já autorizada ou comprada (só a diretoria altera/remove) ---------- */
function vdf_itensPagas_(c) {
  var out = [];
  (c.checklists || []).forEach(function (k) { if (/^PAGAS/i.test(String(k.name || '').trim())) (k.checkItems || []).forEach(function (i) { out.push(vd_semAcento_(i.name)); }); });
  return out;
}
/** 27/10/2026: peças da oficina que ainda esperam decisão — sem 🚫 não comprar, sem autorização (auts) e fora do PAGAS (c.checklists). */
function vdf_pecasAguardandoDecisao_(c, an, auts) {
  var pagas = vdf_itensPagas_(c);
  return ((an && an.pecas) || []).filter(function (x) {
    var k = vd_chavePeca_(x);
    return k && !x.naoComprar && !(auts || []).some(function (a) { return a.chave === k; }) && !pagas.some(function (n) { return vd_casaItem_(n, k); });
  });
}
/* 31/12/2026 (revisão, ZZT9A17): card parado em FALTA DADOS porque falta a marca do pneu de seguradora (regra de 02/12) aceitava
 * autorização e compra — o pneu saía comprado sem a marca. Devolve o texto da recusa ('' = não trava). Só trava o card que está
 * em FALTA DADOS e tem pneu de seguradora sem marca e ainda não comprado; particular, retorno, pneu 👤/🚫, pneu já comprado e
 * card antigo (vd_legado_) ficam de fora — é o mesmo teste da varredura (vd_pneusSemMarcaCard_). Falha de leitura não trava. */
function vdf_travaMarcaPneu_(card, nomeLista) {
  try {
    if (!card || vd_nomeColuna_(nomeLista) !== vd_nomeColuna_(VD.LISTA_FALTA)) return '';
    if (vd_legado_(card.id)) return '';
    var sem = vd_pneusSemMarcaCard_(card);
    if (!sem.length) return '';
    return sem.map(function (x) { return 'PNEU ' + String(x.medida || '').replace(/\s+/g, ''); }).join(', ') + ': falta a marca do pneu — o card está em ' + VD.LISTA_FALTA +
      '. Abra o pedido no formulário (✏️ editar/incluir peça), escreva a marca do pneu (ex.: PIRELLI) e envie; depois disso o card volta a andar.';
  } catch (e) { console.log('trava marca do pneu: ' + e); return ''; }
}
/** '' (livre) | 'AUTORIZADA' | 'COMPRADA' */
function vdf_travaPeca_(p, auts, c) {
  var k = vd_chavePeca_(p);
  if (!k) return '';
  if (vdf_itensPagas_(c).some(function (n) { return vd_casaItem_(n, k); })) return 'COMPRADA';
  if ((auts || []).some(function (a) { return a.chave === k; })) return 'AUTORIZADA';
  return '';
}
/** Assinatura dos dados que não podem mudar numa peça travada. */
function vdf_sigTrava_(p) {
  return [p.pneu ? 'P' : '', String(p.codigo || '').replace(/\s+/g, '').toUpperCase(),
    p.pneu ? vd_semAcento_(p.medida).replace(/\s+/g, '') : vd_semAcento_(p.descricao).replace(/\s+/g, ' ').trim(),
    p.pneu ? '' : (p.tipos || []).join('/'), String(+(p.qtd || 1) || 1)].join('|');
}

/* ---------- título padrão: PLACA CARRO COR SEGURADORA ---------- */

var VD_MARCAS = ['CHEVROLET', 'CHEV', 'GM', 'VOLKSWAGEN', 'VW', 'FORD', 'FIAT', 'TOYOTA', 'HONDA', 'HYUNDAI', 'RENAULT', 'NISSAN',
  'JEEP', 'PEUGEOT', 'CITROEN', 'MITSUBISHI', 'KIA', 'BMW', 'AUDI', 'MERCEDES-BENZ', 'MERCEDES', 'BENZ', 'M.BENZ', 'LAND', 'ROVER',
  'VOLVO', 'CAOA', 'CHERY', 'BYD', 'GWM', 'RAM', 'DODGE', 'SUZUKI', 'SUBARU', 'JAC', 'LIFAN', 'PORSCHE', 'MINI', 'IVECO', 'SCANIA', 'I', 'IMP'];

function vd_carroCurto_(modelo) {
  var ps = vd_semAcento_(modelo).replace(/[\/]/g, ' ').split(/\s+/).filter(String);
  // "VOLKSWAGEN NOVO GOL RALLYE" -> GOL, não NOVO (ATP5105, 08/10/2026)
  for (var i = 0; i < ps.length; i++) if (VD_MARCAS.indexOf(ps[i]) < 0 && !/^\d/.test(ps[i]) && !(/^(NOVO|NOVA)$/.test(ps[i]) && i + 1 < ps.length)) return ps[i];
  return '';
}

function vd_titulo_(placa, carro, cor, seguradora) {
  return [placa, carro, cor, seguradora].map(function (s) { return String(s || '').trim().toUpperCase(); }).filter(String).join(' ');
}

/* ---------- busca e carga de card ---------- */

/* 31/12/2026 (Weslley: "pode fazer por sinistro também" — MME1B45, O.S. 3589, 24/12): a placa tinha UM card aberto, antigo e
 * PARTICULAR; o orçamento da seguradora (com sinistro) foi anexado nele e o card do sinistro só nasceu 7 dias depois. A placa
 * sozinha não diz qual é o serviço: o robô e a API passam a olhar também o SINISTRO (e, na API, o Nº da O.S.).
 * Depois da revisão independente (mesmo dia) a leitura ficou estreita, para não recusar orçamento certo:
 *  - sinistro do card: só do campo de cabeçalho (linha que começa por SINISTRO / Nº SINISTRO, ou a linha da vitrine); "DATA DO
 *    SINISTRO", "entrada do sinistro" e o que parece data ou tem menos de 5 dígitos não contam;
 *  - particular: só quando o título não traz NENHUMA seguradora conhecida (nem "HDI PARTICULAR", "HDI/PARTICULAR"), o card não
 *    é de vidro (AUTOGLASS/CARGLASS/MAXPAR/PILKINGTON) e a marca vem do título (palavra PARTICULAR), do TIPO do cabeçalho padrão
 *    ou do rótulo da vitrine — linha solta "Tipo: particular a franquia" não conta.
 * Nenhuma chamada ao Trello aqui. */
/** Números que um texto de sinistro pode valer: todos os dígitos e o número principal sem o sufixo de item ("5123456789-1",
 *  "531.26.02497/2026"); sem zeros à esquerda; só com 5+ dígitos; data não é sinistro. */
function vdf_sinCands_(txt) {
  var t = String(txt || '').trim(), out = [];
  if (/^\D*\d{1,2}\/\d{1,2}\/\d{2,4}\D*$/.test(t) || /^\D*\d{1,2}\/\d{4}\D*$/.test(t)) return out;
  var poe = function (d) { d = String(d || '').replace(/\D/g, '').replace(/^0+/, ''); if (d.length >= 5 && out.indexOf(d) < 0) out.push(d); };
  poe(t);
  t.split(/\s+|[;,]/).forEach(function (tk) {
    poe(tk);
    var m = tk.match(/^(.*\d)[\-\/](\d{1,4})$/) || tk.match(/^(.*\d)\.(\d{1,2})$/);
    if (m) poe(m[1]);
  });
  return out;
}
function vdf_servicoDoCard_(c) {
  var nome = String((c && c.name) || ''), topo = String((c && c.desc) || '').split('=====')[0].slice(0, 6000);
  var U = function (t) { return vd_semAcento_(String(t || '')).toUpperCase(); };
  var linhas = topo.split('\n'), sinTxt = '';
  linhas.some(function (l, i) {
    var u = U(l).replace(/\*/g, '').trim();
    var m = u.match(/^(?:N[O°º.]*\s*(?:DO\s+)?)?SINISTRO\s*(?:N[O°º.]*)?\s*:?\s*(.*)$/) || (i < 3 ? u.match(/·\s*SINISTRO\s+(.+)$/) : null);
    if (!m) return false;
    var v = m[1].split('·')[0].trim();
    if (!vdf_sinCands_(v).length) return false;
    sinTxt = v; return true;
  });
  var cands = vdf_sinCands_(sinTxt);
  var titulo = U(nome).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  var l1 = U(linhas[0] || ''), rotV = /^\*\*.*·/.test(l1) ? l1.replace(/\*/g, '').split('·').pop().trim() : '';   // vitrine: "**CARRO · COR · SEGURADORA**"
  var segD = U((topo.match(/(^|\n)\*\*SEGURADORA:\*\*[ \t]*([^\n]*)/i) || [])[2] || '').trim();
  var segConhecida = ''; try { segConhecida = cl_seguradora_(titulo) || cl_seguradora_(segD) || cl_seguradora_(rotV); } catch (e) {}
  var vidro = vd_pagadorParticular_(titulo) || vd_pagadorParticular_(segD) || vd_pagadorParticular_(rotV);
  var padrao = /(^|\n)\*\*PLACA:\*\*/i.test(topo) || /(^|\n)\s*\**\s*PE[ÇC]AS\s*\**\s*:/i.test(topo);
  var tipoCab = padrao && /(^|\n)\*\*TIPO:\*\*[ \t]*PARTICULAR[ \t]*(\n|$)/i.test(topo);
  var particular = !segConhecida && !vidro && (/(^| )PARTICULAR( |$)/.test(titulo) || tipoCab || rotV === 'PARTICULAR');
  var segT = ''; try { segT = vdf_partesTitulo_(nome, {}).seguradora || ''; } catch (e) {}
  var seg = segT && segT !== 'PARTICULAR' && segT !== 'RETORNO' ? segT : (segD && segD !== 'PARTICULAR' ? segD : (rotV && rotV !== 'PARTICULAR' && rotV !== 'RETORNO' ? rotV : ''));
  // o nº da ordem fica como está no campo quando traz mais de um número ("2008/2"); um número só sai limpo ("2.008" → "2008")
  var ordem = ''; try { var oTxt = String(vdf_ordemDoCard_(c) || '').trim(), oNs = vdf_ordemNums_(oTxt); ordem = oNs.length === 1 ? oNs[0] : (oNs.length ? oTxt : ''); } catch (e) {}
  return { sinistro: cands[0] || '', sinCands: cands, ordem: ordem, seguradora: particular ? '' : seg, particular: particular, digitos: topo.replace(/[.\-\/\s]/g, '') };
}
/** Números de um campo "Nº da O.S.": "2008", "2.008" e " 2 008 " = ["2008"]; "2008/2" = ["2008","2"]; "2008 e 2009" = os dois. Sem zeros à esquerda. */
function vdf_ordemNums_(t) {
  t = String(t == null ? '' : t).trim();
  var l = /^\d{1,3}([. ]\d{3})+$/.test(t) ? [t.replace(/\D/g, '')] : t.split(/\D+/);
  return l.map(function (x) { return x.replace(/^0+/, ''); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
}
/** Card × ref = {sinistro, ordem}: 'IGUAL' (bate o sinistro), 'ORDEM' (bate o nº da O.S.), 'PARTICULAR' / 'DIFERENTE' (outro
 *  sinistro) / 'ORDEM_DIF' — estes três só quando ref traz sinistro —, ou '' (não dá para dizer). */
function vdf_classeServico_(s, ref) {
  s = s || {};
  var rc = vdf_sinCands_(ref && ref.sinistro), cc = s.sinCands || vdf_sinCands_(s.sinistro);
  // 31/12/2026 (revisão): o nº da O.S. pode trazer mais de um número ("2008/2", "2008 e 2009") — algum em comum = mesma O.S.;
  // só é "outra O.S." quando cada lado tem UM número e eles diferem; com mais de um número e nenhum em comum fica a dúvida
  var on = vdf_ordemNums_(ref && ref.ordem), cn = vdf_ordemNums_(s.ordem), osIgual = on.some(function (x) { return cn.indexOf(x) >= 0; });
  var or = on.length === 1 && cn.length === 1 && !osIgual ? on[0] : '', oc = or ? cn[0] : '';
  if (rc.some(function (a) { return cc.some(function (b) { return a.indexOf(b) >= 0 || b.indexOf(a) >= 0; }); })) return 'IGUAL';
  if (s.digitos && rc.some(function (a) { return String(s.digitos).indexOf(a) >= 0; })) return 'IGUAL';   // sinistro escrito solto na descrição
  if (osIgual) return 'ORDEM';
  // 31/12/2026 (Weslley: "por O.S." — MME1B45 tem cinco O.S. particulares): particular é um card por O.S. — pedido particular ×
  // card particular, os dois com Nº Ordem preenchido e diferente = outro serviço. Faltando o nº em um dos lados, fica a dúvida.
  if (ref && ref.particular && s.particular && or && oc) return 'ORDEM_DIF';
  if (!rc.length) return '';
  if (s.particular) return 'PARTICULAR';
  if (cc.length) return 'DIFERENTE';
  if (or && oc) return 'ORDEM_DIF';
  return '';
}
/** Para a API: true = mesmo serviço; false = comprovadamente outro; null = dúvida. Não decide por nome de seguradora. */
function vdf_mesmoServico_(s, ref) {
  var k = vdf_classeServico_(s, ref);
  return k === 'IGUAL' || k === 'ORDEM' ? true : (k ? false : null);
}
/** Em palavras, por que o card é de outro serviço: "particular", "sinistro 123", "O.S. 456". */
function vdf_outroServicoTxt_(s) {
  var l = []; if (s.particular) l.push('particular'); if (String(s.sinistro || '').length >= 5) l.push('sinistro ' + s.sinistro); if (s.ordem && (s.particular || !l.length)) l.push('O.S. ' + s.ordem);
  return l.join(', ') || 'outro serviço';
}
/** 31/12/2026: orçamentos que o robô NÃO anexou porque o card da placa é de outro serviço (particular) e que continuam esperando
 *  o card do sinistro — para a rotina diária consultar. Só leitura (a fila do robô), sem chamada ao Trello. */
function vdf_orcamentosSemCard(token) {
  vdf_usuario_(token);
  var props = PropertiesService.getScriptProperties(), board = vd_board_(), itens = [];
  CL_BASES.forEach(function (B) {
    var fila = []; try { fila = JSON.parse(props.getProperty(B.pref + 'FILA_' + board) || '[]'); } catch (e) { fila = []; }
    fila.forEach(function (x) {
      if (!x || !x.os || !x.os.ativo) return;
      itens.push({ placa: x.placa || '', base: B.rot, casa: x.casa || '', orcamento: String(x.nv || ''), sinistro: x.os.sinistro || '', desde: x.os.desde || '', motivo: x.os.motivo || '', cards: x.os.cards || [] });
    });
  });
  return { ok: true, itens: itens };
}

/** Cards ABERTOS do quadro com a mesma placa (antiga ou Mercosul) ou, se informado, o mesmo chassi na descrição.
 *  31/12/2026: cada card aberto traz também sinistro, ordem, seguradora e particular (opcionais). */
function vdf_buscarPlaca(token, placa, chassi) {
  vdf_usuario_(token);
  chassi = vd_normChassi_(chassi || '');
  if (!vd_chassiValido_(chassi)) chassi = '';
  if (!vd_placaValida_(placa) && !chassi) return [];
  var listas = vd_api_('/boards/' + vd_board_() + '/lists', { query: { fields: 'name' } });
  var nomeLista = {};
  listas.forEach(function (l) { nomeLista[l.id] = l.name; });
  var cards = vd_api_('/boards/' + vd_board_() + '/cards', { query: { fields: 'name,idList,shortLink,desc' } }), nOrd = 0;
  return cards.filter(function (c) {
    if (vdf_cardProtegido_(c.name)) return false;
    var an = null;
    var p = vd_placaDoTexto_(c.name);
    if (!p) { an = vd_analisar_(c.desc, c.name); p = an.dados.placa; }
    if (vd_placaValida_(placa) && vd_mesmaPlaca_(p, placa)) return true;
    if (!chassi) return false;
    if (!an) an = vd_analisar_(c.desc, c.name);
    var ch = an.dados.chassi || (String(vd_limpar_(c.desc || '')).toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/) || [''])[0];
    return !!ch && vd_normChassi_(ch) === chassi;
  }).map(function (c) {
    var pc = vd_placaDoTexto_(c.name) || '';
    // o Nº Ordem é lido só dos cards achados (uma chamada por card, no máximo 5), não do quadro inteiro
    var sv = {}; try {
      if (!c.customFieldItems && (nOrd++) < 5 && cf_defs_()[VDF_CAMPO_ORDEM]) { try { c.customFieldItems = vd_api_('/cards/' + c.id + '/customFieldItems') || []; } catch (eO) { console.log('buscar placa/ordem: ' + eO); } }
      sv = vdf_servicoDoCard_(c);
    } catch (e) { sv = {}; }
    return { shortLink: c.shortLink, nome: c.name, lista: nomeLista[c.idList] || '', porChassi: !(vd_placaValida_(placa) && vd_mesmaPlaca_(pc || vd_analisar_(c.desc, c.name).dados.placa, placa)),
      sinistro: sv.sinistro || '', ordem: sv.ordem || '', seguradora: sv.seguradora || '', particular: !!sv.particular };
  }).concat(vdf_arquivadosDaPlaca_(placa));
}

/** 20/10/2026 (Weslley, GHG2A24): retorno de carro cujo card já foi arquivado — a busca só via card aberto, então não havia
 *  de onde copiar o carro. Traz até 5 cards ARQUIVADOS da placa (busca do Trello), só para o botão de retorno (não para editar). */
function vdf_arquivadosDaPlaca_(placa) {
  if (!vd_placaValida_(placa)) return [];
  try {
    var idQ = vd_api_('/boards/' + vd_board_(), { query: { fields: 'id' } }).id;   // a busca só aceita o id longo do quadro (o atalho dá erro)
    var r = vd_api_('/search', { query: { query: placa + ' is:archived', idBoards: idQ, modelTypes: 'cards', card_fields: 'name,shortLink,closed,dateLastActivity', cards_limit: 10, partial: 'true' } });
    return ((r && r.cards) || []).filter(function (c) { return c.closed && !vdf_cardProtegido_(c.name) && vd_mesmaPlaca_(vd_placaDoTexto_(c.name) || '', placa); })
      .sort(function (a, b) { return String(b.dateLastActivity || '').localeCompare(String(a.dateLastActivity || '')); })
      .slice(0, 5).map(function (c) { return { shortLink: c.shortLink, nome: c.name, lista: 'arquivado', arquivado: true, porChassi: false }; });
  } catch (e) { console.log('busca arquivados: ' + e); return []; }
}

/** Compra só com a etiqueta ORDEM AUTORIZADA no card (ordem de serviço liberada). */
var VDF_ETIQ_ORDEM = 'ORDEM AUTORIZADA';
function vdf_temOrdemAut_(card) {
  return (card.labels || []).some(function (l) { return vd_semAcento_(String(l.name || '')).toUpperCase().indexOf(VDF_ETIQ_ORDEM) >= 0; });
}

function vdf_ehPosCotacao_(nomeLista) {
  return VD.LISTAS_FORA.indexOf(vd_nomeColuna_(nomeLista)) < 0;
}

/** Card fixo do quadro ("➕ NOVO PEDIDO DE PEÇA") e cards de AVISO nunca são editados pelo formulário. */
function vdf_cardProtegido_(nome) {
  return /NOVO PEDIDO DE PE[ÇC]A/i.test(nome || '') || /^\s*AVISO\b/i.test(nome || '');
}

/** Nº da ordem de serviço (Databox) gravado no campo personalizado "Nº Ordem" do card. */
var VDF_CAMPO_ORDEM = 'Nº Ordem';
function vdf_ordemDoCard_(c) {
  try {
    var d = cf_defs_()[VDF_CAMPO_ORDEM]; if (!d) return '';
    var it = (c.customFieldItems || []).filter(function (i) { return i.idCustomField === d.id; })[0];
    return it && it.value ? String(it.value.number || it.value.text || '') : '';
  } catch (e) { return ''; }
}
/** Grava o Nº da ordem no campo personalizado (vazio não apaga o que já está no card). */
function vdf_gravarOrdem_(cardId, ordem, card) {
  ordem = String(ordem || '').replace(/\D/g, '');
  if (!ordem) return false;
  var d = cf_defs_()[VDF_CAMPO_ORDEM]; if (!d) return false;
  // 26/10/2026 (velocidade): card lido com customFieldItems — nº da ordem igual não grava de novo (nem dispara cf_sincronizar_)
  try {
    var itO = ((card && card.customFieldItems) || []).filter(function (i) { return i.idCustomField === d.id; })[0];
    var atualO = itO && itO.value ? String(itO.value.number !== undefined ? itO.value.number : (itO.value.text || '')) : '';
    if (atualO.replace(/\D/g, '') === ordem) return false;
  } catch (e) {}
  var corpo = d.tipo === 'number' ? { value: { number: ordem } } : { value: { text: ordem } };
  vd_api_('/cards/' + cardId + '/customField/' + d.id + '/item', { method: 'put', payload: corpo });
  return true;
}
/** Id da opção do campo "Unidade" do card ('' se não tem). */
function vdf_unidadeDoCard_(c) {
  try {
    var d = cf_defs_()['Unidade']; if (!d) return '';
    var it = (c.customFieldItems || []).filter(function (i) { return i.idCustomField === d.id; })[0];
    return it && it.idValue ? it.idValue : '';
  } catch (e) { return ''; }
}
/** Grava a unidade escolhida no campo "Unidade" (só se mudou). */
function vdf_gravarUnidade_(card, idOpcao) {
  if (!idOpcao || vdf_unidadeDoCard_(card) === idOpcao) return false;
  return cf_gravarUnidade_(card.id, idOpcao);
}

/**
 * 19/10/2026 (Weslley: "pode limpar os erros dos cards"): card aberto pela Rotina Unity com serviço como peça (TAXA,
 * ASSESORIA, GEOMETRIA, PRESILHA, BORRACHEIRO, AFERIÇÃO…) e acento quebrado. Tira os serviços, conserta os acentos e
 * grava pelo mesmo caminho do formulário (vdf_salvar). Só diretoria; só card com o comentário "Card aberto pela Rotina".
 * p = {shortLink, simular}
 */
function vdf_limparCardRotina(token, p) {
  var me = vdf_usuario_(token);
  if (!vdf_ehAutorizador_(me)) throw new Error('Só a diretoria.');
  var acs = vd_api_('/cards/' + p.shortLink + '/actions', { query: { filter: 'commentCard', limit: 1000, fields: 'data' } }) || [];
  if (!p.forcar && !acs.some(function (a) { return /Card aberto pela Rotina Unity/.test(((a.data || {}).text) || ''); })) return { ok: false, faltas: ['Este card não foi aberto pela Rotina.'] };
  var c = vdf_carregarCard(token, p.shortLink);
  var tirar = [], pecas = [];
  (c.pecas || []).forEach(function (x) {
    var d = vd_consertarAcentos_(x.descricao || '');
    if (!x.pneu && vd_ehServico_(vd_semAcento_(d).toUpperCase())) { tirar.push(d); return; }
    pecas.push({ pneu: x.pneu, codigo: x.codigo, descricao: d, tipos: x.tipos || [], medida: x.medida, categoria: x.categoria, marca: vd_consertarAcentos_(x.marca || ''),
      qtd: x.qtd, particular: x.particular, partPor: x.partPor, complemento: x.complemento, compData: x.compData, naoComprar: x.naoComprar, naoMotivo: x.naoMotivo, valorOrc: x.valorOrc, obs: x.obs });
  });
  // 19/10/2026 (Weslley: "BDD2J09 puxou errado tbm as peças"): a Rotina mandou TODAS as linhas do Cilia (R&I, reparação,
  // pintura) como peça. p.manter = códigos das peças de TROCA pela oficina (conferidas no PDF); 'PNEU' mantém um pneu por medida.
  if (p.manter && p.manter.length) {
    var norm = function (x) { return String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    var keep = p.manter.map(norm), pneuVisto = {}, ficaM = [];
    // pneu: um por medida, de preferência o que já tem marca
    pecas.filter(function (x) { return x.pneu; }).forEach(function (x) { var m = norm(x.medida); if (!pneuVisto[m] || (!pneuVisto[m].marca && x.marca)) pneuVisto[m] = x; });
    pecas.forEach(function (x) {
      var ok = x.pneu ? (keep.indexOf('PNEU') >= 0 && pneuVisto[norm(x.medida)] === x) : !!(x.codigo && keep.indexOf(norm(x.codigo)) >= 0);
      if (ok) ficaM.push(x); else tirar.push(x.pneu ? 'PNEU ' + (x.medida || '') + ' ' + (x.marca || '') : x.descricao);
    });
    var travadas = (c.pecas || []).filter(function (x) { return x.travada; }).length;
    var temCot = ((c.cotacoes || {}).cotacoes || []).length;
    if (travadas || temCot) return { ok: false, faltas: ['O card já tem cotação/autorização — conferir à mão.'] };
    pecas = ficaM;
  }
  var acento = (c.pecas || []).filter(function (x) { return vd_consertarAcentos_(x.descricao || '') !== (x.descricao || ''); }).length;
  if (p.simular || (!tirar.length && !acento)) return { ok: true, simulado: !!p.simular, tirar: tirar, acentos: acento, ficam: pecas.length };
  var t = c.titulo || {};
  var r = vdf_salvar(token, { shortLink: p.shortLink, limpezaRotina: true, dados: Object.assign({}, c.dados || {}, { ordem: c.ordem || '' }), pecas: pecas, obs: c.obs || '', fileIds: [], capaId: '', orcamento: null,
    novo: { tipo: c.tipo, carro: t.carro, cor: t.cor || (c.dados || {}).cor, seguradora: t.seguradora || (c.dados || {}).seguradora, sinistro: (c.dados || {}).sinistro || '', unidade: c.unidadeId || '' } });
  return { ok: !!(r && r.ok !== false), tirar: tirar, acentos: acento, ficam: pecas.length, resultado: r && r.ok === false ? r.faltas : (r && r.lista) };
}

function vdf_carregarCard(token, shortLink) {
  var me = vdf_usuario_(token);
  var board = vd_api_('/boards/' + vd_board_(), { query: { fields: 'id' } });
  var c = vd_api_('/cards/' + shortLink, { query: { fields: 'name,desc,idBoard,idList,shortLink,shortUrl,idLabels,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,fileName,mimeType,isUpload,bytes,url,date', customFieldItems: 'true' } });
  if (c.idBoard !== board.id) throw new Error('Este card não é do quadro do formulário.');
  var lista = vd_api_('/lists/' + c.idList, { query: { fields: 'name' } }).name;
  ax_padronizarCard_(c, token);   // card antigo aberto no formulário: anexos já lidos ganham o nome padronizado (05/10/2026)
  return vdf_montarCard_(c, lista, me);
}

/** 23/12/2026 (revisão do formulário): a leitura da aba TRAVA (descrição completa) falhou → o que veio é só a vitrine. Gravar por
 *  cima dela apagava cotações e autorizações com "ok". Tenta de novo uma vez; se não der, recusa e nada é gravado. */
function vdf_comCompleta_(card) {
  if (!card || !card.id) return card;
  var ruim = function () { return VD_CMP_FALHA[card.id] && !/(^|\n)\s*\**\s*PE[ÇC]AS\s*\**\s*:/i.test(String(card.desc || '')); };
  if (ruim()) { Utilities.sleep(1500); var t = vd_completa_(card.id, card.desc); if (t) card.desc = t; }
  if (ruim()) throw new Error('Não consegui ler o pedido completo deste card agora (planilha do Google fora do ar ou lenta). Nada foi alterado — espere alguns segundos e tente de novo.');
  return card;
}
/** Chaves das peças que estão no pedido (para saber, ao salvar, se alguém mexeu depois que a tela abriu). */
/** 24/12/2026 (revisão): como o pedido estava quando a tela abriu — cada peça, a observação e os dados do carro. Sem isto, a tela aberta
 *  antes desfazia com "ok" o que um colega mudou (🚫 não comprar da diretoria, quantidade, peça tirada, OBS, chassi corrigido). */
function vdf_basePedido_(an, obs) {
  var N = function (v) { return vd_semAcento_(vdf_limparTexto_(String(v == null ? '' : v))).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var d = an.dados || {}, particular = d.tipo === 'PARTICULAR', r = { obs: N(obs), pecas: {}, dados: {} }, juntas = {};
  (an.pecas || []).concat(an.naoComprar || []).forEach(function (x) {
    var k = N(vd_chavePeca_(x)); if (!k) return;
    var novo = { qtd: String(parseInt(x.qtd, 10) || 1), tipo: x.pneu ? N(x.marca || x.categoria) : (x.tipos || []).map(N).sort().join('/'), nao: x.naoComprar ? 'S' : '', part: !particular && x.particular ? 'S' : '', obs: N(x.obs) };
    (juntas[k] = juntas[k] || []).push(novo);
  });
  // mesmo código em duas linhas (uma para comprar, outra 🚫): as duas contam
  Object.keys(juntas).forEach(function (k) {
    r.pecas[k] = {}; ['qtd', 'tipo', 'nao', 'part', 'obs'].forEach(function (c) { var l = juntas[k].map(function (y) { return y[c]; }); r.pecas[k][c] = l.length > 1 ? (l.join('') ? l.sort().join('+') : '') : l[0]; });
  });
  ['modelo', 'ano', 'motor', 'chassi', 'cor', 'seguradora', 'sinistro'].forEach(function (c) { r.dados[c] = N(d[c]); });
  return r;
}
/** O que mudou no card depois que a tela abriu E a tela desfaria ao salvar. base = ao abrir, agora = no card, tela = o que veio no envio. */
function vdf_desfariaNoCard_(base, agora, tela, an, obsCard) {
  var out = [], nomes = {};
  if (!base || !base.pecas || !base.dados) return out;
  (an.pecas || []).concat(an.naoComprar || []).forEach(function (x) { nomes[Object.keys(vdf_basePedido_({ pecas: [x] }).pecas)[0]] = x; });
  Object.keys(tela.pecas).forEach(function (k) {
    var b = base.pecas[k], a = agora.pecas[k], t = tela.pecas[k]; if (!b) return;
    if (!a) { out.push('a peça ' + (t.nome || k) + ' foi tirada do pedido'); return; }
    var x = nomes[k] || {}, nome = vd_nomePeca_(x), mud = function (c) { return b[c] !== a[c] && t[c] !== a[c]; };
    if (mud('nao')) out.push(nome + (a.nao ? ' foi marcada 🚫 não comprar' + (x.naoMotivo ? ' (' + x.naoMotivo + ')' : '') : ' deixou de ser 🚫 não comprar'));
    if (mud('qtd')) out.push(nome + ': a quantidade agora é ' + a.qtd);
    if (mud('tipo')) out.push(nome + ': o tipo agora é ' + ((x.pneu ? x.marca || x.categoria : (x.tipos || []).join('/')) || 'nenhum'));
    if (mud('part')) out.push(nome + (a.part ? ' passou para particular' : ' voltou para a seguradora'));
    if (mud('obs')) out.push(nome + ': a observação agora é "' + (x.obs || '') + '"');
  });
  if (base.obs !== agora.obs && tela.obs !== agora.obs) out.push('a observação do pedido agora é "' + String(obsCard || '').slice(0, 160) + '"');
  Object.keys(agora.dados).forEach(function (c) {
    if (base.dados[c] !== agora.dados[c] && tela.dados[c] !== agora.dados[c]) out.push(c + ' agora é ' + ((an.dados || {})[c] || 'vazio'));
  });
  return out;
}
function vdf_basePecas_(an) { return (an.pecas || []).concat(an.naoComprar || []).map(vd_chavePeca_).filter(Boolean); }

/* monta a resposta do card a partir do card já lido (com checklists=all) */
function vdf_montarCard_(c, lista, me) {
  if (vdf_cardProtegido_(c.name)) throw new Error('Este é o card fixo do quadro — não pode ser usado como pedido. Faça um pedido novo.');
  try { var cmp = vd_completa_(c.id); if (cmp) c.desc = cmp; } catch (e) {}   // vitrine -> descrição completa
  vdf_comCompleta_(c);
  var an = vd_analisar_(c.desc, c.name);
  var autorizadas = [];
  try { autorizadas = vd_autorizacoesDaDescricao_(c.desc, an.pecas); } catch (e) {}
  var obs = vd_campo_(an.div.bloco, 'OBS|OBSERVA[ÇC][ÃA]O');
  var criador; try { criador = vd_criador_(c.id); } catch (e) { criador = ''; }
  return {
    shortLink: c.shortLink, url: c.shortUrl, nome: c.name, lista: lista, posCotacao: vdf_ehPosCotacao_(lista),
    dados: an.dados, obs: obs, basePecas: vdf_basePecas_(an), basePedido: vdf_basePedido_(an, obs),
    pecas: (function () {
      return an.pecas.map(function (p) { return { pneu: p.pneu, codigo: p.codigo, acessorio: !!p.acessorio, descricao: p.descricao, tipos: p.tipos, medida: p.medida, categoria: p.categoria, marca: p.marca, qtd: p.qtd, particular: vdf_pecaParticular_(p, c, an), partPor: p.partPor || '', complemento: !!p.complemento, compData: p.compData || '', compStatus: p.compStatus || '', compPor: p.compPor || '', valorOrc: vd_valorOrcTxt_(p.valorOrc), obs: p.obs || '', foto: !!p.foto, travada: vdf_travaPeca_(p, autorizadas, c), podeAut: vdf_podeAutorizarPeca_(me, c, an, p, criador), chave: vd_chavePeca_(p), nome: vd_nomePeca_(p) }; })
        // peças "não comprar": o formulário de edição mostra (chip marcado); cotação/autorização/compra não (sem chave)
        .concat((an.naoComprar || []).map(function (p) { return { pneu: p.pneu, codigo: p.codigo, acessorio: !!p.acessorio, descricao: p.descricao, tipos: p.tipos, medida: p.medida, categoria: p.categoria, marca: p.marca, qtd: p.qtd, particular: false, partPor: '', complemento: !!p.complemento, compData: p.compData || '', naoComprar: true, naoMotivo: p.naoMotivo || '', valorOrc: vd_valorOrcTxt_(p.valorOrc), obs: p.obs || '', travada: '', podeAut: false, chave: '', chaveNao: vd_chavePeca_(p), podeVoltar: vdf_naoVoltaAqui_(lista) && vdf_podeAutorizarPeca_(me, c, an, p, criador), nome: vd_nomePeca_(p) }; }));
    })(),
    padrao: an.pecas.length > 0 || (an.naoComprar || []).length > 0,
    cotacoes: (function () { try { return vd_cotacoesDaDescricao_(c.desc, an.pecas); } catch (e) { return { cotacoes: [], nt: [] }; } })(),
    doOrcamento: an.doOrcamento || vd_temOrcAnexo_(c.attachments),   // 13/10/2026: card migrado do fluxo antigo tem o 📄 ORÇ anexado mas não a marca na descrição (BDK2J49)
    tipo: an.dados.tipo || (/PARTICULAR/i.test((c.labels || []).map(function (l) { return l.name; }).join(' ')) ? 'PARTICULAR' : 'SEGURADORA'),
    origemOrc: (vd_limpar_(an.div.bloco).match(/OR[ÇC]AMENTO IMPORTADO \(([^)]*)\)/i) || [])[1] || '',
    titulo: vdf_partesTitulo_(c.name, an.dados),
    anexos: vdf_anexosDoCard_(c.attachments),
    todosAnexos: vdf_todosAnexos_(c.attachments, vd_prop_('VD_URL_FORM', VD.URL_FORM)),
    autorizadas: autorizadas,
    autRecusadas: (function () { try { return vdf_autRecusadas_(c.id, vd_cotacoesDaDescricao_(c.desc, an.pecas).cotacoes, autorizadas); } catch (e) { return []; } })(),   // 31/12/2026: "não autorizar" guardado
    devolucao: (function () { try { return vd_ultimaDevolucao_(c.desc); } catch (e) { return null; } })(),
    obsAutorizacao: (function () { try { return vd_obsAutorizacoes_(c.desc); } catch (e) { return []; } })(),   // 11/11/2026: aviso de quem autorizou, em destaque para o comprador
    podeAutorizar: vdf_podeAutorizar_(me, c, an) && !vdf_travaMarcaPneu_(c, lista),   // 31/12/2026: FALTA DADOS por marca do pneu não autoriza
    podeDevolver: vdf_podeDevolver_(me, c, an),
    podeEnviarDiretoria: (function () { try { return vdf_podeEnviarDiretoria_(me, c, an, lista); } catch (e) { return false; } })(),   // 24/11/2026
    naDiretoria: (function () { try { return vdf_naDiretoria_(c); } catch (e) { return false; } })(),
    fornecedores: fo_paraFormulario_(),
    // 16/11/2026 (nota indicada por peça): notas do card e a que peça cada uma está ligada
    nfPecaLigada: (function () { try { return vdf_nfPecaLigada_(); } catch (e) { return false; } })(),
    nfPecas: (function () { try { return vdf_nfPecaLigada_() ? rc_nfPecasCard_(c) : {}; } catch (e) { return {}; } })(),
    semNotaForn: (function () { try { return vdf_itensRecebimento_(c).filter(function (i) { return /^PAGAS/.test(i.lista) && rc_fornSemNota_(i.base); }).map(function (i) { return i.id; }); } catch (e) { return []; } })(),   // 23/12/2026: EDSON nunca dá nota
    notasCard: (function () { try { return vdf_nfPecaLigada_() ? (c.attachments || []).filter(function (a) { return rc_nfDeCompra_(a) || rc_nfCandidata_(a); }).map(function (a) { return { id: a.id, nome: a.name }; }) : []; } catch (e) { return []; } })(),
    recebiveis: (function () { try { return vdf_itensRecebimento_(c).map(function (i) { i.dueTxt = i.due ? vd_dataCurta_(i.due) : ''; i.dueIso = i.due ? Utilities.formatDate(new Date(i.due), 'America/Sao_Paulo', 'yyyy-MM-dd') : ''; return i; }); } catch (e) { return []; } })(),
    locais: rc_locais_(),
    quemRetira: rc_quemLista_(),   // quem já retirou peças (sugestão na aba Retirada)   // locais de estoque já usados (sugestão na aba Recebimento, 10/10/2026)
    particular: vdf_ehParticular_(c, an),
    diretoria: vdf_ehAutorizador_(me), podeComprar: vdf_podeComprar_(me), podeReceber: vdf_podeReceber_(me, c), ordemAut: vdf_temOrdemAut_(c), solicitante: criador || '',
    ordem: vdf_ordemDoCard_(c), unidadeId: vdf_unidadeDoCard_(c),
    devolucoes: (function () { try { return rc_devolucoes_(c); } catch (e) { return []; } })(),   // 21/10/2026: checklist DEVOLUÇÕES (NF pendente / informada)
    totais: (function () { try { return vd_totais_(c); } catch (e) { return null; } })(),
    totaisQtd: (function () { try { return vd_totaisPorQtd_(); } catch (e) { return false; } })(),   // valor da cotação é da UNIDADE: as somas da tela multiplicam pela quantidade (15/10/2026)
    pagas: (function () {
      try {
        var out = [];
        (c.checklists || []).filter(function (k) { return /^PAGAS/i.test((k.name || '').trim()); }).forEach(function (pg) {
          (pg.checkItems || []).forEach(function (i) { out.push({ nome: i.name, ok: i.state === 'complete', due: i.due ? vd_dataCurta_(i.due) : '' }); });
        });
        return out;
      } catch (e) { return []; }
    })()
  };
}

var VD_CORES = ['BRANCO', 'BRANCA', 'PRETO', 'PRETA', 'PRATA', 'CINZA', 'VERMELHO', 'VERMELHA', 'AZUL', 'VERDE', 'AMARELO', 'AMARELA',
  'BEGE', 'MARROM', 'DOURADO', 'DOURADA', 'LARANJA', 'VINHO', 'GRAFITE', 'ROXO', 'ROXA', 'BRONZE', 'CHAMPAGNE'];

/** Separa o título "PLACA CARRO COR SEGURADORA" em partes (para editar no formulário). */
var VD_LIXO_TITULO = ['TOL', 'TOLEDO', 'MCR', 'RONDON', 'MARECHAL', 'CVEL', 'CASCAVEL', 'CM', 'CMO', 'MOURAO', 'CAMPO', 'IMAGE', 'PNG', 'JPG', 'JPEG', 'PDF', 'RETORNO', 'INTERNO', 'RETRABALHO', 'GARANTIA'];   // "ETIOS RETORNO INTERNO" -> carro ETIOS (09/10/2026)

function vdf_partesTitulo_(nome, dados) {
  dados = dados || {};
  var estrIni = /^\s*([A-Z]{4}\d{3}|[A-Z]{2}\d{3}[A-Z]{2})\b/.exec(vd_semAcento_(nome));   // placa estrangeira no começo do título (13/10/2026)
  if (estrIni && dados.pais) nome = nome.replace(estrIni[0], ' ABC1D23 ');   // troca por uma placa de mentira só para separar as partes
  if (!vd_placaDoTexto_(nome)) nome = '';   // título fora do padrão (ex.: "image.png"): monta do zero
  // nº da ordem antes da placa ("4496 BBV0H58 ETIOS …", card criado à mão) não é parte do carro (09/10/2026)
  var ps0 = vd_semAcento_(nome).replace(/^[\s\d]+(?=[A-Z]{3}[\s\-]?\d[A-Z0-9]\d{2}\b)/, '').replace(/\b[A-Z]{3}[\s\-]?\d[A-Z0-9]\d{2}\b/, ' ').replace(/[^A-Z0-9 \-]/g, ' ').split(/\s+/).map(function (t) { return t.replace(/^-+|-+$/g, ''); }).filter(String);   // 17/10: hífen do carro fica (F-250, HR-V, T-CROSS)
  var ps = ps0.filter(function (t) { return VD_LIXO_TITULO.indexOf(t) < 0; });
  var r = { carro: '', cor: dados.cor || '', seguradora: dados.seguradora || '' };
  if (ps.length && !r.seguradora && (ps[ps.length - 1] === 'PARTICULAR' || ps[ps.length - 1] === 'RETORNO' || VD_SEGURADORAS.some(function (s) { return s[0] === ps[ps.length - 1]; }))) r.seguradora = ps.pop();
  else if (ps.length && r.seguradora && ps[ps.length - 1] === vd_semAcento_(r.seguradora)) ps.pop();
  // 17/10/2026 (DRL8G82 "HONDA CIVIC CINZA AZUL", orçamento da Porto): outra seguradora no fim do título também sai (AZUL é
  // seguradora e cor) e a cor lida do anexo não fica repetida no carro ("HONDA CIVIC CINZA CINZA PORTO")
  else if (ps.length > 1 && r.seguradora && VD_SEGURADORAS.some(function (s) { return s[0] === ps[ps.length - 1]; })) ps.pop();
  /* 12/11/2026 (BBW5I86 "CAPTUR TOKIO MARINE TOKIO MARINE TOKIO MARINE TOKIO MARINE PRETA TOKIO MARINE"): seguradora com mais de
   * uma palavra ("TOKIO MARINE") não saía do fim do título — a comparação era só com a última palavra — e cada edição do
   * pedido colava o nome mais uma vez. Agora o nome inteiro sai do fim (quantas vezes estiver repetido), antes e depois da cor. */
  var segPs = vd_semAcento_(r.seguradora || '').replace(/[^A-Z0-9 \-]/g, ' ').split(/\s+/).filter(String);
  function tiraSegFim(min) {
    while (segPs.length >= min && ps.length > segPs.length && ps.slice(-segPs.length).join(' ') === segPs.join(' ')) ps.length -= segPs.length;
  }
  tiraSegFim(2);
  if (r.cor) { var corN = vd_semAcento_(r.cor); for (var k0 = ps.length - 1; k0 > 0; k0--) if (ps[k0] === corN) { ps.splice(k0, 1); break; } }
  tiraSegFim(2);
  for (var k = ps.length - 1; k > 0; k--) {
    if (VD_CORES.indexOf(ps[k]) >= 0 && !(r.cor && k < ps.length - 1)) { var c = ps.splice(k, 1)[0]; if (!r.cor) r.cor = c; break; }
  }
  // 12/11/2026 (varredura: ATZ8J34 "MONTANA GENTE PRATA GENTE", AYZ5A19 "S10 ZACARIAS PRETA ZACARIAS" e mais 4): seguradora de
  // uma palavra que ficou antes da cor também sai — depois de separar a cor, para "Q5 AZUL AZUL" (cor e seguradora) não mudar
  tiraSegFim(1);
  // 19/11/2026 (Weslley, TBA8F60 "ONIX BRADESCO ZACARIAS BRANCA BRADESCO": "está duplicando nome do card"): em card de
  // concessionária o nome da seguradora ficava no MEIO do nome do carro (antes do ZACARIAS) e voltava no fim a cada gravação.
  // A seguradora sai de qualquer posição do nome do carro (menos da 1ª palavra, que é o modelo).
  if (segPs.length) {
    for (var k2 = ps.length - segPs.length; k2 >= 1; k2--) {
      if (ps.length > segPs.length && ps.slice(k2, k2 + segPs.length).join(' ') === segPs.join(' ')) ps.splice(k2, segPs.length);
    }
  }
  r.carro = ps.join(' ') || vd_carroCurto_(dados.modelo || '');
  return r;
}

/* ---------- OCR para o servidor próprio (16/10/2026) ----------
 * O servidor (Google Cloud) manda o arquivo e recebe o MESMO texto que o robô usa (conversão do Drive, vd_ocr_): os leitores
 * foram afinados nesse texto. Só para conta que participa do quadro; só lê — não grava nada no Trello. */
function vdf_ocrServidor(token, base64, mime, nome) {
  vdf_usuario_(token);
  var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime || 'application/pdf', nome || 'arquivo');
  return { texto: vd_ocr_(blob, nome || 'arquivo') };
}

/* ---------- fotos do card no topo do formulário 2.0 (carrossel, Weslley 16/10/2026) ----------
 * As fotos (anexos de imagem) vêm como miniaturas do próprio Trello (previews), em data URL — o navegador não abre
 * o anexo direto (o Trello exige login). Capa primeiro. "Usar como capa" troca a capa do card na hora. */
function vdf_fotosDoCard_(token, shortLink) {
  vdf_usuario_(token);
  var board = vd_api_('/boards/' + vd_board_(), { query: { fields: 'id' } });
  var c = vd_api_('/cards/' + shortLink, { query: { fields: 'idBoard,idAttachmentCover', attachments: 'true', attachment_fields: 'name,mimeType,isUpload,url,previews,date,bytes' } });
  if (c.idBoard !== board.id) throw new Error('Este card não é do quadro do formulário.');
  var fotos = (c.attachments || []).filter(function (a) {
    return a.isUpload && (/^image\//i.test(a.mimeType || '') || /\.(jpe?g|png|webp|gif)$/i.test(a.name || ''));
  });
  fotos.sort(function (a, b) { return (b.id === c.idAttachmentCover) - (a.id === c.idAttachmentCover) || String(b.date || '').localeCompare(String(a.date || '')); });
  return { card: c, fotos: fotos };
}
/* menor preview com pelo menos `min` px de largura (sem preview: o próprio arquivo, se for pequeno) */
function vdf_urlPreview_(a, min) {
  var ps = (a.previews || []).filter(function (p) { return p && p.url && p.width; }).sort(function (x, y) { return x.width - y.width; });
  var p = ps.filter(function (x) { return x.width >= min; })[0] || ps[ps.length - 1];
  if (p) return p.url;
  return (a.bytes || 0) <= 400000 ? a.url : '';
}
function vdf_baixarFotos_(lista, min, pref) {
  var cache = CacheService.getScriptCache(), out = {}, falta = [];
  lista.forEach(function (a) {
    var v = null; try { v = cache.get(pref + a.id); } catch (e) {}
    if (v) out[a.id] = v; else falta.push(a);
  });
  var reqs = [], quem = [];
  falta.forEach(function (a) { var u = vdf_urlPreview_(a, min); if (u) { reqs.push({ url: u, method: 'get', muteHttpExceptions: true, headers: { Authorization: vd_auth_() } }); quem.push(a); } });
  if (reqs.length) {
    var rs = qt_fetchAll_(reqs);
    rs.forEach(function (r, i) {
      if (r.getResponseCode() >= 300) return;
      var b = r.getBlob(), tipo = b.getContentType() || 'image/jpeg';
      if (!/^image\//i.test(tipo)) return;
      var src = 'data:' + tipo + ';base64,' + Utilities.base64Encode(b.getBytes());
      out[quem[i].id] = src;
      if (src.length < 95000) { try { cache.put(pref + quem[i].id, src, 21600); } catch (e) {} }
    });
  }
  return out;
}
/** Miniaturas para o carrossel: {capa, fotos:[{id, nome, data, capa, src}], total}. Até 12 fotos. */
function vdf_fotosCard(token, shortLink) {
  var x = vdf_fotosDoCard_(token, shortLink), lista = x.fotos.slice(0, 12);
  var srcs = vdf_baixarFotos_(lista, 300, 'vdf_mini_');
  return {
    capa: x.card.idAttachmentCover || '', total: x.fotos.length,
    fotos: lista.filter(function (a) { return srcs[a.id]; }).map(function (a) {
      return { id: a.id, nome: a.name || '', data: a.date ? vd_dataCurta_(a.date) : '', capa: a.id === x.card.idAttachmentCover, src: srcs[a.id] };
    })
  };
}
/** Uma foto maior (para ver ampliada). */
function vdf_fotoCard(token, shortLink, idAnexo) {
  var x = vdf_fotosDoCard_(token, shortLink);
  var a = x.fotos.filter(function (f) { return f.id === idAnexo; })[0];
  if (!a) throw new Error('Essa foto não está mais no card.');
  var srcs = vdf_baixarFotos_([a], 1000, 'vdf_foto_');
  return { id: a.id, src: srcs[a.id] || '' };
}
/** Copia a foto de capa de um card (o anterior, no retorno) para outro card e põe como capa. true se copiou. */
function vdf_copiarCapa_(origem, destino, placa, token) {
  var board = vd_api_('/boards/' + vd_board_(), { query: { fields: 'id' } });
  var c = vd_api_('/cards/' + origem, { query: { fields: 'idBoard,idAttachmentCover', attachments: 'true', attachment_fields: 'name,mimeType,isUpload,url,bytes' } });
  if (!c || c.idBoard !== board.id || !c.idAttachmentCover) return false;
  var a = (c.attachments || []).filter(function (x) { return x.id === c.idAttachmentCover && x.isUpload && x.url; })[0];
  if (!a || (a.bytes || 0) > 10000000) return false;
  var r = UrlFetchApp.fetch(a.url, { method: 'get', muteHttpExceptions: true, headers: { Authorization: vd_auth_() } });
  if (r.getResponseCode() >= 300) return false;
  var b = r.getBlob();
  if (!/^image\//i.test(b.getContentType() || '') && !/\.(jpe?g|png|webp|gif)$/i.test(a.name || '')) return false;
  var nome = ax_nome_(AX.FOTO, placa, ['capa']);
  b.setName(/\.\w{3,4}$/.test(nome) ? nome : nome + ((/\.(jpe?g|png|webp|gif)$/i.exec(a.name || '') || ['.jpg'])[0]));
  var at = vd_api_('/cards/' + destino.id + '/attachments', { method: 'post', multipart: { file: b, name: b.getName(), setCover: 'true' } }, token);
  if (!at || !at.id) return false;
  try { vd_api_('/cards/' + destino.id, { method: 'put', payload: { idAttachmentCover: at.id } }, token); } catch (e) {}
  return true;
}
/** Troca a capa do card por uma foto que já está nele. */
function vdf_definirCapa(token, shortLink, idAnexo) {
  var x = vdf_fotosDoCard_(token, shortLink);
  if (!x.fotos.some(function (f) { return f.id === idAnexo; })) throw new Error('Essa foto não está mais no card.');
  vd_api_('/cards/' + x.card.id, { method: 'put', payload: { idAttachmentCover: idAnexo } }, token);
  return { ok: true, capa: idAnexo };
}

/* ---------- anexos que já estão no card (evita subir o mesmo orçamento de novo) ---------- */

/** PDFs/fotos já anexados no card: {id, nome, bytes, pdf, lido} (lido = o robô já leu, abre na hora). */
function vdf_anexosDoCard_(attachments) {
  var props = PropertiesService.getScriptProperties();
  return (attachments || []).filter(vd_anexoLegivel_).map(function (a) {
    return { id: a.id, nome: a.name, arquivo: a.fileName || a.name, bytes: a.bytes || 0, pdf: /pdf/i.test(a.mimeType || '') || /\.pdf$/i.test(a.name || ''), lido: vd_anxTem_(a.id), url: a.url || '' };
  });
}
/** TODOS os anexos do card para abrir o original sem voltar ao Trello (06/10/2026): uploads de qualquer tipo e links,
 *  menos os links fixos do formulário. {id, nome, url, tipo: 'pdf'|'img'|'arq'|'link'} */
function vdf_todosAnexos_(attachments, urlForm) {
  return (attachments || []).filter(function (a) {
    if (VD_LINK.RX_EDITAR.test(a.name || '') || VD_LINK.RX_COMPRA.test(a.name || '')) return false;
    if (!a.isUpload && urlForm && String(a.url || '').indexOf(urlForm) === 0) return false;
    return !!a.url;
  }).map(function (a) {
    var m = a.mimeType || '', n = a.name || '';
    var tipo = !a.isUpload ? 'link' : (/pdf/i.test(m) || /\.pdf$/i.test(n) ? 'pdf' : (/^image\//i.test(m) || /\.(jpe?g|png|webp|gif)$/i.test(n) ? 'img' : 'arq'));
    return { id: a.id, nome: n, url: a.url, tipo: tipo, data: a.date || '' };
  });
}

/** Lê um anexo que JÁ está no card (sem novo upload). Mesmo retorno de vdf_lerDocumento, com anexoId no lugar de fileId. */
function vdf_lerAnexoCard(token, shortLink, idAnexo, placa) {
  vdf_usuario_(token);
  var board = vd_api_('/boards/' + vd_board_(), { query: { fields: 'id' } });
  var c = vd_api_('/cards/' + shortLink, { query: { fields: 'idBoard,name', attachments: 'true', attachment_fields: 'name,fileName,mimeType,isUpload,bytes,url,date' } });
  if (c.idBoard !== board.id) throw new Error('Este card não é do quadro do formulário.');
  var a = (c.attachments || []).filter(function (x) { return x.id === idAnexo; })[0];
  if (!a) throw new Error('Esse anexo não está mais no card.');
  if (!vd_anexoLegivel_(a)) throw new Error('Esse anexo não dá para ler (só PDF ou foto até 15 MB).');
  var r = vd_lerAnexoTrello_(a, { orcCompleto: true });
  // anexo lido pelo botão do formulário já ganha o nome padronizado (13/10/2026, UIC5G94: antes só na próxima abertura do card,
  // e orçamento grande nem isso — o cache curto não guardava que era orçamento)
  try {
    if (r && !r.erro && a.isUpload) {
      var temOrcA = (c.attachments || []).some(function (x) { return x.id !== a.id && String(x.name || '').indexOf(AX.ORC + AX.SEP) === 0; });
      ax_batizarLido_(c, a, r, temOrcA, token);
    }
  } catch (e) { console.log('batizar anexo lido (formulário): ' + e); }
  if (!r) throw new Error('O Trello não entregou o arquivo "' + a.name + '". Tente de novo.');
  if (r.erro) return { anexoId: a.id, jaNoCard: true, erro: 'Não consegui ler "' + a.name + '" (' + r.erro + ').' };
  var orc = r.orcFull || (r.orc ? { origem: r.orcamento, oficina: vd_orcExpandir_(r.orc.o), fo: vd_orcExpandir_(r.orc.f) } : { origem: '' });
  if (!r.orcFull && orc.fo) (r.foi || []).forEach(function (fi) { orc.fo.forEach(function (x) { if (fi[0] && x.codigo === fi[0]) { x.fornecedor = fi[1]; x.previsao = fi[2]; } }); });
  // 19/11/2026 (Weslley, TBA8F60 Onix Zacarias · O.S. 2955: "as peças do orçamento são fornecimento"): ao ler de novo o orçamento
  // de um card de concessionária (CSS), a tela mostrava as 16 peças como "passou de fornecida para oficina" e pedia o tipo de cada
  // uma — o servidor já convertia tudo para FO ao gravar, mas a prévia assustava. A leitura já volta como fornecimento.
  try { orc = vd_orcCss_(orc, c.name); } catch (e) {}
  orc.cor = r.cor; orc.seguradora = r.seguradora; orc.sinistro = r.sinistro;
  var out = vdf_respostaLeitura_(r, orc, placa);
  out.anexoId = a.id; out.jaNoCard = true; out.doCache = !!r.doCache;
  return out;
}

/** Diretoria: texto (OCR) de um anexo do card, para conferir como o leitor está enxergando o documento (06/10/2026). */
function vdf_textoAnexo(token, shortLink, idAnexo) {
  var me = vdf_usuario_(token);
  if (!vdf_ehAutorizador_(me)) throw new Error('Só a diretoria.');
  var c = vd_api_('/cards/' + shortLink, { query: { fields: 'idBoard', attachments: 'true', attachment_fields: 'name,mimeType,isUpload,bytes,url' } });
  var a = (c.attachments || []).filter(function (x) { return x.id === idAnexo; })[0];
  if (!a) throw new Error('Esse anexo não está mais no card.');
  var resp = qt_fetch_(a.url, { headers: { Authorization: vd_auth_() }, muteHttpExceptions: true });
  if (resp.getResponseCode() >= 300) throw new Error('O Trello não entregou o arquivo.');
  var texto = vd_ocr_(resp.getBlob(), a.name);
  var orc = vd_lerOrcamento_(texto);
  return { nome: a.name, texto: String(texto).slice(0, 30000), normalizado: vd_normTexto_(texto).slice(0, 30000), orcamento: { origem: orc.origem, oficina: orc.oficina, fo: orc.fo } };
}

/**
 * Card criado antes de 05/10/2026 (ou lido sem valores): busca nos orçamentos anexados o valor líquido de cada peça
 * que ainda não tem "ORÇ R$" e grava nas linhas da descrição. Quem autoriza enxerga a economia (06/10/2026, MVU1552).
 * {ok, preenchidas, nada}
 */
function vdf_valoresOrcamento(token, shortLink) {
  var me = vdf_usuario_(token);
  var card = vdf_comCompleta_(vd_api_('/cards/' + shortLink, { query: { fields: 'name,desc,idBoard,shortLink', attachments: 'true', attachment_fields: 'name,mimeType,isUpload,bytes,url,date' } }));
  var an = vd_analisar_(card.desc, card.name);
  var todas = (an.pecas || []).concat(an.naoComprar || []);
  var faltam = todas.filter(function (p) { return !p.pneu && !vd_valorOrcTxt_(p.valorOrc); });
  if (!faltam.length) return { ok: true, preenchidas: 0, nada: true };
  var ans = (card.attachments || []).filter(vd_anexoLegivel_).filter(function (a) { return /pdf/i.test(a.mimeType || '') || /\.pdf$/i.test(a.name || ''); })
    .sort(function (a, b) { var oa = /^📄/.test(a.name) ? 0 : 1, ob = /^📄/.test(b.name) ? 0 : 1; return oa - ob || String(b.date || '').localeCompare(String(a.date || '')); }).slice(0, 3);
  var feitas = {}, atual = [];
  for (var i = 0; i < ans.length && Object.keys(feitas).length < faltam.length; i++) {
    var r = null; try { r = vd_lerAnexoTrello_(ans[i], { orcCompleto: true }); } catch (e) { continue; }
    if (!r || r.erro || !r.orcamento) continue;
    var orc = r.orcFull || cp_orcDoCache_(ans[i].id); if (!orc) continue;
    var itens = (orc.oficina || []).concat(orc.fo || []).filter(function (x) { return !x.pneu && vd_valorOrcTxt_(x.valorOrc); });
    faltam.forEach(function (p) {
      var k = vd_chavePeca_(p); if (feitas[k]) return;
      var kc = cp_norm_(p.codigo);
      var it = (kc.length >= 4 ? itens.filter(function (x) { return cp_norm_(x.codigo) === kc; })[0] : null)
        || itens.filter(function (x) { return cp_similar_(p.descricao, x.descricao) > 0; })[0];
      if (!it) return;
      feitas[k] = 1; atual.push({ chave: k, codigoAntigo: p.codigo || '', valorOrc: vd_valorOrcTxt_(it.valorOrc) });
    });
  }
  if (!atual.length) return { ok: true, preenchidas: 0 };
  /* 23/12/2026 (revisão do formulário): ler os PDFs leva muitos segundos e a descrição gravada era a de ANTES — a autorização ou a
   * cotação salva nesse meio-tempo sumia. Agora trava o card, relê e só acrescenta o valor nas peças que continuam sem ele. */
  if (!SG_TRAVADO) sg_travarCard_(String(card.shortLink || shortLink));
  card = vdf_comCompleta_(vd_api_('/cards/' + shortLink, { query: { fields: 'name,desc,idBoard,shortLink' } }));
  var anAgora = vd_analisar_(card.desc, card.name), semValorAgora = {};
  (anAgora.pecas || []).concat(anAgora.naoComprar || []).forEach(function (x) { if (!x.pneu && !vd_valorOrcTxt_(x.valorOrc)) semValorAgora[vd_chavePeca_(x)] = 1; });
  atual = atual.filter(function (u) { return semValorAgora[u.chave]; });
  if (!atual.length) return { ok: true, preenchidas: 0 };
  var div = vd_dividir_(card.desc);
  var bloco = cp_atualizarNoBloco_(div.bloco, atual);
  vd_backup_(card, 'valores do orçamento preenchidos (' + me.username + ')');
  vd_gravarDesc_(card.id, bloco + (div.temMarcador ? '\n\n' + div.resto : ''), token);
  return { ok: true, preenchidas: atual.length };
}

/* ---------- leitura de documento enviado no formulário ---------- */

function vdf_lerDocumento(token, base64, mime, nome, placa) {
  vdf_usuario_(token);
  var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, nome);
  var arq = vdf_pastaTemp_().createFile(blob);
  var texto;
  try {
    texto = vd_ocr_(blob, nome);
  } catch (e) {
    return { fileId: arq.getId(), erro: 'Não consegui ler o documento (' + String(e.message || e).slice(0, 80) + '). Ele será anexado mesmo assim.' };
  }
  var orcL = vd_lerOrcamento_(texto);
  try { pv_enriquecerFo_(texto, orcL.fo); } catch (e) {}
  var out = vdf_respostaLeitura_(vd_extrair_(texto), orcL, placa);
  out.fileId = arq.getId();
  return out;
}

/** Monta a resposta de leitura (documento enviado ou anexo do card) para o formulário. */
function vdf_respostaLeitura_(r, orc, placa) {
  try { if (orc && orc.oficina) orc.oficina = vd_juntarMesmoCodigo_(orc.oficina); } catch (eJ) {}   // 24/11/2026 (SEB5A18): mesmo código = uma linha com a quantidade somada
  var placasDoc = (r.placas || []).slice(0, 5);
  var confere = !placa || placasDoc.some(function (p) { return vd_mesmaPlaca_(p, placa); });
  r.chassis = r.chassis || [];
  // 15/10/2026 (Weslley, RHR9A41): Cilia "HILUX ... 4X4 AUT 2022" virava placa "AUT2022" e, com 2 placas, o formulário
  // não preenchia nenhuma. Sugestão: a placa "com rótulo" (logo depois de PLACA) se for única; senão a única que não
  // tem cara de ano (4 dígitos 19xx/20xx).
  var rot = r.placasRot || [];
  var placaSug = rot.length === 1 ? rot[0] : '';
  if (!placaSug) {
    var semAno = placasDoc.filter(function (p) { return !/^[A-Z]{3}(19[5-9]\d|20[0-4]\d)$/.test(p); });
    if (placasDoc.length === 1) placaSug = placasDoc[0];
    else if (semAno.length === 1) placaSug = semAno[0];
  }
  return {
    confere: confere,
    placasDoc: placasDoc,
    placaSug: placaSug,
    chassi: confere && r.chassis.length === 1 ? r.chassis[0] : '',
    chassiDivergente: r.chassis.length > 1 ? r.chassis : null,
    chassiInvalido: !r.chassis.length && r.chassiInvalido ? r.chassiInvalido : '',   // 26/10/2026 (APO0I47)
    modelo: r.modelo || '', ano: r.ano || '', motor: r.motor || '',
    carro: vd_carroCurto_(r.modelo || ''),
    cor: orc.cor || '', seguradora: orc.seguradora || '', sinistro: orc.sinistro || '',
    orcamento: orc.origem ? { origem: orc.origem, oficina: orc.oficina, fo: orc.fo } : null
  };
}

function vdf_pastaTemp_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('VD_PASTA_TEMP');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var p = DriveApp.createFolder('Validação Trello — anexos temporários do formulário');
  props.setProperty('VD_PASTA_TEMP', p.getId());
  return p;
}

/* ---------- checklist FORNECIMENTO (peças FO) ---------- */

/** nomeLista: 'FORNECIMENTO' (padrão) ou 'FORNECIMENTO COMPLEMENTO'. Não repete peça que já está em qualquer FORNECIMENTO:
 *  peça que já tem item (mesmo código) só tem a descrição/previsão atualizada no item que existe (05/10/2026, Weslley:
 *  "já tinha registro de fornecimento — atualizar apenas as descrições"). Devolve quantos itens NOVOS entraram. */
/** 27/10/2026 (Weslley, KPJ9A04: "quero que o robô altere e registre a alteração"): trocas de código feitas pela última
 *  vdf_checklistFornecimento_ — {antigo, novo, desc, item}. Quem chamou comenta/registra com vdf_registrarTrocasFo_. */
var VDF_FO_TROCAS = [];
function vdf_registrarTrocasFo_(card, token, origem, usuario) {
  var trocas = VDF_FO_TROCAS; VDF_FO_TROCAS = [];
  if (!trocas.length || !card) return '';
  var txt = '🔁 **CÓDIGO ALTERADO NO FORNECIMENTO**' + (origem ? ' — ' + origem : '') + '\n' +
    trocas.map(function (t) { return '- ' + t.desc + ': ' + t.antigo + ' → **' + t.novo + '** (o item do checklist já está com o código novo; o antigo fica anotado nele como "🔁 ex")'; }).join('\n');
  try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: txt } }, token); } catch (e) { console.log('trocas FO/comentário: ' + e); }
  try { ev_registrar_('CÓDIGO CORRIGIDO', card, usuario || 'robô', trocas.map(function (t) { var e = ev_peca_({ codigo: t.novo, descricao: t.desc }); e.detalhe = 'código ' + t.antigo + ' → ' + t.novo + ' (fornecimento' + (origem ? ', ' + origem : '') + ')'; return e; })); } catch (e) {}
  return txt;
}
function vdf_checklistFornecimento_(cardId, fo, token, nomeLista) {
  VDF_FO_TROCAS = [];
  if (!fo || !fo.length) return 0;
  nomeLista = nomeLista || 'FORNECIMENTO';
  var lists = vd_api_('/cards/' + cardId + '/checklists', { query: { checkItems: 'all', checkItem_fields: 'name,due,state' } }, token);
  var todas = lists.filter(function (c) { return /^FORNECIMENTO(\s+COMPLEMENTO)?$/i.test(String(c.name || '').trim()); });   // só os oficiais (17/11/2026, AYZ5A19)
  // 17/11/2026 (AYZ5A19 S10 · O.S. 2666): o checklist tem de ter o NOME OFICIAL. Antes valia qualquer nome com "FORNECIMENTO":
  // a peça entrou no "FORNECIMENTO ZACARIAS" criado à mão 3 min antes, a trava apagou o checklist inteiro (com a peça dentro)
  // e o card ficou em FALTA CHEGAR sem nada para receber. No quadro só existem os dois nomes oficiais (aba CHECKLISTS, 17/11).
  var cl = todas.filter(function (c) { return String(c.name || '').trim().toUpperCase() === nomeLista; })[0];
  if (!cl) cl = vd_api_('/checklists', { method: 'post', payload: { idCard: cardId, name: nomeLista, pos: 'bottom' } }, token);
  var existentes = [];
  todas.forEach(function (c) { (c.checkItems || []).forEach(function (i) { existentes.push({ item: i, norm: vd_semAcento_(i.name), base: pv_baseFo_(i.name) }); }); });
  // 1ª passada: quem casa pelo código (esses itens não podem ser "roubados" pelo casamento por descrição)
  var porCodigo = {};
  fo.forEach(function (p, k) {
    var cod0 = String(p.codigo || p.codigoOrc || '').trim().replace(/\*+$/, '').replace(/\s+/g, '');
    if (!cod0) return;
    existentes.forEach(function (e, j) { if (porCodigo[j] === undefined && (vd_casaItem_(e.norm, vd_semAcento_(cod0)) || vdf_foColado_(e.norm, cod0))) porCodigo[j] = k; });
  });
  var n = 0, usados = {}, naoFoi = [], erroFo = null;
  fo.forEach(function (p, k) {
    var cod = String(p.codigo || p.codigoOrc || '').trim();
    var desc = p.pneu ? ('PNEU ' + (p.medida || '') + ' ' + (p.marca || '')).trim() : String(p.descricao || '').trim();
    // padrão do quadro: CÓDIGO DESCRIÇÃO (o fornecedor e a previsão entram depois pela rotina de fornecimento)
    cod = cod.replace(/\*+$/, '').replace(/\s+/g, '');
    // orçamento que já traz fornecedor/prazo da FO (ex.: grupo Porto): entra no item
    var nome = (cod ? cod + ' ' : '') + desc + (p.qtd && +p.qtd > 1 ? ' (x' + p.qtd + ')' : '') + (p.fornecedor ? ' - ' + String(p.fornecedor).toUpperCase() : '');
    var chave = vd_semAcento_(cod || desc);
    var candJa = existentes.filter(function (e, j) { return !usados[j] && (vd_casaItem_(e.norm, chave) || (cod && vdf_foColado_(e.norm, cod))); });
    // 27/10/2026 (KPJ9A04): sem item com o código novo, o item com o código ANTIGO (riscado no orçamento) é a mesma peça
    var codAnt = String(p.codigoAntigo || '').replace(/\s+/g, ''), viaAntigo = false;
    if (!candJa.length && codAnt) { candJa = existentes.filter(function (e, j) { return !usados[j] && (vd_casaItem_(e.norm, vd_semAcento_(codAnt)) || vdf_foColado_(e.norm, codAnt)); }); viaAntigo = candJa.length > 0; }
    // mesmo código em dois itens (sensor DIR/ESQ) com o código grudado: fica o de descrição mais parecida
    var ja = candJa.length > 1 && desc ? candJa.slice().sort(function (a, b) { return cp_similar_(desc, b.norm.slice(cod.length)) - cp_similar_(desc, a.norm.slice(cod.length)); })[0] : candJa[0];
    // sem código igual: mesma peça pela descrição (igual ou parecida) = o código mudou no orçamento novo -> atualiza o item,
    // não repete (Weslley, 05/10/2026: "cuidar pra não duplicar e atualizar; pode haver mudança de código da peça")
    if (!ja && !p.pneu && desc) {
      var melhor = -1, nota = 0;
      existentes.forEach(function (e, j) {
        if (usados[j] || porCodigo[j] !== undefined) return;
        var dEx = e.base.replace(/^[A-Z0-9][A-Z0-9.\-\/]{3,}\s+/i, '');
        var sim = cp_similar_(desc, dEx);
        if (sim > nota) { nota = sim; melhor = j; }
      });
      if (melhor >= 0) ja = existentes[melhor];
    }
    if (ja) {
      usados[existentes.indexOf(ja)] = 1;
      // item já existe: só atualiza a descrição (e a previsão, se o item ainda não tem) — nunca duplica
      try {
        var mkJa = rc_marcas_(String(ja.item.name || '').trim()), atual = mkJa.base, novo = nome;   // marcas 📍/✋/↩️ ficam (10/10/2026)
        // 27/10/2026 (KPJ9A04): casou pela descrição e o código é outro = o orçamento trocou o código → o antigo fica no item ("🔁 ex") e a troca é registrada
        // (revisão QA 27/10: só quando o orçamento DISSE qual era o antigo — casamento por descrição parecida continua silencioso, como antes)
        var codAntigo = (atual.match(/^([A-Z0-9][A-Z0-9.\-\/]{3,})\s/i) || [])[1] || '';
        if (viaAntigo && cod && codAntigo && vd_semAcento_(codAntigo) !== vd_semAcento_(cod)) {
          if (!mkJa.exCodigo) mkJa.exCodigo = codAntigo;
          VDF_FO_TROCAS.push({ antigo: codAntigo, novo: cod, desc: desc || pv_curto_(atual), item: ja.item.id });
        }
        // fornecedor que alguém já anotou no item ("... - AVENIDA") fica, se o orçamento não trouxe outro
        var sufixo = atual.match(/\s-\s[^-]+$/);
        if (!p.fornecedor && sufixo && !/\s-\s[^-]+$/.test(novo)) novo += sufixo[0];
        var upd = {};
        if (novo && novo !== atual) upd.name = rc_comMarcas_(novo, mkJa);
        if (p.previsao && !ja.item.due) upd.due = p.previsao;
        if (Object.keys(upd).length) vd_api_('/cards/' + cardId + '/checkItem/' + ja.item.id, { method: 'put', payload: upd }, token);
      } catch (e) { console.log('FO item existente: ' + e); }
      return;
    }
    var corpoFo = { name: nome, pos: 'bottom' };
    if (p.previsao) corpoFo.due = p.previsao;
    // 23/12/2026 (revisão): a falha numa peça não impede as seguintes; no fim o erro sai com a lista do que não entrou
    try { vd_api_('/checklists/' + cl.id + '/checkItems', { method: 'post', payload: corpoFo }, token); n++; }
    catch (e) { console.log('FO item novo: ' + e); naoFoi.push(p); erroFo = e; }
  });
  if (naoFoi.length) { var eFo = new Error('Fornecimento: ' + naoFoi.length + ' peça(s) não entraram no checklist (' + String((erroFo && erroFo.message) || erroFo).slice(0, 160) + ')'); eFo.naoFoi = naoFoi; eFo.incluidas = n; throw eFo; }
  return n;
}

/** Nome curto da peça FO para o aviso do que não entrou. */
function vdf_nomeFo_(p) { return ((p.codigo || p.codigoOrc || '') + ' ' + (p.pneu ? 'PNEU ' + (p.medida || '') : (p.descricao || ''))).replace(/\s+/g, ' ').trim(); }

/** Item FO com o código grudado na descrição ("5Q0919275CGRUSENSOR DE …"): começa pelo código e segue direto com letras. */
function vdf_foColado_(norm, cod) {
  var n = String(norm || '').toUpperCase(), c = vd_semAcento_(String(cod || '')).toUpperCase().replace(/\s+/g, '');
  return c.length >= 6 && n.indexOf(c) === 0 && /^[A-Z]{3}/.test(n.slice(c.length));
}

/* ---------- checklist PAGAS (peças compradas pela oficina) ---------- */

function vd_dataCurta_(s) {
  var iso = vd_dataBR_(s);
  return iso ? Utilities.formatDate(new Date(iso), 'America/Sao_Paulo', 'dd/MM') : String(s || '');
}

/** Data "dd/mm" ou "dd/mm/aaaa" -> ISO (meio-dia local). */
function vd_dataBR_(s) {
  var iso = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3], 12, 0, 0).toISOString();
  var m = String(s || '').match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (!m) { var d0 = new Date(s); return isNaN(d0.getTime()) ? '' : d0.toISOString(); }
  var ano = m[3] ? +m[3] : new Date().getFullYear();
  if (ano < 100) ano += 2000;
  var d = new Date(ano, +m[2] - 1, +m[1], 12, 0, 0);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

/** "1.647,50" / "1647.5" / "R$ 200" -> número (ou NaN). */
function vd_valorNum_(s) {
  s = String(s == null ? '' : s).replace(/R\$/i, '').replace(/\s/g, '');
  if (!s) return NaN;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (!/^-?\d*\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '');   // 14/10/2026 (A01): ".5" = 0,50 e "-12.5" = -12,50, igual ao formulário
  return parseFloat(s);
}

/** número -> "R$ 1.647,50" (padrão do quadro). */
function vd_valorBR_(v) {
  var n = typeof v === 'number' ? v : vd_valorNum_(v);
  if (isNaN(n)) return '';
  var s = n.toFixed(2).split('.');
  return 'R$ ' + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + s[1];
}

/** Data ISO de hoje + N dias (meio-dia local). */
/** Hoje + N dias ÚTEIS (sem sáb/dom/feriados das cidades do grupo — ver DIAS ÚTEIS em Validacao.gs). */
function vd_dataMaisDias_(dias) {
  return du_somarUteis_(dias);
}

/** Chave para casar peça do pedido x cotação x item de checklist. */
function vd_chavePeca_(p) {
  if (p.pneu) return vd_semAcento_('PNEU ' + String(p.medida || '').replace(/\s+/g, ''));
  var cod = vd_codigoUtil_(p.codigo);
  return vd_semAcento_(cod || p.descricao || '').replace(/\s+/g, ' ').trim();
}
/** 24/11/2026 (Weslley, SEB5A18 S10 HDI · O.S. 2728: "peças de lado diferente o sistema entendeu como peças iguais… o código é igual"):
 *  o orçamento trouxe ADESIVO DA LATERAL DIREITA e ESQUERDA DA CAÇAMBA com o MESMO código. Cotação, autorização, compra e
 *  recebimento andam pelo código — as duas linhas viravam uma só (uma cotação, uma compra, metade do valor). Mesmo código =
 *  mesma peça em quantidade: as linhas são juntadas numa só, com a quantidade somada e a descrição dizendo os lados
 *  ("… LATERAL DIR E ESQ DA CAÇAMBA", qtd 2). Só junta linhas na mesma situação (particular / não comprar / complemento iguais);
 *  código de enchimento ("0000001") e pneu não entram. */
function vd_juntarMesmoCodigo_(lista) {
  var porCod = {}, out = [];
  var num = function (v) { var n = parseFloat(String(v == null || v === '' ? 1 : v).replace(',', '.')); return isNaN(n) || n <= 0 ? 1 : n; };
  (lista || []).forEach(function (x) {
    if (!x || x.pneu) { out.push(x); return; }
    var cod = vd_codigoUtil_(x.codigo);
    if (!cod) { out.push(x); return; }
    var k = vd_semAcento_(cod).toUpperCase() + '|' + (x.particular ? 'P' : '') + '|' + (x.naoComprar ? 'N' : '') + '|' + (x.complemento ? 'C' : '');
    var a = porCod[k];
    if (!a) { porCod[k] = x; out.push(x); return; }
    var q = num(a.qtd) + num(x.qtd);
    a.qtd = String(Math.round(q * 100) / 100);
    a.descricao = vd_juntarDescricaoLados_(a.descricao, x.descricao);
    if (x.tipos && x.tipos.length) a.tipos = (a.tipos || []).concat(x.tipos.filter(function (t) { return (a.tipos || []).indexOf(t) < 0; }));
    if (!a.obs && x.obs) a.obs = x.obs;
  });
  return out;
}
function vd_juntarDescricaoLados_(a, b) {
  a = String(a || '').replace(/\s+/g, ' ').trim(); b = String(b || '').replace(/\s+/g, ' ').trim();
  var n = function (t) { return vd_semAcento_(t).toUpperCase().replace(/\s+/g, ' ').trim(); };
  if (!b || n(a) === n(b)) return a;
  var RX = /(^|\s)(DIREIT[OA]|ESQUERD[OA]|DIR|ESQ|LD|LE)(?=\s|$)\.?/i;
  var sa = n(a).replace(RX, '$1@'), sb = n(b).replace(RX, '$1@');
  if (sa === sb && sa.indexOf('@') >= 0) return vd_semAcento_(a).replace(RX, '$1DIR E ESQ').replace(/\s+/g, ' ').trim().toUpperCase();
  if (n(a).indexOf(n(b)) >= 0) return a;
  return (a + ' E ' + b).slice(0, 110);
}
/** Código sem espaços, ou '' quando é enchimento ("0000") — chave e casamento passam a usar a descrição (09/11/2026, ICT9375).
 *  30/12/2026 (RZS1J24): texto sem nenhum número ("PARALELO", "S/C", "KIT") também não é código, como em vd_codigoVazio_. Quatro peças
 *  com "PARALELO" no campo código viravam uma só, com a quantidade somada e o nome cortado. */
function vd_codigoUtil_(codigo) {
  var cod = String(codigo || '').replace(/\s+/g, '');
  return !/\d/.test(cod) || vd_codigoDeEnchimento_(cod) ? '' : cod;
}

/** O item de checklist ("CÓD DESC - FORN - R$" ou "DESC - FORN") é desta peça? Comparação exata, não por pedaço:
 *  "FAROL" não casa com "FAROL AUXILIAR - ...". Código (sem espaço e com número) casa pela 1ª palavra. */
function vd_casaItem_(nomeItem, k) {
  k = String(k || '').replace(/\s+/g, ' ').trim();
  if (!k) return false;
  var n = vd_semAcento_(nomeItem).replace(/\s+/g, ' ').trim();
  if (n === k) return true;
  if (/^\S+$/.test(k) && /\d/.test(k)) return n.indexOf(k + ' ') === 0;
  if (/^PNEU /.test(k)) return n.indexOf(k + ' ') === 0;
  return n.indexOf(k + ' - ') === 0 || n.indexOf(k + ' (X') === 0;
}

/** 23/12/2026 (revisão): o item do PAGAS é desta peça? Exato como vd_casaItem_ ("FAROL" não casa com "FAROL AUXILIAR") e ainda
 *  reconhece o formato antigo do quadro: "FORNECEDOR - [CÓDIGO] PEÇA - R$ x". A tela tem a mesma regra (casaItem). */
function vd_casaPaga_(nomeItem, k) {
  k = vd_semAcento_(k).replace(/\s+/g, ' ').trim();
  var n = vd_semAcento_(nomeItem).replace(/\s+/g, ' ').trim();
  if (!k) return false;
  if (n === k) return true;
  var seg = n.replace(/\s*·\s*(?:📍|✋|↩).*$/, '').split(/\s+-\s+/).filter(function (x) { return !/^R\$/.test(x); });
  var rx = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // código: inteiro, em qualquer lugar do nome; "-A" colado é outro código, "-FAROL" é a descrição
  if (/^\S+$/.test(k) && /\d/.test(k)) return k.length < 4 ? n.indexOf(k + ' ') === 0 || n.indexOf('[' + k + ']') >= 0
    : seg.some(function (x) { return new RegExp('(^|[\\s(\\[])' + rx + '($|[\\s)\\],;:]|-(?![A-Z0-9]{1,3}(\\s|$)))').test(x); });
  if (/^PNEU /.test(k)) return seg.some(function (x) { x = x.replace(/^(?=\S*\d)\S{4,}\s+(?=PNEU )/, ''); return x === k || x.indexOf(k + ' ') === 0; });
  // descrição: no começo ("PEÇA - FORN - R$") ou depois do fornecedor ("FORN - [CÓD] PEÇA - R$", formato antigo)
  var igual = function (x) { x = x.replace(/^\[[^\]]*\]\s*/, '').replace(/\s*\(X\d+\)$/, ''); return x === k || x.replace(/^(?=\S*\d)\S{4,}\s+/, '') === k || x.replace(/\s+(?:GENUIN[OA]|ORIGINAL|PARALEL[OA]|USAD[OA])$/, '') === k; };
  return n.indexOf(k + ' - ') === 0 || igual(seg[0]) || (seg.length > 1 && igual(seg.slice(1).join(' - ')));
}

/** Nome "CÓDIGO DESCRIÇÃO" de uma peça do pedido (como vai para os checklists). */
function vd_nomePeca_(p) {
  if (p.pneu) return ('PNEU ' + String(p.medida || '').replace(/\s+/g, '') + ' ' + (p.marca || p.categoria || '')).trim();
  var cod = vd_codigoUtil_(p.codigo);
  return ((cod ? cod + ' ' : '') + String(p.descricao || '').trim()).toUpperCase();
}

/**
 * compras = [{codigo, descricao, fornecedor, valor, previsao | dias}]
 * Item no padrão do quadro: "CÓDIGO DESCRIÇÃO - FORNECEDOR - R$ valor", previsão como data do item. Não duplica.
 */
function vd_checklistPagas_(cardId, compras, token) {
  compras = (compras || []).filter(function (c) { return String(c.fornecedor || '').trim(); });
  if (!compras.length) return 0;
  var lists = vd_api_('/cards/' + cardId + '/checklists', { query: { checkItems: 'all', checkItem_fields: 'name,due,pos' } }, token);
  // PAGAS = peças da seguradora; PAGAS PARTICULAR = peças que o cliente paga (checklists separados)
  var pagasTodas = lists.filter(function (c) { return /^PAGAS/i.test((c.name || '').trim()); });
  var existentes = [];
  pagasTodas.forEach(function (c) { (c.checkItems || []).forEach(function (i) { existentes.push(vd_semAcento_(i.name)); }); });
  var porNome = {};
  // PAGAS COMPLEMENTO = peças da seguradora que vieram de orçamento complementar
  var lista = function (part, comp) {
    var nome = part ? 'PAGAS PARTICULAR' : (comp ? 'PAGAS COMPLEMENTO' : 'PAGAS');
    if (porNome[nome]) return porNome[nome];
    var cl = pagasTodas.filter(function (c) { return String(c.name || '').trim().toUpperCase() === nome; })[0];
    if (!cl) cl = vd_api_('/checklists', { method: 'post', payload: { idCard: cardId, name: nome, pos: nome === 'PAGAS' ? 'top' : 'bottom' } }, token);
    porNome[nome] = cl;
    return cl;
  };
  var n = 0, lote = [], posMax = {};
  compras.forEach(function (c) {
    var cl = lista(!!c.particular, !!c.complemento);
    // 17/10/2026: itens vão em paralelo (vd_apiLote_) — a posição explícita mantém a ordem das peças
    if (posMax[cl.id] === undefined) posMax[cl.id] = (cl.checkItems || []).reduce(function (m, i) { return Math.max(m, +i.pos || 0); }, 0);
    var cod = vd_codigoUtil_(c.codigo).toUpperCase();   // "0000" não entra no item nem na chave (09/11/2026, ICT9375)
    var desc = String(c.descricao || '').trim().toUpperCase();
    var forn = String(c.fornecedor || '').trim().toUpperCase();
    var valor = vd_valorBR_(c.valor);
    var nome = (cod ? cod + ' ' : '') + desc + ' - ' + forn + (valor ? ' - ' + valor : '');
    var chave = vd_semAcento_(cod || desc);
    if (chave && existentes.some(function (e) { return vd_casaItem_(e, chave); })) return;
    posMax[cl.id] += 16384;
    var payload = { name: nome, pos: posMax[cl.id] };
    var due = c.previsao ? vd_dataBR_(c.previsao) : (c.dias !== undefined && c.dias !== '' ? vd_dataMaisDias_(c.dias) : '');
    if (due) payload.due = due;
    lote.push({ caminho: '/checklists/' + cl.id + '/checkItems', opts: { method: 'post', payload: payload } });
    existentes.push(vd_semAcento_(nome));
    n++;
  });
  if (lote.length) vd_apiLote_(lote, token);
  return n;
}

/* ---------- cotações do comprador (abaixo da linha de cotação) ---------- */

var VDF_LISTA_PENDENTE = 'PENDENTE AUTORIZAR';
var VDF_LISTA_FINALIZADA = 'COTAÇÃO FINALIZADA';
var VDF_LISTA_CHEGAR = 'FALTA CHEGAR';

/**
 * Lê as cotações escritas abaixo do marcador, no padrão:
 *   **FORNECEDOR**            (ou **FORNECEDOR - NT** / **FORNECEDOR - obs**)
 *   CÓDIGO DESCRIÇÃO - TIPO MARCA - R$ 200,00 - 3 dias
 * Casa cada linha com uma peça do pedido pela chave (código, ou descrição / medida).
 * Linha "OBS NOME DA PEÇA: texto" = observação do comprador para a peça.
 * Devolve {cotacoes:[{chave, fornecedor, obs, tipo, marca, valor, dias, data}], nt:[fornecedor], obs:[{chave, texto}]}
 */
/** Peça do pedido citada num texto (código, ou descrição/medida). chaves = [{chave, desc, cod}] */
function vdf_pecaDoTexto_(texto, chaves) {
  /* 17/10/2026 (teste das cópias, BDD2J09): casava pela PRIMEIRA peça cujo código aparecia DENTRO do texto — o código
   * "0000001" casava com a linha de "00000014 PARABARRO" e a cotação ia para a peça errada. Agora: código inteiro (separado
   * por espaço/pontuação) ganha; entre vários, o mais longo; só depois código dentro do texto e, por fim, a descrição. */
  var alvo = vd_semAcento_(texto).replace(/\s+/g, ' ').trim(), melhor = null, nivel = 0;
  var esc = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  for (var i = 0; i < chaves.length; i++) {
    var k = chaves[i], n = 0, tam = 0;
    if (k.cod && k.cod.length >= 4) {
      if (new RegExp('(^|[^A-Z0-9])' + esc(k.cod) + '($|[^A-Z0-9])').test(alvo)) { n = 3; tam = k.cod.length; }
      else if (alvo.indexOf(k.cod) >= 0) { n = 2; tam = k.cod.length; }
    } else if (!k.cod && k.desc && (alvo === k.desc || alvo.indexOf(k.desc) >= 0)) { n = 1; tam = k.desc.length; }
    if (n > nivel || (n && n === nivel && tam > melhor.tam)) { nivel = n; melhor = { k: k, tam: tam }; }
  }
  return melhor ? melhor.k : null;
}
function vdf_chavesPecas_(pecas) {
  return (pecas || []).map(function (p) { return { chave: vd_chavePeca_(p), desc: vd_semAcento_(p.pneu ? 'PNEU ' + p.medida : p.descricao).replace(/\s+/g, ' ').trim(), cod: vd_semAcento_(vd_codigoUtil_(p.codigo)) }; });
}
/** Linha "REMOVIDA: FORN - PEÇA - R$ 140,00" / "INDISPONÍVEL: FORN - PEÇA - R$ 140,00 - motivo" -> {tipo, forn, chave, valor, motivo} */
var VDF_RX_REMOVE = /^(REMOVIDA|INDISPON[IÍ]VEL)\s*:\s*(.+?)\s+-\s+(.+)\s+-\s+R?\$?\s*([\d.]+(?:,\d{1,2})?)(?:\s+-\s+(.*))?\s*$/i;
function vdf_lerRemocao_(l, chaves) {
  var m = l.match(VDF_RX_REMOVE);
  if (!m) return null;
  var k = vdf_pecaDoTexto_(m[3], chaves);
  return { tipo: /^REM/i.test(m[1]) ? 'REMOVIDA' : 'INDISPONIVEL', forn: m[2].trim().toUpperCase(), chave: k ? k.chave : '', valor: vd_valorNum_(m[4]), motivo: (m[5] || '').trim() };
}

/** Link do anúncio informado na cotação: '' se vazio, a URL se válida (http/https), null se inválido. */
function vdf_linkCot_(s) {
  s = String(s || '').trim();
  if (!s) return '';
  if (!/^https?:\/\/\S+$/i.test(s) || /[\s<>]/.test(s)) return null;
  s = vdf_encurtarLink_(s).replace(/\(/g, '%28').replace(/\)/g, '%29');   // parênteses quebrariam o [🔗 link](url) da descrição
  return s.length > 1500 ? null : s;
}
/**
 * Link de anúncio sem o rastreio (07/10/2026: link do AliExpress passava de 500 caracteres e era recusado).
 * AliExpress → só /item/<id>.html; Mercado Livre, Shopee, Amazon → só o caminho; outros → tira os parâmetros de rastreio.
 */
function vdf_encurtarLink_(u) {
  try {
    var m;
    if ((m = u.match(/^(https?:\/\/[^\/?#]*aliexpress\.[^\/?#]+\/item\/\d+\.html)/i))) return m[1];
    if ((m = u.match(/^(https?:\/\/[^\/?#]*(?:mercadolivre\.com\.br|mercadolibre\.com|shopee\.com\.br)\/[^?#]+)/i))) return m[1].replace(/\/+$/, '');
    if ((m = u.match(/^(https?:\/\/[^\/?#]*amazon\.[^\/?#]+\/(?:.*?\/)?dp\/[A-Z0-9]{10})/i))) return m[1];
    var semHash = u.split('#')[0], partes = semHash.split('?');
    if (partes.length < 2) return semHash;
    var q = partes.slice(1).join('?').split('&').filter(function (kv) { return kv && !/^(utm_|spm=|gatewayAdapt=|fbclid=|gclid=|srsltid=|_gl=|ref=|ref_=|tag=|tracking_id=|aff_|afSmartRedirect=|scm=|pvid=|algo_|sk=|curPageLogUid=|pdp_|_t=|srcSns=|spreadType=|bizType=|social_params=|terminal_id=|shareScene=|_randl_|_rsc=|mc=|igsh=)/i.test(kv); });
    return partes[0] + (q.length ? '?' + q.join('&') : '');
  } catch (e) { return u; }
}
/** Tira o link do fim da linha de cotação ("- [🔗 link](url)" ou "- url") e devolve {linha, link}. */
function vdf_tirarLinkCot_(l) {
  var m = l.match(/^(.*?)\s+-\s+(?:\[[^\]]*\]\()?(https?:\/\/[^\s)]+)\)?\s*$/i);
  var r = m ? { linha: m[1], link: m[2], nota: '' } : { linha: l, link: '', nota: '' };
  // 26/10/2026: "- 📝 texto" = obs. do comprador nesta cotação (fica entre o prazo e o link)
  var n = r.linha.match(/^(.*?)\s+-\s+📝\s*(.*)$/);
  if (n) { r.linha = n[1]; r.nota = n[2].trim(); }
  // 27/10/2026 (Weslley, kit): "- 🧩 KIT <id> R$ <total do kit> (<n> peças)" = esta cotação faz parte de um kit (valor da linha = parte rateada)
  var k = r.linha.match(/^(.*?)\s+-\s+🧩\s*KIT\s+([A-Z0-9]{2,10})\s+R?\$?\s*([\d.]+(?:,\d{1,2})?)\s*\((\d+)\s*PE[ÇC]AS?\)\s*$/i);
  if (k) { r.linha = k[1]; r.kit = { id: k[2].toUpperCase(), total: vd_valorNum_(k[3]), n: +k[4] }; }
  // 01/12/2026 (Weslley, custo detalhado): "- 🧾 PEÇA R$ x + FRETE R$ y + IMP R$ z" = abertura do custo (o valor da linha é o TOTAL)
  var cd = r.linha.match(VDF_RX_CUSTO);
  if (cd) {
    r.linha = cd[1]; r.custo = { peca: vd_valorNum_(cd[2]), frete: vd_valorNum_(cd[3]), imp: vd_valorNum_(cd[4]) };
    if (cd[5]) r.custo.grupo = { id: cd[5].toUpperCase(), total: vd_valorNum_(cd[6]) };   // frete do pedido de um fornecedor, dividido entre as peças
  }
  return r;
}

/* ---------- 01/12/2026 (Weslley): CUSTO DETALHADO da cotação — peça + frete + impostos ----------
 * "preciso ter campos de custo separado por custo da peça, frete, e impostos, precisamos somar também" (só esses três).
 * O comprador informa o valor da PEÇA (campo de sempre), o FRETE e os IMPOSTOS de cada cotação, por unidade; o servidor soma e
 * grava o TOTAL como valor da linha — é o total que vale para menor preço, economia contra o orçamento, autorização, compra e
 * PAGAS (nada muda nessas contas). A abertura fica na própria linha, na marca "- 🧾 PEÇA R$ x + FRETE R$ y + IMP R$ z", logo
 * depois do prazo. Cotação sem frete nem imposto continua igual à de antes (sem a marca); linha antiga = tudo é peça.
 * Frete de um fornecedor para várias peças: p.fretes = [{fornecedor, valor}] — rateado entre as peças cotadas com ele NESTE
 * envio, proporcional a valor da peça × quantidade (como o kit); vale para as cotações que vieram sem frete próprio.
 * Chave: no TESTE sempre; no principal ligado em 01/12/2026 (desligar: propriedade VD_CUSTO_DET = NAO e PU_CFG.CUSTO_DETALHADO = 'teste'). */
var VDF_RX_CUSTO = /^(.*?)\s+-\s+🧾\s*PE[ÇC]A\s+R?\$?\s*([\d.]+(?:,\d{1,2})?)\s*\+\s*FRETE\s+R?\$?\s*([\d.]+(?:,\d{1,2})?)\s*\+\s*IMP[A-Z.]*\s+R?\$?\s*([\d.]+(?:,\d{1,2})?)(?:\s*·\s*🚚\s*PEDIDO\s+([A-Z0-9]{2,10})\s+R?\$?\s*([\d.]+(?:,\d{1,2})?))?\s*$/i;
// 01/12/2026 21h — Weslley: "após novo teste de ponta a ponta dar como ok podemos levar ao principal" (teste refeito no TESTE, card ZZT9C01,
// pela tela: cotação, autorização com frete redividido, compra e cotação indisponível com substituta). Desligar: propriedade VD_CUSTO_DET=NAO
// (+ PU_CFG.CUSTO_DETALHADO: 'teste').
function vdf_custoLigado_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_CUSTO_DET', 'SIM') !== 'NAO'; } catch (e) { return false; } }
function vdf_custoCent_(v) { return Math.round((+v || 0) * 100); }
/** Texto da marca na linha da cotação ('' quando não há frete nem imposto). */
function vdf_custoMarca_(c) {
  return c && c.custo ? ' - 🧾 PEÇA ' + vd_valorBR_(c.custo.peca) + ' + FRETE ' + vd_valorBR_(c.custo.frete) + ' + IMP ' + vd_valorBR_(c.custo.imp)
    + (c.custo.grupo ? ' · 🚚 PEDIDO ' + c.custo.grupo.id + ' ' + vd_valorBR_(c.custo.grupo.total) : '') : '';
}
/** Divide `cent` centavos entre itens de peso `pesos[j]` e quantidade `qs[j]`; devolve os centavos POR UNIDADE de cada um.
 * Cada parte é arredondada para baixo e a sobra vai, um centavo por unidade, para onde ainda cabe (da maior parte para a menor):
 * nunca negativo, nunca mais que o total; se a quantidade não divide, sobram alguns centavos de fora. */
function vdf_custoRatear_(cent, pesos, qs) {
  var soma = pesos.reduce(function (a, b) { return a + b; }, 0) || 1, resto = cent;
  var us = pesos.map(function (w, j) {
    var u = Math.max(0, Math.floor(Math.min(cent * w / soma, resto) / qs[j] + 1e-9));
    resto -= u * qs[j];
    return u;
  });
  var ordem = pesos.map(function (w, j) { return j; }).sort(function (a, b) { return pesos[b] - pesos[a]; });
  for (var volta = 0, deu = true; deu && resto > 1e-9 && volta < 10000; volta++) {
    deu = false;
    ordem.forEach(function (j) { if (qs[j] <= resto + 1e-9) { us[j]++; resto -= qs[j]; deu = true; } });
  }
  return us;
}
/** Frete/imposto informado "das N peças juntas" → valor por unidade (01/12/2026, Weslley: o comprador pode digitar dos dois jeitos). */
function vdf_custoPorUnidade_(v, qtd, deTodas) {
  if (!deTodas || isNaN(v) || !(v > 0)) return v;
  var q = vd_qtdNum_(qtd);
  return q === 1 ? v : Math.round(v * 100 / q) / 100;
}
/** Abertura em texto curto para comentário, vitrine e eventos: "peça R$ x + frete R$ y + imp. R$ z". */
function vdf_custoTxt_(custo) {
  return custo ? 'peça ' + vd_valorBR_(custo.peca) + ' + frete ' + vd_valorBR_(custo.frete) + ' + imp. ' + vd_valorBR_(custo.imp) : '';
}
/** Campo de frete/imposto: vazio = 0; devolve NaN quando o texto não é um valor ou é negativo. */
function vdf_custoCampo_(v) {
  if (v == null || String(v).trim() === '') return 0;
  var n = vd_valorNum_(v);
  return isNaN(n) || n < 0 ? NaN : Math.round(n * 100) / 100;
}
/**
 * Fecha o custo das cotações deste envio: aplica o rateio do frete por fornecedor e troca o valor da linha pelo total.
 * cots = [{peca, fornecedor, valor (peça), freteV, impV, kit}] — altera no lugar; devolve as faltas.
 */
function vdf_custoFechar_(cots, fretes, foNome, idsUsados) {
  var faltas = []; idsUsados = idsUsados || {};
  (fretes || []).forEach(function (f, i) {
    var forn = foNome(f && f.fornecedor), total = vdf_custoCampo_(f && f.valor), rot = 'frete por fornecedor ' + (i + 1) + (forn ? ' (' + forn + ')' : '');
    if (!forn) { faltas.push(rot + ': falta o fornecedor'); return; }
    if (isNaN(total) || !(total > 0)) { faltas.push(rot + ': valor do frete inválido'); return; }
    // revisão de 01/12/2026 (GPT/Gemini): frete em dois lugares para o mesmo fornecedor (numa cotação E aqui) é recusado — antes o
    // frete do pedido ia inteiro para as peças que tinham ficado sem frete
    if (cots.some(function (c) { return c.peca && c.fornecedor === forn && !c.kit && c.freteV > 0; })) {
      faltas.push(rot + ': há cotação desse fornecedor que já tem frete — deixe o frete só em um lugar (na cotação ou aqui)');
      return;
    }
    var alvo = cots.filter(function (c) { return c.peca && c.fornecedor === forn && !c.kit && c.valor > 0; });
    if (!alvo.length) {
      faltas.push(rot + (cots.some(function (c) { return c.fornecedor === forn; }) ? ': as cotações desse fornecedor são de kit ou estão sem valor — o frete do pedido não tem onde entrar' : ': não há cotação desse fornecedor neste envio'));
      return;
    }
    // uma parte por PEÇA (a peça com duas opções do mesmo fornecedor recebe a mesma parte nas duas — só uma será comprada)
    var chaves = [], porPeca = {};
    alvo.forEach(function (c) { var k = vd_chavePeca_(c.peca); if (!porPeca[k]) { porPeca[k] = { peca: c.peca, menor: c.valor, cots: [] }; chaves.push(k); } porPeca[k].cots.push(c); if (c.valor < porPeca[k].menor) porPeca[k].menor = c.valor; });
    var qs = chaves.map(function (k) { return vd_qtdNum_(porPeca[k].peca.qtd); });
    var pesos = chaves.map(function (k, j) { return porPeca[k].menor * qs[j]; });
    // rateio em vdf_custoRatear_ (revisão de 01/12/2026: nunca negativo, nunca mais que o frete). O pedido ganha um código
    // (marca "· 🚚 PEDIDO <id> R$ <frete>") para a autorização poder REDIVIDIR o frete se só parte das peças for autorizada.
    var cent = vdf_custoCent_(total), us = vdf_custoRatear_(cent, pesos, qs);
    var gid; do { gid = 'F' + Math.floor(Math.random() * 1679616).toString(36).toUpperCase(); } while (idsUsados[gid]);
    idsUsados[gid] = 1;
    chaves.forEach(function (k, j) { porPeca[k].cots.forEach(function (c) { c.freteV = us[j] / 100; c.freteRateado = true; c.freteGrupo = { id: gid, total: cent / 100 }; }); });
  });
  cots.forEach(function (c) {
    if (!c.peca || c.kit) return;
    var fr = c.freteV || 0, im = c.impV || 0;
    if (!(fr > 0) && !(im > 0) && !c.freteGrupo) return;
    if (isNaN(c.valor) || !(c.valor > 0)) return;   // a falta do valor da peça já foi apontada
    c.custo = { peca: Math.round(c.valor * 100) / 100, frete: fr, imp: im };
    if (c.freteGrupo) c.custo.grupo = c.freteGrupo;   // parte zero também leva a marca: a redivisão na autorização precisa achar a peça
    c.valor = (vdf_custoCent_(c.custo.peca) + vdf_custoCent_(fr) + vdf_custoCent_(im)) / 100;
  });
  return faltas;
}
/** Obs. do comprador numa cotação: uma linha, sem link (o link tem campo próprio) e sem marcação, até 200 caracteres. */
function vdf_notaCot_(s) {
  return String(s || '').replace(/\s*\n\s*/g, ' ').replace(/https?:\/\/\S+/gi, '').replace(/\*\*|__|\[|\]/g, '').replace(/📝/g, '').replace(/\s{2,}/g, ' ').trim().slice(0, 200);
}

function vd_cotacoesDaDescricao_(desc, pecas) {
  var out = { cotacoes: [], nt: [], obs: [], semCot: [] };
  var resto = vd_dividir_(desc).resto;
  if (!resto) return out;
  var chaves = (pecas || []).map(function (p) { return { chave: vd_chavePeca_(p), desc: vd_semAcento_(p.pneu ? 'PNEU ' + p.medida : p.descricao).replace(/\s+/g, ' ').trim(), cod: vd_semAcento_(String(p.codigo || '').replace(/\s+/g, '')) }; });
  var forn = '', obs = '';
  /* 16/10/2026 (Weslley, ARW5715): bloco "RECOTAÇÃO" = a cotação autorizada ficou indisponível na compra e o comprador já trouxe
   * outra. As cotações desse bloco saem marcadas (nova = {no: cotação que caiu, motivo, quem, data}) para a autorização mostrar. */
  var recot = null, caiu = {};
  resto.split('\n').slice(1).forEach(function (raw) {
    var l = vd_limpar_(raw).trim();
    if (!l) return;
    var mrc = l.match(/^RECOTA[ÇC][ÃA]O\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s*-?\s*(.*)$/i);
    if (mrc) { recot = { data: mrc[1], quem: mrc[2].trim() }; caiu = {}; forn = ''; return; }
    if (/^COTA[ÇC][ÃA]O\s+\d{1,2}\/\d{1,2}/i.test(l) || /^AUTORIZA[ÇC][ÃA]O\s+\d{1,2}\/\d{1,2}/i.test(l) || /^DEVOLVIDA PARA COTA/i.test(l)) { recot = null; caiu = {}; }
    // cotação removida pelo cotador / indisponível na hora da compra: sai da lista (a mais recente igual)
    var rm = vdf_lerRemocao_(l, chaves);
    if (rm) {
      if (rm.chave) {
        for (var ir = out.cotacoes.length - 1; ir >= 0; ir--) {
          var q0 = out.cotacoes[ir];
          if (q0.chave === rm.chave && q0.fornecedor === rm.forn && Math.abs(q0.valor - rm.valor) < 0.005) { out.cotacoes.splice(ir, 1); break; }
        }
        if (rm.tipo === 'INDISPONIVEL') {
          out.obs.push({ chave: rm.chave, texto: '(indisponível) ' + rm.forn + ' ' + vd_valorBR_(rm.valor) + (rm.motivo ? ': ' + rm.motivo : '') });
          if (recot) caiu[rm.chave] = { no: rm.forn + ' ' + vd_valorBR_(rm.valor), motivo: rm.motivo, quem: recot.quem, data: recot.data };
        }
      }
      forn = '';
      return;
    }
    if (/^COMPRAD[OA]\s*:/i.test(l) || /^(N[ÃA]O )?AUTORIZAD[OA]\s*:/i.test(l) || /^(RE)?COTA[ÇC][ÃA]O\s+\d{1,2}\/\d{1,2}/i.test(l) || /^AUTORIZA[ÇC][ÃA]O\s+\d{1,2}\/\d{1,2}/i.test(l) || /^DEVOLVIDA PARA COTA/i.test(l) || /^MANTIDA\s*\(comprada\)/i.test(l) || /^OBS GERAL\s*:/i.test(l) || /^\(texto que estava/i.test(l)) { if (/^(AUTORIZA|DEVOLVIDA)/i.test(l)) forn = ''; return; }
    /* SEM COTAÇÃO <peça>: motivo — comprador justificou por que não cotou a peça */
    var ms = l.match(/^SEM COTA[ÇC][ÃA]O\s+(.+?)\s*:\s*(.+)$/i);
    if (ms) {
      var alvoS = vd_semAcento_(ms[1]).replace(/\s+/g, ' ').trim();
      var ks = vdf_pecaDoTexto_(alvoS, chaves);
      if (ks) out.semCot.push({ chave: ks.chave, texto: ms[2].trim() });
      return;
    }
    var mo = l.match(/^OBS\s+(.+?)\s*:\s*(.+)$/i);
    if (mo) {
      var alvoO = vd_semAcento_(mo[1]).replace(/\s+/g, ' ').trim(), pecaO = null;
      pecaO = vdf_pecaDoTexto_(alvoO, chaves);
      if (pecaO) out.obs.push({ chave: pecaO.chave, texto: mo[2].trim() });
      return;
    }
    var temValor = /R\$\s*[\d.]+|\s-\s*[\d.]+(?:,\d{1,2})?\s*(?:-|$)/i.test(l);
    if (!temValor && /^\*\*[^*]+\*\*\s*$/.test(raw.trim()) && l.length <= 60 && l.indexOf('|') < 0) {
      // cabeçalho de fornecedor
      var h = l.split(/\s+-\s+/);
      // "**IMPERIAL -**" (cabeçalho antigo, digitado à mão) = IMPERIAL: tira traço/dois-pontos do fim
      forn = h[0].replace(/[\s\-–:]+$/, '').trim().toUpperCase(); obs = h.slice(1).join(' - ').trim();
      if (/^NT\b|N[ÃA]O\s+TEM/i.test(obs) && out.nt.indexOf(forn) < 0) out.nt.push(forn);
      return;
    }
    if (!forn || !temValor) return;
    var tl = vdf_tirarLinkCot_(l);   // "- [🔗 link](url)" no fim: link do anúncio (Mercado Livre etc.)
    // peça sem código cuja descrição tem " - " dentro ("… (MACANETA INTERNA) - FOTOS EM ANEXO", BAD8318 06/10/2026): a linha
    // começa com a descrição inteira; reconhece antes de separar os campos, senão o traço da descrição vira separador
    var linha = tl.linha, LN = vd_semAcento_(tl.linha).replace(/\s+/g, ' ').trim(), pre = null;
    chaves.slice().sort(function (a, b) { return b.desc.length - a.desc.length; }).forEach(function (k) {
      if (!pre && !k.cod && k.desc && k.desc.indexOf(' - ') >= 0 && LN.indexOf(k.desc + ' - ') === 0) pre = k;
    });
    if (pre) linha = 'PECA' + LN.slice(pre.desc.length);
    var m = linha.match(/^(.+?)\s+-\s+(?:(.+?)\s+-\s+)?R?\$?\s*([\d.]+(?:,\d{1,2})?)(?:\s+-\s+(?:(\d+)\s*DIAS?(?:\s+[ÚU]T(?:EIS|IL))?|(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)|(.*?)))?\s*$/i);
    if (!m) return;
    var alvo = vd_semAcento_(m[1]).replace(/\s+/g, ' ').trim();
    var peca = pre;
    if (!peca) peca = vdf_pecaDoTexto_(alvo, chaves);
    if (!peca) return;
    var tm = String(m[2] || '').trim().toUpperCase();
    var tipo = '', marca = tm;
    var mt = tm.match(/^(GENU[IÍ]NO|ORIGINAL|PARALEL[OA]|USAD[OA])\b\s*(.*)$/i);
    if (mt) { tipo = vd_tipoNorm_(mt[1]); marca = mt[2].trim(); }
    var qn = { chave: peca.chave, fornecedor: forn, obs: obs, tipo: tipo, marca: marca, valor: vd_valorNum_(m[3]), dias: m[4] !== undefined ? +m[4] : '', data: m[5] || '', link: tl.link, nota: tl.nota || '' };
    if (tl.kit) qn.kit = tl.kit;
    if (tl.custo) qn.custo = tl.custo;
    if (recot && caiu[peca.chave]) qn.nova = caiu[peca.chave];
    // 19/10/2026 (revisão, ZZT9C01): cotação nova igual a uma que já está no card (mesmo fornecedor, tipo, marca, valor e prazo)
    // fica numa linha só — a mais nova, com a marca de "cotação nova"; antes aparecia duas vezes e ia para o "também cotado"
    if (vd_ajustes1910_()) {
      for (var id = out.cotacoes.length - 1; id >= 0; id--) {
        var qd = out.cotacoes[id];
        if (qd.chave === qn.chave && qd.fornecedor === qn.fornecedor && Math.abs(qd.valor - qn.valor) < 0.005 && (qd.tipo || '') === (qn.tipo || '') && (qd.marca || '') === (qn.marca || '') && String(qd.dias) === String(qn.dias) && ((qd.kit || {}).id || '') === ((qn.kit || {}).id || '')) { if (!qn.link && qd.link) qn.link = qd.link; out.cotacoes.splice(id, 1); }
      }
    }
    out.cotacoes.push(qn);
    // 10/10/2026 (revisão): "SEM COTAÇÃO" de bloco anterior cai quando a peça ganha cotação depois — senão a justificativa velha
    // deixava a peça autorizada passar no "Enviar compra" sem compra (vdf_salvarCompra trata naoCotadas como "não espera compra")
    out.semCot = out.semCot.filter(function (s) { return s.chave !== peca.chave; });
  });
  return out;
}

function vdf_nomeLista_(ctx, id) {
  var n = '';
  Object.keys(ctx.listas).forEach(function (k) { if (ctx.listas[k] === id) n = k; });
  return n;
}

function vdf_moverPara_(card, ctx, nomeLista, token, usuario) {
  var id = ctx.listas[nomeLista];
  if (!id) return '';
  try { st_permitir_(card.id, id); } catch (e) {}   // antes do PUT (e mesmo se alguém já arrastou para lá): a trava não desfaz
  if (id === card.idList) return '';
  var de = vdf_nomeLista_(ctx, card.idList);
  vd_api_('/cards/' + card.id, { method: 'put', payload: { idList: id, pos: 'top' } }, token);
  card.idList = id;
  vd_fixarTopo_(id, token);   // card fixo "NOVO PEDIDO" continua em primeiro (07/10/2026)
  // 24/11/2026: saiu de PENDENTE AUTORIZAR (autorizado, devolvido…) — a marca "APROVAÇÃO DIRETORIA" não vale mais
  if (de === VDF_LISTA_PENDENTE) { try { if (vdf_naDiretoria_(card)) vdf_etiquetaDiretoria_(card, false, token); } catch (e) { console.log('etiqueta diretoria: ' + e); } }
  try { ev_registrar_('COLUNA', card, usuario || 'formulário', null, { detalhe: (de || '?') + ' → ' + nomeLista }); } catch (e) {}
  return nomeLista;
}

/* 01/12/2026 (monitor: STG3I57 18/11 e ELR8A21 19/11 — "💰 0 cotação(ões) em 0 peça(s)"): quando o envio não traz cotação nova
 * (já foram salvas aos poucos) mas traz observação, justificativa ou remoção, o comentário dizia "0 em 0". Agora diz o que
 * de fato entrou. Ligado no principal em 02/12/2026 00h05 (OK do Weslley); VD_COT_RESUMO=NAO desliga. */
function vdf_resumoCotacao_(nada, nCots, nPc, nNt, nObs, nSem, nRem) {
  var ntTxt = nNt ? ' · ' + nNt + ' NT' : '';
  var novo = false; try { novo = vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_COT_RESUMO', 'SIM') !== 'NAO'; } catch (e) {}
  if (!novo) return nada ? 'enviada (salva antes aos poucos)' : nCots + ' cotação(ões) em ' + nPc + ' peça(s)' + ntTxt;
  var extra = ntTxt + (nObs ? ' · ' + nObs + ' observação(ões)' : '') + (nSem ? ' · ' + nSem + ' sem cotação (com motivo)' : '') + (nRem ? ' · ' + nRem + ' removida(s)' : '');
  return (nCots ? nCots + ' cotação(ões) em ' + nPc + ' peça(s)' : 'enviada (salva antes aos poucos)') + extra;
}

/** Card já existe: garante o link do comprador nos anexos. */
function vdf_linkComprador_(card, ctx, token, anexos) {
  try {
    var ans = anexos || vd_api_('/cards/' + card.id + '/attachments', { query: { fields: 'name,url' } });
    if (ans.some(function (a) { return VD_LINK.RX_COMPRA.test(a.name || ''); })) return;
    vd_anexarLink_(card, 'COMPRA', ctx.urlForm, token);   // relê os anexos na hora (o robô pode ter anexado no meio — 01/12/2026)
  } catch (e) {}
}

/**
 * p = {shortLink, cotacoes:[{chave, fornecedor, tipo, marca, valor, dias}], nt:['FORN'], obs:[{chave, texto}]}
 * Grava o bloco de cotação abaixo do marcador e move o card:
 * seguradora -> PENDENTE AUTORIZAR, particular -> COTAÇÃO FINALIZADA.
 */
/* 26/10/2026 (Weslley: "o comprador tem de poder alterar o código da peça quando acha o correto durante a cotação, vindo da
 * concessionária") — p.codigos = [{chave, codigo}] vai junto com o Salvar parcial / Enviar cotação (ou sozinho).
 * Ordem: primeiro a cotação deste envio (as linhas usam o código antigo), depois a troca, que regrava a linha da peça no pedido
 * e as linhas do card que são dessa peça (cotações, OBS, SEM COTAÇÃO, autorização). Peça já comprada não troca (diretoria).
 * A base de "peça nova" (VD_PK2_) troca a assinatura antiga pela nova: código corrigido não é peça nova. */
function vdf_salvarCotacao(token, p) {
  var cods = (p && p.codigos) || [];
  if (!cods.length) return vdf_salvarCotacaoBase_(token, p);
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_podeComprar_(me)) return { ok: false, faltas: ['Só o setor de compras (ou a diretoria) corrige o código na cotação — sua conta: ' + me.username + '.'] };
  var card = vdf_comCompleta_(vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl', checklists: 'all', checkItem_fields: 'name' } }));
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  var an0 = vd_analisar_(card.desc, card.name);
  var v = vdf_validarCodigos_(p.codigos, card, an0);
  if (v.faltas.length) return { ok: false, faltas: v.faltas };
  var q = {}; Object.keys(p).forEach(function (k) { if (k !== 'codigos') q[k] = p[k]; });
  var soCodigo = !(q.cotacoes || []).length && !(q.nt || []).length && !(q.obs || []).length && !(q.semCot || []).length && !(q.remover || []).length && !(q.anexos || []).length;
  var r;
  // só código no "Salvar parcial": não passa pela cotação (lá daria "Nada novo para salvar"); no "Enviar" a cotação confere a cobertura como sempre
  if (soCodigo && q.parcial) r = { ok: true, parcial: true, soCodigo: true, url: card.shortUrl, nome: card.name, lista: vdf_nomeLista_(vd_contexto_(), card.idList), n: 0, obs: 0, faltam: (function () { try { return vdf_coberturaCotacao_(card.desc, an0.pecas).faltam; } catch (e) { return []; } })(), semCot: 0 };
  else { r = vdf_salvarCotacaoBase_(token, q); if (!r || !r.ok) return r; }
  var t = vdf_trocarCodigosCard_(token, me, p.shortLink, v.trocas);
  r.codigos = t.n; r.codigosTxt = t.txt;
  return r;
}

/* 13/11/2026 (Weslley: "não tenho a opção de corrigir uma descrição e/ou código na tela de autorização" — BBW5I86): a DIRETORIA
 * corrige o código e/ou a descrição de uma peça direto da aba Autorizar, sem abrir o pedido do consultor.
 * p = {shortLink, chave, codigo, descricao} — manda só o que mudou. Vale na hora (não espera o "Autorizar").
 * Peça já comprada não muda por aqui (o item do checklist PAGAS leva o nome antigo); pneu também não (use "É pneu" no pedido).
 * As cotações, a autorização e a base de "peça nova" seguem a peça corrigida — não vira peça nova nem volta para cotação.
 * TESTE sempre; principal com VD_AUT_CORRIGIR=SIM (OK do Weslley). */
// 19/11/2026 01h22 — Weslley: "os 2" (ligar no principal). Desligar: propriedade VD_AUT_CORRIGIR=NAO (+ chave no powerup/config.js em 'teste').
function vdf_autCorrigirLigada_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_AUT_CORRIGIR', 'SIM') !== 'NAO'; } catch (e) { return false; } }
function vdf_corrigirPeca(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_autCorrigirLigada_()) return { ok: false, faltas: ['A correção de peça pela aba Autorizar ainda não está ligada neste quadro.'] };
  if (!vdf_ehAutorizador_(me)) return { ok: false, faltas: ['Só a diretoria corrige a peça pela aba Autorizar — sua conta: ' + me.username + '.'] };
  var ler = function () { return vdf_comCompleta_(vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl', checklists: 'all', checkItem_fields: 'name' } })); };
  var card = ler();
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  var an = vd_analisar_(card.desc, card.name);
  var peca = an.pecas.filter(function (x) { return vd_chavePeca_(x) === p.chave; })[0];
  if (!peca) return { ok: false, faltas: ['Peça não encontrada no pedido — abra o card de novo.'] };
  var nome = vd_nomePeca_(peca);
  if (peca.pneu) return { ok: false, faltas: [nome + ': pneu não se corrige por aqui — abra "Editar o pedido".'] };
  var pagas = [];
  (card.checklists || []).forEach(function (k) { if (/^PAGAS/i.test(String(k.name || '').trim())) (k.checkItems || []).forEach(function (i) { pagas.push(vd_semAcento_(i.name)); }); });
  var compras = []; try { compras = vd_comprasDaDescricao_(card.desc); } catch (e) {}
  var comprada = pagas.some(function (n) { return vd_casaItem_(n, p.chave); })
    || compras.some(function (c) { var ck = vd_semAcento_(String(c.codigo || '').replace(/\s+/g, '') || c.descricao || ''); return ck && ck === p.chave; });
  if (comprada) return { ok: false, faltas: [nome + ': já comprada — o item da compra leva o nome antigo. Corrija pelo "Editar o pedido".'] };
  var descNova = String(p.descricao == null ? '' : p.descricao).replace(/[\r\n|*_`<>\[\]]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 120);
  var descAnt = String(peca.descricao || '').replace(/\s+/g, ' ').trim().toUpperCase();
  var mudaDesc = !!descNova && descNova !== descAnt;
  var codAnt = String(peca.codigo || '').replace(/\s+/g, '').toUpperCase(), codDig = String(p.codigo == null ? '' : p.codigo).trim();
  var codNovo = codDig ? vdf_codigoLimpo_(codDig) : '';
  if (codDig && !codNovo) return { ok: false, faltas: [nome + ': código inválido — use só letras, números, ponto, traço ou barra (mín. 4, com número).'] };
  var mudaCod = !!codNovo && codNovo !== codAnt;
  if (p.descricao != null && !descNova) return { ok: false, faltas: [nome + ': a descrição não pode ficar vazia.'] };
  if (mudaDesc && descNova.replace(/[^A-Z]/g, '').length < 3) return { ok: false, faltas: [nome + ': descrição muito curta.'] };
  if (mudaDesc && an.pecas.some(function (x) { return x !== peca && !x.pneu && String(x.descricao || '').replace(/\s+/g, ' ').trim().toUpperCase() === descNova && String(x.codigo || '').replace(/\s+/g, '').toUpperCase() === (mudaCod ? codNovo : codAnt); })) return { ok: false, faltas: [nome + ': já existe outra peça no card com esse código e essa descrição.'] };
  if (!mudaDesc && !mudaCod) return { ok: false, faltas: ['Nada mudou: o código e a descrição são os mesmos.'] };
  var txt = [], chave = p.chave;
  if (mudaDesc) {
    var d = vdf_trocarDescricaoCard_(token, me, card, an, peca, descNova);
    if (!d.ok) return { ok: false, faltas: [nome + ': não consegui achar a linha da peça no card — corrija pelo "Editar o pedido".'] };
    txt.push('descrição: ' + descAnt + ' → ' + descNova); chave = d.chave;
    if (mudaCod) { card = ler(); an = vd_analisar_(card.desc, card.name); }
  }
  if (mudaCod) {
    var v = vdf_validarCodigos_([{ chave: chave, codigo: codNovo }], card, an);
    if (v.faltas.length) return { ok: false, faltas: v.faltas, parcial: txt };
    var t = vdf_trocarCodigosCard_(token, me, p.shortLink, v.trocas);
    if (!t.n) return { ok: false, faltas: [nome + ': o código não foi trocado — abra o card de novo.'], parcial: txt };
    txt.push('código: ' + (codAnt || 'sem código') + ' → ' + codNovo);
  }
  return { ok: true, nome: card.name, url: card.shortUrl, txt: txt };
}
/** Troca a DESCRIÇÃO da peça no card: linha do pedido + linhas abaixo do marcador que são dela (cotações, OBS, autorização);
 *  a base de "peça nova" troca a assinatura. Devolve {ok, chave} (chave nova da peça). */
function vdf_trocarDescricaoCard_(token, me, card, an, peca, descNova) {
  var chaves = vdf_chavesPecas_(an.pecas), chaveAnt = vd_chavePeca_(peca);
  var div = vd_dividir_(card.desc), bloco = div.bloco, resto = div.temMarcador ? div.resto : VD.MARCADOR;
  var escRx = function (s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  var nova = JSON.parse(JSON.stringify(peca)); nova.descricao = descNova;
  var linhaNova = vd_linhaPeca_(nova, 0).replace(/^1\. /, ''), achou = false, sigNova = '';
  bloco = bloco.split('\n').map(function (l) {
    if (achou || vd_sigItem_(l) !== peca.sig) return l;
    achou = true;
    var mNum = l.match(/^(\s*\d+\s*[.)\-]\s*)/), nl = (mNum ? mNum[1].replace(/\s+$/, ' ') : '') + linhaNova;
    sigNova = vd_sigItem_(nl);
    return nl;
  }).join('\n');
  if (!achou) return { ok: false };
  var descU = String(peca.descricao || '').replace(/\s+/g, ' ').trim();
  var rxDesc = descU ? new RegExp(escRx(descU).replace(/\\?\s+/g, '\\s+'), 'i') : null;
  resto = resto.split('\n').map(function (raw, i) {
    if (i === 0 || !rxDesc) return raw;
    var l = vd_limpar_(raw).trim(); if (!l) return raw;
    var k = vdf_pecaDoTexto_(l, chaves); if (!k || k.chave !== chaveAnt) return raw;
    return raw.replace(rxDesc, descNova);
  }).join('\n');
  vd_backup_(card, 'descrição corrigida na autorização por ' + me.username);
  vd_gravarDesc_(card.id, bloco.replace(/\s+$/, '') + '\n\n' + resto.replace(/^\s+/, ''), token);
  try {
    var props = PropertiesService.getScriptProperties(), kPk = 'VD_PK2_' + card.id, bt = props.getProperty(kPk);
    if (bt !== null && sigNova) {
      var base = JSON.parse(bt).map(vd_pkH_), i0 = base.indexOf(vd_pkH_(peca.sig));
      if (i0 >= 0) { base[i0] = vd_pkH_(sigNova); props.setProperty(kPk, JSON.stringify(base)); }
    }
  } catch (e) { console.log('descrição corrigida/base: ' + e); }
  // 31/12/2026 (revisão): peça sem código deixada em "não autorizar" continua assim com a descrição nova
  try {
    var psD = PropertiesService.getScriptProperties(), kD = 'VDF_AUT_NAO_' + card.id, mD = JSON.parse(psD.getProperty(kD) || 'null'), chN = vd_chavePeca_(nova);
    if (mD && mD[chaveAnt] && chN !== chaveAnt) { mD[chN] = mD[chaveAnt]; delete mD[chaveAnt]; psD.setProperty(kD, JSON.stringify(mD)); }
  } catch (e) { console.log('descrição corrigida/não autorizar: ' + e); }
  try { var ev = ev_peca_(nova); ev.detalhe = 'descrição ' + descU.toUpperCase() + ' → ' + descNova + ' (autorização)'; ev_registrar_('DESCRIÇÃO CORRIGIDA', card, me.username, [ev]); } catch (e) {}
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '✏️ **DESCRIÇÃO CORRIGIDA NA AUTORIZAÇÃO** — ' + me.fullName + '\n- ' + descU.toUpperCase() + ' → ' + descNova + '\nAs cotações e a autorização desta peça seguem a descrição nova.' } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, chave: vd_chavePeca_(nova) };
}

/** Normaliza o código digitado pelo comprador: maiúsculo, sem espaço; '' se não parece código (4–40, com número). */
function vdf_codigoLimpo_(s) {
  var c = String(s || '').replace(/\s+/g, '').toUpperCase();
  return /^[A-Z0-9][A-Z0-9.\-\/]{3,39}$/.test(c) && /\d/.test(c) ? c : '';
}
/** Confere as trocas pedidas: peça existe, não é pneu, não foi comprada, código válido, diferente e sem repetir outra peça. */
function vdf_validarCodigos_(lista, card, an) {
  var faltas = [], trocas = [];
  var porChave = {}; an.pecas.forEach(function (x) { porChave[vd_chavePeca_(x)] = x; });
  var pagas = [];
  (card.checklists || []).forEach(function (k) { if (/^PAGAS/i.test(String(k.name || '').trim())) (k.checkItems || []).forEach(function (i) { pagas.push(vd_semAcento_(i.name)); }); });
  var compras = []; try { compras = vd_comprasDaDescricao_(card.desc); } catch (e) {}
  var usados = {}; an.pecas.forEach(function (x) { var c = vd_semAcento_(String(x.codigo || '').replace(/\s+/g, '')); if (c) usados[c] = vd_chavePeca_(x); });
  (lista || []).forEach(function (x) {
    var peca = porChave[x && x.chave];
    if (!peca) return faltas.push('Peça não encontrada no pedido (' + String((x && x.chave) || '?') + ') — abra o card de novo.');
    var nome = vd_nomePeca_(peca), ch = vd_chavePeca_(peca);
    if (peca.pneu) return faltas.push(nome + ': pneu não tem código para corrigir.');
    var novo = vdf_codigoLimpo_(x.codigo);
    if (!novo) return faltas.push(nome + ': código novo inválido — use só letras, números, ponto, traço ou barra (mín. 4, com número).');
    var antigo = String(peca.codigo || '').replace(/\s+/g, '').toUpperCase();
    if (novo === antigo) return;
    if (usados[vd_semAcento_(novo)] && usados[vd_semAcento_(novo)] !== ch) return faltas.push(nome + ': o código ' + novo + ' já é de outra peça do card.');
    var comprada = pagas.some(function (n) { return vd_casaItem_(n, ch); })
      || compras.some(function (c) { var ck = vd_semAcento_(String(c.codigo || '').replace(/\s+/g, '') || c.descricao || ''); return ck && ck === ch; });
    if (comprada) return faltas.push(nome + ': já comprada — o código não muda mais pela cotação (fale com a diretoria).');
    trocas.push({ chave: ch, antigo: antigo, codigo: novo });
  });
  return { faltas: faltas, trocas: trocas };
}
/** Aplica as trocas de código no card (relido): linha da peça no pedido + linhas do card dessa peça; base de peça nova; evento; comentário. */
function vdf_trocarCodigosCard_(token, me, shortLink, trocas) {
  if (!trocas || !trocas.length) return { n: 0, txt: [] };
  var card = vdf_comCompleta_(vd_api_('/cards/' + shortLink, { query: { fields: 'name,desc,shortLink,shortUrl,idList' } }));
  var an = vd_analisar_(card.desc, card.name);
  var chaves = vdf_chavesPecas_(an.pecas);
  var div = vd_dividir_(card.desc), bloco = div.bloco, resto = div.temMarcador ? div.resto : VD.MARCADOR;
  var feitas = [], pares = [], escRx = function (s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  trocas.forEach(function (t) {
    var peca = an.pecas.filter(function (x) { return vd_chavePeca_(x) === t.chave; })[0];
    if (!peca) return;
    var nova = JSON.parse(JSON.stringify(peca)); nova.codigo = t.codigo; if (nova.acessorio) nova.acessorio = false;
    var linhaNova = vd_linhaPeca_(nova, 0).replace(/^1\. /, ''), achou = false, sigNova = '';
    bloco = bloco.split('\n').map(function (l) {
      if (achou || vd_sigItem_(l) !== peca.sig) return l;
      achou = true;
      var mNum = l.match(/^(\s*\d+\s*[.)\-]\s*)/), nl = (mNum ? mNum[1].replace(/\s+$/, ' ') : '') + linhaNova;
      sigNova = vd_sigItem_(nl);
      return nl;
    }).join('\n');
    if (!achou) return;
    // linhas abaixo do marcador que são desta peça (pelo código/descrição antigos): o código antigo vira o novo; sem código, o novo entra antes da descrição
    var descU = String(peca.descricao || '').trim().toUpperCase();
    resto = resto.split('\n').map(function (raw, i) {
      if (i === 0) return raw;
      var l = vd_limpar_(raw).trim(); if (!l) return raw;
      var k = vdf_pecaDoTexto_(l, chaves); if (!k || k.chave !== t.chave) return raw;
      if (t.antigo) return raw.replace(new RegExp('(^|[^A-Z0-9])' + escRx(t.antigo) + '(?![A-Z0-9])', 'i'), '$1' + t.codigo);
      var ix = raw.toUpperCase().indexOf(descU);
      return ix >= 0 && descU ? raw.slice(0, ix) + t.codigo + ' ' + raw.slice(ix) : raw;
    }).join('\n');
    feitas.push({ peca: peca, nova: nova, antigo: t.antigo, codigo: t.codigo });
    if (sigNova) pares.push({ antes: peca.sig, depois: sigNova });
  });
  if (!feitas.length) return { n: 0, txt: [] };
  vd_backup_(card, 'código corrigido na cotação por ' + me.username);
  vd_gravarDesc_(card.id, bloco.replace(/\s+$/, '') + '\n\n' + resto.replace(/^\s+/, ''), token);
  // base de "peça nova": a assinatura antiga dá lugar à nova (peça que ainda não estava na base continua fora dela)
  try {
    var props = PropertiesService.getScriptProperties(), kPk = 'VD_PK2_' + card.id, bt = props.getProperty(kPk);
    if (bt !== null) {
      var base = JSON.parse(bt).map(vd_pkH_), mudou = false;
      pares.forEach(function (x) { var i = base.indexOf(vd_pkH_(x.antes)); if (i >= 0) { base[i] = vd_pkH_(x.depois); mudou = true; } });
      if (mudou) props.setProperty(kPk, JSON.stringify(base));
    }
  } catch (e) { console.log('código corrigido/base: ' + e); }
  // 31/12/2026: a peça deixada em "não autorizar" continua assim com o código novo
  try {
    var psN = PropertiesService.getScriptProperties(), kNao = 'VDF_AUT_NAO_' + card.id, mNao = JSON.parse(psN.getProperty(kNao) || 'null'), trocouN = false;
    if (mNao) feitas.forEach(function (f) { var a = vd_chavePeca_(f.peca), d = vd_chavePeca_(f.nova); if (a !== d && mNao[a]) { mNao[d] = mNao[a]; delete mNao[a]; trocouN = true; } });
    if (trocouN) psN.setProperty(kNao, JSON.stringify(mNao));
  } catch (e) { console.log('código corrigido/não autorizar: ' + e); }
  var txt = feitas.map(function (f) { return String(f.peca.descricao || '').toUpperCase() + ': ' + (f.antigo || 'sem código') + ' → ' + f.codigo; });
  try { ev_registrar_('CÓDIGO CORRIGIDO', card, me.username, feitas.map(function (f) { var e = ev_peca_(f.nova); e.detalhe = 'código ' + (f.antigo || '(sem)') + ' → ' + f.codigo + ' (cotação)'; return e; })); } catch (e) {}
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🔁 **CÓDIGO CORRIGIDO NA COTAÇÃO** — ' + me.fullName + '\n' + txt.map(function (s) { return '- ' + s; }).join('\n') + '\nAs cotações e a autorização desta peça seguem o código novo.' } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { n: feitas.length, txt: txt };
}

/* ---------- 27/10/2026 (Weslley): cotação de KIT ----------
 * "existem peças que podem vir em kits … ou temos que dividir o valor entre as duas peças ou colocar o custo em uma e deixar
 * outra sem comprar". O comprador lança UMA cotação (fornecedor, tipo, marca, valor do kit, prazo) para 2+ peças do pedido; o
 * servidor grava uma linha por peça com o valor RATEADO (proporcional ao valor líquido do orçamento de cada peça; sem orçamento
 * em alguma peça, partes iguais) e a marca "- 🧩 KIT <id> R$ <total> (<n> peças)". A soma das partes fecha com o valor do kit.
 * Autorização: o kit é autorizado inteiro (todas as peças pelo kit) ou não é — conferido em vdf_autorizar. */
function vdf_kitRateio_(total, pecas) {
  var qs = pecas.map(function (p) { return vd_qtdNum_(p.qtd); });
  var orc = pecas.map(function (p) { var v = vd_valorNum_(vd_valorOrcTxt_(p.valorOrc)); return isNaN(v) ? 0 : v; });
  var porOrc = orc.every(function (v) { return v > 0; });
  var pesos = pecas.map(function (p, i) { return porOrc ? orc[i] * qs[i] : qs[i]; });
  var soma = pesos.reduce(function (a, b) { return a + b; }, 0) || 1;
  var cent = Math.round(total * 100), usados = 0;
  var unit = pecas.map(function (p, i) {
    var parte = i === pecas.length - 1 ? cent - usados : Math.round(cent * pesos[i] / soma);
    var u = Math.round(parte / qs[i]);   // valor da linha é o da unidade
    usados += u * qs[i];
    return u / 100;
  });
  return { unit: unit, criterio: porOrc ? 'orçamento' : 'partes iguais' };
}
function vdf_kitExpandir_(k, porChave, foNome, auts, idsUsados, i) {
  var faltas = [], rot = 'kit ' + (i + 1);
  var chaves = (k && k.chaves || []).filter(function (c, j, a) { return c && a.indexOf(c) === j; });
  var pecas = chaves.map(function (c) { return porChave[c]; });
  if (chaves.length < 2) faltas.push(rot + ': escolha pelo menos 2 peças do pedido');
  if (pecas.some(function (x) { return !x; })) faltas.push(rot + ': peça não encontrada no pedido — abra o card de novo');
  var forn = foNome(k && k.fornecedor), valor = vd_valorNum_(k && k.valor), dias = String(k && k.dias == null ? '' : k.dias).trim();
  if (!forn) faltas.push(rot + ': falta o fornecedor');
  if (isNaN(valor) || valor <= 0) faltas.push(rot + ': valor do kit inválido');
  if (dias !== '' && !/^\d+$/.test(dias)) faltas.push(rot + ': prazo em dias úteis (número)');
  pecas.forEach(function (x) {
    if (!x) return;
    if (x.pneu) faltas.push(rot + ': pneu não entra em kit');
    if ((auts || []).some(function (a) { return a.chave === vd_chavePeca_(x); })) faltas.push(rot + ': ' + vd_nomePeca_(x) + ' já está autorizada — kit só com peças ainda não autorizadas');
  });
  if (faltas.length) return { faltas: faltas, cots: [] };
  var id; do { id = 'K' + Math.floor(Math.random() * 1679616).toString(36).toUpperCase(); } while (idsUsados[id]);
  idsUsados[id] = 1;
  var rt = vdf_kitRateio_(valor, pecas), tipo = vd_tipoNorm_(k.tipo || '') || '', marca = String(k.marca || '').trim().toUpperCase();
  if (rt.unit.some(function (u) { return !(u > 0); })) return { faltas: [rot + ': valor do kit baixo demais para dividir entre as peças (alguma ficaria com R$ 0,00)'], cots: [] };   // revisão QA 27/10
  var kit = { id: id, total: Math.round(valor * 100) / 100, n: pecas.length };
  return { faltas: [], cots: pecas.map(function (x, j) {
    return { peca: x, fornecedor: forn, tipo: tipo, marca: marca, valor: rt.unit[j], dias: dias, link: vdf_linkCot_(k.link) || '', nota: vdf_notaCot_(k.nota), kit: kit };
  }) };
}

/* 31/12/2026 (3ª rodada da revisão, ZZT9K5x): situação de um kit lido da descrição. membros = peças do pedido que ainda têm a
 * linha do kit; desfeito = menos linhas que o "(n peças)" da marca (a cotação de alguma ficou indisponível, ou a peça saiu do
 * pedido); saiu = existe linha do kit na descrição de peça que não está mais entre as peças a comprar (removida ou 🚫). */
function vdf_kitSituacao_(lidas, kit, desc, an) {
  var linhasK = (lidas || []).filter(function (q) { return q.kit && q.kit.id === kit.id; });
  var membros = linhasK.map(function (q) { return q.chave; }).filter(function (c, j, a) { return a.indexOf(c) === j; });
  var desfeito = (+kit.n || 0) > membros.length, saiu = false;
  if (desfeito) {
    try {
      var nz = function (t) { return vd_semAcento_(vd_limpar_(String(t || ''))).replace(/\s+/g, ' ').trim(); };
      var nomes = ((an && an.pecas) || []).map(function (x) { return nz(vd_nomePeca_(x)); });
      var rx = new RegExp('KIT\\s+' + String(kit.id).replace(/[^A-Z0-9]/gi, '') + '(?![A-Z0-9])', 'i');
      String(desc || '').split('\n').forEach(function (l) {
        if (!rx.test(l)) return;
        var cab = nz(l.split(/\s+-\s+/)[0]);
        if (cab && !/^(INDISPONIVEL|REMOVIDA|AUTORIZADO|NAO AUTORIZADA|COMPRADO)\b/.test(cab) && nomes.indexOf(cab) < 0) saiu = true;
      });
    } catch (e) { console.log('kit/situação: ' + e); }
  }
  return { membros: membros, desfeito: desfeito, saiu: saiu, q0: linhasK[0] || null };
}
/** Por que o kit se desfez, em palavras (para recusa e comentário). */
function vdf_kitMotivo_(sit) { return sit.saiu ? 'outra peça do kit saiu do pedido (foi removida ou marcada 🚫 não comprar)' : 'a cotação de outra peça do kit não está mais disponível'; }

/** Kit se autoriza inteiro. 31/12/2026 (3ª rodada): a conferência vale para o que ESTE envio toca — escolha nova por linha de kit
 *  (o kit tem de existir inteiro e todas as peças dele ficarem no kit) e peça de kit retirada / marcada 🚫 neste envio (as outras
 *  não podem ficar pelo kit). Autorização antiga que o envio não toca não gera recusa: se o kit dela se desfez, quem trata é
 *  vdf_autorizar (a peça deixa de estar autorizada, com comentário). desc/an: para dizer se a peça saiu do pedido. */
function vdf_kitConferirAutorizacao_(escolhas, lidas, autsAntes, porChave, naoComprar, desc, an) {
  var kitDe = function (ch, forn, valor) { var q = lidas.filter(function (x) { return x.chave === ch && x.fornecedor === forn && Math.abs(x.valor - valor) < 0.005; })[0]; return q && q.kit ? q.kit.id : ''; };
  var final = {}, novos = {}, tocados = {};
  (autsAntes || []).forEach(function (a) { final[a.chave] = kitDe(a.chave, a.fornecedor, +a.valor || 0); });
  Object.keys(naoComprar || {}).forEach(function (ch) { if (final[ch]) tocados[final[ch]] = 1; });
  escolhas.forEach(function (e) {
    if (!e || !porChave[e.chave]) return;
    if (final[e.chave]) tocados[final[e.chave]] = 1;   // trocou a escolha de uma peça que estava pelo kit
    final[e.chave] = kitDe(e.chave, String(e.fornecedor || '').trim().toUpperCase(), vd_valorNum_(e.valor));
    if (final[e.chave]) novos[final[e.chave]] = 1;
  });
  Object.keys(naoComprar || {}).forEach(function (ch) { final[ch] = null; });
  var faltas = [];
  var nome = function (c) { return porChave[c] ? vd_nomePeca_(porChave[c]) : c; };
  Object.keys(novos).concat(Object.keys(tocados).filter(function (id) { return !novos[id]; })).forEach(function (id) {
    var q0 = lidas.filter(function (q) { return q.kit && q.kit.id === id; })[0]; if (!q0) return;
    var sit = vdf_kitSituacao_(lidas, q0.kit, desc, an), membros = sit.membros;
    if (sit.desfeito) {
      // kit desfeito: só é falta para quem ESCOLHE o kit agora
      if (novos[id]) faltas.push(sit.saiu
        ? 'Kit ' + q0.fornecedor + ' ' + vd_valorBR_(q0.kit.total) + ' era de ' + q0.kit.n + ' peças e ' + vdf_kitMotivo_(sit) + ' — o preço do kit não vale para ' + membros.map(nome).join(' + ') + ' sem ela. Escolha outra cotação (ou peça uma cotação nova ao comprador).'
        : 'Kit ' + q0.fornecedor + ' ' + vd_valorBR_(q0.kit.total) + ' era de ' + q0.kit.n + ' peças e a cotação de uma delas não está mais disponível — o kit só vale inteiro. Para ' + membros.map(nome).join(' + ') + ', escolha outra cotação (ou peça uma cotação nova ao comprador).');
      return;
    }
    var dentro = membros.filter(function (c) { return final[c] === id; }), fora = membros.filter(function (c) { return final[c] !== id; });
    if (fora.length && dentro.length) {
      faltas.push('Kit ' + q0.fornecedor + ' ' + vd_valorBR_(q0.kit.total) + ' cobre ' + membros.map(nome).join(' + ') + ': autorize todas essas peças pelo kit, ou escolha outra cotação para cada uma.');
    }
  });
  return faltas;
}

function vdf_salvarCotacaoBase_(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_podeComprar_(me)) return { ok: false, faltas: ['Só o setor de compras (ou a diretoria) lança cotação — sua conta: ' + me.username + '.'] };
  var ctx = vd_contexto_();
  var card = vdf_comCompleta_(vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state' } }));   // 27/10/2026: checklists para saber o que já foi comprado (quem decide)
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro — não recebe cotação nem compra.'] };
  var an = vd_analisar_(card.desc, card.name);
  var porChave = {};
  an.pecas.forEach(function (x) { porChave[vd_chavePeca_(x)] = x; });
  var faltas = [];
  var foLista = []; try { foLista = fo_lista_(); } catch (e) {}
  var foNome = function (x) { try { return fo_resolver_(x, foLista).nome || String(x || '').trim().toUpperCase(); } catch (e) { return String(x || '').trim().toUpperCase(); } };
  var custoDet = vdf_custoLigado_();
  var cots = (p.cotacoes || []).map(function (c, i) {
    var peca = porChave[c.chave];
    var r = { peca: peca, fornecedor: foNome(c.fornecedor), tipo: vd_tipoNorm_(c.tipo || '') || '', marca: String(c.marca || '').trim().toUpperCase(), valor: vd_valorNum_(c.valor), dias: String(c.dias == null ? '' : c.dias).trim(), link: vdf_linkCot_(c.link), nota: vdf_notaCot_(c.nota) };
    var rot = 'cotação ' + (i + 1) + (peca ? ' (' + vd_nomePeca_(peca) + ')' : '');
    if (!peca) faltas.push(rot + ': peça não encontrada no pedido');
    if (!r.fornecedor) faltas.push(rot + ': falta o fornecedor');
    if (isNaN(r.valor) || r.valor <= 0) faltas.push(rot + ': valor inválido');
    if (r.dias !== '' && !/^\d+$/.test(r.dias)) faltas.push(rot + ': prazo em dias úteis (número)');
    if (r.tipo && r.tipo.charAt(0) === '?') faltas.push(rot + ': tipo inválido');
    if (r.link === null) faltas.push(rot + ': link inválido — cole o endereço completo, começando com http (ou deixe vazio)');
    // 01/12/2026 (custo detalhado): frete e impostos desta cotação, por unidade (vazio = zero); o total é fechado em vdf_custoFechar_
    if (custoDet) {
      r.freteV = vdf_custoCampo_(c.frete); r.impV = vdf_custoCampo_(c.impostos);
      if (isNaN(r.freteV)) { faltas.push(rot + ': frete inválido — só o valor em reais (ou deixe vazio)'); r.freteV = 0; }
      if (isNaN(r.impV)) { faltas.push(rot + ': impostos inválidos — só o valor em reais (ou deixe vazio)'); r.impV = 0; }
      // c.custoDe = 'todas': o comprador digitou o frete e os impostos das N peças juntas — o servidor divide pela quantidade
      if (peca && String(c.custoDe || '') === 'todas') { r.freteV = vdf_custoPorUnidade_(r.freteV, peca.qtd, true); r.impV = vdf_custoPorUnidade_(r.impV, peca.qtd, true); }
    }
    return r;
  });
  if (custoDet) {
    var idsFrete = {}; try { vd_cotacoesDaDescricao_(card.desc, an.pecas).cotacoes.forEach(function (q) { if (q.custo && q.custo.grupo) idsFrete[q.custo.grupo.id] = 1; }); } catch (e) {}
    faltas = faltas.concat(vdf_custoFechar_(cots, p.fretes, foNome, idsFrete));
  }
  // revisão de 01/12/2026: tela com os campos e quadro sem a chave — recusa, em vez de gravar só a peça e perder frete/impostos calado
  else if ((p.fretes || []).length || (p.cotacoes || []).some(function (c) { return c && (String(c.frete == null ? '' : c.frete).trim() || String(c.impostos == null ? '' : c.impostos).trim()); }))
    faltas.push('Frete e impostos separados ainda não estão liberados neste quadro. Apague esses campos e escreva no valor o custo total da peça.');
  // 27/10/2026 (Weslley): cotação de KIT — um preço para várias peças; vira uma linha por peça com o valor rateado
  if ((p.kits || []).length) {
    var autsK = []; try { autsK = vd_autorizacoesDaDescricao_(card.desc, an.pecas); } catch (e) {}
    var idsUsados = {}; try { vd_cotacoesDaDescricao_(card.desc, an.pecas).cotacoes.forEach(function (q) { if (q.kit) idsUsados[q.kit.id] = 1; }); } catch (e) {}
    (p.kits || []).forEach(function (k, i) {
      var ex = vdf_kitExpandir_(k, porChave, foNome, autsK, idsUsados, i);
      faltas = faltas.concat(ex.faltas);
      cots = cots.concat(ex.cots);
    });
  }
  var nt = (p.nt || []).map(foNome).filter(String);
  var obs = (p.obs || []).map(function (o) { return { peca: porChave[o.chave], texto: String(o.texto || '').replace(/\s*\n\s*/g, ' ').trim() }; }).filter(function (o) { return o.peca && o.texto; });
  var semCot = (p.semCot || []).map(function (o) { return { peca: porChave[o.chave], chave: o.chave, texto: String(o.texto || '').replace(/\s*\n\s*/g, ' ').trim() }; }).filter(function (o) { return o.peca && o.texto; });
  semCot.forEach(function (s) { if (cots.some(function (c) { return c.peca === s.peca; })) faltas.push(vd_nomePeca_(s.peca) + ': tem cotação e justificativa de não cotar ao mesmo tempo — deixe só uma'); });
  // remover / editar cotação já lançada: só antes da autorização (e da compra) daquela peça
  var lidasAntes = vd_cotacoesDaDescricao_(card.desc, an.pecas).cotacoes;
  var autsAntes = []; try { autsAntes = vd_autorizacoesDaDescricao_(card.desc, an.pecas); } catch (e) {}
  var rem = [];
  (p.remover || []).forEach(function (r) {
    var peca = porChave[r.chave], forn = String(r.fornecedor || '').trim().toUpperCase(), valor = vd_valorNum_(r.valor);
    if (!peca) return;
    if (!lidasAntes.some(function (q) { return q.chave === r.chave && q.fornecedor === forn && Math.abs(q.valor - valor) < 0.005; })) return;
    if (autsAntes.some(function (a) { return a.chave === r.chave; })) { faltas.push(vd_nomePeca_(peca) + ': já autorizada — a cotação não pode mais ser alterada (na compra, use "cotação indisponível")'); return; }
    rem.push({ peca: peca, fornecedor: forn, valor: valor });
  });
  /* 07/10/2026 (Weslley): o comprador salva a cotação aos poucos, conforme recebe.
   *  parcial = true  -> grava o que veio, card fica em EM COTAÇÃO (etiqueta COTAÇÃO PARCIAL), sem exigir cobertura, sem mencionar ninguém.
   *  parcial = false -> "enviar": exige toda peça com cotação ou motivo; sem novidade também vale (fecha o que foi salvo parcialmente). */
  var parcial = !!p.parcial;
  var nada = !cots.length && !nt.length && !obs.length && !semCot.length && !rem.length;
  var arqsCot = (p.anexos || []).filter(function (a) { return a && a.fileId; }).map(function (a) { return { fileId: a.fileId, nome: a.nome, forn: foNome(a.forn || ''), peca: porChave[a.chave] ? vd_nomePeca_(porChave[a.chave]) : '' }; });   // 23/10/2026: print/foto/PDF da cotação (por peça / por cotação / geral)
  if (nada && parcial && !arqsCot.length) faltas.push('Nada novo para salvar.');
  if (faltas.length) return { ok: false, faltas: faltas };
  /* 07/10/2026 (Weslley): cotação lançada em peça JÁ AUTORIZADA (ou comprada) é só de registro — fica na descrição e na
   * vitrine ("📝 também cotado"), mas não mexe na autorização, não move o card e não menciona ninguém. Vale quando toda
   * cotação deste envio é de peça autorizada e não há peça nova sem cotação / remoção junto. Para trocar o fornecedor
   * autorizado, o caminho continua sendo "cotação indisponível" na aba Compra. */
  // (revisão 07/10/2026) vale também no "Salvar parcial": cotação só de registro nunca move o card nem põe etiqueta
  /* 23/10/2026 (Weslley, MVU1552): compra cancelada → o comprador lança cotação nova e a tela pergunta se é só registro ou se
   * precisa de NOVA AUTORIZAÇÃO. p.reautorizar = [chaves]: a cotação autorizada dessas peças é cancelada (linha INDISPONÍVEL,
   * como a "cotação indisponível" da aba Compra) e o card volta para o autorizador. Só no "Enviar"; peça já comprada não entra. */
  var reaut = {}; var pagosR = [];
  if (!parcial && (p.reautorizar || []).length) {
    try { (vd_api_('/cards/' + card.id + '/checklists', { query: { checkItems: 'all', checkItem_fields: 'name' } }) || []).forEach(function (k) { if (/^PAGAS/i.test(String(k.name || '').trim())) (k.checkItems || []).forEach(function (i) { pagosR.push(vd_semAcento_(i.name)); }); }); }
    catch (e) { return { ok: false, faltas: ['Não consegui conferir no Trello se a peça já está comprada. Nada foi alterado — envie de novo em alguns segundos.'] }; }
    (p.reautorizar || []).forEach(function (ch) {
      if (!porChave[ch] || !autsAntes.some(function (a) { return a.chave === ch; })) return;
      if (pagosR.some(function (n) { return vd_casaPaga_(n, ch); })) return;   // comprada: a compra tem de ser cancelada antes
      if (!cots.some(function (c) { return vd_chavePeca_(c.peca) === ch; })) return;   // só com cotação nova nesta gravação
      reaut[ch] = autsAntes.filter(function (a) { return a.chave === ch; })[0];
    });
  }
  var temReaut = Object.keys(reaut).length > 0;
  var registro = cots.length > 0 && !rem.length && !semCot.length && !temReaut
    && cots.every(function (c) { return autsAntes.some(function (a) { return a.chave === vd_chavePeca_(c.peca); }); });
  if (registro) parcial = false;
  // 10/10/2026 (revisão): "Enviar cotação" em card em FALTA DADOS pulava a validação do pedido (chassi/ano/tipo nunca mais
  // eram cobrados). Salvar parcial continua valendo; enviar só depois de o card estar completo.
  if (!parcial && !registro && vdf_nomeLista_(ctx, card.idList) === VD.LISTA_FALTA) return { ok: false, faltas: ['O card está em FALTA DADOS: corrija o pedido pelo ✏️ Editar peças (o card vai para EM COTAÇÃO sozinho) antes de enviar a cotação. Enquanto isso, use "Salvar parcial".'] };
  // 23/10/2026: só arquivo da cotação, sem cotação nova — anexa e pronto (o card não muda de coluna nem de etiqueta)
  if (nada && arqsCot.length) {
    var axSo = { anexados: [], repetidos: [], falhas: [] };
    try { axSo = vdf_anexarCompra_(card, arqsCot, token, AX.COT); } catch (e) { console.log('cotação/anexos: ' + e); }
    try { vd_marcar_(card); } catch (e) {}
    return { ok: true, parcial: true, soAnexos: true, url: card.shortUrl, nome: card.name, lista: vdf_nomeLista_(ctx, card.idList), n: 0, obs: 0, faltam: [], semCot: 0, anexos: axSo.anexados.length, repetidos: axSo.repetidos, falhasAnexo: axSo.falhas };
  }
  var novaDesc = card.desc;
  if (!nada) novaDesc = vdf_descComCotacao_(card, an, me, cots, nt, obs, semCot, rem);
  var linhasReaut = [];
  if (temReaut) {
    Object.keys(reaut).forEach(function (ch) {
      var a0 = reaut[ch], pc = porChave[ch], nomeP = pc.pneu ? 'PNEU ' + String(pc.medida || '').replace(/\s+/g, '') : vd_nomePeca_(pc);
      linhasReaut.push('INDISPONÍVEL: ' + a0.fornecedor + ' - ' + nomeP + ' - ' + vd_valorBR_(a0.valor) + ' - nova cotação pelo comprador, autorizar de novo');
    });
    novaDesc = novaDesc.replace(/\s+$/, '') + '\n\n**RECOTAÇÃO ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy') + ' - ' + me.fullName + '**\n' + linhasReaut.join('\n');
  }
  // enviar: toda peça precisa de cotação OU de justificativa para não cotar (salvar parcial não exige)
  var cobPrev = vdf_coberturaCotacao_(novaDesc, an.pecas);
  if (!parcial && !registro && cobPrev.faltam.length) return { ok: false, faltas: cobPrev.faltam.map(function (n) { return n + ': sem cotação — lance a cotação, escreva o motivo de não cotar, ou use "Salvar parcial"'; }) };
  if (!nada) {
    vd_backup_(card, 'cotação ' + (parcial ? 'parcial ' : registro ? 'de registro ' : '') + 'lançada pelo formulário por ' + me.username);
    vd_gravarDesc_(card.id, novaDesc, token);
    try { fo_registrarUso_(cots.map(function (c) { return c.fornecedor; }).concat(nt), me.username); } catch (e) {}
    try {
      if (temReaut) try { ev_registrar_('COTAÇÃO INDISPONÍVEL', card, me.username, Object.keys(reaut).map(function (ch) { var e = ev_peca_(porChave[ch]); e.fornecedor = reaut[ch].fornecedor; e.valor = reaut[ch].valor; e.detalhe = 'nova cotação pelo comprador — autorizar de novo'; return e; })); } catch (e2) {}
      ev_registrar_('COTAÇÃO', card, me.username,
        cots.map(function (c) { var e = ev_peca_(c.peca); e.fornecedor = c.fornecedor; e.valor = c.valor; e.dias = c.dias; if (c.custo) e.custo = c.custo; e.detalhe = [c.tipo, c.marca].filter(String).join(' ') + (parcial ? ' (parcial)' : registro ? ' (registro, peça já autorizada)' : ''); return e; })
          .concat(semCot.map(function (x) { var e = ev_peca_(x.peca); e.detalhe = 'SEM COTAÇÃO: ' + x.texto; return e; }))
          .concat(nt.map(function (f) { return { fornecedor: f, detalhe: 'NT (não tem)' }; }))
          .concat(rem.map(function (r) { var e = ev_peca_(r.peca); e.fornecedor = r.fornecedor; e.valor = r.valor; e.detalhe = 'COTAÇÃO REMOVIDA'; return e; })));
    } catch (e) {}
  }

  /* Cobertura (somando as cotações que já estavam no card): cada peça da oficina precisa de
   * cotação OU de justificativa (SEM COTAÇÃO). Parcial (botão "Salvar parcial" ou cobertura incompleta) -> card fica
   * em EM COTAÇÃO com a etiqueta COTAÇÃO PARCIAL. Completa e enviada -> anda (seguradora: PENDENTE AUTORIZAR;
   * particular: COTAÇÃO FINALIZADA), avisando as peças não cotadas e o motivo. */
  var cob = cobPrev;
  // só peças particulares -> COTAÇÃO FINALIZADA (o consultor autoriza); havendo peça da seguradora -> PENDENTE AUTORIZAR
  // 27/10/2026 (Weslley, FOB8723): quem decide é definido pelas peças que AINDA esperam decisão (sem 🚫, sem autorização, fora
  // do PAGAS) — peça da seguradora já comprada não manda o card para a diretoria por causa de uma particular nova
  var pendDec = [];
  try { pendDec = vdf_pecasAguardandoDecisao_(card, an, autsAntes.filter(function (a) { return !reaut[a.chave]; })); } catch (e) { pendDec = []; }
  var baseQuem = pendDec.length ? pendDec : an.pecas;
  var particular = baseQuem.length ? baseQuem.every(function (x) { return vdf_pecaParticular_(x, card, an); }) : vdf_ehParticular_(card, an);
  var misto = !particular && baseQuem.some(function (x) { return x.particular; });
  var movido = '';
  if (!registro) {
    // 26/10/2026 (Weslley, TCL9H02): "Salvar parcial" com o card em FALTA DADOS guarda a cotação mas NÃO tira o card de lá —
    // ele ia para EM COTAÇÃO com o pedido incompleto (o robô devolvia logo depois). Sai de FALTA DADOS só quando o pedido completar.
    var emFalta = vdf_nomeLista_(ctx, card.idList) === VD.LISTA_FALTA;
    if (!(emFalta && (parcial || cob.faltam.length))) {
      try { movido = vdf_moverPara_(card, ctx, parcial || cob.faltam.length ? VD.LISTA_COTACAO : (particular && !vdf_naDiretoria_(card) ? VDF_LISTA_FINALIZADA : VDF_LISTA_PENDENTE), token, me.username); } catch (e) {}
    }
    try { vdf_etiquetaParcial_(card, parcial || cob.faltam.length > 0, token); } catch (e) {}
  }
  var nPc = Object.keys(cots.reduce(function (a, c) { a[c.chave || vd_chavePeca_(c.peca)] = 1; return a; }, {})).length;
  // 23/10/2026 (comprador): print/foto/PDF da cotação anexado ao card como "💬 COTAÇÃO · PLACA · FORN · dd/MM" (repetido não sobe)
  var axCot = { anexados: [], repetidos: [], falhas: [] };
  if (arqsCot.length) { try { axCot = vdf_anexarCompra_(card, arqsCot, token, AX.COT); } catch (e) { console.log('cotação/anexos: ' + e); } }
  var txtAxCot = (axCot.anexados.length ? '\n📎 Cotação: ' + axCot.anexados.join(' · ') : '') + (axCot.repetidos.length ? '\n🗑️ Não anexado (repetido): ' + axCot.repetidos.join(' · ') : '') + (axCot.falhas.length ? '\n⚠️ Arquivo que não entrou no card (falha ao anexar): ' + axCot.falhas.join(' · ') : '');
  if (registro) {
    try {
      vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '📝 **COTAÇÃO DE REGISTRO** — ' + me.fullName + ' · ' + cots.length + ' cotação(ões) em ' + nPc + ' peça(s) já autorizada(s): a autorização e a coluna não mudam. Para trocar o fornecedor autorizado, use "cotação indisponível" na aba Compra.' } }, token);
    } catch (e) {}
    try { vd_marcar_(card); } catch (e) {}
    return { ok: true, registro: true, url: card.shortUrl, nome: card.name, lista: vdf_nomeLista_(ctx, card.idList), n: cots.length, obs: obs.length, faltam: [], semCot: 0, anexos: axCot.anexados.length, falhasAnexo: axCot.falhas };
  }
  if (parcial) {
    // salva aos poucos: NÃO comenta no card (21/10/2026, Weslley: "aviso nenhum de cotação parcial, tá tumultuando") —
    // o card não anda e o comprador vê a situação no próprio formulário; o aviso sai só no "Enviar cotação".
    try { vd_marcar_(card); } catch (e) {}
    return { ok: true, parcial: true, url: card.shortUrl, nome: card.name, lista: movido || vdf_nomeLista_(ctx, card.idList), n: cots.length, obs: obs.length, faltam: cob.faltam, semCot: cob.semCot.length, anexos: axCot.anexados.length, repetidos: axCot.repetidos, falhasAnexo: axCot.falhas };
  }
  try {
    // menciona o setor de compras (quem cuida do card daqui em diante), não o consultor (05/10/2026, Weslley);
    // o consultor só é mencionado quando é ele quem autoriza (pedido particular / peças particulares dele)
    var compr = String(vd_prop_('VD_COMPRADORES', VDF_COMPRADORES_PADRAO)).toLowerCase().split(/[,;\s]+/).filter(function (u) { return u && u !== String(me.username).toLowerCase(); })[0] || '';   // 1º da lista (comprasunity), como no AUTORIZADO
    var quem = particular ? vd_criador_(card.id) : '';
    var eqC = vdf_equipeDoCard_(card), temPartC = particular || an.pecas.some(function (x) { return x.particular; });
    var mencoes = [compr].concat(temPartC && eqC.length ? eqC : [quem].concat(an.pecas.map(function (x) { return x.partPor; }))).filter(function (u, i, a) { return u && u !== String(me.username).toLowerCase() && a.indexOf(u) === i; });
    var txt = vdf_mencao_(mencoes) + '💰 **COTAÇÃO** — ' + me.fullName + ' · ' + vdf_resumoCotacao_(nada, cots.length, nPc, nt.length, obs.length, semCot.length, rem.length) + (movido ? ' → **' + movido + '**' : '');
    if (cob.faltam.length) txt += '\n⏳ **PARCIAL** — falta cotar ou justificar: ' + cob.faltam.join(', ');
    else if (cob.semCot.length) txt += '\n⛔ **NÃO COTADAS:** ' + cob.semCot.map(function (s) { return s.nome + ' (' + s.texto + ')'; }).join('; ');
    if (misto && !cob.faltam.length) txt += '\n👤 Particulares: autoriza o consultor pela aba Autorizar.';
    if (temReaut) txt += '\n🔁 **Nova autorização necessária** — autorização anterior cancelada: ' + Object.keys(reaut).map(function (ch) { var a0 = reaut[ch]; return vd_nomePeca_(porChave[ch]) + ' (' + a0.fornecedor + ' ' + vd_valorBR_(a0.valor) + ')'; }).join('; ') + '. Autorizar de novo pela aba ✅ Autorizar.';
    txt += txtAxCot;
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: txt } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, lista: movido || vdf_nomeLista_(ctx, card.idList), n: cots.length, obs: obs.length, faltam: cob.faltam, semCot: cob.semCot.length, anexos: axCot.anexados.length, repetidos: axCot.repetidos, falhasAnexo: axCot.falhas };
}

/** Monta a descrição nova com o bloco de cotação deste envio (abaixo do marcador). */
function vdf_descComCotacao_(card, an, me, cots, nt, obs, semCot, rem) {
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy');
  var ordem = [], grupos = {};
  cots.forEach(function (c) {
    if (!grupos[c.fornecedor]) { grupos[c.fornecedor] = []; ordem.push(c.fornecedor); }
    var nomeP = c.peca.pneu ? 'PNEU ' + String(c.peca.medida || '').replace(/\s+/g, '') : vd_nomePeca_(c.peca);
    grupos[c.fornecedor].push(nomeP + (c.tipo || c.marca ? ' - ' + [c.tipo, c.marca].filter(String).join(' ') : '') + ' - ' + vd_valorBR_(c.valor) + (c.dias !== '' ? ' - ' + c.dias + (c.dias === '1' ? ' dia útil' : ' dias úteis') : '')
      + vdf_custoMarca_(c)   // 01/12/2026: abertura do custo (peça + frete + impostos); o valor da linha é o total
      + (c.kit ? ' - 🧩 KIT ' + c.kit.id + ' ' + vd_valorBR_(c.kit.total) + ' (' + c.kit.n + ' peças)' : '')   // 27/10/2026: parte de um kit (antes da obs.)
      + (c.nota ? ' - 📝 ' + c.nota : '')   // 26/10/2026: obs. do comprador nesta cotação (antes do link, que fica sempre no fim)
      + (c.link ? ' - [🔗 link](' + c.link + ')' : ''));   // link do anúncio (Mercado Livre etc.): vira link clicável na descrição
  });
  var L = ['**COTAÇÃO ' + agora + ' - ' + me.fullName + '**'];
  rem.forEach(function (r) { L.push('REMOVIDA: ' + r.fornecedor + ' - ' + (r.peca.pneu ? 'PNEU ' + String(r.peca.medida || '').replace(/\s+/g, '') : vd_nomePeca_(r.peca)) + ' - ' + vd_valorBR_(r.valor)); });
  ordem.forEach(function (f) { L.push('**' + f + '**'); L = L.concat(grupos[f]); });
  nt.forEach(function (f) { if (!grupos[f]) L.push('**' + f + ' - NT**'); });
  /* 31/12/2026: enviar de novo a mesma observação (ou o mesmo motivo de não cotar) repetia a linha na descrição e no formulário.
   * O envio continua valendo; só a linha que o card já tem, igual, não entra outra vez. */
  var jaTem = { obs: [], semCot: [] }, limpo = function (t) { return vd_limpar_(String(t || '')).replace(/\s+/g, ' ').trim(); };
  try { jaTem = vd_cotacoesDaDescricao_(card.desc, an.pecas); } catch (e) {}
  var devolvida = false; try { devolvida = !!vd_ultimaDevolucao_(card.desc); } catch (e) {}   // respondendo a uma devolução, o motivo repetido entra: é ele que encerra o aviso
  obs.forEach(function (o) {
    var ch = vd_chavePeca_(o.peca);
    var ultO = jaTem.obs.filter(function (x) { return x.chave === ch; }).pop();   // compara só com a última: mudar e voltar atrás também vale
    if (ultO && limpo(ultO.texto) === limpo(o.texto)) return;
    L.push('OBS ' + vd_nomePeca_(o.peca) + ': ' + o.texto);
  });
  semCot.forEach(function (s) {
    var ult = jaTem.semCot.filter(function (x) { return x.chave === vd_chavePeca_(s.peca); }).pop();
    if (!devolvida && ult && limpo(ult.texto) === limpo(s.texto)) return;
    L.push('SEM COTAÇÃO ' + (s.peca.pneu ? 'PNEU ' + String(s.peca.medida || '').replace(/\s+/g, '') : vd_nomePeca_(s.peca)) + ': ' + s.texto);
  });
  if (L.length === 1) return card.desc;   // só repetições: a descrição fica como está

  var div = vd_dividir_(card.desc);
  var resto = div.temMarcador ? div.resto.replace(/\s+$/, '') : VD.MARCADOR;
  return div.bloco.replace(/\s+$/, '') + '\n\n' + resto + '\n\n' + L.join('\n');
}

/** Quais peças da oficina ainda não têm cotação nem justificativa de não cotar. */
function vdf_coberturaCotacao_(desc, pecas) {
  var lidas = vd_cotacoesDaDescricao_(desc, pecas);
  var faltam = [], sem = [];
  (pecas || []).forEach(function (p) {
    var k = vd_chavePeca_(p), nome = p.pneu ? 'PNEU ' + String(p.medida || '').replace(/\s+/g, '') : vd_nomePeca_(p);
    if (lidas.cotacoes.some(function (q) { return q.chave === k; })) return;
    var j = lidas.semCot.filter(function (s) { return s.chave === k; }).pop();
    if (j) sem.push({ nome: nome, texto: j.texto }); else faltam.push(nome);
  });
  return { faltam: faltam, semCot: sem };
}

/* ---------- 24/11/2026 (Weslley, QNC6B37 Peugeot 208 particular · O.S. 2959): "preciso de alguma opção que o consultor ou
 * comprador envie o fluxo de aprovação para a diretoria quando convir" ----------
 * Pedido PARTICULAR com a cotação pronta fica em COTAÇÃO FINALIZADA (o consultor autoriza). Com "Enviar para a diretoria" o card
 * ganha a etiqueta APROVAÇÃO DIRETORIA e vai para PENDENTE AUTORIZAR; enquanto tiver a etiqueta o robô NÃO o devolve para
 * COTAÇÃO FINALIZADA e o lembrete de prazo cobra a diretoria. A etiqueta sai sozinha quando o card deixa PENDENTE AUTORIZAR
 * (autorizado, devolvido para cotação…). Com a etiqueta, SÓ a diretoria autoriza (Weslley, 24/11 09h29). */
var VDF_ETIQUETA_DIRETORIA = 'APROVAÇÃO DIRETORIA';
function vdf_naDiretoria_(card) {
  var ls = card && card.labels;
  if (!ls && card && card.id) { try { ls = vd_api_('/cards/' + card.id + '/labels', { query: { fields: 'name' } }) || []; } catch (e) { ls = []; } card.labels = ls; }   // guarda: não busca de novo a cada peça
  return (ls || []).some(function (l) { return String(l.name || '').toUpperCase() === VDF_ETIQUETA_DIRETORIA; });
}
function vdf_etiquetaDiretoria_(card, por, token) {
  var id = pz_labelId_(card.idBoard || vd_board_(), VDF_ETIQUETA_DIRETORIA, 'purple');
  var tem = (card.labels || []).some(function (l) { return l.id === id || String(l.name || '').toUpperCase() === VDF_ETIQUETA_DIRETORIA; });
  if (por && !tem) { vd_api_('/cards/' + card.id + '/idLabels', { method: 'post', payload: { value: id } }, token); card.labels = (card.labels || []).concat([{ id: id, name: VDF_ETIQUETA_DIRETORIA }]); }
  if (!por && tem) { vd_api_('/cards/' + card.id + '/idLabels/' + id, { method: 'delete' }, token); card.labels = (card.labels || []).filter(function (l) { return l.id !== id && String(l.name || '').toUpperCase() !== VDF_ETIQUETA_DIRETORIA; }); }
}
/** Quem pode enviar: comprador, diretoria ou quem pode autorizar o card (consultor da equipe / quem abriu). */
function vdf_podeEnviarDiretoria_(me, card, an, lista) {
  return lista === VDF_LISTA_FINALIZADA && !!me && (vdf_podeComprar_(me) || vdf_podeAutorizar_(me, card, an));
}
/** p = {shortLink, motivo (opcional)} */
function vdf_enviarDiretoria(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var ctx = vd_contexto_();
  var card = vdf_comCompleta_(vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,idBoard,shortLink,shortUrl,labels' } }));
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  var an = vd_analisar_(card.desc, card.name), lista = vdf_nomeLista_(ctx, card.idList);
  if (lista === VDF_LISTA_PENDENTE) return { ok: false, faltas: ['Este card já está com a diretoria (PENDENTE AUTORIZAR).'] };
  if (lista !== VDF_LISTA_FINALIZADA) return { ok: false, faltas: ['Só dá para enviar à diretoria o card que está em COTAÇÃO FINALIZADA (cotação pronta, esperando autorização). Este está em ' + lista + '.'] };
  if (!vdf_podeEnviarDiretoria_(me, card, an, lista)) return { ok: false, faltas: ['Só o comprador ou o consultor deste card envia para a diretoria.'] };
  var motivo = String(p.motivo || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  try { vdf_etiquetaDiretoria_(card, true, token); } catch (e) { return { ok: false, faltas: ['Não consegui marcar o card: ' + e] }; }
  var movido = '';
  try { movido = vdf_moverPara_(card, ctx, VDF_LISTA_PENDENTE, token, me.username); } catch (e) { try { vdf_etiquetaDiretoria_(card, false, token); } catch (e2) {} return { ok: false, faltas: ['Não consegui mover o card: ' + e] }; }
  try { ev_registrar_('ENVIADO À DIRETORIA', card, me.username, null, { detalhe: motivo || 'sem motivo informado' }); } catch (e) {}
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '📨 **ENVIADO PARA A DIRETORIA AUTORIZAR** — ' + me.fullName + ' → **' + VDF_LISTA_PENDENTE + '**' +
      (motivo ? '\n- Motivo: ' + motivo : '') + '\n- Só a diretoria autoriza este card agora (aba ✅ Autorizar).' } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, lista: movido || VDF_LISTA_PENDENTE };
}

var VDF_ETIQUETA_PARCIAL = 'COTAÇÃO PARCIAL';
/** Põe ou tira a etiqueta COTAÇÃO PARCIAL (laranja) do card. */
function vdf_etiquetaParcial_(card, por, token) {
  var id = pz_labelId_(card.idBoard, VDF_ETIQUETA_PARCIAL, 'orange');
  var tem = (card.labels || []).some(function (l) { return l.id === id; });
  if (por && !tem) vd_api_('/cards/' + card.id + '/idLabels', { method: 'post', payload: { value: id } }, token);
  if (!por && tem) vd_api_('/cards/' + card.id + '/idLabels/' + id, { method: 'delete' }, token);
}

/**
 * Linhas de autorização abaixo do marcador:
 *   **AUTORIZAÇÃO 28/09/2026 09:40 - Nome**
 *   AUTORIZADO: FORNECEDOR - CÓDIGO DESCRIÇÃO - R$ 95,50
 * Devolve [{chave, fornecedor, valor, quem, quando}] — a autorização mais recente de cada peça vale.
 */
function vd_autorizacoesDaDescricao_(desc, pecas) {
  var resto = vd_dividir_(desc).resto;
  if (!resto) return [];
  var chaves = (pecas || []).map(function (p) { return { chave: vd_chavePeca_(p), desc: vd_semAcento_(p.pneu ? 'PNEU ' + p.medida : p.descricao).replace(/\s+/g, ' ').trim(), cod: vd_semAcento_(String(p.codigo || '').replace(/\s+/g, '')) }; });
  var porChave = {}, antes = {}, quem = '', quando = '';
  resto.split('\n').forEach(function (raw) {
    var l = vd_limpar_(raw).trim();
    var h = l.match(/^AUTORIZA[ÇC][ÃA]O\s+(\d{1,2}\/\d{1,2}\/\d{2,4}(?:\s+\d{1,2}:\d{2})?)\s+-\s+(.+)$/i);
    if (h) { quando = h[1]; quem = h[2].trim(); return; }
    if (/^DEVOLVIDA PARA COTA/i.test(l)) { antes = porChave; porChave = {}; return; }   // devolução anula autorizações anteriores…
    var mk = l.match(/^MANTIDA\s*\(comprada\)\s*:\s*(.+)$/i);   // …menos a das peças já compradas (14/10/2026)
    if (mk) { var kk = vd_semAcento_(mk[1]).replace(/\s+/g, ' ').trim(); if (antes[kk]) porChave[kk] = antes[kk]; return; }
    var rmA = vdf_lerRemocao_(l, chaves);
    if (rmA) { if (rmA.tipo === 'INDISPONIVEL' && rmA.chave && porChave[rmA.chave] && porChave[rmA.chave].fornecedor === rmA.forn) delete porChave[rmA.chave]; return; }
    var na = l.match(/^N[ÃA]O AUTORIZADA\s*:\s*(.+)$/i);   // 31/12/2026: autorização retirada por quem autoriza (a linha antiga fica de registro)
    if (na) { var pn = vdf_pecaDoTexto_(vd_semAcento_(na[1]).replace(/\s+/g, ' ').trim(), chaves); if (pn) delete porChave[pn.chave]; return; }
    var m = l.match(/^AUTORIZAD[OA]\s*:\s*(.+?)\s+-\s+(.+)\s+-\s+R?\$?\s*([\d.]+(?:,\d{1,2})?)\s*$/i);
    if (!m) return;
    var alvo = vd_semAcento_(m[2]).replace(/\s+/g, ' ').trim(), peca = null;
    peca = vdf_pecaDoTexto_(alvo, chaves);
    if (peca) porChave[peca.chave] = { chave: peca.chave, fornecedor: m[1].trim().toUpperCase(), valor: vd_valorNum_(m[3]), quem: quem, quando: quando };
  });
  return Object.keys(porChave).map(function (k) { return porChave[k]; });
}

/** 30/12/2026 (Weslley, AYT6G99): só as autorizações que já foram ENVIADAS — a do "Salvar parcial" é rascunho. Vale a data do bloco
 * AUTORIZAÇÃO até a data do último envio (VDF_AUT_ENV_); sem a marca do envio, nenhuma. */
function vdf_autsEnviadas_(cardId, desc, pecas) {
  var env = ''; try { env = PropertiesService.getScriptProperties().getProperty('VDF_AUT_ENV_' + cardId) || ''; } catch (e) {}
  var num = function (t) { var m = String(t || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/); return m ? +m[3] * 1e8 + +m[2] * 1e6 + +m[1] * 1e4 + +(m[4] || 0) * 100 + +(m[5] || 0) : 0; };
  var ate = num(env); if (!ate) return [];
  return vd_autorizacoesDaDescricao_(desc, pecas).filter(function (a) { var q = num(a.quando); return q > 0 && q <= ate; });
}

/* 31/12/2026: a peça deixada em "não autorizar" voltava com a 1ª cotação marcada ao reabrir o card, e um segundo envio autorizava sem
 * querer. A recusa fica na memória do robô (VDF_AUT_NAO_<card> = {chave: cotações que havia}) e vale para qualquer aparelho. Cai
 * sozinha quando a peça ganha ou perde cotação, é autorizada ou marcada 🚫, e na devolução para cotação. */
function vdf_sigCots_(cots, chave) {
  var s = (cots || []).filter(function (q) { return q.chave === chave; }).map(function (q) { return q.fornecedor + '=' + (Math.round((+q.valor || 0) * 100) / 100); }).sort().join('|');
  if (s.length <= 200) return s;
  for (var i = 0, h = 5381; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;   // lista longa: o resumo muda com qualquer cotação
  return s.slice(0, 180) + '#' + h.toString(36);
}
function vdf_autRecusadas_(cardId, cots, auts) {
  var m = {}; try { m = JSON.parse(PropertiesService.getScriptProperties().getProperty('VDF_AUT_NAO_' + cardId) || '{}') || {}; } catch (e) { m = {}; }
  return Object.keys(m).filter(function (k) { return m[k] && m[k] === vdf_sigCots_(cots, k) && !(auts || []).some(function (a) { return a.chave === k; }); });
}
/** Regrava só as peças que esta pessoa decide (`minhas`); a recusa das outras fica como estava. */
function vdf_guardarRecusas_(cardId, cots, auts, minhas, recusas) {
  var ps = PropertiesService.getScriptProperties(), k = 'VDF_AUT_NAO_' + cardId, m = {};
  vdf_autRecusadas_(cardId, cots, auts).filter(function (c) { return minhas.indexOf(c) < 0; }).concat(recusas).forEach(function (c) { var s = vdf_sigCots_(cots, c); if (s) m[c] = s; });
  if (Object.keys(m).length) ps.setProperty(k, JSON.stringify(m)); else if (ps.getProperty(k)) ps.deleteProperty(k);
}

var VDF_LISTA_AUTORIZADO = 'AUTORIZADO COMPRA';

/** 31/12/2026: desfazer 🚫 não comprar na aba Autorizar só antes da compra; depois disso, pelo pedido. */
function vdf_naoVoltaAqui_(lista) {
  return [VD.LISTA_COTACAO, VDF_LISTA_PENDENTE, VDF_LISTA_FINALIZADA, VDF_LISTA_AUTORIZADO].map(vd_nomeColuna_).indexOf(vd_nomeColuna_(lista)) >= 0;
}
/** Depois de retirar autorização com o card em AUTORIZADO COMPRA: sem nenhuma autorização, volta para quem decide; com outras, a regra de sempre. */
function vdf_colunaSemAut_(card, ctx, an, auts, token, usuario) {
  if (card.idList !== ctx.listas[VDF_LISTA_AUTORIZADO] || !an.pecas.length) return '';
  if (auts.length) return rc_reavaliarColuna_(card.id, token, usuario);
  return vdf_moverPara_(card, ctx, an.pecas.every(function (x) { return vdf_pecaParticular_(x, card, an); }) ? VDF_LISTA_FINALIZADA : VDF_LISTA_PENDENTE, token, usuario);
}

/** 21/10/2026 (Weslley: "só avisar se o prazo da tarefa expirar"): os comentários de fluxo do formulário (cotação, autorização,
 * devolução, indisponível, quem paga, não comprar) NÃO mencionam mais ninguém — quem tem de agir é avisado pelo lembrete de prazo
 * do robô (SLA). Voltar a mencionar: propriedade MENCAO_FLUXO = SIM. */
function vdf_mencao_(us) {
  if (vd_prop_('MENCAO_FLUXO', 'NAO') === 'NAO') return '';
  return (us || []).filter(function (u, i, a) { return u && a.indexOf(u) === i; }).map(function (u) { return '@' + u + ' '; }).join('');
}

/* 27/11/2026 (Weslley): 🚫 não comprar pelo consultor na aba Autorizar e arquivamento do particular puro sem nada autorizado.
 * 27/11 23h37: ligado no principal (Weslley: "Pode"). Desligar: propriedade VD_NC_CONSULTOR=NAO + chave NC_CONSULTOR='teste'. */
/** 01/12/2026: comprador marca 🚫 não comprar — ligado no principal às 21h35 com o OK do Weslley; VD_NC_COMPRADOR=NAO desliga (junto com PU_CFG.NC_COMPRADOR). */
function vdf_ncCompradorLigada_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_NC_COMPRADOR', 'SIM') !== 'NAO'; } catch (e) { return false; } }
function vdf_ncConsultorLigada_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_NC_CONSULTOR', 'SIM') !== 'NAO'; } catch (e) { return false; } }
/**
 * Particular PURO (não retorno, sem peça da seguradora) em que TODAS as peças ficaram 🚫 não comprar e nada foi autorizado,
 * comprado, fornecido ou devolvido: comenta o motivo e arquiva o card. Devolve true se arquivou. `an` já é a análise da
 * descrição nova (peça 🚫 sai de an.pecas e fica em an.naoComprar).
 */
function vdf_arquivarRecusado_(card, an, naos, me, token) {
  if (!vdf_ncConsultorLigada_()) return false;
  if (!vdf_ehParticular_(card, an) || an.dados.tipo === 'RETORNO' || /\bRETORNO\b/i.test(card.name || '')) return false;
  if ((an.pecas || []).length || !(an.naoComprar || []).length) return false;              // sobrou peça para decidir/comprar
  if (vd_autorizacoesDaDescricao_(vdf_comCompleta_(vd_api_('/cards/' + card.id, { query: { fields: 'desc' } })).desc, (an.pecas || []).concat(an.naoComprar || [])).length) return false;
  var ls = vd_api_('/cards/' + card.id, { query: { fields: 'id', checklists: 'all', checkItem_fields: 'name' } }).checklists || [];
  if (ls.some(function (k) { return (k.checkItems || []).length > 0; })) return false;      // algo comprado, fornecido ou em devolução
  var motivos = (an.naoComprar || []).map(function (x) { return x.naoMotivo; }).filter(function (t, i, a) { return t && a.indexOf(t) === i; });
  vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🗄️ **CARD ARQUIVADO** — ' + me.fullName + ' · pedido particular sem nenhuma peça autorizada (' + (an.naoComprar || []).length + ' peça(s) 🚫 não comprar' + (motivos.length ? ': ' + motivos.join('; ') : '') + '). Para reabrir, desarquive o card e edite o pedido.' } }, token);
  vd_api_('/cards/' + card.id, { method: 'put', payload: { closed: true } }, token);
  try { ev_registrar_('ARQUIVADO', card, me.username, (an.naoComprar || []).map(ev_peca_), { detalhe: 'particular sem peça autorizada: ' + motivos.join('; ') }); } catch (e) {}
  return true;
}

/**
 * p = {shortLink, escolhas:[{chave, fornecedor, valor}]}
 * Autorizador (ou, no particular, o consultor que criou) escolhe UMA cotação por peça.
 * Grava as linhas AUTORIZADO abaixo do marcador e move o card para AUTORIZADO COMPRA.
 */
function vdf_autorizar(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var ctx = vd_contexto_();
  var card = vdf_comCompleta_(vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels' } }));
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro — não recebe autorização.'] };
  var an = vd_analisar_(card.desc, card.name);
  /* 01/12/2026 (Weslley, ATV4G70 F350 · O.S. 2802: "meu comprador deve poder marcar isso também, hoje isso só eu posso" — a compra
   * cancelada de uma peça incluída por engano deixou o card um dia em AUTORIZADO COMPRA esperando a diretoria): o COMPRADOR marca
   * 🚫 NÃO COMPRAR com motivo em qualquer peça da oficina ainda não comprada — só essa marca (não autoriza cotação nem marca
   * complemento). Envio só de marcas 🚫 do comprador passa mesmo sem ele poder autorizar o card. */
  var ncComp = vdf_ncCompradorLigada_() && vdf_ehComprador_(me) && !vdf_ehAutorizador_(me);
  var soNcComp = ncComp && !(p.escolhas || []).length && (p.marcas || []).length > 0 && (p.marcas || []).every(function (m) { return m && m.naoComprar; });
  if (!vdf_podeAutorizar_(me, card, an) && !soNcComp) {
    return { ok: false, faltas: [vdf_ehParticular_(card, an) ? 'Pedido particular: quem autoriza é o consultor que fez o pedido (ou a diretoria).' : 'Só a diretoria autoriza as peças da seguradora; as peças particulares, o consultor que as lançou (sua conta: ' + me.username + ').'] };
  }
  // 31/12/2026 (ZZT9A17): card em FALTA DADOS por falta da marca do pneu não recebe autorização (só a marca 🚫 não comprar passa)
  var soNaoComprar = !(p.escolhas || []).length && (p.marcas || []).length > 0 && (p.marcas || []).every(function (m) { return m && m.naoComprar; });
  if (!soNaoComprar) { var trvPneuA = vdf_travaMarcaPneu_(card, vdf_nomeLista_(ctx, card.idList)); if (trvPneuA) return { ok: false, faltas: [trvPneuA] }; }
  var criador; try { criador = vd_criador_(card.id); } catch (e) { criador = ''; }
  /* 01/12/2026 (Weslley: "não é possível recalcular automaticamente o frete, diluindo o valor na peça autorizada?"): frete do
   * pedido de um fornecedor dividido entre várias peças — se só parte delas fica com esse fornecedor, o frete é redividido entre
   * as autorizadas (vdf_freteRedividir_). Só muda a descrição em memória: se a autorização for recusada adiante, nada é gravado. */
  var redFrete = null;
  if (vdf_custoLigado_()) { try { redFrete = vdf_freteRedividir_(card, an, p, me, criador); } catch (e) { console.log('frete do pedido/redividir: ' + e); redFrete = null; } }
  if (redFrete && redFrete.mudou) { card.desc = redFrete.desc; p.escolhas = redFrete.escolhas; }
  var porChave = {};
  an.pecas.forEach(function (x) { porChave[vd_chavePeca_(x)] = x; });
  var lidas = vd_cotacoesDaDescricao_(card.desc, an.pecas).cotacoes;
  var faltas = [], linhas = [], total = 0, evAut = [];
  /* 07/10/2026 (Weslley): na aba Autorizar a diretoria também marca a peça como ➕ COMPLEMENTO (vai no orçamento
   * complementar; compra entra em PAGAS COMPLEMENTO) ou 🚫 NÃO COMPRAR (sai do fluxo, fica de registro) — sem precisar
   * abrir o pedido do consultor. p.marcas = [{chave, complemento:true|false} | {chave, naoComprar:true, motivo}] */
  var marcas = vdf_ehAutorizador_(me) ? (p.marcas || []) : [];
  /* 27/11/2026 (Weslley: "precisa servir também para os consultores poderem informar que o cliente não autorizou"): o consultor
   * marca 🚫 NÃO COMPRAR com motivo nas peças que ELE pode autorizar (particulares dele) — só essa marca, nada de complemento. */
  if (!vdf_ehAutorizador_(me) && vdf_ncConsultorLigada_()) {
    var semMot = [];
    marcas = (p.marcas || []).filter(function (m) {
      var pc = m && m.naoComprar && porChave[m.chave];
      if (!pc || !vdf_podeAutorizarPeca_(me, card, an, pc, criador)) return false;
      if (String(m.motivo || '').replace(/[^A-Za-zÀ-ÿ]/g, '').length < 3) { semMot.push(vd_nomePeca_(pc)); return false; }
      return true;
    });
    if (semMot.length) return { ok: false, faltas: semMot.map(function (n) { return n + ': não comprar — escreva o motivo (ex.: cliente não autorizou).'; }) };
  }
  if (ncComp) {
    // comprador: 🚫 em qualquer peça da oficina, com motivo, desde que não esteja comprada (comprada: cancelar a compra antes)
    var semMotC = [], compradasC = [], pagasC = null, semLerPagas = false;
    var doComp = (p.marcas || []).filter(function (m) {
      var pc = m && m.naoComprar && porChave[m.chave];
      if (!pc || marcas.indexOf(m) >= 0) return false;
      if (String(m.motivo || '').replace(/[^A-Za-zÀ-ÿ]/g, '').length < 3) { semMotC.push(vd_nomePeca_(pc)); return false; }
      if (pagasC === null) { try { pagasC = vdf_itensPagas_(vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } })); } catch (e) { pagasC = []; semLerPagas = true; } }
      if (pagasC.some(function (nm) { return vd_casaPaga_(nm, m.chave); })) { compradasC.push(vd_nomePeca_(pc)); return false; }
      return true;
    });
    if (semLerPagas) return { ok: false, faltas: ['Não consegui conferir no Trello se a peça já está comprada. Nada foi alterado — envie de novo em alguns segundos.'] };
    var faltasC = semMotC.map(function (n) { return n + ': não comprar — escreva o motivo (ex.: peça incluída por engano).'; })
      .concat(compradasC.map(function (n) { return n + ': já está comprada — cancele a compra antes (aba Compra) e depois marque não comprar.'; }));
    if (faltasC.length) return { ok: false, faltas: faltasC };
    marcas = marcas.concat(doComp);
    if (soNcComp && !marcas.length) return { ok: false, faltas: ['Não achei a peça no pedido — abra o card de novo e marque outra vez.'] };
  }
  // 23/12/2026 (revisão): a diretoria e o consultor também não marcam 🚫 em peça já comprada (só o comprador era conferido)
  var ncNovas = marcas.filter(function (m) { return m && m.naoComprar && porChave[m.chave] && !porChave[m.chave].naoComprar; });
  if (ncNovas.length) {
    var pagasN2;
    try { pagasN2 = vdf_itensPagas_(vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } })); }
    catch (e) { return { ok: false, faltas: ['Não consegui conferir no Trello se a peça já está comprada. Nada foi alterado — envie de novo em alguns segundos.'] }; }
    var jaComp = ncNovas.filter(function (m) { return pagasN2.some(function (nm) { return vd_casaPaga_(nm, m.chave); }); });
    if (jaComp.length) return { ok: false, faltas: jaComp.map(function (m) { return vd_nomePeca_(porChave[m.chave]) + ': já está comprada — cancele a compra antes (aba Compra) e depois marque não comprar.'; }) };
  }
  /* 07/10/2026 (Weslley): como na cotação — "Salvar parcial" guarda as autorizações sem mover o card nem avisar o
   * comprador; "Enviar autorização" fecha (move) e pode vir sem escolha nova, só para fechar o que foi salvo antes */
  var parcial = !!p.parcial;
  var autsAntes = vd_autorizacoesDaDescricao_(card.desc, an.pecas);
  var naoComprarAgora = {};
  marcas.forEach(function (m) { if (m && m.naoComprar && porChave[m.chave]) naoComprarAgora[m.chave] = 1; });
  // 21/10/2026 (Weslley): autorização reenviada repetia o aviso inteiro ("✅ AUTORIZADO" de novo, com menção ao comprador).
  // Agora, se a autorização do card já foi ENVIADA antes (marca VDF_AUT_ENV_), compara escolha por escolha com a anterior:
  // só o que mudou (nova / fornecedor ou valor trocado / obs / marca) entra na descrição e sai em "✏️ AUTORIZAÇÃO ALTERADA";
  // reenvio igual = uma linha "reenviada sem alteração", sem menção. A marca cai em "Devolver para cotação".
  var antesPorChave = {}; autsAntes.forEach(function (a) { antesPorChave[a.chave] = a; });
  var propsA = PropertiesService.getScriptProperties(), kEnv = 'VDF_AUT_ENV_' + card.id;
  /* 31/12/2026: "Não autorizar" em peça já autorizada (parcial ou enviada) era ignorado e ela seguia para a compra. A tela manda
   * p.retirar = [chave]; entra a linha NÃO AUTORIZADA na descrição. Peça já comprada não sai por aqui. p.voltar = [chave] desfaz o 🚫. */
  var semRep = function (l) { return (Array.isArray(l) ? l : []).filter(function (k, i, a) { return a.indexOf(k) === i; }); };
  var nomeAut = function (x) { return x.pneu ? 'PNEU ' + String(x.medida || '').replace(/\s+/g, '') : vd_nomePeca_(x); };
  var retirar = semRep(p.retirar).filter(function (k) { return porChave[k] && antesPorChave[k] && !naoComprarAgora[k] && !(p.escolhas || []).some(function (e) { return e && e.chave === k; }) && vdf_podeAutorizarPeca_(me, card, an, porChave[k], criador); });
  if (retirar.length) {
    var pagasR;
    try { pagasR = vdf_itensPagas_(vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } })); }
    catch (e) { return { ok: false, faltas: ['Não consegui conferir no Trello se a peça já está comprada. Nada foi alterado — envie de novo em alguns segundos.'] }; }
    var jaR = retirar.filter(function (k) { return pagasR.some(function (nm) { return vd_casaPaga_(nm, k); }); });
    if (jaR.length) return { ok: false, faltas: jaR.map(function (k) { return vd_nomePeca_(porChave[k]) + ': já está comprada — cancele a compra antes (aba Compra) e depois retire a autorização.'; }) };
  }
  var naoPorChave = {}; (an.naoComprar || []).forEach(function (x) { naoPorChave[vd_chavePeca_(x)] = x; });
  var voltar = semRep(p.voltar).filter(function (k) { return naoPorChave[k] && !porChave[k] && vdf_podeAutorizarPeca_(me, card, an, naoPorChave[k], criador); });
  if (semRep(p.voltar).length && !voltar.length) return { ok: false, faltas: ['Essa peça não está mais em "não comprar", ou quem decide sobre ela é outra pessoa. Abra o card de novo.'] };
  if (voltar.length && !vdf_naoVoltaAqui_(vdf_nomeLista_(ctx, card.idList))) return { ok: false, faltas: ['Com o card em ' + vdf_nomeLista_(ctx, card.idList) + ', desfaça o "não comprar" editando o pedido.'] };
  if (voltar.length) marcas = marcas.concat(voltar.map(function (k) { return { chave: k, voltar: true }; }));
  var linhasRet = retirar.map(function (k) { return 'NÃO AUTORIZADA: ' + nomeAut(porChave[k]); });
  // autorização antiga de peça 🚫 não volta a valer sozinha: a peça volta sem decisão
  if (voltar.length) vd_autorizacoesDaDescricao_(card.desc, an.pecas.concat(an.naoComprar)).forEach(function (a) { if (voltar.indexOf(a.chave) >= 0) linhasRet.push('NÃO AUTORIZADA: ' + nomeAut(naoPorChave[a.chave])); });
  var txtRet = retirar.length ? '\n➖ Retirou a autorização: ' + retirar.map(function (k) { return nomeAut(porChave[k]) + ' (' + antesPorChave[k].fornecedor + ' ' + vd_valorBR_(antesPorChave[k].valor) + ')'; }).join('; ') : '';
  var jaEnviada = !parcial && (!!propsA.getProperty(kEnv) || card.idList === ctx.listas[VDF_LISTA_AUTORIZADO]);   // card já em AUTORIZADO COMPRA também conta (cards de antes da marca)
  var novasA = [], trocadasA = [], iguaisA = [];
  (p.escolhas || []).forEach(function (e, i) {
    var peca = porChave[e.chave];
    if (!peca) { faltas.push('escolha ' + (i + 1) + ': peça não encontrada no pedido'); return; }
    if (naoComprarAgora[e.chave]) { faltas.push(vd_nomePeca_(peca) + ': marcada como não comprar — não pode ser autorizada ao mesmo tempo'); return; }
    if (!vdf_podeAutorizarPeca_(me, card, an, peca, criador)) { faltas.push(vd_nomePeca_(peca) + ': ' + (vdf_pecaParticular_(peca, card, an) ? 'peça particular — quem autoriza é o consultor que a lançou' : 'peça da seguradora — quem autoriza é a diretoria')); return; }
    var forn = String(e.fornecedor || '').trim().toUpperCase(), valor = vd_valorNum_(e.valor);
    var q = lidas.filter(function (x) { return x.chave === e.chave && x.fornecedor === forn && Math.abs(x.valor - valor) < 0.005; })[0];
    if (!q) { faltas.push(vd_nomePeca_(peca) + ': essa cotação (' + forn + ' ' + vd_valorBR_(valor) + ') não está no card'); return; }
    var antA = antesPorChave[e.chave], nomeA = peca.pneu ? 'PNEU ' + String(peca.medida || '').replace(/\s+/g, '') : vd_nomePeca_(peca);
    var mesmaA = !!(antA && antA.fornecedor === forn && Math.abs((+antA.valor || 0) - valor) < 0.005);
    if (mesmaA) iguaisA.push(peca); else if (antA) trocadasA.push(nomeA + ': ' + antA.fornecedor + ' ' + vd_valorBR_(antA.valor) + ' → ' + forn + ' ' + vd_valorBR_(valor)); else novasA.push(nomeA + ' (' + forn + ' ' + vd_valorBR_(valor) + ')');
    if (jaEnviada && mesmaA) return;   // reenvio da mesma escolha: não repete a linha na descrição nem conta de novo
    linhas.push('AUTORIZADO: ' + forn + ' - ' + nomeA + ' - ' + vd_valorBR_(valor));
    total += valor * (vd_totaisPorQtd_() ? vd_qtdNum_(peca.qtd) : 1);   // 16/10/2026: valor é da unidade (LÍQUIDO 4 × R$ 40 = R$ 160)
    var doPeca = lidas.filter(function (x) { return x.chave === e.chave; }).map(function (x) { return x.valor; });
    var ea = ev_peca_(peca); ea.fornecedor = forn; ea.valor = valor; ea.dias = q.dias; if (q.custo) ea.custo = q.custo;
    ea.detalhe = doPeca.length > 1 ? 'menor ' + vd_valorBR_(Math.min.apply(null, doPeca)) + ' · maior ' + vd_valorBR_(Math.max.apply(null, doPeca)) + ' · ' + doPeca.length + ' cotações' : '1 cotação';
    evAut.push(ea);
  });
  // 27/10/2026 (Weslley): kit se autoriza inteiro — todas as peças pelo kit, ou nenhuma pelo kit
  try { faltas = faltas.concat(vdf_kitConferirAutorizacao_(p.escolhas || [], lidas, autsAntes, porChave, retirar.reduce(function (m, k) { m[k] = 1; return m; }, Object.assign({}, naoComprarAgora)), card.desc, an)); } catch (e) { console.log('kit/autorização: ' + e); }
  /* 31/12/2026 (3ª rodada, ZZT9K51 — estado que o fluxo antigo deixou no ar): kit A+B autorizado, A ficou indisponível e B
   * continuou "autorizada" pelo preço rateado de um kit que não existe mais. No "Enviar autorização" (sem recusa para quem
   * autoriza), a peça que este envio não toca e está autorizada por kit desfeito deixa de estar autorizada: entra a linha
   * INDISPONÍVEL dela (anula a autorização e tira a cotação do kit) e o comentário diz que ela precisa de nova cotação e nova
   * autorização. Peça já comprada fica como está. */
  var orfasKit = [];
  if (!parcial && !faltas.length) {
    try {
      // 4ª rodada: só quem PODE autorizar a peça tira a autorização dela (consultor enviando a peça particular dele não mexe na da seguradora)
      var candK = autsAntes.filter(function (a) { return porChave[a.chave] && vdf_podeAutorizarPeca_(me, card, an, porChave[a.chave], criador) && !naoComprarAgora[a.chave] && retirar.indexOf(a.chave) < 0 && !(p.escolhas || []).some(function (e) { return e && e.chave === a.chave; }); }).map(function (a) {
        var qK = lidas.filter(function (x) { return x.chave === a.chave && x.fornecedor === a.fornecedor && Math.abs(x.valor - (+a.valor || 0)) < 0.005; })[0];
        if (!qK || !qK.kit) return null;
        var sK = vdf_kitSituacao_(lidas, qK.kit, card.desc, an);
        return sK.desfeito ? { a: a, q: qK, sit: sK, nome: nomeAut(porChave[a.chave]) } : null;
      }).filter(Boolean);
      if (candK.length) {
        var pagasK = vdf_itensPagas_(vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } }));
        orfasKit = candK.filter(function (o) { return !pagasK.some(function (nm) { return vd_casaPaga_(nm, o.a.chave); }); });
      }
    } catch (e) { console.log('kit desfeito/autorização: ' + e); orfasKit = []; }
  }
  orfasKit.forEach(function (o) { linhasRet.push('INDISPONÍVEL: ' + o.a.fornecedor + ' - ' + o.nome + ' - ' + vd_valorBR_(o.a.valor) + ' - kit desfeito, ' + vdf_kitMotivo_(o.sit).replace(/\s+-\s+/g, ' – ')); });
  var txtKit = orfasKit.map(function (o) {
    return '\n🧩 **Kit desfeito** — ' + o.nome + ': estava autorizada pelo kit ' + o.q.fornecedor + ' ' + vd_valorBR_(o.q.kit.total) + ' (' + o.q.kit.n + ' peças), que não vale mais: ' + vdf_kitMotivo_(o.sit) +
      '. A autorização dela pelo kit foi retirada — a peça precisa de nova cotação e nova autorização (verificar compra do item ' + o.nome + ').';
  }).join('');
  // marcas na linha da peça (bloco do consultor): troca só a linha daquela peça, o resto do bloco fica igual
  var div = vd_dividir_(card.desc);
  var blocoNovo = div.bloco, marcadas = [];
  marcas.forEach(function (m) {
    var peca = m && (m.voltar ? naoPorChave[m.chave] : porChave[m.chave]); if (!peca) return;
    if (m.voltar) { peca.naoComprar = false; peca.naoMotivo = ''; }
    else if (m.naoComprar) { peca.naoComprar = true; peca.naoMotivo = String(m.motivo || '').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '/').trim().slice(0, 80); peca.complemento = false; peca.compData = ''; }
    else if (m.complemento !== undefined) { if (!!peca.complemento === !!m.complemento) return; peca.complemento = !!m.complemento; peca.compData = m.complemento ? cp_hoje_() : ''; }
    else if (m.complStatus) { if (!peca.complemento) return; var stN = vdf_complNorm_(m.complStatus, m.complPor); if (!stN || (peca.compStatus === stN.status && (peca.compPor || '') === stN.por)) return; peca.compStatus = stN.status; peca.compPor = stN.por; }
    else return;
    var linhaNova = vd_linhaPeca_(peca, 0).replace(/^1\. /, ''), feito = false;
    blocoNovo = blocoNovo.split('\n').map(function (l) {
      if (feito || vd_sigItem_(l) !== peca.sig) return l;
      feito = true;
      var mNum = l.match(/^(\s*\d+\s*[.)\-]\s*)/);
      return (mNum ? mNum[1] : '') + linhaNova;
    }).join('\n');
    if (feito) marcadas.push({ peca: peca, m: m });
  });
  if (soNcComp && !marcadas.length) return { ok: false, faltas: ['Não consegui marcar a peça como não comprar — abra o card de novo e tente outra vez (nada foi gravado).'] };
  var fechar = !parcial && !linhas.length && !marcadas.length && autsAntes.length > retirar.length;   // só fechar o que já foi salvo
  // 31/12/2026: "Enviar autorização" só com marcas (não comprar / complemento) deixava de enviar o que já estava salvo como parcial
  if (!parcial && !linhas.length && marcadas.length && !soNcComp && !voltar.length && !jaEnviada) fechar = autsAntes.some(function (a) { return retirar.indexOf(a.chave) < 0 && !naoComprarAgora[a.chave] && porChave[a.chave] && vdf_podeAutorizarPeca_(me, card, an, porChave[a.chave], criador); });
  // card já enviado antes: o que foi salvo como parcial DEPOIS do último envio também precisa seguir
  var soAgora = [];
  if (jaEnviada && propsA.getProperty(kEnv)) {
    var envCh = vdf_autsEnviadas_(card.id, card.desc, an.pecas).map(function (a) { return a.chave; });
    soAgora = autsAntes.filter(function (a) { return envCh.indexOf(a.chave) < 0 && retirar.indexOf(a.chave) < 0 && !naoComprarAgora[a.chave] && porChave[a.chave] && vdf_podeAutorizarPeca_(me, card, an, porChave[a.chave], criador); });
    if (soAgora.length && !linhas.length && marcadas.length && !soNcComp && !voltar.length) fechar = true;
  }
  // 31/12/2026 (revisão): pedido com parte da seguradora e parte particular ficava parado quando a última peça sem decisão era marcada 🚫
  if (!fechar && !parcial && !linhas.length && marcadas.length && !soNcComp && !voltar.length && [VDF_LISTA_PENDENTE, VDF_LISTA_FINALIZADA].some(function (l) { return card.idList === ctx.listas[l]; })) {
    var ficaA = function (k) { return retirar.indexOf(k) < 0 && !naoComprarAgora[k] && autsAntes.some(function (a) { return a.chave === k; }); };
    fechar = an.pecas.some(function (x) { return ficaA(vd_chavePeca_(x)); }) && an.pecas.every(function (x) { var k = vd_chavePeca_(x); return x.naoComprar || naoComprarAgora[k] || ficaA(k); });
  }
  // 31/12/2026 (revisão): marcar 🚫 ou retirar com o resto JÁ comprado não autoriza nada de novo (voltava para AUTORIZADO COMPRA e chamava o comprador)
  if (fechar && (retirar.length || marcadas.length)) {
    try {
      var pagasF = vdf_itensPagas_(vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } }));
      var restF = autsAntes.filter(function (a) { return retirar.indexOf(a.chave) < 0 && !naoComprarAgora[a.chave]; });
      if (restF.length && restF.every(function (a) { return pagasF.some(function (nm) { return vd_casaPaga_(nm, a.chave); }); })) fechar = false;
    } catch (e) { console.log('fechar/já comprado: ' + e); }
  }
  // 31/12/2026: peças que esta pessoa deixou em "não autorizar" (tela antiga não manda: nada muda)
  var minhasA = Array.isArray(p.recusas) ? an.pecas.filter(function (x) { return vdf_podeAutorizarPeca_(me, card, an, x, criador); }).map(vd_chavePeca_) : [];
  var recusas = minhasA.filter(function (k) { return p.recusas.indexOf(k) >= 0 && !naoComprarAgora[k] && (!antesPorChave[k] || retirar.indexOf(k) >= 0) && !(p.escolhas || []).some(function (e) { return e.chave === k; }); });
  var naoAutP = recusas.filter(function (k) { return retirar.indexOf(k) < 0; }).map(function (k) { return nomeAut(porChave[k]); });
  var txtNao = naoAutP.length ? '\n✖️ Não autorizada(s): ' + naoAutP.join('; ') + ' — para o card encerrar, marcar 🚫 não comprar' : '';
  if (!linhas.length && !marcadas.length && !faltas.length && !fechar && !(parcial && recusas.length) && !retirar.length && !orfasKit.length) {
    // 10/10/2026: toda peça "sem cotação" = nada a autorizar — a saída é decidir por peça (🚫 não comprar) ou devolver
    var semNada = !lidas.length && an.pecas.length > 0;
    faltas.push(parcial ? 'Escolha a cotação de pelo menos uma peça para salvar.'
      : (semNada ? 'Nenhuma peça deste card tem cotação (ainda não cotada ou o comprador justificou "sem cotação"). Decida por peça: marque 🚫 não comprar com o motivo, ou use ↩️ Devolver para cotação com a orientação para o comprador.'
        : 'Escolha a cotação de pelo menos uma peça (ou marque complemento / não comprar).'));
  }
  if (faltas.length) return { ok: false, faltas: faltas };
  var recAntes = vdf_autRecusadas_(card.id, lidas, autsAntes), recNova = recusas.some(function (k) { return recAntes.indexOf(k) < 0; });   // a mesma recusa enviada de novo não repete o comentário
  if (minhasA.length) try { vdf_guardarRecusas_(card.id, lidas, autsAntes, minhasA, recusas); } catch (e) { console.log('não autorizar/guardar: ' + e); }
  var obsL = vdf_linhasObs_(p, porChave, 'autorização');
  if (redFrete && redFrete.avisos.length) obsL.texto += redFrete.avisos.map(function (t) { return '\n🚚 ' + t; }).join('');   // vai no comentário da autorização
  var reenvio = jaEnviada && (iguaisA.length > 0 || trocadasA.length > 0 || retirar.length > 0);
  if (reenvio && !linhas.length && !marcadas.length && !obsL.linhas.length && !linhasRet.length) {
    // mesma autorização de novo: nada muda no card; uma linha de registro, sem menção
    var totR = autsAntes.reduce(function (sum, a) { var pc = porChave[a.chave] || {}; return sum + (+a.valor || 0) * (vd_totaisPorQtd_() ? vd_qtdNum_(pc.qtd) : 1); }, 0);
    // 21/10/2026 19h03 (Weslley): sem comentário quando nada mudou
    try { propsA.setProperty(kEnv, Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm')); } catch (e) {}   // 30/12/2026: o que estava salvo como parcial passa a valer como enviado
    return { ok: true, repetida: true, url: card.shortUrl, nome: card.name, n: autsAntes.length, total: totR, semAut: 0, aguarda: [], marcas: 0, lista: vdf_nomeLista_(ctx, card.idList) };
  }

  if (soAgora.length && (fechar || linhas.length)) {   // enviado antes: o aviso ao comprador é só do que entrou agora
    reenvio = true;
    soAgora.forEach(function (a) { var n = nomeAut(porChave[a.chave]); if (![].concat(novasA, trocadasA).some(function (t) { return t.indexOf(n + ' (') === 0 || t.indexOf(n + ': ') === 0; })) novasA.push(n + ' (' + a.fornecedor + ' ' + vd_valorBR_(a.valor) + ')'); });
  }
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var resto = div.temMarcador ? div.resto.replace(/\s+$/, '') : VD.MARCADOR;
  vd_backup_(card, 'compra autorizada pelo formulário por ' + me.username);
  var cabAut = linhas.length || obsL.linhas.length || linhasRet.length ? '\n\n**AUTORIZAÇÃO ' + agora + ' - ' + me.fullName + '**\n' + linhasRet.concat(linhas, obsL.linhas).join('\n') : '';
  var novaDesc = blocoNovo.replace(/\s+$/, '') + '\n\n' + resto + cabAut;
  if (cabAut || marcadas.length) vd_gravarDesc_(card.id, novaDesc, token);
  if (orfasKit.length) try { ev_registrar_('COTAÇÃO INDISPONÍVEL', card, me.username, orfasKit.map(function (o) { var e = ev_peca_(porChave[o.a.chave]); e.fornecedor = o.a.fornecedor; e.valor = o.a.valor; e.detalhe = 'kit desfeito: ' + vdf_kitMotivo_(o.sit); return e; })); } catch (e) {}
  if (retirar.length) try { ev_registrar_('AUTORIZAÇÃO RETIRADA', card, me.username, retirar.map(function (k) { var e = ev_peca_(porChave[k]); e.fornecedor = antesPorChave[k].fornecedor; e.valor = antesPorChave[k].valor; return e; }), {}); } catch (e) {}
  if (marcadas.length) {
    // a base de "peça nova" acompanha a linha alterada (senão o robô acharia que é peça nova e devolveria para cotação)
    try { vd_pkSet_(card.id, vd_linhasConsultor_(blocoNovo).map(vd_sigItem_)); } catch (e) {}
    an = vd_analisar_(novaDesc, card.name);
    var comps = marcadas.filter(function (x) { return x.m.complemento; }).map(function (x) { return x.peca; }), descomp = marcadas.filter(function (x) { return x.m.complemento === false; }).map(function (x) { return x.peca; }), naos = marcadas.filter(function (x) { return x.m.naoComprar; }).map(function (x) { return x.peca; });
    try { if (comps.length) ev_registrar_('COMPLEMENTO', card, me.username, comps.map(ev_peca_), { detalhe: comps.length + ' oficina · marcado na autorização' }); } catch (e) {}
    try { if (naos.length) ev_registrar_('PEDIDO EDITADO', card, me.username, naos.map(ev_peca_), { detalhe: 'NÃO COMPRAR (autorização): ' + naos.map(function (x) { return x.naoMotivo; }).filter(String).join('; ') }); } catch (e) {}
    var txtM = (comps.length ? '\n➕ **Complemento** (vai no orçamento complementar; compra em PAGAS COMPLEMENTO): ' + comps.map(cp_nome_).join('; ') : '')
      + (descomp.length ? '\n➖ Deixou de ser complemento: ' + descomp.map(cp_nome_).join('; ') : '')
      + (naos.length ? '\n🚫 **Não comprar**: ' + naos.map(function (x) { return cp_nome_(x) + (x.naoMotivo ? ' (' + x.naoMotivo + ')' : ''); }).join('; ') : '')
      + (voltar.length ? '\n↩️ Voltou para compra (era 🚫 não comprar): ' + marcadas.filter(function (x) { return x.m.voltar; }).map(function (x) { return cp_nome_(x.peca); }).join('; ') : '')
      + marcadas.filter(function (x) { return x.m.complStatus; }).map(function (x) { return '\n' + (x.peca.compStatus === 'AUTORIZADO' ? '✅ Complementar autorizado pela seguradora e importado no Databox: ' : '⚠️ **Comprado antes da autorização do complementar** — liberado por ' + x.peca.compPor + ': ') + cp_nome_(x.peca); }).join('');
    if (!linhas.length && !fechar) {
      // só marcas, sem autorização nova: comentário próprio; a coluna é reavaliada (card pode ter ficado sem peça da oficina)
      // comprador marcou 🚫: o consultor do card é avisado (Weslley, 01/12/2026) — equipe do card, senão quem abriu o pedido
      var avisarC = '';
      if (soNcComp) { try { var eqN = vdf_equipeDoCard_(card); avisarC = vdf_mencao_((eqN && eqN.length ? eqN : [criador]).filter(function (u, i, a) { return u && u !== String(me.username).toLowerCase() && a.indexOf(u) === i; })); } catch (e) { avisarC = ''; } }
      try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: avisarC + '✏️ **Peças marcadas na autorização** — ' + me.fullName + txtM + txtRet + (parcial ? '' : txtNao) + obsL.texto } }, token); } catch (e) {}
      // 27/11/2026 (Weslley): particular puro em que nada foi autorizado/comprado -> arquivado (antes ia para ENTREGUES pela regra de 06/11)
      try { if (naos.length && vdf_arquivarRecusado_(card, an, naos, me, token)) return { ok: true, arquivado: true, url: card.shortUrl, nome: card.name, n: 0, total: 0, semAut: 0, aguarda: [], marcas: marcadas.length, lista: 'ARQUIVADO — nenhuma peça autorizada' }; } catch (e) { console.log('arquivar recusado: ' + e); }
      if (retirar.length && !vd_autorizacoesDaDescricao_(novaDesc, an.pecas).length) try { propsA.deleteProperty(kEnv); } catch (e) {}
      var mv = ''; try { mv = (retirar.length ? vdf_colunaSemAut_(card, ctx, an, vd_autorizacoesDaDescricao_(novaDesc, an.pecas), token, me.username) : '') || rc_reavaliarColuna_(card.id, token, me.username); } catch (e) {}
      try { vd_marcar_(card); } catch (e) {}
      return { ok: true, url: card.shortUrl, nome: card.name, n: 0, total: 0, semAut: 0, aguarda: [], marcas: marcadas.length, retiradas: retirar.length, voltaram: voltar.length, lista: mv || vdf_nomeLista_(ctx, card.idList) };
    }
  }
  // card com peças da seguradora E particulares: só vai para AUTORIZADO COMPRA quando as duas partes
  // tiverem autorização (diretoria + consultor). Enquanto isso fica onde está, avisando quem falta.
  var autsAgora = vd_autorizacoesDaDescricao_(novaDesc, an.pecas);
  var temAut = function (x) { return autsAgora.some(function (a) { return a.chave === vd_chavePeca_(x); }); };
  var soRetirou = retirar.length > 0 && !linhas.length && !fechar;   // nada autorizado neste envio
  if (retirar.length && (soRetirou || parcial)) {
    // o comprador já via essa autorização: fica o registro no card
    if (!parcial || propsA.getProperty(kEnv) || card.idList === ctx.listas[VDF_LISTA_AUTORIZADO]) try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '✏️ **AUTORIZAÇÃO ALTERADA** — ' + me.fullName + ' · ' + autsAgora.length + ' peça(s) autorizada(s) no card' + txtRet + (parcial ? '' : txtNao + obsL.texto) } }, token); } catch (e) {}
    if (!autsAgora.length) try { propsA.deleteProperty(kEnv); } catch (e) {}
    var mvR = ''; try { mvR = vdf_colunaSemAut_(card, ctx, an, autsAgora, token, me.username); } catch (e) { console.log('retirar autorização/coluna: ' + e); }
    if (!parcial) { try { vd_marcar_(card); } catch (e) {} return { ok: true, url: card.shortUrl, nome: card.name, n: 0, total: 0, semAut: an.pecas.length - autsAgora.length, aguarda: [], marcas: 0, retiradas: retirar.length, lista: mvR || vdf_nomeLista_(ctx, card.idList) }; }
  }
  if (parcial) {
    // guarda e para por aqui: card fica onde está, sem menção ao comprador
    try { ev_registrar_('AUTORIZAÇÃO', card, me.username, evAut, { detalhe: 'parcial' }); } catch (e) {}
    var jaAut = an.pecas.filter(temAut).length;
    // 21/10/2026 (Weslley): salvar parcial não comenta — só o "Enviar autorização"
    try { vd_marcar_(card); } catch (e) {}
    return { ok: true, parcial: true, url: card.shortUrl, nome: card.name, n: linhas.length, total: total, jaAut: jaAut, pecas: an.pecas.length, recusadas: recusas.length, retiradas: retirar.length, marcas: marcadas.length, lista: mvR || vdf_nomeLista_(ctx, card.idList) };
  }
  if (fechar) {
    // nada novo: fecha o que foi salvo parcialmente — totais passam a ser os de todas as autorizações do card
    total = autsAgora.reduce(function (sum, a) { var pc = porChave[a.chave] || {}; return sum + (+a.valor || 0) * (vd_totaisPorQtd_() ? vd_qtdNum_(pc.qtd) : 1); }, 0);
    linhas = autsAgora.map(function (a) { return a.chave; });
    evAut = [];
  }
  var grupoSeg = an.pecas.filter(function (x) { return !x.naoComprar && !vdf_pecaParticular_(x, card, an); }), grupoPart = an.pecas.filter(function (x) { return !x.naoComprar && vdf_pecaParticular_(x, card, an); });
  var aguarda = [];
  if (grupoSeg.length && grupoPart.length) {
    if (!grupoSeg.some(temAut)) aguarda.push('peças da seguradora — diretoria');
    if (!grupoPart.some(temAut)) {
      var donos = [].concat.apply([], grupoPart.map(function (x) { return vdf_donosPart_(card, x, criador); })).filter(function (u, i, a) { return u && a.indexOf(u) === i; });
      aguarda.push('peças particulares — ' + (donos.length ? donos.join(' / ') : 'consultor'));
    }
  }
  // 16/10/2026 (Weslley, NPG5429): peça ainda sem cotação (complemento novo em EM COTAÇÃO) segura o card — antes o "Enviar
  // autorização" sem escolha nova fechava as autorizações antigas e levava o card para AUTORIZADO COMPRA com a peça sem cotar
  // peça já no checklist PAGAS (compra antiga, sem linha de cotação na descrição) não conta como "sem cotação"
  var semCotAgora = [];
  try {
    var nomesSem = vd_pecasSemCotacao_({ desc: novaDesc, name: card.name });
    if (nomesSem.length) {
      var pagasN = vdf_itensPagas_(vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } }));
      semCotAgora = an.pecas.filter(function (x) {
        var k = vd_chavePeca_(x);
        return nomesSem.indexOf(vd_nomePeca_(x)) >= 0 && !(k && pagasN.some(function (nm) { return vd_casaPaga_(nm, k); }));
      }).map(vd_nomePeca_);
    }
  } catch (e) { semCotAgora = []; }
  if (semCotAgora.length) {
    // 31/12/2026 (4ª rodada): com peça de kit desfeito a descrição já foi gravada acima — não recusa; o envio segue, comenta e move o card
    if (fechar && !retirar.length && !marcadas.length && !orfasKit.length) return { ok: false, faltas: ['Ainda há peça aguardando cotação do comprador: ' + semCotAgora.join('; ') + '. O card fica em ' + vdf_nomeLista_(ctx, card.idList) + ' até a cotação chegar — depois autorize essa peça. (As peças já autorizadas/compradas continuam valendo.)'] };
    aguarda.push('cotação do comprador: ' + semCotAgora.join('; '));
  }
  // 31/12/2026 (3ª rodada): peça de kit desfeito que ainda tem outra cotação espera nova autorização — o card não segue sem ela
  var orfasSemCot = orfasKit.filter(function (o) { return semCotAgora.indexOf(vd_nomePeca_(porChave[o.a.chave])) >= 0; });
  if (orfasKit.length > orfasSemCot.length) aguarda.push('nova autorização (kit desfeito): ' + orfasKit.filter(function (o) { return orfasSemCot.indexOf(o) < 0; }).map(function (o) { return o.nome; }).join('; '));
  /* 31/12/2026 (teste no real): "Enviar autorização" sem escolha nova, com tudo o que foi autorizado JÁ comprado, devolvia o card para
   * AUTORIZADO COMPRA, repetia "✅ AUTORIZADO" e chamava o comprador. Agora só registra a recusa e deixa o card onde ele deve ficar. */
  if (fechar && !retirar.length && !marcadas.length && !aguarda.length && autsAgora.length && !orfasKit.length) {
    var cardP = null, pagasP = [];
    try { cardP = vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name,state' } }); pagasP = vdf_itensPagas_(cardP); } catch (e) { cardP = null; }
    if (cardP && autsAgora.every(function (a) { return pagasP.some(function (nm) { return vd_casaPaga_(nm, a.chave); }); })) {
      try { propsA.setProperty(kEnv, agora); } catch (e) {}
      var mvN = '', antesDaCompra = [VD.LISTA_COTACAO, VDF_LISTA_FINALIZADA, VDF_LISTA_PENDENTE, VDF_LISTA_AUTORIZADO].some(function (l) { return card.idList === ctx.listas[l]; });
      try { mvN = antesDaCompra && vdf_itensRecebimento_(cardP).some(function (i) { return !i.ok; }) ? vdf_moverPara_(card, ctx, VDF_LISTA_CHEGAR, token, me.username) : rc_reavaliarColuna_(card.id, token, me.username); } catch (e) { console.log('nada novo/coluna: ' + e); }
      if (recNova || obsL.linhas.length) try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '✏️ **AUTORIZAÇÃO** — ' + me.fullName + ' · nenhuma peça nova para comprar' + txtNao + obsL.texto } }, token); } catch (e) {}
      try { vd_marcar_(card); } catch (e) {}
      return { ok: true, nadaNovo: true, url: card.shortUrl, nome: card.name, n: 0, total: 0, semAut: an.pecas.filter(function (x) { return vdf_podeAutorizarPeca_(me, card, an, x, criador) && !temAut(x) && !x.naoComprar && !pagasP.some(function (nm) { return vd_casaPaga_(nm, vd_chavePeca_(x)); }); }).length, aguarda: [], marcas: 0, retiradas: 0, naoAutorizadas: naoAutP, lista: mvN || vdf_nomeLista_(ctx, card.idList) };
    }
  }
  var movido = '';
  try { ev_registrar_('AUTORIZAÇÃO', card, me.username, evAut, { detalhe: (fechar ? 'enviada (fecha as parciais)' : '') + (aguarda.length ? ' aguardando: ' + aguarda.join('; ') : '') }); } catch (e) {}
  if (!aguarda.length) { try { movido = vdf_moverPara_(card, ctx, VDF_LISTA_AUTORIZADO, token, me.username); } catch (e) {} }
  if (retirar.length && !movido) { try { movido = vdf_colunaSemAut_(card, ctx, an, autsAgora, token, me.username); } catch (e) {} }
  // kit desfeito e a peça ficou sem cotação: o card volta para EM COTAÇÃO (as já autorizadas continuam podendo ser compradas lá)
  if (orfasSemCot.length && !movido && card.idList !== ctx.listas[VD.LISTA_COTACAO]) { try { movido = vdf_moverPara_(card, ctx, VD.LISTA_COTACAO, token, me.username); } catch (e) { console.log('kit desfeito/coluna: ' + e); } }
  var totalCard = autsAgora.reduce(function (sum, a) { var pc = porChave[a.chave] || {}; return sum + (+a.valor || 0) * (vd_totaisPorQtd_() ? vd_qtdNum_(pc.qtd) : 1); }, 0);   // tudo o que está autorizado no card
  // "sem autorização" só conta as peças que ESTA pessoa podia autorizar
  // 27/10/2026 (ATP5105): peça não autorizada e não marcada 🚫 fica "sem decisão" (o card não encerra com ela assim) — antes o comentário dizia "não comprar"
  var semAut = an.pecas.filter(function (x) { return vdf_podeAutorizarPeca_(me, card, an, x, criador) && !temAut(x) && !x.naoComprar; }).length;   // autorizada antes (ex.: complemento) não conta
  // 31/12/2026: "não autorizar" é uma decisão; só o que ninguém decidiu sai como "sem decisão"
  var semDec = Math.max(0, semAut - recusas.length);
  try {
    var compr = String(vd_prop_('VD_COMPRADORES', VDF_COMPRADORES_PADRAO)).split(/[,;\s]+/).filter(function (u) { return u && u.toLowerCase() !== String(me.username).toLowerCase(); })[0];
    // 31/12/2026 (4ª rodada): envio em que nada foi autorizado (só o kit desfeito tirou autorização) não diz "AUTORIZADO · 0 peça(s)"
    var cabSemNova = !linhas.length ? '✏️ **AUTORIZAÇÃO** — ' + me.fullName + ' · nenhuma peça autorizada neste envio'
      : (orfasKit.length && fechar ? '✏️ **AUTORIZAÇÃO ALTERADA** — ' + me.fullName + ' · ' + autsAgora.length + ' peça(s) autorizada(s) no card' : '');
    if (fechar && jaEnviada && !reenvio && !soAgora.length && !recNova && !obsL.linhas.length && !marcadas.length && !retirar.length && !orfasKit.length && card.idList === ctx.listas[VDF_LISTA_AUTORIZADO]) {
      // nada mudou desde o último envio: sem comentário (regra de 21/10/2026)
    } else if (reenvio) {
      // só o que mudou, com o total do card depois da mudança
      var totC = autsAgora.reduce(function (sum, a) { var pc = porChave[a.chave] || {}; return sum + (+a.valor || 0) * (vd_totaisPorQtd_() ? vd_qtdNum_(pc.qtd) : 1); }, 0);
      vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: vdf_mencao_([compr]) + '✏️ **AUTORIZAÇÃO ALTERADA** — ' + me.fullName + ' · ' + autsAgora.length + ' peça(s) · ' + vd_valorBR_(totC) + (movido ? ' → **' + movido + '**' : '') +
        (trocadasA.length ? '\n🔁 Trocou: ' + trocadasA.join('; ') : '') + (novasA.length ? '\n➕ Autorizou agora: ' + novasA.join('; ') : '') + txtRet + txtKit + txtNao +
        (typeof txtM === 'string' ? txtM : '') + obsL.texto + (aguarda.length ? '\n⏳ Aguarda: ' + aguarda.join('; ') : '') } }, token);
      total = totC; linhas = autsAgora.map(function (a) { return a.chave; });
    } else {
      vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: vdf_mencao_([compr]) + (cabSemNova || '✅ **AUTORIZADO** — ' + me.fullName + ' · ' + linhas.length + ' peça(s) · ' + vd_valorBR_(total) + (autsAgora.length > linhas.length ? ' (no card: ' + autsAgora.length + ' peças · ' + vd_valorBR_(totalCard) + ')' : '')) + (movido ? ' → **' + movido + '**' : '') +
        txtNao + (semDec ? '\n⏳ Sem decisão: ' + semDec + ' peça(s) — autorizar depois ou marcar 🚫 não comprar (o card não encerra com peça sem decisão)' : '') + txtRet + txtKit + (typeof txtM === 'string' ? txtM : '') + obsL.texto + (aguarda.length ? '\n⏳ Aguarda: ' + aguarda.join('; ') : '') } }, token);
    }
  } catch (e) {}
  try { propsA.setProperty(kEnv, agora); } catch (e) {}   // daqui em diante, reenvio compara com esta autorização
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, n: linhas.length, total: total, nCard: autsAgora.length, totalCard: totalCard, semAut: semAut, aguarda: aguarda, marcas: marcadas.length, retiradas: retirar.length, naoAutorizadas: naoAutP, lista: movido || vdf_nomeLista_(ctx, card.idList), alterada: reenvio, fretePedido: redFrete ? redFrete.avisos : [] };
}

/** Linha de cotação a partir de uma cotação LIDA do card (mesmo formato de vdf_descComCotacao_), com valor e custo novos. */
function vdf_linhaCotLida_(peca, q, valor, custo) {
  var nomeP = peca.pneu ? 'PNEU ' + String(peca.medida || '').replace(/\s+/g, '') : vd_nomePeca_(peca);
  return nomeP + (q.tipo || q.marca ? ' - ' + [q.tipo, q.marca].filter(String).join(' ') : '') + ' - ' + vd_valorBR_(valor)
    + (q.dias !== '' && q.dias != null ? ' - ' + q.dias + (+q.dias === 1 ? ' dia útil' : ' dias úteis') : (q.data ? ' - ' + q.data : ''))
    + vdf_custoMarca_({ custo: custo })
    + (q.nota ? ' - 📝 ' + q.nota : '') + (q.link ? ' - [🔗 link](' + q.link + ')' : '');
}

/**
 * Frete do pedido (marca "· 🚚 PEDIDO <id> R$ <frete>") × autorização. Para cada pedido em que TODAS as peças já têm decisão
 * (autorizada em algum fornecedor ou 🚫 não comprar) e as que ficaram com o fornecedor do pedido não carregam o frete inteiro,
 * redivide o frete entre elas (valor da peça × quantidade). Devolve {mudou, desc, escolhas, avisos}:
 *  - desc: a descrição com o bloco "COTAÇÃO … frete do pedido redividido" (REMOVIDA da linha antiga + linha nova com o total novo);
 *  - escolhas: as do envio com o valor novo, mais as peças autorizadas antes cujo valor mudou (a autorização nova vale);
 *  - avisos: texto para o comentário. Não redivide (e avisa) se alguma dessas peças já foi comprada ou não pode ser autorizada
 *    por quem está autorizando. Enquanto houver peça do pedido sem decisão, espera.
 */
function vdf_freteRedividir_(card, an, p, me, criador) {
  var out = { mudou: false, desc: card.desc, escolhas: (p.escolhas || []).map(function (e) { var c = {}; Object.keys(e || {}).forEach(function (k) { c[k] = e[k]; }); return c; }), avisos: [] };   // cópia: o envio original não é alterado
  var lidas = vd_cotacoesDaDescricao_(card.desc, an.pecas).cotacoes;
  var grupos = {}, ids = [];
  lidas.forEach(function (q) { var g = q.custo && q.custo.grupo; if (!g || q.kit) return; if (!grupos[g.id]) { grupos[g.id] = { id: g.id, total: g.total, forn: q.fornecedor, cots: [] }; ids.push(g.id); } grupos[g.id].cots.push(q); });
  if (!ids.length) return out;
  var porChave = {}; an.pecas.forEach(function (x) { porChave[vd_chavePeca_(x)] = x; });
  var final = {};
  vd_autorizacoesDaDescricao_(card.desc, an.pecas).forEach(function (a) { final[a.chave] = { fornecedor: a.fornecedor, valor: +a.valor || 0 }; });
  out.escolhas.forEach(function (e) { if (e && porChave[e.chave]) final[e.chave] = { fornecedor: String(e.fornecedor || '').trim().toUpperCase(), valor: vd_valorNum_(e.valor) }; });
  (Array.isArray(p.retirar) ? p.retirar : []).forEach(function (k) { if (!out.escolhas.some(function (e) { return e && e.chave === k; })) delete final[k]; });   // 31/12/2026
  var nao = {}; (p.marcas || []).forEach(function (m) { if (m && m.naoComprar) nao[m.chave] = 1; });
  // 31/12/2026: "não autorizar" no Enviar também é decisão (o parcial é rascunho e continua esperando)
  if (!p.parcial) [].concat(Array.isArray(p.recusas) ? p.recusas : [], Array.isArray(p.retirar) ? p.retirar : []).forEach(function (k) { if (porChave[k] && !final[k] && vdf_podeAutorizarPeca_(me, card, an, porChave[k], criador)) nao[k] = 1; });
  // peças mexidas NESTE envio: o aviso de "não foi redividido" só sai quando o envio toca o pedido (senão repetia em toda autorização do card)
  var tocadas = {}; out.escolhas.forEach(function (e) { if (e) tocadas[e.chave] = 1; }); Object.keys(nao).forEach(function (c) { tocadas[c] = 1; });
  var pagos = null, L = [], porForn = {}, ordemF = [];
  ids.forEach(function (id) {
    var g = grupos[id];
    var membros = g.cots.map(function (q) { return q.chave; }).filter(function (c, j, a) { return a.indexOf(c) === j && porChave[c] && !nao[c]; });
    if (!membros.length || membros.some(function (c) { return !final[c]; })) return;   // ainda há peça do pedido sem decisão: espera
    var esc = [];   // peças que ficaram com o fornecedor do pedido, com a cotação escolhida
    membros.forEach(function (c) {
      var q = g.cots.filter(function (x) { return x.chave === c && x.fornecedor === final[c].fornecedor && Math.abs(x.valor - final[c].valor) < 0.005; })[0];
      if (q) esc.push(q);
    });
    if (!esc.length) return;
    var qs = esc.map(function (q) { return vd_qtdNum_(porChave[q.chave].qtd); });
    var us = vdf_custoRatear_(vdf_custoCent_(g.total), esc.map(function (q, j) { return (+q.custo.peca || 0) * qs[j]; }), qs);
    var muda = esc.map(function (q, j) { return { q: q, novo: us[j] / 100 }; }).filter(function (x) { return vdf_custoCent_(x.novo) !== vdf_custoCent_(x.q.custo.frete); });
    if (!muda.length) return;
    var rot = 'Frete do pedido ' + g.forn + ' ' + vd_valorBR_(g.total);
    var tocou = g.cots.some(function (q) { return tocadas[q.chave]; });
    if (pagos === null) { try { pagos = vdf_itensPagas_(vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } })); } catch (e) { pagos = []; } }
    if (esc.some(function (q) { return pagos.some(function (nm) { return vd_casaPaga_(nm, q.chave); }); })) { if (tocou) out.avisos.push(rot + ': NÃO foi redividido — já há peça desse pedido comprada. Conferir o frete com o comprador.'); return; }
    if (muda.some(function (x) { return !vdf_podeAutorizarPeca_(me, card, an, porChave[x.q.chave], criador); })) { if (tocou) out.avisos.push(rot + ': NÃO foi redividido — há peça desse pedido que só outra pessoa autoriza. Conferir o frete.'); return; }
    var det = [];
    muda.forEach(function (x) {
      var q = x.q, peca = porChave[q.chave], nomeP = peca.pneu ? 'PNEU ' + String(peca.medida || '').replace(/\s+/g, '') : vd_nomePeca_(peca);
      var custo = { peca: q.custo.peca, frete: x.novo, imp: q.custo.imp, grupo: { id: g.id, total: g.total } };
      var valor = (vdf_custoCent_(custo.peca) + vdf_custoCent_(custo.frete) + vdf_custoCent_(custo.imp)) / 100;
      L.push('REMOVIDA: ' + q.fornecedor + ' - ' + nomeP + ' - ' + vd_valorBR_(q.valor));
      if (!porForn[q.fornecedor]) { porForn[q.fornecedor] = []; ordemF.push(q.fornecedor); }
      porForn[q.fornecedor].push(vdf_linhaCotLida_(peca, q, valor, custo));
      var achou = false;
      out.escolhas.forEach(function (e) { if (e && e.chave === q.chave) { e.fornecedor = q.fornecedor; e.valor = valor; achou = true; } });
      if (!achou) out.escolhas.push({ chave: q.chave, fornecedor: q.fornecedor, valor: valor });
      det.push(nomeP + ' ' + vd_valorBR_(q.valor) + ' → ' + vd_valorBR_(valor));
    });
    out.avisos.push(rot + ' redividido entre ' + esc.length + ' peça(s) autorizada(s) com ele (as outras peças do pedido ficaram com outro fornecedor ou não serão compradas): ' + det.join('; '));
  });
  if (!L.length) return out;
  var bloco = ['**COTAÇÃO ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy') + ' - frete do pedido redividido na autorização**'].concat(L);
  ordemF.forEach(function (f) { bloco.push('**' + f + '**'); bloco = bloco.concat(porForn[f]); });
  var div = vd_dividir_(card.desc);
  var resto = div.temMarcador ? div.resto.replace(/\s+$/, '') : VD.MARCADOR;
  out.desc = div.bloco.replace(/\s+$/, '') + '\n\n' + resto + '\n\n' + bloco.join('\n');
  out.mudou = true;
  return out;
}

/** Observações por peça ({chave, texto}) e geral do autorizador -> linhas "OBS PEÇA: texto" + "OBS GERAL: texto" e texto para o comentário. */
function vdf_linhasObs_(p, porChave, rotulo) {
  var linhas = [], txt = [];
  (p.obs || []).forEach(function (o) {
    var peca = porChave[o.chave], t = String(o.texto || '').replace(/\s*\n\s*/g, ' ').trim();
    if (!peca || !t) return;
    var nome = peca.pneu ? 'PNEU ' + String(peca.medida || '').replace(/\s+/g, '') : vd_nomePeca_(peca);
    linhas.push('OBS ' + nome + ': (' + rotulo + ') ' + t);
    txt.push('- ' + nome + ': ' + t);
  });
  var geral = String(p.geral || '').replace(/\s*\n\s*/g, ' ').trim();
  if (geral) { linhas.push('OBS GERAL: (' + rotulo + ') ' + geral); txt.unshift(geral); }
  return { linhas: linhas, n: linhas.length, texto: txt.length ? '\n📝 ' + txt.map(function (t) { return t.replace(/^- /, ''); }).join(' · ') : '' };
}

/**
 * p = {shortLink, obs:[{chave, texto}], geral}
 * Quem autoriza devolve a cotação ao comprador (incompleta / precisa de mais opções).
 * Grava o bloco DEVOLVIDA PARA COTAÇÃO (anula autorizações anteriores, menos as das peças já compradas — linhas
 * "MANTIDA (comprada)") e volta o card para EM COTAÇÃO.
 */
function vdf_devolverCotacao(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var ctx = vd_contexto_();
  var card = vdf_comCompleta_(vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels' } }));
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  var an = vd_analisar_(card.desc, card.name);
  if (!vdf_podeDevolver_(me, card, an)) return { ok: false, faltas: ['Só a diretoria pode devolver a cotação' + (an.pecas.some(function (x) { return x.particular; }) ? ' deste card (tem peças da seguradora junto com as particulares)' : '') + ' — sua conta: ' + me.username + '. Escreva a observação na peça e autorize só o que estiver certo.'] };
  // card com peça já comprada (14/10/2026, BBM4739): devolve só as peças SEM compra. A autorização das compradas é
  // mantida pelas linhas "MANTIDA (comprada): <chave>" logo abaixo do cabeçalho (vd_autorizacoesDaDescricao_ as preserva).
  var mantidas = [];
  try {
    var cCk = vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } });
    var autsAnt = vd_autorizacoesDaDescricao_(card.desc, an.pecas);
    var compradas = an.pecas.filter(function (x) { return vdf_travaPeca_(x, autsAnt, cCk) === 'COMPRADA'; });
    if (compradas.length && compradas.length >= an.pecas.length) return { ok: false, faltas: ['Todas as peças deste card já foram compradas — não há o que devolver para cotação. Para trocar uma peça, use "cotação autorizada indisponível" na aba Compra, ou inclua a peça nova pelo ✏️ EDITAR/INCLUIR PEÇA.'] };
    compradas.forEach(function (x) { var k = vd_chavePeca_(x); if (autsAnt.some(function (a) { return a.chave === k; })) mantidas.push(k); });
  } catch (e) { return { ok: false, faltas: ['Não consegui conferir as compras do card agora. Tente de novo em alguns segundos.'] }; }
  var porChave = {};
  an.pecas.forEach(function (x) { porChave[vd_chavePeca_(x)] = x; });
  var obsL = vdf_linhasObs_(p, porChave, 'devolução');
  if (!obsL.n) return { ok: false, faltas: ['Escreva o motivo da devolução (geral ou em alguma peça) — é o que o comprador vai ler.'] };
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var div = vd_dividir_(card.desc);
  var resto = div.temMarcador ? div.resto.replace(/\s+$/, '') : VD.MARCADOR;
  vd_backup_(card, 'cotação devolvida pelo formulário por ' + me.username);
  vd_gravarDesc_(card.id, div.bloco.replace(/\s+$/, '') + '\n\n' + resto + '\n\n**DEVOLVIDA PARA COTAÇÃO ' + agora + ' - ' + me.fullName + '**\n' +
    mantidas.map(function (k) { return 'MANTIDA (comprada): ' + k + '\n'; }).join('') + obsL.linhas.join('\n'), token);
  try { ev_registrar_('DEVOLUÇÃO', card, me.username, null, { detalhe: [String(p.geral || '').trim()].concat((p.obs || []).map(function (o) { return o.texto; })).filter(String).join(' | ').slice(0, 500) }); } catch (e) {}
  try { PropertiesService.getScriptProperties().deleteProperty('VDF_AUT_ENV_' + card.id); } catch (e) {}   // a próxima autorização é nova, não "alterada"
  try { PropertiesService.getScriptProperties().deleteProperty('VDF_AUT_NAO_' + card.id); } catch (e) {}
  var movido = '';
  try { movido = vdf_moverPara_(card, ctx, VD.LISTA_COTACAO, token, me.username); } catch (e) {}
  try {
    var compr = String(vd_prop_('VD_COMPRADORES', VDF_COMPRADORES_PADRAO)).split(/[,;\s]+/).filter(function (u) { return u && u.toLowerCase() !== String(me.username).toLowerCase(); })[0];
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: vdf_mencao_([compr]) + '↩️ **COTAÇÃO DEVOLVIDA** — ' + me.fullName + (movido ? ' → **' + movido + '**' : '') + obsL.texto } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, n: obsL.n, lista: movido || vdf_nomeLista_(ctx, card.idList) };
}

/** Última devolução ainda valendo (sem cotação nova depois): {quem, quando, geral} ou null. */
function vd_ultimaDevolucao_(desc) {
  var resto = vd_dividir_(desc).resto || '', dev = null;
  resto.split('\n').forEach(function (raw) {
    var l = vd_limpar_(raw).trim(), m;
    if ((m = l.match(/^DEVOLVIDA PARA COTA[ÇC][ÃA]O\s+(\S+(?:\s+\d{1,2}:\d{2})?)\s+-\s+(.+)$/i))) dev = { quando: m[1], quem: m[2].trim(), geral: '' };
    else if (dev && (m = l.match(/^OBS GERAL\s*:\s*(?:\(devolu[çc][ãa]o\)\s*)?(.+)$/i))) dev.geral = m[1].trim();
    else if (/^COTA[ÇC][ÃA]O\s+\d{1,2}\/\d{1,2}/i.test(l) || /^AUTORIZA[ÇC][ÃA]O\s+\d/i.test(l)) dev = null;
  });
  return dev;
}

/** 11/11/2026 (Weslley, ATV4G70 F350 Tokio: "peças devem ser compradas pelo CNPJ da WEV para refaturamento" escrito na observação
 * geral da autorização — o comprador que compra pelo formulário não via): observações gerais de quem autorizou, todas as
 * autorizações ainda valendo, na ordem, [{quem, quando, texto}]. Uma devolução para cotação apaga as anteriores (a autorização
 * caiu); autorização parcial nova soma à lista. O formulário mostra em destaque nas abas do comprador. */
function vd_obsAutorizacoes_(desc) {
  var resto = vd_dividir_(desc).resto || '', out = [], atual = null;
  resto.split('\n').forEach(function (raw) {
    var l = vd_limpar_(raw).trim(), m;
    if ((m = l.match(/^AUTORIZA[ÇC][ÃA]O\s+(\d{1,2}\/\d{1,2}\/\d{2,4}(?:\s+\d{1,2}:\d{2})?)\s+-\s+(.+)$/i))) { atual = { quando: m[1], quem: m[2].trim() }; return; }
    if (/^DEVOLVIDA PARA COTA/i.test(l)) { out = []; atual = null; return; }
    if (atual && (m = l.match(/^OBS GERAL\s*:\s*\(autoriza[çc][ãa]o\)\s*(.+)$/i))) {
      var t = m[1].trim();
      if (t && !out.some(function (o) { return o.texto === t; })) out.push({ quem: atual.quem, quando: atual.quando, texto: t });
    }
  });
  return out;
}

/**
 * Comprador conferiu no Databox (ordem autorizada + orçamento importado) e marca a etiqueta ORDEM AUTORIZADA pelo formulário.
 * p = {shortLink}
 */
function vdf_marcarOrdemAutorizada(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_podeComprar_(me)) return { ok: false, faltas: ['Só o setor de compras (ou a diretoria) marca a ordem autorizada — sua conta: ' + me.username + '.'] };
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,idBoard,shortLink,shortUrl,labels' } });
  var board = vd_api_('/boards/' + vd_board_(), { query: { fields: 'id' } });
  if (card.idBoard !== board.id) return { ok: false, faltas: ['Este card não é do quadro do formulário.'] };
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (vdf_temOrdemAut_(card)) return { ok: true, ja: true, nome: card.name, url: card.shortUrl };
  var labels = vd_api_('/boards/' + vd_board_() + '/labels', { query: { fields: 'name', limit: 100 } });
  var etq = labels.filter(function (l) { return vd_semAcento_(String(l.name || '')).toUpperCase().indexOf(VDF_ETIQ_ORDEM) >= 0 && !/NAO/.test(vd_semAcento_(String(l.name || '')).toUpperCase()); })[0];
  if (!etq) return { ok: false, faltas: ['O quadro não tem a etiqueta ORDEM AUTORIZADA.'] };
  vd_api_('/cards/' + card.id + '/idLabels', { method: 'post', payload: { value: etq.id } }, token);
  (card.labels || []).forEach(function (l) {   // tira "ORDEM NAO AUTORIZADA", se tinha
    if (/ORDEM NAO AUTORIZADA/.test(vd_semAcento_(String(l.name || '')).toUpperCase())) { try { vd_api_('/cards/' + card.id + '/idLabels/' + l.id, { method: 'delete' }, token); } catch (e) {} }
  });
  try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🏷️ **ORDEM AUTORIZADA** marcada por ' + me.fullName + ' pelo formulário (conferido no Databox).' } }, token); } catch (e) {}
  return { ok: true, nome: card.name, url: card.shortUrl };
}

/**
 * Card sem etiqueta ORDEM AUTORIZADA: o comprador conferiu no Databox e avisa quem fez o pedido.
 * p = {shortLink, naoAutorizada:bool, naoImportado:bool, obs}
 */
function vdf_avisarSolicitante(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_podeComprar_(me)) return { ok: false, faltas: ['Só o setor de compras (ou a diretoria) faz este aviso — sua conta: ' + me.username + '.'] };
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,idBoard,shortLink,shortUrl,labels' } });
  var board = vd_api_('/boards/' + vd_board_(), { query: { fields: 'id' } });
  if (card.idBoard !== board.id) return { ok: false, faltas: ['Este card não é do quadro do formulário.'] };
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  if (vdf_temOrdemAut_(card)) return { ok: false, faltas: ['O card já tem a etiqueta ORDEM AUTORIZADA — pode registrar a compra.'] };
  var falta = [];
  if (p.naoAutorizada) falta.push('ordem de serviço **não autorizada** no Databox');
  if (p.naoImportado) falta.push('orçamento **não importado** no Databox');
  var obs = String(p.obs || '').trim().slice(0, 500);
  if (!falta.length && !obs) return { ok: false, faltas: ['Marque o que falta no Databox ou escreva uma observação.'] };
  var cache = CacheService.getScriptCache(), ch = 'avsol_' + card.shortLink;
  if (cache.get(ch)) return { ok: false, faltas: ['Este aviso já foi enviado há poucos minutos. Aguarde a resposta no card.'] };
  var quem = ''; try { quem = vd_criador_(card.id); } catch (e) {}
  var txt = (quem ? '@' + quem + ' ' : '') + '🏷️ **ORDEM AUTORIZADA PENDENTE** — ' + me.fullName + ' conferiu no Databox antes da compra:' +
    falta.map(function (f) { return '\n• ' + f; }).join('') +
    (obs ? '\n• Obs.: ' + obs : '') +
    '\nA compra fica parada até resolver. Depois de acertar no Databox, coloque a etiqueta **ORDEM AUTORIZADA** no card.';
  vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: txt } }, token);
  cache.put(ch, '1', 600);
  return { ok: true, nome: card.name, url: card.shortUrl, quem: quem };
}

/**
 * p = {shortLink, compras:[{chave, fornecedor, tipo, marca, valor, dias}]}
 * Cria/atualiza o checklist PAGAS direto (nada vai para a descrição). Tudo comprado -> FALTA CHEGAR.
 */
function vdf_salvarCompra(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_podeComprar_(me)) return { ok: false, faltas: ['Só o setor de compras (ou a diretoria) registra compra — sua conta: ' + me.username + '.'] };
  var ctx = vd_contexto_();
  var card = vdf_comCompleta_(vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels' } }));
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro — não recebe cotação nem compra.'] };
  if (!vdf_temOrdemAut_(card)) return { ok: false, faltas: ['🏷️ FALTA A ETIQUETA ORDEM AUTORIZADA — confira no Databox se a ordem está autorizada e o orçamento importado. Se estiver tudo certo, coloque a etiqueta no card e envie de novo; se não, avise o solicitante no card.'] };
  // (revisão 07/10/2026, Weslley) autorização parcial é rascunho: compra só depois de a diretoria ENVIAR a autorização
  // (card em AUTORIZADO COMPRA ou adiante). Antes disso o card ainda está em cotação/autorização.
  var colunaAtual = vd_nomeColuna_(vdf_nomeLista_(ctx, card.idList));
  // 31/12/2026 (ZZT9A17): card em FALTA DADOS por falta da marca do pneu — a recusa diz o que falta (antes dizia só a coluna)
  var trvPneuC = vdf_travaMarcaPneu_(card, vdf_nomeLista_(ctx, card.idList)); if (trvPneuC) return { ok: false, faltas: [trvPneuC] };
  /* 25/11/2026 (Weslley, SEB0J49 O.S. 2840): compra liberada ANTES de a autorização ser enviada — com a cotação já no card
   * (PENDENTE AUTORIZAR ou COTAÇÃO FINALIZADA) a compra entra se TODA peça desta gravação vier com o motivo; fica marcada
   * no card como FORA DA AUTORIZAÇÃO e segue o fluxo. Nas outras colunas (sem cotação enviada) continua recusada. */
  var antesAut = false;
  /* 30/12/2026 (Weslley, AYT6G99 O.S. 3395: "não consigo comprar parcial neste carro"): complemento novo sem cotação segura o card em
   * EM COTAÇÃO e travava a compra da peça já autorizada. Em EM COTAÇÃO entra a peça com autorização ENVIADA, na cotação autorizada;
   * o card fica na coluna enquanto houver peça por cotar ou autorizar. Mesma chave da compra antes da autorização. */
  var emCotacao = vdf_compraAntesAutLigada_() && colunaAtual === vd_nomeColuna_(VD.LISTA_COTACAO);
  if (!emCotacao && [VD.LISTA_COTACAO, VD.LISTA_FALTA, VDF_LISTA_PENDENTE, VDF_LISTA_FINALIZADA, 'ESPERA/NÃO AUTORIZADO'].map(vd_nomeColuna_).indexOf(colunaAtual) >= 0) {
    var colAntes = vdf_compraAntesAutLigada_() && [VDF_LISTA_PENDENTE, VDF_LISTA_FINALIZADA].map(vd_nomeColuna_).indexOf(colunaAtual) >= 0;
    var comMotivo = (p.compras || []).length > 0 && (p.compras || []).every(function (c) { return String((c && c.just) || '').trim(); });
    if (!colAntes || !comMotivo)
      return { ok: false, faltas: ['A autorização ainda não foi enviada pela diretoria (o card está em ' + colunaAtual + '). ' + (colAntes ? 'Para registrar a compra antes da autorização, escolha de quem comprou e escreva o motivo em cada peça.' : 'A compra só pode ser registrada depois que o card chegar em AUTORIZADO COMPRA.')] };
    antesAut = true;
  }
  var an = vd_analisar_(card.desc, card.name);
  var porChave = {};
  an.pecas.forEach(function (x) { porChave[vd_chavePeca_(x)] = x; });
  if (emCotacao) {
    var envC = vdf_autsEnviadas_(card.id, card.desc, an.pecas);
    if (!envC.length || !(p.compras || []).length)
      return { ok: false, faltas: [envC.length ? 'O card está em EM COTAÇÃO: escolha de quem comprar pelo menos uma peça já autorizada.' : 'A autorização ainda não foi enviada pela diretoria (o card está em ' + colunaAtual + '). Em EM COTAÇÃO só entra a compra de peça já autorizada.'] };
    var semEnvC = (p.compras || []).filter(function (c) {
      return c && porChave[c.chave] && !envC.some(function (a) { return a.chave === c.chave && a.fornecedor === String(c.fornecedor || '').trim().toUpperCase() && Math.abs(a.valor - vd_valorNum_(c.valor)) < 0.005; });
    });
    if (semEnvC.length) return { ok: false, faltas: semEnvC.map(function (c) { return vd_nomePeca_(porChave[c.chave]) + ': essa cotação não está autorizada — com o card em EM COTAÇÃO só entra a compra da cotação autorizada.'; }) };
  }
  var cotLidas = vd_cotacoesDaDescricao_(card.desc, an.pecas), lidas = cotLidas.cotacoes;
  var naoCotadas = (cotLidas.semCot || []).map(function (x) { return x.chave; });   // justificadas: não ficam esperando compra
  var faltas = [], compras = [], complMarcas = [];
  var pagasKit = null;   // itens do PAGAS, lidos só se houver compra de peça de kit (31/12/2026)
  /* 07/10/2026 (Weslley): "Salvar parcial" registra o que já comprou e o card fica em AUTORIZADO COMPRA;
   * "Enviar compra" exige toda peça autorizada comprada (pode vir sem compra nova, só para fechar) */
  var parcial = !!p.parcial;
  (p.compras || []).forEach(function (c, i) {
    var peca = porChave[c.chave];
    var rot = 'compra ' + (i + 1) + (peca ? ' (' + vd_nomePeca_(peca) + ')' : '');
    if (!peca) { faltas.push(rot + ': peça não encontrada no pedido'); return; }
    var forn = String(c.fornecedor || '').trim().toUpperCase();
    var valor = vd_valorNum_(c.valor);
    // só cotação que está no card
    var qc = lidas.filter(function (q) { return q.chave === c.chave && q.fornecedor === forn && Math.abs(q.valor - valor) < 0.005; })[0];
    var ok = !!qc;
    // prazo diferente do cotado = previsão mudada na compra: exige motivo (vai para o card como fora da autorização)
    if (qc && String(qc.dias == null ? '' : qc.dias) !== '' && String(c.dias == null ? '' : c.dias).trim() !== '' && +c.dias !== +qc.dias && !String(c.just || '').trim())
      { faltas.push(rot + ': prazo ' + c.dias + ' d.u. diferente do cotado (' + qc.dias + ' d.u.) — escreva o motivo.'); return; }
    if (!ok) { faltas.push(rot + ': escolha uma cotação lançada no card (' + forn + ' ' + vd_valorBR_(valor) + ' não está na descrição)'); return; }
    /* 31/12/2026 (revisão, ZZT9K41 e 3ª rodada ZZT9K5x): kit só se compra inteiro. (1) Kit desfeito (a cotação de outra peça ficou
     * indisponível, ou a outra peça saiu do pedido) não é comprado pela metade — a recusa diz o motivo e a saída que a tela oferece
     * (peça autorizada: "cotação autorizada indisponível"; sem autorização: outra cotação). (2) Kit inteiro: as outras peças do
     * kit têm de estar neste mesmo envio, pelo kit, ou já compradas — senão a tela gravava a compra de uma e a indisponível da
     * outra no mesmo "Enviar compra". */
    if (qc.kit) {
      var sitK = vdf_kitSituacao_(lidas, qc.kit, card.desc, an), rotK = 'kit ' + forn + ' ' + vd_valorBR_(qc.kit.total) + ' (' + qc.kit.n + ' peças)';
      if (sitK.desfeito) {
        var autK = false; try { autK = vd_autorizacoesDaDescricao_(card.desc, an.pecas).some(function (a) { return a.chave === c.chave; }); } catch (e) {}
        faltas.push(rot + ': esta cotação é parte do ' + rotK + ' e ' + vdf_kitMotivo_(sitK) + ' — o kit só vale inteiro. ' +
          (autK ? 'Abra "cotação autorizada indisponível" nesta peça e lance a cotação nova, com o preço só dela.' : 'Lance outra cotação para esta peça na aba Cotação, com o preço só dela.'));
        return;
      }
      var outrasK = sitK.membros.filter(function (ch) {
        if (ch === c.chave) return false;
        return !(p.compras || []).some(function (o) {
          if (!o || o.chave !== ch) return false;
          var fo = String(o.fornecedor || '').trim().toUpperCase(), vo = vd_valorNum_(o.valor);
          return lidas.some(function (q) { return q.chave === ch && q.fornecedor === fo && Math.abs(q.valor - vo) < 0.005 && q.kit && q.kit.id === qc.kit.id; });
        });
      });
      if (outrasK.length) {
        if (pagasKit === null) { try { pagasKit = vdf_itensPagas_(vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } })); } catch (e) { console.log('compra/kit: ' + e); pagasKit = false; } }
        if (pagasKit === false) { faltas.push(rot + ': não consegui conferir no Trello se as outras peças do kit já estão compradas. Nada foi alterado — envie de novo em alguns segundos.'); return; }
        outrasK = outrasK.filter(function (ch) { return !pagasKit.some(function (nm) { return vd_casaPaga_(nm, ch); }); });
      }
      if (outrasK.length) {
        faltas.push(rot + ': esta cotação é do ' + rotK + ' — o kit só se compra inteiro. Marque também a compra de ' + outrasK.map(function (ch) { return porChave[ch] ? vd_nomePeca_(porChave[ch]) : ch; }).join(' e ') +
          ' pelo kit, neste mesmo envio. Se alguma peça do kit não está mais disponível, abra "cotação autorizada indisponível" em todas as peças do kit.');
        return;
      }
    }
    // 10/10/2026 (revisão): compra sem prazo gerava item PAGAS sem data — o aviso de recebimento atrasado nunca saía
    var diasC = String(c.dias == null ? '' : c.dias).trim();
    if (diasC === '' || !/^\d+$/.test(diasC)) { faltas.push(rot + ': informe o prazo de entrega em dias úteis (número).'); return; }
    // 09/10/2026 (Weslley): peça ➕ complemento de pedido de seguradora só é comprada com a situação do complementar informada:
    // AUTORIZADO (seguradora autorizou e foi importado no Databox) ou ANTECIPADO (compra antes da autorização, liberada pelo orçamentista — quem)
    if (vdf_complExige_(peca, card, an)) {
      var stC = vdf_complNorm_(c.compl, c.complPor);
      if (!peca.compStatus && !stC) { faltas.push(rot + ': complemento — marque se a seguradora já autorizou o complementar (e ele foi importado no Databox) ou se a compra é antes da autorização, liberada pelo orçamentista (informe quem).'); return; }
      if (stC && stC.status === 'ANTECIPADO' && !stC.por) { faltas.push(rot + ': compra antes da autorização do complementar — informe quem liberou (orçamentista).'); return; }
      if (stC && (stC.status !== peca.compStatus || stC.por !== (peca.compPor || ''))) complMarcas.push({ peca: peca, status: stC.status, por: stC.por });
    }
    compras.push({ chave: c.chave, codigo: peca.pneu ? '' : peca.codigo, descricao: peca.pneu ? vd_nomePeca_(peca) : peca.descricao, fornecedor: forn, valor: valor, dias: String(c.dias == null ? '' : c.dias).trim(), particular: vdf_pecaParticular_(peca, card, an) && !vdf_ehParticular_(card, an), complemento: !!peca.complemento, just: String(c.just || '').replace(/\s*\n\s*/g, ' ').trim(), anexos: c.anexos || [], custo: (qc && qc.custo) || null });
  });
  // situação do complementar marcada em peça já comprada (ex.: comprada antecipada, agora a seguradora autorizou)
  (p.complementos || []).forEach(function (m) {
    var peca = m && porChave[m.chave]; if (!peca || !peca.complemento) return;
    var stM = vdf_complNorm_(m.status, m.por); if (!stM) return;
    if (stM.status === 'ANTECIPADO' && !stM.por) { faltas.push(vd_nomePeca_(peca) + ': compra antes da autorização do complementar — informe quem liberou.'); return; }
    if (stM.status !== peca.compStatus || stM.por !== (peca.compPor || '')) complMarcas.push({ peca: peca, status: stM.status, por: stM.por });
  });
  /* 08/10/2026 (Weslley): print/arquivo da negociação e forma de pagamento, por peça — TUDO o que foi colado no formulário vai
   * para o card (nome "🛒 COMPRA · PLACA · FORN · PEÇA · dd/MM"), menos cópia idêntica do que já está lá. Arquivo de peça
   * ainda sem compra escolhida também vai (anexosExtra). */
  var arqs = [];
  compras.forEach(function (c) { (c.anexos || []).forEach(function (a) { if (a && a.fileId) arqs.push({ fileId: a.fileId, nome: a.nome, forn: c.fornecedor, peca: vd_nomePeca_(porChave[c.chave]) }); }); });
  (p.anexosExtra || []).forEach(function (a) { if (a && a.fileId) arqs.push({ fileId: a.fileId, nome: a.nome, forn: '', peca: porChave[a.chave] ? vd_nomePeca_(porChave[a.chave]) : '' }); });
  if (!compras.length && !faltas.length && parcial && !arqs.length && !complMarcas.length) faltas.push('Escolha o fornecedor de pelo menos uma peça para salvar.');
  if (faltas.length) return { ok: false, faltas: faltas };
  /* 23/12/2026 (revisão): peça que já está no PAGAS não é comprada de novo — outra pessoa comprou com esta tela aberta, ou o envio
   * foi repetido. Antes o item não entrava, mas a tela, o comentário e o evento diziam que a compra foi registrada. Lido ANTES de
   * gravar qualquer coisa. Compra cancelada sai do PAGAS, então a peça volta a poder ser comprada. */
  var nomesA = null;
  try {
    nomesA = [];
    (vd_api_('/cards/' + card.id, { query: { fields: 'id', checklists: 'all', checkItem_fields: 'name' } }).checklists || []).forEach(function (k) { if (/^PAGAS/i.test(String(k.name || '').trim())) (k.checkItems || []).forEach(function (i) { nomesA.push(String(i.name || '')); }); });
  } catch (e) {
    console.log('compra/conferir PAGAS: ' + e);
    if (compras.length || !parcial) return { ok: false, faltas: ['Não consegui conferir no Trello o que já está comprado. Nada foi alterado — envie de novo em alguns segundos.'] };
    nomesA = [];
  }
  var jaComprada = [];
  compras.forEach(function (c) {
    var it = nomesA.filter(function (nm) { return vd_casaPaga_(nm, c.chave); })[0]; if (!it) return;
    var pt = rc_semMarcas_(it).split(/\s+-\s+/);
    jaComprada.push({ chave: c.chave, txt: vd_nomePeca_(porChave[c.chave]) + ': já está comprada' + (pt.length > 1 ? ' (' + (/\[[^\]]+\]/.test(it) ? pt[0] + (pt.length > 2 ? ' - ' + pt[pt.length - 1] : '') : pt.slice(1).join(' - ')) + ')' : '') });
  });
  if (jaComprada.length) return { ok: false, jaCompradas: jaComprada.map(function (x) { return x.chave; }), faltas: jaComprada.map(function (x) { return x.txt; }).concat(['Nada foi gravado agora. Abra o card de novo para ver a compra; para trocar o fornecedor, cancele a compra antes.']) };
  // 16/11/2026 (Weslley): pedido com NOTA DE REFATURAMENTO — a compra só entra com a confirmação de que saiu com nota no CNPJ.
  // A tela nova pergunta em balão (pedeCnpj) e reenvia com cnpjOk; sem a confirmação nada é gravado.
  var refatC = vdf_refatLigada_() && an.dados.refat ? { cnpj: an.dados.refatCnpj || '' } : null;
  if (refatC && compras.length && p.cnpjOk !== true)
    return { ok: false, pedeCnpj: true, cnpj: refatC.cnpj, faltas: ['🧾 Este pedido precisa de NOTA DE REFATURAMENTO. Confirme que a compra foi feita com nota no CNPJ ' + (refatC.cnpj ? 'da ' + refatC.cnpj : 'da empresa') + ' e envie de novo.'] };
  var txtRefat = refatC && compras.length ? '\n🧾 Nota de refaturamento: ' + me.fullName + ' confirmou a compra com nota no CNPJ ' + (refatC.cnpj ? 'da ' + refatC.cnpj : 'da empresa') + '.' : '';
  // grava a situação do complementar na linha da peça (antes do resto, para a vitrine e o comentário já saírem certos)
  var txtCompl = '';
  if (complMarcas.length) {
    try {
      complMarcas.forEach(function (x) { x.peca.compStatus = x.status; x.peca.compPor = x.por; });
      vdf_regravarLinhasPeca_(card, complMarcas.map(function (x) { return x.peca; }), token);
      card.desc = vdf_comCompleta_(vd_api_('/cards/' + card.id, { query: { fields: 'desc' } })).desc;
      txtCompl = '\n' + complMarcas.map(function (x) { return (x.status === 'AUTORIZADO' ? '✅ Complementar autorizado pela seguradora e importado no Databox: ' : '⚠️ **Comprado antes da autorização do complementar** — liberado por ' + x.por + ': ') + vd_nomePeca_(x.peca); }).join('\n');
    } catch (e) { console.log('compl/compra: ' + e); }
  }
  if (!compras.length && parcial && !arqs.length && complMarcas.length) {
    try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '📝 **COMPLEMENTAR** — ' + me.fullName + txtCompl } }, token); } catch (e) {}
    try { vd_marcar_(card); } catch (e) {}
    return { ok: true, parcial: true, url: card.shortUrl, nome: card.name, pagas: 0, pendentes: 0, foraAut: [], anexos: [], repetidos: [], lista: vdf_nomeLista_(ctx, card.idList) };
  }

  // fora da autorização: não bloqueia, mas exige justificativa por peça e fica registrado no card
  var auts = vd_autorizacoesDaDescricao_(card.desc, an.pecas), foraAut = [], semJust = [];
  // o que ainda falta comprar DEPOIS desta gravação (peça autorizada — ou qualquer peça, se o card não tem autorização — sem PAGAS)
  var pendentesDepois = [];
  var autChA = auts.map(function (a) { return a.chave; }), novasCh = compras.map(function (c) { return c.chave; });
  an.pecas.forEach(function (x) {
    var k = vd_chavePeca_(x);
    if (x.naoComprar || naoCotadas.indexOf(k) >= 0 || novasCh.indexOf(k) >= 0) return;
    if (autChA.length && autChA.indexOf(k) < 0) return;
    if (!nomesA.some(function (nm) { return vd_casaPaga_(nm, k); })) pendentesDepois.push(vd_nomePeca_(x));
  });
  if (!parcial && pendentesDepois.length) return { ok: false, faltas: ['Ainda falta comprar ' + pendentesDepois.length + ' peça(s): ' + pendentesDepois.join('; ') + '. Para guardar o que já tem, use Salvar parcial.'] };
  if (!compras.length && !parcial) {
    // nada novo e nada pendente: só fecha (move) o que foi salvo parcialmente
    var axF = vdf_anexarCompra_(card, arqs, token);
    var movF = ''; try { movF = vdf_moverPara_(card, ctx, VDF_LISTA_CHEGAR, token, me.username); } catch (e) {}
    // tudo já recebido (ex.: compras do fluxo antigo ✔) -> segue direto para ENCERRADO (13/10/2026, BDK2J49)
    try { var movF2 = rc_reavaliarColuna_(card.id, token, me.username); if (movF2) movF = movF2; } catch (e) { console.log('compra/coluna: ' + e); }
    try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🛒 **COMPRA** — ' + me.fullName + ' · enviada (salva antes aos poucos)' + (movF ? ' → **' + movF + '**' : '') + vdf_txtAnexosCompra_(axF) } }, token); } catch (e) {}
    try { vd_marcar_(card); } catch (e) {}
    return { ok: true, url: card.shortUrl, nome: card.name, pagas: 0, pendentes: 0, foraAut: [], anexos: axF.anexados, repetidos: axF.repetidos, falhasAnexo: axF.falhas, lista: movF || vdf_nomeLista_(ctx, card.idList) };
  }
  if (!compras.length && parcial) {
    // só arquivos (peça ainda sem compra escolhida): anexa e pronto
    var axP = vdf_anexarCompra_(card, arqs, token);
    // 21/10/2026 (Weslley): só anexa, sem comentário
    return { ok: true, parcial: true, url: card.shortUrl, nome: card.name, pagas: 0, pendentes: 0, foraAut: [], anexos: axP.anexados, repetidos: axP.repetidos, falhasAnexo: axP.falhas, lista: vdf_nomeLista_(ctx, card.idList) };
  }
  compras.forEach(function (c) {
    var ch = c.chave, nome = vd_nomePeca_(porChave[ch]);
    var a = auts.filter(function (x) { return x.chave === ch; })[0];
    var txt = '';
    if (!a) txt = nome + ' (sem autorização)';
    else if (a.fornecedor !== c.fornecedor || Math.abs(a.valor - c.valor) >= 0.005) txt = nome + ' (aut. ' + a.fornecedor + ' ' + vd_valorBR_(a.valor) + ' → ' + c.fornecedor + ' ' + vd_valorBR_(c.valor) + ')';
    else {
      var qd = lidas.filter(function (q) { return q.chave === ch && q.fornecedor === c.fornecedor && Math.abs(q.valor - c.valor) < 0.005; })[0];
      if (qd && String(qd.dias == null ? '' : qd.dias) !== '' && c.dias !== '' && +c.dias !== +qd.dias) txt = nome + ' (prazo ' + qd.dias + ' → ' + c.dias + ' d.u.)';
    }
    if (!txt && antesAut) txt = nome + ' (antes de a autorização ser enviada)';
    if (!txt) return;
    if (!c.just) semJust.push(nome);
    foraAut.push(txt + (c.just ? ' — ' + c.just : ''));
  });
  if (semJust.length) return { ok: false, faltas: semJust.map(function (n) { return n + ': compra fora da autorização — escreva o motivo.'; }) };

  /* 23/12/2026 (QA): o Trello falhou numa peça — as que entraram ficam registradas agora (comentário, evento, motivo); só as que
   * faltaram voltam para a tela. Reenviar tudo não serve mais: a que entrou é recusada como já comprada. */
  var n, naoEntrou = [];
  try { n = vd_checklistPagas_(card.id, compras, token); }
  catch (eP) {
    var nomesD = null;
    for (var tP = 0; tP < 3 && !nomesD; tP++) {
      try { if (tP) Utilities.sleep(1500); nomesD = vdf_itensPagas_(vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name' } })); } catch (eL) { console.log('compra/reler PAGAS: ' + eL); }
    }
    if (!nomesD) throw eP;
    var entrou = compras.filter(function (c) { return nomesD.some(function (nm) { return vd_casaPaga_(nm, c.chave); }); });
    if (!entrou.length) throw eP;
    naoEntrou = compras.filter(function (c) { return entrou.indexOf(c) < 0; });
    foraAut = foraAut.filter(function (f) { return !naoEntrou.some(function (c) { return f.indexOf(vd_nomePeca_(porChave[c.chave]) + ' (') === 0; }); });
    compras = entrou; n = entrou.length;
    if (naoEntrou.length) parcial = true;   // falta peça: o card não segue
  }
  var nomesFalta = naoEntrou.map(function (c) { return vd_nomePeca_(porChave[c.chave]); });
  var axC = vdf_anexarCompra_(card, arqs, token);
  try {
    ev_registrar_('COMPRA', card, me.username, compras.map(function (c) {
      var e = ev_peca_(porChave[c.chave]); e.fornecedor = c.fornecedor; e.valor = c.valor; e.dias = c.dias; if (c.custo) e.custo = c.custo;
      e.previsao = c.dias !== '' ? vd_dataMaisDias_(c.dias) : '';
      var fa = foraAut.filter(function (f) { return f.indexOf(vd_nomePeca_(porChave[c.chave])) === 0; })[0];
      e.detalhe = fa ? 'FORA DA AUTORIZAÇÃO: ' + fa : '';
      return e;
    }));
  } catch (e) {}
  try { vd_redesenhar_(card.id, token); } catch (e) { console.log('vitrine/compra: ' + e); }   // mostra 🛒 na descrição

  // tudo comprado? -> FALTA CHEGAR
  var movido = '', pendentes = 0, faltaCotar = [];
  try {
    var ls = vd_api_('/cards/' + card.id, { query: { fields: 'id', checklists: 'all', checkItem_fields: 'name' } }).checklists || [];
    var nomes = [];
    ls.filter(function (k) { return /^PAGAS/i.test((k.name || '').trim()); }).forEach(function (k) { (k.checkItems || []).forEach(function (i) { nomes.push(vd_semAcento_(i.name)); }); });
    // pendente = peça autorizada (ou, sem nenhuma autorização no card, qualquer peça) ainda sem PAGAS;
    // peça não autorizada não prende o card em AUTORIZADO COMPRA
    var autCh = auts.map(function (a) { return a.chave; });
    an.pecas.forEach(function (x) {
      var k = vd_chavePeca_(x);
      if (x.naoComprar || naoCotadas.indexOf(k) >= 0) return;
      if (autCh.length && autCh.indexOf(k) < 0) return;
      if (!nomes.some(function (nm) { return vd_casaPaga_(nm, k); })) pendentes++;
    });
    if (emCotacao) faltaCotar = an.pecas.filter(function (x) {
      var k = vd_chavePeca_(x);
      return !x.naoComprar && naoCotadas.indexOf(k) < 0 && autCh.indexOf(k) < 0 && !nomes.some(function (nm) { return vd_casaPaga_(nm, k); });
    }).map(vd_nomePeca_);
    if (!pendentes && !parcial && !faltaCotar.length) movido = vdf_moverPara_(card, ctx, VDF_LISTA_CHEGAR, token, me.username);
  } catch (e) {}
  try {
    var dirs = foraAut.length ? sla_users_('SLA_AUTORIZAR', 'timweslley,comercialunity').filter(function (u) { return u !== me.username; }) : [];
    if (!parcial || naoEntrou.length || foraAut.length) vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: dirs.map(function (u) { return '@' + u + ' '; }).join('') +   // 21/10/2026: salvar parcial não comenta
      (parcial ? '💾 **COMPRA PARCIAL salva** — ' : '🛒 **COMPRA** — ') + me.fullName + ' · ' + n + ' item(ns)' + (movido ? ' → **' + movido + '**' : '') +
      (pendentes ? '\n⏳ Falta comprar: ' + pendentes + ' peça(s)' : '') + (faltaCotar.length ? '\n⏳ O card segue em EM COTAÇÃO — falta cotar/autorizar: ' + faltaCotar.join('; ') : '') + (parcial && !pendentes && !nomesFalta.length ? '\nTudo comprado — envie a compra para o card seguir.' : '') +
      (nomesFalta.length ? '\n⚠️ **NÃO ENTROU NO CARD** (falha do Trello): ' + nomesFalta.join('; ') + ' — enviar de novo.' : '') +
      (foraAut.length ? '\n⚠️ **FORA DA AUTORIZAÇÃO:**\n' + foraAut.map(function (f) { return '- ' + f; }).join('\n') : '') + txtCompl + txtRefat + vdf_txtAnexosCompra_(axC) } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, parcial: parcial, url: card.shortUrl, nome: card.name, pagas: n, pendentes: pendentes, faltaCotar: faltaCotar, falhasCompra: nomesFalta, naoEntrou: naoEntrou.map(function (c) { return c.chave; }), foraAut: foraAut, anexos: axC.anexados, repetidos: axC.repetidos, falhasAnexo: axC.falhas, lista: movido || vdf_nomeLista_(ctx, card.idList) };
}

/**
 * Anexa ao card os arquivos da negociação/pagamento subidos na aba Compra (08/10/2026).
 * arqs = [{fileId, nome, forn, peca}] (arquivos da pasta temporária do formulário).
 * Regra do Weslley: tudo o que foi colado vai para o card, exceto cópia idêntica (MD5) de anexo que já está lá.
 * Devolve {anexados:[nome], repetidos:[nome original]}.
 */
function vdf_anexarCompra_(card, arqs, token, tipoAx) {   // tipoAx: AX.COMPRA (padrão) ou AX.COT (23/10/2026, anexos da cotação)
  var out = { anexados: [], repetidos: [], falhas: [] };   // falhas: 23/12/2026, o que não entrou no card (a tela e o comentário avisam)
  if (!arqs || !arqs.length) return out;
  var placa = ax_placa_(card), anexosCard = [];
  try { anexosCard = vd_api_('/cards/' + card.id + '/attachments', { query: { fields: 'name,fileName,bytes,date,isUpload,url' } }) || []; } catch (e) {}
  var hashes = {};   // id do anexo → md5 (só calcula para os de tamanho igual)
  arqs.forEach(function (a) {
    var f;
    try { f = vdf_arquivoTemp_(a.fileId); } catch (e) { console.log('compra/anexo: ' + e); out.falhas.push(a.nome || 'arquivo'); return; }
    try {
      var blob = f.getBlob(), bytes = blob.getBytes().length, md5 = ax_md5_(blob);
      var igual = anexosCard.filter(function (x) { return x.isUpload && +x.bytes === bytes; }).filter(function (x) {
        if (!(x.id in hashes)) hashes[x.id] = ax_hashAnexo_(x);
        return hashes[x.id] && hashes[x.id] === md5;
      })[0];
      if (igual) { out.repetidos.push((a.nome || f.getName()) + ' (já está no card como «' + igual.name + '»)'); f.setTrashed(true); return; }
      var curto = String(a.peca || '').replace(/^[A-Z0-9][A-Z0-9\/.\-]{3,}\s+/, '').slice(0, 40).trim();   // descrição sem o código
      var nome = ax_nome_(tipoAx || AX.COMPRA, placa, [a.forn || '', curto]);
      var at = vd_api_('/cards/' + card.id + '/attachments', { method: 'post', multipart: { file: blob, name: nome } }, token);
      if (at && at.id) { nome = ax_batizar_(card.id, at.id, nome, anexosCard, token, { nomeAtual: nome, semVersao: true }); anexosCard.push({ id: at.id, name: nome, bytes: bytes, isUpload: true, date: new Date().toISOString() }); hashes[at.id] = md5; }
      out.anexados.push(nome);
      try { f.setTrashed(true); } catch (eT) {}
    } catch (e) { console.log('compra/anexo ' + a.nome + ': ' + e); out.falhas.push(a.nome || 'arquivo'); }
  });
  return out;
}
function vdf_txtAnexosCompra_(ax) {
  var t = '';
  if (ax.anexados.length) t += '\n📎 Negociação/pagamento: ' + ax.anexados.join(' · ');
  if (ax.repetidos.length) t += '\n🗑️ Não anexado (repetido): ' + ax.repetidos.join(' · ');
  if ((ax.falhas || []).length) t += '\n⚠️ Arquivo que não entrou no card (falha ao anexar): ' + ax.falhas.join(' · ');
  return t;
}

/** Linhas "COMPRADO: FORNECEDOR - CÓDIGO DESCRIÇÃO - R$ valor - dd/mm" em qualquer parte da descrição. */
/** Peças da oficina do card que ainda não têm cotação, "não cotada", autorização nem compra — nomes curtos (06/10/2026). */
function vd_pecasSemCotacao_(card) {
  var desc = card.desc || '', an = vd_analisar_(desc, card.name || '');
  var cot = { cotacoes: [], semCot: [] }, auts = [], compras = [];
  try { cot = vd_cotacoesDaDescricao_(desc, an.pecas); } catch (e) {}
  try { auts = vd_autorizacoesDaDescricao_(desc, an.pecas); } catch (e) {}
  try { compras = vd_comprasDaDescricao_(desc); } catch (e) {}
  return (an.pecas || []).filter(function (p) {
    var k = vd_chavePeca_(p);
    if ((cot.cotacoes || []).some(function (q) { return q.chave === k; })) return false;
    if ((cot.semCot || []).some(function (q) { return q.chave === k; })) return false;
    if (auts.some(function (q) { return q.chave === k; })) return false;
    if (compras.some(function (c) { var ck = vd_semAcento_((c.codigo || '').replace(/\s+/g, '') || c.descricao); return ck && (ck === k || (p.codigo && vd_semAcento_(c.codigo) === vd_semAcento_(p.codigo))); })) return false;
    return true;
  }).map(vd_nomePeca_);
}

function vd_comprasDaDescricao_(desc) {
  var out = [];
  vd_limpar_(desc).split('\n').forEach(function (l) {
    l = l.replace(/\s*_?\([^()]*\)_?\s*$/, '');   // tira a nota "(quem, quando)" do fim
    var m = l.match(/^\s*COMPRAD[OA]\s*:\s*(.+?)\s+-\s+(.+?)(?:\s+-\s+R?\$?\s*([\d.]+,?\d*))?(?:\s+-\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?))?\s*$/i);
    if (!m) return;
    var peca = m[2].trim();
    var mc = peca.match(/^([A-Z0-9][A-Z0-9\/.\-]{3,})\s+(.+)$/i);
    if (mc && !/\d/.test(mc[1])) mc = null;   // código tem de ter número
    out.push({ fornecedor: m[1].trim(), codigo: mc ? mc[1] : '', descricao: mc ? mc[2] : peca, valor: m[3] || '', previsao: m[4] || '' });
  });
  return out;
}

/* ---------- salvar ---------- */

/**
 * p = {shortLink, dados:{modelo,ano,motor,chassi,placa}, pecas:[...], obs,
 *      novo:{carro,cor,seguradora,sinistro,unidade}, fileIds:[], orcamento:{origem, fo:[]},
 *      rotina:true (só diretoria, card novo: aceita peça sem tipo/código; com peça da oficina nasce em FALTA DADOS PARA COTAR), aviso:'texto p/ equipe',
 *      soMaoDeObra:true (23/10/2026 — junto com rotina, diretoria, card novo e a chave vdf_soMaoDeObraLigada_: orçamento autorizado só
 *        de mão de obra, sem peça de TROCA nem FO; exige orcamento.origem; o card nasce em ENCERRADO COMPRAS/FORNEC.),
 *      criarMesmoAssim:true (card novo com placa que já tem card aberto: sem isso devolve {ok:false, duplicado:[{shortLink,nome,lista}]})}
 */
/** 19/10/2026 — peças do orçamento da placa na base que o robô usa (CILIA-HOJE.json / HDI-HOJE.json): só TROCA, sem serviço
 *  (cl_pecasParaOrc_). Sinistro decide entre orçamentos da mesma placa; senão a versão mais recente. null = placa fora da base. */
function vdf_pecasDaBase_(placa, sinistro) {
  if (!placa) return null;
  var sin = String(sinistro || '').replace(/\D/g, ''), melhor = null;
  CL_BASES.forEach(function (B) {
    if (!cl_ligadoBase_(B)) return;
    var j; try { if (!cl_arquivo_(B)) return; j = cl_json_(B); } catch (e) { return; }
    Object.keys(j.orcamentos || {}).forEach(function (casa) {
      (j.orcamentos[casa] || []).forEach(function (o) {
        if (!o || !o.dispara_compra || !o.pecas || !o.pecas.length || !vd_mesmaPlaca_(o.placa, placa)) return;
        if (B.id === 'CILIA' && cl_seguradora_(o.seguradora) === 'HDI') return;   // sinistro HDI: vale o laudo do portal HDI
        var bateSin = sin.length >= 5 && String(o.sinistro || '').replace(/\D/g, '').indexOf(sin) >= 0;
        var data = String((o.conclusao_detalhe && o.conclusao_detalhe.data) || o.detalhe_em || '');
        var nota = (bateSin ? 'B' : 'A') + data;
        if (!melhor || nota > melhor.nota) melhor = { nota: nota, o: o, B: B };
      });
    });
  });
  if (!melhor) return null;
  var orc = cl_pecasParaOrc_(melhor.o.pecas);
  var paraPeca = function (x) {
    return x.pneu ? { pneu: true, medida: x.medida || '', categoria: x.categoria || '', marca: x.marca || '', qtd: x.qtd || '1', descricaoOrc: x.descricaoOrc || '' }
      : { codigo: x.codigo || '', descricao: x.descricao || '', tipos: [], qtd: x.qtd || '1', valorOrc: x.valorOrc };
  };
  return { oficina: vd_juntarMesmoCodigo_(orc.oficina.map(paraPeca)), fo: orc.fo.map(function (x) { return { codigo: x.codigo || '', descricao: x.pneu ? 'PNEU ' + x.medida : x.descricao, qtd: x.qtd || '1' }; }),
    origem: melhor.B.org, rot: melhor.B.rot + ' ' + cl_rotVersao_(melhor.B, melhor.o.versao_baixada || '') };
}

/** Prévia (diretoria): peças que a Rotina levaria ao card da placa, pela base do robô. p = {placa, sinistro}. */
function vdf_rotinaPecasBase(token, p) {
  if (!vdf_ehAutorizador_(vdf_usuario_(token))) throw new Error('Só a diretoria.');
  return { ok: true, base: vdf_pecasDaBase_(p.placa, p.sinistro) };
}

/** 22/10/2026: exigir código ou foto da peça particular/retorno — sempre no TESTE; no principal com VD_FOTO_PECA=SIM. */
// 19/11/2026 01h22 — Weslley: "os 2" (ligar no principal). Desligar: propriedade VD_FOTO_PECA=NAO (+ chave no powerup/config.js em 'teste').
function vdf_fotoPecaLigada_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_FOTO_PECA', 'SIM') !== 'NAO'; } catch (e) { return false; } }
/** 23/10/2026: card da Rotina para orçamento só de mão de obra (p.soMaoDeObra) — sempre no TESTE; no principal com VD_SO_MO=SIM. */
function vdf_soMaoDeObraLigada_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_SO_MO', 'SIM') !== 'NAO'; } catch (e) { return false; } }   // 23/10/2026 10h40: ligado no principal (pedido do Weslley de 23/10); desligar: VD_SO_MO=NAO

/** 12/11/2026 (Weslley, RHZ4D88: "o comprador pode registrar pedidos orais, mas podemos exigir que seja informado quem liberou
 * o pedido"): conta do Compras (comprador que não é diretoria) abrindo pedido ou incluindo peça informa QUEM LIBEROU.
 * TESTE sempre; principal ligado em 12/11/2026 12h19 (Weslley: "pode ligar já"). Desligar: propriedade VD_LIBERADO_POR=NAO. */
/** 16/11/2026 (Weslley): "nota de refaturamento" no pedido — o consultor marca; com ela a compra só é registrada com a
 * confirmação de que saiu com nota no CNPJ. Primeiro só no TESTE; no principal liga com VD_REFAT=SIM (+ PU_CFG.REFATURAMENTO). */
// 19/11/2026 01h03 — Weslley: "aplique no principal a alteração pendurada no testes" — ligado no principal. Desligar: propriedade VD_REFAT=NAO (+ PU_CFG.REFATURAMENTO: 'teste').
/* 25/11/2026 (Weslley, SEB0J49): compra antes de a autorização ser enviada, com motivo por peça.
 * 25/11 16h31: ligado no principal (Weslley: "pode"). Desligar: propriedade VD_COMPRA_ANTES_AUT=NAO + chave COMPRA_ANTES_AUT='teste'. */
function vdf_compraAntesAutLigada_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_COMPRA_ANTES_AUT', 'SIM') !== 'NAO'; } catch (e) { return false; } }
function vdf_refatLigada_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_REFAT', 'SIM') !== 'NAO'; } catch (e) { return false; } }

function vdf_liberadoPorLigada_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_LIBERADO_POR', 'SIM') !== 'NAO'; } catch (e) { return false; } }

function vdf_salvar(token, p) {
  var trocasPart = { paraPart: [], paraSeg: [] };
  // 💾 Salvar parcial (13/10/2026, Weslley): grava o que já tem mesmo com dado faltando — o robô põe o card em FALTA DADOS e
  // comenta o que falta. Só placa, carro e ao menos uma peça continuam obrigatórios.
  var parcial = !!(p && p.parcial);
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var cardCampos = false;
  var ctx = vd_contexto_();
  // 23/12/2026: retorno levando peças de outro card (Retorno.gs) — confere a origem antes de criar qualquer coisa
  var plano = null;
  if (p.levar && !p.shortLink && ((p.levar.itens || []).length)) {
    if (vd_tipoNormPedido_((p.novo || {}).tipo) !== 'RETORNO') return { ok: false, faltas: ['As peças de outro card só vão para um pedido de Retorno.'] };
    if (!SG_CHAVE && /^[A-Za-z0-9]{6,24}$/.test(String(p.levar.origem || ''))) sg_travarCard_(String(p.levar.origem));   // ninguém grava na origem no meio
    plano = rt_plano_(p, me, token);
    if (plano.faltas.length) return { ok: false, faltas: plano.faltas.concat(['Nada foi gravado.']) };
    p.obs = String(p.obs || '').trim() + rt_obs_(plano);
  }
  // 23/10/2026 (Weslley: "orçamentos só de mão de obra também devem ter card aberto e o robô deve encaminhá-los para ENCERRADO";
  // DTA9330, GHH1I54, FYS4A72): a Rotina abre o card de orçamento autorizado sem peça de TROCA nem FO direto em ENCERRADO.
  // Só com rotina + diretoria + card novo + chave (TESTE sempre; principal com VD_SO_MO=SIM). Fora disso o pedido é ignorado
  // e vale a recusa de sempre ("Adicione pelo menos uma peça").
  var soMO = !!p.soMaoDeObra && !!p.rotina && !p.shortLink && vdf_ehAutorizador_(me) && vdf_soMaoDeObraLigada_();
  var d = {
    modelo: String(p.dados.modelo || '').trim().toUpperCase(),
    ano: String(p.dados.ano || '').trim(),
    motor: String(p.dados.motor || '').trim().toUpperCase(),
    chassi: vd_normChassi_(p.dados.chassi),
    placa: vd_normPlaca_(p.dados.placa)
  };
  // placa estrangeira confirmada no formulário (13/10/2026): "ABCD123 (PY)" — só quando o formato bate com o país
  var paisP = String(p.dados.pais || '').toUpperCase();
  if ((paisP === 'PY' || paisP === 'AR') && vd_placaEstrangeira_(d.placa) === paisP) d.pais = paisP;
  // 19/10/2026: texto com acento quebrado (UTF-8 lido como cp1252) vem consertado; card aberto pela Rotina não leva serviço como peça
  (p.pecas || []).forEach(function (x) { if (x) { x.descricao = vd_consertarAcentos_(x.descricao); x.marca = vd_consertarAcentos_(x.marca); } });
  // 19/10/2026 (Weslley: "ajuste a skill e a rotina pra isso, dado que o robô já faz"): card aberto pela Rotina leva as peças
  // da MESMA base de orçamentos que o robô usa (Cilia/HDI, só TROCA, sem serviço) — a lista que a Rotina mandou só vale quando
  // a placa não está na base (SOMA, orçamento manual). O fornecedor/previsão das FO que a Rotina leu no portal continuam.
  if (p.rotina && !p.shortLink) {
    var daBase = null;
    try { daBase = vdf_pecasDaBase_(p.dados && p.dados.placa, (p.novo || {}).sinistro); } catch (eB) { console.log('rotina/base: ' + eB); }
    // só mão de obra com peça de troca/fornecimento na base de orçamentos da placa: não é só M.O. — recusa explicando
    if (soMO && daBase && ((daBase.oficina || []).length || (daBase.fo || []).length)) {
      return { ok: false, faltas: ['Placa ' + vd_normPlaca_(p.dados && p.dados.placa) + ': não é só mão de obra — o orçamento dela na base do robô (' + daBase.rot + ') tem ' +
        (daBase.oficina || []).length + ' peça(s) de troca da oficina e ' + (daBase.fo || []).length + ' de fornecimento. Abra o card normal (sem soMaoDeObra) ou confira se é outro sinistro.'] };
    }
    if (daBase) {
      // 21/10/2026 (FPY5D56, QCJ1I71): o pneu da base vem sem categoria/marca e a API recusava ("falta categoria") mesmo com a
      // Rotina mandando 1ª LINHA — agora a categoria/marca que a Rotina manda para o pneu da mesma medida é aproveitada.
      var enviadas = (p.pecas || []).filter(function (x) { return x && x.pneu; }), medidaN = function (x) { return String((x && x.medida) || '').replace(/\s+/g, '').toUpperCase(); };
      p.pecas = (daBase.oficina || []).map(function (x) {
        if (!x || !x.pneu || x.categoria || x.marca) return x;
        var r = enviadas.filter(function (e) { return medidaN(e) === medidaN(x) && (e.categoria || e.marca); })[0] || (enviadas.length === 1 && (enviadas[0].categoria || enviadas[0].marca) ? enviadas[0] : null);
        return r ? Object.assign({}, x, { categoria: r.categoria || '', marca: r.marca || '' }) : x;
      });
      var foRot = ((p.orcamento || {}).fo || []), chFo = function (x) { return String((x && x.codigo) || '').toUpperCase().replace(/[^A-Z0-9]/g, '') || vd_semAcento_(String((x && x.descricao) || '')).toUpperCase(); };
      var porCod = {}; foRot.forEach(function (x) { if (x) porCod[chFo(x)] = x; });
      p.orcamento = Object.assign({}, p.orcamento || {}, { origem: (p.orcamento || {}).origem || daBase.origem,
        fo: daBase.fo.map(function (x) { var r = porCod[chFo(x)]; return r ? Object.assign({}, x, { fornecedor: r.fornecedor || '', previsao: r.previsao || '', entregue: r.entregue }) : x; }) });
      p.baseOrcamento = daBase.rot;
    }
  }
  if (p.rotina && !p.shortLink) p.pecas = (p.pecas || []).filter(function (x) { return !x || x.pneu || !vd_ehServico_(vd_semAcento_(String(x.descricao || '')).toUpperCase()); });
  // 19/10/2026: a Rotina só abre peça de TROCA. Com o campo operacao (do Cilia: "T", "R&I", "R", "P", "T P"…), linha sem T
  // (só remover/instalar, reparar ou pintar) não é compra e não entra.
  if (p.rotina && !p.shortLink) p.pecas = (p.pecas || []).filter(function (x) { return !x || x.operacao == null || /(^|\s)T(ROCA)?(\s|$)/.test(String(x.operacao).toUpperCase().replace(/R&I/g, ' ')); });
  try { p.pecas = vd_juntarMesmoCodigo_(p.pecas || []); } catch (eJ) { console.log('mesmo código: ' + eJ); }   // 24/11/2026 (SEB5A18)
  var pecas = (p.pecas || []).map(function (x) {
    // 17/10/2026: pneu que chegou como peça comum sem código ("PNEU HIFLY 195/55R15 …") vira pneu (BDD2J09)
    var dP = String(x.descricao || '').trim().toUpperCase(), mP = !x.pneu && /^PNEUS?\b/.test(dP) && !/\d{4}/.test(String(x.codigo || '').replace(/[^A-Z0-9]/gi, '')) && dP.match(/\d{3}\s*\/\s*\d{2}\s*Z?R?\s*\d{2}/);
    if (mP) x = Object.assign({}, x, { pneu: true, medida: mP[0], marca: dP.replace(/^PNEUS?\b/, '').replace(mP[0], ' ').replace(/\s+/g, ' ').trim(), categoria: x.categoria || '' });
    // 31/12/2026 (revisão, ZZT9A15): quem chama a API com categoria E marca (Rotina, integração) perdia a marca sem aviso — a
    // linha do pneu só tem um campo e a categoria vencia. Marca de verdade (não "IMPORT", "QUALQUER"…) vale mais: fica a marca.
    if (x.pneu && x.categoria && String(x.marca || '').trim() && !vd_marcaGenerica_(x.marca)) x = Object.assign({}, x, { categoria: '' });
    return x.pneu
      ? { pneu: true, medida: String(x.medida || '').trim().toUpperCase().replace(/\s+/g, ''), categoria: x.categoria || '', marca: String(x.marca || '').trim().toUpperCase(), qtd: x.qtd || '', descricaoOrc: x.descricaoOrc || '' }
      : vd_ehAcessorio_(x.codigo)
      ? { pneu: false, codigo: '', acessorio: true, descricao: String(x.descricao || '').trim().toUpperCase(), tipos: (x.tipos || []).slice(0, 3), qtd: x.qtd || '' }
      : { pneu: false, codigo: String(x.codigo || '').trim().toUpperCase(), descricao: String(x.descricao || '').trim().toUpperCase(), tipos: (x.tipos || []).slice(0, 3), qtd: x.qtd || '' };
  });
  var n = p.novo || {};
  // peça de orçamento complementar (só peça da seguradora): marca "COMPLEMENTO dd/mm"
  (p.pecas || []).forEach(function (x, i) {
    if (x.complemento && !x.particular) { pecas[i].complemento = true; pecas[i].compData = String(x.compData || '').match(/^\d{1,2}\/\d{1,2}$/) ? x.compData : cp_hoje_(); }
    // "não comprar" (05/10/2026): peça do orçamento que a oficina não vai comprar — fica só de registro no card
    // 🚫 não comprar e ➕ complemento não convivem: marcar complemento é pedir a compra (QPG1B84, 06/10/2026)
    if (x.naoComprar && !(x.complemento && !x.particular)) { pecas[i].naoComprar = true; pecas[i].naoMotivo = String(x.naoMotivo || '').replace(/\s*\n\s*/g, ' ').trim().slice(0, 80); }
    // valor líquido da peça no orçamento (lido do PDF ou digitado): informativo, livre para editar, não trava (05/10/2026)
    pecas[i].valorOrc = vd_valorOrcTxt_(x.valorOrc);
    // observação do consultor sobre a peça (06/10/2026): vai na linha da peça ("| OBS: …") e aparece para o comprador
    pecas[i].obs = String(x.obs || '').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '/').trim().slice(0, 120);
    // 22/10/2026 (Weslley): foto da peça (📷 no pedido) — só vale a foto que vai junto nesta gravação (está em fileIds)
    if (!pecas[i].pneu && (x.fotoIds || []).some(function (fid) { return (p.fileIds || []).indexOf(fid) >= 0; })) pecas[i].foto = true;
  });
  // peça particular dentro do pedido de seguradora: guarda quem lançou (é quem autoriza)
  if (vd_tipoNormPedido_(n.tipo) !== 'PARTICULAR') {
    (p.pecas || []).forEach(function (x, i) {
      if (!x.particular) return;
      pecas[i].particular = true;
      // quem lançou a peça particular é quem autoriza: fora da diretoria, sempre a própria pessoa
      pecas[i].partPor = String((vdf_ehAutorizador_(me) && x.partPor) || me.username || '').toLowerCase().replace(/[^\w.\-]/g, '');
    });
    // na descrição: primeiro as peças da seguradora, depois as particulares
    pecas = pecas.filter(function (x) { return !x.particular; }).concat(pecas.filter(function (x) { return x.particular; }));
  }
  var orc = p.orcamento || null;
  var fo = orc && orc.fo ? orc.fo : [];
  /* 08/10/2026 (Weslley, regra fixa): card CSS (ZACARIAS no título / nome do carro) -> toda peça da seguradora é FO:
   * sai da lista da oficina e entra no checklist FORNECIMENTO (fornecedor ZACARIAS). Peça particular continua na oficina. */
  var ehRetorno = vd_tipoNormPedido_(n.tipo) === 'RETORNO';   // 23/12/2026 (Weslley): retorno é sempre a oficina que paga — não vira FO
  var nomeCss = ehRetorno ? '' : vd_nomeCss_(n.carro);   // 12/11/2026: lista de concessionárias, não só ZACARIAS
  var cssCard = !!nomeCss;
  if (cssCard) {
    var paraFo = [];
    pecas = pecas.filter(function (x) { if (x.particular || x.naoComprar) return true; paraFo.push(vd_pecaParaFo_(x, nomeCss)); return false; });
    if (paraFo.length) { fo = fo.concat(paraFo); orc = orc || { origem: 'CSS' }; }
    if (p.complemento && (p.complemento.oficina || []).length) { var cc = vd_orcCss_(p.complemento, nomeCss); p.complemento = { origem: p.complemento.origem, oficina: [], fo: cc.fo }; }
  }
  var tipo = vd_tipoNormPedido_(n.tipo) || 'SEGURADORA';
  if (tipo === 'SEGURADORA' && vd_pagadorParticular_(n.seguradora)) tipo = 'PARTICULAR';   // PILKINGTON/CARGLASS/AUTOGLASS/MAXPAR = particular (10/11/2026)
  var particular = tipo === 'PARTICULAR', semSeguradora = vd_semSeguradora_(tipo);   // RETORNO também dispensa orçamento (09/10/2026)
  // 29/12/2026 (TBR8I78): card aberto pela Rotina — a marca do pneu veio do orçamento, a casa ainda não confirmou
  if (p.rotina && !p.shortLink && vdf_ehAutorizador_(me)) pecas = pecas.map(function (x) { return vd_pneuAConfirmar_(x, semSeguradora); });
  var extra = {
    tipo: tipo,
    cor: String(n.cor || '').trim().toUpperCase(),
    seguradora: vd_rotuloSeguradora_(tipo, String(n.seguradora || '').trim().toUpperCase()),
    sinistro: String(n.sinistro || '').trim(),
    fo: fo,
    origemOrc: orc && orc.origem ? orc.origem : '',
    soMaoDeObra: soMO
  };
  var obs = String(p.obs || '').replace(/\s*\n\s*/g, ' ').trim();
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  // card existente: descobre coluna e peças que já existiam
  var card = null, lista = '', posCot = false, baseSigs = null, baseTodas = null;
  var naoAntes = {}, pecasAntes = null;   // 21/10/2026: como o pedido estava antes desta gravação (para dizer o que mudou e quem mudou)
  if (p.shortLink) {
    // 26/10/2026 (velocidade): o card vem UMA vez com checklists e anexos — as conferências abaixo (peça travada, FORNECIMENTO
    // no checklist, orçamento anexado, anexo repetido, link 💰) reaproveitam esta leitura em vez de pedir o card de novo
    card = vdf_comCompleta_(vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,fileName,bytes,date,isUpload,url', customFieldItems: 'true' } }));
    if (!extra.origemOrc) {
      try { var mOrc = vd_limpar_(card.desc || '').match(/OR[ÇC]AMENTO IMPORTADO \(([^)]*)\)/i); if (mOrc) extra.origemOrc = mOrc[1]; } catch (e) {}
    }
    try {
      var anAntes = vd_analisar_(card.desc, card.name); pecasAntes = {};
      (anAntes.pecas || []).forEach(function (x) { pecasAntes[vd_chavePeca_(x)] = x; });
      (anAntes.naoComprar || []).forEach(function (x) { naoAntes[vd_chavePeca_(x)] = 1; pecasAntes[vd_chavePeca_(x)] = x; });
    } catch (e) { pecasAntes = null; }
    if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro — não pode ser usado como pedido. Clique em "Fazer pedido novo em vez disso".'] };
    // CSS pelo título do card (quando o nome do carro não trouxe ZACARIAS): mesma conversão para FO
    if (!cssCard && !ehRetorno && vd_cardCss_(card.name)) {
      cssCard = true; nomeCss = vd_nomeCss_(card.name);
      var paraFo2 = [];
      pecas = pecas.filter(function (x) { if (x.particular || x.naoComprar) return true; paraFo2.push(vd_pecaParaFo_(x, nomeCss)); return false; });
      if (paraFo2.length) { fo = fo.concat(paraFo2); extra.fo = fo; orc = orc || { origem: 'CSS' }; }
      if (p.complemento && (p.complemento.oficina || []).length) { var cc2 = vd_orcCss_(p.complemento, nomeCss); p.complemento = { origem: p.complemento.origem, oficina: [], fo: cc2.fo }; }
    }
    /* 23/12/2026 (revisão do formulário): a tela manda a lista INTEIRA de peças. Peça que outra pessoa (ou o robô) incluiu depois que
     * a tela abriu não está nela e era apagada com "ok". p.basePecas = o que a tela tinha ao abrir (tela antiga não manda: como antes). */
    if (Array.isArray(p.basePecas) && !cssCard) {
      var chN = function (k) { return vdf_limparTexto_(k).trim(); }, conhec = {};
      p.basePecas.forEach(function (k) { conhec[chN(k)] = 1; });
      pecas.concat(fo, (p.complemento && p.complemento.oficina) || [], (p.complemento && p.complemento.fo) || []).forEach(function (x) { if (x) conhec[chN(vd_chavePeca_(x))] = 1; });
      var anB = vd_analisar_(card.desc, card.name);
      var entrou = (anB.pecas || []).concat(anB.naoComprar || []).filter(function (x) { var k = chN(vd_chavePeca_(x)); return k && !conhec[k]; });
      if (entrou.length) return { ok: false, mudouNoCard: true, faltas: ['O pedido mudou no card depois que você abriu esta tela: ' + entrou.map(vd_nomePeca_).join('; ') + '. Se salvasse agora, isso seria apagado — por isso nada foi alterado. Acrescente essa(s) peça(s) aqui com o mesmo código e descrição, ou abra o card de novo e refaça a sua mudança.'] };
    }
    if (p.basePedido && !cssCard) {
      var anP = vd_analisar_(card.desc, card.name), obsP = vd_campo_(anP.div.bloco, 'OBS|OBSERVA[ÇC][ÃA]O');
      var telaP = vdf_basePedido_({ pecas: pecas, dados: { tipo: anP.dados.tipo, modelo: d.modelo, ano: d.ano, motor: d.motor, chassi: d.chassi, cor: extra.cor, seguradora: extra.seguradora, sinistro: extra.sinistro } }, obs);
      pecas.forEach(function (x) { var kP = Object.keys(vdf_basePedido_({ pecas: [x] }).pecas)[0]; if (kP) telaP.pecas[kP].nome = vd_nomePeca_(x); });
      var desf = vdf_desfariaNoCard_(p.basePedido, vdf_basePedido_(anP, obsP), telaP, anP, obsP);
      if (desf.length) return { ok: false, mudouNoCard: true, faltas: ['O pedido mudou no card depois que você abriu esta tela: ' + desf.join('; ') + '. Se salvasse agora, isso seria desfeito — por isso nada foi gravado. Faça aqui a mesma mudança e envie de novo, ou abra o card de novo e refaça a sua.'] };
    }
    lista = vd_api_('/lists/' + card.idList, { query: { fields: 'name' } }).name;
    posCot = vdf_ehPosCotacao_(lista);
    // situação do complementar na seguradora (COMPL:) já gravada no card não se perde quando o pedido é reenviado
    // (09/10/2026; revisão da noite: o bloco estava antes de `card` ser carregado e nunca rodava)
    try {
      var anC = vd_analisar_(card.desc, card.name), mapC = {};
      anC.pecas.forEach(function (o) { mapC[vd_chavePeca_(o)] = o; });
      pecas.forEach(function (x) { var o = mapC[vd_chavePeca_(x)]; if (o && o.compStatus && x.complemento && !x.compStatus) { x.compStatus = o.compStatus; x.compPor = o.compPor; } });
    } catch (e) { console.log('compl: ' + e); }
    // peça já autorizada ou comprada: não muda nem sai do pedido (só a diretoria)
    if (!vdf_ehAutorizador_(me)) {
      try {
        var cTr = card;   // checklists já vieram na leitura inicial (26/10/2026)
        var anTr = vd_analisar_(card.desc, card.name), autsTr = vd_autorizacoesDaDescricao_(card.desc, anTr.pecas);
        var novasSig = pecas.map(function (x) { return vdf_sigTrava_(x); });
        var travaErr = [];
        anTr.pecas.forEach(function (x) {
          var tr = vdf_travaPeca_(x, autsTr, cTr);
          if (tr && novasSig.indexOf(vdf_sigTrava_(x)) < 0) travaErr.push(vd_nomePeca_(x) + ': peça ' + tr.toLowerCase() + ' — não pode ser alterada nem removida (só a diretoria).');
        });
        if (travaErr.length) return { ok: false, faltas: travaErr };
      } catch (e) { console.log('trava de peça: ' + e); return { ok: false, faltas: ['Não consegui conferir as peças travadas agora (Trello lento). Envie de novo em alguns segundos.'] }; }
    }
    // 14/10/2026 (Weslley, NPG5429): peça que passou entre seguradora e particular nesta edição — vai num comentário no card
    // 21/10/2026 (SES8I10): pedido PARTICULAR não entra — nele toda peça é do cliente (vd_analisar_ marca todas) e o formulário
    // manda particular=false, o que gerava "QUEM PAGA MUDOU — voltou para a seguradora" (com @menções) a cada edição.
    try {
      var descTp = card.desc; try { var cmpTp = vd_completa_(card.id); if (cmpTp) descTp = cmpTp; } catch (e) {}   // vitrine -> descrição completa
      var anTp = vd_analisar_(descTp, card.name), velhoP = {};
      if (tipo === 'PARTICULAR' || anTp.dados.tipo === 'PARTICULAR') anTp.pecas = [];
      anTp.pecas.forEach(function (x) { velhoP[vd_chavePeca_(x)] = !!x.particular; });
      pecas.forEach(function (x) {
        var kTp = vd_chavePeca_(x);
        if (!Object.prototype.hasOwnProperty.call(velhoP, kTp) || !!x.particular === velhoP[kTp]) return;
        (x.particular ? trocasPart.paraPart : trocasPart.paraSeg).push({ nome: vd_nomePeca_(x), por: x.partPor || '' });
      });
    } catch (e) { console.log('troca seguradora/particular: ' + e); }
    // fora da diretoria: não muda o tipo do pedido nem passa peça de seguradora para particular (e vice-versa)
    if (!vdf_ehAutorizador_(me)) {
      var anOr = vd_analisar_(card.desc, card.name), cardOr = { name: card.name, labels: [] };
      var eraPart = vdf_ehParticular_(cardOr, anOr);
      var tNovo = vd_tipoNormPedido_(n.tipo);
      var tVelho = anOr.dados.tipo || (eraPart ? 'PARTICULAR' : 'SEGURADORA');
      // 23/12/2026 (revisão): trocar a SEGURADORA para CARGLASS/PILKINGTON/AUTOGLASS/MAXPAR também vira particular — a trava olhava
      // só o tipo e o consultor passava a autorizar sozinho. Vale o tipo que o pedido vai ter de fato, antes e depois.
      if ((tNovo || 'SEGURADORA') === 'SEGURADORA' && vd_pagadorParticular_(n.seguradora)) tNovo = 'PARTICULAR';
      if (tVelho === 'SEGURADORA' && vd_pagadorParticular_(anOr.dados.seguradora)) tVelho = 'PARTICULAR';
      if (anOr.pecas.length && tNovo && tVelho !== tNovo)
        return { ok: false, faltas: ['Só a diretoria muda o tipo do pedido (seguradora / particular / retorno).' + (vd_pagadorParticular_(n.seguradora) && vd_tipoNormPedido_(n.tipo) !== 'PARTICULAR' ? ' ' + vd_pagadorParticular_(n.seguradora) + ' é pedido particular.' : '')] };
      var orPor = {};
      anOr.pecas.forEach(function (x) { orPor[vd_chavePeca_(x)] = x; });
      // 30/10/2026 (UCN8F48, Jeziel): em pedido PARTICULAR toda peça é do cliente (vd_analisar_ marca todas particular) e o
      // formulário manda particular=false — a trava acusava "só a diretoria passa a peça" em TODAS as peças e o consultor não
      // conseguia editar. A troca por peça só vale em pedido de seguradora (mesma exceção do comentário QUEM PAGA MUDOU, 21/10).
      var pedidoPart = tVelho === 'PARTICULAR' || tNovo === 'PARTICULAR' || eraPart;
      var trocou = [];
      pecas.forEach(function (x) {
        var o = orPor[vd_chavePeca_(x)];
        if (!o) return;
        if (!pedidoPart && !!o.particular !== !!x.particular) trocou.push(vd_nomePeca_(x));
        if (o.partPor) x.partPor = o.partPor;
      });
      if (trocou.length) return { ok: false, faltas: trocou.map(function (t) { return t + ': só a diretoria passa a peça entre seguradora e particular.'; }) };
    }
    if (posCot) baseSigs = vd_analisar_(card.desc, card.name).pecas.map(function (x) { return x.sig; });
    if (posCot) baseTodas = vd_linhasConsultor_(vd_dividir_(card.desc).bloco).map(vd_sigItem_);
    // orçamento novo trocou o código de peça que já existia (05/10/2026): não é peça nova — a base acompanha o código novo
    var trocas = ((p.complemento && p.complemento.atualizar) || []).filter(function (u) { return u && u.codigo && u.codigoAntigo; });
    if (posCot && trocas.length) {
      var troca = function (sig) { trocas.forEach(function (u) { sig = sig.replace(new RegExp('(^|[^A-Z0-9])' + vd_semAcento_(u.codigoAntigo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Z0-9])'), '$1' + vd_semAcento_(u.codigo)); }); return sig; };
      baseSigs = baseSigs.map(troca); baseTodas = baseTodas.map(troca);
    }
    /* 26/10/2026 (Weslley, PYU9B65): card de seguradora só com peça particular convertido em PARTICULAR pela diretoria — a marca
     * "| PARTICULAR @quem" sai das linhas (o card todo é do cliente); não é peça nova, o card fica onde está */
    if (posCot && tipo === 'PARTICULAR') {
      var semMarcaPart = function (sig) { return String(sig || '').replace(/\|\s*PARTICULAR(?:\s+@[^|]*)?(?=\||$)/gi, ''); };
      baseSigs = baseSigs.map(semMarcaPart); baseTodas = baseTodas.map(semMarcaPart);
    }
  }

  var comp = card && p.complemento ? p.complemento : null;
  var compFo = comp ? (comp.fo || []) : [];
  // card que já tem FORNECIMENTO no checklist pode ficar sem peça da oficina (só FO -> robô leva a FALTA CHEGAR)
  var temFoNoCard = false;
  if (card && !pecas.length && !fo.length && !compFo.length) {
    try { temFoNoCard = /^FORNECIMENTO/i.test(vd_limpar_(vd_dividir_(card.desc).bloco).split('\n').filter(function (l) { return /^FORNECIMENTO\b/i.test(l.trim()); }).join('\n')); } catch (e) {}
    // card do fluxo antigo (descrição fora do padrão): vale o checklist FORNECIMENTO/PAGAS com itens (13/10/2026, UIC5G94)
    if (!temFoNoCard) {
      try { temFoNoCard = (card.checklists || []).some(function (k) { return /^(FORNECIMENTO|PAGAS)/i.test(String(k.name || '').trim()) && (k.checkItems || []).length; }); } catch (e) {}
    }
  }
  // 23/10/2026: card só de mão de obra (marca no bloco PEÇAS) continua sem peça quando é editado (unidade, ordem, obs…)
  var temMoNoCard = false;
  if (card && !pecas.length && !fo.length && !compFo.length) { try { temMoNoCard = vd_soMaoDeObra_(card.desc); } catch (e) {} }
  // 01/12/2026 (UBJ9J41): card só de mão de obra importado pelo robô ANTES da marca (linha "nenhuma peça…", orçamento 📄 ORÇ
  // anexado, sem fornecimento declarado nem item de checklist) também é editável (seguradora, ordem, unidade…) — e ganha a marca
  if (card && !temMoNoCard && !temFoNoCard && !pecas.length && !fo.length && !compFo.length) {
    try {
      temMoNoCard = vd_linhasPecas_(vd_dividir_(card.desc).bloco).semOficina && !vd_foDeclarado_(card.desc) && vd_temOrcAnexo_(card.attachments || []) &&
        !(card.checklists || []).some(function (k) { return (k.checkItems || []).length; });
    } catch (e) { temMoNoCard = false; }
  }
  if (temMoNoCard) extra.soMaoDeObra = true;
  if (soMO) {
    var faltasMO = [];
    if (pecas.length || fo.length) faltasMO.push('Orçamento marcado como só mão de obra, mas veio ' + (pecas.length ? pecas.length + ' peça(s) da oficina (' + pecas.slice(0, 4).map(vd_nomePeca_).join('; ') + ')' : '') +
      (pecas.length && fo.length ? ' e ' : '') + (fo.length ? fo.length + ' peça(s) de fornecimento' : '') + ' — abra o card normal (sem soMaoDeObra).');
    if (!(orc && orc.origem)) faltasMO.push('Orçamento só de mão de obra: informe orcamento.origem (Cilia, HDI, Websoma…) — é o registro do orçamento autorizado no card.');
    if (!ctx.listas[RC.LISTA_FIM]) faltasMO.push('Quadro sem a coluna ' + RC.LISTA_FIM + '.');
    if (faltasMO.length) return { ok: false, faltas: faltasMO };
  }
  if (!pecas.length && !fo.length && !compFo.length && !temFoNoCard && !soMO && !temMoNoCard && !parcial) return { ok: false, faltas: ['Adicione pelo menos uma peça (ou importe um orçamento com peças da seguradora). Se a peça não vai ser comprada, marque 🚫 Não comprar em vez de remover.'] };
  var temOrcNoCard = !!(card && vd_analisar_(card.desc, card.name).doOrcamento);
  if (card && !temOrcNoCard) { try { temOrcNoCard = vd_temOrcAnexo_(card.attachments || []); } catch (e) {} }
  var soAcrescentaParticular = !!card && (p.pecas || []).some(function (x) { return x.particular; });
  if (!parcial && !semSeguradora && !posCot && !(orc && orc.origem) && !temOrcNoCard && !soAcrescentaParticular && !comp) {
    return { ok: false, faltas: ['Pedido de seguradora: anexe o orçamento autorizado (PDF do Cilia, HDI ou Websoma) na seção Documento — o formulário importa as peças dele. Se for cliente particular ou retorno (oficina paga), marque isso no tipo do pedido.'] };
  }
  // card existente: mantém as linhas de FORNECIMENTO que já estavam no bloco
  if (card) extra.foLinhas = vd_dividir_(card.desc).bloco.split('\n').filter(function (l) { return /^FORNECIMENTO\b/i.test(vd_limpar_(l).trim()); });
  // orçamento complementar: peças novas da seguradora -> checklist FORNECIMENTO COMPLEMENTO (antes de montar o bloco, para a contagem)
  var nFoComp = 0, falhasFo = [];
  if (compFo.length) {
    try {
      try { nFoComp = vdf_checklistFornecimento_(card.id, compFo, token, CP.FO); }
      catch (eF) { console.log('FO complemento/itens: ' + eF); nFoComp = eF.incluidas || 0; var foraF = eF.naoFoi || compFo; falhasFo = falhasFo.concat(foraF.map(vdf_nomeFo_)); compFo = compFo.filter(function (x) { return foraF.indexOf(x) < 0; }); }
      try { vdf_registrarTrocasFo_(card, token, 'orçamento ' + (extra.origemOrc || ''), me.username); } catch (e) {}
      var totFoC = cp_contarChecklist_(card.id, CP.FO, token);
      extra.foLinhas = (extra.foLinhas || []).filter(function (l) { return !/^FORNECIMENTO COMPLEMENTO/i.test(vd_limpar_(l).trim()); });
      if (totFoC) extra.foLinhas.push(cp_linhaFo_(totFoC));
    } catch (e) { console.log('FO complemento: ' + e); }
  }
  // 22/10/2026: peça que já tinha foto (| FOTO) continua com a marca quando o pedido é reenviado
  if (pecasAntes) pecas.forEach(function (x) { var o = pecasAntes[vd_chavePeca_(x)]; if (o && o.foto && !x.pneu) x.foto = true; });
  // 16/11/2026: nota de refaturamento. Quem não manda o campo (tela antiga, Rotina, quadro com a opção desligada) não mexe:
  // vale o que o card já tinha. Só a tela nova (novo.refat = 'SIM'|'NAO') muda a marca.
  var refatAntes = { sim: false, cnpj: '' }, refatMudou = false;
  try { if (typeof anAntes !== 'undefined' && anAntes && anAntes.dados) refatAntes = { sim: !!anAntes.dados.refat, cnpj: anAntes.dados.refatCnpj || '' }; } catch (e) {}
  var refatAgora = refatAntes;
  if (n.refat !== undefined && vdf_refatLigada_()) {
    var simR = /^(SIM|S|1|TRUE)$/i.test(String(n.refat).trim());
    refatAgora = { sim: simR, cnpj: simR ? vd_refatCnpj_(n.refatCnpj) : '' };
    refatMudou = refatAgora.sim !== refatAntes.sim || (refatAgora.sim && refatAgora.cnpj !== refatAntes.cnpj);
  }
  extra.refat = refatAgora.sim ? 'SIM' : ''; extra.refatCnpj = refatAgora.cnpj;
  var bloco = vd_montarBloco_(d, pecas, obs, 'Pedido enviado por ' + me.fullName + ' pelo formulário em ' + agora, extra);
  // 31/12/2026 (ZZT9A16): pneu já comprado (item no PAGAS ou linha COMPRADO: do card) fica fora da regra da marca e, se só a
  // marca mudou, não é peça nova
  var optsAn = posCot ? { base: baseSigs, tipo: tipo } : { tipo: tipo };
  if (card) { optsAn.pagas = vdf_itensPagas_(card); optsAn.descCompras = card.desc; }
  var an = vd_analisar_(bloco, d.placa, optsAn);
  // a base de "peça nova" acompanha a marca nova do pneu comprado (senão a conferência seguinte o contaria como peça nova)
  if (posCot && baseTodas) {
    an.pecas.forEach(function (x) {
      if (!x.pneu || an.novas.indexOf(x) >= 0 || baseTodas.indexOf(x.sig) >= 0) return;
      var sP = vd_sigPneuSemMarca_(x.sig), iP = -1;
      baseTodas.forEach(function (b, j) { if (iP < 0 && vd_sigPneuSemMarca_(b) === sP) iP = j; });
      if (iP >= 0) baseTodas[iP] = x.sig;
    });
  }
  var faltas = an.faltas.slice();
  if (!String(n.carro || '').trim()) faltas.unshift('carro (nome curto para o título)');
  // ROTINA (diretoria): card aberto a partir do Cilia/portal pela Rotina Unity. Peça sem tipo/código é aceita;
  // com peça da oficina o card nasce em FALTA DADOS PARA COTAR para o consultor completar; só FO -> o robô leva a FALTA CHEGAR
  // (desde 03/11/2026 só depois de o card ter o nº da ordem: vd_faltaOrdem_ segura em FALTA DADOS enquanto o campo está vazio).
  var rotina = !!p.rotina && vdf_ehAutorizador_(me) && !p.shortLink;
  var faltasRotina = [];
  // 19/10/2026: limpeza de card que a Rotina abriu (vdf_limparCardRotina) tolera o mesmo que a Rotina tolerou ao abrir
  var limpezaRotina = !!p.limpezaRotina && vdf_ehAutorizador_(me) && !!p.shortLink;
  if (rotina || limpezaRotina) { faltasRotina = faltas.filter(function (f) { return /falta o tipo de pe|falta o c[óo]digo|fora do padr|falta categoria|falta a marca do pneu/i.test(f); }); faltas = faltas.filter(function (f) { return faltasRotina.indexOf(f) < 0; }); }   // 21/10/2026: pneu sem categoria também abre o card (vai para FALTA DADOS) em vez de recusar
  /* 22/10/2026 (Weslley): peça particular (pedido particular, peça 👤 em card de seguradora) e de retorno — onde o código é
   * opcional — precisa do código OU de uma foto da peça (📷 no pedido). Só peça nova ou alterada (peça que já estava no card
   * fica como está). TESTE sempre; principal com a propriedade VD_FOTO_PECA=SIM. */
  if (!rotina && !limpezaRotina && vdf_fotoPecaLigada_()) {
    pecas.forEach(function (x) {
      if (x.pneu || x.naoComprar || x.codigo || x.foto) return;
      if (!(particular || semSeguradora || x.particular)) return;
      if (pecasAntes && pecasAntes[vd_chavePeca_(x)]) return;
      faltas.push(vd_nomePeca_(x) + ': peça ' + (tipo === 'RETORNO' ? 'de retorno' : 'particular') + ' sem código: escreva o código ou anexe uma foto da peça');
    });
  }
  // 23/10/2026 (Weslley: "salvar parcial não deve exigir nada — é só para salvar e terminar depois"): só a placa (card novo precisa de título)
  if (parcial) faltas = faltas.filter(function (f) { return /^placa/i.test(f) && !p.shortLink; });
  /* 12/11/2026 (Weslley, RHZ4D88 — as 3 peças foram incluídas pela conta do Compras e ninguém sabia a pedido de quem): a conta do
   * Compras pode abrir pedido e incluir peça (pedido oral), mas diz QUEM LIBEROU. Vale também no salvar parcial (senão a peça
   * entraria sem o nome). Peça nova = chave que não estava no card; só corrigir/trocar peça (entra uma, sai uma) não pede.
   * Atendente e diretoria: nada muda. O nome vai para o comentário do card e para os eventos — sem @ (não notifica). */
  var liberadoPor = String(p.liberadoPor || '').replace(/[\r\n*_`~@\[\]<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  var inclLib = [], pedeLib = false;
  if (!rotina && !limpezaRotina && vdf_liberadoPorLigada_() && vdf_ehComprador_(me) && !vdf_ehAutorizador_(me)) {
    if (!p.shortLink) inclLib = pecas.filter(function (x) { return !x.naoComprar; });
    else if (pecasAntes) {
      var agoraLib = {};
      pecas.forEach(function (x) { agoraLib[vd_chavePeca_(x)] = 1; });
      inclLib = pecas.filter(function (x) { return !x.naoComprar && !pecasAntes[vd_chavePeca_(x)]; });
      var sairamLib = Object.keys(pecasAntes).filter(function (k) { return !agoraLib[k] && !pecasAntes[k].naoComprar; }).length;
      if (inclLib.length <= sairamLib) inclLib = [];
    }
    pedeLib = inclLib.length > 0 && liberadoPor.replace(/[^A-Za-zÀ-ÿ]/g, '').length < 3;
    if (!inclLib.length) liberadoPor = '';
  } else liberadoPor = '';
  if (pedeLib) faltas.push('Quem liberou o pedido: escreva o nome de quem pediu a peça (atendente, consultor ou diretoria)');
  if (faltas.length) return { ok: false, faltas: faltas, pedeLiberadoPor: pedeLib && faltas.length === 1 };

  var titulo = String(n.carro || '').trim() ? vd_titulo_(d.placa, n.carro, extra.cor, extra.seguradora) : (!p.shortLink ? vd_titulo_(d.placa, '', extra.cor, extra.seguradora) : '');   // 23/10/2026: parcial sem carro → título só com placa (o robô pede o carro)
  var novasPecas = posCot ? an.novas : [];
  /* 07/10/2026 (Weslley): peça alterada em card que já andou — quem editou respondeu que a mudança NÃO exige nova cotação
   * (acerto de texto, código atualizado…): não é peça nova, o card fica onde está e as cotações/autorizações seguem o
   * código novo. p.manterCotacao = [{codigoAntigo, codigo, descricaoAntiga, descricao}] (valores novos da peça). */
  var manter = posCot ? (p.manterCotacao || []).filter(function (m) { return m && (m.codigo || m.descricao); }) : [];
  var mantidas = [];
  if (manter.length) {
    var bateM = function (nv, m) { var kc = cp_norm_(m.codigo), kn = cp_norm_(nv.codigo); return kc.length >= 4 ? kc === kn : (!kn && cp_norm_(m.descricao) === cp_norm_(nv.descricao)); };
    novasPecas = novasPecas.filter(function (nv) { var m = manter.filter(function (x) { return bateM(nv, x); })[0]; if (m) { mantidas.push({ peca: nv, m: m }); return false; } return true; });
    an.novas = novasPecas;
    var trocasM = mantidas.filter(function (x) { return x.m.codigoAntigo && x.peca.codigo && cp_norm_(x.m.codigoAntigo) !== cp_norm_(x.peca.codigo); }).map(function (x) { return { codigoAntigo: x.m.codigoAntigo, codigo: x.peca.codigo }; });
    if (trocasM.length) trocas = (typeof trocas !== 'undefined' && trocas ? trocas : []).concat(trocasM);
  }
  // card NOVO com placa que já tem card aberto no quadro: só cria com confirmação explícita (criarMesmoAssim)
  if (!p.shortLink && !p.criarMesmoAssim) {
    var jaTem = [];
    try { jaTem = vdf_buscarPlaca(token, d.placa, d.chassi).filter(function (c) { return !c.arquivado; }); }
    catch (e) { console.log('card novo/conferir placa: ' + e); return { ok: false, faltas: ['Não consegui conferir no Trello se esta placa já tem card aberto. Nada foi criado — envie de novo em alguns segundos.'] }; }   // 23/12/2026: falha virava card repetido
    if (jaTem.length) {
      // 31/12/2026: a recusa diz se o card que já existe é deste mesmo serviço (sinistro / nº da O.S.) ou de outro; QUANDO recusa não muda
      // pedido de vidro (PARTICULAR com CARGLASS/PILKINGTON/AUTOGLASS/MAXPAR no lugar da seguradora) não entra na regra "por O.S.": fica a dúvida
      var refS = { sinistro: extra.sinistro, ordem: p.dados && p.dados.ordem, particular: particular && !vd_pagadorParticular_(n.seguradora) && !vd_pagadorParticular_(extra.seguradora) };
      jaTem.forEach(function (c) { try { c.mesmoServico = vdf_mesmoServico_(c, refS); } catch (e) { c.mesmoServico = null; } });
      // 31/12/2026 (Weslley: particular é um card por O.S.): todos os cards da placa são particulares de OUTRA O.S. → não é duplicado,
      // o card novo nasce sem a confirmação. Qualquer card em dúvida (sem nº da ordem, seguradora…) mantém a recusa de sempre.
      var soOutraOs = false; try { soOutraOs = particular && jaTem.every(function (c) { return c.particular && vdf_classeServico_(c, refS) === 'ORDEM_DIF'; }); } catch (e) { soOutraOs = false; }
      if (soOutraOs) jaTem = [];
    }
    if (jaTem.length) {
      var rotD = function (c) { return c.nome + ' (' + c.lista + (c.porChassi ? ', mesmo chassi' : '') + ')'; };
      var mesmos = jaTem.filter(function (c) { return c.mesmoServico === true; }), outros = jaTem.filter(function (c) { return c.mesmoServico === false; }), duv = jaTem.filter(function (c) { return c.mesmoServico === null; });
      var fD = [];
      if (mesmos.length) fD.push('Já existe card deste mesmo ' + (String(extra.sinistro || '').replace(/\D/g, '').length >= 5 ? 'sinistro' : 'serviço (mesmo nº da O.S.)') + ': ' + mesmos.map(rotD).join('; ') + '. Atualize aquele card.');
      if (outros.length && !mesmos.length) fD.push('Já existe card desta placa, mas é de outro serviço (' + outros.map(function (c) { return vdf_outroServicoTxt_(c); }).filter(function (t, i, a) { return a.indexOf(t) === i; }).join('; ') + '): ' + outros.map(rotD).join('; ') + '. Para abrir o card ' + (String(extra.sinistro || '').replace(/\D/g, '').length >= 5 ? 'deste sinistro' : 'desta O.S.') + ', confirme criar outro card.');
      if (duv.length && !mesmos.length) fD.push('Já existe card aberto com esta placa/chassi: ' + duv.map(rotD).join('; ') + '. Atualize esse card ou confirme que quer criar outro.');
      return { ok: false, duplicado: jaTem, placa: d.placa, faltas: fD };
    }
  }

  // 07/12/2026 (Weslley, APZ6563): chassi digitado diferente do que o orçamento/documento anexado traz — antes o robô devolvia o
  // card a FALTA DADOS sem saída quando o errado era o anexo. Agora o formulário pergunta; confirmado (p.chassiConfirmado), o
  // chassi fica valendo (VD_CHOK_<card>), o card registra quem confirmou e o robô não barra mais. Desligar: VD_CHASSI_CONF=NAO.
  var chConf = null;
  if (card && d.chassi && vd_chassiValido_(d.chassi, d.ano) && vd_prop_('VD_CHASSI_CONF', 'SIM') !== 'NAO' && !vd_chassiConfirmado_(card.id, d.chassi)) {
    var chAnx = [];
    try { chAnx = vd_chassisAnexosLidos_(card.attachments || [], d.placa); } catch (e) { chAnx = []; }
    if (chAnx.length && !chAnx.some(function (c) { return c.v === d.chassi; })) {
      if (!p.chassiConfirmado) return { ok: false, chassiDiverge: { digitado: d.chassi, anexos: chAnx }, faltas: ['Chassi diferente do anexo: você digitou ' + d.chassi + ' e ' + chAnx.map(function (c) { return '«' + c.anexo + '» traz ' + c.v; }).join('; ') + '. Confira no documento do carro e confirme o chassi certo.'] };
      chConf = chAnx;
      // já guarda a confirmação: a conferência do próprio salvar (mais abaixo) não pode devolver o card por este chassi
      try { PropertiesService.getScriptProperties().setProperty('VD_CHOK_' + card.id, d.chassi); } catch (e) { console.log('chassi confirmado/guardar: ' + e); }
    }
  }

  if (card) {
    var div = vd_dividir_(card.desc);
    var resto = div.temMarcador ? div.resto
      : VD.MARCADOR + (String(card.desc || '').trim() ? '\n_(texto que estava no card antes do formulário)_\n' + card.desc : '');
    if (typeof trocas !== 'undefined' && trocas.length) { try { resto = cp_trocarCodigos_(resto, trocas); } catch (e) {} }   // cotações/autorizações seguem o código novo
    // peça sem código mantida com descrição nova: as linhas de cotação/autorização seguem a descrição nova
    mantidas.forEach(function (x) { if (!x.peca.codigo && x.m.descricaoAntiga && x.m.descricao) resto = resto.split(String(x.m.descricaoAntiga).toUpperCase()).join(String(x.m.descricao).toUpperCase()); });
    vd_backup_(card, 'editado pelo formulário por ' + me.username);
    var upd = { desc: bloco + '\n\n' + resto };
    if (titulo && titulo !== card.name) upd.name = titulo;
    vd_gravarDesc_(card.id, upd.desc, token, upd.name ? { name: upd.name } : null);
    if (upd.name) card.name = upd.name;
  } else {
    // só mão de obra (23/10/2026): nasce em ENCERRADO — criar não é mover, a trava de colunas (st_executar_) não julga
    var semOrdem = !String((p.dados || {}).ordem || '').replace(/\D/g, '');   // 03/11/2026: card da rotina sem nº da ordem nasce em FALTA DADOS (vd_faltaOrdem_ seguraria no ciclo seguinte)
    var corpo = { idList: soMO ? ctx.listas[RC.LISTA_FIM] : (ctx.listas[rotina && (pecas.length || semOrdem) ? VD.LISTA_FALTA : VD.LISTA_COTACAO] || ctx.listas[VD.LISTA_COTACAO]), name: titulo, desc: bloco + '\n\n' + VD.MARCADOR, pos: 'top' };
    card = vd_api_('/cards', { method: 'post', payload: corpo }, token);
    try { PropertiesService.getScriptProperties().setProperty('VD_DUP_' + card.id, '1'); } catch (e) {}   // 23/10/2026: duplicidade já conferida pelo formulário (vd_avisoDuplicado_ não repete)
    vd_fixarTopo_(corpo.idList, token);   // card fixo "NOVO PEDIDO" continua em primeiro (07/10/2026)
    if (soMO) {
      try {
        var avisoMO = String(p.aviso || '').trim();
        vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🤖 **Card aberto pela Rotina Unity** — orçamento só de mão de obra (sem peça de troca nem fornecimento)' +
          (extra.origemOrc ? ', ' + extra.origemOrc : '') + ': vai direto para **' + RC.LISTA_FIM + '** para registro e faturamento.' + (avisoMO ? '\n' + avisoMO : '') } }, token);
      } catch (e) {}
    } else if (rotina) {
      try { PropertiesService.getScriptProperties().setProperty('VD_ROTINA_' + card.id, '1'); } catch (e) {}   // 03/11/2026: o aviso ⚠️ FALTA DADOS deste card não menciona o criador (é o usuário da rotina)
      try {
        var avisoR = String(p.aviso || '').trim();
        // 06/11/2026 (RED2H92: Cascavel não viu o card da rotina e abriu outro à mão): menciona a equipe da unidade, se houver
        var eqR = vdf_avisarCasa_(card, n.unidade);   // 23/12/2026: o campo Unidade só é gravado mais abaixo — lido do card, vinha vazio e ninguém era marcado
        var mencR = eqR.length ? eqR.map(function (u) { return '@' + u; }).join(' ') + ' ' : '';
        vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: mencR + '🤖 **Card aberto pela Rotina Unity** a partir de ' + (extra.origemOrc || 'portal/Cilia') + ' — a equipe ainda não tinha feito o pedido.' +
          (pecas.length ? '\nPeças da oficina sem tipo/código: complete pelo ✏️ **EDITAR/INCLUIR PEÇA** — o card sai de FALTA DADOS sozinho.' : '\nSó fornecimento da seguradora: ver checklist FORNECIMENTO.') +
          (semOrdem ? '\nSem nº da ordem (Databox): abra a O.S. e informe o nº pelo ✏️ **EDITAR** — o card fica em FALTA DADOS até isso.' : '') +
          (faltasRotina.length ? '\n' + faltasRotina.slice(0, 8).map(function (f) { return '- ' + f; }).join('\n') : '') + (avisoR ? '\n' + avisoR : '') } }, token);
      } catch (e) {}
    }
    try { vd_gravarDesc_(card.id, corpo.desc, token); } catch (e) { try { tr_guardar_(card.id, corpo.desc); } catch (e2) {} }
    try { vd_anexarLink_(card, 'EDITAR', ctx.urlForm, token); } catch (e) {}
  }
  // nº da ordem (Databox) e unidade: campo personalizado + etiqueta, no pedido novo e na edição
  try { if (vdf_gravarOrdem_(card.id, p.dados.ordem, card)) cardCampos = true; } catch (e) { console.log('ordem: ' + e); }
  try { if (vdf_gravarUnidade_(card, n.unidade)) cardCampos = true; } catch (e) { console.log('unidade: ' + e); }
  if (cardCampos) { try { cf_sincronizar_(card.id); } catch (e) {} }
  vdf_linkComprador_(card, ctx, token, card.attachments || (p.shortLink ? null : []));   // anexos da leitura inicial; card novo ainda não tem o link 💰

  var nFo = 0;
  try { nFo = vdf_checklistFornecimento_(card.id, fo, token); }
  catch (e) { console.log('FO do pedido: ' + e); nFo = e.incluidas || 0; falhasFo = falhasFo.concat((e.naoFoi || fo).map(vdf_nomeFo_)); }
  try { vdf_registrarTrocasFo_(card, token, 'orçamento ' + (extra.origemOrc || ''), me.username); } catch (e) {}   // 27/10/2026: código trocado no FO fica registrado
  var nPagas = 0;
  // compra só pela aba Compra (vdf_salvarCompra: permissão, etiqueta, autorização); o pedido não grava compra
  var compras = [];
  if (compras.length) {
    try { nPagas = vd_checklistPagas_(card.id, compras, token); } catch (e) {}
    // registra a compra na descrição, abaixo da linha de cotação
    try {
      var cAtual = vdf_comCompleta_(vd_api_('/cards/' + card.id, { query: { fields: 'desc' } }));
      var dv = vd_dividir_(cAtual.desc);
      var linhas = compras.map(function (c) {
        return 'COMPRADO: ' + String(c.fornecedor).trim().toUpperCase() + ' - ' + (c.codigo ? String(c.codigo).replace(/\s+/g, '').toUpperCase() + ' ' : '') + String(c.descricao || '').trim().toUpperCase() +
          (c.valor ? ' - R$ ' + String(c.valor).trim() : '') + (c.previsao ? ' - ' + vd_dataCurta_(c.previsao) : '') + ' _(' + me.username + ' ' + agora + ')_';
      }).filter(function (l) { return (cAtual.desc || '').indexOf(l.split(' _(')[0]) < 0; });
      if (linhas.length) {
        var lr = String(dv.resto || VD.MARCADOR).split('\n');
        lr.splice(1, 0, linhas.join('\n'));
        vd_gravarDesc_(card.id, dv.bloco + '\n\n' + lr.join('\n'), token);
      }
    } catch (e) {}
  }

  var anexados = 0, capaOk = false, repetidos = [], idsSubidos = [], idsLidos = [];
  // anexos que já estão no card (mesmo nome e tamanho) não sobem de novo
  var jaNoCard = [];
  if (p.shortLink && (p.fileIds || []).length) jaNoCard = card.attachments || [];   // da leitura inicial (nada subiu ainda nesta gravação)
  // o que o formulário sabe de cada arquivo (tipo: 'orc' | 'orc+' | 'capa' | ''; origem: Cilia/HDI/Websoma) — nome padronizado (05/10/2026)
  var infoArq = {}, textosForn = [], idsForn = [], falhasAnexo = [], fidFalhou = {};
  (p.arquivos || []).forEach(function (x) { if (x && x.fileId) infoArq[x.fileId] = x; });
  (p.fileIds || []).forEach(function (fid) {
    try {
      var f = vdf_arquivoTemp_(fid);
      var ehCapa = p.capaId && fid === p.capaId;
      // o nome do anexo no Trello pode ter sido padronizado: compara pelo nome ORIGINAL do arquivo (fileName) e tamanho
      if (!ehCapa && jaNoCard.some(function (a) { return (a.fileName || a.name) === f.getName() && +a.bytes === f.getSize(); })) {
        repetidos.push(f.getName()); f.setTrashed(true); return;
      }
      // Status do Pedido mandado com o pedido (13/10/2026): texto guardado na prévia (ou lido agora) para aplicar no fim
      var txtForn = '';
      if ((infoArq[fid] || {}).tipo === 'forn') {
        try { txtForn = CacheService.getScriptCache().get(PV_CACHE_TXT + fid) || ''; } catch (e) {}
        if (!txtForn) { try { txtForn = vd_ocr_(f.getBlob(), f.getName()); } catch (e) { console.log('forn/ocr: ' + e); } }
        if (txtForn) textosForn.push(txtForn);
      }
      var mp = { file: f.getBlob(), name: f.getName() };
      if (ehCapa) mp.setCover = 'true';
      var at = vd_api_('/cards/' + card.id + '/attachments', { method: 'post', multipart: mp }, token);
      if (at && at.id) {
        idsSubidos.push(at.id);
        // orçamento que o formulário já leu e importou: o robô do complementar não pode ler de novo (09/10/2026, STG3I57:
        // PDF subido pelo formulário 65 min depois do card criado foi relido como "complementar" e repetiu peças)
        var tipoArq = (infoArq[fid] || {}).tipo;
        if (tipoArq === 'orc' || tipoArq === 'orc+') idsLidos.push(at.id);
        if (tipoArq === 'forn') idsForn.push(at.id);
      }
      if (ehCapa && at && at.id) { try { vd_api_('/cards/' + card.id, { method: 'put', payload: { idAttachmentCover: at.id } }, token); capaOk = true; } catch (e2) {} }
      if (at && at.id) {
        try {
          var inf = infoArq[fid] || {}, ehImg = /^image\//i.test(f.getMimeType() || '') || /\.(jpe?g|png|webp|gif)$/i.test(f.getName());
          var nomeAx = ehCapa ? ax_nome_(AX.FOTO, d.placa, ['capa'])
            : inf.tipo === 'orc' || inf.tipo === 'orc+' ? ax_nome_(inf.tipo === 'orc+' ? AX.ORC_MAIS : AX.ORC, d.placa, [vd_semSeguradora_(extra.tipo) ? '' : extra.seguradora, ax_origem_(inf.origem || extra.origemOrc)])
            : inf.tipo === 'forn' ? ax_nome_(AX.FO, d.placa, [pv_docFornecimento_(txtForn) || 'Status do Pedido'])
            : inf.tipo === 'peca' ? ax_nome_(AX.FOTO, d.placa, ['peça ' + String(inf.peca || '').replace(/[·|]/g, ' ').trim().toUpperCase().slice(0, 40)])
            : inf.tipo === 'outro' ? ''
            : ehImg ? ax_nome_(AX.FOTO, d.placa, []) : '';
          if (nomeAx) { at.name = ax_batizar_(card.id, at.id, nomeAx, jaNoCard, token, { semVersao: ehCapa || ehImg }); jaNoCard.push({ id: at.id, name: at.name, date: new Date().toISOString() }); }
        } catch (e3) { console.log('nome do anexo: ' + e3); }
      }
      anexados++;
      try { f.setTrashed(true); } catch (eT) {}   // já está no card: não limpar a pasta temporária não é falha do anexo
    } catch (e) {
      // 23/12/2026 (revisão): antes o arquivo sumia sem ninguém saber
      console.log('anexo do pedido: ' + e); fidFalhou[fid] = 1;
      var iF = infoArq[fid] || {}; falhasAnexo.push(String(iF.nome || (iF.peca ? 'foto da peça ' + iF.peca : '') || (p.capaId === fid ? 'foto de capa' : 'arquivo')).slice(0, 80));
    }
  });
  // peça sem código que valia pela foto: se a foto não entrou, a linha não pode ficar "| FOTO"
  var semFoto = (p.pecas || []).filter(function (x) { return x && (x.fotoIds || []).length && x.fotoIds.some(function (id) { return fidFalhou[id]; }) && x.fotoIds.every(function (id) { return fidFalhou[id] || (p.fileIds || []).indexOf(id) < 0; }); }).map(vd_chavePeca_);
  semFoto = semFoto.filter(function (k) { return !(pecasAntes && pecasAntes[k] && pecasAntes[k].foto); });
  if (semFoto.length) {
    try {
      var cSf = vdf_comCompleta_(vd_api_('/cards/' + card.id, { query: { fields: 'name,desc,shortLink' } }));
      var tiraF = vd_analisar_(cSf.desc, cSf.name).pecas.filter(function (x) { return x.foto && semFoto.indexOf(vd_chavePeca_(x)) >= 0; });
      tiraF.forEach(function (x) { x.foto = false; });
      if (tiraF.length) vdf_regravarLinhasPeca_(cSf, tiraF, token);
    } catch (e) { console.log('foto que não entrou: ' + e); }
  }
  if (falhasFo.length || falhasAnexo.length) {
    try {
      vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '⚠️ **NÃO ENTROU NO CARD** — pedido de ' + me.fullName +
        (falhasFo.length ? '\n📦 Peça(s) da seguradora fora do checklist FORNECIMENTO: ' + falhasFo.join('; ') : '') + (falhasAnexo.length ? '\n📎 Arquivo(s): ' + falhasAnexo.join('; ') : '') } }, token);
    } catch (e) {}
  }

  // card novo de RETORNO (Weslley, 20/10/2026): sem foto de capa enviada, a capa do card anterior vem junto
  if (!p.shortLink && !capaOk) {
    var mRet = /card anterior[^\n]*?trello\.com\/c\/([A-Za-z0-9]{8})/i.exec(obs || '');
    var origemCapa = String(p.retornoDe || (mRet && mRet[1]) || '').trim();
    if (origemCapa) { try { capaOk = vdf_copiarCapa_(origemCapa, card, d.placa, token); } catch (e) { console.log('capa do retorno: ' + e); } }
  }

  // orçamento que o formulário leu agora (original ou complementar): o robô não precisa ler de novo o PDF que subiu
  if (idsLidos.length || idsForn.length) { try { cp_marcarVistos_(idsLidos.concat(idsForn)); } catch (e) {} }
  // orçamento complementar: comentário no card
  var compOf = pecas.filter(function (x) { return x.complemento && x.compData === cp_hoje_() && (!posCot || an.novas.some(function (nv) { return vd_chavePeca_(nv) === vd_chavePeca_(x); })); });
  if (comp) {
    try { cp_marcarVistos_(idsSubidos); } catch (e) {}
    // peça que passou de FO para oficina (06/10/2026): sai do checklist FORNECIMENTO (a linha da oficina já está no bloco)
    var paraOf = (comp.paraOficina || []).filter(function (x) { return x && x.itemId; });
    paraOf.forEach(function (x) { try { vd_api_('/cards/' + card.id + '/checkItem/' + x.itemId, { method: 'delete' }, token); } catch (e) { console.log('FO→oficina: ' + e); } });
    try { cp_revGuardar_(card.id, paraOf.map(function (x) { return x.nome; }), me.username); } catch (e) {}
    // 03/11/2026 (SWQ0F73): peça da oficina que o orçamento novo passou para a seguradora — o formulário já tirou da tela a que
    // não estava comprada/autorizada (a lista chegou sem ela); aqui só o registro no comentário, no mesmo formato do robô
    var paraFoC = (comp.paraFo || []).filter(function (x) { return x && x.peca; }).map(function (x) { return { peca: { descricao: x.peca }, comprada: !!x.comprada, autorizada: !!x.autorizada, naoComprar: !!x.naoComprar }; });
    if (compOf.length || nFoComp || (comp.pareadas || []).length || paraOf.length || paraFoC.length) {
      // 31/12/2026 (revisão, ZZT9C33): o complemento lido pelo robô avisa "⚠️ Já comprada em outro card da placa"; o importado pelo
      // formulário não avisava. O servidor confere de novo aqui, no envio (nada que venha da tela é usado). Em cópias: a linha
      // da peça já foi gravada e não muda — o aviso sai só no comentário.
      var compAviso = compOf.map(function (x) { return Object.assign({}, x); });
      try { cp_compradasEmOutroCard_(card, compAviso, card.idBoard || ctx.board); } catch (e) { console.log('complemento/outro card: ' + e); }
      try {
        vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: cp_textoComentario_(me.fullName, comp.origem || '', '', compAviso, compFo.slice(0, nFoComp ? compFo.length : 0), 0, '', comp.pareadas || [], [], paraOf.map(function (x) { return { item: { name: x.nome || '', lista: x.lista || '' }, peca: { descricao: x.peca || '' } }; }), paraFoC) } }, token);
      } catch (e) {}
      try { ev_registrar_('COMPLEMENTO', card, me.username, compOf.map(ev_peca_).concat(compFo.map(function (x) { var e = ev_peca_(x); e.fornecedor = 'SEGURADORA (FO)'; return e; })), { detalhe: compOf.length + ' oficina · ' + nFoComp + ' FO · ' + (comp.origem || '') }); } catch (e) {}
    }
  } else if (card && pecas.some(function (x) { return x.complemento; })) {
    // marcado à mão no formulário (sem PDF): só as peças que NÃO eram complemento antes
    try {
      var eramComp = {};
      vd_analisar_(card.desc, card.name).pecas.forEach(function (x) { if (x.complemento) eramComp[vd_chavePeca_(x)] = 1; });
      var novasComp = pecas.filter(function (x) { return x.complemento && !eramComp[vd_chavePeca_(x)]; });
      if (novasComp.length) {
        vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '➕ **COMPLEMENTO** marcado por ' + me.fullName + ' — fora do orçamento autorizado, vai no orçamento complementar da seguradora: ' + novasComp.map(cp_nome_).join('; ') + '\n_(na compra entra em PAGAS COMPLEMENTO)_' } }, token);
        ev_registrar_('COMPLEMENTO', card, me.username, novasComp.map(ev_peca_), { detalhe: novasComp.length + ' oficina · marcado à mão' });
      }
    } catch (e) { console.log('complemento à mão: ' + e); }
  }

  // 10/10/2026 (revisão): diretoria tirou do pedido uma peça já comprada — o item PAGAS ficava órfão (card nunca fechava e o
  // SLA cobrava peça que não existia mais). Agora o item sai junto, com comentário e evento.
  if (p.shortLink && vdf_ehAutorizador_(me)) {
    try {
      var novasCh = {}, novasDesc = {}; pecas.forEach(function (x) { novasCh[vd_chavePeca_(x)] = 1; if (!x.pneu) novasDesc[cp_norm_(x.descricao)] = 1; });
      // troca de código/descrição da mesma peça (orçamento complementar ou "manter cotação") não é remoção
      var antigos = {};
      (typeof trocas !== 'undefined' && trocas ? trocas : []).forEach(function (u) { antigos[cp_norm_(u.codigoAntigo)] = 1; });
      mantidas.forEach(function (x) { if (x.m.codigoAntigo) antigos[cp_norm_(x.m.codigoAntigo)] = 1; if (x.m.descricaoAntiga) antigos['D' + cp_norm_(x.m.descricaoAntiga)] = 1; });
      var sairam = vd_analisar_(card.desc, card.name).pecas.filter(function (x) {
        if (novasCh[vd_chavePeca_(x)]) return false;
        if (x.codigo && antigos[cp_norm_(x.codigo)]) return false;
        if (!x.pneu && (antigos['D' + cp_norm_(x.descricao)] || novasDesc[cp_norm_(x.descricao)])) return false;   // mesma descrição com código novo
        return true;
      });
      if (sairam.length) {
        var cPg = vd_api_('/cards/' + card.id, { query: { fields: 'name', checklists: 'all', checkItem_fields: 'name,state,due' } });
        var itensPg = vdf_itensRecebimento_(cPg).filter(function (i) { return /^PAGAS/.test(i.lista); }), tirados = [], evsT = [];
        sairam.forEach(function (x) {
          var k = vd_chavePeca_(x);
          itensPg.filter(function (i) { return vd_casaItem_(i.base, k); }).forEach(function (i) {
            vd_api_('/cards/' + card.id + '/checkItem/' + i.id, { method: 'delete' }, token);
            var pt = i.base.split(/\s+-\s+/);
            tirados.push(pt[0] + (pt[1] ? ' (' + pt[1] + ')' : '') + (i.ok ? ' — já recebida' : ''));
            evsT.push({ peca: pt[0], fornecedor: pt[1] || '', detalhe: 'peça removida do pedido pela diretoria · item ' + i.lista + ' retirado' + (i.ok ? ' (já recebida)' : '') });
          });
        });
        if (tirados.length) {
          try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🗑️ **Peça removida do pedido com compra registrada** — ' + me.fullName + ': ' + tirados.join('; ') + '. O item saiu do checklist PAGAS; se a peça já foi paga, verificar compra do item com o fornecedor.' } }, token); } catch (e) {}
          try { ev_registrar_('COMPRA CANCELADA', card, me.username, evsT, { detalhe: 'peça removida do pedido' }); } catch (e) {}
        }
      }
    } catch (e) { console.log('peça removida/PAGAS: ' + e); }
  }

  // confere na hora
  var acao = '';
  try {
    var c2 = vd_api_('/cards/' + card.id, { query: { fields: 'name,desc,idList,shortLink,shortUrl,dateLastActivity,labels', attachments: 'true', attachment_fields: 'name,fileName,mimeType,isUpload,bytes,url,date' } });
    // nº da ordem digitado no formulário: a conferência deste salvar já sabe se está vazio (13/11/2026, BBV4D31)
    if (p.dados && p.dados.ordem !== undefined) c2._ordemForm = String(p.dados.ordem || '');
    var props = PropertiesService.getScriptProperties();
    if (posCot) {
      if (novasPecas.length) {
        // peça nova em card que já andou: devolve para EM COTAÇÃO
        vd_pkSet_(card.id, baseTodas);
        acao = vd_conferirPosCotacao_(c2, ctx).acao;
      } else {
        vd_pkSet_(card.id, vd_linhasConsultor_(an.div.bloco).map(vd_sigItem_));
        acao = 'card continua em ' + lista;
        if (mantidas.length) {
          try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '✏️ **Peça alterada sem nova cotação** — ' + me.fullName + ' respondeu que a mudança não exige cotar de novo: ' + mantidas.map(function (x) { return vd_nomePeca_(x.peca) + (x.m.codigoAntigo && cp_norm_(x.m.codigoAntigo) !== cp_norm_(x.peca.codigo) ? ' (era ' + x.m.codigoAntigo + ')' : (x.m.descricaoAntiga && x.m.descricaoAntiga !== x.peca.descricao ? ' (era ' + x.m.descricaoAntiga + ')' : '')); }).join('; ') + '. O card continua em **' + lista + '**.' } }, token); } catch (e) {}
          try { ev_registrar_('PEDIDO EDITADO', card, me.username, mantidas.map(function (x) { return ev_peca_(x.peca); }), { detalhe: 'alterada sem nova cotação' }); } catch (e) {}
        }
        // peça removida / FO complementar: a coluna pode ter mudado (tudo comprado, ou card encerrado reaberto)
        try { var mvS = rc_reavaliarColuna_(card.id, token, me.username); if (mvS) acao = 'card → ' + mvS; } catch (e) { console.log('salvar/coluna: ' + e); }
      }
    } else if (c2.idList === ctx.listas[VD.LISTA_COTACAO] || c2.idList === ctx.listas[VD.LISTA_FALTA]) {
      // 27/10/2026 (BBI3942, 30 s para criar o card): foto/capa/outro anexo que acabou de subir não passa pelo OCR AGORA
      // (7 s cada, com a pessoa esperando) — o orçamento já foi lido antes de salvar; o robô lê o resto no próximo ciclo se precisar.
      VD_PULAR_ANEXOS = idsSubidos.filter(function (id) { return idsLidos.indexOf(id) < 0 && idsForn.indexOf(id) < 0; });
      // 01/12/2026 (teste no card eEuGxWuH do TESTE): aviso ⚠️ segurado pela regra da rajada tem de ser olhado de novo pelo ciclo —
      // sem isso o card ficava marcado como "já conferido" e o aviso do estado final nunca saía
      var avisoSegurado = false;
      try { var rcS = vd_conferirCard_(c2, ctx); acao = rcS.acao; var faltasCard = rcS.faltas || []; if (rcS.pular && /aviso segurado/.test(String(rcS.acao || ''))) avisoSegurado = true; } finally { VD_PULAR_ANEXOS = []; }
    } else if (soMO) {
      // só mão de obra: base de peças registrada já (a regra de peça nova das colunas depois da cotação parte daqui)
      vd_pkSet_(card.id, vd_linhasConsultor_(an.div.bloco).map(vd_sigItem_));
      acao = 'card em ' + RC.LISTA_FIM + ' (só mão de obra)';
    }
    if (avisoSegurado === true) { try { cf_sincronizar_(c2.id); } catch (eCf) {} } else vd_marcar_(c2);
  } catch (e) {}
  // Status do Pedido mandado com o pedido: lança fornecedor e previsão nas FO do card (mesmas regras da aba Fornecimento)
  var forn = null;
  if (textosForn.length) {
    try { forn = pv_fornDoPedido_(token, card.shortLink, textosForn); }
    catch (e) { console.log('fornecimento do pedido: ' + e); forn = { n: 0, erro: String((e && e.message) || e).slice(0, 160), faltas: [], avisos: [], extras: [], faltando: [] }; }
  }
  try {
    var evPecas = (posCot ? novasPecas : an.pecas).map(ev_peca_);
    ev_registrar_(!p.shortLink ? 'PEDIDO' : (posCot && novasPecas.length ? 'PEÇA NOVA' : 'PEDIDO EDITADO'), { name: card.name, shortLink: card.shortLink, shortUrl: card.shortUrl, labels: (typeof c2 !== 'undefined' && c2 && c2.labels) || [] },
      me.username, evPecas, { tipo: tipo, detalhe: (soMO ? 'só mão de obra → ' + RC.LISTA_FIM : (nFo ? nFo + ' peça(s) FO' : '')) + (liberadoPor ? (soMO || nFo ? ' · ' : '') + 'liberado por ' + liberadoPor : '') });
  } catch (e) {}

  if (trocasPart.paraPart.length || trocasPart.paraSeg.length) {
    try {
      var eqTp = vdf_equipeDoCard_(card);
      var donosTp = (eqTp.length ? eqTp : trocasPart.paraPart.map(function (x) { return x.por; })).filter(function (u, i, a) { return u && u !== String(me.username).toLowerCase() && a.indexOf(u) === i; });
      vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: vdf_mencao_(donosTp) + '🔀 **QUEM PAGA MUDOU** — ' + me.fullName +
        (trocasPart.paraPart.length ? '\n👤 Passou para **particular** (cliente paga · autoriza o consultor): ' + trocasPart.paraPart.map(function (x) { return x.nome; }).join('; ') : '') +
        (trocasPart.paraSeg.length ? '\n🛡️ Voltou para a **seguradora** (autoriza a diretoria): ' + trocasPart.paraSeg.map(function (x) { return x.nome; }).join('; ') : '') } }, token);
    } catch (e) {}
    try { ev_registrar_('PEDIDO EDITADO', card, me.username, trocasPart.paraPart.concat(trocasPart.paraSeg).map(function (x) { return { peca: x.nome, detalhe: '' }; }), { detalhe: 'quem paga mudou: ' + trocasPart.paraPart.length + ' → particular · ' + trocasPart.paraSeg.length + ' → seguradora' }); } catch (e) {}
  }
  // 21/10/2026 (Weslley, AGL5650: "não tem quem incluiu e pediu as peças"): edição do pedido deixa no card QUEM fez e O QUE
  // mudou — peça incluída, tipo definido/trocado, peça tirada, 🚫 não comprar (com motivo). Sem @menção (o prazo avisa).
  try {
    if (pecasAntes) {
      var incl = [], tipoDef = [], naoNovas = [], tiradas = [], agoraCh = {}, novasP = [], codTroc = [];
      pecas.forEach(function (x) {
        var k = vd_chavePeca_(x), ant = pecasAntes[k]; agoraCh[k] = 1;
        var nmX = vd_nomePeca_(x), tpX = (x.tipos || []).join('/');
        if (x.naoComprar) { if (!naoAntes[k]) naoNovas.push(nmX + (x.naoMotivo ? ' (' + x.naoMotivo + ')' : '')); return; }
        if (!ant) { novasP.push({ x: x, t: nmX + (tpX ? ' · ' + tpX : '') }); return; }
        var tpA = (ant.tipos || []).join('/');
        if (tpX && tpX !== tpA) tipoDef.push(nmX + ': ' + (tpA ? tpA + ' → ' : '') + tpX);
      });
      var sairam = Object.keys(pecasAntes).filter(function (k) { return !agoraCh[k] && !pecasAntes[k].naoComprar; }).map(function (k) { return pecasAntes[k]; });
      // 31/12/2026: a mesma peça com o código completado ou corrigido saía como "incluiu" e "tirou"
      var descP = function (y) { return vd_semAcento_(String(y.descricao || '')).replace(/\s+/g, ' ').trim(); };
      novasP.forEach(function (n) {
        var par = descP(n.x) && sairam.filter(function (y) { return descP(y) === descP(n.x) && String(y.codigo || '') !== String(n.x.codigo || ''); })[0];
        if (!par) { incl.push(n.t); return; }
        sairam.splice(sairam.indexOf(par), 1);
        codTroc.push(String(n.x.descricao).trim() + ': ' + (par.codigo || 'sem código') + ' → ' + (n.x.codigo || 'sem código'));
        var tN = (n.x.tipos || []).join('/'), tV = (par.tipos || []).join('/'); if (tN && tN !== tV) tipoDef.push(vd_nomePeca_(n.x) + ': ' + (tV ? tV + ' → ' : '') + tN);
      });
      sairam.forEach(function (y) { tiradas.push(vd_nomePeca_(y)); });
      if (incl.length || codTroc.length || tipoDef.length || naoNovas.length || tiradas.length) {
        vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '✏️ **PEDIDO EDITADO** — ' + me.fullName + ' (' + me.username + ')' +
          (incl.length ? '\n➕ Incluiu: ' + incl.join('; ') : '') + (codTroc.length ? '\n🔁 Código da peça: ' + codTroc.join('; ') : '') + (liberadoPor ? '\n🗣️ Liberado por: ' + liberadoPor : '') + (tipoDef.length ? '\n🏷️ Tipo definido: ' + tipoDef.join('; ') : '') +
          (tiradas.length ? '\n➖ Tirou do pedido: ' + tiradas.join('; ') : '') + (naoNovas.length ? '\n🚫 Não comprar: ' + naoNovas.join('; ') : '') } }, token);
      }
    } else {
      if (liberadoPor) vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🗣️ **PEDIDO ABERTO PELO COMPRAS** — ' + me.fullName + ' (' + me.username + ')\n🗣️ Liberado por: ' + liberadoPor } }, token);
      var naoNovo = pecas.filter(function (x) { return x.naoComprar; });
      if (naoNovo.length) vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🚫 **NÃO COMPRAR** — ' + me.fullName + ' (' + me.username + ') marcou como não comprar: ' + naoNovo.map(function (x) { return vd_nomePeca_(x) + (x.naoMotivo ? ' (' + x.naoMotivo + ')' : ''); }).join('; ') } }, token);
    }
  } catch (e) {}
  // 07/12/2026 (APZ6563): chassi confirmado como diferente do anexo — guarda a confirmação e registra no card (sem menção)
  try {
    if (chConf && card && card.id) {
      vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '✅ **CHASSI CONFIRMADO** — ' + me.fullName + ' (' + me.username + ') confirmou pelo documento do carro que o chassi certo é **' + d.chassi + '** (' + chConf.map(function (c) { return 'o anexo «' + c.anexo + '» traz ' + c.v; }).join('; ') + '). Vale o do card.' } }, token);
    }
  } catch (e) { console.log('chassi confirmado: ' + e); }
  // 16/11/2026: registro no card quando a marca de refaturamento entra, muda de CNPJ ou sai (sem menção)
  try {
    if (refatMudou) {
      vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: refatAgora.sim
        ? '🧾 **NOTA DE REFATURAMENTO** — ' + me.fullName + ' (' + me.username + ') marcou que este pedido precisa de nota de refaturamento: ' + vd_refatTexto_(refatAgora.cnpj) + '.'
        : '🧾 **NOTA DE REFATURAMENTO retirada** — ' + me.fullName + ' (' + me.username + ') marcou que este pedido não precisa mais de nota de refaturamento.' } }, token);
      try { ev_registrar_('PEDIDO EDITADO', card, me.username, [], { detalhe: 'nota de refaturamento: ' + (refatAgora.sim ? 'SIM' + (refatAgora.cnpj ? ' (CNPJ ' + refatAgora.cnpj + ')' : '') : 'NÃO') }); } catch (e2) {}
    }
  } catch (e) { console.log('refaturamento/comentário: ' + e); }
  var retorno = plano ? rt_concluir_(p, plano, me, token, card, ctx) : null;   // 23/12/2026: tira da origem e leva as cotações
  return { ok: true, retorno: retorno, url: card.shortUrl, shortLink: card.shortLink, nome: card.name, acao: acao, faltasCard: /FALTA DADOS/.test(acao || '') && faltasCard ? faltasCard : [], novo: !p.shortLink, refat: refatAgora.sim, fo: nFo, foComp: nFoComp, comp: compOf.length, pagas: nPagas, anexos: anexados, capa: capaOk, repetidos: repetidos, forn: forn, falhasFo: falhasFo, falhasAnexo: falhasAnexo,
    basePecas: vdf_basePecas_({ pecas: pecas.concat(compOf) }),
    basePedido: (function () { try { var cF = vd_completa_(card.id), aF = cF && vd_analisar_(cF, card.name); return aF ? vdf_basePedido_(aF, vd_campo_(aF.div.bloco, 'OBS|OBSERVA[ÇC][ÃA]O')) : null; } catch (e) { return null; } })() };
}

/** Sobe um arquivo do formulário para a pasta temporária (sem ler) — fotos, capa etc. */
function vdf_subirArquivo(token, base64, mime, nome) {
  vdf_usuario_(token);
  var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, nome);
  return { fileId: vdf_pastaTemp_().createFile(blob).getId() };
}

/**
 * Cotação autorizada que não está mais disponível na hora da compra.
 * p = {shortLink, itens:[{chave, fornecedor, valor, motivo, nova:{fornecedor, tipo, marca, valor, dias} | null}]}
 * Grava "INDISPONÍVEL: FORN - PEÇA - R$ - motivo" (anula a autorização e tira a cotação) e a cotação nova,
 * e devolve o card para autorização (com cotação nova) ou para EM COTAÇÃO (sem cotação nova).
 */
function vdf_cotacaoIndisponivel(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  if (!vdf_podeComprar_(me)) return { ok: false, faltas: ['Só o setor de compras (ou a diretoria) registra cotação indisponível — sua conta: ' + me.username + '.'] };
  var ctx = vd_contexto_();
  var card = vdf_comCompleta_(vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name' } }));
  if (vdf_cardProtegido_(card.name)) return { ok: false, faltas: ['Este é o card fixo do quadro.'] };
  var an = vd_analisar_(card.desc, card.name);
  var porChave = {}; an.pecas.forEach(function (x) { porChave[vd_chavePeca_(x)] = x; });
  var lidas = vd_cotacoesDaDescricao_(card.desc, an.pecas).cotacoes;
  var pagos = []; (card.checklists || []).forEach(function (k) { if (/^PAGAS/i.test(String(k.name || '').trim())) (k.checkItems || []).forEach(function (i) { pagos.push(vd_semAcento_(i.name)); }); });
  var foNome = function (x) { try { return fo_resolver_(x).nome || String(x || '').trim().toUpperCase(); } catch (e) { return String(x || '').trim().toUpperCase(); } };
  var faltas = [], linhas = [], novas = {}, ordem = [], afetadas = [], evs = [], resumo = [], semNova = 0;
  (p.itens || []).forEach(function (it, i) {
    var peca = porChave[it.chave];
    if (!peca) { faltas.push('item ' + (i + 1) + ': peça não encontrada'); return; }
    var nomeP = peca.pneu ? 'PNEU ' + String(peca.medida || '').replace(/\s+/g, '') : vd_nomePeca_(peca);
    var forn = String(it.fornecedor || '').trim().toUpperCase(), valor = vd_valorNum_(it.valor), motivo = String(it.motivo || '').replace(/\s*\n\s*/g, ' ').replace(/\s+-\s+/g, ' – ').replace(/R\$/gi, 'R$ ').trim();
    if (!motivo) { faltas.push(nomeP + ': escreva o motivo (por que a cotação não está disponível)'); return; }
    if (pagos.some(function (n) { return vd_casaPaga_(n, vd_chavePeca_(peca)); })) { faltas.push(nomeP + ': já está comprada'); return; }
    if (!lidas.some(function (q) { return q.chave === it.chave && q.fornecedor === forn && Math.abs(q.valor - valor) < 0.005; })) { faltas.push(nomeP + ': cotação ' + forn + ' ' + vd_valorBR_(valor) + ' não está no card'); return; }
    linhas.push('INDISPONÍVEL: ' + forn + ' - ' + nomeP + ' - ' + vd_valorBR_(valor) + ' - ' + motivo);
    var e = ev_peca_(peca); e.fornecedor = forn; e.valor = valor; e.detalhe = 'indisponível: ' + motivo; evs.push(e);
    afetadas.push(peca);
    var n = it.nova;
    var novaTxt = '';
    if (n && String(n.fornecedor || '').trim()) {
      var nf = foNome(n.fornecedor), nv = vd_valorNum_(n.valor), nd = String(n.dias == null ? '' : n.dias).trim(), nt = vd_tipoNorm_(n.tipo || '') || '', nm = String(n.marca || '').trim().toUpperCase();
      if (isNaN(nv) || nv <= 0) { faltas.push(nomeP + ': valor da cotação nova inválido'); return; }
      // 01/12/2026 (Weslley: "peça substituta precisa também ter as 3 infos para lançar"): peça + frete + impostos na cotação nova
      var nCusto = null;
      if (vdf_custoLigado_()) {
        var nFr = vdf_custoCampo_(n.frete), nIm = vdf_custoCampo_(n.impostos);
        if (isNaN(nFr)) { faltas.push(nomeP + ': frete da cotação nova inválido — só o valor em reais (ou deixe vazio)'); return; }
        if (isNaN(nIm)) { faltas.push(nomeP + ': impostos da cotação nova inválidos — só o valor em reais (ou deixe vazio)'); return; }
        if (String(n.custoDe || '') === 'todas') { nFr = vdf_custoPorUnidade_(nFr, peca.qtd, true); nIm = vdf_custoPorUnidade_(nIm, peca.qtd, true); }
        if (nFr > 0 || nIm > 0) { nCusto = { peca: Math.round(nv * 100) / 100, frete: nFr, imp: nIm }; nv = (vdf_custoCent_(nCusto.peca) + vdf_custoCent_(nFr) + vdf_custoCent_(nIm)) / 100; }
      } else if (String(n.frete == null ? '' : n.frete).trim() || String(n.impostos == null ? '' : n.impostos).trim()) {
        faltas.push(nomeP + ': frete e impostos separados ainda não estão liberados neste quadro — escreva no valor o custo total da peça'); return;
      }
      if (nd !== '' && !/^\d+$/.test(nd)) { faltas.push(nomeP + ': prazo da cotação nova em dias úteis (número)'); return; }
      var nl = vdf_linkCot_(n.link);   // link do anúncio da cotação nova (compra online), 07/10/2026
      if (nl === null) { faltas.push(nomeP + ': link da cotação nova inválido — cole o endereço completo, começando com http (ou deixe vazio)'); return; }
      if (!novas[nf]) { novas[nf] = []; ordem.push(nf); }
      novas[nf].push(nomeP + (nt || nm ? ' - ' + [nt, nm].filter(String).join(' ') : '') + ' - ' + vd_valorBR_(nv) + (nd !== '' ? ' - ' + nd + (nd === '1' ? ' dia útil' : ' dias úteis') : '') + vdf_custoMarca_({ custo: nCusto }) + (nl ? ' - [🔗 link](' + nl + ')' : ''));
      var e2 = ev_peca_(peca); e2.fornecedor = nf; e2.valor = nv; e2.dias = nd; if (nCusto) e2.custo = nCusto; e2.detalhe = 'cotação nova (no lugar da indisponível)'; evs.push(e2);
      novaTxt = nf + (nt || nm ? ' · ' + [nt, nm].filter(String).join(' ') : '') + ' · ' + vd_valorBR_(nv) + (nd !== '' ? ' · ' + nd + (nd === '1' ? ' dia útil' : ' dias úteis') : '') + (nCusto ? ' · 🧾 ' + vdf_custoTxt_(nCusto) : '');
    }
    if (!novaTxt) semNova++;
    resumo.push('- **' + nomeP + '**: ' + forn + ' ' + vd_valorBR_(valor) + ' indisponível — ' + motivo + '\n  ' + (novaTxt ? '↪️ cotação nova: **' + novaTxt + '**' : '↪️ sem cotação nova: volta para cotação'));
  });
  if (!linhas.length && !faltas.length) faltas.push('Marque a peça com cotação indisponível e escreva o motivo.');
  /* 31/12/2026 (revisão, ZZT9K41): a cotação indisponível de UMA peça de um kit deixava a outra autorizada pelo preço rateado —
   * dava para comprá-la sozinha. Kit só vale inteiro: a cotação de kit só sai junto com a das outras peças do kit ainda não
   * compradas, no mesmo envio (cada uma com o seu motivo e, se houver, a cotação nova). */
  if (!faltas.length) {
    var kitsVistos = {};
    (p.itens || []).forEach(function (it) {
      var fI = String(it.fornecedor || '').trim().toUpperCase(), vI = vd_valorNum_(it.valor);
      var qI = lidas.filter(function (q) { return q.chave === it.chave && q.fornecedor === fI && Math.abs(q.valor - vI) < 0.005; })[0];
      if (!qI || !qI.kit || kitsVistos[qI.kit.id]) return;
      kitsVistos[qI.kit.id] = 1;
      var membrosK = lidas.filter(function (q) { return q.kit && q.kit.id === qI.kit.id; });
      var faltamK = membrosK.filter(function (q) {
        if (pagos.some(function (n) { return vd_casaPaga_(n, q.chave); })) return false;   // já comprada: não tem como voltar
        return !(p.itens || []).some(function (o) { return o && o.chave === q.chave && String(o.fornecedor || '').trim().toUpperCase() === q.fornecedor && Math.abs(vd_valorNum_(o.valor) - q.valor) < 0.005 && String(o.motivo || '').trim(); });
      }).map(function (q) { return porChave[q.chave] ? vd_nomePeca_(porChave[q.chave]) : q.chave; }).filter(function (n, j, a) { return a.indexOf(n) === j; });
      if (faltamK.length) faltas.push('Kit ' + qI.fornecedor + ' ' + vd_valorBR_(qI.kit.total) + ' (' + qI.kit.n + ' peças): o kit só vale inteiro. Marque a cotação indisponível também em ' + faltamK.join(' e ') + ', com o motivo, e envie tudo junto. Nada foi gravado.');
    });
  }
  if (faltas.length) return { ok: false, faltas: faltas };

  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy');
  var L = ['**RECOTAÇÃO ' + agora + ' - ' + me.fullName + '**'].concat(linhas);
  ordem.forEach(function (f) { L.push('**' + f + '**'); L = L.concat(novas[f]); });
  var div = vd_dividir_(card.desc);
  var resto = div.temMarcador ? div.resto.replace(/\s+$/, '') : VD.MARCADOR;
  vd_backup_(card, 'cotação indisponível registrada por ' + me.username);
  vd_gravarDesc_(card.id, div.bloco.replace(/\s+$/, '') + '\n\n' + resto + '\n\n' + L.join('\n'), token);
  try { fo_registrarUso_(ordem, me.username); } catch (e) {}
  try { ev_registrar_('COTAÇÃO INDISPONÍVEL', card, me.username, evs); } catch (e) {}

  // para onde vai: com cotação nova -> autorização de novo; sem -> volta para EM COTAÇÃO
  var criador = ''; try { criador = vd_criador_(card.id); } catch (e) {}
  var temNova = ordem.length > 0, soPart = afetadas.every(function (x) { return vdf_pecaParticular_(x, card, an); });
  // 16/10/2026: peça sem cotação nova precisa ser cotada antes — o card vai para EM COTAÇÃO mesmo que outra peça tenha trazido nova
  // (a nova fica guardada e vai para a autorização junto com a cotação que falta)
  var destino = (!temNova || semNova) ? VD.LISTA_COTACAO : (soPart ? VDF_LISTA_FINALIZADA : VDF_LISTA_PENDENTE);
  var movido = '';
  try { movido = vdf_moverPara_(card, ctx, destino, token, me.username); } catch (e) {}
  try {
    var us = [];
    if (temNova) afetadas.forEach(function (x) { if (vdf_pecaParticular_(x, card, an)) us = us.concat(vdf_donosPart_(card, x, criador)); else us = us.concat(sla_users_('SLA_AUTORIZAR', 'timweslley,comercialunity')); });
    us = us.filter(function (u, i) { return u && u !== me.username && us.indexOf(u) === i; });
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: vdf_mencao_(us) + '⚠️ **COTAÇÃO INDISPONÍVEL** — ' + me.fullName + (movido ? ' → **' + movido + '**' : '') + '\n' +
      // 16/10/2026: no quadro TESTE (2.0) o comentário traz a cotação nova; no principal fica o texto de antes até a migração
      (vd_v2_() ? resumo.join('\n') + (!semNova ? '\n✅ Autorizar de novo pela aba Autorizar (a cotação nova já vem marcada).' : temNova ? '\n🔁 Falta cotar ' + (semNova === 1 ? 'a peça sem cotação nova' : 'as peças sem cotação nova') + ' — depois a cotação vai para autorização junto com a nova.' : '\n🔁 Sem cotação nova: volta para cotação.')
        : linhas.map(function (l) { return '- ' + l.replace(/^INDISPON[IÍ]VEL:\s*/i, ''); }).join('\n') + (temNova ? '\n↪️ Cotação nova: autorizar de novo.' : '\n↪️ Sem cotação nova: volta para cotação.')) } }, token);
  } catch (e) {}
  try { vd_marcar_(card); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, n: linhas.length, nova: temNova, semNova: semNova, lista: movido || vdf_nomeLista_(ctx, card.idList) };
}


/* ---------- complementar na seguradora (09/10/2026) ---------- */
/** Peça ➕ complemento de pedido de SEGURADORA (não particular, não retorno): a compra exige a situação do complementar. */
function vdf_complExige_(peca, card, an) {
  if (!peca || !peca.complemento || peca.particular) return false;
  if (vd_semSeguradora_(an.dados.tipo) || vdf_ehParticular_(card, an)) return false;
  return true;
}
/** Normaliza {status, por} vindo do formulário: AUTORIZADO | ANTECIPADO (+ quem liberou). '' -> null. */
function vdf_complNorm_(status, por) {
  var st = vd_semAcento_(String(status || '')).toUpperCase().replace(/[^A-Z]/g, '');
  if (!/^(AUTORIZADO|ANTECIPADO)$/.test(st)) return null;
  return { status: st, por: st === 'ANTECIPADO' ? String(por || '').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '/').trim().slice(0, 60).toUpperCase() : '' };
}
/** Regrava só as linhas dessas peças no bloco do consultor (resto da descrição igual) e mantém a base de "peça nova". */
function vdf_regravarLinhasPeca_(card, pecas, token) {
  var div = vd_dividir_(card.desc), bloco = div.bloco, mexeu = false;
  pecas.forEach(function (peca) {
    var linhaNova = vd_linhaPeca_(peca, 0).replace(/^1\. /, ''), feito = false;
    bloco = bloco.split('\n').map(function (l) {
      if (feito || vd_sigItem_(l) !== peca.sig) return l;
      feito = true; mexeu = true;
      var mNum = l.match(/^(\s*\d+\s*[.)\-]\s*)/);
      return (mNum ? mNum[1] : '') + linhaNova;
    }).join('\n');
  });
  if (!mexeu) return false;
  var resto = div.temMarcador ? div.resto.replace(/\s+$/, '') : VD.MARCADOR;
  var novaDesc = bloco.replace(/\s+$/, '') + '\n\n' + resto;
  vd_gravarDesc_(card.id, novaDesc, token);
  try { vd_pkSet_(card.id, vd_linhasConsultor_(bloco).map(vd_sigItem_)); } catch (e) {}
  return true;
}
