/**
 * VALIDAÇÃO DE DADOS DO PEDIDO DE PEÇA
 * Confere se a descrição do card tem os dados completos:
 *   carro: MODELO, ANO, CHASSI, PLACA (MOTOR/VERSÃO é opcional)
 *   peças: CÓDIGO | DESCRIÇÃO | TIPO (GENUÍNO, ORIGINAL, PARALELO, USADO — máx. 2)
 *   pneu:  PNEU | MEDIDA | CATEGORIA (IMPORTADO / 1ª LINHA) ou MARCA  (seguradora: MARCA obrigatória — 02/12/2026)
 * Incompleto  -> move para FALTA DADOS PARA COTAR + comentário marcando quem criou.
 * Completo    -> volta para EM COTAÇÃO.
 * Sem chassi/modelo/ano -> tenta ler dos anexos (PDF/foto) e preencher.
 *
 * Tudo aqui usa o prefixo vd_ para não misturar com as rotinas antigas.
 * Configuração pelas Propriedades do script (com padrão abaixo):
 *   VD_BOARD   quadro alvo           (padrão: quadro de TESTE ZX4gRmnX)
 *   VD_MODO    ATIVO | OBSERVAR       (OBSERVAR = só relatório, não mexe em nada)
 *   VD_LIGADO  SIM | NAO             (chave liga/desliga)
 */

var VD = {
  BOARD_PADRAO: 'ZX4gRmnX',
  LISTA_COTACAO: 'EM COTAÇÃO',
  LISTA_FALTA: 'FALTA DADOS PARA COTAR',
  TIPOS: ['GENUÍNO', 'ORIGINAL', 'PARALELO', 'USADO'],
  CATEG_PNEU: ['IMPORTADO', '1ª LINHA'],
  MARCADOR: '=== COTAÇÃO (compras) ===',
  LIMITE_MS: 3 * 60 * 1000,      // núcleo (10/10/2026: era 4,5 min; o ciclo inteiro agora tem 5 min — ver vd_cicloIniciar_)
  CICLO_MS: 5 * 60 * 1000,       // prazo global do acionador de 1 min: o Google mata a execução aos 6 min sem avisar
  MAX_ANEXOS_CARD: 6,
  MAX_BYTES_ANEXO: 15 * 1024 * 1024,
  // formulário estático no GitHub Pages (abre em <1 s; chama o web app por fetch). O link
  // antigo do web app (…/exec) continua funcionando; a propriedade VD_URL_FORM sobrepõe.
  URL_FORM: 'https://timweslley.github.io/unity-trello-compra-peca/powerup/formulario.html',
  URL_FORM_ANTIGA: 'https://script.google.com/macros/s/AKfycbwkTI6PgPTe8OgIcyxzk5oysMvK2BvWwIQEdh5vhOY2n44KlVJvmeHdXTU1HQ3I5BoQew/exec',
  // colunas onde vale a regra de peça nova (todas depois de EM COTAÇÃO)
  LISTAS_FORA: ['ESPERA/NÃO AUTORIZADO', 'EM COTAÇÃO', 'FALTA DADOS PARA COTAR']
};

/* ============================ PRAZO GLOBAL DO CICLO (10/10/2026) ============================
 * Cada parte do ciclo de 1 min (núcleo, complemento, prazos, SLA) tinha o seu próprio limite e, somados, passavam dos
 * 6 min em que o Google mata a execução — sem finally, sem alarme. Agora o acionador abre um prazo único (VD.CICLO_MS)
 * e cada parte recebe o menor entre o seu limite e o que resta do ciclo; parte com menos de 30 s fica para o próximo. */
var VD_CICLO_FIM = 0;
function vd_cicloIniciar_(ms) { VD_CICLO_FIM = Date.now() + (ms || VD.CICLO_MS); }
/** Prazo (ms desde a época) para uma parte que quer `ms`: nunca passa do fim do ciclo. Fora do ciclo (formulário) = só `ms`. */
function vd_prazo_(ms, reserva) { var p = Date.now() + ms; return VD_CICLO_FIM ? Math.min(p, VD_CICLO_FIM - (reserva || 0)) : p; }
function vd_restante_() { return VD_CICLO_FIM ? VD_CICLO_FIM - Date.now() : Infinity; }

/* ============================ CONFIG ============================ */

function vd_prop_(k, padrao) {
  var v = PropertiesService.getScriptProperties().getProperty(k);
  return (v === null || v === '') ? padrao : v;
}
// 15/10/2026 (CiliaApi.gs): teste no quadro TESTE numa execução própria (gatilho único) — o quadro forçado vale só nela
var VD_BOARD_FORCA = '';
function vd_board_() { return VD_BOARD_FORCA || vd_prop_('VD_BOARD', VD.BOARD_PADRAO); }
/** 16/10/2026: comportamentos da versão 2.0 no robô/servidor — sempre no TESTE; no principal com VD_V2_PRINCIPAL (virada 17/10/2026, OK do
 *  Weslley às 03h57: "faça já"). Voltar: VD_V2_PRINCIPAL = false (ou a propriedade VD_V2=NAO) + tirar o principal de QUADROS_V2 no powerup/config.js. */
var VD_V2_PRINCIPAL = true;
/** 19/10/2026 (revisão completa do fluxo, Weslley: "fazer antes"): ajustes de dados da revisão — aviso de compra antecipada some quando a
 *  compra é cancelada/devolvida; cotação nova idêntica a uma que já está no card não duplica. Sempre no TESTE; no principal só com
 *  VD_AJUSTES_1910=SIM (depois do OK do Weslley). 20/10/2026 00h10: ligado no principal (Weslley); voltar: propriedade VD_AJUSTES_1910=NAO. */
function vd_ajustes1910_() { try { return vd_board_() === VD.BOARD_PADRAO || vd_prop_('VD_AJUSTES_1910', 'SIM') === 'SIM'; } catch (e) { return false; } }
function vd_v2_() { try { return vd_board_() === VD.BOARD_PADRAO || (VD_V2_PRINCIPAL && vd_prop_('VD_V2', 'SIM') !== 'NAO'); } catch (e) { return false; } }
function vd_modo_() { return vd_prop_('VD_MODO', 'ATIVO'); }
function vd_ligado_() { return vd_prop_('VD_LIGADO', 'SIM') !== 'NAO'; }

function vd_ligar() { PropertiesService.getScriptProperties().setProperty('VD_LIGADO', 'SIM'); }
function vd_desligar() { PropertiesService.getScriptProperties().setProperty('VD_LIGADO', 'NAO'); }
function vd_modoObservar() { PropertiesService.getScriptProperties().setProperty('VD_MODO', 'OBSERVAR'); }
function vd_modoAtivo() { PropertiesService.getScriptProperties().setProperty('VD_MODO', 'ATIVO'); }

/* ============================ TRELLO ============================ */

function vd_cred_() {
  var p = PropertiesService.getScriptProperties();
  return { key: p.getProperty('TRELLO_KEY'), token: p.getProperty('TRELLO_TOKEN') };
}

function vd_auth_(tokenUsuario) {
  var c = vd_cred_();
  return 'OAuth oauth_consumer_key="' + c.key + '", oauth_token="' + (tokenUsuario || c.token) + '"';
}

/** Chamada à API do Trello. opts: {method, query, payload, multipart}. tokenUsuario opcional. */
var VD_SEM_MENCOES = false;   // 15/10/2026: execução de teste no quadro TESTE — comentários sem notificar ninguém
/**
 * 17/10/2026 (teste das cópias): várias escritas independentes em paralelo (fetchAll, de 10 em 10). Card com 39 peças levava
 * ~20 s na compra/recebimento (uma escrita de checklist por vez). itens = [{caminho, opts}] — mesmas regras do vd_api_
 * (licença da trava de checklist antes e depois). Devolve as respostas na ordem; erro em alguma = exceção depois do lote.
 */
function vd_apiLote_(itens, tokenUsuario) {
  var out = [], erro = null;
  for (var i0 = 0; i0 < itens.length; i0 += 10) {
    var parte = itens.slice(i0, i0 + 10);
    var reqs = parte.map(function (it) {
      var o = it.opts || {}, q = o.query || {};
      var url = 'https://api.trello.com/1' + it.caminho;
      var qs = Object.keys(q).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&');
      if (qs) url += (url.indexOf('?') < 0 ? '?' : '&') + qs;
      var r = { url: url, method: o.method || 'get', muteHttpExceptions: true, headers: { Authorization: vd_auth_(tokenUsuario) } };
      if (o.payload) { r.contentType = 'application/json'; r.payload = JSON.stringify(o.payload); }
      if (r.method !== 'get' && /checkItem|checklists/i.test(it.caminho)) { try { ck_licenca_(it.caminho.split('?')[0], o.payload); } catch (e) {} }
      return r;
    });
    var rs = qt_fetchAll_(reqs);
    rs.forEach(function (r, j) {
      var it = parte[j], code = r.getResponseCode();
      if (code >= 300) { if (!erro) { erro = new Error('Trello ' + code + ' em ' + it.caminho.split('?')[0] + ': ' + r.getContentText().slice(0, 200)); erro.codigo = code; } out.push(null); return; }
      if ((it.opts || {}).method && it.opts.method !== 'get' && /checkItem|checklists/i.test(it.caminho)) { try { ck_licenca_(it.caminho.split('?')[0], it.opts.payload); } catch (e) {} }
      var t = r.getContentText(); out.push(t ? JSON.parse(t) : null);
    });
  }
  if (erro) throw erro;
  return out;
}

/* 23/12/2026 (revisão do formulário, 5º grupo): comentário que o Trello recusa. Quase todo envio grava o card e depois comenta dentro de um
 * try — a recusa sumia e a equipe não era avisada. Num só lugar, para todas as telas: tenta de novo uma vez (o texto igual de há pouco
 * não repete) e, se não entrar, o doPost devolve `semComentario` e a tela final avisa. O ciclo do robô não passa por aqui. */
var VD_NO_FORM = false, VD_COMENT_DUVIDA = false, VD_COMENT_FALHOU = [];   // textos que não entraram: a tela oferece para copiar
function vd_comentarDeNovo_(caminho, opts, texto, token, e) {
  if (!VD_NO_FORM || opts.deNovo) return null;
  var c = e && e.codigo;
  var talvez = !c || c >= 500;   // a resposta se perdeu: pode ter entrado
  if ((talvez || c === 429) && !qt_ehErroDeCota_(e) && !VD_COMENT_FALHOU.length) {   // já falhou um neste envio: não segura a tela de novo
    Utilities.sleep(1500);
    try { return vd_api_(caminho, { method: 'post', payload: { text: texto }, deNovo: talvez ? 'talvez' : 'recusado' }, token); } catch (e2) { console.log('comentário, 2ª tentativa: ' + e2); if (e2 && (e2.duvida || !e2.codigo || e2.codigo >= 500)) VD_COMENT_DUVIDA = true; }
  } else if (talvez && !qt_ehErroDeCota_(e)) VD_COMENT_DUVIDA = true;
  VD_COMENT_FALHOU.push(String(texto));
  return null;
}
function vd_api_(caminho, opts, tokenUsuario) {
  opts = opts || {};
  var txtCm = '', deNovo = null;   // comentário como veio, antes de assinar
  var url = 'https://api.trello.com/1' + caminho;
  var q = opts.query || {};
  var qs = Object.keys(q).map(function (k) {
    return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]);
  }).join('&');
  if (qs) url += (url.indexOf('?') < 0 ? '?' : '&') + qs;
  var params = {
    method: opts.method || 'get',
    muteHttpExceptions: true,
    headers: { Authorization: vd_auth_(tokenUsuario) }
  };
  if (opts.multipart) {
    params.payload = opts.multipart;
  } else if (opts.payload) {
    if (params.method === 'post' && /\/actions\/comments/.test(caminho) && opts.payload.text) {
      txtCm = opts.payload.text;
      try { if (typeof vdf_assinarComentario_ === 'function') opts.payload.text = vdf_assinarComentario_(opts.payload.text, tokenUsuario); } catch (e) {}   // "@fulano registrou compra" (26/10/2026)
      try { opts.payload.text = es_filtrarMencoes_(opts.payload.text); } catch (e) {}
      try { opts.payload.text = tst_filtrarMencoes_(caminho, opts.payload.text); } catch (e) {}   // card do teste completo: ninguém é notificado
      if (VD_SEM_MENCOES) opts.payload.text = String(opts.payload.text).replace(/(^|[^A-Za-z0-9_.])@([A-Za-z0-9_.\-]{3,})/g, '$1👤$2');   // teste (CiliaApi.gs): ninguém é notificado
    }
    params.contentType = 'application/json';
    params.payload = JSON.stringify(opts.payload);
    // 20/10/2026 (Weslley, UNI0001: FALTA DADOS 2x em 6 s): duas execuções (formulário + ciclo do robô) podiam comentar o mesmo
    // texto no mesmo card ao mesmo tempo. Antes de comentar, olha os últimos comentários do card: texto idêntico há menos de
    // 3 min = não comenta de novo (devolve o que já existe). Desligar: COMENT_DEDUPE = NAO.
    var mCm = params.method === 'post' && opts.payload.text && caminho.match(/^\/cards\/([^\/?]+)\/actions\/comments/);
    if (mCm && !opts.semDedupe && (opts.deNovo || vd_prop_('COMENT_DEDUPE', 'SIM') !== 'NAO')) {
      try {
        var ult = vd_api_('/cards/' + mCm[1] + '/actions', { cru: true, query: { filter: 'commentCard', limit: 5, fields: 'data,date' } }, tokenUsuario) || [];
        var txtNovo = String(opts.payload.text).trim(), igual = null;
        ult.forEach(function (a) {
          if (igual || !a || !a.data) return;
          if (String(a.data.text || '').trim() === txtNovo && Date.now() - new Date(a.date).getTime() < 3 * 60 * 1000) igual = a;
        });
        if (igual) { console.log('comentário repetido evitado em ' + mCm[1]); return igual; }
      } catch (eD) {
        console.log('dedupe comentário: ' + eD);
        if (opts.deNovo === 'talvez') { eD.duvida = true; throw eD; }   // sem poder conferir, repetir faria dois iguais
      }
    }
  }
  // escrita em checklist: licença ANTES (o ciclo da trava pode ler entre a escrita e a resposta) e de novo depois
  var ehCk = params.method !== 'get' && !opts.semLicenca && /checkItem|checklists/i.test(caminho);
  if (ehCk) { try { ck_licenca_(caminho.split('?')[0], opts.payload); } catch (e) {} }
  var r;
  try { r = qt_fetch_(url, params); }
  catch (eF) { if (txtCm && (deNovo = vd_comentarDeNovo_(caminho, opts, txtCm, tokenUsuario, eF))) return deNovo; throw eF; }
  var code = r.getResponseCode();
  if (code >= 300) {
    var e = new Error('Trello ' + code + ' em ' + caminho.split('?')[0] + ': ' + r.getContentText().slice(0, 200));
    e.codigo = code;
    if (txtCm && (deNovo = vd_comentarDeNovo_(caminho, opts, txtCm, tokenUsuario, e))) return deNovo;
    throw e;
  }
  // escrita oficial em checklist: licença para a trava de checklist não desfazer
  if (params.method !== 'get' && !opts.semLicenca && /checkItem|checklists/i.test(caminho)) { try { ck_licenca_(caminho.split('?')[0], opts.payload); } catch (e) {} }
  var t = r.getContentText();
  var out = t ? JSON.parse(t) : null;
  if (params.method === 'get' && !opts.cru && t && t.indexOf('"desc"') >= 0) {
    try { out = vd_trocarPelaCompleta_(out); } catch (e) { console.log('vitrine/troca: ' + e); }
  }
  return out;
}

function vd_listas_(board) {
  // cache de 10 min: todo módulo do ciclo pedia as listas de novo (12+ chamadas por minuto só nisso)
  var cache = null, k = 'vd_listas_' + board;
  try { cache = CacheService.getScriptCache(); var c = cache.get(k); if (c) return JSON.parse(c); } catch (e) {}
  var ls = vd_api_('/boards/' + board + '/lists', { query: { fields: 'name' } });
  var m = {};
  ls.forEach(function (l) { m[vd_nomeColuna_(l.name)] = l.id; });
  try { if (cache) cache.put(k, JSON.stringify(m), 600); } catch (e) {}
  return m;
}
var VD_ACOES = null;   // histórico do quadro desta execução: { board, desde (ms), lista (mais nova primeiro), cheio }
/**
 * Histórico do quadro compartilhado pelo ciclo (06/10/2026): UMA consulta por execução (tudo dos últimos 20 min, até
 * 1000 ações) e cada módulo filtra em memória — antes eram 6–7 consultas iguais por minuto (≈ 9 mil chamadas/dia).
 * q = a mesma query de sempre {filter, since, before, limit, fields, memberCreator_fields}. Cai na consulta direta quando:
 * VD_ACOES_COMPARTILHADAS = NAO, `since` é id de ação que não está na janela, a janela não cobre o `since`, ou veio cheia.
 */
function vd_acoesQuadro_(board, q) {
  q = q || {};
  // 10/10/2026: com `since`, o Trello devolve as N mais NOVAS — com limit 100 e o quadro parado por horas, as ações mais antigas
  // da janela ficavam para trás e os marcadores (ST/FAT/CK) pulavam por cima delas. Direto no Trello o limite sobe para 1000.
  var direto = function () { var qq = {}; Object.keys(q).forEach(function (k) { qq[k] = q[k]; }); if (qq.since && qq.limit && qq.limit < 1000) qq.limit = 1000; return vd_api_('/boards/' + board + '/actions', { cru: true, query: qq }) || []; };
  try {
    if (vd_prop_('VD_ACOES_COMPARTILHADAS', 'SIM') === 'NAO') return direto();
    if (!VD_ACOES || VD_ACOES.board !== board) {
      // janela: 20 min, ou desde a marca mais antiga dos módulos (quadro parado à noite: as marcas ficam para trás), até 2 h
      var desdeMs = Date.now() - 20 * 60000, piso = Date.now() - 2 * 3600000;   // janela maior que 2 h pesa o ciclo (1,5–5 s medidos em 06/10): marca mais velha vai direto
      ['TR_ACT', 'ST_ULTIMA', 'EXC_ULTIMA', 'FAT_ULTIMA', 'CP_ACT', 'NU_ACT', 'CK_DESDE'].forEach(function (n) {
        var v = vd_marca_(n), t = Date.parse(v);
        if (isNaN(t) && /^[0-9a-f]{24}$/i.test(String(v || ''))) t = parseInt(String(v).slice(0, 8), 16) * 1000 - 1000;   // id de ação: data embutida
        if (!isNaN(t) && t < desdeMs) desdeMs = Math.max(t - 5000, piso);
      });
      var lista = vd_api_('/boards/' + board + '/actions', { cru: true, query: { since: new Date(desdeMs).toISOString(), limit: 1000, fields: 'data,date,type,idMemberCreator', memberCreator: 'true', memberCreator_fields: 'username,fullName' } }) || [];   // idMemberCreator: a proteção contra exclusão confere se foi administrador (faltou em 06/10 e recriou card do Weslley)
      VD_ACOES = { board: board, desde: desdeMs, lista: lista, cheio: lista.length >= 1000 };
    }
    if (VD_ACOES.cheio) return direto();
    var base = VD_ACOES.lista, sinceMs = Date.parse(q.since);
    if (q.since && isNaN(sinceMs)) {   // since por id de ação (trava de checklist): só o que veio depois dele
      var ix = -1; base.forEach(function (a, i) { if (ix < 0 && a.id === q.since) ix = i; });
      if (ix >= 0) { base = base.slice(0, ix); sinceMs = NaN; }
      else {
        // id fora da janela: se a data embutida no id é anterior ao início da janela, tudo o que está nela veio depois
        var tId = /^[0-9a-f]{24}$/i.test(String(q.since)) ? parseInt(String(q.since).slice(0, 8), 16) * 1000 : NaN;
        if (isNaN(tId) || tId + 1000 >= VD_ACOES.desde) return direto();
        sinceMs = NaN;
      }
    } else if (!isNaN(sinceMs) && sinceMs < VD_ACOES.desde) return direto();
    var tipos = String(q.filter || 'all').split(',').filter(String), beforeMs = q.before ? Date.parse(q.before) : NaN;
    var out = base.filter(function (a) {
      var t = Date.parse(a.date);
      if (!isNaN(sinceMs) && !(t > sinceMs)) return false;
      if (!isNaN(beforeMs) && !(t < beforeMs)) return false;
      return tipos[0] === 'all' || tipos.some(function (f) { return vd_acaoBate_(a, f); });
    });
    return (q.limit && !q.since) ? out.slice(0, q.limit) : out;   // com `since` vai tudo o que há na janela (ver `direto`)
  } catch (e) { console.log('ações compartilhadas: ' + e); return direto(); }
}
/** "updateCard:idList" = updateCard em que data.old.idList existe (regra do filtro do Trello). */
function vd_acaoBate_(a, f) {
  var p = String(f).split(':'), d = a.data || {};
  if (a.type !== p[0]) return false;
  if (p.length < 2) return true;
  return !!(d.old && Object.prototype.hasOwnProperty.call(d.old, p[1]));
}
/** Nome canônico da coluna (o quadro principal usa "FALTA DADOS PARA COTAÇÃO", o TESTE "...COTAR"). */
function vd_nomeColuna_(n) {
  var s = String(n || '').trim().toUpperCase();
  if (/^FALTA DADOS PARA COTA/.test(s)) return 'FALTA DADOS PARA COTAR';
  return s;
}

/* ============================ TEXTO ============================ */

function vd_limpar_(s) {
  return String(s || '')
    .replace(/\\([\\\x60*_{}\[\]()#+\-.!|>~])/g, '$1')
    .replace(/\*\*|__/g, '')
    .replace(/ /g, ' ')
    .split('\n').map(function (l) { return l.replace(/^[\s*_]+/, '').replace(/[\s*_]+$/, ''); }).join('\n');
}

function vd_semAcento_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
}

/** Divide a descrição: bloco do consultor (antes do marcador) e resto (cotação). */
function vd_dividir_(desc) {
  var linhas = String(desc || '').split('\n');
  for (var i = 0; i < linhas.length; i++) {
    if (/^\s*[\\*_]*={2,}\s*COTA[ÇC][ÃA]O/i.test(vd_limpar_(linhas[i]))) {
      return { bloco: linhas.slice(0, i).join('\n'), resto: linhas.slice(i).join('\n'), temMarcador: true };
    }
  }
  return { bloco: String(desc || ''), resto: '', temMarcador: false };
}

function vd_campo_(txt, rotulos) {
  var re = new RegExp('^\\s*(?:' + rotulos + ')\\s*[:\\-–]\\s*(.*)$', 'im');
  var m = vd_limpar_(txt).match(re);
  if (m && /^OBS/.test(rotulos) && m[0].trim().indexOf('\n') < 0) return m[1].trim();   // observação que começa com "PEÇA:" ou "COR:" é texto da pessoa, não outro campo
  var v = m ? m[1].trim() : '';   // 31/12/2026: campo vazio pegava a linha de baixo (ANO vazio virava CHASSI: 9BW…)
  return /^(MODELO|VE[IÍ]CULO|ANO[^:]{0,25}|MOTOR[^:]{0,12}|VERS[ÃA]O|CHASSIS?|PLACA|COR|SEGURADORA|SINISTRO|ORDEM|UNIDADE|TIPO|PE[ÇC]AS?)\s*:/i.test(v) ? '' : v;
}

var VD_ROT = {
  modelo: 'MODELO|VE[IÍ]CULO',
  ano: 'ANO(?:\\s*FAB(?:RICA[ÇC][ÃA]O)?\\s*/\\s*MOD(?:ELO)?)?|ANO\\s*/\\s*MODELO',
  motor: 'MOTOR\\s*/\\s*VERS[ÃA]O|MOTOR|VERS[ÃA]O',
  chassi: 'CHASSI|CHASSIS',
  placa: 'PLACA'
};

/* ============================ VALIDADORES ============================ */

function vd_normPlaca_(p) {
  return String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
/** Placa antiga AAA1234 <-> Mercosul AAA1C34 são o mesmo carro. */
function vd_placaMercosul_(p) {
  p = vd_normPlaca_(p);
  if (/^[A-Z]{3}\d{4}$/.test(p)) return p.slice(0, 4) + 'ABCDEFGHIJ'.charAt(+p.charAt(4)) + p.slice(5);
  return p;
}
function vd_mesmaPlaca_(a, b) {
  return !!a && !!b && vd_placaMercosul_(a) === vd_placaMercosul_(b);
}
function vd_placaValida_(p) {
  return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(vd_normPlaca_(p));
}
/** Placa do Paraguai (ABCD123) ou da Argentina (AB123CD) no formato Mercosul -> 'PY' | 'AR' | '' (13/10/2026).
 *  Só vale quando o campo PLACA traz o país marcado, ex.: "ABCD123 (PY)" — nunca é procurada solta no texto. */
function vd_placaEstrangeira_(p) {
  p = vd_normPlaca_(p);
  if (/^[A-Z]{4}\d{3}$/.test(p)) return 'PY';
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(p)) return 'AR';
  return '';
}
function vd_placaDoTexto_(s) {
  var m = String(s || '').toUpperCase().match(/\b([A-Z]{3})[\s\-]?(\d[A-Z0-9]\d{2})\b/);
  return m ? m[1] + m[2] : '';
}

function vd_normChassi_(c) {
  return String(c || '').toUpperCase().replace(/[\s.\-]/g, '');
}
/** 04/11/2026 (Weslley; Fusca 1980 ICT9375, Sidi: "chassi do Fusca são 6 dígitos, no Trello tem que ser 17"): carro de até
 *  1980 não tem chassi de 17 (o padrão VIN é de 1981) — aceita o chassi curto como está (5 a 17 letras/números, pode ter
 *  I/O/Q), sem zeros à esquerda. Com `ano` em branco ou de 1981 em diante, vale a regra dos 17. */
function vd_anoAntigo_(ano) { var m = String(ano || '').match(/\b(19[5-7]\d|1980)\b/); return !!m && !/\b(198[1-9]|199\d|20[0-4]\d)\b/.test(String(ano || '')); }
function vd_chassiValido_(c, ano) {
  c = vd_normChassi_(c);
  if (ano && vd_anoAntigo_(ano)) return /^[A-Z0-9]{5,17}$/.test(c) && /\d/.test(c);
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(c) && /[A-Z]/.test(c) && /\d{4}$/.test(c);
}

function vd_anoValido_(a) {
  var anos = String(a || '').match(/(19[5-9]\d|20[0-4]\d)/g);   // 04/11/2026: carro antigo (1950+) também é ano válido
  return !!anos;
}

function vd_tipoNorm_(t) {
  var s = vd_semAcento_(t).replace(/[^A-Z]/g, '');
  if (!s) return '';
  if (/^GENUIN/.test(s)) return 'GENUÍNO';
  if (/^ORIGINAL/.test(s)) return 'ORIGINAL';
  if (/^PARALEL/.test(s)) return 'PARALELO';
  if (/^USAD/.test(s)) return 'USADO';
  return '?' + String(t).trim();
}

function vd_tipoNormPedido_(t) {
  var s = vd_semAcento_(t).replace(/[^A-Z]/g, '');
  if (/^PART/.test(s)) return 'PARTICULAR';
  if (/^RET/.test(s)) return 'RETORNO';   // 09/10/2026, Weslley: 3º tipo — retorno (oficina paga)
  if (/^SEG/.test(s)) return 'SEGURADORA';
  return '';
}
/** PARTICULAR e RETORNO não têm seguradora: sem orçamento obrigatório, código opcional; o lugar da seguradora no título/descrição leva o tipo. */
function vd_semSeguradora_(t) { return t === 'PARTICULAR' || t === 'RETORNO'; }
/** Rótulo que vai no cabeçalho: PARTICULAR/RETORNO, ou o nome da seguradora; vidraçaria/rede particular mantém o nome (PILKINGTON). */
function vd_rotuloSeguradora_(tipo, seg) { return tipo === 'PARTICULAR' ? (vd_pagadorParticular_(seg) || 'PARTICULAR') : tipo === 'RETORNO' ? 'RETORNO' : seg; }
/** 10/11/2026 (Weslley, TBX4I16 T-Cross): PILKINGTON, CARGLASS, AUTOGLASS e MAXPAR mandam serviço mas não são seguradora —
 *  o pedido é PARTICULAR (sem orçamento Cilia/HDI/Websoma obrigatório, nº da ordem opcional, cotação vai para COTAÇÃO FINALIZADA
 *  e o consultor autoriza), e o nome da empresa fica no lugar da seguradora no título e no cabeçalho. Devolve o nome ou ''. */
var VD_PAGADOR_PARTICULAR = /\b(PILKINGTON|CARGLASS|AUTOGLASS|MAXPAR)\b/;
function vd_pagadorParticular_(t) { var m = vd_semAcento_(String(t || '')).toUpperCase().match(VD_PAGADOR_PARTICULAR); return m ? m[1] : ''; }

function vd_categPneu_(t) {
  var s = vd_semAcento_(t).replace(/\s+/g, ' ').trim();
  if (/^IMPORTAD/.test(s)) return 'IMPORTADO';
  if (/^1\s*[AªºO°]?\.?\s*LINHA|^PRIMEIRA LINHA/.test(s)) return '1ª LINHA';
  return '';
}

/* 02/12/2026 (Weslley, AXJ3164 — "PNEU 185/65R15 IMPORTADO" chegou cotado sem marca): em pedido de SEGURADORA o pneu precisa
 * da MARCA; só a categoria (IMPORTADO / 1ª LINHA) não basta. A regra antiga (categoria OU marca) vale só para particular
 * (pedido PARTICULAR ou peça 👤 particular) — retorno segue a antiga. Vale do AUTORIZADO COMPRA para trás; pneu já comprado
 * fica como está. Desliga com a propriedade VD_PNEU_MARCA=NAO. */
function vd_pneuMarcaLigada_() { try { return String(vd_prop_('VD_PNEU_MARCA', 'SIM')).toUpperCase() !== 'NAO'; } catch (e) { return true; } }
/** "Marca" que não é marca: IMPORT, IMP, NACIONAL, QUALQUER, SEM MARCA… (o pedido continua sem dizer qual pneu). */
function vd_marcaGenerica_(m) {
  var s = vd_semAcento_(String(m || '')).toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return !s || /^(IMP|IMPORT|IMPORTS|IMPORTADO|IMPORTADA|IMPORTADOS|NACIONAL|NACIONAIS|QUALQUER|QUALQUER UMA?|QUALQUER MARCA|DIVERSOS?|DIVERSAS?|SEM MARCA|S M|MARCA|PNEU|PNEUS|1A? LINHA|PRIMEIRA LINHA|2A? LINHA|SEGUNDA LINHA)$/.test(s);
}
/** Falta da marca do pneu em pedido de seguradora ('' = não falta). semSeg = pedido PARTICULAR/RETORNO. */
function vd_faltaMarcaPneu_(p, semSeg) {
  if (!p || !p.pneu || semSeg || p.particular || p.naoComprar || !vd_pneuMarcaLigada_()) return '';
  if (p.marca && !vd_marcaGenerica_(p.marca)) return '';
  var so = p.categoria || p.marca || '', doOrc = vd_pneuDoOrc_(p);
  if (doOrc) return '(PNEU ' + (p.medida || '?') + '): falta a marca do pneu — o orçamento traz ' + doOrc + ': confirmar marca e modelo e escrever a marca no pedido';
  return '(PNEU ' + (p.medida || '?') + '): falta a marca do pneu — pedido de seguradora precisa da marca (ex.: PIRELLI)' + (so ? '; só ' + so + ' não basta' : '');
}
/* 29/12/2026 (Weslley, TBR8I78 — "PNEU 185/65R15 GOODYEAR" do complemento foi direto para cotação: a marca lida do PDF valia
 * como informada e ninguém da casa viu o pneu; "sempre confirmar"): pneu de SEGURADORA que o ROBÔ lê do orçamento entra SEM a
 * marca, com a marca e o modelo do orçamento na observação ("OBS: ORÇAMENTO: GOODYEAR EFFICIENTGRIP"). A regra de 02/12 (acima)
 * segura o card em FALTA DADOS até alguém escrever a marca no formulário — escrever é confirmar. Vale para o complemento, o
 * 1º orçamento e o card aberto pela Rotina; não vale para particular, retorno, 🚫 não comprar e o que a pessoa digita no
 * formulário. Pneu que já estava no card não muda. Desliga com a propriedade VD_PNEU_CONFIRMA=NAO. */
function vd_pneuConfirmaLigada_() { try { return vd_pneuMarcaLigada_() && String(vd_prop_('VD_PNEU_CONFIRMA', 'SIM')).toUpperCase() !== 'NAO'; } catch (e) { return true; } }
/** Marca e modelo do pneu como estão no orçamento, sem "PNEU" nem a medida ("PNEU PIRELLI P7 185 65 R15" → "PIRELLI P7"). */
function vd_pneuTextoOrc_(p) {
  var marca = String(p.marca || '').trim().toUpperCase();
  var t = String(p.descricaoOrc || '').toUpperCase().replace(/\b(?:JOGO DE |KIT )?PNEUS?\b/, ' ').replace(/\d{3}\s*[\/ ]\s*\d{2}\s*(?:Z?R|\/\s*Z?R?)\s*\d{2}/, ' ')
    .replace(/[|·*_\n]/g, ' ').replace(/\s+/g, ' ').trim();
  return (t.indexOf(marca) >= 0 ? t : marca).slice(0, 80).trim();
}
/** Pneu lido pelo robô → sem a marca, à espera da confirmação. Devolve outra peça (não mexe na original). semSeg = PARTICULAR/RETORNO. */
function vd_pneuAConfirmar_(p, semSeg) {
  if (!p || !p.pneu || semSeg || p.particular || p.naoComprar || !p.marca || vd_marcaGenerica_(p.marca) || !vd_pneuConfirmaLigada_()) return p;
  return Object.assign({}, p, { marca: '', obs: ('ORÇAMENTO: ' + vd_pneuTextoOrc_(p) + (p.obs ? ' · ' + p.obs : '')).slice(0, 120) });
}
/** Marca/modelo do orçamento guardados na observação do pneu que ainda está sem marca ('' = não há). */
function vd_pneuDoOrc_(p) {
  var m = p && p.pneu && !p.marca ? String(p.obs || '').match(/^OR[ÇC]AMENTO:\s*([^·]+)/i) : null;
  return m ? m[1].trim() : '';
}
/** Devolve o teste "este pneu já foi comprado?" (linha COMPRADO: … PNEU <medida> … na descrição). Pneu comprado fica como está.
 *  31/12/2026 (revisão, ZZT9A16): a compra pela aba Compra não escreve mais "COMPRADO:" na descrição — vira item do checklist
 *  PAGAS. Sem olhar o PAGAS, o pneu comprado pelo formulário era tratado como não comprado (a varredura devolvia o card a
 *  FALTA DADOS e o pedido recusava qualquer edição). pagas = nomes dos itens dos checklists PAGAS* do card (vdf_itensPagas_);
 *  item "↩" (compra em devolução) não conta. */
function vd_pneuCompradoFn_(desc, pagas) {
  var nz = function (x) { return vd_semAcento_(String(x || '')).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var compradas = null;
  // 31/12/2026 (3ª rodada): o item pode estar no formato antigo do quadro ("FORN - [CÓD] PNEU … - R$", "2 PNEU …") e a medida
  // escrita de outro jeito ("185/65/15", "185/65 R15"): vale o item que fala de PNEU e traz a mesma medida (vd_medidaNorm_)
  var noPagas = (pagas || []).filter(function (n) { return !/↩/.test(String(n || '')); }).map(function (n) { return vd_semAcento_(String(n || '')); }).filter(function (n) { return /(^|[^A-Z])PNEUS?([^A-Z]|$)/.test(n); });
  return function (p) {
    if (!p || !p.pneu) return false;
    if (compradas === null) { try { compradas = vd_comprasDaDescricao_(desc).map(function (c) { return [nz(c.descricao || ''), nz((c.codigo || '') + (c.descricao || ''))]; }); } catch (e) { compradas = []; } }
    var k = 'PNEU' + nz(p.medida), m = vd_medidaNorm_(p.medida);
    if (k === 'PNEU') return false;
    // a palavra PNEU e a medida têm de estar no mesmo trecho do item ("CALOTA 185/65R15 - PNEUS ZETA" não é pneu)
    // 4ª rodada: o trecho da peça tem de COMEÇAR por PNEU (antes dele só quantidade e código) — "VALVULA DE PNEU 185/65R15" e
    // "CAMARA DE AR PNEU 185/65 15" são acessórios, não o pneu
    var comeca = /^\s*(?:\d+\s*X?\s+)?(?:\[[^\]]*\]\s*|[A-Z0-9.\/-]*\d[A-Z0-9.\/-]*\s+)?PNEUS?([^A-Z]|$)/;
    return compradas.some(function (c) { return c[0].indexOf(k) === 0 || c[1].indexOf(k) === 0; }) || (!!m && noPagas.some(function (n) { return n.split(/\s+-\s+/).some(function (t) { return comeca.test(t) && vd_medidasDoTexto_(t).indexOf(m) >= 0; }); }));
  };
}
/** 31/12/2026 (3ª rodada): coluna do card que sai de FALTA DADOS só porque o pneu sem marca já estava comprado. '' = regra de
 *  sempre (EM COTAÇÃO: ainda há peça por cotar). Peça cotada sem autorização → PENDENTE AUTORIZAR; tudo autorizado ou comprado →
 *  AUTORIZADO COMPRA (de lá a reavaliação normal leva adiante se tudo já foi comprado). */
function vd_destinoPneuPago_(card, an, pagas, ctx) {
  var noPagas = function (x) { var k = vd_chavePeca_(x); return !!k && (pagas || []).some(function (n) { return vd_casaPaga_(n, k); }); };
  var abertas = (an.pecas || []).filter(function (x) { return !x.naoComprar && !noPagas(x); });
  var semCot = vd_pecasSemCotacao_(card);
  if (abertas.some(function (x) { return semCot.indexOf(vd_nomePeca_(x)) >= 0; })) return '';
  var auts = vd_autorizacoesDaDescricao_(card.desc, an.pecas);
  var dest = abertas.some(function (x) { return !auts.some(function (a) { return a.chave === vd_chavePeca_(x); }); }) ? VDF_LISTA_PENDENTE : VDF_LISTA_AUTORIZADO;
  return ctx.listas[dest] ? dest : '';
}
/** Medida do pneu num formato só: "185/65R15", "185/65 R15", "185/65/15", "185 65 15", "185/65ZR15" → "185/65/15" ('' = não é medida). */
function vd_medidaNorm_(t) { return vd_medidasDoTexto_(t)[0] || ''; }
/** Todas as medidas de pneu escritas num texto, já normalizadas. */
function vd_medidasDoTexto_(t) {
  // 4ª rodada: aceita "185/65-15"; só vale número com cara de pneu (largura 125–355 terminada em 5, perfil 25–95 de 5 em 5, aro
  // 10–24) — código de peça como "8K0 941 03 04" não é medida
  var out = [], re = /(^|[^0-9.,])(\d{3})\s*[\/ ]\s*(\d{2})\s*(?:\/\s*Z?R?|-\s*Z?R?|Z?R|\s)\s*(\d{2})(?![0-9,.])/g, m, s = vd_semAcento_(String(t || '')).toUpperCase();
  while ((m = re.exec(s))) { var w = +m[2], pf = +m[3], ar = +m[4]; if (w >= 125 && w <= 355 && w % 10 === 5 && pf >= 25 && pf <= 95 && pf % 5 === 0 && ar >= 10 && ar <= 24) out.push(m[2] + '/' + m[3] + '/' + m[4]); }
  return out;
}
/** Assinatura do pneu sem a categoria/marca (3º campo): "PNEU|185/65R15|IMPORTADO|QTD 2" → "PNEU|185/65R15|QTD 2". '' = não é pneu. */
function vd_sigPneuSemMarca_(sig) {
  var t = String(sig || '').split('|');
  if (!/^PNEUS?$/.test(t[0] || '')) return '';
  if (t.length > 2 && !/^(QTD|COMPLEMENTO|COMPL|PARTICULAR|NAO COMPRAR)\b/.test(t[2])) t.splice(2, 1);
  return t.join('|').replace(/\s+/g, '');
}
/** Põe a falta da marca na peça (no lugar da "falta categoria … ou marca"). n = número do item; rotulo troca "item n". */
function vd_aplicarMarcaPneu_(p, semSeg, n, rotulo) {
  var f = vd_faltaMarcaPneu_(p, semSeg);
  if (!f) return p;
  p.faltas = (p.faltas || []).filter(function (x) { return !/falta categoria/i.test(x); });
  p.faltas.push((rotulo || ('item ' + n)) + ' ' + f);
  return p;
}
/** Pneus de seguradora sem marca e ainda não comprados num card que já passou da cotação. */
function vd_pneusSemMarca_(card) {
  if (!vd_pneuMarcaLigada_() || !/PNEU/i.test(card.desc || '')) return [];
  try { if (vd_ehVitrineSemCompleta_(card.desc)) return []; } catch (e) {}
  var an = vd_analisar_(card.desc, card.name, card.checklists ? { pagas: vdf_itensPagas_(card) } : null);
  var semSeg = vd_semSeguradora_(an.dados.tipo);
  try { semSeg = semSeg || vdf_ehParticular_(card, an); } catch (e) {}
  if (semSeg) return [];
  // vd_analisar_ já deixa de fora o pneu comprado: sobra na peça só a falta de quem ainda não foi comprado
  return an.pecas.filter(function (p) { return (p.faltas || []).some(function (f) { return /falta a marca do pneu/.test(f); }); });
}
/** 31/12/2026 (ZZT9A16): o mesmo, para quem vai AGIR no card (varredura do ciclo, trava da autorização/compra). A compra pelo
 *  formulário fica no checklist PAGAS e o card do ciclo vem sem checklists: só quando sobrou pneu sem marca é que lê os checklists
 *  (uma chamada, só nos cards candidatos). Falha de leitura sobe: quem chama não mexe no card. */
function vd_pneusSemMarcaCard_(card) {
  var sem = vd_pneusSemMarca_(card);
  if (sem.length && !card.checklists) {
    var ck = vd_api_('/cards/' + card.id + '/checklists', { query: { checkItem_fields: 'name,state' } }) || [];
    var comprado = vd_pneuCompradoFn_('', vdf_itensPagas_({ checklists: ck }));
    sem = sem.filter(function (p) { return !comprado(p); });
  }
  return sem;
}
/** Ciclo do robô: card em PENDENTE AUTORIZAR / COTAÇÃO FINALIZADA / AUTORIZADO COMPRA com pneu de seguradora sem marca volta
 *  para FALTA DADOS; o aviso ⚠️ sai pela conferência normal da coluna (no ciclo seguinte), com o link do formulário. */
function vd_pneuSemMarcaVarrer_(cards, ctx, out) {
  if (!ctx.modoAtivo || !vd_pneuMarcaLigada_()) return 0;
  var idFalta = ctx.listas[VD.LISTA_FALTA]; if (!idFalta) return 0;
  var alvo = [VDF_LISTA_PENDENTE, VDF_LISTA_FINALIZADA, VDF_LISTA_AUTORIZADO].map(function (n) { return ctx.listas[n]; }).filter(String);
  var props = PropertiesService.getScriptProperties(), n = 0;
  (cards || []).forEach(function (c) {
    if (Date.now() > ctx.prazo || !c || alvo.indexOf(c.idList) < 0 || vd_legado_(c.id)) return;
    if (/^\s*AVISO\b/i.test(c.name || '') || /NOVO PEDIDO DE PE[ÇC]A/i.test(c.name || '')) return;
    var sem = []; try { sem = vd_pneusSemMarcaCard_(c); } catch (e) { console.log('pneu sem marca: ' + e); return; }   // 31/12/2026: olha o PAGAS
    if (!sem.length) return;
    var nomeL = ''; Object.keys(ctx.listas).forEach(function (k) { if (ctx.listas[k] === c.idList) nomeL = k; });
    try {
      props.deleteProperty('VD_NOVAS_' + c.id);   // conferência completa em FALTA DADOS (não só "peça nova")
      vd_mover_(c, idFalta, 'top');
      n++;
      if (out) out.push({ card: c.name, url: c.shortUrl, acao: 'pneu de seguradora sem marca (estava em ' + nomeL + ') → FALTA DADOS', faltas: sem.map(function (p) { return 'PNEU ' + p.medida; }), preenchido: [], avisos: [] });
    } catch (e) { console.log('pneu sem marca/mover: ' + e); }
  });
  return n;
}

function vd_medidaPneu_(m) {
  return /\d{3}\s*\/\s*\d{2}\s*Z?R?\s*\d{2}/i.test(String(m || ''));
}

/* ============================ PARSER ============================ */

var VD_ROT_EXTRA = {
  tipo: 'TIPO(?:\\s*D[OE]\\s*PEDIDO)?',
  cor: 'COR',
  seguradora: 'SEGURADORA',
  sinistro: 'SINISTRO|N[ºO°.]*\\s*SINISTRO',
  refat: '(?:NOTA\\s+DE\\s+)?REFATURAMENTO'   // 16/11/2026: pedido precisa de nota de refaturamento (compra com nota no CNPJ)
};

/** 16/11/2026 (Weslley: "o consultor informa se será necessário nota de refaturamento; com essa opção a compra com o CNPJ fica
 * obrigatória"): lê a linha `**REFATURAMENTO:** SIM — CNPJ WEV` do cabeçalho. Devolve {sim, cnpj} (cnpj = de qual empresa, opcional). */
function vd_refatLer_(txt) {
  var v = vd_semAcento_(String(txt || '')).toUpperCase().trim();
  if (!/^SIM\b/.test(v)) return { sim: false, cnpj: '' };
  return { sim: true, cnpj: vd_refatCnpj_(v.replace(/^SIM\b[\s\-–—:·]*/, '').replace(/^CNPJ\s*(D[AEO]S?\s+)?/, '')) };
}
/** Nome curto da empresa do CNPJ (só letras/números/espaço, até 30) — nunca o número do CNPJ. */
function vd_refatCnpj_(s) { return vd_semAcento_(String(s || '')).toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30); }
function vd_refatTexto_(cnpj) { return 'comprar com nota no CNPJ ' + (cnpj ? 'da ' + cnpj : 'da empresa'); }

/** Assinatura de uma linha de peça (para saber se é peça nova). */
function vd_sigItem_(linha) {
  // "| ORÇ R$ x" (valor da peça no orçamento), "| OBS: texto" (observação do consultor) e "| FOTO" (22/10/2026) não entram na assinatura: informativos, não travam nem contam como peça nova
  return vd_semAcento_(vd_limpar_(linha)).replace(/\s*\|\s*ORC\.?\s*R?\$?\s*[\d.,]+/gi, '').replace(/\s*\|\s*OBS\.?\s*[:\-]\s*[^|]*/gi, '').replace(/\s*\|\s*FOTO\s*(?=\||$)/gi, '').replace(/^\s*(?:\d+\s*[.)\-]|[-•*])\s*/, '').replace(/\s*\|\s*/g, '|').replace(/\s+/g, ' ').trim();
}

/** 20/10/2026 (QAX3J48): formas da assinatura sem as marcas do complementar ("| COMPL: AUTORIZADO…" e "| COMPLEMENTO dd/mm").
 *  Marcar a peça como complemento ou registrar a autorização do complementar muda a linha, mas não é peça nova —
 *  sem isto o card voltava para EM COTAÇÃO logo depois de autorizado. Só serve para comparar com a base (VD_PK2_). */
function vd_sigFormas_(sig) {
  var semStatus = String(sig || '').replace(/\|\s*COMPL(?:EMENTAR)?\s*[:\-–]\s*(?:AUTORIZADO|ANTECIPADO)[^|]*/gi, '');
  var semComp = semStatus.replace(/\|\s*COMPLEMENTO(?:\s+\d{1,2}\/\d{1,2})?\s*(?=\||$)/gi, '');
  var out = [sig];
  if (semStatus !== sig) out.push(semStatus);
  if (semComp !== semStatus) out.push(semComp);
  return out;
}

/** Impressão curta da assinatura (10 caracteres): VD_PK2_ guarda só isto — com ~650 cards no quadro principal
 *  as assinaturas inteiras estourariam o limite de ~500 KB das Propriedades. Valor antigo (texto inteiro) é convertido. */
function vd_pkH_(sig) {
  sig = String(sig || '');
  if (/^#[A-Za-z0-9+\/]{9}$/.test(sig)) return sig;
  return '#' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, sig, Utilities.Charset.UTF_8)).slice(0, 9);
}
function vd_pkSet_(cardId, sigs) { PropertiesService.getScriptProperties().setProperty('VD_PK2_' + cardId, JSON.stringify((sigs || []).map(vd_pkH_))); }

/** Linhas "do consultor" no bloco (tudo que não é cabeçalho do carro nem linha do robô). */
function vd_linhasConsultor_(bloco) {
  var out = [];
  vd_limpar_(bloco).split('\n').forEach(function (l) {
    var t = l.trim();
    if (!t) return;
    if (/^(MODELO|VE[IÍ]CULO|ANO[^:]*|MOTOR[^:]*|VERS[ÃA]O|CHASSIS?|PLACA|TIPO[^:]*|COR|SEGURADORA|SINISTRO|N[ºO°.]*\s*SINISTRO)\s*[:\-–]/i.test(t)) return;
    if (/^PE[ÇC]AS\s*:?$/i.test(t)) return;
    if (/^(FORNECIMENTO \(seguradora\)|FORNECIMENTO COMPLEMENTO|↳|Pedido enviado por|Pe[çc]as importadas pelo rob[ôo]|Or[çc]amento importado|nenhuma pe[çc]a pela oficina|\(texto que estava)/i.test(t)) return;
    if (/^[-=_]{3,}$/.test(t)) return;
    out.push(t.replace(/^\s*(?:\d+\s*[.)\-]|[-•*])\s*/, ''));
  });
  return out;
}

/** Linhas do bloco "PEÇAS:" (texto cru, sem numeração). */
function vd_linhasPecas_(bloco) {
  var linhas = vd_limpar_(bloco).split('\n');
  var ini = -1;
  for (var i = 0; i < linhas.length; i++) {
    if (/^\s*PE[ÇC]AS\s*:?\s*$/i.test(linhas[i])) { ini = i + 1; break; }
  }
  var out = { achouBloco: ini >= 0, linhas: [], idx: [], semOficina: false };   // idx = nº da linha no bloco (para reescrever)
  if (ini < 0) return out;
  for (var j = ini; j < linhas.length; j++) {
    var l = linhas[j].trim();
    if (!l) { if (out.linhas.length) break; continue; }
    if (/^(OBS|OBSERVA[ÇC][ÃA]O|PEDIDO ENVIADO|↳|FORNECIMENTO|FO\b|DADOS DO CARRO|-{3,}|={3,})/i.test(l)) break;
    if (/^NENHUMA PE[ÇC]A/i.test(l)) { out.semOficina = true; break; }
    l = l.replace(/^\s*(?:\d+\s*[.)\-]|[-•*])\s*/, '');
    if (l) { out.linhas.push(l); out.idx.push(j); }
  }
  return out;
}

/**
 * Lê a descrição e devolve {dados, pecas, faltas, div}.
 * opts.base = assinaturas de peças já aceitas (modo peça nova: só o que não está na base é conferido,
 *             e os dados do carro não são exigidos).
 */
function vd_analisar_(desc, nomeCard, opts) {
  opts = opts || {};
  var div = vd_dividir_(desc);
  var bloco = div.bloco;
  var d = {
    modelo: vd_campo_(bloco, VD_ROT.modelo),
    ano: vd_campo_(bloco, VD_ROT.ano),
    motor: vd_campo_(bloco, VD_ROT.motor),
    chassi: vd_normChassi_(vd_campo_(bloco, VD_ROT.chassi).split(/[\s(]/)[0]),
    placa: vd_normPlaca_(vd_campo_(bloco, VD_ROT.placa).split(/[\s(]/)[0]),
    pais: (vd_campo_(bloco, VD_ROT.placa).match(/\((PY|AR)\)/i) || [])[1] || '',
    tipo: vd_tipoNormPedido_(vd_campo_(bloco, VD_ROT_EXTRA.tipo)),
    cor: vd_campo_(bloco, VD_ROT_EXTRA.cor),
    seguradora: vd_campo_(bloco, VD_ROT_EXTRA.seguradora),
    sinistro: vd_campo_(bloco, VD_ROT_EXTRA.sinistro)
  };
  var refatL = vd_refatLer_(vd_campo_(bloco, VD_ROT_EXTRA.refat)); d.refat = refatL.sim ? 'SIM' : ''; d.refatCnpj = refatL.cnpj;
  if (!d.placa) d.placa = vd_placaDoTexto_(nomeCard);
  d.pais = d.pais && vd_placaEstrangeira_(d.placa) === d.pais.toUpperCase() ? d.pais.toUpperCase() : '';
  if (!d.ano && d.modelo) {
    var anosM = d.modelo.match(/\b(19[89]\d|20[0-4]\d)\b/g);
    if (anosM) d.ano = anosM.slice(0, 2).join('/');
  }
  var doOrcamento = /OR[ÇC]AMENTO IMPORTADO/i.test(vd_limpar_(bloco));
  var modoNova = !!opts.base;
  // tipo do pedido: linha TIPO, título ou etiqueta (PARTICULAR) — padrão SEGURADORA
  if (!d.tipo) d.tipo = vd_tipoNormPedido_(opts.tipo || (/\bPARTICULAR\b/i.test(nomeCard || '') ? 'PARTICULAR' : /\bRETORNO\b/i.test(nomeCard || '') ? 'RETORNO' : ''));
  // vidraçaria/rede (PILKINGTON, CARGLASS, AUTOGLASS, MAXPAR) no lugar da seguradora = PARTICULAR, mesmo que o pedido diga SEGURADORA (10/11/2026)
  var pagPart = vd_pagadorParticular_(d.seguradora) || vd_pagadorParticular_(nomeCard);
  if (pagPart && d.tipo !== 'RETORNO') { d.tipo = 'PARTICULAR'; d.pagador = pagPart; if (!d.seguradora) d.seguradora = pagPart; }
  var particular = d.tipo === 'PARTICULAR', semSeg = vd_semSeguradora_(d.tipo);

  var faltas = [];
  if (!d.placa) faltas.push('placa');
  else if (!vd_placaValida_(d.placa) && !d.pais) faltas.push('placa inválida (' + d.placa + ')');
  if (!modoNova) {
    if (semSeg) {
      // particular (carro ainda não entrou) / retorno: placa, modelo e chassi obrigatórios; ano opcional
      if (!d.modelo) faltas.push('modelo do carro');
      if (!d.chassi) faltas.push('chassi');
    } else if (!doOrcamento) {
      if (!d.modelo) faltas.push('modelo do carro');
      if (!d.ano) faltas.push('ano (fabricação/modelo)');
      if (!d.chassi) faltas.push('chassi');
    }
    if (d.ano && !vd_anoValido_(d.ano)) faltas.push('ano inválido (' + d.ano + ')');
    if (d.chassi && !vd_chassiValido_(d.chassi, d.ano)) faltas.push('chassi inválido (' + d.chassi + ' — precisa ter 17 caracteres' + (vd_anoAntigo_(d.ano) ? '; carro de até 1980 pode ter o chassi curto, escrito como está, sem zeros à esquerda' : '; carro de até 1980: informe o ano e o chassi curto como está') + ')');
  }

  var lp = vd_linhasPecas_(bloco);
  var base = opts.base || [];
  // marcar/desmarcar "| COMPLEMENTO dd/mm" numa peça que já existia não é peça nova (07/10/2026, Weslley): o card não volta a cotar
  var semComp = function (s) { return String(s || '').replace(/\|COMPLEMENTO(?: \d{1,2}\/\d{1,2})?(?=\||$)/g, ''); };
  var baseSem = base.map(semComp);
  var pecas = [], novas = [], naoComprar = [];
  // 31/12/2026: opts.pagas = itens do checklist PAGAS do card (compra pelo formulário); opts.descCompras = descrição completa
  // do card quando "desc" é só o bloco do pedido (vdf_salvar) — para achar a linha COMPRADO: do fluxo antigo
  var pneuComprado = vd_pneuCompradoFn_(opts.descCompras || desc, opts.pagas);
  var basePneu = modoNova ? baseSem.map(vd_sigPneuSemMarca_).filter(String) : [];
  lp.linhas.forEach(function (l) {
    var p = vd_analisarPeca_(l, pecas.length + 1, { codigoOpcional: semSeg });
    if (particular) p.particular = true;
    if (p.pneu && !pneuComprado(p)) vd_aplicarMarcaPneu_(p, semSeg, pecas.length + 1);   // 02/12/2026: pneu de seguradora precisa da marca (comprado fica como está)
    p.sig = vd_sigItem_(l);
    // "NÃO COMPRAR": fica só de registro — fora de cotação, autorização, compra, totais e coluna (como se não existisse)
    if (p.naoComprar) { naoComprar.push(p); return; }
    pecas.push(p);
    if (baseSem.indexOf(semComp(p.sig)) < 0) {
      // 31/12/2026 (ZZT9A16): escrever/trocar a marca de um pneu JÁ COMPRADO (mesma medida e quantidade) não é peça nova — o card
      // não volta para cotação (a compra está feita; a marca só completa o registro)
      if (p.pneu && modoNova && pneuComprado(p) && basePneu.indexOf(vd_sigPneuSemMarca_(semComp(p.sig))) >= 0) return;
      novas.push(p);
    }
  });
  if (!modoNova && !pecas.length && !naoComprar.length && !lp.semOficina) {
    faltas.push('lista de peças no padrão (use o formulário ou escreva "PEÇAS:" e uma peça por linha: CÓDIGO | DESCRIÇÃO | TIPO)');
  }
  (modoNova ? novas : pecas).forEach(function (p) { p.faltas.forEach(function (f) { faltas.push(f); }); });

  return { dados: d, pecas: pecas, novas: novas, naoComprar: naoComprar, faltas: faltas, div: div, doOrcamento: doOrcamento };
}

function vd_analisarPeca_(linha, n, opts) {
  opts = opts || {};
  var partes = linha.split('|').map(function (s) { return s.trim(); });
  var qtd = '', part = false, partPor = '', comp = false, compData = '', compStatus = '', compPor = '', nao = false, naoMotivo = '', valorOrc = '', obs = '', foto = false;
  partes = partes.filter(function (s) {
    // 22/10/2026 (Weslley): "| FOTO" = o consultor anexou foto da peça no pedido (peça particular/retorno sem código)
    if (/^FOTO$/i.test(s)) { foto = true; return false; }
    var m = s.match(/^QTD\.?\s*:?\s*(\d+)$/i);
    if (m) { qtd = m[1]; return false; }
    // observação do consultor sobre a peça (06/10/2026): "OBS: fotos em anexo" — informativa, vai para o comprador
    var mo = s.match(/^OBS\.?\s*[:\-–]\s*(.+)$/i);
    if (mo) { obs = mo[1].trim(); return false; }
    // valor líquido unitário da peça no orçamento da seguradora: "ORÇ R$ 1.234,56" (informativo; base da comparação com a cotação)
    var mv = s.match(/^OR[ÇC]\.?\s*:?\s*R?\$?\s*([\d.]+,\d{2}|\d+(?:\.\d{1,2})?)$/i);
    if (mv) { valorOrc = mv[1]; return false; }
    // peça do orçamento que NÃO vai ser comprada (consultor decidiu: recuperar, cliente já tem...): fica só de registro
    var mn = s.match(/^N[ÃA]O COMPRAR(?:\s*[:\-–]\s*(.*))?$/i);
    if (mn) { nao = true; naoMotivo = (mn[1] || '').trim(); return false; }
    // peça de orçamento complementar: "COMPLEMENTO dd/mm"
    var mc = s.match(/^COMPLEMENTO(?:\s+(\d{1,2}\/\d{1,2}))?$/i);
    if (mc) { comp = true; compData = mc[1] || ''; return false; }
    // 09/10/2026 (Weslley): situação do orçamento complementar na seguradora — "COMPL: AUTORIZADO" (seguradora autorizou e foi
    // importado no Databox) ou "COMPL: ANTECIPADO nome" (comprado antes da autorização, liberado pelo orçamentista)
    var ms = s.match(/^COMPL(?:EMENTAR)?\s*[:\-–]\s*(AUTORIZADO|ANTECIPADO)(?:\s+(.+))?$/i);
    if (ms) { compStatus = ms[1].toUpperCase(); compPor = (ms[2] || '').trim(); return false; }
    // peça particular dentro de pedido de seguradora (cliente paga): "PARTICULAR @consultor"
    var mp = s.match(/^PARTICULAR(?:\s*@\s*([\w.\-]+))?$/i);
    if (mp) { part = true; partPor = (mp[1] || '').toLowerCase(); return false; }
    return true;
  });
  // 13/10/2026 (Weslley): ADITIVO (de radiador / arrefecimento) que vem no orçamento é 🚫 não comprar por padrão — sai do
  // estoque da oficina. Só quando ninguém marcou tipo: com tipo marcado, alguém decidiu comprar e vale o que está escrito.
  if (!nao && !part && /^(?:OLEO\s+)?ADITIVO\b/.test(vd_semAcento_(partes[1] || '')) && !partes.slice(2).join('').trim()) { nao = true; naoMotivo = 'ESTOQUE DA OFICINA (PADRÃO)'; }
  // 21/10/2026 (TAW0B79, "KIT COLA BRR01" importado do orçamento): cola, adesivo, silicone e vedante são insumo da oficina, não peça
  if (!nao && !part && /^(?:KIT\s+)?(?:COLA|ADESIVO|SILICONE|VEDANTE|INSUMOS?)\b/.test(vd_semAcento_(partes[1] || '')) && !partes.slice(2).join('').trim()) { nao = true; naoMotivo = 'INSUMO DA OFICINA (PADRÃO)'; }
  if (part) opts = { codigoOpcional: true };
  if (nao) opts = { codigoOpcional: true };   // não vai ser comprada: não cobra código nem tipo
  // 17/10/2026 (teste das cópias): pneu que veio do orçamento como peça comum ("S/C | PNEU HIFLY 195/55R15 HF261 85V" ou
  // " | PNEU …") cobrava "falta o código". Pneu não tem código do Cilia: vira "PNEU | medida | marca/modelo".
  (function () {
    var i = /^PNEUS?\b/i.test(partes[0] || '') && !/^PNEUS?$/i.test(partes[0]) ? 0
      : (partes.length > 1 && !/\d{4}/.test((partes[0] || '').replace(/[^A-Z0-9]/gi, '')) && /^PNEUS?\b/i.test(partes[1] || '') ? 1 : -1);
    if (i < 0) return;
    var t = partes[i], mm = t.match(/\d{3}\s*\/\s*\d{2}\s*Z?R?\s*\d{2}/i);
    if (!mm) return;
    var resto = t.replace(/^PNEUS?\b/i, '').replace(mm[0], ' ').replace(/\s+/g, ' ').trim();
    var outros = partes.slice(i + 1);
    partes = ['PNEU', mm[0].replace(/\s+/g, '').toUpperCase()].concat(outros.length ? outros : (resto ? [resto] : []));
  })();
  var faltas = [];
  var rot;
  if (/^PNEUS?$/i.test(partes[0] || '')) {
    var medida = partes[1] || '', catMarca = partes[2] || '';
    rot = 'item ' + n + ' (PNEU ' + (medida || '?') + ')';
    if (!medida) faltas.push(rot + ': falta a medida');
    else if (!vd_medidaPneu_(medida)) faltas.push(rot + ': medida fora do padrão (ex.: 195/65R15)');
    if (!catMarca && !nao) faltas.push(rot + ': falta categoria (IMPORTADO / 1ª LINHA) ou marca');
    if (nao) faltas = [];
    return { pneu: true, medida: medida, categoria: vd_categPneu_(catMarca), marca: vd_categPneu_(catMarca) ? '' : catMarca, qtd: qtd, particular: part, partPor: partPor, complemento: comp, compData: compData, compStatus: compStatus, compPor: compPor, naoComprar: nao, naoMotivo: naoMotivo, valorOrc: valorOrc, obs: obs, foto: foto || undefined, faltas: faltas, texto: linha };
  }
  var codigo = partes[0] || '', descr = partes[1] || '', tiposTxt = partes.slice(2).join('/');
  rot = 'item ' + n + ' (' + (descr || codigo || linha).slice(0, 40) + ')';
  if (partes.length < 2) {
    faltas.push(rot + ': fora do padrão CÓDIGO | DESCRIÇÃO | TIPO');
    return { pneu: false, codigo: '', descricao: linha, tipos: [], qtd: qtd, particular: part, partPor: partPor, complemento: comp, compData: compData, compStatus: compStatus, compPor: compPor, naoComprar: nao, naoMotivo: naoMotivo, valorOrc: valorOrc, obs: obs, foto: foto || undefined, faltas: faltas, texto: linha };
  }
  // 13/10/2026 (Weslley): "ACESSORIO" no lugar do código = peça que nem o Cilia tem código — vale, não cobra; a peça fica
  // identificada pela descrição (vários acessórios no mesmo pedido não se confundem) e a linha continua "ACESSORIO | …"
  var acessorio = vd_ehAcessorio_(codigo);
  var semCodigo = vd_codigoVazio_(codigo);
  if (semCodigo && !opts.codigoOpcional && !acessorio) faltas.push(rot + (vd_codigoDeEnchimento_(codigo) ? ': código "' + codigo + '" não identifica a peça — buscar no Cilia ou escrever ACESSORIO' : ': falta o código da peça (buscar no Cilia)'));
  if (semCodigo) codigo = '';
  if (!descr) faltas.push(rot + ': falta a descrição');
  var tipos = tiposTxt.split(/[\/,;+]|\bE\b|\bOU\b/i).map(vd_tipoNorm_).filter(String);
  var invalidos = tipos.filter(function (t) { return t.charAt(0) === '?'; });
  tipos = tipos.filter(function (t) { return t.charAt(0) !== '?'; });
  tipos = tipos.filter(function (t, i) { return tipos.indexOf(t) === i; });
  if (invalidos.length) faltas.push(rot + ': tipo não reconhecido "' + invalidos.map(function (t) { return t.slice(1); }).join(', ') + '" (use GENUÍNO, ORIGINAL, PARALELO ou USADO)');
  else if (!tipos.length) faltas.push(rot + ': falta o tipo de peça (GENUÍNO, ORIGINAL, PARALELO ou USADO)');
  if (tipos.length > 2) faltas.push(rot + ': no máximo 2 tipos por peça');
  if (nao) faltas = [];
  return { pneu: false, codigo: codigo, acessorio: acessorio || undefined, descricao: descr, tipos: tipos, qtd: qtd, particular: part, partPor: partPor, complemento: comp, compData: compData, compStatus: compStatus, compPor: compPor, naoComprar: nao, naoMotivo: naoMotivo, valorOrc: valorOrc, obs: obs, foto: foto || undefined, faltas: faltas, texto: linha };
}

/** Texto curto da situação do complementar na seguradora (vitrine/comentário). */
function vd_complTxt_(p) {
  if (!p || !p.complemento || !p.compStatus) return '';
  if (p.compStatus === 'AUTORIZADO') return ' · ✅ complementar autorizado/importado';
  return ' · ⚠️ comprado antes da autorização' + (p.compPor ? ' (liberado por ' + vd_md_(p.compPor) + ')' : '');
}

/** Peças ➕ complemento compradas antes da autorização da seguradora e ainda sem confirmação (COMPL: ANTECIPADO). */
function vd_complPendentes_(an) {
  return (an && an.pecas || []).filter(function (p) { return p.complemento && !p.particular && p.compStatus === 'ANTECIPADO'; });
}
function vd_complPendTxt_(pecas) {
  return pecas.map(function (p) { return vd_nomePeca_(p) + (p.compPor ? ' (liberado por ' + p.compPor + ')' : ''); }).join('; ');
}

/* ============================ MONTAR DESCRIÇÃO ============================ */

function vd_linhaPeca_(p, i) {
  var q = (p.qtd && +p.qtd > 1 ? ' | QTD ' + p.qtd : '') + (p.complemento && !p.particular ? ' | COMPLEMENTO' + (p.compData ? ' ' + p.compData : '') : '') + (p.complemento && !p.particular && p.compStatus ? ' | COMPL: ' + p.compStatus + (p.compPor ? ' ' + String(p.compPor).replace(/\|/g, '/').trim() : '') : '') + (p.particular ? ' | PARTICULAR' + (p.partPor ? ' @' + p.partPor : '') : '')
    + (p.naoComprar ? ' | NÃO COMPRAR' + (p.naoMotivo ? ': ' + String(p.naoMotivo).replace(/\|/g, '/').trim() : '') : '')
    + (vd_valorOrcTxt_(p.valorOrc) ? ' | ORÇ ' + vd_valorOrcTxt_(p.valorOrc) : '')
    + (p.obs ? ' | OBS: ' + String(p.obs).replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ').trim() : '')
    + (p.foto && !p.pneu ? ' | FOTO' : '');
  if (p.pneu) return (i + 1) + '. PNEU | ' + p.medida + ' | ' + (p.categoria || p.marca) + q;
  return (i + 1) + '. ' + (p.codigo || (p.acessorio ? 'ACESSORIO' : '')) + ' | ' + p.descricao + ' | ' + (p.tipos || []).join('/') + q;
}

/** "ACESSORIO" / "ACESSÓRIO(S)" escrito no lugar do código da peça (13/10/2026). */
/** Código que não identifica nada: só zeros/traços/x ("0000", "000", "XXXX", "----"). 09/11/2026 (ICT9375 Fusca): a equipe
 *  escreveu 0000 em três peças e as três viraram UMA chave — a cotação do farol caiu no paralama e na moldura. */
function vd_codigoDeEnchimento_(cod) {
  var c = String(cod || '').replace(/[\s.]/g, '');
  return !!c && /^(0+|x+|\?+|-+|n\/?a|nt)$/i.test(c);
}
/** Código ausente ou inútil (sem dígito, menos de 4 caracteres, S/C, enchimento) — a peça fica identificada pela descrição. */
function vd_codigoVazio_(codigo) {
  var c = String(codigo || '').trim();
  return !c || !/\d/.test(c) || c.replace(/[^A-Z0-9]/gi, '').length < 4 || /^S\s*\/?\s*C$/i.test(c) || vd_codigoDeEnchimento_(c);
}
function vd_ehAcessorio_(c) { return /^ACESSORIOS?$/.test(vd_semAcento_(String(c || '')).toUpperCase().replace(/[^A-Z]/g, '')); }

/** Valor da peça no orçamento -> "R$ 1.234,56" ('' se vazio/inválido). Aceita número ou texto BR. */
function vd_valorOrcTxt_(v) {
  if (v == null || v === '') return '';
  var n = typeof v === 'number' ? v : vd_valorNum_(v);
  return isNaN(n) || n <= 0 ? '' : vd_valorBR_(n);
}
/** Economia da cotação sobre o valor do orçamento: {pct, nivel} — nivel: 'ruim' (< 20% ou mais caro), 'medio' (20–30%), 'bom' (> 30%).
 *  Faixas definidas por Weslley em 05/10/2026. null quando falta um dos valores. */
function vd_economiaOrc_(valorOrc, valorCot) {
  var o = typeof valorOrc === 'number' ? valorOrc : vd_valorNum_(valorOrc), c = typeof valorCot === 'number' ? valorCot : vd_valorNum_(valorCot);
  if (isNaN(o) || isNaN(c) || o <= 0 || c < 0) return null;
  var pct = (o - c) / o * 100;
  return { pct: Math.round(pct * 10) / 10, nivel: pct < 20 ? 'ruim' : (pct <= 30 ? 'medio' : 'bom') };
}

/** 23/10/2026 (Weslley; DTA9330, GHH1I54, FYS4A72): orçamento autorizado só de mão de obra (sem peça de TROCA nem FO). A linha
 *  começa com "nenhuma peça" de propósito: vd_linhasPecas_ marca semOficina (sem a falta "lista de peças no padrão") e
 *  vd_linhasConsultor_ a ignora (não vira "linha nova fora do padrão" nem peça nova). */
var VD_SO_MO_LINHA = 'nenhuma peça pela oficina — orçamento só de mão de obra (sem peça de troca nem fornecimento)';
/** O bloco PEÇAS do card tem a marca de só mão de obra? (descrição completa) */
function vd_soMaoDeObra_(desc) {
  return /(^|\n)NENHUMA PE[ÇC]A[^\n]*M[ÃA]O DE OBRA/i.test(vd_limpar_(vd_dividir_(desc).bloco));
}

/** Monta o bloco padrão do consultor (usado pelo formulário). extra = {cor, seguradora, sinistro, fo:[], origemOrc, soMaoDeObra} */
function vd_montarBloco_(d, pecas, obs, rodape, extra) {
  extra = extra || {};
  var L = [];
  if (d.modelo) L.push('**MODELO:** ' + d.modelo);
  if (d.ano) L.push('**ANO:** ' + d.ano);
  if (d.motor) L.push('**MOTOR/VERSÃO:** ' + d.motor);
  if (d.chassi) L.push('**CHASSI:** ' + d.chassi);
  L.push('**PLACA:** ' + (d.placa || '') + (d.pais ? ' (' + d.pais + ')' : ''));
  if (vd_semSeguradora_(extra.tipo)) L.push('**TIPO:** ' + extra.tipo);
  if (extra.cor) L.push('**COR:** ' + extra.cor);
  if (extra.seguradora) L.push('**SEGURADORA:** ' + extra.seguradora);
  if (extra.sinistro) L.push('**SINISTRO:** ' + extra.sinistro);
  if (extra.refat) L.push('**REFATURAMENTO:** SIM' + (extra.refatCnpj ? ' — CNPJ ' + vd_refatCnpj_(extra.refatCnpj) : ''));   // 16/11/2026
  L.push('');
  L.push('**PEÇAS:**');
  if (pecas.length) pecas.forEach(function (p, i) { L.push(vd_linhaPeca_(p, i)); });
  else if (extra.soMaoDeObra && !(extra.fo || []).length && !(extra.foLinhas || []).length) L.push('_' + VD_SO_MO_LINHA + '_');   // 23/10/2026 (vd_soMaoDeObra_)
  else L.push('_nenhuma peça pela oficina — somente fornecimento da seguradora_');
  // linhas de fornecimento: a do orçamento importado agora, ou as que o card já tinha (extra.foLinhas)
  var foL = [];
  if (extra.fo && extra.fo.length) foL.push('**FORNECIMENTO (seguradora):** ' + extra.fo.length + ' peça(s) — ver checklist FORNECIMENTO');
  (extra.foLinhas || []).forEach(function (l) {
    var ehBase = /^FORNECIMENTO \(SEGURADORA\)/i.test(vd_limpar_(l).trim());
    if (ehBase && foL.length) return;
    if (foL.indexOf(l) < 0) foL.push(l);
  });
  if (foL.length) { L.push(''); foL.forEach(function (l) { L.push(l); }); }
  if (obs) { L.push(''); L.push('**OBS:** ' + obs); }
  if (rodape) { L.push(''); L.push('_' + rodape + '_'); }
  if (extra.origemOrc) L.push('_Orçamento importado (' + extra.origemOrc + ')_');
  return L.join('\n');
}

/** Coloca/atualiza um campo do cabeçalho (MODELO, ANO...) na descrição, sem apagar nada. */
function vd_definirCampo_(desc, rotuloRegex, rotulo, valor) {
  var linhas = String(desc || '').split('\n');
  var re = new RegExp('^\\s*[*_]*\\s*(?:' + rotuloRegex + ')\\s*[*_]*\\s*[:\\-–]', 'i');
  for (var i = 0; i < linhas.length; i++) {
    if (re.test(vd_limpar_(linhas[i])) || re.test(linhas[i])) {
      linhas[i] = '**' + rotulo + ':** ' + valor;
      return linhas.join('\n');
    }
  }
  return '**' + rotulo + ':** ' + valor + '\n' + desc;
}

/* ============================ LEITURA DE ANEXOS ============================ */

/** OCR de um blob (PDF/imagem) usando o Google Drive. Devolve texto. */
function vd_ocr_(blob, nome) {
  // O Drive às vezes devolve "Internal Error" na conversão (05/10/2026, orçamento Soma de 3 páginas): tenta 3x,
  // a última sem ocrLanguage. Só desiste depois disso.
  var arq, ultimo;
  for (var t = 0; t < 3 && !arq; t++) {
    try {
      arq = Drive.Files.create(
        { name: 'vd_tmp_' + (nome || 'anexo'), mimeType: 'application/vnd.google-apps.document' },
        blob,
        t < 2 ? { ocrLanguage: 'pt' } : {}
      );
    } catch (e) {
      ultimo = e;
      if (!/internal|backend|rate|limit|timeout|try again|503|500/i.test(String((e && e.message) || e))) throw e;
      Utilities.sleep(2000 * (t + 1));
    }
  }
  var bruto = null;
  if (!arq) {
    // caminho 2: sobe o arquivo como está e pede a conversão por cópia (outro endpoint do Drive)
    console.log('OCR: create falhou 3x (' + String((ultimo && ultimo.message) || ultimo) + '); tentando por cópia');
    try {
      bruto = DriveApp.createFile(blob.setName('vd_tmp_src_' + (nome || 'anexo')));
      arq = Drive.Files.copy({ name: 'vd_tmp_' + (nome || 'anexo'), mimeType: 'application/vnd.google-apps.document' }, bruto.getId(), { ocrLanguage: 'pt' });
    } catch (e2) {
      console.log('OCR: cópia também falhou: ' + String((e2 && e2.message) || e2));
      try { if (bruto) bruto.setTrashed(true); } catch (e3) {}
      throw ultimo;
    }
  }
  try {
    return DocumentApp.openById(arq.id).getBody().getText();
  } finally {
    try { DriveApp.getFileById(arq.id).setTrashed(true); } catch (e) {}
    try { if (bruto) bruto.setTrashed(true); } catch (e) {}
  }
}

function vd_motorDoModelo_(m) {
  var s = String(m || '');
  var d = s.match(/\b\d\.\d\b/);
  if (!d) return '';
  var resto = s.slice(d.index + d[0].length);
  var tk = resto.match(/\b(\d{1,2}V|TURBO|DIESEL|FLEX|ECONO\.?\s?FLEX|TSI|TFSI|THP|MPI|HIBRIDO|HYBRID)\b/g) || [];
  return [d[0]].concat(tk.filter(function (t, i) { return tk.indexOf(t) === i; })).join(' ');
}
function vd_extrair_(texto) {
  var T = String(texto || '').replace(/\r/g, '');
  var U = vd_semAcento_(T).replace(/[\s\u00a0]+/g, ' ');
  var r = { chassis: [], placas: [], modelo: '', ano: '', motor: '', origem: '' };
  var m;
  var reRot = /CHASSI[S]?\s*(?:N[ºO°.]*)?\s*[:.\-]?\s*([A-HJ-NPR-Z0-9][A-HJ-NPR-Z0-9 .\-]{15,22})/g;
  while ((m = reRot.exec(U))) { var c = vd_normChassi_(m[1]).slice(0, 17); if (vd_chassiValido_(c) && r.chassis.indexOf(c) < 0) r.chassis.push(c); }
  if (!r.chassis.length) { var reSolto = /\b([A-HJ-NPR-Z0-9]{17})\b/g; while ((m = reSolto.exec(U))) { if (vd_chassiValido_(m[1]) && /^[1-9A-HJ-NPR-Z]/.test(m[1]) && r.chassis.indexOf(m[1]) < 0) r.chassis.push(m[1]); } }
  // 26/10/2026 (Weslley, APO0I47): o próprio orçamento traz o chassi com tamanho errado ("9BWB05W58P078022", 16) — não é
  // preenchido, mas o robô avisa para a equipe conferir no documento do carro (antes parecia falha de leitura)
  if (!r.chassis.length) { var mInv = U.match(/CHASSI[S]?\s*(?:N[ºO°.]*)?\s*[:.\-]?\s*([A-Z0-9]{10,20})\b/); if (mInv && mInv[1].length !== 17 && /\d{4}/.test(mInv[1]) && /[A-Z]/.test(mInv[1])) r.chassiInvalido = mInv[1]; }
  var reP = /\b([A-Z]{3})[\s\-]?(\d[A-Z0-9]\d{2})\b/g;
  // 16/10/2026: horário ("DAS 8H00 ÀS 20H00") e câmbio + ano ("FLEX AUT 2020") não são placa
  var naoPlaca = function (a, b) { return (/^(DAS|AS|ATE|DES)$/.test(a) && /^\dH[0-5]\d$/.test(b)) || (/^(AUT|MEC|MAN|ANO|MOD|CVT)$/.test(a) && /^(19|20)\d\d$/.test(b)); };
  while ((m = reP.exec(U))) { var p = m[1] + m[2]; if (!naoPlaca(m[1], m[2]) && r.placas.indexOf(p) < 0) r.placas.push(p); }
  // placa "com rótulo": logo depois de PLACA (Cilia/HDI/CRLV) ou logo depois do chassi (Websoma "Licença")
  r.placasRot = [];
  var reRotP = /(?:PLACA\s*(?:N[O.]*)?\s*[:.\-]?|\b[A-HJ-NPR-Z0-9]{17}) ?([A-Z]{3})[\s\-]?(\d[A-Z0-9]\d{2})\b/g;
  while ((m = reRotP.exec(U))) { var pr = m[1] + m[2]; if (r.placasRot.indexOf(pr) < 0) r.placasRot.push(pr); }
  var ANO = '(19[89]\\d|20[0-4]\\d)';
  // Cilia: "CASCO - CHEVROLET - CRUZE SEDAN (2017 A 2019) LT 1.4 16V TURBO 2017 Autorizado"
  // 23/10/2026 (TBP3J46, Allianz): a marca-d'água "NÃO AUTORIZADO" sai do PDF com as letras soltas ("2025 N AO AU TO R IZ PLACA…")
  // — depois do ano também valem pedaços de 1–3 letras (3 ou mais); no OCR do Google sai "2025 Não Autorizado Placa" (NAO )
  if ((m = U.match(new RegExp('(?:^|\\s)[A-Z]{3,12} - ([A-Z][A-Z .\\-]{1,20}?) - (.{3,100}?) ' + ANO + ' (?=AUTORIZ|CONSTAT|PLACA|NEGAD|EM |ORCAMENT|VISTORIA|CANCEL|PENDEN|NAO |[A-Z]{4,}|(?:[A-Z]{1,3} ){3,})')))) {
    r.modelo = (m[1] + ' ' + m[2]).replace(/\(\s*\d{4}\s*A\s*\d{4}\s*\)/, '').replace(/\s+/g, ' ').trim();
    r.ano = m[3]; r.origem = 'cilia';
  }
  // Cilia da própria oficina (orçamento particular, 21/10/2026, SES8I10): "CRETA (2020 A 2025) ACTION AUT 1.6 16V FLEX 2024 Placa SES8I10"
  // — sem marca e sem "CASCO -"; o modelo vem antes da faixa de anos e a versão depois
  else if ((m = U.match(new RegExp('(?:^|\\s)([A-Z][A-Z0-9][A-Z0-9 .\\-\\/]{0,30}?) \\(\\d{4} A \\d{4}\\) (.{2,80}?) ' + ANO + ' (?=PLACA\\b)')))) {
    r.modelo = (m[1] + ' ' + m[2]).replace(/\s+/g, ' ').trim(); r.ano = m[3]; r.origem = 'cilia';
  }
  // HDI: "Veiculo: 0016595 - CHEVROLET COBALT LTZ 1.8 8V ECONO.FLEX 4P AUT. 2015 Placa:"
  else if ((m = U.match(new RegExp('VEICULO: ?\\d* ?-? ?(.{3,100}?) ' + ANO + ' PLACA:')))) {
    r.modelo = m[1].trim(); r.ano = m[2]; r.origem = 'hdi';
  }
  // Websoma: "Veículo: Chassi: Licença: TOYOTA COROLLA ... FLEX 9BRBD48E5C2562143 AUX4331"
  else if ((m = U.match(/LICENCA: (.{3,100}?) ([A-HJ-NPR-Z0-9]{17}) /))) {
    r.modelo = m[1].replace(/^(?:\(\d{2}\)\s*[\d\-]+\s*)+/, '').trim(); r.origem = 'websoma';
    var f = U.match(new RegExp('FABRICACAO: (?:[A-Z]+ )?' + ANO + '(?: ' + ANO + ')?'));
    if (f) r.ano = f[2] ? f[1] + '/' + f[2] : f[1];
  }
  // Databox O.S.: "Marca: FORD Modelo: FIESTA KM: Ano: 2012"
  else if ((m = U.match(/MARCA: ([A-Z0-9 ]{2,20}?) MODELO: (.{2,60}?) (?:KM|ANO|COR):/))) {
    r.modelo = (m[1] + ' ' + m[2]).trim(); r.origem = 'os';
    var a = U.match(new RegExp('ANO: ' + ANO + '(?:\\s*/\\s*' + ANO + ')?'));
    if (a) r.ano = a[2] ? a[1] + '/' + a[2] : a[1];
  }
  // documento do carro (CRLV) / genérico
  if (!r.ano) {
    var g = U.match(new RegExp('ANO (?:DE )?FAB[A-Z.]*\\s*/?\\s*(?:ANO )?MOD[A-Z.]*:? ' + ANO + '\\s*/?\\s*' + ANO));
    if (g) r.ano = g[1] + '/' + g[2];
  }
  if (!r.modelo) {
    var mm = U.match(/MARCA\s*\/\s*MODELO(?:\s*\/\s*VERSAO)?:? ([A-Z0-9][A-Z0-9 .\/\-]{3,60}?)(?= [A-Z]{3,}:| ANO| COR| PLACA| CHASSI|$)/);
    if (mm) r.modelo = mm[1].trim();
  }
  if (r.modelo) r.motor = vd_motorDoModelo_(r.modelo);
  return r;
}

/** Anexo do card que dá para ler (PDF ou foto enviada, até o limite de tamanho). */
function vd_anexoLegivel_(a) {
  return !!a && a.isUpload && (a.bytes || 0) <= VD.MAX_BYTES_ANEXO &&
    (/pdf|image\/(jpe?g|png|webp|gif)/i.test(a.mimeType || '') || /\.(pdf|jpe?g|png)$/i.test(a.name || ''));
}

/* ---------- cache de leitura de anexos na planilha (16/10/2026) ----------
 * O cache VD_ANX3_<anexo> nas Propriedades do script chegou a 181 KB (316 anexos; limite total ~500 KB — passar derruba
 * o núcleo). Agora fica na aba ANEXOS da planilha de controle (id do anexo · quando · leitura JSON), com a memória da
 * execução e o CacheService na frente. As VD_ANX3_ antigas continuam sendo lidas e vão para a planilha aos poucos
 * (vd_anxMigrar_, no ciclo). Limpeza: sd_limparPropriedades_ tira as linhas de anexo que não está mais em card aberto. */
var VD_ANXS = { ABA: 'ANEXOS', SH: null, ROW: null, MAX: 45000, FALHA: false };
function vd_anxAba_() {
  if (VD_ANXS.SH) return VD_ANXS.SH;
  var ss = vd_planilhaBackup_().getParent(), sh = ss.getSheetByName(VD_ANXS.ABA);
  if (!sh) { sh = ss.insertSheet(VD_ANXS.ABA); sh.appendRow(['Anexo id', 'Quando', 'Leitura (JSON)']); sh.setFrozenRows(1); }
  return (VD_ANXS.SH = sh);
}
/** id do anexo -> linha da aba ANEXOS (lido uma vez por execução). */
function vd_anxIdx_() {
  if (VD_ANXS.ROW) return VD_ANXS.ROW;
  var idx = {};
  try {
    var sh = vd_anxAba_(), n = sh.getLastRow();
    if (n > 1) sh.getRange(2, 1, n - 1, 1).getValues().forEach(function (r, i) { if (r[0]) idx[String(r[0])] = i + 2; });
    // 19/11/2026: aba vazia no quadro principal não existe em operação normal — é a limpeza no meio do caminho ou leitura que falhou
    VD_ANXS.FALHA = n <= 1 && vd_board_() !== 'ZX4gRmnX';
  } catch (e) { console.log('anexos/índice: ' + e); VD_ANXS.FALHA = true; return idx; }   // não guarda o índice vazio: tenta de novo na próxima chamada
  return (VD_ANXS.ROW = idx);
}
/** 19/11/2026 (monitor 15h57: às 15h20 a varredura levou 6 cards de ENTREGUES para ENCERRADO "sem nota" e 3 de ENCERRADO para
 *  ENTREGUES "com nota"; às 15h30 desfez os 9): as leituras guardadas das notas (códigos das peças dentro da nota) ficaram
 *  indisponíveis por um instante e a régua decidiu sem elas. Sem as leituras a régua da nota NÃO move card — espera a próxima. */
function vd_anxIndisponivel_() {
  try { vd_anxIdx_(); } catch (e) { return true; }
  return !!VD_ANXS.FALHA;
}
/** Leitura guardada de um anexo (texto JSON) ou null. */
function vd_anxGet_(id) {
  if (!id) return null;
  var c = null, k = 'vd_anx_' + id;
  try { c = CacheService.getScriptCache(); var v = c.get(k); if (v) return v; } catch (e) {}
  var js = null, lin = vd_anxIdx_()[id];
  // confere o id da linha (a limpeza diária reescreve a aba; o índice de outra execução pode estar velho)
  if (lin) { try { var lv = vd_anxAba_().getRange(lin, 1, 1, 3).getValues()[0]; if (String(lv[0]) === id) js = String(lv[2] || '') || null; } catch (e) { console.log('anexos/ler: ' + e); } }
  if (!js) { try { js = PropertiesService.getScriptProperties().getProperty('VD_ANX3_' + id); } catch (e) {} }
  if (js && c) { try { if (js.length < 90000) c.put(k, js, 21600); } catch (e) {} }
  return js;
}
/** O robô já leu este anexo? (sem abrir a leitura) */
function vd_anxTem_(id) {
  if (!id) return false;
  if (vd_anxIdx_()[id]) return true;
  try { return !!PropertiesService.getScriptProperties().getProperty('VD_ANX3_' + id); } catch (e) { return false; }
}
/** Guarda a leitura de um anexo (texto JSON) na aba ANEXOS; tira a VD_ANX3_ antiga, se houver. */
function vd_anxSet_(id, js) {
  var sh = vd_anxAba_(), idx = vd_anxIdx_(), lin = idx[id];
  if (lin && String(sh.getRange(lin, 1).getValue()) !== id) lin = 0;   // índice velho: não sobrescreve outro anexo
  if (lin) sh.getRange(lin, 2, 1, 2).setValues([[new Date(), js]]);
  else { sh.appendRow([id, new Date(), js]); idx[id] = sh.getLastRow(); }
  try { if (js.length < 90000) CacheService.getScriptCache().put('vd_anx_' + id, js, 21600); } catch (e) {}
  try { var pp = PropertiesService.getScriptProperties(); if (pp.getProperty('VD_ANX3_' + id) !== null) pp.deleteProperty('VD_ANX3_' + id); } catch (e) {}
}
/** Ciclo: leva as VD_ANX3_ antigas (e apaga as VD_ANX_/VD_ANX2_ de versões velhas, que ninguém lê) para a planilha. */
function vd_anxMigrar_() {
  var p = PropertiesService.getScriptProperties(), all = p.getProperties(), ks = Object.keys(all);
  var velhas = ks.filter(function (k) { return /^VD_ANX2?_[0-9a-f]{24}$/.test(k); });
  velhas.slice(0, 100).forEach(function (k) { p.deleteProperty(k); });
  var mig = ks.filter(function (k) { return /^VD_ANX3_[0-9a-f]{24}$/.test(k); }).slice(0, 80);
  if (!mig.length) return velhas.length;
  var sh = vd_anxAba_(), idx = vd_anxIdx_(), agora = new Date(), novas = [];
  mig.forEach(function (k) {
    var id = k.slice(8);
    novas.push([id, agora, all[k]]);   // linha repetida não atrapalha: o índice fica com a última
  });
  if (novas.length) {
    var ini = sh.getLastRow() + 1;
    sh.getRange(ini, 1, novas.length, 3).setValues(novas);
    novas.forEach(function (r, i) { idx[r[0]] = ini + i; });
  }
  SpreadsheetApp.flush();
  mig.forEach(function (k) { p.deleteProperty(k); });
  console.log('anexos → planilha: ' + mig.length + ' leitura(s)' + (velhas.length ? ' · ' + Math.min(velhas.length, 100) + ' cache(s) velho(s) apagado(s)' : ''));
  return mig.length;
}

/**
 * Lê UM anexo do Trello com cache (VD_ANX3_<id>) — usado pelo robô e pelo formulário.
 * opt.orcCompleto: quer as peças do orçamento mesmo quando o cache não as guardou (orçamento grande).
 * Numa leitura nova, r.orcFull traz o orçamento completo (não vai para o cache).
 * Devolve null se o Trello não entregou o arquivo.
 */
/* Versão do leitor de anexos: quando o leitor de orçamento muda (ex.: 05/10/2026, layout Soma), as leituras
 * guardadas com a versão antiga são lidas de novo — senão "ler de novo" e o robô do complemento devolvem a leitura velha. */
var VD_LEITOR_V = 14;   // 14: 23/12/2026: número/letra colados no código do Cilia (BAC4C86, UBF2C91), PG/PO e cor azul · 13: 01/12/2026: marca do pneu depois da medida (AVZ3I63) + seguradora forte (UBJ9J41) · 12: 01/12/2026: orçamento detalhado Soma/Porto só de mão de obra (UBJ9J41) · 11: 05/11/2026: CLIENTE entra como 🚫 cliente fornece (DPJ2D42) · 10: 03/11/2026: pneu "175/65/R14" e código 1756514IMP (DPJ2D42) · 9: 27/10/2026 (noite): 2º código do Cilia de qualquer família + tipo colado no 2º código (AUP2482) — relê os Cilia
var VD_ANX_V = 3;   // 3 (06/10/2026): o cache do orçamento passou a guardar o valor líquido de cada peça
/** O anexo (data embutida no id do Trello) é de `desde` (aaaa-mm-dd) para cá? */
function vd_anexoDesde_(id, desde) {
  try { return parseInt(String(id).substring(0, 8), 16) * 1000 >= new Date(desde + 'T00:00:00-03:00').getTime(); } catch (e) { return false; }
}
function vd_lerAnexoTrello_(a, opt) {
  opt = opt || {};
  var cache = vd_anxGet_(a.id);   // aba ANEXOS (16/10/2026; antes VD_ANX3_ nas propriedades)
  var r = null;
  if (cache) {
    r = JSON.parse(cache);
    // erro guardado (ex.: Drive fora do ar na hora) ou leitura de versão antiga do leitor: lê de novo
    if (r.erro || r.v !== VD_ANX_V) r = null;
    // leitura antiga (sem as peças do orçamento): lê de novo só se o anexo era orçamento
    else if (r.orcamento && !r.orc && !r.orcGrande) r = null;
    // cache antigo sem a dica de tipo do orçamento: lê de novo uma vez
    else if (r && r.orc && r.orc.o.some(function (x) { return x[0] !== 'P' && x.length < 4; })) r = null;
    // formulário precisa das peças e o cache não as tem
    else if (r && opt.orcCompleto && r.orcamento && !r.orc) r = null;
    // leitor do Cilia corrigido (14/10/2026, JDC7H45: código com ponto no fim sumia): o formulário relê orçamento Cilia lido
    // pelo leitor antigo — só quando alguém pede no formulário, sem reler tudo de uma vez
    else if (r && opt.orcCompleto && r.orcamento === 'CILIA' && (r.rl || 0) < VD_LEITOR_V) r = null;
    // 01/12/2026 (UBJ9J41): PDF recente que o leitor antigo (< 12) não reconheceu como nada — pode ser o orçamento detalhado
    // Soma/Porto só de mão de obra: lê de novo uma vez (a leitura nova grava rl = 12). Só anexo de 15/11/2026 para cá.
    else if (r && !r.orcamento && !r.doc && !r.nf && (r.rl || 0) < 12 && /pdf/i.test(String(a.mimeType || a.name || '')) && vd_anexoDesde_(a.id, '2026-11-15')) r = null;
    // 16/11/2026 (régua por peça): a régua pede os códigos da nota e a leitura guardada é de antes deles — lê de novo uma vez
    else if (r && opt.nfCods && r.nf && !r.nf.cods) r = null;
    // 18/11/2026 (ARX9B84): a rotina do Cilia pede a identidade do orçamento (nº + cobertura) e a leitura guardada é de antes
    else if (r && opt.ciliaId && r.orcamento === 'CILIA' && !r.ci) r = null;
    // cache sem a placa "com rótulo" e com placas ambíguas: lê de novo uma vez
    else if (r && !r.placasRot && (r.placas || []).length > 1) r = null;
    if (r) r.doCache = true;
  }
  if (!r) {
    var orcFull = null;
    try {
      var resp = qt_fetch_(a.url, { headers: { Authorization: vd_auth_() }, muteHttpExceptions: true });
      if (resp.getResponseCode() >= 300) return null;
      // 15/10/2026: anexo que o robô trouxe da API do Cilia (CiliaApi.gs) — as peças são as oficiais da API; o PDF (OCR) só
      // completa chassi, cor e a dica de tipo pelo código. Sem OCR (Drive fora do ar), vale só a API.
      var api = (typeof cl_pecasDoAnexo_ === 'function') ? cl_pecasDoAnexo_(a.id) : null;
      var texto = '';
      try { texto = vd_ocr_(resp.getBlob(), a.name); } catch (eo) { if (!api) throw eo; }
      r = vd_extrair_(texto);
      var orc = vd_lerOrcamento_(texto);
      if (api) { orc = cl_juntarApi_(orc, api, r); r.api = api.nv; }
      r.cor = orc.cor; r.seguradora = orc.seguradora; r.sinistro = orc.sinistro; r.orcamento = orc.origem;
      if (orc.seguradoraForte) r.segF = 1;   // 01/12/2026: seguradora nomeada sem dúvida no orçamento (pode corrigir a do card)
      if (orc.soMaoDeObra) r.soMO = 1;   // 01/12/2026 (UBJ9J41): orçamento reconhecido sem peça de troca nem fornecimento
      if (orc.origem === 'CILIA' && typeof cl_idOrc_ === 'function') { try { r.ci = cl_idOrc_(texto); } catch (e) {} }
      if (!orc.origem) { try { var nfL = ax_dadosNf_(texto); if (nfL) { nfL.cods = ax_codsNf_(texto); r.nf = nfL; } } catch (e) {} }   // nota fiscal: nome no padrão das rotinas (13/10/2026)
      // tipo do documento para o nome padronizado do anexo (05/10/2026): "Status do Pedido" do Cilia = fornecimento
      if (!orc.origem) {
        var nt = vd_normTexto_(texto);
        if (/STATUS DO PEDIDO|PREVISAO DE ENTREGA/.test(nt)) { r.doc = 'FO'; r.docNome = 'Status do Pedido Cilia'; }
        else if (/PECAS DO SINISTRO|PECAS DO LAUDO/.test(nt)) { r.doc = 'FO'; r.docNome = 'Peças HDI'; }   // portal HDI (07/10/2026)
        else if (/PECAS EM PROCESSO DE COTACAO/.test(nt)) { r.doc = 'LAUDO_HDI'; r.docNome = 'laudo HDI sem peças (em cotação na HDI)'; }   // 11/10/2026, BXZ4J84
      }
      if (orc.origem) {
        try { if (pv_enriquecerFo_(texto, orc.fo)) r.foi = orc.fo.filter(function (x) { return x.fornecedor || x.previsao; }).map(function (x) { return [x.codigo || '', x.fornecedor || '', x.previsao || '']; }); } catch (e) {}
        r.orc = { o: vd_orcCompacto_(orc.oficina), f: vd_orcCompacto_(orc.fo) }; orcFull = orc;
      }
    } catch (e) {
      // 05/10/2026: o erro ficava guardado no cache e "ler de novo" devolvia o erro antigo mesmo com o Drive já normal
      console.log('leitura do anexo ' + a.name + ': ' + e);
      return { erro: String(e).slice(0, 100), chassis: [], placas: [] };
    }
    r.v = VD_ANX_V; r.rl = VD_LEITOR_V;
    var js = JSON.stringify(r);
    if (js.length > VD_ANXS.MAX && r.orc) { delete r.orc; r.orcGrande = true; js = JSON.stringify(r); }
    // falha ao guardar (planilha fora do ar) não pode derrubar a leitura: segue sem guardar (10/10/2026)
    try { vd_anxSet_(a.id, js.length > VD_ANXS.MAX ? JSON.stringify({ v: VD_ANX_V, chassis: r.chassis, chassiInvalido: r.chassiInvalido, placas: r.placas, placasRot: r.placasRot, modelo: r.modelo, ano: r.ano, motor: r.motor, orcamento: r.orcamento, orcGrande: !!r.orcamento, seguradora: r.seguradora, cor: r.cor, sinistro: r.sinistro, doc: r.doc, docNome: r.docNome, nf: r.nf }) : js); }
    catch (e) { console.log('cache do anexo ' + a.name + ': ' + e); }
    if (orcFull) r.orcFull = orcFull;
  }
  return r;
}

/**
 * Card sem placa (ex.: PDF arrastado direto para o quadro): lê os anexos e, se todos os
 * que citam placa citam a MESMA, devolve {placa, anexo}. Mais de uma placa = não chuta.
 */
function vd_placaDosAnexos_(card, prazo) {
  var anexos = (card.attachments || []).filter(function (x) { return vd_anexoLegivel_(x) && !ax_ehNota_(x.name); }).slice(0, VD.MAX_ANEXOS_CARD);   // nota fiscal não é orçamento (10/10/2026)
  var achadas = [], rotuladas = [], origem = '', origemRot = '', lidos = 0;
  function junta(lista, p) { if (!vd_placaValida_(p) || lista.some(function (x) { return vd_mesmaPlaca_(x, p); })) return false; lista.push(vd_normPlaca_(p)); return true; }
  for (var i = 0; i < anexos.length; i++) {
    if (Date.now() > prazo) break;
    var r = vd_lerAnexoTrello_(anexos[i]);
    if (!r) continue;
    lidos++;
    (r.placas || []).forEach(function (p) { if (junta(achadas, p) && !origem) origem = anexos[i].name; });
    (r.placasRot || []).forEach(function (p) { if (junta(rotuladas, p) && !origemRot) origemRot = anexos[i].name; });
  }
  // prefere a placa que o documento traz rotulada (PLACA: ...); texto solto tem falso positivo ("VIN 2017", "das 8h00")
  if (rotuladas.length === 1) return { placa: rotuladas[0], anexo: origemRot, lidos: lidos };
  if (rotuladas.length > 1) return { placa: '', varias: rotuladas, anexo: origemRot, lidos: lidos };
  return { placa: achadas.length === 1 ? achadas[0] : '', varias: achadas.length > 1 ? achadas : null, anexo: origem, lidos: lidos };
}

/** 07/12/2026 (APZ6563): chassis que os anexos JÁ LIDOS do card trazem (só a leitura guardada, sem baixar nada) e que citam a placa. */
function vd_chassisAnexosLidos_(anexos, placa) {
  var out = [];
  (anexos || []).forEach(function (a) {
    if (!a || !a.isUpload || ax_ehNota_(a.name)) return;
    var r = null; try { var js = vd_anxGet_(a.id); r = js ? JSON.parse(js) : null; } catch (e) { r = null; }
    if (!r || !(r.placas || []).some(function (p) { return vd_mesmaPlaca_(p, placa); })) return;
    (r.chassis || []).forEach(function (c) { if (!out.some(function (x) { return x.v === c; })) out.push({ v: c, anexo: a.name }); });
  });
  return out;
}
/** Chassi do card confirmado no formulário como o certo, mesmo diferente do anexo (propriedade VD_CHOK_<card> = chassi). */
function vd_chassiConfirmado_(idCard, chassi) {
  try { return !!idCard && !!chassi && PropertiesService.getScriptProperties().getProperty('VD_CHOK_' + idCard) === chassi; } catch (e) { return false; }
}

/** Lê os anexos do card (com cache) e devolve os dados achados que batem com a placa. */
/** 27/10/2026: anexos que a gravação do formulário acabou de subir como foto/capa/outro — não ler na hora (o robô lê depois). */
var VD_PULAR_ANEXOS = [];
function vd_lerAnexosCard_(card, placa, prazo, batizar) {
  var anexos = (card.attachments || []).filter(function (x) { return vd_anexoLegivel_(x) && !ax_ehNota_(x.name) && VD_PULAR_ANEXOS.indexOf(x.id) < 0; }).slice(0, VD.MAX_ANEXOS_CARD);   // nota fiscal não é orçamento (10/10/2026)

  var achados = [];
  for (var i = 0; i < anexos.length; i++) {
    if (Date.now() > prazo) break;
    var r = vd_lerAnexoTrello_(anexos[i]);
    if (!r) continue;
    // orçamento/Status do Pedido subido à mão: ganha o nome padronizado ("📄 ORÇ · PLACA · …", 05/10/2026)
    if (batizar && card.id && !anexos[i]._batizado) { anexos[i]._batizado = true; ax_batizarLido_(card, anexos[i], r, false); }
    r.anexo = anexos[i].name; r.anexoId = anexos[i].id;
    achados.push(r);
  }

  // só vale anexo que cita a placa do card
  var validos = achados.filter(function (r) {
    return (r.placas || []).some(function (p) { return vd_mesmaPlaca_(p, placa); });
  });
  var chassis = [];
  validos.forEach(function (r) { (r.chassis || []).forEach(function (c) { if (chassis.indexOf(c) < 0) chassis.push(c); }); });
  var pega = function (campo) {
    for (var k = 0; k < validos.length; k++) if (validos[k][campo]) return { v: validos[k][campo], anexo: validos[k].anexo };
    return null;
  };
  var origemDe = function (c) {
    for (var k = 0; k < validos.length; k++) if ((validos[k].chassis || []).indexOf(c) >= 0) return validos[k].anexo;
    return '';
  };
  return {
    lidos: achados.length,
    comPlaca: validos.length,
    chassis: chassis.map(function (c) { return { v: c, anexo: origemDe(c) }; }),
    chassi: chassis.length === 1 ? { v: chassis[0], anexo: origemDe(chassis[0]) } : null,
    chassiDivergente: chassis.length > 1 ? chassis : null,
    chassiInvalido: chassis.length ? null : pega('chassiInvalido'),   // 26/10/2026 (APO0I47)
    modelo: pega('modelo'),
    ano: pega('ano'),
    motor: pega('motor'),
    cor: pega('cor'),
    seguradora: pega('seguradora'),
    sinistro: pega('sinistro'),
    // 01/12/2026 (regra geral do Weslley): seguradora que o ORÇAMENTO nomeia sem dúvida — só quando todos os orçamentos
    // "fortes" do card dizem a mesma; dois orçamentos com seguradoras diferentes = não corrige nada
    seguradoraOrc: (function () {
      var fs = validos.filter(function (x) { return x.orcamento && x.segF && x.seguradora; });
      if (!fs.length || fs.some(function (x) { return x.seguradora !== fs[0].seguradora; })) return null;
      return { v: fs[0].seguradora, anexo: fs[0].anexo, id: fs[0].anexoId || '' };
    })(),
    orcamento: (function () {
      for (var k = 0; k < validos.length; k++) {
        var o = validos[k].orc;
        if (o && (o.o.length || o.f.length)) {
          var foX = vd_orcExpandir_(o.f);
          (validos[k].foi || []).forEach(function (fi) { foX.forEach(function (x) { if (fi[0] && x.codigo === fi[0]) { x.fornecedor = fi[1]; x.previsao = fi[2]; } }); });
          return { origem: validos[k].orcamento, oficina: vd_orcExpandir_(o.o), fo: foX, anexo: validos[k].anexo };
        }
      }
      // 01/12/2026 (UBJ9J41): nenhum orçamento com peça, mas há orçamento liberado só de mão de obra — vale como orçamento
      // autorizado no card (sem peça da oficina nem FO); vd_importarOrcamento_ grava a linha "só mão de obra"
      for (var k2 = 0; k2 < validos.length; k2++) {
        if (validos[k2].orcamento && validos[k2].soMO) return { origem: validos[k2].orcamento, oficina: [], fo: [], anexo: validos[k2].anexo, soMaoDeObra: true };
      }
      return null;
    })(),
    semPlaca: achados.length > 0 && validos.length === 0
  };
}

/** O que o orçamento autorizou para a peça: GENUÍNO, REPOSIÇÃO (paralelo), USADO, ORIGINAL ou ''. */
function vd_dicaNorm_(t) {
  var s = vd_semAcento_(t);
  if (/^GENU/.test(s)) return 'GENUÍNO';
  if (/^ORIGINAL/.test(s)) return 'ORIGINAL';
  if (/REPOSI|^PRO$|^PPG$|^PPC$|^PAR$|OUTRAS FONTES/.test(s)) return 'REPOSIÇÃO';
  if (/^PPO$/.test(s)) return 'ORIGINAL';
  if (/VERDE|USAD|RECOND/.test(s)) return 'USADO';
  return '';
}

/** Avisos quando o tipo marcado contradiz o que o orçamento autorizou (só avisa, não barra). */
function vd_avisosTipo_(pecas, orcamento) {
  if (!orcamento || !orcamento.oficina || !orcamento.oficina.length) return [];
  var porCod = {}, porDesc = {};
  orcamento.oficina.forEach(function (o) {
    if (!o.dica) return;
    if (o.codigo) porCod[vd_semAcento_(o.codigo).replace(/[^A-Z0-9]/g, '')] = o.dica;
    if (o.descricao) porDesc[vd_semAcento_(o.descricao).replace(/[^A-Z0-9]/g, '')] = o.dica;
  });
  var avisos = [];
  pecas.forEach(function (p, i) {
    if (p.pneu || !p.tipos || !p.tipos.length) return;
    var dica = porCod[vd_semAcento_(p.codigo).replace(/[^A-Z0-9]/g, '')] || porDesc[vd_semAcento_(p.descricao).replace(/[^A-Z0-9]/g, '')];
    if (!dica) return;
    var t = p.tipos;
    var temGen = t.indexOf('GENUÍNO') >= 0, temOrig = t.indexOf('ORIGINAL') >= 0, temPar = t.indexOf('PARALELO') >= 0, temUs = t.indexOf('USADO') >= 0;
    var contradiz = false;
    if (dica === 'GENUÍNO' && !temGen && !temOrig) contradiz = true;          // autorizou genuína, pediu paralelo/usado
    if (dica === 'REPOSIÇÃO' && (temGen || temOrig) && !temPar && !temUs) contradiz = true; // autorizou reposição, pediu só genuína
    if (dica === 'USADO' && !temUs) contradiz = true;
    if (contradiz) avisos.push('item ' + (i + 1) + ' (' + (p.descricao || p.codigo).slice(0, 40) + '): marcado ' + t.join('/') + ', mas o orçamento autorizou ' + dica);
  });
  return avisos;
}

/* ---- peças do orçamento em formato curto (cabe no cache de 9 KB) ---- */
function vd_orcCompacto_(lista) {
  return (lista || []).map(function (p) {
    return p.pneu ? ['P', p.medida || '', p.marca || '', p.qtd || '1'].concat(p.marca && p.descricaoOrc ? [String(p.descricaoOrc).slice(0, 80)] : []) : [p.codigo || '', String(p.descricao || '').slice(0, 60), p.qtd || '1', vd_dicaNorm_(p.dica), vd_valorOrcTxt_(p.valorOrc), p.codigoAntigo || '', p.naoComprar ? (p.naoMotivo || 'cliente fornece (orçamento)') : ''];   // [6] = 🚫 (05/11/2026)   // [4] = valor líquido no orçamento (06/10/2026) · [5] = código antigo riscado (27/10/2026)
  });
}
/* ============================ CSS (concessionária fornece tudo) ============================
 * 08/10/2026 (Weslley, regra fixa): nos carros que a oficina faz para concessionária (CSS — ZACARIAS e as demais da lista), as peças são SEMPRE fornecidas
 * (FO), seja qual for a seguradora. Reconhecimento: ZACARIAS no título do card (ou no nome do carro do pedido novo).
 * Toda peça de orçamento (do robô ou do formulário) vai para o checklist FORNECIMENTO; só peça particular fica na oficina. */
/* 12/11/2026 (Weslley: "Zacarias é CSS, toda concessionária que atendemos desta forma igual, não só ela"): a regra vale para
 * a lista de concessionárias abaixo — FANCAR e GERMANO confirmadas por ele; o fornecedor do item FO é o nome que está no título. */
var VD_CSS = /\b(ZACARIAS|FANCAR|GERMANO)\b/i;
/* 23/12/2026 (Weslley, AWN1H12: "retorno é sempre a oficina que paga, erro operacional"): card de RETORNO nunca é CSS, nem de concessionária. */
function vd_cardCss_(nomeCard) { return !!vd_nomeCss_(nomeCard); }
/** Nome da concessionária (CSS) achado no texto, em maiúsculas; '' quando não é card CSS. */
function vd_nomeCss_(texto) { if (/\bRETORNO\b/i.test(String(texto || ''))) return ''; var m = VD_CSS.exec(String(texto || '')); return m ? m[1].toUpperCase() : ''; }
/** Peça no formato da oficina (formulário/orçamento) -> item FO do checklist FORNECIMENTO. */
function vd_pecaParaFo_(x, forn) {
  return x.pneu ? { pneu: true, medida: x.medida || '', marca: x.marca || x.categoria || '', qtd: x.qtd || '', fornecedor: forn || '' }
    : { pneu: false, codigo: String(x.codigo || '').trim(), descricao: String(x.descricao || '').trim(), qtd: x.qtd || '', valorOrc: x.valorOrc || '', fornecedor: forn || '' };
}
/** Orçamento lido {oficina, fo}: num card CSS tudo vira FO. Devolve um orçamento novo (não mexe no original). */
function vd_orcCss_(orc, nomeCard) {
  if (!orc || !vd_cardCss_(nomeCard) || !(orc.oficina || []).length) return orc;
  var forn = vd_nomeCss_(nomeCard);
  return { origem: orc.origem, oficina: [], fo: (orc.fo || []).concat(orc.oficina.map(function (x) { return vd_pecaParaFo_(x, forn); })) };
}

function vd_orcExpandir_(lista) {
  return (lista || []).map(function (x) {
    // 29/12/2026 (TBR8I78): 5º campo do pneu = descrição do orçamento (tem o modelo); só existe com a marca lida
    return x[0] === 'P' && (x.length === 4 || (x.length === 5 && /^PNEU|\bPNEUS?\b/.test(x[4])))
      ? Object.assign({ pneu: true, medida: x[1], marca: x[2], categoria: '', qtd: x[3] }, x[4] ? { descricaoOrc: x[4] } : {})
      : { pneu: false, codigo: x[0], descricao: vd_limparDescricao_(x[1]), tipos: [], qtd: x[2], dica: x[3] || '', valorOrc: x[4] || '', codigoAntigo: x[5] || '', naoComprar: !!x[6], naoMotivo: x[6] || '' };
  });
}

/* ============================ TRAVA DA DESCRIÇÃO ============================
 * A descrição só muda pelo formulário ou pelo robô. Cada gravação oficial registra uma
 * assinatura (VD_DESC_<id>) e guarda o texto na aba TRAVA da planilha de backup. A cada
 * minuto, descrição diferente da assinatura = edição manual -> restaura e avisa quem editou.
 * Desligar: propriedade VD_TRAVA_DESC = NAO.
 */
var TR = { PREFIXO: 'VD_DESC_', ABA: 'TRAVA', ESPERA_MS: 40 * 1000, AVISO_MS: 60 * 60 * 1000 };

function tr_hash_(desc) {
  var s = String(desc || '').replace(/\s+$/, '');
  var h = 0;
  for (var i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return (h >>> 0) + ':' + s.length;
}

function tr_aba_() {
  var sh0 = vd_planilhaBackup_();
  var ss = sh0.getParent();
  var sh = ss.getSheetByName(TR.ABA);
  if (!sh) {
    sh = ss.insertSheet(TR.ABA);
    sh.appendRow(['Card id', 'Assinatura', 'Quando', 'Descrição oficial']);
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Guarda a versão oficial de vários cards de uma vez: [{id, desc}]. */
function tr_guardarLote_(itens) {
  if (!itens.length) return;
  var sh = tr_aba_();
  var n = sh.getLastRow();
  var ids = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  var props = {}, novos = [], agora = new Date();
  itens.forEach(function (it) {
    var h = tr_hash_(it.desc);
    props[TR.PREFIXO + it.id] = h;
    var linha = [it.id, h, agora, String(it.desc || '')];
    var comCompleta = typeof it.completa === 'string';
    if (comCompleta) linha.push(it.completa);
    var k = ids.indexOf(it.id);
    if (k >= 0) sh.getRange(k + 2, 1, 1, linha.length).setValues([linha]);
    else { novos.push(linha.length === 5 ? linha : linha.concat([''])); ids.push(it.id); }
    if (comCompleta) {
      try { if (it.completa.length < 90000) CacheService.getScriptCache().put('vd_cmp_' + it.id, '#' + h + '|' + it.completa, 21600); else CacheService.getScriptCache().remove('vd_cmp_' + it.id); } catch (e) {}
      try { if (it.completa && it.completa.length < 90000) CacheService.getScriptCache().put('vd_cmpg_' + it.id, '#' + h + '|' + Date.now() + '|' + it.completa, 3600); else CacheService.getScriptCache().remove('vd_cmpg_' + it.id); } catch (e) {}
      if (VD_CMP_MEM) VD_CMP_MEM[it.id] = it.completa;
    }
  });
  // linha nova: a última linha é relida dentro do mutex — duas gravações de cards sem linha ao mesmo tempo não se sobrescrevem (10/10/2026)
  if (novos.length) sg_secao_('TRAVA_NOVA', function () { var n2 = sh.getLastRow(); sh.getRange(n2 + 1, 1, novos.length, 5).setValues(novos); });
  PropertiesService.getScriptProperties().setProperties(props);
  // últimas assinaturas GRAVADAS pelo robô/formulário (a linha de base não entra: ela só
  // fotografa o que já estava no card, que pode ser edição de pessoa)
  itens.forEach(function (it) { if (!it.base) tr_marcarRecente_(it.id, props[TR.PREFIXO + it.id]); });
}

/** Guarda (6 h) as últimas assinaturas que o robô/formulário gravou num card. O log de
 *  descrição (Código.gs) usa isto para não tratar essas gravações como edição de pessoa. */
function tr_marcarRecente_(cardId, h) {
  try {
    var cache = CacheService.getScriptCache(), k = 'tr_rec_' + cardId, lista = [];
    try { lista = JSON.parse(cache.get(k) || '[]'); } catch (e) {}
    lista = lista.filter(function (x) { return x !== h; }).concat([h]).slice(-12);
    cache.put(k, JSON.stringify(lista), 21600);
    var lp = {}; lp[k] = JSON.stringify(lista); lic_espelhar_(lp, 21600);
  } catch (e) { console.log('trava/recentes: ' + e); }
}

/** true se esta descrição foi gravada pelo robô/formulário nas últimas 6 h. */
function tr_ehOficial_(cardId, desc) {
  try { return JSON.parse(CacheService.getScriptCache().get('tr_rec_' + cardId) || '[]').indexOf(tr_hash_(desc)) >= 0; } catch (e) { return false; }
}

function tr_guardar_(cardId, desc) { tr_guardarLote_([{ id: cardId, desc: desc }]); }

/** Descrição oficial guardada (ou null). */
function tr_ler_(cardId) {
  var sh = tr_aba_();
  var n = sh.getLastRow();
  if (n < 2) return null;
  var ids = sh.getRange(2, 1, n - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === cardId) return String(sh.getRange(i + 2, 4).getValue());
  return null;
}

/** Grava a descrição de um card (PUT) e registra como versão oficial. extra = outros campos do PUT. */
function vd_gravarDesc_(cardId, desc, token, extra) {
  var payload = extra || {};
  var vit = null, jaTinha = '';
  try {
    jaTinha = vd_completa_(cardId);
    var c = vd_api_('/cards/' + cardId, { cru: true, query: { fields: 'name,desc', checklists: 'all', checkItem_fields: 'name,state,due' } });
    var vitrineAntiga = c.desc || '';
    var itensPg = [];
    (c.checklists || []).filter(function (k) { return /^PAGAS/i.test((k.name || '').trim()); }).forEach(function (k) { itensPg = itensPg.concat(k.checkItems || []); });
    vit = vd_vitrine_(desc, payload.name || c.name, itensPg);
  } catch (e) { console.log('vitrine: ' + e); vit = null; }
  payload.desc = vit === null ? desc : vit;
  // 10/10/2026 (revisão): o Trello recusa descrição acima de 16.384 caracteres (erro 400 depois de os checklists já terem sido
  // gravados; toda ação seguinte no card falhava). Vitrine grande: primeiro saem os links de anúncio, depois corta com aviso.
  if (payload.desc.length > 16000) {
    payload.desc = payload.desc.replace(/\s*\[🔗[^\]]*\]\([^)]*\)/g, '');
    if (payload.desc.length > 16000) { var corte = payload.desc.lastIndexOf('\n', 15800); payload.desc = payload.desc.slice(0, corte > 12000 ? corte : 15800) + '\n\n_(descrição resumida: o card passou do limite do Trello — o histórico completo está nos comentários e no formulário)_'; }
  }
  // 10/10/2026 (revisão): a cópia oficial (TRAVA) ia DEPOIS do Trello e o erro era engolido — quando a planilha falhava, a vitrine
  // nova ficava no card sem a completa por trás: a cotação recém-lançada sumia do formulário e a trava desfazia a vitrine culpando
  // quem salvou ("🔒 ALTERAÇÃO NÃO PERMITIDA"). Agora a TRAVA é gravada ANTES; se falhar, nada muda no card e quem salvou vê o erro.
  // Se o Trello falhar depois, a cópia oficial volta ao que era (senão o reenvio leria a completa nova e duplicaria a cotação).
  if (desc.length > 45000) { try { vd_avisarDescGrande_(cardId, desc.length); } catch (e) {} }
  try { tr_guardarLote_([{ id: cardId, desc: payload.desc, completa: vit === null ? '' : desc }]); }
  catch (e) { console.log('trava: ' + e); throw new Error('Não consegui guardar a descrição na planilha de controle (' + String((e && e.message) || e).slice(0, 120) + '). Nada foi alterado no card — tente de novo em alguns segundos.'); }
  try { vd_api_('/cards/' + cardId, { method: 'put', payload: payload }, token); }
  catch (e) {
    try { if (typeof vitrineAntiga === 'string') tr_guardarLote_([{ id: cardId, desc: vitrineAntiga, completa: jaTinha || '' }]); } catch (e2) { console.log('trava/desfazer: ' + e2); }
    throw e;
  }
  // 1ª vez com vitrine: o texto antigo fora do padrão vai para um comentário (não se perde de vista)
  if (vit !== null && !jaTinha) {
    try {
      var leg = vd_textoLegado_(desc);
      if (leg) {
        leg = leg.replace(/^\s*([-=_*~+.]\s*){3,}$/gm, '───');
        if (leg.length > 15000) leg = leg.slice(0, 15000) + '\n(…)';
        vd_api_('/cards/' + cardId + '/actions/comments', { method: 'post', payload: { text: '📄 **Texto antigo do card** (guardado aqui ao organizar a descrição):\n\n' + leg } });
      }
    } catch (e) { console.log('vitrine/legado: ' + e); }
  }
}

/** Descrição completa perto do limite da célula da planilha (50.000 caracteres): avisa a diretoria uma vez por dia por card. */
function vd_avisarDescGrande_(cardId, tam) {
  var cache = CacheService.getScriptCache(), k = 'vd_grande_' + cardId;
  if (cache.get(k)) return;
  cache.put(k, '1', 21600);
  var c = vd_api_('/cards/' + cardId, { cru: true, query: { fields: 'name,shortUrl' } });
  MailApp.sendEmail(SD.EMAIL, 'Trello: descrição do card ' + (c.name || cardId) + ' muito grande (' + tam + ' caracteres)',
    'A descrição completa do card ' + (c.name || '') + ' (' + (c.shortUrl || cardId) + ') tem ' + tam + ' caracteres — o limite da planilha de controle é 50.000.\n' +
    'Acima disso o salvamento passa a falhar. Caminho: arquivar o histórico antigo de cotações do card (ou abrir um card novo para o que falta).');
}

/** Redesenha a vitrine de um card a partir da completa guardada (ex.: depois de uma compra). */
function vd_redesenhar_(cardId, token) {
  var desc = vd_completa_(cardId);
  if (!desc) desc = vd_api_('/cards/' + cardId, { cru: true, query: { fields: 'desc' } }).desc || '';
  vd_gravarDesc_(cardId, desc, token);
}

/** Ciclo de 1 minuto: desfaz edição manual da descrição. */
function tr_executar_() {
  if (!vd_ligado_() || vd_modo_() !== 'ATIVO' || vd_prop_('VD_TRAVA_DESC', 'SIM') === 'NAO') return 0;
  var board = vd_board_();
  var props = PropertiesService.getScriptProperties();
  var todas = null;   // todas as propriedades: só lidas quando há card para conferir (10/10/2026 — era a cada minuto, ~400 KB)
  var agora = Date.now();
  // só os cards cuja descrição mudou (histórico do quadro), não o quadro inteiro: no principal são ~650 cards.
  // Edição dos últimos 40 s fica para o próximo ciclo (gravação do formulário em andamento).
  var ate = agora - TR.ESPERA_MS, desde = vd_marca_('TR_ACT');
  if (!desde) { vd_marcaSet_('TR_ACT', new Date(ate).toISOString()); return 0; }
  if (new Date(desde).getTime() >= ate) return 0;
  var acts = vd_acoesQuadro_(board, { filter: 'updateCard:desc', since: desde, before: new Date(ate).toISOString(), limit: 200, fields: 'data,date' });
  vd_marcaSet_('TR_ACT', new Date(ate).toISOString());
  var ids = [];
  acts.forEach(function (a) { var id = a.data && a.data.card && a.data.card.id; if (id && ids.indexOf(id) < 0) ids.push(id); });
  var cards = [];
  ids.forEach(function (id) {
    if (vd_legado_(id)) return;
    try { cards.push(vd_api_('/cards/' + id, { cru: true, query: { fields: 'name,desc,shortLink,shortUrl,dateLastActivity,closed' } })); } catch (e) {}
  });
  var baseline = [], restaurados = 0;
  if (!cards.length) return 0;
  todas = props.getProperties();
  cards.forEach(function (c) {
    if (c.closed) return;
    if (vd_legado_(c.id)) return;   // card antigo: segue o jeito antigo
    var chave = TR.PREFIXO + c.id;
    var h = tr_hash_(c.desc);
    if (!todas[chave]) { baseline.push({ id: c.id, desc: c.desc, base: true }); return; }
    if (todas[chave] === h) return;
    // mudou: dá um tempo para gravação em andamento (formulário) registrar a assinatura
    var atual = props.getProperty(chave);
    if (atual === h) return;
    var acs = [];
    try { acs = vd_api_('/cards/' + c.id + '/actions', { query: { filter: 'updateCard:desc', limit: 1, memberCreator_fields: 'username' } }) || []; } catch (e) {}
    var ultima = acs[0];
    if (ultima && agora - new Date(ultima.date).getTime() < TR.ESPERA_MS) return;   // gravação recente: o marcador ainda cobre, volta no próximo ciclo
    var oficial = tr_ler_(c.id);
    if (oficial === null) { baseline.push({ id: c.id, desc: c.desc, base: true }); return; }
    if (tr_hash_(oficial) === h) { props.setProperty(chave, h); return; }
    var quem = ultima && ultima.memberCreator ? ultima.memberCreator.username : '';
    vd_backup_(c, 'edição manual desfeita pela trava' + (quem ? ' (' + quem + ')' : ''));
    tr_marcarRecente_(c.id, tr_hash_(oficial));   // o log de descrição não conta a restauração como edição
    vd_api_('/cards/' + c.id, { method: 'put', payload: { desc: oficial } });
    restaurados++;
    var chaveAv = 'VD_DESC_AV_' + c.id;
    if (agora - (+(todas[chaveAv] || 0)) > TR.AVISO_MS) {
      try {
        vd_comentar_(c, (quem ? '@' + quem + ' ' : '') + '🔒 **ALTERAÇÃO NÃO PERMITIDA** — a descrição só muda pelo formulário; o texto voltou ao original. ' +
          'Use **' + VD_LINK.EDITAR + '** (peças/carro) ou **' + VD_LINK.COMPRA + '**.' + (function () { try { return es_autor_(c.id); } catch (e) { return ''; } })());
      } catch (e) {}
      props.setProperty(chaveAv, String(agora));
    }
  });
  if (baseline.length) tr_guardarLote_(baseline);
  if (restaurados) console.log('trava: ' + restaurados + ' descrição(ões) restaurada(s)');
  return restaurados;
}

/* ============================ DIAS ÚTEIS ============================
 * Prazo de peça (cotação e compra) conta só dias úteis: pula sábado, domingo e os feriados
 * nacionais + municipais de TODAS as cidades do grupo (Toledo, Marechal C. Rondon, Cascavel,
 * Campo Mourão). O Paraná não tem feriado estadual (19/12 não é feriado civil).
 * Carnaval (segunda e terça) conta como feriado. Outros pontos facultativos (Cinzas, 24/12,
 * 31/12…) contam como dia útil.
 * Feriado a mais num ano (decreto, transferência): propriedade DU_EXTRAS = "2026-10-19, 2027-02-15".
 * Dia que NÃO é feriado naquele ano: propriedade DU_REMOVER, mesmo formato.
 * Voltar a contar dias corridos: propriedade VD_DIAS_UTEIS = NAO.
 * Conferir a lista de um ano: rodar du_listarFeriados (mostra o ano atual e o seguinte).
 */
var DU = {
  FIXOS: {
    '01-01': 'Confraternização Universal', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho',
    '09-07': 'Independência', '10-12': 'N. Sra. Aparecida', '11-02': 'Finados',
    '11-15': 'Proclamação da República', '11-20': 'Consciência Negra', '12-25': 'Natal',
    '03-19': 'São José — Campo Mourão', '07-25': 'Aniversário de Marechal C. Rondon',
    '10-10': 'Aniversário de Campo Mourão', '10-31': 'Reforma Luterana — Marechal C. Rondon',
    '11-14': 'Aniversário de Cascavel', '12-14': 'Aniversário de Toledo'
  },
  MOVEIS: [[-48, 'Carnaval (segunda)'], [-47, 'Carnaval (terça)'], [-2, 'Sexta-feira Santa'], [60, 'Corpus Christi']],   // dias a partir da Páscoa
  EXTRAS: { '2026-10-19': 'Aniversário de Campo Mourão (decreto 2026)' }
};
var DU_CACHE = {};

function du_pad_(n) { return (n < 10 ? '0' : '') + n; }
function du_chave_(d) { return d.getFullYear() + '-' + du_pad_(d.getMonth() + 1) + '-' + du_pad_(d.getDate()); }

/** Domingo de Páscoa (algoritmo de Meeus/Butcher). */
function du_pascoa_(a) {
  var b = Math.floor(a / 100), c = a % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  var g = Math.floor((b - f + 1) / 3), h = (19 * (a % 19) + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  var l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor(((a % 19) + 11 * h + 22 * l) / 451);
  var mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(a, mes - 1, dia, 12);
}

function du_lerProp_(nome) {
  var out = [];
  String(vd_prop_(nome, '') || '').split(/[,;\s]+/).forEach(function (t) {
    var m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/) || t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return;
    out.push(m[1].length === 4 ? m[1] + '-' + m[2] + '-' + m[3] : m[3] + '-' + du_pad_(+m[2]) + '-' + du_pad_(+m[1]));
  });
  return out;
}

/** Feriados de um ano: { 'aaaa-mm-dd': nome }. */
function du_feriados_(ano) {
  if (DU_CACHE[ano]) return DU_CACHE[ano];
  var f = {};
  Object.keys(DU.FIXOS).forEach(function (md) { f[ano + '-' + md] = DU.FIXOS[md]; });
  var p = du_pascoa_(ano);
  DU.MOVEIS.forEach(function (mv) { var d = new Date(p.getTime()); d.setDate(d.getDate() + mv[0]); f[du_chave_(d)] = mv[1]; });
  Object.keys(DU.EXTRAS).forEach(function (k) { if (k.indexOf(ano + '-') === 0) f[k] = DU.EXTRAS[k]; });
  du_lerProp_('DU_EXTRAS').forEach(function (k) { if (k.indexOf(ano + '-') === 0) f[k] = f[k] || 'feriado extra (DU_EXTRAS)'; });
  du_lerProp_('DU_REMOVER').forEach(function (k) { delete f[k]; });
  DU_CACHE[ano] = f;
  return f;
}

function du_ehUtil_(d) {
  var w = d.getDay();
  if (w === 0 || w === 6) return false;
  return !du_feriados_(d.getFullYear())[du_chave_(d)];
}

/** Data (ISO, meio-dia) = hoje + N dias úteis. 0 = hoje. */
function du_somarUteis_(dias, base) {
  var n = parseInt(dias, 10) || 0, h = base ? new Date(base) : new Date();
  if (isNaN(h.getTime())) h = new Date();
  var d = new Date(h.getFullYear(), h.getMonth(), h.getDate(), 12, 0, 0);
  if (vd_prop_('VD_DIAS_UTEIS', 'SIM') === 'NAO') { d.setDate(d.getDate() + n); return d.toISOString(); }
  var guarda = 0;
  while (n > 0 && guarda++ < 400) { d.setDate(d.getDate() + 1); if (du_ehUtil_(d)) n--; }
  return d.toISOString();
}

/** Roda na mão: mostra no log os feriados considerados no ano atual e no próximo. */
function du_listarFeriados() {
  var a = new Date().getFullYear();
  [a, a + 1].forEach(function (ano) {
    var f = du_feriados_(ano);
    Logger.log(ano + ':\n' + Object.keys(f).sort().map(function (k) {
      var d = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), 12);
      return k.slice(8, 10) + '/' + k.slice(5, 7) + ' ' + ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()] + ' — ' + f[k];
    }).join('\n'));
  });
}

/* ============================ BACKUP ============================ */

function vd_planilhaBackup_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('VD_PLANILHA_BACKUP');
  if (id) { try { return SpreadsheetApp.openById(id).getSheets()[0]; } catch (e) {} }
  var ss = SpreadsheetApp.create('Validação Trello — backup de descrições');
  var sh = ss.getSheets()[0];
  sh.appendRow(['Data', 'Quadro', 'Card', 'Link', 'Motivo', 'Descrição ORIGINAL (antes do robô)']);
  sh.setFrozenRows(1);
  props.setProperty('VD_PLANILHA_BACKUP', ss.getId());
  return sh;
}

function vd_backup_(card, motivo) {
  vd_planilhaBackup_().appendRow([new Date(), vd_board_(), card.name, card.shortUrl || card.url, motivo, card.desc]);
}

/** Restaura a última descrição guardada de um card (passar o shortLink, ex.: 'aB12cD34'). */
function vd_restaurarDescricao(shortLink) {
  var sh = vd_planilhaBackup_();
  var v = sh.getDataRange().getValues();
  for (var i = v.length - 1; i > 0; i--) {
    if (String(v[i][3]).indexOf(shortLink) >= 0) {
      var cRest = vd_api_('/cards/' + shortLink, { query: { fields: 'id' } });
      vd_gravarDesc_(cRest.id, v[i][5]);
      Logger.log('Restaurado: ' + v[i][2]);
      return;
    }
  }
  Logger.log('Nenhum backup para ' + shortLink);
}

/* ============================ QUEM CRIOU ============================ */

/* 10/10/2026 (revisão): o "criador" vinha só da ação createCard — card aberto pela Rotina (token da diretoria) ou recriado pelo
 * robô mencionava a diretoria em vez do consultor. Agora a fonte é o campo personalizado "Consultor" quando preenchido (a
 * diretoria pode corrigir direto no card: "@usuario"); sem ele, a ação de criação; se quem criou é da diretoria/robô e a
 * descrição diz "_Pedido enviado por Fulano_", procura esse nome entre os membros do quadro.
 * 17/12/2026 (Weslley: "Ajusta rotina pra colocar o @ certo"; plano de 03/12, TBE7F64): o Sid digitava "SIDI" no campo e o
 * robô só punha o @ na frente — "@sidi" não é usuário do Trello, não notificava ninguém e travava a autorização do particular.
 * Agora o campo só vale se for usuário MEMBRO do quadro; senão, nome/apelido que bata com um membro só (ex.: "sidi" → Sidclei
 * → @sidcleimalmann1); senão quem criou o card. O cf_sincronizar_ regrava o campo com o @ certo. O cache leva junto o texto
 * do campo: mudou o campo, recalcula na hora (antes esperava 6 h). Desligar: VD_CONSULTOR_MEMBRO = NAO (volta à regra antiga). */
function vd_criador_(cardId, itensCampos) {
  // quem criou o card não muda: cache de 6 h (06/10/2026 — era 1 chamada a cada abertura do formulário e a cada comentário do robô)
  var cache = null, k = 'vd_criador2_' + cardId, salvo = null;
  try { cache = CacheService.getScriptCache(); salvo = JSON.parse(cache.get(k) || 'null'); } catch (e) {}
  var defC = null; try { defC = (typeof cf_defs_ === 'function') ? cf_defs_()['Consultor'] : null; } catch (e) {}
  var textoDe = function (itens) {
    var itC = defC ? (itens || []).filter(function (i) { return i.idCustomField === defC.id; })[0] : null;
    return itC && itC.value && itC.value.text ? String(itC.value.text) : '';
  };
  // quem chamou já tem os campos do card (cf_sincronizar_): confere se o campo mudou desde o cache
  if (salvo && salvo.q && (!itensCampos || textoDe(itensCampos) === salvo.t)) return salvo.q;
  var quem = '', campo = '';
  try {
    // 1) campo "Consultor" do card
    try {
      if (defC) {
        var itensC = itensCampos || vd_api_('/cards/' + cardId + '/customFieldItems', { cru: true }) || [];
        campo = textoDe(itensC);
        var tC = vd_consultorDoCampo_(campo);
        if (tC && tC !== 'timweslley' && !vdf_ehAutorizador_({ username: tC })) quem = tC;
      }
    } catch (e0) {}
    // 2) ação de criação
    if (!quem) {
      var acts = vd_api_('/cards/' + cardId + '/actions', {
        query: { filter: 'createCard,copyCard,moveCardToBoard,emailCard,convertToCardFromCheckItem', limit: 50, memberCreator_fields: 'username,fullName' }
      });
      if (acts && acts.length) {
        var a = acts[acts.length - 1];
        if (a.memberCreator) quem = a.memberCreator.username;
      }
      // 3) criado pela diretoria/robô em nome de alguém: "_Pedido enviado por Fulano_" na descrição completa
      try {
        var ehDir = !quem || vdf_ehAutorizador_({ username: quem }) || quem === 'timweslley';
        if (ehDir) {
          var desc = vd_completa_(cardId) || '';
          var mP = desc.match(/Pedido enviado por\s+([^_\n]+?)\s+pelo formul/i);
          if (mP) { var u = vd_membroPorNome_(mP[1]); if (u) quem = u; }
        }
      } catch (e1) {}
    }
    try { if (cache && quem) cache.put(k, JSON.stringify({ q: quem, t: campo }), 21600); } catch (e2) {}
  } catch (e) {}
  return quem;
}
/** Membros do quadro [[nome completo sem acento, username], …] (cache 6 h). */
function vd_membrosQuadro_() {
  var cache = CacheService.getScriptCache(), k = 'vd_membros_' + vd_board_(), lista = null;
  try { lista = JSON.parse(cache.get(k) || 'null'); } catch (e) {}
  if (!lista) {
    lista = (vd_api_('/boards/' + vd_board_() + '/members', { cru: true, query: { fields: 'username,fullName' } }) || []).map(function (m) { return [vd_semAcento_(m.fullName || '').replace(/\s+/g, ' ').trim(), String(m.username || '').toLowerCase()]; });
    try { cache.put(k, JSON.stringify(lista), 21600); } catch (e) {}
  }
  return lista;
}
/** username do membro do quadro com este nome completo (cache 6 h); '' se não achar. */
function vd_membroPorNome_(nome) {
  var alvo = vd_semAcento_(nome).replace(/\s+/g, ' ').trim();
  if (!alvo) return '';
  var m = vd_membrosQuadro_().filter(function (x) { return x[0] === alvo; })[0];
  return m ? m[1] : '';
}
/** 17/12/2026: username de membro do quadro a partir do texto do campo "Consultor" ('' se não der para saber com certeza).
 *  "@sidcleimalmann1" (membro) → ele mesmo · "SIDI"/"SID"/"Sidclei" → o único membro cujo nome ou usuário começa assim ·
 *  "@conferente85" (não é membro) / apelido que bate com dois membros → ''. Regra antiga (só o formato): VD_CONSULTOR_MEMBRO = NAO. */
function vd_consultorDoCampo_(texto) {
  var t = String(texto || '').replace(/^@/, '').trim().toLowerCase();
  if (!/^[\w.\-]{3,}$/.test(t) && !/^[a-zà-ú][a-zà-ú\s]{2,}$/i.test(t)) return '';
  if (vd_prop_('VD_CONSULTOR_MEMBRO', 'SIM') === 'NAO') return /^[\w.\-]{3,}$/.test(t) ? t : '';
  var lista = []; try { lista = vd_membrosQuadro_() || []; } catch (e) { return ''; }
  if (!lista.length) return '';
  if (lista.some(function (x) { return x[1] === t; })) return t;
  return vd_consultorPorApelido_(t, lista);
}
/** Apelido → username: compara só letras, com o 1º nome e o usuário de cada membro, nos dois sentidos ("sid" ⊂ "sidclei";
 *  apelido de até 5 letras, como "sidi", pelas 3 primeiras). Só devolve quando um membro só bate; empate ou nada → ''. */
function vd_consultorPorApelido_(t, lista) {
  var so = function (s) { return vd_semAcento_(s).toLowerCase().replace(/[^a-z]/g, ''); };
  var a = so(t); if (a.length < 3) return '';
  var nivel = function (x) {
    var nome = so(String(x[0]).split(' ')[0]), user = so(x[1]);
    if (nome === a || user === a) return 3;
    if ((nome && (nome.indexOf(a) === 0 || a.indexOf(nome) === 0)) || (user && user.indexOf(a) === 0)) return 2;
    // só apelido curto (até 5 letras, como "sidi"): "conferente" não pode virar "contas" pelas 3 primeiras letras
    if (a.length <= 5 && (nome.slice(0, 3) === a.slice(0, 3) || user.slice(0, 3) === a.slice(0, 3))) return 1;
    return 0;
  };
  for (var n = 3; n >= 1; n--) {
    var achou = lista.filter(function (x) { return nivel(x) === n; });
    if (achou.length === 1) return achou[0][1];
    if (achou.length > 1) return '';
  }
  return '';
}

/* ============================ NÚCLEO ============================ */

/** Junta as várias linhas 'item N: falta o tipo de peça' numa só. */
function vd_agruparTipo_(faltas) {
  var nums = [], outras = [];
  faltas.forEach(function (f) {
    var m = f.match(/^item (\d+) \(.*\): falta o tipo de peça/);
    if (m) nums.push(m[1]); else outras.push(f);
  });
  if (nums.length < 2) return faltas;
  return outras.concat(['falta marcar o tipo de peça (GENUÍNO, ORIGINAL, PARALELO ou USADO) nos itens ' + nums.join(', ')]);
}

function vd_anosSeCruzam_(a, b) {
  var x = String(a || '').match(/(19|20)\d\d/g) || [], y = String(b || '').match(/(19|20)\d\d/g) || [];
  if (!x.length || !y.length) return true;
  return x.some(function (v) { return y.indexOf(v) >= 0; });
}

/* 01/12/2026 (monitor 17/11–01/12: EPU6J15 2 avisos em 25 s só com menções diferentes; PXuQU3rQ 4 avisos em 6 min na criação
 * do card pela Rotina): o ⚠️ FALTA DADOS menciona a equipe, então cada aviso a mais é uma notificação a mais.
 *  - mesma lista de faltas avisada neste card há menos de 10 min (por outra execução) -> 'IGUAL': não comenta de novo;
 *  - lista diferente, mas saiu aviso há menos de 5 min -> 'ESPERAR': segura; o próximo ciclo avisa o estado final;
 *  - card aberto pela Rotina há menos de 3 min (orçamento ainda entrando) -> 'ESPERAR'.
 * A coluna muda na hora de qualquer jeito — só o comentário espera. Ligado no principal em 02/12/2026 00h05 (OK do Weslley); VD_FD_CALMA=NAO desliga. */
var VD_FD = { IGUAL_MS: 10 * 60 * 1000, ESPERA_MS: 5 * 60 * 1000, ROTINA_MS: 3 * 60 * 1000 };
function vd_fdCalma_(idCard, sig, agora, props) {
  try {
    if (!(vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_FD_CALMA', 'SIM') !== 'NAO')) return '';
    var g = String(props.getProperty('VD_FDT_' + idCard) || ''), i = g.indexOf('|');
    var t = i > 0 ? +g.slice(0, i) : 0, sigAnt = i > 0 ? g.slice(i + 1) : '';
    if (t && agora - t < VD_FD.IGUAL_MS && sigAnt === sig) return 'IGUAL';
    if (t && agora - t < VD_FD.ESPERA_MS) return 'ESPERAR';
    if (!t && props.getProperty('VD_ROTINA_' + idCard)) {
      var criado = parseInt(String(idCard).slice(0, 8), 16) * 1000;   // o id do card do Trello começa com a hora da criação
      if (criado && agora - criado < VD_FD.ROTINA_MS) return 'ESPERAR';
    }
  } catch (e) { console.log('aviso FALTA DADOS (calma): ' + e); }
  return '';
}

/* 29/12/2026 (revisão de 24 a 29/12): o aviso repetia a menção sem nada novo para a equipe — "🆕 PEÇA NOVA" e, minutos depois, "⚠️ FALTA DADOS
 * (PEÇA NOVA)" com a mesma falta (AXJ3164, TAZ9A88); e card já em FALTA DADOS com a lista só menor, ex.: a rotina preencheu o nº da ordem
 * (UCJ1J91, BAE9D33, JHS5E60, SFL8I93, SFI9E71). true = tudo que falta agora já foi avisado. Falta nova avisa. Desligar: VD_FD_SO_NOVO=NAO. */
function vd_fdSoDiminuiu_(antes, agora) {
  try {
    if (vd_prop_('VD_FD_SO_NOVO', 'SIM') === 'NAO') return false;
    if (!antes || /^OK(#|$)/.test(antes) || /^OK(#|$)/.test(agora)) return false;
    var ler = function (sig) {
      var r = { outras: {}, nums: {}, tipos: 0 };
      String(sig).split(/[|#]/).forEach(function (f) {
        f = f.trim(); if (!f) return;
        var g = f.match(/^falta marcar o tipo de peça .* nos itens ([\d, ]+)$/), u = f.match(/^(?:item (\d+)|peça nova) \(.*\): falta o tipo de peça/);
        if (g) g[1].split(',').forEach(function (n) { r.nums[n.trim()] = 1; r.tipos++; });
        else if (u) { r.tipos++; if (u[1]) r.nums[u[1]] = 1; else r.novas = (r.novas || 0) + 1; }
        else r.outras[f.replace(/^item \d+/, 'peça nova')] = 1;
      });
      return r;
    };
    var a = ler(antes), b = ler(agora);
    if (!Object.keys(b.outras).every(function (f) { return a.outras[f]; })) return false;
    // o aviso de peça nova não traz o número do item: aí vale a quantidade
    return a.novas ? b.tipos <= a.tipos : b.tipos <= a.tipos && Object.keys(b.nums).every(function (n) { return a.nums[n]; });
  } catch (e) { console.log('aviso FALTA DADOS (só o novo): ' + e); return false; }
}

/** Cards com aviso ⚠️ segurado (VD_FD_PEND = ids separados por vírgula): o ciclo olha de novo mesmo sem ação no quadro. */
function vd_fdPendentes_() {
  try { return String(PropertiesService.getScriptProperties().getProperty('VD_FD_PEND') || '').split(',').filter(function (x) { return /^[0-9a-f]{24}$/.test(x); }); } catch (e) { return []; }
}
function vd_fdPendente_(idCard, por) {
  try {
    var l = vd_fdPendentes_(), k = l.indexOf(idCard);
    if (por ? k >= 0 : k < 0) return;
    if (por) l.push(idCard); else l.splice(k, 1);
    PropertiesService.getScriptProperties().setProperty('VD_FD_PEND', l.slice(-50).join(','));
  } catch (e) { console.log('aviso segurado (lista): ' + e); }
}

function vd_comentar_(card, txt) {
  vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: txt } });
}

function vd_mover_(card, idLista, pos) {
  var de = card.idList;
  try { st_permitir_(card.id, idLista); } catch (e) {}   // antes do PUT: a trava de colunas não desfaz
  vd_api_('/cards/' + card.id, { method: 'put', payload: { idList: idLista, pos: pos || 'top' } });
  card.idList = idLista;
  try {
    var nomes = {}; var ls = vd_listas_(vd_board_()); Object.keys(ls).forEach(function (k) { nomes[ls[k]] = k; });
    ev_registrar_('COLUNA', card, 'robô', null, { detalhe: (nomes[de] || '?') + ' → ' + (nomes[idLista] || '?') });
  } catch (e) {}
}

/** A descrição do card no Trello já não é a que o robô leu no início do ciclo? (alguém salvou pelo formulário enquanto ele lia anexos) */
function vd_descMudou_(card) {
  try {
    var c = vd_api_('/cards/' + card.id, { query: { fields: 'desc' } });   // sem cru: compara completa com completa, como o ciclo leu
    return String(c.desc || '') !== String(card.desc || '');
  } catch (e) { console.log('descMudou: ' + e); return false; }
}

/* 22/10/2026 (Weslley, AYT6699: "tive que mandar 2x pra sair de FALTA DADOS para EM COTAÇÃO"): o formulário salvou (tipos
 * marcados) e levou o card para EM COTAÇÃO; 3 s depois o ciclo do robô — com a descrição completa ANTIGA na mão (a gravação
 * da cópia oficial ainda não tinha chegado) — achou "falta o tipo" e devolveu o card para FALTA DADOS, sem comentário (o aviso
 * era igual ao anterior). Antes de devolver para FALTA DADOS um card mexido há pouco, o robô confere se a cópia oficial bate com
 * a descrição que está no Trello e com a que ele leu; se não bate, deixa para o próximo ciclo. */
function vd_completaAtrasada_(card) {
  try {
    var t = Date.parse(card.dateLastActivity || '');
    if (!t || Date.now() - t > 5 * 60 * 1000) return false;   // card parado: segue a regra de sempre
    var c = vd_api_('/cards/' + card.id, { cru: true, query: { fields: 'desc' } });
    var sh = tr_aba_(), cel = sh.getRange('A:A').createTextFinder(card.id).matchEntireCell(true).findNext();
    if (!cel) return false;
    var lin = sh.getRange(cel.getRow(), 1, 1, 5).getValues()[0], cmp = String(lin[4] || '');
    if (!cmp) return false;   // card sem vitrine: a descrição do Trello é a própria
    if (String(lin[1] || '') !== tr_hash_(String(c.desc || ''))) return true;   // a vitrine no Trello é de outra gravação
    return cmp !== String(card.desc || '');   // a completa que o ciclo leu é velha
  } catch (e) { console.log('completaAtrasada: ' + e); return false; }
}

/** 23/10/2026 (Weslley: "alertar o usuário quando abre um card de carro que já existe"): card novo (criado fora do formulário —
 *  à mão no Trello, Butler…) cuja placa já tem outro card ABERTO no quadro ganha um aviso, uma vez (VD_DUP_<id>). O formulário
 *  já faz essa pergunta na hora (aoMudarPlaca / confirmarDuplicado) e marca o card como visto ao criar. */
function vd_avisoDuplicado_(card, ctx, props) {
  var k = 'VD_DUP_' + card.id;
  if (props.getProperty(k)) return;
  // 27/10/2026 (BBI3942): card criado pelo formulário nasce com o marcador "=== COTAÇÃO ===" na descrição — o formulário já
  // perguntou sobre a placa repetida; o ciclo rápido do webhook chegava antes de a marca VD_DUP_ sair da gravação (corrida).
  try { if (vd_dividir_(card.desc).temMarcador) { props.setProperty(k, '1'); return; } } catch (e) {}
  props.setProperty(k, '1');
  var criadoEm = parseInt(String(card.id).slice(0, 8), 16) * 1000;   // card antigo (antes desta regra) não ganha aviso
  if (!criadoEm || Date.now() - criadoEm > 2 * 24 * 3600e3) return;
  var placa = vd_placaDoTexto_(card.name || '');
  if (!placa || !ctx.modoAtivo) return;
  var outros = (vd_api_('/boards/' + ctx.board + '/cards', { cru: true, query: { fields: 'name,idList,shortLink,shortUrl' } }) || []).filter(function (c) {
    return c.id !== card.id && !vdf_cardProtegido_(c.name) && !/^\s*AVISO\b/i.test(c.name || '') && vd_mesmaPlaca_(vd_placaDoTexto_(c.name || '') || '', placa);
  });
  if (!outros.length) return;
  var nomes = {}; Object.keys(ctx.listas || {}).forEach(function (n) { nomes[ctx.listas[n]] = n; });
  var quem = ''; try { quem = vd_criador_(card.id); } catch (e) {}
  vd_comentar_(card, (quem ? '@' + quem + ' ' : '') + '⚠️ **PLACA JÁ TEM CARD ABERTO** — ' + placa + ': ' +
    outros.slice(0, 3).map(function (c) { return '[' + c.name + '](' + c.shortUrl + ') (' + (nomes[c.idList] || '?') + ')'; }).join('; ') +
    '\nSe for o mesmo serviço, use o card que já existe (pedido duplicado atrapalha compras e faturamento). Se for outro serviço ou retorno, pode seguir neste.');
}

/** Confere um card de EM COTAÇÃO / FALTA DADOS. ctx = {board, listas, modoAtivo, prazo, urlForm}. */
/** 03/11/2026: texto da falta quando o campo "Nº Ordem" está vazio ('' se preenchido). Card criado há menos de 2 min fica de fora
 *  (o formulário grava o nº logo depois de criar o card); card sem customFieldItems lido também fica de fora (não acusa no escuro). */
var VD_TXT_FALTA_ORDEM = 'nº da ordem (Databox) — abra a O.S. no Databox e informe o nº pelo ✏️ EDITAR (campo "Nº da ordem")';
function vd_faltaOrdem_(card) {
  try {
    // 13/11/2026 (Weslley, BBV4D31 Ranger Tokio: pedido da seguradora sem nº da ordem ficou 7 min em EM COTAÇÃO): a conferência
    // feita na hora do salvar lia o card SEM o campo e, além disso, card com menos de 2 min ficava de fora — e o robô só olha
    // de novo quando o card tem atividade. Quando o salvar do formulário informa o que foi digitado (_ordemForm), vale isso, na hora.
    if (card && card._ordemForm !== undefined) return String(card._ordemForm).replace(/\D/g, '') ? '' : VD_TXT_FALTA_ORDEM;
    if (!card || !card.customFieldItems) return '';
    if (Date.now() - vd_criadoEmMs_(card.id) < 2 * 60000) return '';
    var d = cf_defs_()[VDF_CAMPO_ORDEM]; if (!d) return '';
    var it = card.customFieldItems.filter(function (i) { return i.idCustomField === d.id; })[0];
    var v = it && it.value ? String(it.value.number !== undefined && it.value.number !== null ? it.value.number : (it.value.text || '')) : '';
    if (v.replace(/\D/g, '')) return '';
    return VD_TXT_FALTA_ORDEM;
  } catch (e) { console.log('nº ordem: ' + e); return ''; }
}
function vd_criadoEmMs_(id) { var n = parseInt(String(id || '').slice(0, 8), 16); return isNaN(n) ? 0 : n * 1000; }

function vd_conferirCard_(card, ctx) {
  var props = PropertiesService.getScriptProperties();
  var nome = card.name || '';
  var res = { card: nome, url: card.shortUrl, acao: '', faltas: [], preenchido: [], avisos: [] };
  try { vd_avisoDuplicado_(card, ctx, props); } catch (e) { console.log('duplicado: ' + e); }

  if (/^\s*AVISO\b/i.test(nome) || /NOVO PEDIDO DE PE[ÇC]A/i.test(nome) || /sem\s+compra\s+de\s+pe[çc]a/i.test(vd_limpar_(String(card.desc || '').split(/=== COTA[ÇC][ÃA]O \(compras\) ===/)[0]))) {   // 13/10/2026: só o pedido conta — o texto antigo guardado abaixo da COTAÇÃO ("SEM COMPRA DE PEÇAS 18/09") fazia o robô ignorar o card inteiro (RAM9I31)
    res.acao = 'ignorado (aviso / sem compra de peça)';
    return res;
  }
  // 22/12/2026 (23h38, 13 cards — ICT9375, BBV4D31, RHR3E14…): a leitura da aba TRAVA falhou num ciclo e o robô ficou com a vitrine
  // no lugar da descrição completa — cada linha da vitrine virou "PEÇA NOVA" e o card foi para FALTA DADOS. Sem a completa não julga.
  // (só card que o robô já conferiu: cópia feita à mão no Trello nasce só com a vitrine e segue recebendo o FALTA DADOS)
  if (vd_ehVitrineSemCompleta_(card.desc) && props.getProperty('VD_PK2_' + card.id) !== null) { res.acao = 'sem a descrição completa (falha de leitura) — fica para o próximo ciclo'; res.pular = true; vd_fdPendente_(card.id, true); return res; }

  // link "Editar peças" nos anexos do card (atalho para o formulário)
  if (ctx.modoAtivo && ctx.urlForm && card.attachments) {
    var temLink = card.attachments.some(function (a) { return VD_LINK.RX_EDITAR.test(a.name || '') || (String(a.url || '').indexOf(ctx.urlForm) === 0 && String(a.url).indexOf('modo=') < 0); });
    if (!temLink) {
      try {
        if (vd_anexarLink_(card, 'EDITAR', ctx.urlForm)) res.linkCriado = true;
      } catch (e) {}
    }
    // link do comprador (cotação / compra)
    if (!card.attachments.some(function (a) { return VD_LINK.RX_COMPRA.test(a.name || ''); })) {
      try { vd_anexarLink_(card, 'COMPRA', ctx.urlForm); } catch (e) {}
    }
  }

  var baseTxt = props.getProperty('VD_NOVAS_' + card.id);
  var base = baseTxt ? JSON.parse(baseTxt) : null;
  var tipoEtiq = (card.labels || []).some(function (l) { return /PARTICULAR/i.test(l.name || ''); }) ? 'PARTICULAR' : '';
  var an = vd_analisar_(card.desc, nome, { base: base, tipo: tipoEtiq });
  var d = an.dados;
  var avisoAnexo = '', faltasExtra = [];
  var lido = null;

  // card sem placa (ex.: PDF arrastado direto para o quadro): tenta achar a placa nos anexos
  if (!base && !d.placa && (card.attachments || []).length && Date.now() < ctx.prazo) {
    var pa = vd_placaDosAnexos_(card, ctx.prazo);
    if (pa.placa && ctx.modoAtivo && vd_descMudou_(card)) { res.acao = 'descrição mudou durante a leitura dos anexos (alguém salvou) — fica para o próximo ciclo'; return res; }
    if (pa.placa) {
      var descP = vd_definirCampo_(card.desc || '', VD_ROT.placa, 'PLACA', pa.placa);
      // título sem placa: se era só nome de arquivo vira a placa; senão a placa entra na frente
      var nomeP = vd_placaDoTexto_(nome) ? nome
        : (/\.(pdf|jpe?g|png|webp)\s*$/i.test(nome) || /^\s*(image|img|pdf_report|whatsapp)/i.test(nome) || !nome.trim() ? pa.placa : pa.placa + ' ' + nome.trim());
      res.preenchido.push('placa');
      res.placaDoAnexo = pa.anexo;
      if (ctx.modoAtivo) {
        vd_backup_(card, 'placa lida do anexo ' + pa.anexo);
        vd_gravarDesc_(card.id, descP, null, nomeP !== nome ? { name: nomeP } : null);
        card.desc = descP;
        if (nomeP !== nome) { card.name = nomeP; nome = nomeP; }
      }
      an = vd_analisar_(ctx.modoAtivo ? card.desc : descP, ctx.modoAtivo ? nome : nomeP, { base: base, tipo: tipoEtiq });
      d = an.dados;
    } else if (pa.varias) {
      res.avisos.push('os anexos mostram mais de uma placa (' + pa.varias.join(', ') + ') — coloque a placa certa no título');
    }
  }

  // dados do carro pelos anexos (não mexe em card que voltou só por peça nova)
  if (!base && d.placa && (card.attachments || []).length && Date.now() < ctx.prazo) {
    lido = vd_lerAnexosCard_(card, d.placa, ctx.prazo, ctx.modoAtivo);
    // 21/10/2026 (SES8I10): ler anexo demora segundos; se alguém salvou pelo formulário nesse meio-tempo, a descrição que o robô
    // tem na mão é velha — gravar por cima apagava chassi/tipo recém-preenchidos e devolvia o card a FALTA DADOS. Fica para o
    // próximo ciclo (a leitura dos anexos já está em cache, então ele volta rápido e com a descrição nova).
    if (ctx.modoAtivo && vd_descMudou_(card)) { res.acao = 'descrição mudou durante a leitura dos anexos (alguém salvou) — fica para o próximo ciclo'; return res; }
    var novaDesc = card.desc || '';
    var origem = [];
    var poe = function (cond, valor, rotRe, rot, nomeCampo) {
      if (cond && valor) { novaDesc = vd_definirCampo_(novaDesc, rotRe, rot, valor.v); res.preenchido.push(nomeCampo); origem.push(valor.anexo); }
    };
    var algum = (!d.chassi && lido.chassi) || (!d.motor && lido.motor) || (!d.ano && lido.ano) || (!d.modelo && lido.modelo) ||
      (!d.cor && lido.cor) || (!d.seguradora && lido.seguradora) || (!d.sinistro && lido.sinistro);
    if (algum && !/\bPLACA\s*[:\-]/i.test(vd_limpar_(novaDesc))) novaDesc = vd_definirCampo_(novaDesc, VD_ROT.placa, 'PLACA', d.placa);
    poe(!d.sinistro, lido.sinistro, VD_ROT_EXTRA.sinistro, 'SINISTRO', 'sinistro');
    poe(!d.seguradora, lido.seguradora, VD_ROT_EXTRA.seguradora, 'SEGURADORA', 'seguradora');
    poe(!d.cor, lido.cor, VD_ROT_EXTRA.cor, 'COR', 'cor');
    poe(!d.chassi, lido.chassi, VD_ROT.chassi, 'CHASSI', 'chassi');
    poe(!d.motor, lido.motor, VD_ROT.motor, 'MOTOR/VERSÃO', 'motor/versão');
    poe(!d.ano, lido.ano, VD_ROT.ano, 'ANO', 'ano');
    poe(!d.modelo, lido.modelo, VD_ROT.modelo, 'MODELO', 'modelo');
    // 01/12/2026 (Weslley, UBJ9J41 — regra geral: "manter a unidade dada pelo consultor e corrigir a seguradora pelo orçamento"):
    // card de seguradora conhecida diferente da que o orçamento nomeia sem dúvida -> corrige descrição, título e (pelo cf_)
    // o campo Seguradora; comenta uma vez. Uma correção por orçamento: se a diretoria voltar atrás, o robô não insiste.
    // Não mexe em PARTICULAR/RETORNO nem em card cujo "seguradora" não é seguradora da lista (concessionária, locadora…).
    var segFix = null;
    try {
      var so = lido.seguradoraOrc;
      if (ctx.modoAtivo && so && so.v && d.seguradora && !vd_semSeguradora_(d.tipo) && vd_prop_('VD_SEG_ORC', 'SIM') !== 'NAO') {
        var kCardSeg = vd_chaveSeguradora_(d.seguradora), marcaSeg = (so.id || so.anexo) + '|' + so.v;
        if (kCardSeg && kCardSeg !== so.v && PropertiesService.getScriptProperties().getProperty('VD_SEGC_' + card.id) !== marcaSeg) {
          segFix = { de: d.seguradora, para: so.v, anexo: so.anexo, marca: marcaSeg };
          novaDesc = vd_definirCampo_(novaDesc, VD_ROT_EXTRA.seguradora, 'SEGURADORA', so.v);
          res.preenchido.push('seguradora corrigida pelo orçamento (' + d.seguradora + ' → ' + so.v + ')'); origem.push(so.anexo);
        }
      }
    } catch (eSeg) { console.log('seguradora pelo orçamento: ' + eSeg); segFix = null; }
    if (!d.chassi && lido.chassiInvalido) res.avisos.push('o anexo ' + lido.chassiInvalido.anexo + ' traz o chassi ' + lido.chassiInvalido.v + ' com ' + lido.chassiInvalido.v.length + ' caracteres (chassi tem 17) — confira no documento do carro e preencha pelo ✏️ EDITAR');
    if (!d.chassi && lido.chassiDivergente) avisoAnexo = 'chassi divergente nos anexos (' + lido.chassiDivergente.join(' / ') + ')';
    else if (!d.chassi && lido.semPlaca) avisoAnexo = 'os anexos lidos não mostram a placa ' + d.placa + ', então o chassi não foi puxado';

    // divergência: chassi da descrição x anexo (barra) / ano (só avisa)
    // 07/12/2026 (Weslley, APZ6563: "o chassi do orçamento está errado e agora o card voltou para falta dados"): chassi confirmado
    // no formulário (pelo documento do carro) vale sobre o do anexo — o robô não devolve mais o card por essa diferença.
    if (d.chassi && vd_chassiValido_(d.chassi) && lido.chassis.length && !lido.chassis.some(function (c) { return c.v === d.chassi; }) && !vd_chassiConfirmado_(card.id, d.chassi)) {
      faltasExtra.push('chassi divergente: descrição ' + d.chassi + ' × anexo ' + lido.chassis.map(function (c) { return c.v + ' (' + c.anexo + ')'; }).join(', ') + ' — confira no documento do carro: se o errado for o do anexo, abra o ✏️ EDITAR, salve e confirme o chassi');
    }
    if (d.ano && lido.ano && !vd_anosSeCruzam_(d.ano, lido.ano.v)) {
      res.avisos.push('ano da descrição (' + d.ano + ') diferente do anexo ' + lido.ano.anexo + ' (' + lido.ano.v + ')');
    }
    res.lidos = lido.lidos;

    if (origem.length) {
      var nomesOrig = origem.filter(function (x, i) { return x && origem.indexOf(x) === i; }).join(', ');
      novaDesc = novaDesc.replace(/\n?_?↳ .*lid[oa]s? do anexo.*_?\n?/g, '\n');
      var linhasN = novaDesc.split('\n'), pos = 0;
      for (var i = 0; i < linhasN.length; i++) if (/^\*\*(MODELO|ANO|MOTOR\/VERSÃO|CHASSI|PLACA|COR|SEGURADORA|SINISTRO):\*\*/.test(linhasN[i])) pos = i + 1;
      linhasN.splice(pos, 0, '_↳ ' + res.preenchido.join(', ') + ' lido(s) do anexo ' + nomesOrig + ' pelo robô_');
      novaDesc = linhasN.join('\n');
      if (ctx.modoAtivo) {
        vd_backup_(card, 'preenchido do anexo: ' + res.preenchido.join(', '));
        // seguradora corrigida: o título leva o nome novo (troca a ÚLTIMA ocorrência do nome antigo — "POLO AZUL AZUL": a cor fica)
        var nomeSeg = '';
        if (segFix) {
          try {
            var reDe = new RegExp('\\b' + String(segFix.de).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi'), ult = -1, mm;
            while ((mm = reDe.exec(nome))) ult = mm.index;
            if (ult >= 0) nomeSeg = (nome.slice(0, ult) + segFix.para + nome.slice(ult + String(segFix.de).length)).replace(/\s+/g, ' ').trim();
          } catch (eT) { nomeSeg = ''; }
        }
        vd_gravarDesc_(card.id, novaDesc, null, nomeSeg && nomeSeg !== nome ? { name: nomeSeg } : null);
        card.desc = novaDesc;
        if (nomeSeg && nomeSeg !== nome) { card.name = nomeSeg; nome = nomeSeg; res.card = nomeSeg; }
        if (segFix) {
          try { PropertiesService.getScriptProperties().setProperty('VD_SEGC_' + card.id, segFix.marca); } catch (eP) {}
          try { vd_comentar_(card, '🔁 **Seguradora corrigida pelo orçamento**: ' + segFix.de + ' → **' + segFix.para + '** (anexo «' + segFix.anexo + '»). A unidade continua a informada no pedido.'); } catch (eC) {}
        }
      }
      an = vd_analisar_(novaDesc, nome, { base: base, tipo: tipoEtiq });
    }

    // orçamento anexado e card sem lista de peças no padrão: importa as peças
    var lp0 = vd_linhasPecas_(an.div.bloco);
    // 01/12/2026 (UBJ9J41): orçamento só de mão de obra em card que já tinha a linha "nenhuma peça…" (sem a marca de M.O. e
    // sem fornecimento declarado) também é importado — sem a marca, o formulário recusava editar o card depois ("Adicione pelo
    // menos uma peça")
    var soMoSemMarca = false;
    try { soMoSemMarca = !!(lido.orcamento && lido.orcamento.soMaoDeObra) && lp0.semOficina && !vd_soMaoDeObra_(card.desc) && !vd_foDeclarado_(card.desc); } catch (eMo) { soMoSemMarca = false; }
    if (lido.orcamento && !an.doOrcamento && !lp0.linhas.length && (!lp0.semOficina || soMoSemMarca)) {
      res.importado = vd_importarOrcamento_(card, an, lido, ctx);
      if (res.importado && ctx.modoAtivo) { nome = card.name; an = vd_analisar_(card.desc, nome, { base: base, tipo: tipoEtiq }); }
    }
  }

  // mantém a "foto" das linhas do consultor atualizada enquanto o card está em EM COTAÇÃO / FALTA DADOS
  vd_pkSet_(card.id, vd_linhasConsultor_(an.div.bloco).map(vd_sigItem_));

  /* 31/12/2026 (3ª rodada, ZZT9A21): card parado em FALTA DADOS só porque o pneu de seguradora está sem marca — e o pneu JÁ foi
   * comprado pelo formulário (item no PAGAS). Esta conferência não olhava o PAGAS e o card não saía mais sozinho. Só quando a
   * falta da marca aparece é que lê os checklists deste card (uma chamada) e analisa de novo com os itens do PAGAS. */
  var pneuPago = false, pagasCard = [];   // a falta da marca saiu porque o pneu já está comprado: o card já andou, não volta para cotação à toa
  if ((an.faltas || []).some(function (f) { return /falta a marca do pneu/.test(f); })) {
    try {
      var pagasPn = vdf_itensPagas_(card.checklists ? card : { checklists: vd_api_('/cards/' + card.id + '/checklists', { query: { checkItem_fields: 'name,state' } }) || [] });
      pagasCard = pagasPn;
      if (pagasPn.length) { an = vd_analisar_(card.desc, nome, { base: base, tipo: tipoEtiq, pagas: pagasPn }); pneuPago = !(an.faltas || []).some(function (f) { return /falta a marca do pneu/.test(f); }); }
    } catch (ePn) { console.log('falta dados/pneu comprado: ' + ePn); }
  }
  var faltas = vd_agruparTipo_(an.faltas).concat(faltasExtra);
  // pedido de seguradora: o orçamento autorizado tem de estar no card (o robô importa as peças dele)
  var temOrc = an.doOrcamento || (lido && lido.orcamento);
  if (!base && !vd_semSeguradora_(an.dados.tipo) && !temOrc) {
    faltas.unshift('orçamento autorizado da seguradora anexado no card (PDF do Cilia, HDI ou Websoma) — com ele o robô importa as peças sozinho; se for pedido de cliente particular, escreva PARTICULAR no título ou use o formulário');
  }
  if (an.doOrcamento && !base && !vdf_partesTitulo_(nome, an.dados).carro) faltas.unshift('carro (nome do carro no título do card)');
  // 03/11/2026 (Weslley, UCL3A77: "a O.S. é um dado obrigatório, deveria segurar o card"): nº da ordem (Databox) vazio = falta de
  // dado — vale para card só-FO também (card aberto pela Rotina a partir do portal, antes de existir a O.S., ia a FALTA CHEGAR)
  // pedido PARTICULAR fica de fora: no formulário o nº da ordem é opcional nele (Weslley, 13/10/2026) — mesma regra aqui
  var fOrdem = an.dados.tipo === 'PARTICULAR' ? '' : vd_faltaOrdem_(card); if (fOrdem) faltas.push(fOrdem);
  // 18/11/2026 (AYZ5A19): card mexido há menos de 3 min fica para o próximo ciclo (o formulário grava a descrição antes do
  // checklist). Antes a conferência simplesmente passava e o card saía de FALTA DADOS para EM COTAÇÃO 2 min depois de entrar.
  try {
    var fFo = vd_faltaFoSemItem_(card, an);
    if (fFo === 'ESPERAR') { res.acao = 'fornecimento sem item, card mexido agora — fica para o próximo ciclo'; res.pular = true; return res; }
    if (fFo) faltas.push(fFo);
  } catch (eFo) { console.log('falta FO sem item: ' + eFo); }
  if (avisoAnexo && faltas.some(function (f) { return /^chassi$/.test(f); })) faltas.push('obs.: ' + avisoAnexo);
  res.faltas = faltas;
  // tipo marcado x o que o orçamento autorizou (só avisa)
  if (lido && lido.orcamento) vd_avisosTipo_(an.pecas, lido.orcamento).forEach(function (a) { res.avisos.push(a); });

  var sigAtual = (faltas.length ? faltas.join('|') : 'OK') + (res.avisos.length ? '#' + res.avisos.join('|') : '');
  var chaveSig = 'VD_SIG_' + card.id;
  var sigAnterior = props.getProperty(chaveSig) || '';
  var idCot = ctx.listas[VD.LISTA_COTACAO], idFalta = ctx.listas[VD.LISTA_FALTA];
  var txtAviso = res.avisos.length ? '\nℹ️ ' + res.avisos.join('; ') : '';

  var soTipo = faltas.length > 0 && faltas.every(function (f) { return /falta (marcar )?o tipo de peça/.test(f); });
  if (faltas.length) {
    res.acao = card.idList === idFalta ? 'continua em FALTA DADOS' : 'vai para FALTA DADOS';
    if (ctx.modoAtivo && card.idList !== idFalta && vd_completaAtrasada_(card)) {
      res.acao = 'descrição ainda em gravação (cópia oficial ≠ Trello) — fica para o próximo ciclo'; res.pular = true; return res;
    }
    if (ctx.modoAtivo) {
      var jaAvisado = card.idList === idFalta && sigAtual !== sigAnterior && !res.importado && vd_fdSoDiminuiu_(sigAnterior, sigAtual);
      if (card.idList !== idFalta) vd_mover_(card, idFalta, 'top');
      var calma = jaAvisado ? 'IGUAL' : (sigAtual !== sigAnterior ? vd_fdCalma_(card.id, sigAtual, Date.now(), props) : '');
      if (calma !== 'ESPERAR') vd_fdPendente_(card.id, false);
      if (calma === 'IGUAL') props.setProperty(chaveSig, sigAtual);   // outra execução acabou de avisar a mesma coisa, ou a lista só diminuiu: não repete
      else if (calma === 'ESPERAR') { res.acao += ' (aviso segurado: acabou de sair outro neste card)'; res.pular = true; vd_fdPendente_(card.id, true); }   // o próximo ciclo olha de novo
      else if (sigAtual !== sigAnterior) {
        // 03/11/2026: card aberto pela Rotina (criador = usuário do Weslley): menciona a equipe da unidade (Rondon/Cascavel), senão ninguém
        // (06/11/2026, RED2H92: Cascavel não viu o card da rotina e abriu outro à mão)
        var quem = vdf_quemAvisar_(card, props);
        vd_comentar_(card, (quem ? '@' + quem + ' ' : '') + '⚠️ **FALTA DADOS' + (base ? ' (PEÇA NOVA)' : '') + '** — corrigir para seguir:\n' +
          faltas.map(function (f) { return '- ' + f; }).join('\n') +
          (res.importado ? '\n' + res.importado.texto : '') +
          (res.preenchido.length ? '\n🤖 Lido dos anexos: ' + res.preenchido.join(', ') : '') + txtAviso +
          (ctx.urlForm ? '\n✏️ ' + ctx.urlForm + '?card=' + card.shortLink + (soTipo ? '&so=tipos' : '') : ''));
        props.setProperty(chaveSig, sigAtual);
        try { props.setProperty('VD_FDT_' + card.id, Date.now() + '|' + sigAtual); } catch (eT) {}
      }
    }
  } else {
    res.acao = card.idList === idFalta ? 'volta para EM COTAÇÃO' : 'ok';
    if (ctx.modoAtivo) vd_fdPendente_(card.id, false);
    if (ctx.modoAtivo) {
      // 13/10/2026: antes de mandar para EM COTAÇÃO (ou já nela — AUX4331: peça marcada 🚫 pela edição), vê se ainda há o que cotar (tudo já comprado / 🚫 não comprar -> coluna certa)
      var mvJ = ''; if (card.idList === idFalta || card.idList === idCot) { try { mvJ = rc_reavaliarColuna_(card.id, null, 'robô'); } catch (e) { console.log('falta/coluna: ' + e); } }
      // 31/12/2026 (3ª rodada): saiu de FALTA DADOS porque o pneu sem marca já estava comprado — o card volta para onde estava no fluxo
      var destPn = ''; if (!mvJ && pneuPago && card.idList === idFalta) { try { destPn = vd_destinoPneuPago_(card, an, pagasCard, ctx); } catch (e) { console.log('pneu comprado/coluna: ' + e); destPn = ''; } }
      if (mvJ) { res.acao = '→ ' + mvJ; }
      else if (destPn) {
        vd_mover_(card, ctx.listas[destPn], 'top'); res.acao = '→ ' + destPn;
        if (destPn === VDF_LISTA_AUTORIZADO) { try { var mvPn = rc_reavaliarColuna_(card.id, null, 'robô'); if (mvPn) res.acao = '→ ' + mvPn; } catch (e) { console.log('pneu comprado/coluna 2: ' + e); } }
      }
      else if (card.idList === idFalta) {
        vd_mover_(card, idCot, 'bottom');
        // 21/10/2026 (Weslley: "calar os avisos de dados — quando está ok o pedido já anda, basta"): sem "DADOS COMPLETOS";
        // só o que o robô importou do orçamento (peças novas que a equipe precisa ver) ou um aviso de divergência sai.
        if (res.importado || txtAviso) vd_comentar_(card, ((res.importado ? res.importado.texto : '') + txtAviso).replace(/^\n/, ''));
      } else if (res.importado) {
        vd_comentar_(card, res.importado.texto + txtAviso);
      } else if (sigAnterior !== sigAtual && res.avisos.length) {
        vd_comentar_(card, 'ℹ️ ' + res.avisos.join('; '));
      }
      props.setProperty(chaveSig, sigAtual);
      // pedido só com peças da seguradora (FO): não tem o que cotar -> FALTA CHEGAR
      if (!an.pecas.length) { try { var mv = rc_reavaliarColuna_(card.id, null, 'robô'); if (mv) res.acao = '→ ' + mv; } catch (e) { console.log('só FO: ' + e); } }
    }
  }
  return res;
}

/**
 * Importa o orçamento anexado para um card criado direto no Trello:
 *  - peças da OFICINA viram a lista PEÇAS (tipo em branco: o consultor marca no formulário);
 *  - peças da SEGURADORA vão para o checklist FORNECIMENTO (CÓDIGO DESCRIÇÃO);
 *  - o texto antigo do card desce para baixo da linha de cotação (nada é apagado; backup na planilha);
 *  - título ajustado para PLACA CARRO COR SEGURADORA.
 */
function vd_importarOrcamento_(card, an, lido, ctx) {
  var o = lido.orcamento;
  try { if (o && o.oficina) o.oficina = vd_juntarMesmoCodigo_(o.oficina); } catch (eJ) { console.log('mesmo código: ' + eJ); }   // 24/11/2026 (SEB5A18)
  if (o && o.oficina) { var semSegI = vd_semSeguradora_(an.dados.tipo); try { semSegI = semSegI || vdf_ehParticular_(card, an); } catch (eP) {} o.oficina = o.oficina.map(function (p) { return vd_pneuAConfirmar_(p, semSegI); }); }   // 29/12/2026 (TBR8I78)
  var d = an.dados;
  var dados = { modelo: d.modelo, ano: d.ano, motor: d.motor, chassi: d.chassi, placa: d.placa };
  var extra = {
    cor: d.cor || (lido.cor && lido.cor.v) || '',
    seguradora: d.seguradora || (lido.seguradora && lido.seguradora.v) || '',
    sinistro: d.sinistro || (lido.sinistro && lido.sinistro.v) || '',
    refat: d.refat, refatCnpj: d.refatCnpj,   // 16/11/2026: a marca de refaturamento não se perde quando o robô importa o orçamento
    fo: o.fo,
    origemOrc: o.origem,
    soMaoDeObra: !!o.soMaoDeObra && !o.oficina.length && !o.fo.length   // 01/12/2026 (UBJ9J41)
  };
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var bloco = vd_montarBloco_(dados, o.oficina, '', 'Peças importadas pelo robô do anexo ' + o.anexo + ' em ' + agora, extra);
  var div = an.div;
  var antigo = String(div.bloco || '').trim();
  var nota = antigo ? '_(texto que estava no card antes da importação)_\n' + antigo : '';
  var resto;
  if (div.temMarcador) {
    var lr = String(div.resto).split('\n');
    if (nota) lr.splice(1, 0, nota + '\n');
    resto = lr.join('\n');
  } else {
    resto = VD.MARCADOR + (nota ? '\n' + nota : '');
  }
  var partes = vdf_partesTitulo_(card.name, { modelo: d.modelo || (lido.modelo && lido.modelo.v) || '', cor: extra.cor, seguradora: vd_rotuloSeguradora_(d.tipo, extra.seguradora) });
  extra.tipo = d.tipo;
  var titulo = partes.carro ? vd_titulo_(d.placa, partes.carro, partes.cor || extra.cor, partes.seguradora || extra.seguradora) : '';
  var texto = '📄 Orçamento ' + o.origem + ' importado: ' + o.oficina.length + ' peça(s) oficina' +
    (o.oficina.some(function (p) { return !p.pneu; }) ? ' (marcar o tipo)' : '') + (o.oficina.some(vd_pneuDoOrc_) ? ' (confirmar a marca do pneu)' : '') + (o.fo.length ? ' · ' + o.fo.length + ' FO no checklist FORNECIMENTO' : '');
  if (extra.soMaoDeObra) texto = '📄 Orçamento ' + o.origem + ' importado: só mão de obra (sem peça de troca nem fornecimento)';
  if (!ctx.modoAtivo) return { texto: texto, titulo: titulo };

  vd_backup_(card, 'orçamento importado pelo robô (' + o.origem + ')');
  var upd = { desc: bloco + '\n\n' + resto };
  if (titulo && titulo !== card.name) upd.name = titulo;
  vd_gravarDesc_(card.id, upd.desc, null, upd.name ? { name: upd.name } : null);
  card.desc = upd.desc;
  if (upd.name) card.name = upd.name;
  try { vdf_checklistFornecimento_(card.id, o.fo); } catch (e) {}
  try { vdf_registrarTrocasFo_(card, null, 'orçamento ' + (o.origem || ''), 'robô'); } catch (e) {}   // 27/10/2026: código trocado no FO fica registrado
  return { texto: texto, titulo: titulo };
}

/**
 * Cards das colunas depois de EM COTAÇÃO: não confere a descrição antiga.
 * Só se aparecer peça NOVA no bloco "PEÇAS:" — confere essa peça e devolve o card
 * para EM COTAÇÃO (completa) ou FALTA DADOS (incompleta).
 */
function vd_conferirPosCotacao_(card, ctx) {
  var props = PropertiesService.getScriptProperties();
  var res = { card: card.name, url: card.shortUrl, acao: '', faltas: [], preenchido: [], avisos: [] };
  if (/^\s*AVISO\b/i.test(card.name || '') || /NOVO PEDIDO DE PE[ÇC]A/i.test(card.name || '')) { res.acao = 'ignorado'; return res; }
  // 22/12/2026 (23h38, 13 cards — ICT9375, BBV4D31, RHR3E14…): a leitura da aba TRAVA falhou num ciclo e o robô ficou com a vitrine
  // no lugar da descrição completa — cada linha da vitrine virou "PEÇA NOVA" e o card foi para FALTA DADOS. Sem a completa não julga.
  if (vd_ehVitrineSemCompleta_(card.desc)) { res.acao = 'sem a descrição completa (falha de leitura) — fica para o próximo ciclo'; res.pular = true; vd_fdPendente_(card.id, true); return res; }

  var div = vd_dividir_(card.desc);
  var linhas = vd_linhasConsultor_(div.bloco);
  var sigs = linhas.map(vd_sigItem_);
  var sigsPecas = vd_linhasPecas_(div.bloco).linhas.map(vd_sigItem_);
  var chavePK = 'VD_PK2_' + card.id;
  var baseTxt = props.getProperty(chavePK);

  // card voltou a andar depois de uma peça nova: encerra o "modo peça nova"
  props.deleteProperty('VD_NOVAS_' + card.id);

  // linhas "COMPRADO: FORNECEDOR - CÓDIGO DESCRIÇÃO - R$ valor - dd/mm" -> checklist PAGAS
  var compras = vd_comprasDaDescricao_(card.desc);
  if (compras.length && ctx.modoAtivo) {
    try { res.pagas = vd_checklistPagas_(card.id, compras); } catch (e) { res.avisos.push('PAGAS: ' + e.message); }
  }

  if (baseTxt === null) { vd_pkSet_(card.id, sigs); res.acao = res.pagas ? 'pagas' : 'base registrada'; return res; }
  var base = JSON.parse(baseTxt).map(vd_pkH_), sigsH = sigs.map(vd_pkH_);
  var novas = [];
  linhas.forEach(function (l, i) {
    if (base.indexOf(sigsH[i]) >= 0) return;
    if (vd_sigFormas_(sigs[i]).some(function (f) { return base.indexOf(vd_pkH_(f)) >= 0; })) return;   // só mudou a marca do complementar
    novas.push(l);
  });
  if (!novas.length) {
    if (baseTxt !== JSON.stringify(sigsH)) vd_pkSet_(card.id, sigs);
    // peça da oficina com o mesmo código de um item FO pendente: o item FO sai (07/10/2026, RHM1J09)
    if (ctx.modoAtivo && /FORNECIMENTO/i.test(div.bloco)) {
      try {
        var cFo = vd_api_('/cards/' + card.id, { query: { fields: 'name,desc', checklists: 'all', checkItem_fields: 'name,state' } });
        if (cp_foNaOficina_(cFo, null, 'robô').length) { try { rc_reavaliarColuna_(card.id, null, ''); } catch (e) {} }
      } catch (e) { console.log('FO na oficina: ' + e); }
    }
    // peça da oficina sem cotação num card que já andou (deixou de ser "não comprar", passou de FO para oficina…):
    // volta para EM COTAÇÃO — só em card que já teve cotação/compra de verdade (06/10/2026, QPG1B84)
    var semCot = [];
    try { if (vd_cotacoesDaDescricao_(card.desc, vd_analisar_(card.desc, card.name).pecas).cotacoes.length || vd_comprasDaDescricao_(card.desc).length) semCot = vd_pecasSemCotacao_(card); } catch (e) {}
    if (semCot.length) {
      res.acao = 'peça sem cotação → volta para EM COTAÇÃO';
      if (ctx.modoAtivo) {
        var nomeL = ''; Object.keys(ctx.listas).forEach(function (k) { if (ctx.listas[k] === card.idList) nomeL = k; });
        vd_mover_(card, ctx.listas[VD.LISTA_COTACAO], 'top');
        vd_comentar_(card, '🆕 **PEÇA SEM COTAÇÃO** (estava em ' + nomeL + ') → **EM COTAÇÃO**: ' + semCot.join('; '));
        props.setProperty('VD_SIG_' + card.id, 'OK');
      }
      return res;
    }
    // 26/10/2026 (AYT6699): card esperando autorização com "quem paga" trocado — COTAÇÃO FINALIZADA ↔ PENDENTE AUTORIZAR
    if (ctx.modoAtivo && (card.idList === ctx.listas[VDF_LISTA_FINALIZADA] || card.idList === ctx.listas[VDF_LISTA_PENDENTE])) {
      try { var mvQ = rc_reavaliarColuna_(card.id, null, 'robô'); if (mvQ) { res.acao = '→ ' + mvQ; return res; } } catch (e) { console.log('pós-cotação/quem paga: ' + e); }
    }
    res.acao = res.pagas ? 'pagas' : 'sem peça nova';
    return res;
  }

  // linha "NÃO COMPRAR" (registro, fora do fluxo) não é peça nova
  novas = novas.filter(function (l) { return !/\|\s*N[ÃA]O COMPRAR\b/i.test(l); });
  // 20/10/2026 (UBJ0D80 retorno): a observação geral do pedido ("OBS: …", editada pelo formulário) não é peça nova —
  // mudar o texto dela mandava o card de PENDENTE AUTORIZAR para FALTA DADOS como "linha nova fora do padrão"
  novas = novas.filter(function (l) { return !/^\s*OBS\.?\s*[:\-–]/i.test(l); });
  if (!novas.length) { vd_pkSet_(card.id, sigs); res.acao = res.pagas ? 'pagas' : 'sem peça nova'; return res; }
  var faltas = [];
  var semSegNova = false;
  try { var anNova = vd_analisar_(card.desc, card.name); semSegNova = vd_semSeguradora_(anNova.dados.tipo) || vdf_ehParticular_(card, anNova); } catch (eN) {}
  var nomes = novas.map(function (l, i) {
    if (l.indexOf('|') < 0 && !/^PNEUS?\b/i.test(l)) {
      // texto livre acima da linha de cotação: trata como pedido novo fora do padrão
      faltas.push('linha nova fora do padrão: «' + l.slice(0, 80) + '» — se for peça nova, use o formulário (CÓDIGO | DESCRIÇÃO | TIPO); se for só observação, escreva abaixo da linha "=== COTAÇÃO ==="');
      return l.slice(0, 60);
    }
    var p = vd_analisarPeca_(l, i + 1);
    vd_aplicarMarcaPneu_(p, semSegNova, i + 1);   // 02/12/2026: pneu novo de seguradora precisa da marca
    p.faltas.forEach(function (f) { faltas.push(f.replace(/^item \d+/, 'peça nova')); });
    return p.pneu ? 'PNEU ' + p.medida : (p.descricao + (p.codigo ? ' ' + p.codigo : '') + (p.tipos && p.tipos.length ? ' (' + p.tipos.join('/') + ')' : ''));
  });
  res.faltas = faltas;
  res.acao = faltas.length ? 'peça nova incompleta → FALTA DADOS' : 'peça nova → volta para EM COTAÇÃO';

  // base = as peças que já existiam; a partir de agora só as peças novas são conferidas
  var basePecas = sigsPecas.filter(function (s) { return base.indexOf(s) >= 0; });
  props.setProperty('VD_NOVAS_' + card.id, JSON.stringify(basePecas));
  vd_pkSet_(card.id, sigs);
  if (!ctx.modoAtivo) { props.deleteProperty('VD_NOVAS_' + card.id); return res; }

  var listaDe = card.idList;
  var nomeLista = '';
  Object.keys(ctx.listas).forEach(function (k) { if (ctx.listas[k] === listaDe) nomeLista = k; });
  if (faltas.length) {
    vd_mover_(card, ctx.listas[VD.LISTA_FALTA], 'top');
    var quem = vdf_quemAvisar_(card, props);   // 29/12/2026 (TBR8I78): card da Rotina avisa a casa, não o Weslley
    vd_comentar_(card, (quem ? '@' + quem + ' ' : '') + '🆕 **PEÇA NOVA** (estava em ' + nomeLista + ') → **FALTA DADOS**: ' + nomes.join('; ') +
      '\n' + faltas.map(function (f) { return '- ' + f; }).join('\n') + (ctx.urlForm ? '\n✏️ ' + ctx.urlForm + '?card=' + card.shortLink : ''));
    props.setProperty('VD_SIG_' + card.id, faltas.join('|'));
  } else {
    vd_mover_(card, ctx.listas[VD.LISTA_COTACAO], 'top');
    vd_comentar_(card, '🆕 **PEÇA NOVA** (estava em ' + nomeLista + ') → **EM COTAÇÃO**: ' + nomes.join('; '));
    props.setProperty('VD_SIG_' + card.id, 'OK');
  }
  return res;
}

function vd_contexto_() {
  var board = vd_board_();
  var url = vd_prop_('VD_URL_FORM', VD.URL_FORM);
  return {
    board: board,
    listas: vd_listas_(board),
    modoAtivo: vd_modo_() === 'ATIVO',
    prazo: vd_prazo_(VD.LIMITE_MS, 90 * 1000),   // deixa 90 s para complemento, prazos e SLA
    urlForm: url
  };
}

function vd_cardsDasListas_(ids, comAnexos) {
  var cards = [];
  ids.forEach(function (idL) {
    var q = { fields: 'name,desc,idList,shortLink,shortUrl,dateLastActivity,labels' };
    if (comAnexos) { q.attachments = 'true'; q.attachment_fields = 'name,mimeType,isUpload,bytes,url,date'; q.customFieldItems = 'true'; }   // 03/11/2026: nº da ordem (vd_faltaOrdem_)
    cards = cards.concat(vd_api_('/lists/' + idL + '/cards', { query: q }));
  });
  return cards;
}

/** 17/11/2026 (Weslley, AYZ5A19): quantas peças de fornecimento a descrição declara ("FORNECIMENTO (seguradora): 1 peça(s)"); 0 = nenhuma. */
function vd_foDeclarado_(desc) {
  var m = vd_limpar_(vd_dividir_(desc).bloco).match(/FORNECIMENTO[^\n:]*:\s*\**\s*([1-9]\d*)/i);
  return m ? +m[1] : 0;
}
/** Pedido só com fornecimento da seguradora (nenhuma peça da oficina) cuja peça NÃO está em checklist nenhum: é falta de dado.
 *  Sem item em checklist algum; card mexido há menos de 3 min devolve 'ESPERAR' (reconfere no próximo ciclo). */
function vd_faltaFoSemItem_(card, an) {
  if ((an.pecas || []).length || (an.naoComprar || []).length) return '';
  var n = vd_foDeclarado_(card.desc); if (!n) return '';
  var cks = vd_api_('/cards/' + card.id + '/checklists', { query: { checkItems: 'all', checkItem_fields: 'name', fields: 'name' } }) || [];
  if (cks.some(function (k) { return (k.checkItems || []).length; })) return '';
  var t = Date.parse(card.dateLastActivity || ''); if (t && Date.now() - t < 3 * 60 * 1000) return 'ESPERAR';
  return 'peça da seguradora: a descrição diz ' + n + ' peça(s) de fornecimento, mas o checklist FORNECIMENTO está vazio — lance a peça de novo pelo ✏️ EDITAR/INCLUIR PEÇA (importe o orçamento); se não há peça nenhuma, peça à diretoria para encerrar o card';
}

function vd_cardsParaConferir_(ctx) {
  var ids = [ctx.listas[VD.LISTA_COTACAO], ctx.listas[VD.LISTA_FALTA]].filter(String);
  if (ids.length < 2) throw new Error('Quadro ' + ctx.board + ' sem as colunas "' + VD.LISTA_COTACAO + '" e "' + VD.LISTA_FALTA + '".');
  return vd_cardsDasListas_(ids, true);
}

function vd_listasPosCotacao_(ctx) {
  return Object.keys(ctx.listas).filter(function (n) { return VD.LISTAS_FORA.indexOf(n) < 0; }).map(function (n) { return ctx.listas[n]; });
}

function vd_marcar_(card) {
  try { cf_sincronizar_(card.id); } catch (e) {}   // campos personalizados antes de marcar (a gravação mexe na atividade)
  try {
    var atual = vd_api_('/cards/' + card.id, { query: { fields: 'dateLastActivity,idList' } });
    PropertiesService.getScriptProperties().setProperty('VD_AT_' + card.id, atual.dateLastActivity + '|' + atual.idList);
  } catch (e) {}
}

/* Links do formulário anexados no card (para quem abre o card sem o Power-Up, ex.: celular). */
var VD_LINK = {
  EDITAR: '✏️ EDITAR/INCLUIR PEÇA',
  COMPRA: '💰 COTAÇÃO/COMPRA/RECEBIMENTO',
  RX_EDITAR: /Editar pe[çc]as|EDITAR\/INCLUIR PE[ÇC]A/i,
  RX_COMPRA: /Cota[çc][ãa]o \/ Compra|COTA[ÇC][ÃA]O\/COMPRA/i
};

/* 01/12/2026 (monitor 25/11–01/12: oVDGpYB5, dosOOzsk, jrwkuGdz, nQ3Z4VUq com 2 anexos ✏️/💰 na criação; pendência conhecida desde
 * 20/10): o formulário e o ciclo do robô anexavam o mesmo link quase juntos — cada um olhava uma lista de anexos lida antes do
 * outro gravar. Agora quem vai anexar relê os anexos do card NA HORA e só anexa se o link ainda não existe; e a passada de
 * hora em hora tira o link repetido (fica o mais antigo). Ligado no principal em 02/12/2026 00h05 (OK do Weslley); VD_LINK_UNICO=NAO desliga. */
function vd_linkUnicoLigado_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('VD_LINK_UNICO', 'SIM') !== 'NAO'; } catch (e) { return false; } }
/** Anexa o link do formulário (tipo 'EDITAR' | 'COMPRA') se o card ainda não tem. Devolve true quando anexou. */
function vd_anexarLink_(card, tipo, urlForm, token) {
  var compra = tipo === 'COMPRA', rx = compra ? VD_LINK.RX_COMPRA : VD_LINK.RX_EDITAR;
  if (vd_linkUnicoLigado_()) {
    try {
      var agora = vd_api_('/cards/' + card.id + '/attachments', { cru: true, query: { fields: 'name,url' } }, token) || [];
      if (agora.some(function (a) { return rx.test(a.name || ''); })) return false;
    } catch (e) { console.log('link do formulário (releitura): ' + e); }
  }
  vd_api_('/cards/' + card.id + '/attachments', { method: 'post', payload: { url: urlForm + '?card=' + card.shortLink + (compra ? '&modo=compras' : ''), name: compra ? VD_LINK.COMPRA : VD_LINK.EDITAR, setCover: false } }, token);
  return true;
}

/**
 * Garante em TODOS os cards abertos do quadro os dois links do formulário
 * ("✏️ Editar peças" e "💰 Cotação / Compra"). Roda no máximo a cada 15 min.
 */
function vd_garantirLinks_(forcar) {
  if (!vd_ligado_() || vd_modo_() !== 'ATIVO') return 0;
  var props = PropertiesService.getScriptProperties();
  var ultimo = +(props.getProperty('VD_LINKS_EM') || 0);
  // 19/10/2026: uma passada já, fora da hora, para trocar os links do TESTE (servidor.html) que o robô no servidor pôs no principal
  var corrigir = props.getProperty('VD_LINKS_V') !== '2';
  if (!forcar && !corrigir && Date.now() - ultimo < 60 * 60 * 1000) return 0;   // o formulário já anexa os links ao criar o card
  if (corrigir) props.setProperty('VD_LINKS_V', '2');
  props.setProperty('VD_LINKS_EM', String(Date.now()));
  var urlForm = vd_prop_('VD_URL_FORM', VD.URL_FORM);
  if (!urlForm) return 0;
  var cards = vd_api_('/boards/' + vd_board_() + '/cards', { query: { fields: 'name,shortLink', attachments: 'true', attachment_fields: 'name,url' } });
  var n = 0;
  cards.forEach(function (c) {
    if (/^\s*AVISO\b/i.test(c.name || '') || /NOVO PEDIDO DE PE[ÇC]A/i.test(c.name || '')) return;
    // 12/10/2026 (Weslley): card antigo também ganha os links — no celular são a única porta para o formulário, e o card só
    // passa para o fluxo novo quando alguém salva por ele (regra da virada). Os links não mudam texto, coluna nem prazo.
    var ans = c.attachments || [];
    var temEditar = false, temCompra = false;
    try {
      ans.forEach(function (a) {
        var ed = VD_LINK.RX_EDITAR.test(a.name || ''), co = VD_LINK.RX_COMPRA.test(a.name || '');
        if (!ed && !co) return;
        // nome antigo ("Editar peças (formulário)" / "Cotação / Compra (formulário)"): troca pelo nome novo
        if ((ed && a.name !== VD_LINK.EDITAR) || (co && a.name !== VD_LINK.COMPRA)) { vd_api_('/cards/' + c.id + '/attachments/' + a.id, { method: 'delete' }); return; }
        // link apontando para outro formulário (ex.: o servidor.html do TESTE num card do principal): troca pelo deste quadro
        var base = String(urlForm).replace(/[?#].*$/, '');
        if (a.url && /\/servidor\.html\?/.test(String(a.url)) && !/\/servidor\.html$/.test(base)) { vd_api_('/cards/' + c.id + '/attachments/' + a.id, { method: 'delete' }); return; }
        // repetido (dois anexos com o mesmo nome do link): fica o primeiro, o outro sai
        if (vd_linkUnicoLigado_() && ((ed && temEditar) || (co && temCompra))) { vd_api_('/cards/' + c.id + '/attachments/' + a.id, { method: 'delete' }); return; }
        if (ed) temEditar = true; else temCompra = true;
      });
      if (!temEditar) { vd_api_('/cards/' + c.id + '/attachments', { method: 'post', payload: { url: urlForm + '?card=' + c.shortLink, name: VD_LINK.EDITAR, setCover: false } }); n++; }
      if (!temCompra) { vd_api_('/cards/' + c.id + '/attachments', { method: 'post', payload: { url: urlForm + '?card=' + c.shortLink + '&modo=compras', name: VD_LINK.COMPRA, setCover: false } }); n++; }
    } catch (e) {}
  });
  console.log('links do formulário incluídos: ' + n);
  return n;
}

/** Roda na mão: põe os links em todos os cards agora. */
function vd_garantirLinksAgora() { return vd_garantirLinks_(true); }

/** Roda na mão (uma vez): grava VD_URL_FORM = VD.URL_FORM e troca, em todos os cards do quadro,
 *  os links "Editar peças" / "Cotação / Compra" que ainda apontam para outra URL. */
function vd_trocarLinksFormulario() {
  var props = PropertiesService.getScriptProperties();
  props.setProperty('VD_URL_FORM', VD.URL_FORM);
  var urlForm = VD.URL_FORM;
  var cards = vd_api_('/boards/' + vd_board_() + '/cards', { query: { fields: 'name,shortLink', attachments: 'true', attachment_fields: 'name,url' } });
  var trocados = 0;
  cards.forEach(function (c) {
    if (/^\s*AVISO\b/i.test(c.name || '') || /NOVO PEDIDO DE PE[ÇC]A/i.test(c.name || '')) return;
    (c.attachments || []).forEach(function (a) {
      var nome = a.name || '', url = String(a.url || '');
      var editar = VD_LINK.RX_EDITAR.test(nome), compra = VD_LINK.RX_COMPRA.test(nome);
      if (!editar && !compra) return;
      if (url.indexOf(urlForm) === 0) return;
      try {
        vd_api_('/cards/' + c.id + '/attachments/' + a.id, { method: 'delete' });
        vd_api_('/cards/' + c.id + '/attachments', { method: 'post', payload: {
          url: urlForm + '?card=' + c.shortLink + (compra ? '&modo=compras' : ''),
          name: compra ? VD_LINK.COMPRA : VD_LINK.EDITAR, setCover: false } });
        trocados++;
      } catch (e) { console.log('falhou em ' + c.name + ': ' + e.message); }
    });
  });
  console.log('VD_URL_FORM = ' + urlForm + ' | links trocados: ' + trocados);
  return trocados;
}

/* Correção única (05/10/2026): entre 02/10 e 05/10 o caminho incremental do núcleo lia os cards com cru e gravava em
 * VD_PK2_ a assinatura das linhas da VITRINE. Com a leitura certa (completa), essas bases acusariam todas as linhas
 * como "peça nova". Regrava a base de todos os cards das colunas pós-cotação a partir da descrição completa. */
function vd_pkRebasear_(posCot, ctx) {
  var props = PropertiesService.getScriptProperties(), k = 'VD_PK2_REBASE';
  if (props.getProperty(k) === '2026-10-05c') return;
  // rodada c: também EM COTAÇÃO / FALTA DADOS (o RAM9I31 estava lá na rodada b e ficou com a base da vitrine)
  var listas = posCot.concat([ctx.listas[VD.LISTA_COTACAO], ctx.listas[VD.LISTA_FALTA]].filter(String));
  var cards = vd_cardsDasListas_(listas, false), n = 0, leg = 0, semCmp = 0, mapa = vd_completasTodas_();
  cards.forEach(function (c) {
    if (!mapa[c.id]) semCmp++;
    if (vd_legado_(c.id)) { leg++; return; }
    var sigs = vd_linhasConsultor_(vd_dividir_(c.desc).bloco).map(vd_sigItem_);
    vd_pkSet_(c.id, sigs);
    props.deleteProperty('VD_NOVAS_' + c.id);
    n++;
  });
  props.setProperty(k, '2026-10-05c');
  console.log('rebase VD_PK2: ' + n + ' card(s) das colunas pós-cotação regravados a partir da descrição completa · ' + cards.length + ' cards em ' + listas.length + ' colunas · ' + leg + ' legado(s) · ' + semCmp + ' sem completa na TRAVA · completas na TRAVA: ' + Object.keys(mapa).length + ' · virada ' + new Date(vd_viradaMs_()).toLocaleString('pt-BR'));
}

/**
 * Card fixo "➕ NOVO PEDIDO DE PEÇA" sempre em PRIMEIRO na coluna (Weslley, 07/10/2026): card novo e card movido entram no
 * topo e empurravam o fixo para baixo. Guarda id|lista em VD_FIXO (achado na varredura completa) e, quando algo entrou na
 * coluna dele, confere a ordem e manda de volta ao topo. Custo: 1 leitura só quando a coluna mexeu, 1 gravação só se saiu do topo.
 */
function vd_fixarCardNovo_(ctx, cards, completa) {
  if (!ctx.modoAtivo) return false;
  var props = PropertiesService.getScriptProperties();
  cards = cards || [];
  if (completa) {
    var fixo = cards.filter(function (c) { return /NOVO PEDIDO DE PE[ÇC]A/i.test(c.name || ''); })[0];
    if (fixo) props.setProperty('VD_FIXO', fixo.id + '|' + fixo.idList);
  }
  var g = String(props.getProperty('VD_FIXO') || '').split('|'), idFixo = g[0], idLista = g[1];
  if (!idFixo || !idLista) return false;
  var daColuna = cards.filter(function (c) { return c.idList === idLista; });
  if (!daColuna.length || !daColuna.some(function (c) { return c.id !== idFixo; })) return false;   // nada entrou na coluna dele
  // varredura completa já traz a coluna inteira em ordem; no ciclo incremental, lê a ordem atual
  var ordem = completa ? daColuna : (vd_api_('/lists/' + idLista + '/cards', { query: { fields: 'name,pos' } }) || []);
  if (!ordem.length || ordem[0].id === idFixo) return false;
  if (!ordem.some(function (c) { return c.id === idFixo; })) return false;   // o fixo não está mais nessa coluna: a próxima varredura reaprende
  vd_api_('/cards/' + idFixo, { method: 'put', payload: { pos: 'top' } });
  return true;
}
/** Versão barata para quem acabou de pôr um card no topo de uma coluna (formulário/trava): se é a coluna do fixo, ele volta ao topo. */
function vd_fixarTopo_(idLista, token) {
  try {
    var g = String(PropertiesService.getScriptProperties().getProperty('VD_FIXO') || '').split('|');
    if (g[0] && g[1] === idLista) vd_api_('/cards/' + g[0], { method: 'put', payload: { pos: 'top' } }, token);
  } catch (e) { console.log('fixar topo: ' + e); }
}

/** Execução principal (acionador de 1 em 1 min). */
function vd_executarNucleo_() {
  if (!vd_ligado_()) return [];
  var ctx = vd_contexto_();
  var props = PropertiesService.getScriptProperties();
  var out = [];
  var mudou = function (c) { return props.getProperty('VD_AT_' + c.id) !== c.dateLastActivity + '|' + c.idList; };

  // Quais cards olhar: só os que tiveram atividade desde o último ciclo (histórico do quadro).
  // A cada 30 min (e na 1ª vez) faz a varredura completa das colunas, por segurança.
  var posCot = vd_listasPosCotacao_(ctx), idCot = [ctx.listas[VD.LISTA_COTACAO], ctx.listas[VD.LISTA_FALTA]].filter(String);
  var marca = vd_marca_('NU_ACT'), inicio = new Date().toISOString();
  try { vd_pkRebasear_(posCot, ctx); } catch (e) { console.log('rebase: ' + e); }   // uma vez: bases gravadas da vitrine (02–05/10) voltam a ser da completa
  // 10/10/2026 (revisão): a varredura completa dependia de o acionador cair num minuto múltiplo de 30 (nem sempre cai; o tryLock
  // pula o ciclo quando o anterior ainda roda) — agora é por tempo desde a última completa
  var ultimaCompleta = +(props.getProperty('NU_COMPLETA_EM') || 0);
  var completa = !marca || !ctx.modoAtivo || Date.now() - ultimaCompleta > 30 * 60000;
  if (completa) props.setProperty('NU_COMPLETA_EM', String(Date.now()));
  var listaPos = null, listaCot = null;
  if (!completa) {
    try {
      var acts = vd_acoesQuadro_(ctx.board, { since: new Date(new Date(marca).getTime() - 5000).toISOString(), limit: 1000, fields: 'data' });
      var ids = [];
      acts.forEach(function (a) { var id = a.data && a.data.card && a.data.card.id; if (id && ids.indexOf(id) < 0 && !vd_legado_(id)) ids.push(id); });
      // 01/12/2026 (teste no card eEuGxWuH do TESTE): card com aviso ⚠️ segurado entra no ciclo mesmo parado — este ciclo só olha
      // card que teve ação no quadro, e o aviso do estado final ficava para a varredura completa (30 min)
      vd_fdPendentes_().forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
      listaPos = []; listaCot = [];
      ids.forEach(function (id) {
        if (Date.now() > ctx.prazo) return;
        var c;
        // SEM cru: a desc precisa ser a COMPLETA (a vitrine do Trello não tem o bloco PEÇAS). Com cru (02/10 a 05/10) o robô
        // comparava a vitrine com a base e acusava "PEÇA NOVA fora do padrão" em card que só ganhou cotação (RAM9I31, TST9Z99).
        try { c = vd_api_('/cards/' + id, { query: { fields: 'name,desc,idList,shortLink,shortUrl,dateLastActivity,labels,closed', attachments: 'true', attachment_fields: 'name,mimeType,isUpload,bytes,url,date', customFieldItems: 'true' } }); } catch (e) { return; }
        if (!c || c.closed || idCot.indexOf(c.idList) < 0) vd_fdPendente_(id, false);   // saiu da conferência: não há aviso a soltar
        if (!c || c.closed) return;
        if (posCot.indexOf(c.idList) >= 0) listaPos.push(c);
        else if (idCot.indexOf(c.idList) >= 0) listaCot.push(c);
      });
    } catch (e) { console.log('núcleo/histórico: ' + e); completa = true; listaPos = listaCot = null; }
  }
  if (completa) { listaPos = vd_cardsDasListas_(posCot, false); listaCot = vd_cardsParaConferir_(ctx); }
  vd_marcaSet_('NU_ACT', inicio);
  try { if (vd_fixarCardNovo_(ctx, listaPos.concat(listaCot), completa)) console.log('card fixo devolvido ao topo da coluna'); } catch (e) { console.log('card fixo: ' + e); }

  // 1) colunas depois de EM COTAÇÃO: só peça nova
  listaPos.forEach(function (c) {
    if (Date.now() > ctx.prazo || !mudou(c)) return;
    if (ctx.modoAtivo) ax_padronizarCard_(c, null);   // card que mexeu: anexos já lidos ganham o nome padronizado (05/10/2026)
    if (vd_legado_(c.id)) return;   // card antigo: segue o jeito antigo
    var r = vd_conferirPosCotacao_(c, ctx);
    if (r.pular) { out.push(r); return; }   // não marca como visto: o próximo ciclo olha de novo
    if (r.acao !== 'base registrada' && r.acao !== 'sem peça nova' && r.acao !== 'ignorado') { out.push(r); vd_marcar_(c); }
    else props.setProperty('VD_AT_' + c.id, c.dateLastActivity + '|' + c.idList);
  });

  // 1b) 02/12/2026 (Weslley, AXJ3164): pneu de seguradora sem marca, do AUTORIZADO COMPRA para trás → FALTA DADOS
  try { vd_pneuSemMarcaVarrer_(listaPos, ctx, out); } catch (ePn) { console.log('pneu sem marca: ' + ePn); }

  // 2) EM COTAÇÃO e FALTA DADOS: conferência completa (ou só da peça nova)
  listaCot.forEach(function (c) {
    if (Date.now() > ctx.prazo) return;
    if (!mudou(c) && ctx.modoAtivo) return;
    if (ctx.modoAtivo) ax_padronizarCard_(c, null);
    if (vd_legado_(c.id)) return;   // card antigo: segue o jeito antigo
    var rc = vd_conferirCard_(c, ctx);
    out.push(rc);
    if (ctx.modoAtivo && !rc.pular) vd_marcar_(c);   // pulado (descrição em gravação): o próximo ciclo olha de novo
  });
  return out;
}

/** Função do acionador. Usa o alarme de falhas das rotinas antigas, se existir. */
/** 17/10/2026 — robô rodando no servidor (VD_ROBO_SERVIDOR = SIM): no Google os acionadores só retornam (reserva). */
function vd_roboNoServidor_() {
  try { return ScriptApp.getScriptId() !== 'servidor-compra-peca' && vd_prop_('VD_ROBO_SERVIDOR', 'NAO') === 'SIM'; } catch (e) { return false; }
}

/* 03/11/2026 (Weslley, e-mail do Google de 28/10 "limite de execuções simultâneas"): quase todo dia uma execução do acionador
 * fica presa 32 min e morre com "server error" do próprio Google; presa, ela segurava a trava do script e as execuções
 * seguintes esperavam até 30 s cada e pulavam a vez — meia hora sem log de descrição e sem vigia, e a fila de simultâneas
 * crescendo. Agora a trava tem validade: quem a toma anota a hora no cache; se a trava está ocupada há mais de
 * VD_TRAVA_PRESA_MS, a execução presa é dada por abandonada e a nova segue (ela não faz mais nada mesmo). Espera curta (2 s).
 * Devolve a função de soltar, ou null quando outra execução está trabalhando de verdade. */
var VD_TRAVA_PRESA_MS = 5 * 60000, VD_TRAVA_K = 'vd_trava_acionador';
function vd_travaAcionador_(esperaMs) {
  var lock = LockService.getScriptLock(), cache = CacheService.getScriptCache(), ok = false, meu = Date.now() + ':' + Utilities.getUuid();
  try { ok = lock.tryLock(esperaMs || 2000); } catch (e) {}
  if (!ok) {
    var v = ''; try { v = cache.get(VD_TRAVA_K) || ''; } catch (e) {}
    var desde = parseInt(v, 10) || 0;
    if (!desde || Date.now() - desde < VD_TRAVA_PRESA_MS) return null;   // alguém trabalhando (ou gravação curta do formulário): pula a vez
    console.log('trava do acionador presa há ' + Math.round((Date.now() - desde) / 60000) + ' min: seguindo sem ela');
  }
  try { cache.put(VD_TRAVA_K, meu, 1800); } catch (e) {}
  return function () {
    try { if ((cache.get(VD_TRAVA_K) || '') === meu) cache.remove(VD_TRAVA_K); } catch (e) {}
    if (ok) { try { lock.releaseLock(); } catch (e) {} }
  };
}

function validarDadosPedido() {
  if (vd_roboNoServidor_()) { try { sd_vigiaServidor_(); } catch (e) {} return; }   // Google de reserva: só vigia o servidor (Saude.gs)
  if (qt_pausada_()) { console.log('ciclo pulado: ' + qt_resumoPausa_()); return; }   // cota estourada: não gasta chamada nem tempo
  var soltar = vd_travaAcionador_(5000);
  if (!soltar) return;
  try {
    try { qt_retomarSePreciso_(); } catch (e) {}   // voltou de uma pausa por cota: não desfaz o que a equipe fez à mão nesse período
    // migração única: acionadores de 1 em 1 minuto (log de descrição + validação)
    var pp = PropertiesService.getScriptProperties();
    if (pp.getProperty('VD_ACIONADORES_1MIN') !== 'SIM') {
      try { instalarAcionador(); vd_instalarAcionador(); pp.setProperty('VD_ACIONADORES_1MIN', 'SIM'); } catch (e) { console.log('acionadores: ' + e); }
    }
    var rodar = function () {
      vd_cicloIniciar_(VD.CICLO_MS);   // prazo único do ciclo (10/10/2026)
      var cabe = function (nome, fn) { if (vd_restante_() < 30 * 1000) { SD_TEMPOS.push(nome + ' pulado (ciclo cheio)'); return; } return sd_parte_(nome, fn); };
      sd_parte_('trava de descrição', tr_executar_);   // antes de tudo: desfaz edição manual
      sd_parte_('trava de colunas', st_executar_);     // e movimento manual fora do fluxo
      sd_parte_('trava de checklist', ck_executar_);   // e checklist mexido à mão
      sd_parte_('exclusão', exc_executar_);
      if (typeof cr_executar_ === 'function') sd_parte_('correção 11/10', cr_executar_);   // uma vez só (Corretivo.gs)
      sd_parte_('faturamento', fat_executar_);           // comentário "faturado" arquiva (substitui o Butler)            // card excluído por quem não é admin volta
      var t0n = Date.now(), out = [];
      qt_parte_('núcleo');
      try { out = vd_executarNucleo_(); } finally { qt_parte_(''); }
      if (Date.now() - t0n > 1500) SD_TEMPOS.push('núcleo ' + ((Date.now() - t0n) / 1000).toFixed(1) + 's');
      cabe('complemento', cp_executar_);          // orçamento complementar anexado no card
      if (typeof cl_executar_ === 'function') cabe('cilia (API)', cl_executar_);   // PDF e peças das bases de orçamento: Cilia (API; CL_LIGADO), HDI (CLH_LIGADO) e SOMA (CLS_LIGADO) — CiliaApi.gs
      cabe('antigo de volta à cotação', mg_voltaExecutar_);
      cabe('anexos → planilha', vd_anxMigrar_);   // tira o cache de leitura de anexos das propriedades (16/10/2026)
      cabe('observação da peça na vitrine', vd_obsVitrine_);   // uma vez só, aos poucos (15/10/2026)
      if (typeof mg_corrigirBDK2J49_ === 'function') sd_parte_('correção BDK2J49', mg_corrigirBDK2J49_);   // uma vez só (Migracao.gs)   // card antigo que volta para cotação vira fluxo novo (12/10/2026)
      if (new Date().getMinutes() % 5 === 0) cabe('prazos', pz_executar_);   // baixa todos os checklists: a cada 5 min basta
      cabe('prazos por etapa', sla_executar_);
      cabe('nota libera ENCERRADO', rc_varrerEncerrado_);   // a cada 10 min: compra da oficina com nota no card → ENTREGUES (06/11/2026)
      cabe('anexos antigos (madrugada)', ax_madrugada_);   // 3h–5h59: lê e batiza anexo antigo nunca lido (13/10/2026)
      if (typeof cl_agendarTeste_ === 'function') sd_parte_('cilia (teste no TESTE)', cl_agendarTeste_);   // uma vez por versão do teste
      sd_parte_('relatório', rel_instalarSeFaltar_);
      sd_parte_('links', function () { return vd_garantirLinks_(); });
      sd_parte_('alarme diário', sd_instalarSeFaltar_);
      sd_batida_();
      if (QT_N > 60) SD_TEMPOS.push('chamadas ' + QT_N + ' (' + Object.keys(QT_PARTES).map(function (k) { return k + ' ' + QT_PARTES[k]; }).join(', ') + ')');
      if (SD_TEMPOS.length) {
        console.log('tempos: ' + SD_TEMPOS.join(' · '));
        try {
          var lg = JSON.parse(pp.getProperty('SD_TEMPOS_LOG') || '[]');
          lg.push(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'HH:mm') + ' ' + SD_TEMPOS.join(' · '));
          pp.setProperty('SD_TEMPOS_LOG', JSON.stringify(lg.slice(-40)));
        } catch (e) {}
      }
      return out;
    };
    if (typeof comAlarme_ === 'function') return comAlarme_('validarDadosPedido', rodar);
    return rodar();
  } finally { soltar(); try { qt_registrar_('ciclo'); } catch (e) {} }
}

/** Roda uma vez agora e mostra o resultado no registro (para testes). */
function vd_rodarAgora() {
  // mesma trava do acionador automático: nunca rodar duas conferências ao mesmo tempo (duplicava o FORNECIMENTO)
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) { Logger.log('O robô já está rodando — tente de novo em 1 minuto.'); return; }
  var out;
  try { out = vd_executarNucleo_(); } finally { lock.releaseLock(); }
  out.forEach(function (r) {
    Logger.log(r.card + ' → ' + r.acao +
      (r.preenchido.length ? ' | preenchido: ' + r.preenchido.join(', ') : '') +
      (r.faltas.length ? '\n    faltas: ' + r.faltas.join(' ; ') : '') +
      (r.avisos && r.avisos.length ? '\n    avisos: ' + r.avisos.join(' ; ') : ''));
  });
  Logger.log('Cards conferidos: ' + out.length);
}

/** Relatório SEM mexer em nada no Trello (grava na aba "relatorio" da planilha de backup). */
function vd_relatorioSemAlterar() {
  var ctx = vd_contexto_();
  ctx.modoAtivo = false;
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('VD_PLANILHA_BACKUP') || vd_planilhaBackup_().getParent().getId());
  var sh = ss.getSheetByName('relatorio') || ss.insertSheet('relatorio');
  sh.clear();
  sh.appendRow(['Card', 'Ação', 'Leria do anexo', 'Faltas', 'Avisos']);
  vd_cardsParaConferir_(ctx).forEach(function (c) {
    if (Date.now() > ctx.prazo) return;
    var r = vd_conferirCard_(c, ctx);
    sh.appendRow([r.card, r.acao, r.preenchido.join(', '), r.faltas.join(' ; '), (r.avisos || []).join(' ; ')]);
  });
  Logger.log('relatório pronto: ' + ss.getUrl());
}

/** Limpa caches da validação (marcas de conferência, leitura de anexos, assinaturas). Não apaga a base de peças. */
function vd_limparCache() {
  var props = PropertiesService.getScriptProperties();
  Object.keys(props.getProperties()).forEach(function (k) {
    if (/^VD_(AT|SIG|ANX\d*|PK)_/.test(k)) props.deleteProperty(k);
  });
}

function vd_instalarAcionador() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'validarDadosPedido') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('validarDadosPedido').timeBased().everyMinutes(1).create();
}

function vd_removerAcionador() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'validarDadosPedido') ScriptApp.deleteTrigger(t);
  });
}

/** Função de teste usada no editor (roda uma vez e registra o resultado). */
function vd_testeDrive() {
  vd_rodarAgora();
}


/* ============================ PRAZO DO CARD + ATRASADO (a cada minuto) ============================ */

var PZ = {
  LISTAS_FORA: ['ESPERA/NÃO AUTORIZADO'],   // estacionamento: não ganha prazo
  /* 07/10/2026 (Weslley): card nessas colunas está concluído — o prazo fica marcado como concluído; se o card volta, desmarca */
  /* 08/10/2026 (Weslley): as colunas de pendência pós-entrega (ordem de serviço/comercial e fiscal) também contam como concluídas */
  LISTAS_CONCLUIDAS: ['ENCERRADO COMPRAS/FORNEC.', 'ENTREGUES', 'PENDÊNCIA DE FATURAMENTO', 'PENDÊNCIA TRATADA - FATURAR', 'PENDÊNCIA ORDEM DE SERVIÇO/COMERCIAL', 'PENDENCIA FISCAL'],
  DIAS_SEM_PREVISAO: 2,   // card sem previsão de peça: prazo = entrada na coluna + N dias úteis
  LBL_ATRASADO: 'ATRASADO',
  COR_ATRASADO: 'orange',
  LIMITE_MS: 40 * 1000
};

/** Quando o card entrou na coluna atual (ISO). Guarda em PZ_COL_<id> = idList|data; busca no histórico do card só na 1ª vez por coluna. */
/* 01/12/2026 (monitor 19–26/11: AZV7F58 "ENTREGUES há 11 d.u." 1 h depois de entrar; AWF9286 "AUTORIZADO COMPRA há 5 d.u." 40 min
 * depois da compra cancelada): card que saía da coluna e VOLTAVA para ela reaproveitava a data antiga, porque o que estava
 * guardado ainda dizia "esta coluna". Agora o guardado leva também a última atividade do card (3º campo): se o card mexeu desde
 * então, a entrada é conferida de novo no histórico (1 chamada). Ligado no principal em 02/12/2026 00h05 (OK do Weslley); PZ_COL_REVALIDA=NAO desliga. */
function pz_colRevalida_() { try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('PZ_COL_REVALIDA', 'SIM') !== 'NAO'; } catch (e) { return false; } }
function pz_entradaColuna_(c, props) {
  var k = 'PZ_COL_' + c.id, g = String(props.getProperty(k) || '').split('|');
  var at = pz_colRevalida_() && c.dateLastActivity ? String(c.dateLastActivity) : '';
  if (g[0] === c.idList && g[1] && (!at || g[2] === at)) return g[1];
  var quando = '';
  try {
    var acts = vd_api_('/cards/' + c.id + '/actions', { cru: true, query: { filter: 'updateCard:idList,createCard', limit: 5, fields: 'date,data,type' } }) || [];
    for (var i = 0; i < acts.length; i++) {
      var a = acts[i], d = a.data || {};
      if (a.type === 'createCard' || (d.listAfter && d.listAfter.id === c.idList)) { quando = a.date; break; }
    }
  } catch (e) {}
  if (!quando) quando = (g[0] === c.idList && g[1]) ? g[1] : new Date().toISOString();   // histórico não respondeu: fica com o que já tinha
  props.setProperty(k, c.idList + '|' + quando + (at ? '|' + at : ''));
  return quando;
}

function pz_labelId_(board, nome, cor) {
  var cache = CacheService.getScriptCache();
  var k = 'pz_lbl_' + board + '_' + nome;
  var id = cache.get(k);
  if (id) return id;
  var labels = vd_api_('/boards/' + board + '/labels', { query: { fields: 'name,color', limit: 100 } });
  var l = labels.filter(function (x) { return (x.name || '').trim().toUpperCase() === nome; })[0];
  if (!l) l = vd_api_('/boards/' + board + '/labels', { method: 'post', payload: { name: nome, color: cor } });
  cache.put(k, l.id, 21600);
  return l.id;
}

function pz_hoje_() {
  var d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function pz_diaLocal_(iso) {
  var d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function pz_fmt_(iso) { return Utilities.formatDate(new Date(iso), 'America/Sao_Paulo', 'dd/MM'); }

/**
 * Para cada card que mudou desde a última passada (fora das colunas de cotação/entregue):
 *  - prazo do card = maior previsão entre os itens de checklist ainda não marcados
 *    (se nenhum pendente tem data, maior previsão geral);
 *  - etiqueta ATRASADO quando um item do checklist FORNECIMENTO passou da previsão sem estar marcado;
 *    a etiqueta sai sozinha quando o item é marcado ou a data é ajustada.
 */
function pz_executar_() {
  if (!vd_ligado_() || vd_modo_() !== 'ATIVO') return;
  var board = vd_board_();
  var props = est_props_(PropertiesService.getScriptProperties());   // 21/12/2026: PZ_AT_/PZ_COL_ por card na aba ESTADO (Estado.gs)
  var fim = vd_prazo_(PZ.LIMITE_MS);
  var listas = vd_listas_(board);
  var fora = PZ.LISTAS_FORA.map(function (n) { return listas[n]; }).filter(String);
  var concluidas = PZ.LISTAS_CONCLUIDAS.map(function (n) { return listas[vd_nomeColuna_(n)] || listas[n]; }).filter(String);
  var idChegar = listas['FALTA CHEGAR'] || '';
  var idAtrasado = null;
  var cards = vd_api_('/boards/' + board + '/cards', { query: {
    fields: 'name,idList,idLabels,due,dueComplete,dateLastActivity,shortLink',
    checklists: 'all', checklist_fields: 'name', checkItem_fields: 'state,due,name'
  } });
  var hoje = pz_hoje_();
  var n = 0;
  cards.forEach(function (c) {
    if (Date.now() > fim) return;
    if (fora.indexOf(c.idList) >= 0) return;
    if (vdf_cardProtegido_(c.name || '')) return;
    // card legado também ganha prazo pelas peças (07/10/2026, ESR9A30): a regra só olha os checklists
    var chave = 'PZ_AT_' + c.id;
    var marca = c.dateLastActivity + '|' + c.idList, antes = String(props.getProperty(chave) || '');
    if (antes === marca) return;
    var trocouColuna = !!antes && antes.split('|')[1] !== c.idList, concluida = concluidas.indexOf(c.idList) >= 0;   // 1ª passada não mexe em prazo já posto à mão

    var pend = [], todos = [], vencidosFO = [];
    (c.checklists || []).forEach(function (ck) {
      var ehFO = /FORNECIMENTO/i.test(ck.name || '');
      (ck.checkItems || []).forEach(function (it) {
        if (!it.due) return;
        todos.push(it);
        if (it.state === 'complete') return;
        pend.push(it);
        if (ehFO && pz_diaLocal_(it.due) < hoje) vencidosFO.push(it);
      });
    });
    var melhor = null;
    // 09/10/2026 (TBU8D71): "todas recebidas -> a maior de todas" só vale em coluna concluída; card que voltou ao fluxo com peça
    // nova (sem item no checklist ainda) não pode herdar a previsão velha — cai na regra de entrada na coluna + N d.u.
    (pend.length ? pend : (concluida ? todos : [])).forEach(function (it) { var t = new Date(it.due).getTime(); if (melhor === null || t > melhor) melhor = t; });
    var mudou = false, atual = c.due ? new Date(c.due).getTime() : 0, upd = {};
    if (melhor !== null) {
      // prazo do card = maior previsão entre as peças pendentes (todas recebidas: a maior de todas)
      if (Math.abs(atual - melhor) > 43200000) upd.due = new Date(melhor).toISOString();
    } else if (!c.due || trocouColuna || !concluida) {
      // sem previsão de peça: N dias úteis a partir da entrada na coluna (07/10/2026)
      var entrada = pz_entradaColuna_(c, props), alvo = new Date(du_somarUteis_(PZ.DIAS_SEM_PREVISAO, entrada)).getTime();
      // sem troca de coluna, só mexe quando o prazo atual é anterior à entrada na coluna (prazo velho de card que voltou)
      var velho = !!c.due && atual < new Date(entrada).getTime();
      if ((!c.due || trocouColuna || velho) && Math.abs(atual - alvo) > 43200000) upd.due = new Date(alvo).toISOString();
    }
    // concluído = card em ENCERRADO/ENTREGUES/PENDÊNCIA; volta para trás = desconcluído
    if ((c.due || upd.due) && !!c.dueComplete !== concluida) upd.dueComplete = concluida;
    if (Object.keys(upd).length) {
      if (upd.due && upd.dueComplete === undefined) upd.dueComplete = concluida;
      vd_api_('/cards/' + c.id, { method: 'put', payload: upd });
      mudou = true;
    }
    // FALTA CHEGAR sem previsão de peça e prazo (entrada + 2 d.u.) vencido: avisa uma vez por prazo (07/10/2026)
    var dueAgora = upd.due || c.due || '';
    if (melhor === null && c.idList === idChegar && dueAgora && pz_diaLocal_(dueAgora) < hoje && !concluida) {
      var kAviso = 'PZ_SEMPREV_' + c.id;
      if (props.getProperty(kAviso) !== dueAgora) {
        var semDataFo = [], semDataPg = [];
        (c.checklists || []).forEach(function (ck) {
          var nomeCk = String(ck.name || '').trim();
          (ck.checkItems || []).forEach(function (it) { if (it.state === 'complete' || it.due) return; (/FORNECIMENTO/i.test(nomeCk) ? semDataFo : (/^PAGAS/i.test(nomeCk) ? semDataPg : [])).push(it.name.split(/\s+[-—]\s+/)[0]); });
        });
        if ((semDataFo.length || semDataPg.length) && !pz_jaAvisouHoje_(c.id)) {
          vd_comentar_(c, '⏰ Prazo do card vencido sem previsão de peça — ' + [semDataFo.length ? 'verificar prazo do item ' + semDataFo.join('; ') : '', semDataPg.length ? 'verificar compra do item ' + semDataPg.join('; ') : ''].filter(String).join(' · ') + '.');
          mudou = true;
        }
        props.setProperty(kAviso, dueAgora);
      }
    }
    // etiqueta ATRASADO
    if (vencidosFO.length || (c.idLabels || []).length) {
      if (idAtrasado === null) idAtrasado = pz_labelId_(board, PZ.LBL_ATRASADO, PZ.COR_ATRASADO);
      var tem = (c.idLabels || []).indexOf(idAtrasado) >= 0;
      if (vencidosFO.length && !tem) {
        vd_api_('/cards/' + c.id + '/idLabels', { method: 'post', payload: { value: idAtrasado } });
        // 10/10/2026: comenta só o item + previsão ainda não avisado (etiqueta tirada e posta de novo não repete o aviso)
        var kFo = 'PZ_FOAV_' + c.id, jaAv = []; try { jaAv = JSON.parse(props.getProperty(kFo) || '[]'); } catch (e) {}
        var novosFO = vencidosFO.filter(function (it) { return jaAv.indexOf(it.id + '|' + String(it.due).slice(0, 10)) < 0; });
        if (novosFO.length && !pz_jaAvisouHoje_(c.id)) {
          vd_comentar_(c, '⏰ Fornecimento atrasado — verificar prazo do item ' +
            novosFO.map(function (it) { return it.name + ' (previsão ' + pz_fmt_(it.due) + ')'; }).join(', ') + '.');
          try { props.setProperty(kFo, JSON.stringify(jaAv.concat(novosFO.map(function (it) { return it.id + '|' + String(it.due).slice(0, 10); })).slice(-40))); } catch (e) {}
        }
        mudou = true;
      } else if (!vencidosFO.length && tem) {
        vd_api_('/cards/' + c.id + '/idLabels/' + idAtrasado, { method: 'delete' });
        mudou = true;
      }
    }
    if (mudou) n++;
    // marca: se mexemos no card, a atividade mudou; pega a nova para não reprocessar
    var nova = marca;
    if (mudou) { try { var c2 = vd_api_('/cards/' + c.id, { query: { fields: 'dateLastActivity,idList' } }); nova = c2.dateLastActivity + '|' + c2.idList; } catch (e) {} }
    props.setProperty(chave, nova);
  });
  return n;
}

/** Roda a passada de prazos uma vez, agora (teste no editor). */
function pz_rodarAgora() { Logger.log('cards ajustados: ' + pz_executar_()); }


/* ============================ RELATÓRIO DIÁRIO DE EXCEÇÕES (e-mail 7h) ============================ */

var REL = {
  EMAILS: 'weslley.santos@unitycs.com.br,christian.farias@unitycs.com.br',
  DIAS_FALTA_DADOS: 1,
  DIAS_PAGAS: 10,
  DIAS_ENTREGUES: 5,
  LISTA_FALTA: 'FALTA DADOS PARA COTAR',
  LISTA_ENTREGUES: 'ENTREGUES',
  LISTAS_ENCERRADAS: ['ENTREGUES', 'ENCERRADO COMPRAS/FORNEC.', 'ESPERA/NÃO AUTORIZADO'],
  UNIDADES: [['TOLEDO', /\bTOL\b|TOLEDO/i], ['MARECHAL RONDON', /\bMCR\b|RONDON/i], ['CASCAVEL', /\bCVEL\b|CASCAVEL/i], ['CAMPO MOURÃO', /\bCMO?\b|MOUR/i]]
};

function rel_unidade_(card) {
  // 19/10/2026: card aberto pela Rotina tem o campo Unidade mas não a etiqueta — valia "SEM UNIDADE"
  try {
    var cf = card && card.customFieldItems ? cf_unidadeDoCard_(card) : '';
    var mapa = { TOLEDO: 'TOLEDO', RONDON: 'MARECHAL RONDON', CASCAVEL: 'CASCAVEL', 'MOURÃO': 'CAMPO MOURÃO' };
    if (cf && mapa[cf]) return mapa[cf];
  } catch (e) {}
  var nomes = (card.labels || []).map(function (l) { return l.name || ''; }).join(' ');
  for (var i = 0; i < REL.UNIDADES.length; i++) if (REL.UNIDADES[i][1].test(nomes)) return REL.UNIDADES[i][0];
  return 'SEM UNIDADE';
}
function rel_dias_(ms) { return Math.floor((Date.now() - ms) / 864e5); }
function rel_criacaoId_(id) { return 1000 * parseInt(String(id).substring(0, 8), 16); }
function rel_esc_(s) { return String(s || '').replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }

/** Monta as exceções do quadro: {unidade: {foVencido:[], pagas:[], faltaDados:[], entregues:[]}} */
function rel_coletar_() {
  var board = vd_prop_('REL_BOARD', vd_board_());
  var listas = vd_listas_(board);
  var nomeLista = {}; Object.keys(listas).forEach(function (n) { nomeLista[listas[n]] = n; });
  var cards = vd_api_('/boards/' + board + '/cards', { query: {
    fields: 'name,idList,labels,due,dateLastActivity,shortUrl', customFieldItems: 'true',
    checklists: 'all', checklist_fields: 'name', checkItem_fields: 'state,due,name'
  } });
  var hoje = pz_hoje_();
  var por = {};
  var add = function (card, tipo, txt) {
    var u = rel_unidade_(card);
    por[u] = por[u] || { foVencido: [], pagas: [], faltaDados: [], entregues: [] };
    por[u][tipo].push({ card: card.name, url: card.shortUrl, txt: txt });
  };
  cards.forEach(function (c) {
    if (/^\s*AVISO\b/i.test(c.name) || /NOVO PEDIDO DE PE[ÇC]A/i.test(c.name)) return;
    var lista = nomeLista[c.idList] || '';
    var diasParado = rel_dias_(new Date(c.dateLastActivity).getTime());
    if (lista === REL.LISTA_FALTA && diasParado >= REL.DIAS_FALTA_DADOS) add(c, 'faltaDados', 'parado há ' + diasParado + ' dia(s)');
    if (lista === REL.LISTA_ENTREGUES && diasParado >= REL.DIAS_ENTREGUES && !fat_semCobranca_(c.labels)) add(c, 'entregues', 'há ' + diasParado + ' dia(s) sem faturar');
    if (REL.LISTAS_ENCERRADAS.indexOf(lista) >= 0) return;
    (c.checklists || []).forEach(function (ck) {
      var ehFO = /FORNECIMENTO/i.test(ck.name || ''), ehPagas = /^PAGAS/i.test((ck.name || '').trim());
      (ck.checkItems || []).forEach(function (it) {
        if (it.state === 'complete') return;
        if (ehFO && it.due && pz_diaLocal_(it.due) < hoje) {
          add(c, 'foVencido', it.name + ' — previsão ' + pz_fmt_(it.due) + ' (' + rel_dias_(new Date(it.due).getTime()) + ' dia(s) atrás)');
        }
        if (ehPagas) {
          var d = rel_dias_(rel_criacaoId_(it.id));
          if (d >= REL.DIAS_PAGAS) add(c, 'pagas', it.name + ' — comprado há ' + d + ' dia(s), ainda não chegou/sem nota');
        }
      });
    });
  });
  return por;
}

function rel_html_(por) {
  var secoes = [['foVencido', '⏰ Fornecimento vencido (seguradora) — verificar prazo'], ['pagas', '💳 PAGAS há mais de ' + REL.DIAS_PAGAS + ' dias sem chegar / sem nota'],
    ['faltaDados', '⚠️ FALTA DADOS PARA COTAR parado há ' + REL.DIAS_FALTA_DADOS + '+ dia(s)'], ['entregues', '🧾 ENTREGUES há mais de ' + REL.DIAS_ENTREGUES + ' dias sem faturar']];
  var unidades = Object.keys(por).sort();
  if (!unidades.length) return '<p>Nenhuma exceção hoje. 🎉</p>';
  var h = '';
  unidades.forEach(function (u) {
    var g = por[u], total = g.foVencido.length + g.pagas.length + g.faltaDados.length + g.entregues.length;
    if (!total) return;
    h += '<h2 style="margin:18px 0 6px;font-size:16px">' + rel_esc_(u) + ' <span style="color:#888;font-weight:normal">(' + total + ')</span></h2>';
    secoes.forEach(function (sec) {
      var itens = g[sec[0]];
      if (!itens.length) return;
      h += '<div style="margin:6px 0 2px;font-weight:bold">' + sec[1] + ' — ' + itens.length + '</div><ul style="margin:0 0 8px 18px;padding:0">';
      itens.forEach(function (i) { h += '<li><a href="' + i.url + '">' + rel_esc_(i.card) + '</a>: ' + rel_esc_(i.txt) + '</li>'; });
      h += '</ul>';
    });
  });
  return h || '<p>Nenhuma exceção hoje. 🎉</p>';
}

function rel_enviar_() {
  var por = rel_coletar_();
  var total = 0;
  Object.keys(por).forEach(function (u) { var g = por[u]; total += g.foVencido.length + g.pagas.length + g.faltaDados.length + g.entregues.length; });
  var quadro = vd_prop_('REL_BOARD', vd_board_());
  var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy');
  var html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">' +
    '<p>Exceções do quadro <b>Compra de Peça' + (quadro === VD.BOARD_PADRAO ? ' – TESTE' : '') + '</b> em ' + hoje + ' — ' + total + ' item(ns).</p>' +
    rel_html_(por) +
    '<p style="color:#888;font-size:12px;margin-top:18px">Regras: fornecimento vencido = item do checklist FORNECIMENTO com previsão passada e não marcado; PAGAS = item criado há ' + REL.DIAS_PAGAS + '+ dias e não marcado; FALTA DADOS = card sem movimento há ' + REL.DIAS_FALTA_DADOS + '+ dia(s); ENTREGUES = card há ' + REL.DIAS_ENTREGUES + '+ dias na coluna. Enviado pelo robô do Trello (Log de Descricao Trello).</p></div>';
  MailApp.sendEmail({
    to: vd_prop_('REL_EMAILS', REL.EMAILS),
    subject: 'Compra de Peça — exceções do dia ' + hoje + ' (' + total + ')',
    htmlBody: html
  });
  return total;
}

/** Função do acionador diário. */
function relatorioDiario() {
  if (vd_roboNoServidor_()) return;
  if (typeof comAlarme_ === 'function') return comAlarme_('relatório diário', rel_enviar_);
  return rel_enviar_();
}

function rel_instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'relatorioDiario') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('relatorioDiario').timeBased().everyDays(1).atHour(7).nearMinute(15).create();
}

/** Instala o acionador uma única vez (chamado pelo ciclo de 1 min) e manda o primeiro relatório na hora. */
function rel_instalarSeFaltar_() {
  var pp = PropertiesService.getScriptProperties();
  if (pp.getProperty('REL_INSTALADO') === 'SIM') return;
  rel_instalar();
  pp.setProperty('REL_INSTALADO', 'SIM');
  rel_enviar_();
}

/** Envia o relatório agora (teste no editor). */
function rel_enviarAgora() { Logger.log('exceções: ' + rel_enviar_()); }

/* ============================ VITRINE (descrição enxuta) ============================
 * A descrição COMPLETA (formato de sempre, que todo o código lê) fica guardada na planilha TRAVA,
 * coluna E. No Trello aparece só a VITRINE: carro em 2 linhas e, por peça, a situação atual
 * (✅ autorizada, 🛒 comprada, cotações da mais barata para a mais cara, ⛔ não cotada, ⏳ aguardando).
 * Histórico (quem cotou/autorizou/devolveu e quando) fica nos comentários.
 *  - vd_api_ troca a desc dos cards lidos pela completa (opts.cru = true lê o que está no Trello).
 *  - vd_gravarDesc_ recebe a completa, grava a vitrine no Trello e guarda as duas.
 *  - Card fora do padrão (sem "PEÇAS:"), AVISO e card fixo: gravados como vieram, sem vitrine.
 *  - Liga/desliga: propriedade VD_VITRINE (padrão SIM; NAO volta a gravar a descrição completa).
 */
var VD_CMP_FALHA = {};   // id -> a última leitura da completa deu erro (23/12/2026; ver vdf_comCompleta_)
var VD_CMP_H = {};       // id -> assinatura da vitrine na mesma linha da planilha
var VD_CMP_EM = 0;       // quando VD_CMP_MEM foi lida
var VD_CMP_MEM = null;   // id -> descrição completa (lida uma vez por execução)

function vd_vitrineLigada_() { return vd_prop_('VD_VITRINE', 'SIM') !== 'NAO'; }

/** Descrição completa guardada de um card ('' se o card ainda não foi convertido). */
/** Descrição que é a vitrine (lista "1. **PEÇA**") e não a completa (bloco PEÇAS) — a troca pela completa falhou. */
function vd_ehVitrineSemCompleta_(desc) {
  var d = String(desc || '');
  // 24/12/2026 (revisão): a vitrine de card só de fornecimento ("_Sem peças pela oficina._") ou só com 🚫 ("1. ~~PEÇA~~") não era
  // reconhecida e o card ia para FALTA DADOS com "PEÇA NOVA" falsa quando a leitura da TRAVA falhava
  return /(^|\n)(\d+\.\s+(\*\*[^*\n]+\*\*|~~[^~\n]+~~)|_(Sem peças pela oficina|Nenhuma peça para comprar pela oficina)\._)/.test(d) && !/(^|\n)\s*\**\s*PE[ÇC]AS\s*\**\s*:/i.test(d);
}

function vd_completa_(cardId, vitrine) {
  if (!cardId) return '';
  VD_CMP_FALHA[cardId] = false;
  // 24/12/2026 (revisão): o robô guarda a planilha na memória durante o ciclo; quem salvou no meio já estava no Trello, mas a completa
  // vinha velha — "não mudou" (vd_descMudou_) e o robô gravava por cima. A última GRAVADA fica num cache comum aos dois (vd_cmpg_).
  // Vale se foi gravada depois que o ciclo leu a planilha, ou até 2 min antes quando a linha lida é de outra vitrine (a planilha grava
  // em segundo plano). Fora disso vale a planilha: a vitrine não mostra tudo, e uma guardada velha venceria a mais nova.
  if (vitrine != null && VD_CMP_MEM) try {
    var gv = String(CacheService.getScriptCache().get('vd_cmpg_' + cardId) || '').match(/^#([^|\n]*)\|(\d+)\|([\s\S]+)$/);
    if (gv && gv[1] === tr_hash_(vitrine) && +gv[2] > VD_CMP_EM - (VD_CMP_H[cardId] === gv[1] ? 0 : 120000)) { VD_CMP_MEM[cardId] = gv[3]; return gv[3]; }
  } catch (e) {}
  if (VD_CMP_MEM && Object.prototype.hasOwnProperty.call(VD_CMP_MEM, cardId)) return VD_CMP_MEM[cardId];
  // 09/10/2026 (TBU8D71): o cache guarda também o hash da vitrine a que a completa corresponde. Se a vitrine que veio do
  // Trello é outra (o card mudou depois — cotação lançada pelo Apps Script enquanto o servidor próprio guardava a cópia
  // antiga por até 6 h), o cache não vale e a completa é relida da planilha.
  var hv = vitrine != null ? tr_hash_(vitrine) : '';
  var cache = CacheService.getScriptCache(), k = 'vd_cmp_' + cardId, v = cache.get(k);
  if (v !== null) {
    var m = v.match(/^#([^|\n]*)\|([\s\S]*)$/);
    if (m && (!hv || m[1] === hv)) return m[2];
    if (!m && !hv) return v.slice(1);   // formato antigo (sem hash)
  }
  var txt = '', h = '', falhou = false;
  try {
    var sh = tr_aba_();
    // 17/10/2026 (teste das cópias): card com duas linhas na TRAVA (robô e formulário gravando ao mesmo tempo) — vale a linha
    // cuja assinatura é a da vitrine atual; senão a primeira com descrição completa (linha só de assinatura não tem)
    var cels = sh.getRange('A:A').createTextFinder(cardId).matchEntireCell(true).findAll() || [];
    for (var ic = 0; ic < cels.length; ic++) {
      var lin = sh.getRange(cels[ic].getRow(), 1, 1, 5).getValues()[0], h1 = String(lin[1] || ''), t1 = String(lin[4] || '');
      if (hv && h1 === hv && t1) { h = h1; txt = t1; break; }
      if (!txt && t1) { h = h1; txt = t1; }
    }
  } catch (e) { falhou = true; console.log('vitrine/ler: ' + e); }
  VD_CMP_FALHA[cardId] = falhou;
  try { if (!falhou && txt.length < 90000) cache.put(k, '#' + h + '|' + txt, 21600); } catch (e) {}
  return txt;
}

/** Carrega de uma vez as completas de todos os cards (para leituras em lote do robô). */
function vd_completasTodas_() {
  if (VD_CMP_MEM) return VD_CMP_MEM;
  VD_CMP_MEM = {}; VD_CMP_EM = Date.now();
  try {
    var sh = tr_aba_(), n = sh.getLastRow();
    if (n > 1) {
      var ids = sh.getRange(2, 1, n - 1, 2).getValues(), cs = sh.getRange(2, 5, n - 1, 1).getValues();
      // 01/12/2026 (monitor: RHH0C51 · wUzPOKId — "PEÇA NOVA → FALTA DADOS" com o texto de 21/10 e volta em 30 s, em 12, 13, 17 e
      // 23/11): card com duas linhas na TRAVA — a gravação atualiza sempre a PRIMEIRA (tr_guardarLote_) e a leitura por card
      // (vd_completa_) também fica com a primeira com texto, mas aqui a ÚLTIMA vencia, mesmo velha ou vazia. Agora vale a
      // primeira com texto, igual às outras duas. (Falha de leitura do robô: vale também no principal.)
      for (var i = 0; i < ids.length; i++) {
        var idL = String(ids[i][0]), txL = String(cs[i][0] || '');
        if (!Object.prototype.hasOwnProperty.call(VD_CMP_MEM, idL) || (!VD_CMP_MEM[idL] && txL)) { VD_CMP_MEM[idL] = txL; VD_CMP_H[idL] = String(ids[i][1] || ''); }
      }
    }
  } catch (e) { console.log('vitrine/lote: ' + e); }
  return VD_CMP_MEM;
}

/** Troca, no que o Trello devolveu, a desc (vitrine) pela descrição completa guardada. */
function vd_trocarPelaCompleta_(r) {
  if (!r) return r;
  if (Array.isArray(r)) {
    if (!r.some(function (c) { return c && typeof c.desc === 'string' && c.id; })) return r;
    var mapa = vd_completasTodas_();
    r.forEach(function (c) { if (c && c.id && typeof c.desc === 'string' && mapa[c.id]) c.desc = mapa[c.id]; });
    return r;
  }
  if (r.id && typeof r.desc === 'string') { var t = vd_completa_(r.id, r.desc); if (t) r.desc = t; }
  return r;
}

function vd_tit_(s) { s = String(s || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
function vd_md_(s) { return String(s || '').replace(/([\\`*_\[\]#>|~])/g, '\\$1'); }

/**
 * Vitrine de uma descrição completa, ou null se o card não está no padrão.
 * pagas = itens do checklist PAGAS [{name, state, due}] (opcional).
 */
function vd_vitrine_(desc, nome, pagas) {
  if (!vd_vitrineLigada_()) return null;
  if (/^\s*AVISO\b/i.test(nome || '') || /NOVO PEDIDO DE PE[ÇC]A/i.test(nome || '')) return null;
  var an = vd_analisar_(desc, nome || '');
  var lp = vd_linhasPecas_(an.div.bloco);
  if (!lp.linhas.length && !lp.semOficina) return null;
  var d = an.dados, bloco = vd_limpar_(an.div.bloco);
  var U = function (s) { return String(s || '').toUpperCase(); };

  // carro em 2 linhas
  var l1 = [];
  if (d.modelo) l1.push(U(d.modelo));
  if (d.ano && U(d.modelo).indexOf(U(d.ano).split('/')[0]) < 0) l1.push(d.ano);
  if (d.motor && !U(d.motor).split(/\s+/).every(function (w) { return U(d.modelo).indexOf(w) >= 0; })) l1.push(U(d.motor));
  if (d.cor) l1.push(U(d.cor));
  l1.push(vd_rotuloSeguradora_(d.tipo, U(d.seguradora)));
  var l2 = [d.placa, d.chassi, d.sinistro ? 'SINISTRO ' + d.sinistro : ''];
  var L = ['**' + vd_md_(l1.filter(String).join(' · ')) + '**', vd_md_(l2.filter(String).join(' · '))];

  var obsGeral = vd_campo_(an.div.bloco, 'OBS|OBSERVA[ÇC][ÃA]O');
  if (d.refat) L.push('🧾 **NOTA DE REFATURAMENTO** — ' + vd_md_(vd_refatTexto_(d.refatCnpj)));   // 16/11/2026
  if (obsGeral) L.push('📝 ' + vd_md_(obsGeral));

  var cot = { cotacoes: [], nt: [], obs: [], semCot: [] }, auts = [], compras = [], dev = null;
  try { cot = vd_cotacoesDaDescricao_(desc, an.pecas); } catch (e) {}
  try { auts = vd_autorizacoesDaDescricao_(desc, an.pecas); } catch (e) {}
  try { compras = vd_comprasDaDescricao_(desc); } catch (e) {}
  try { dev = vd_ultimaDevolucao_(desc); } catch (e) {}
  if (dev) L.push('', '↩️ **Devolvida para cotação**' + (dev.quem ? ' por ' + vd_md_(dev.quem) : '') + (dev.geral ? ': ' + vd_md_(dev.geral) : ''));

  var prazoTxt = function (q) { return q.dias !== '' && q.dias != null ? q.dias + (+q.dias === 1 ? ' dia útil' : ' dias úteis') : (q.data ? 'até ' + q.data : ''); };
  // link do anúncio informado na cotação (Mercado Livre etc.); antes dele, a obs. do comprador nesta cotação (26/10/2026)
  var linkTxt = function (q) { return (q && q.custo ? ' · 🧾 ' + vdf_custoTxt_(q.custo) : '') + (q && q.kit ? ' · 🧩 kit ' + vd_valorBR_(q.kit.total) + ' (' + q.kit.n + ' peças)' : '') + (q && q.nota ? ' · 📝 ' + vd_md_(q.nota) : '') + (q && q.link ? ' · [🔗 anúncio](' + q.link + ')' : ''); };
  var fornTxt = function (f) { return String(f || '').replace(/[\s\-–:]+$/, ''); };
  var tipoTxt = function (q) { return [q.tipo ? vd_tit_(q.tipo) : '', q.marca || ''].filter(String).join(' '); };
  // economia da cotação sobre o valor líquido do orçamento (faixas do Weslley, 05/10/2026): 🟢 > 30% · 🟡 20–30% · 🔴 < 20% ou mais caro
  var ecoTxt = function (p, q) {
    var e = q && q.valor != null ? vd_economiaOrc_(p.valorOrc, q.valor) : null;
    if (!e) return '';
    return ' · ' + (e.nivel === 'bom' ? '🟢' : (e.nivel === 'medio' ? '🟡' : '🔴')) + ' ' + (e.pct >= 0 ? '−' : '+') + Math.abs(e.pct).toFixed(0) + '%';
  };

  L.push('');
  // 23/10/2026: orçamento só de mão de obra — card só para registro e faturamento (nasce em ENCERRADO)
  if (!an.pecas.length && !(an.naoComprar || []).length && vd_soMaoDeObra_(desc)) L.push('🔧 **SÓ MÃO DE OBRA** — orçamento sem peça de troca nem fornecimento: card para registro e faturamento.');
  else if (!an.pecas.length) L.push((an.naoComprar || []).length ? '_Nenhuma peça para comprar pela oficina._' : '_Sem peças pela oficina._');
  // peças da seguradora primeiro, depois as particulares (cada grupo com título quando há os dois)
  var misto = d.tipo !== 'PARTICULAR' && an.pecas.some(function (x) { return x.particular; }) && an.pecas.some(function (x) { return !x.particular; });
  var ordem = an.pecas.map(function (x, i) { return { p: x, n: i }; });
  ordem = ordem.filter(function (o) { return !o.p.particular; }).concat(ordem.filter(function (o) { return o.p.particular; }));
  var grupoAtual = null;
  ordem.forEach(function (o) {
    var p = o.p, i = o.n;
    if (misto && grupoAtual !== !!p.particular) {
      grupoAtual = !!p.particular;
      L.push((L[L.length - 1] === '' ? '' : '\n') + (grupoAtual ? '**👤 PEÇAS PARTICULARES** _(cliente paga — autoriza o consultor)_' : '**🛡️ PEÇAS DA SEGURADORA**'));
    }
    var k = vd_chavePeca_(p);
    var titulo = p.pneu ? 'PNEU ' + String(p.medida || '').replace(/\s+/g, '') + ((p.marca || p.categoria) ? ' ' + (p.marca || p.categoria) : '') : String(p.descricao || '').toUpperCase();
    var cab = (i + 1) + '. **' + vd_md_(titulo) + '**' + (!p.pneu && p.codigo ? ' · ' + vd_md_(p.codigo) : '') + (p.qtd && +p.qtd > 1 ? ' · QTD ' + p.qtd : '') + (p.particular && d.tipo !== 'PARTICULAR' && !misto ? ' · 👤 PARTICULAR' : '') + (p.complemento && !p.particular ? ' · ➕ complemento' + (p.compData ? ' ' + p.compData : '') + vd_complTxt_(p) : '')
      + (vd_valorOrcTxt_(p.valorOrc) ? ' · 📄 orç. ' + vd_valorOrcTxt_(p.valorOrc) : '') + (p.foto ? ' · 📷 foto' : '');
    var sub = [];
    // 15/10/2026 (Weslley, BET7D44): observação escrita na peça no pedido ("Separado do estoque") aparece na descrição —
    // antes ficava só na descrição completa guardada e não se via no card
    var obsPeca = String(p.obs || '').replace(/\s*\n\s*/g, ' ').trim();
    if (obsPeca) sub.push('📝 ' + vd_md_(obsPeca));
    // compra: checklist PAGAS ou linha COMPRADO
    // 23/12/2026 (revisão): casamento exato — "FAROL" sem código aparecia 🛒 comprado quando só o "FAROL AUXILIAR" tinha sido
    var pg = (pagas || []).filter(function (it) { return vd_casaPaga_(it.name, k); }).pop();
    var cp = pg ? null : compras.filter(function (c) {
      var ck = vd_semAcento_((c.codigo || '').replace(/\s+/g, '') || c.descricao);
      return ck && (ck === k || (p.codigo && vd_semAcento_(c.codigo) === vd_semAcento_(p.codigo)) || (!p.codigo && vd_semAcento_(c.descricao).indexOf(vd_semAcento_(p.descricao)) >= 0));
    }).pop();
    var aut = auts.filter(function (a) { return a.chave === k; })[0];
    var minhas = cot.cotacoes.filter(function (q) { return q.chave === k; }).sort(function (a, b) { return a.valor - b.valor; });
    if (pg) {
      var mk = rc_marcas_(pg.name), partes = mk.base.split(/\s+-\s+/);   // marcas 📍 local / ✋ retirada ficam fora das partes (10/10/2026)
      var forn = partes.length >= 3 ? partes[partes.length - 2] : (partes[1] || '');
      var fS = vd_semAcento_(forn);
      if (/R\$/.test(forn) || (k && fS.indexOf(k) >= 0) || (p.descricao && fS.indexOf(vd_semAcento_(p.descricao)) >= 0)) forn = '';
      var val = (partes[partes.length - 1] || '').match(/R\$\s*[\d.,]+/);
      // 01/12/2026 (Weslley: régua da nota compara com o valor da PEÇA): a peça comprada continua mostrando a abertura do custo —
      // o valor do PAGAS é o total (peça + frete + impostos) e o item da nota fiscal é só a peça
      var qPg = null;
      try { var vPg = val ? vd_valorNum_(val[0]) : NaN, fPg = String(forn || '').trim().toUpperCase(); qPg = minhas.filter(function (q) { return q.custo && q.fornecedor === fPg && Math.abs(q.valor - vPg) < 0.005; })[0] || null; } catch (e) { qPg = null; }
      sub.push('🛒 ' + vd_md_([forn, val ? val[0] : '', pg.due ? 'previsão ' + vd_dataCurta_(pg.due) : ''].filter(String).join(' · ')) + (pg.state === 'complete' ? ' ✔' : '')
        + (qPg ? ' · 🧾 ' + vdf_custoTxt_(qPg.custo) : '')
        + (mk.local ? ' · 📍 ' + vd_md_(mk.local) : '') + (mk.retirada ? ' · ✋ ' + vd_md_(mk.retirada) : '')
        + (mk.devolvida ? ' · ↩️ devolução ao fornecedor (' + vd_md_(mk.devolvida) + ')' : ''));   // 12/11/2026 (RHZ4D88)
    } else if (cp) {
      sub.push('🛒 ' + vd_md_([cp.fornecedor, cp.valor ? 'R$ ' + cp.valor : '', cp.previsao ? 'previsão ' + cp.previsao : ''].filter(String).join(' · ')));
    } else if (aut) {
      var qa = minhas.filter(function (q) { return q.fornecedor === aut.fornecedor && Math.abs(q.valor - aut.valor) < 0.005; })[0] || {};
      sub.push('✅ ' + vd_md_([fornTxt(aut.fornecedor), tipoTxt(qa), vd_valorBR_(aut.valor), prazoTxt(qa)].filter(String).join(' · ')) + ecoTxt(p, aut) + linkTxt(qa));
      // outras cotações da peça (anteriores ou lançadas só de registro depois da autorização, 07/10/2026)
      var outras = minhas.filter(function (q) { return q !== qa; });
      if (outras.length) sub.push('📝 também cotado: ' + outras.slice(0, 4).map(function (q) { return vd_md_([fornTxt(q.fornecedor), vd_valorBR_(q.valor), prazoTxt(q)].filter(String).join(' ')); }).join(' · ') + (outras.length > 4 ? ' · …' : ''));
    } else {
      if (!p.pneu && (p.tipos || []).length) cab += ' _(' + p.tipos.map(vd_tit_).join('/') + ')_';
      if (minhas.length) minhas.forEach(function (q) { sub.push(vd_md_([fornTxt(q.fornecedor), tipoTxt(q), vd_valorBR_(q.valor), prazoTxt(q)].filter(String).join(' · ')) + ecoTxt(p, q) + linkTxt(q)); });
      else {
        var sc = (cot.semCot || []).filter(function (s) { return s.chave === k; }).pop();
        sub.push(sc ? '⛔ não cotada: ' + vd_md_(sc.texto) : '⏳ aguardando cotação');
      }
    }
    if (!pg && !cp) {
      var vistos = {};
      if (obsPeca) vistos[obsPeca] = 1;
      (cot.obs || []).forEach(function (o) {
        if (o.chave !== k) return;
        var ehDev = /^\(devolu[çc][ãa]o\)/i.test(o.texto);
        if (ehDev && !dev) return;
        var t = o.texto.replace(/^\((autoriza[çc][ãa]o|devolu[çc][ãa]o|cota[çc][ãa]o)\)\s*/i, '');
        if (vistos[t]) return; vistos[t] = 1;
        sub.push('📝 ' + vd_md_(t));
      });
    }
    L.push(cab);
    sub.forEach(function (s) { L.push('    - ' + s); });
  });
  // peças do orçamento que NÃO vão ser compradas (decisão do consultor): só registro
  // (10/10/2026: com grupos seguradora/particular, título próprio — antes pareciam peças particulares)
  if (misto && (an.naoComprar || []).length) L.push('\n**🚫 NÃO COMPRAR**');
  (an.naoComprar || []).forEach(function (p, j) {
    var tit = p.pneu ? 'PNEU ' + String(p.medida || '').replace(/\s+/g, '') + ((p.marca || p.categoria) ? ' ' + (p.marca || p.categoria) : '') : String(p.descricao || '').toUpperCase();
    L.push((an.pecas.length + j + 1) + '. ~~' + vd_md_(tit) + '~~' + (!p.pneu && p.codigo ? ' · ' + vd_md_(p.codigo) : '') + ' · 🚫 não comprar' + (p.naoMotivo ? ' — _' + vd_md_(p.naoMotivo) + '_' : ''));
    if (String(p.obs || '').trim()) L.push('    - 📝 ' + vd_md_(String(p.obs).replace(/\s*\n\s*/g, ' ').trim()));
  });

  var mFo = bloco.match(/FORNECIMENTO \(SEGURADORA\)\s*:?\s*(\d+)/i);
  if (mFo) L.push('', '📦 Fornecimento da seguradora: ' + mFo[1] + ' peça(s) — checklist FORNECIMENTO');
  var mFoC = bloco.match(/FORNECIMENTO COMPLEMENTO\s*:?\s*(\d+)/i);
  if (mFoC) { var lc = '📦➕ Complemento da seguradora: ' + mFoC[1] + ' peça(s) — checklist FORNECIMENTO COMPLEMENTO'; if (mFo) L.push(lc); else L.push('', lc); }

  // legenda: só dos ícones que aparecem neste card
  var txt = L.join('\n');
  var leg = [['👤', 'peça particular (cliente paga — autoriza o consultor)'], ['➕', 'peça de orçamento complementar'], ['✅', 'autorizada'], ['🛒', 'comprada (✔ marcada no PAGAS)'], ['⏳', 'aguardando cotação'], ['⛔', 'não cotada'], ['🚫', 'não comprar (decisão do consultor)'], ['📝', 'observação'], ['📷', 'foto da peça anexada no card'], ['↩️', 'devolvida para cotação'], ['📦', 'peças da seguradora'], ['📄', 'valor líquido da peça no orçamento da seguradora'], ['📍', 'onde a peça está guardada'], ['✋', 'quem retirou a peça e quando'], ['🟢', 'economia sobre o orçamento: 🟢 acima de 30% · 🟡 20–30% · 🔴 abaixo de 20% ou mais caro']]
    .filter(function (x) { return txt.indexOf(x[0]) >= 0 || (x[0] === '🟢' && /🟡|🔴/.test(txt)); }).map(function (x) { return x[0] + ' ' + x[1]; });
  if (an.pecas.length) leg.push('linhas sem ícone = cotações, da mais barata para a mais cara');
  if (leg.length) txt += '\n\n_' + leg.join(' · ') + ' · histórico nos comentários_';
  return txt;
}

/** Texto antigo (fora do padrão) que estava no card, para guardar num comentário ao converter. */
function vd_textoLegado_(desc) {
  var resto = vd_dividir_(desc).resto;
  if (!resto) return '';
  var out = [];
  var linhas = resto.split('\n').slice(1);
  for (var i = 0; i < linhas.length; i++) {
    var l = vd_limpar_(linhas[i]).trim();
    if (/^COTA[ÇC][ÃA]O\s+\d{1,2}\/|^AUTORIZA[ÇC][ÃA]O\s+\d|^DEVOLVIDA PARA COTA|^COMPRAD[OA]\s*:|^(N[ÃA]O )?AUTORIZAD[OA]\s*:/i.test(l)) break;
    if (!l || /^\(texto que estava/i.test(l) || /^↳/.test(l)) continue;
    if (/^(MODELO|ANO|MOTOR\/VERS[ÃA]O|CHASSI|PLACA|COR|SEGURADORA|SINISTRO|TIPO)\s*[:\-]/i.test(l)) continue;
    out.push(linhas[i]);
  }
  return out.join('\n').trim();
}

/* 15/10/2026 (Weslley, BET7D44): a observação da peça passou a aparecer na vitrine. Esta rotina, uma vez só e aos poucos
 * (no ciclo do robô, ~15 cards por volta), regrava a vitrine dos cards que já têm OBS em alguma peça — a descrição completa
 * não muda. Progresso na propriedade VD_OBSVIT (linha da planilha onde parou; FEITO no fim). */
function vd_obsVitrine_() {
  var props = PropertiesService.getScriptProperties(), st = props.getProperty('VD_OBSVIT') || '2';
  if (st === 'FEITO' || !vd_ligado_() || vd_modo_() !== 'ATIVO' || !vd_vitrineLigada_()) return 0;
  var sh = tr_aba_(), n = sh.getLastRow(), lin = Math.max(2, parseInt(st, 10) || 2), feitos = 0;
  if (lin > n) { props.setProperty('VD_OBSVIT', 'FEITO'); return 0; }
  var fim = Math.min(n, lin + 399), vals = sh.getRange(lin, 1, fim - lin + 1, 5).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (feitos >= 15 || vd_restante_() < 40 * 1000) { props.setProperty('VD_OBSVIT', String(lin + i)); return feitos; }
    var id = String(vals[i][0] || ''), cmp = String(vals[i][4] || '');
    if (!id || !/\|\s*OBS\s*:/i.test(cmp)) continue;
    var temObs = false;
    try { temObs = vd_linhasPecas_(vd_dividir_(cmp).bloco).linhas.some(function (l) { return /\|\s*OBS\s*:/i.test(l); }); } catch (e) {}
    if (!temObs) continue;
    try { vd_gravarDesc_(id, cmp); feitos++; } catch (e) { console.log('obsVitrine ' + id + ': ' + e); }
  }
  props.setProperty('VD_OBSVIT', fim >= n ? 'FEITO' : String(fim + 1));
  if (feitos) console.log('obsVitrine: ' + feitos + ' vitrine(s) regravada(s)');
  return feitos;
}

/** Roda na mão (uma vez): converte para vitrine todos os cards do quadro que ainda não foram convertidos. */
function vd_organizarDescricoes() {
  var cards = vd_api_('/boards/' + vd_board_() + '/cards', { cru: true, query: { fields: 'name,desc,shortUrl' } });
  var feitos = 0, pulados = 0;
  cards.forEach(function (c) {
    if (vd_completa_(c.id)) { pulados++; return; }
    if (vd_vitrine_(c.desc, c.name, []) === null) { pulados++; return; }
    vd_backup_(c, 'descrição organizada (vitrine)');
    vd_gravarDesc_(c.id, c.desc);
    feitos++;
  });
  Logger.log('vitrine: ' + feitos + ' card(s) organizados, ' + pulados + ' já organizados ou fora do padrão');
  return feitos;
}
