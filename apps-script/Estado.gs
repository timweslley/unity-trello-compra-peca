/**
 * Estado por card fora das Propriedades do script (21/12/2026 — Weslley, aviso "script cheio": Propriedades em 403 KB de ~500 KB).
 *
 * O que o robô guarda POR CARD para prazos e lembretes passa a ficar na aba ESTADO da planilha de controle (como o cache de
 * leitura de anexos foi para a aba ANEXOS em 16/10/2026):
 *   - PZ_COL_<card>          quando o card entrou na coluna atual (pz_entradaColuna_)
 *   - PZ_AT_<card>           última atividade já tratada pelos prazos (pz_executar_)
 *   - SLA_<card>_<lista>_…   lembrete ⏰ da etapa já enviado (sla_executar_)
 *   - SLA_I_<item>_<data>    lembrete de peça sem recebimento já enviado
 *   - SLA_DEV_<item>         lembrete de devolução sem NF já enviado
 * Juntas eram ~150 KB das Propriedades (1.700 chaves) e crescem com o número de cards abertos.
 *
 * Como funciona: sla_executar_ e pz_executar_ pegam as propriedades por est_props_(), que devolve um objeto com a mesma cara
 * (getProperty/setProperty/deleteProperty/getProperties) e manda só essas chaves para a aba. A aba é lida uma vez por execução;
 * gravação confere a linha antes de escrever (a limpeza diária reescreve a aba). Chave que ainda está nas Propriedades é lida
 * de lá, levada para a aba e apagada (migração aos poucos) — e est_migrar_ leva o resto em lote.
 * Valor gravado com "~" na frente: a planilha não converte data em texto para Date.
 *
 * Chave: sempre no quadro TESTE (servidor); no principal ligada por padrão desde 23/12/2026 (OK do Weslley), se a aba existir.
 * Voltar atrás: propriedade EST_ABA = NAO (ou o padrão em est_ligado_) — as chaves voltam a nascer nas Propriedades (os lembretes já enviados que estão na aba não são
 * lidos, então pode sair 1 lembrete repetido por card).
 *
 * 23/12/2026 (memória em 401 KB, para caber a ligação das notas antigas):
 *  - no principal a aba ESTADO é criada à mão ANTES de ligar (o servidor não cria aba lá: a gravação se perderia). Sem a aba, tudo
 *    continua nas Propriedades;
 *  - a cópia das Propriedades só é apagada numa execução SEGUINTE, depois de a chave ser lida de volta da aba (a gravação na
 *    planilha acontece depois da resposta e pode falhar);
 *  - depois da mudança (EST_MIGROU = SIM), planilha fora do ar faz prazos e lembretes esperarem o próximo ciclo: seguir só com as
 *    Propriedades repetiria os lembretes de todos os cards.
 */
var EST = { ABA: 'ESTADO', SH: null, MAP: null, MIGRADO: false, NOVAS: {} };   // NOVAS = chaves gravadas nesta execução (ainda não conferidas na aba)
var EST_CHAVE = /^(?:PZ_COL_|PZ_AT_)[0-9a-f]{24}$|^SLA_[0-9a-f]{24}_|^SLA_I_[0-9a-f]{24}_|^SLA_DEV_[0-9a-f]{24}$/;

function est_ligado_() {
  try { return vd_board_() === 'ZX4gRmnX' || vd_prop_('EST_ABA', 'SIM') === 'SIM'; } catch (e) { return false; }
}
function est_usa_(k) { return EST_CHAVE.test(String(k || '')); }

function est_aba_() {
  if (EST.SH) return EST.SH;
  var ss = vd_planilhaBackup_().getParent(), sh = ss.getSheetByName(EST.ABA);
  if (!sh && vd_board_() !== 'ZX4gRmnX') throw new Error('a aba ' + EST.ABA + ' ainda não foi criada na planilha de controle');
  if (!sh) { sh = ss.insertSheet(EST.ABA); sh.appendRow(['Chave', 'Valor', 'Quando']); sh.setFrozenRows(1); }
  return (EST.SH = sh);
}
/** chave -> { v: valor, l: [linhas] } (lido uma vez por execução; com chave repetida vale a última linha). */
function est_mapa_() {
  if (EST.MAP) return EST.MAP;
  var m = {}, sh = est_aba_(), n = sh.getLastRow();
  if (n > 1) sh.getRange(2, 1, n - 1, 2).getValues().forEach(function (r, i) {
    var k = String(r[0] || ''); if (!k) return;
    var e = m[k] || (m[k] = { v: '', l: [] });
    e.v = est_valor_(r[1]); e.l.push(i + 2);
  });
  return (EST.MAP = m);
}
function est_valor_(x) { var s = x instanceof Date ? x.toISOString() : String(x === null || x === undefined ? '' : x); return s.charAt(0) === '~' ? s.slice(1) : s; }

function est_ler_(props, k) {
  var e = est_mapa_()[k];
  if (e) return e.v;
  var pv = props.getProperty(k);
  if (pv !== null && pv !== undefined) { try { est_gravar_(props, k, pv); } catch (er) { console.log('estado/migrar ' + k + ': ' + er); } }
  return pv === undefined ? null : pv;
}
function est_gravar_(props, k, v) {
  var sh = est_aba_(), m = est_mapa_(), e = m[k], agora = new Date(), val = '~' + String(v);
  var ok = false;
  if (e && e.l.length) {
    // confere se as linhas ainda são desta chave (a limpeza diária reescreve a aba)
    var lins = e.l.filter(function (l) { try { return String(sh.getRange(l, 1).getValue()) === k; } catch (er) { return false; } });
    lins.forEach(function (l) { sh.getRange(l, 2, 1, 2).setValues([[val, agora]]); });
    ok = lins.length > 0;
    if (!ok) EST.MAP = null;   // índice velho: relê na próxima consulta
  }
  if (!ok) { sh.appendRow([k, val, agora]); m = est_mapa_(); m[k] = { v: String(v), l: [sh.getLastRow()] }; }
  else e.v = String(v);
  EST.NOVAS[k] = 1;   // a cópia das Propriedades (se houver) sai em est_migrar_, numa próxima execução
}
function est_apagar_(props, k) {
  var sh = est_aba_(), e = est_mapa_()[k];
  if (e) {
    e.l.forEach(function (l) { try { if (String(sh.getRange(l, 1).getValue()) === k) sh.getRange(l, 1, 1, 3).setValues([['', '', '']]); } catch (er) {} });
    delete EST.MAP[k]; delete EST.NOVAS[k];
  }
  try { props.deleteProperty(k); } catch (er) {}
}

/** Propriedades com as chaves por card desviadas para a aba ESTADO (se ligado neste quadro); senão, as próprias Propriedades. */
function est_props_(props) {
  props = props || PropertiesService.getScriptProperties();
  if (!est_ligado_()) return props;
  // planilha fora do ar: segue com as Propriedades como antes, em vez de derrubar prazos e lembretes (revisão 21/12/2026)
  try { est_mapa_(); } catch (e) {
    if (props.getProperty('EST_MIGROU') === 'SIM') throw new Error('estado: aba ' + EST.ABA + ' indisponível agora; prazos e lembretes ficam para o próximo ciclo: ' + e);
    console.log('estado: aba ESTADO indisponível, usando as Propriedades: ' + e); return props;
  }
  try { est_migrar_(props, 400); } catch (e) { console.log('estado/migrar: ' + e); }
  return {
    getProperty: function (k) { return est_usa_(k) ? est_ler_(props, k) : props.getProperty(k); },
    setProperty: function (k, v) { if (est_usa_(k)) est_gravar_(props, k, v); else props.setProperty(k, v); return this; },
    deleteProperty: function (k) { if (est_usa_(k)) est_apagar_(props, k); else props.deleteProperty(k); return this; },
    getProperties: function () { return props.getProperties(); },
    setProperties: function (o) { var self = this; Object.keys(o || {}).forEach(function (k) { self.setProperty(k, o[k]); }); return this; }
  };
}

/** Leva em lote (até max por vez) as chaves por card que ainda estão nas Propriedades para a aba ESTADO. */
function est_migrar_(props, max) {
  if (EST.MIGRADO) return 0;
  EST.MIGRADO = true;   // uma vez por execução: a conferência do que foi gravado agora só vale na próxima
  props = props || PropertiesService.getScriptProperties();
  var all = props.getProperties(), ks = Object.keys(all).filter(est_usa_);
  if (!ks.length) return 0;
  var m = est_mapa_(), sh = est_aba_(), agora = new Date(), novas = [], vai = ks.filter(function (k) { return !m[k]; }).slice(0, max || 400);
  // já lidas da aba nesta execução: vale a da aba; a cópia nas Propriedades sai
  var saem = ks.filter(function (k) { return m[k] && !EST.NOVAS[k]; }).slice(0, max || 400);
  if (saem.length && all.EST_MIGROU !== 'SIM') props.setProperty('EST_MIGROU', 'SIM');
  saem.forEach(function (k) { try { props.deleteProperty(k); } catch (e) {} });
  vai.forEach(function (k) { novas.push([k, '~' + String(all[k]), agora]); });
  if (novas.length) {
    var ini = sh.getLastRow() + 1;
    sh.getRange(ini, 1, novas.length, 3).setValues(novas);
    novas.forEach(function (r, i) { m[r[0]] = { v: String(r[1]).slice(1), l: [ini + i] }; EST.NOVAS[r[0]] = 1; });
  }
  console.log('estado: ' + vai.length + ' chave(s) copiadas para a aba ' + EST.ABA + ' · ' + saem.length + ' já conferidas saíram das Propriedades');
  return vai.length + saem.length;
}

/** Limpeza diária da aba ESTADO (chamada por sd_limparPropriedades_): mesmas regras das Propriedades por card.
 *  abertos/itens = cards e itens de checklist abertos no quadro. Devolve quantas linhas saíram. */
function est_limpar_(abertos, itens) {
  var sh = est_aba_(), n = sh.getLastRow();
  if (n < 2) return 0;
  var rows = sh.getRange(2, 1, n - 1, 3).getValues(), vistos = {}, ficam = [];
  for (var i = rows.length - 1; i >= 0; i--) {   // de baixo para cima: fica a linha mais nova de cada chave
    var k = String(rows[i][0] || '');
    if (!k || vistos[k]) continue;
    vistos[k] = 1;
    var mc = k.match(/^(?:PZ_COL_|PZ_AT_|SLA_)([0-9a-f]{24})/), mi = k.match(/^SLA_(?:I|DEV)_([0-9a-f]{24})/);
    if (mi) { if (!itens[mi[1]]) continue; }
    else if (mc) {
      var id = mc[1];
      if (!abertos[id]) continue;
      if (/^PZ_AT_/.test(k) && vd_legado_(id)) continue;   // card antigo aberto: só SLA_ e PZ_COL_ (como nas Propriedades)
    }
    ficam.unshift(rows[i]);
  }
  if (ficam.length === rows.length) return 0;
  // grava primeiro o que fica e só depois limpa a sobra do fim (a aba nunca fica vazia no meio — mesma regra da aba ANEXOS)
  if (ficam.length) sh.getRange(2, 1, ficam.length, 3).setValues(ficam);
  // em branco com setValues (a imitação da planilha no servidor não tem clearContent — revisão 21/12/2026)
  var sobra = rows.length - ficam.length, vazias = [];
  for (var j = 0; j < sobra; j++) vazias.push(['', '', '']);
  if (sobra) sh.getRange(2 + ficam.length, 1, sobra, 3).setValues(vazias);
  EST.MAP = null;
  return rows.length - ficam.length;
}
