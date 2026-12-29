/* ============================ ORÇAMENTO COMPLEMENTAR ============================
 * Card que já está andando e recebe um orçamento novo (complemento da seguradora, com peças a mais):
 *  - compara o orçamento novo com o que o card já tem (lista de peças, checklists FORNECIMENTO/PAGAS — e o COMPLEMENTO do
 *    jeito antigo, 16/10/2026 — e orçamentos anteriores já lidos) — por código e, sem código, por descrição; código que está
 *    num checklist de compra conta como já comprado antes de casar pela descrição; peça 🚫 não comprar da oficina
 *    conta como conhecida (o consultor já decidiu por ela — 09/10/2026, STG3I57);
 *  - peças NOVAS da oficina entram na lista de peças marcadas "| COMPLEMENTO dd/mm"
 *    (depois das peças da seguradora, antes das particulares) — o consultor marca o tipo;
 *    na compra vão para o checklist PAGAS COMPLEMENTO;
 *  - peças NOVAS da seguradora (FO) vão para o checklist FORNECIMENTO COMPLEMENTO.
 * Dois caminhos:
 *  1) formulário (✏️ Editar peças): o consultor envia/lê o PDF novo e as peças novas já aparecem;
 *  2) robô (ciclo de 1 min): PDF de orçamento anexado direto no card (30+ min depois de criado)
 *     -> lê, compara e inclui sozinho. Desligar: propriedade CP_LIGADO = NAO.
 */
var CP = {
  FO: 'FORNECIMENTO COMPLEMENTO',
  PAGAS: 'PAGAS COMPLEMENTO',
  ESPERA_CRIACAO_MS: 30 * 60 * 1000,   // anexo nos primeiros 30 min do card = orçamento original
  MAX_VISTOS: 400,
  TENTATIVAS: 10   // anexo que falhou (leitor, Trello ou planilha fora do ar): quantos ciclos tenta de novo (24/12/2026; antes 3)
};

function cp_norm_(s) { return vd_semAcento_(s).replace(/[^A-Z0-9]/g, ''); }

/** Chaves de uma peça para comparar: código (4+ caracteres) e descrição. */
function cp_chaves_(p) {
  if (!p) return [];
  if (p.pneu) return ['PNEU' + cp_norm_(p.medida)];
  var out = [], c = cp_norm_(p.codigo || p.codigoOrc), d = cp_norm_(p.descricao || p.descricaoOrc);
  if (c.length >= 4) out.push(c);
  if (d.length >= 4) out.push(d);
  return out;
}

/** Orçamento guardado no cache de leitura de um anexo (sem ler de novo). */
function cp_orcDoCache_(idAnexo) {
  try {
    var v = vd_anxGet_(idAnexo);
    if (!v) return null;
    var r = JSON.parse(v);
    if (!r.orc) return null;
    return { oficina: vd_orcExpandir_(r.orc.o), fo: vd_orcExpandir_(r.orc.f) };
  } catch (e) { return null; }
}

/**
 * O que o card já conhece: {chaves:{}, textos:[]}.
 * card precisa de desc (completa), checklists e attachments. excluirAnexo = id do anexo que está sendo comparado.
 */
function cp_conhecidas_(card, excluirAnexo) {
  var chaves = {}, textos = [], textosCompra = [], oficinaAntes = {};   // oficinaAntes (03/11): códigos que orçamentos anteriores traziam como da OFICINA
  var an = vd_analisar_(card.desc || '', card.name || '');
  an.pecas.forEach(function (p) { cp_chaves_(p).forEach(function (k) { chaves[k] = 1; }); });   // 🚫 não comprar: ver cp_comparar_
  var foItens = [];
  (card.checklists || []).forEach(function (k) {
    var nomeK = vd_semAcento_(String(k.name || '').trim());
    // 16/10/2026 (NPG5429 — Weslley: "o robô precisa entender isso e não duplicar peça já comprada"): o checklist
    // "COMPLEMENTO" do jeito antigo (peça do complementar comprada ANTES de a seguradora autorizar, liberada pela diretoria
    // ou pelo orçamentista) também é compra — antes só PAGAS e FORNECIMENTO contavam e o reservatório voltou como peça nova
    if (!/^(PAGAS|FORNECIMENTO|COMPLEMENTO|COMPRAD)/.test(nomeK)) return;
    var ehFo = /^FORNECIMENTO/.test(nomeK);
    (k.checkItems || []).forEach(function (i) {
      textos.push(cp_norm_(i.name));
      if (!ehFo) textosCompra.push(cp_norm_(i.name));
      if (ehFo) foItens.push({ id: i.id, idChecklist: k.id, name: i.name, state: i.state, lista: String(k.name).trim().toUpperCase() });
    });
  });
  // orçamentos anteriores (só os que já estão no cache): peça que o consultor tirou de propósito não volta
  (card.attachments || []).forEach(function (a) {
    if (a.id === excluirAnexo) return;
    var o = cp_orcDoCache_(a.id);
    if (!o) return;
    o.oficina.concat(o.fo).forEach(function (p) { cp_chaves_(p).forEach(function (k) { chaves[k] = 1; }); });
    o.oficina.forEach(function (p) { var k = cp_norm_(p.codigo || p.codigoOrc); if (k.length >= 4) oficinaAntes[k] = 1; });
  });
  return { chaves: chaves, textos: textos, textosCompra: textosCompra, an: an, foItens: foItens, oficinaAntes: oficinaAntes };
}

function cp_jaTem_(conh, p) {
  var ks = cp_chaves_(p);
  if (!ks.length) return true;   // sem código nem descrição: não dá para comparar, ignora
  return ks.some(function (k) {
    if (conh.chaves[k]) return true;
    return conh.textos.some(function (t) { return t.indexOf(k) >= 0; });
  });
}

/* Peça marcada "➕ COMPLEMENTO" à mão (o orçamentista pede a peça ANTES de a seguradora mandar o
 * complementar — regra de 05/10/2026): quando o PDF chega, a peça dele NÃO pode entrar de novo.
 * Código igual já casa (cp_jaTem_). Sem código igual, casa pela descrição parecida: mesma peça-base
 * (1ª palavra, ex.: RADIADOR) e pelo menos metade das palavras em comum — uma peça do card por peça do PDF. */
var CP_PAL_FRACA = /^(DE|DO|DA|DOS|DAS|COM|SEM|PARA|MOTOR|MANUAL|AUTOMATICO|AUTOMATICA|COMPLETO|COMPLETA|KIT|JOGO|UNIDADE|PCS|PECA)$/;
// posição: lado (D/E), frente/trás (F/T), cima/baixo (S/I) — card e PDF com posição diferente no mesmo eixo = peças diferentes
var CP_POSICAO = { DIR: 'D', DIREITO: 'D', DIREITA: 'D', LD: 'D', ESQ: 'E', ESQUERDO: 'E', ESQUERDA: 'E', LE: 'E', DIANT: 'F', DIANTEIRO: 'F', DIANTEIRA: 'F', FRENTE: 'F', TRAS: 'T', TRASEIRO: 'T', TRASEIRA: 'T', SUP: 'S', SUPERIOR: 'S', INF: 'I', INFERIOR: 'I' };
var CP_EIXO = { D: 1, E: 1, F: 2, T: 2, S: 3, I: 3 };
function cp_palavras_(s) { return vd_semAcento_(s).replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; }); }
function cp_posicoes_(pal) { var o = {}; pal.forEach(function (w) { var c = CP_POSICAO[w]; if (c) o[CP_EIXO[c]] = c; }); return o; }
function cp_fortes_(pal) { return pal.filter(function (w) { return w.length >= 3 && !CP_PAL_FRACA.test(w) && !CP_POSICAO[w]; }); }
/** Quão parecidas são duas descrições de peça (0 = peças diferentes; 1 = mesmas palavras fortes).
 *  Mesma peça-base (1ª palavra forte), nenhum eixo de posição conflitante (D/E, F/T, S/I) e ≥ metade das palavras em comum. */
// 23/12/2026 (Weslley): farol de milha/neblina/auxiliar não é o farol principal — "FAROL ESQ" x "FAROL DE MILHA ESQ" davam 0,5
// (1 palavra em comum de 2) e passavam como a mesma peça; idem "MOLDURA DO FAROL" x "MOLDURA DO FAROL DE MILHA".
var CP_FAROL_AUX = /^(MILHAS?|NEBLINA|NEBL|AUXILIAR|AUX)$/;
function cp_farolAux_(pal) { return pal.some(function (w) { return CP_FAROL_AUX.test(w); }); }
function cp_similar_(descA, descB) {
  var pa = cp_palavras_(descA), fa = cp_fortes_(pa), xa = cp_posicoes_(pa);
  var pb = cp_palavras_(descB), fb = cp_fortes_(pb), xb = cp_posicoes_(pb);
  if (!fa.length || !fb.length || fa[0] !== fb[0]) return 0;   // RADIADOR x CONDENSADOR
  if (Object.keys(xa).some(function (e) { return xb[e] && xb[e] !== xa[e]; })) return 0;   // FAROL ESQ x FAROL DIR
  if (pa.indexOf('FAROL') >= 0 && pb.indexOf('FAROL') >= 0 && cp_farolAux_(pa) !== cp_farolAux_(pb)) return 0;   // FAROL x FAROL DE MILHA
  var comum = fa.filter(function (w) { return fb.indexOf(w) >= 0; }).length;
  var n = comum / (fa.length + fb.length - comum);
  return n >= 0.5 ? n : 0;
}
/** Peça do card (lista `pecas`) mais parecida com `p` pela descrição; uma peça do card por peça do PDF (usadas). */
function cp_maisParecida_(pecas, p, usadas, filtro) {
  if (!p || p.pneu) return -1;
  var melhor = -1, nota = 0;
  (pecas || []).forEach(function (c, i) {
    if (c.pneu || usadas[i] || (filtro && !filtro(c))) return;
    var n = cp_similar_(p.descricao || p.descricaoOrc, c.descricao);
    if (n > nota) { nota = n; melhor = i; }
  });
  if (melhor >= 0) usadas[melhor] = 1;
  return melhor;
}
function cp_casaManual_(conh, p, usadas) {
  var i = cp_maisParecida_(conh.an.pecas, p, usadas, function (c) { return !!c.complemento; });
  return i >= 0 ? conh.an.pecas[i] : null;
}

/* 11/10/2026 (FOB8723): "I REFATURAMENTO VALOR DA LANTERNA TRAS DIR" (código 1111) é ajuste de valor do laudo HDI, não peça */
var CP_NAO_PECA = /\b(REFATURAMENTO|REFATURAR|REEMBOLSO|RESSARCIMENTO|ESTORNO|DIFERENCA DE VALOR|COMPLEMENTO DE VALOR|AJUSTE DE VALOR)\b/;

/** Separa o que é novo no orçamento: {oficina:[], fo:[], jaTinha:n, pareadas:[{card, orc, fo}]}. */
function cp_comparar_(card, orc, excluirAnexo) {
  try { if (orc && orc.oficina) orc.oficina = vd_juntarMesmoCodigo_(orc.oficina); } catch (eJ) {}   // 24/11/2026 (SEB5A18): o card guarda uma linha por código
  var conh = cp_conhecidas_(card, excluirAnexo);
  // atualizar: peça que o card já tem e o orçamento novo traz diferente — código novo (Weslley, 05/10/2026: "pode haver
  // mudança de código da peça, atualizar também") e/ou valor líquido novo. {chave, codigo, valorOrc, descricao}
  // casadas (22/10/2026, AYT6699): chave de cada peça do card que o orçamento traz — o formulário marca "do orçamento" (verde)
  // paraFo (03/11/2026, SWQ0F73): peça que o card tem como da OFICINA (ou 🚫 não comprar) e o orçamento novo traz como FORNECIDA
  // pela seguradora — vira item FO; se ainda não foi comprada, sai da lista da oficina (cp_aplicar_); se já foi, fica para a
  // regra de 28/10 (devolução). {peca, chave, orc, comprada, naoComprar}
  var out = { oficina: [], fo: [], jaTinha: 0, pareadas: [], atualizar: [], paraOficina: [], casadas: [], paraFo: [] }, vistos = {}, usadas = {};
  var pecasCard = conh.an.pecas || [];
  var porCodigo = {}; pecasCard.forEach(function (c, i) { var k = cp_norm_(c.codigo); if (k.length >= 4) porCodigo[k] = i; });
  var porDesc = {}; pecasCard.forEach(function (c, i) { var k = cp_norm_(c.descricao); if (k.length >= 4 && !c.pneu) porDesc[k] = i; });
  // 🚫 não comprar: mesmo código ou mesma descrição = o consultor já decidiu por essa peça, não entra de novo (09/10/2026)
  var naoComprar = {}; (conh.an.naoComprar || []).forEach(function (c) { cp_chaves_(c).forEach(function (k) { naoComprar[k] = 1; }); });
  // 15/10/2026 (API do Cilia, BCB8218): item FO que o orçamento novo AINDA traz como FO não foi revertido para a oficina — a peça
  // da oficina parecida é outra ("FAIXA SUP DA PORTA" × "FAIXA DA COLUNA DA PORTA"). Primeiro só com as peças da API; desde
  // 15/10/2026 à tarde (Weslley: "1 sim") vale também para o orçamento lido do PDF — FO cujo código o orçamento novo ainda traz
  // como FO fica no FORNECIMENTO (se o OCR não leu o código, segue a regra de antes).
  var aindaFo = []; if (orc) (orc.fo || []).forEach(function (f) { var k = cp_norm_(f.codigo || f.codigoOrc); if (k.length >= 4) aindaFo.push(k); var ka = cp_norm_(f.codigoAntigo || ''); if (ka.length >= 4) aindaFo.push(ka); });   // 27/10/2026: o código antigo (riscado) também segura o item no FO
  var marcaAtualizar = function (i, p, codigoNovo) {
    var c = pecasCard[i], u = { chave: vd_chavePeca_(c), codigoAntigo: c.codigo || '' };
    var vOrc = vd_valorOrcTxt_(p.valorOrc), vCard = vd_valorOrcTxt_(c.valorOrc);
    if (codigoNovo && cp_norm_(codigoNovo) !== cp_norm_(c.codigo)) u.codigo = String(codigoNovo).replace(/\s+/g, '').toUpperCase();
    if (vOrc && vOrc !== vCard) u.valorOrc = vOrc;
    if (p.descricao || p.descricaoOrc) u.descricao = String(p.descricao || p.descricaoOrc).toUpperCase();
    if (u.codigo || u.valorOrc) out.atualizar.push(u);
    if (out.casadas.indexOf(u.chave) < 0) out.casadas.push(u.chave);
    usadas[i] = 1;
  };
  var junta = function (lista, destino, ehFo) {
    (lista || []).forEach(function (p) {
      var k = cp_chaves_(p).join('|');
      if (vistos[k]) return; vistos[k] = 1;
      var kc = cp_norm_(p.codigo || p.codigoOrc), kd = cp_norm_(p.descricao || p.descricaoOrc);
      // linha de ajuste de valor do laudo (refaturamento, reembolso…) não é peça (11/10/2026, FOB8723)
      if (!p.pneu && CP_NAO_PECA.test(vd_semAcento_(p.descricao || p.descricaoOrc || ''))) return;
      if (!ehFo && cp_chaves_(p).some(function (x) { return naoComprar[x]; })) { out.jaTinha++; return; }
      if (!ehFo && !p.pneu) {
        // mesma peça da oficina pelo código: já tem (valor do orçamento pode ter mudado)
        if (kc.length >= 4 && porCodigo[kc] !== undefined) { out.jaTinha++; marcaAtualizar(porCodigo[kc], p, ''); return; }
        // 27/10/2026 (KPJ9A04): o orçamento trouxe o código antigo riscado ao lado do novo — acha a peça pelo antigo e troca o código
        var kaO = cp_norm_(p.codigoAntigo || '');
        if (kaO.length >= 4 && porCodigo[kaO] !== undefined && !usadas[porCodigo[kaO]]) { out.jaTinha++; marcaAtualizar(porCodigo[kaO], p, p.codigo || p.codigoOrc); return; }
        // código num checklist de COMPRA (PAGAS, PAGAS COMPLEMENTO, COMPLEMENTO antigo): a peça já foi comprada com esse código —
        // não casa pela descrição com outra peça do card (16/10/2026, NPG5429: "8148202130 GRADE ESQ DO PARACHOQUE DIANT",
        // comprada em setembro, casava com "5311202200 GRADE DO PARACHOQUE DIANT" e trocava o código dela)
        if (kc.length >= 4 && (conh.textosCompra || []).some(function (t) { return t.indexOf(kc) >= 0; })) { out.jaTinha++; return; }
        // mesma descrição (igual ou parecida) com código diferente: o código mudou no orçamento novo -> atualiza, não repete
        var i = kd.length >= 4 && porDesc[kd] !== undefined && !usadas[porDesc[kd]] ? porDesc[kd] : cp_maisParecida_(pecasCard, p, usadas);
        if (i >= 0) {
          out.jaTinha++;
          if (pecasCard[i].complemento) out.pareadas.push({ card: cp_nome_(pecasCard[i]), orc: cp_nome_(p), fo: false });
          marcaAtualizar(i, p, kc.length >= 4 ? (p.codigo || p.codigoOrc) : '');
          return;
        }
      }
      // peça que ERA fornecida pela seguradora (checklist FORNECIMENTO, ainda não entregue) e o orçamento novo traz como
      // peça da OFICINA (Weslley, 06/10/2026, QPG1B84): entra na lista da oficina (complemento) e sai do checklist FO
      if (!ehFo && !p.pneu) {
        var itFo = cp_foParaOficina_(conh, p, aindaFo);
        if (itFo) { out.paraOficina.push({ item: itFo, peca: p }); destino.push(p); return; }
      }
      // 03/11/2026 (Weslley, SWQ0F73: "puxou peças de fornecimento para compra"): o orçamento 279446.1 mudou de versão e três peças
      // da oficina passaram a FORNECIDAS pela SURA; o robô achava que "já tinha" (código na lista da oficina / 🚫) e não mexia —
      // a moldura da porta ficou em cotação esperando autorização. Agora: peça da oficina ou 🚫 que o orçamento traz como FO e
      // que NÃO está no checklist FORNECIMENTO vira item FO (destino) e é anotada em paraFo.
      // Só quando um orçamento ANTERIOR do card trazia a peça como da oficina (mudou de versão) — peça que a diretoria mandou a
      // oficina comprar com o orçamento dizendo FO desde sempre (RHM1J09) não volta para o fornecimento por aqui.
      if (ehFo && !p.pneu && kc.length >= 4 && (conh.oficinaAntes || {})[kc]) {
        var noFo = (conh.foItens || []).some(function (i) { var n = cp_norm_(i.name); return (kc.length >= 4 && n.indexOf(kc) >= 0) || cp_similar_(p.descricao || p.descricaoOrc || '', String(i.name).replace(/^[A-Z0-9][A-Z0-9.\-\/]{3,}\s+/i, '').split(/\s+[-—]\s+/)[0]) > 0; });
        if (!noFo) {
          var achaEm = function (lista) { return (lista || []).filter(function (c) { return !c.pneu && ((kc.length >= 4 && cp_norm_(c.codigo) === kc) || cp_similar_(p.descricao || p.descricaoOrc || '', c.descricao || '') > 0); })[0] || null; };
          var pcOf = achaEm(conh.an.pecas), pcNao = pcOf ? null : achaEm(conh.an.naoComprar);
          var pcX = pcOf || pcNao;
          if (pcX) {
            var kX = cp_norm_(pcX.codigo), comprada = kX.length >= 4 && (conh.textosCompra || []).some(function (t) { return t.indexOf(kX) >= 0; });
            // peça já AUTORIZADA pela diretoria (ainda não comprada) fica na lista — a autorização é decisão dela; o comentário avisa
            var chX = vd_chavePeca_(pcX), autorizada = !comprada && cp_autorizadas_(card, conh).indexOf(chX) >= 0;
            out.paraFo.push({ peca: pcX, chave: chX, orc: p, comprada: comprada, autorizada: autorizada, naoComprar: !!pcNao });
            destino.push(p); return;
          }
        }
      }
      // 27/10/2026 (KPJ9A04): FO cujo código antigo (riscado no orçamento) está no checklist — segue para o checklist, que troca o código e registra
      var kaF = cp_norm_(p.codigoAntigo || '');
      if (ehFo && kaF.length >= 4 && (conh.chaves[kaF] || conh.textos.some(function (t) { return t.indexOf(kaF) >= 0; })) && !(kc.length >= 4 && (conh.chaves[kc] || conh.textos.some(function (t) { return t.indexOf(kc) >= 0; })))) { destino.push(p); return; }
      if (cp_jaTem_(conh, p)) {
        // FO: já está no checklist pelo código. Com código diferente e descrição conhecida, segue para o checklist,
        // que atualiza o item existente (código/descrição) em vez de repetir — vdf_checklistFornecimento_
        if (ehFo && !(kc.length >= 4 && (conh.chaves[kc] || conh.textos.some(function (t) { return t.indexOf(kc) >= 0; })))) { destino.push(p); return; }
        // item FO com o código GRUDADO na descrição ("5Q0919275CGRUSENSOR DE …"): segue para o checklist, que reescreve o item
        // como "CÓDIGO DESCRIÇÃO" (13/10/2026, STG3I57)
        if (ehFo && kc.length >= 6 && cp_itemColado_(card, kc)) { destino.push(p); return; }
        out.jaTinha++; return;
      }
      var m = ehFo ? cp_casaManual_(conh, p, usadas) : null;
      if (m) { out.jaTinha++; out.pareadas.push({ card: cp_nome_(m), orc: cp_nome_(p), fo: true }); return; }
      destino.push(p);
    });
  };
  junta(orc.oficina, out.oficina, false);
  junta(orc.fo, out.fo, true);
  return out;
}

/**
 * Item do checklist FORNECIMENTO que é a mesma peça de `p` — pelo código (mesmo já ✔) ou pela descrição parecida (só não entregue),
 * desde que a peça NÃO esteja na lista da oficina nem marcada 🚫 não comprar (aí o consultor já decidiu). null se não há.
 */
function cp_foParaOficina_(conh, p, aindaFo) {
  var kc = cp_norm_(p.codigo || p.codigoOrc), desc = p.descricao || p.descricaoOrc || '';
  var foItens = (conh.foItens || []).filter(function (i) { var n = cp_norm_(i.name); return !(aindaFo || []).some(function (k) { return n.indexOf(k) >= 0; }); });
  var naLista = (conh.an.pecas || []).concat(conh.an.naoComprar || []).some(function (c) {
    return (kc.length >= 4 && cp_norm_(c.codigo) === kc) || (!c.pneu && cp_similar_(desc, c.descricao) > 0);
  });
  if (naLista) return null;
  var cands = foItens.filter(function (i) { return i.state !== 'complete'; });
  // pelo código vale também item já ✔ (14/10/2026, JDC7H45: a bandeja revertida para a oficina tinha sido marcada no
  // FORNECIMENTO porque usaram uma do estoque); pela descrição, só o que ainda não chegou
  var porCod = kc.length >= 6 ? foItens.filter(function (i) { return cp_norm_(i.name).indexOf(kc) >= 0; })[0] :
    kc.length >= 4 ? cands.filter(function (i) { return cp_norm_(i.name).indexOf(kc) >= 0; })[0] : null;
  if (porCod) return porCod;
  var melhor = null, nota = 0;
  cands.forEach(function (i) {
    var base = String(i.name).replace(/^[A-Z0-9][A-Z0-9.\-\/]{3,}\s+/i, '').split(/\s+[-—]\s+/)[0];
    var n = cp_similar_(desc, base);
    if (n > nota) { nota = n; melhor = i; }
  });
  return melhor;
}

/** Troca o código antigo pelo novo no texto abaixo do marcador (cotações, autorizações, compras), palavra inteira. */
function cp_trocarCodigos_(texto, atualizar) {
  var t = String(texto || '');
  (atualizar || []).forEach(function (u) {
    if (!u.codigo || !u.codigoAntigo || u.codigo === u.codigoAntigo) return;
    t = t.replace(new RegExp('(^|[^A-Z0-9])' + String(u.codigoAntigo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Z0-9])', 'gi'), '$1' + u.codigo);
  });
  return t;
}

/** Aplica `atualizar` (código novo / valor novo) nas linhas de peça do bloco; devolve o bloco. */
function cp_atualizarNoBloco_(bloco, atualizar) {
  if (!atualizar || !atualizar.length) return bloco;
  var linhas = String(bloco || '').split('\n'), lp = vd_linhasPecas_(bloco);
  var alvo = {}; atualizar.forEach(function (u) { alvo[u.chave] = u; });
  var idx = {}; (lp.idx || []).forEach(function (ix, k) { idx[k] = ix; });
  lp.linhas.forEach(function (l, k) {
    var p = vd_analisarPeca_(l, k + 1, {});
    var u = alvo[vd_chavePeca_(p)]; if (!u) return;
    if (u.codigo) p.codigo = u.codigo;
    if (u.valorOrc) p.valorOrc = u.valorOrc;
    var ix = idx[k]; if (ix === undefined) return;
    var num = (linhas[ix].match(/^\s*(\d+)\s*[.)]/) || [])[1];
    linhas[ix] = vd_linhaPeca_(p, num ? +num - 1 : k);
  });
  return linhas.join('\n');
}

/** Chaves das peças da oficina já autorizadas pela diretoria (lidas das autorizações abaixo do marcador); cache em conh. */
function cp_autorizadas_(card, conh) {
  if (!conh._auts) {
    var l = [];
    try { l = vd_autorizacoesDaDescricao_(card.desc || '', (conh.an && conh.an.pecas) || []).map(function (a) { return a.chave; }); } catch (e) {}
    conh._auts = l;
  }
  return conh._auts;
}

/** 03/11/2026: tira do bloco PEÇAS as linhas das peças com as chaves dadas (peça que passou para a seguradora). */
function cp_removerDoBloco_(bloco, chaves) {
  if (!chaves || !chaves.length) return bloco;
  var linhas = String(bloco || '').split('\n'), lp = vd_linhasPecas_(bloco), tirar = {};
  lp.linhas.forEach(function (l, k) {
    var p = vd_analisarPeca_(l, k + 1, {});
    if (chaves.indexOf(vd_chavePeca_(p)) >= 0 && lp.idx[k] !== undefined) tirar[lp.idx[k]] = 1;
  });
  if (!Object.keys(tirar).length) return bloco;
  var out = linhas.filter(function (l, i) { return !tirar[i]; }), n = 0;
  // renumera "1. …", "2. …" das linhas de peça que sobraram
  var ini = -1; for (var i = 0; i < out.length; i++) if (/^\s*PE[ÇC]AS\s*:?\s*$/i.test(vd_limpar_(out[i]))) { ini = i + 1; break; }
  if (ini >= 0) for (var j = ini; j < out.length; j++) { var m = out[j].match(/^(\s*)(\d+)(\s*[.)])(.*)$/); if (!m) { if (out[j].trim() === '') { if (n) break; continue; } continue; } n++; out[j] = m[1] + n + m[3] + m[4]; }
  return out.join('\n');
}

/** Hoje "dd/MM". */
function cp_hoje_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM'); }

/** Linha do bloco com a contagem do checklist FORNECIMENTO COMPLEMENTO. */
function cp_linhaFo_(n) { return '**' + CP.FO + ':** ' + n + ' peça(s) — ver checklist ' + CP.FO; }

/** Quantos itens o checklist tem no card. */
function cp_contarChecklist_(cardId, nome, token) {
  var ls = vd_api_('/cards/' + cardId + '/checklists', { query: { checkItems: 'all', checkItem_fields: 'name' } }, token);
  var n = 0;
  ls.forEach(function (k) { if (String(k.name || '').trim().toUpperCase() === nome) n += (k.checkItems || []).length; });
  return n;
}

/**
 * Coloca as peças novas da oficina e a linha do FO complementar no bloco do consultor.
 * Peças novas entram depois da última peça da seguradora (antes das particulares) e a lista é renumerada.
 */
function cp_inserirNoBloco_(bloco, novas, nFo) {
  var linhas = String(bloco || '').split('\n');
  var ini = -1;
  for (var i = 0; i < linhas.length; i++) if (/^\s*PE[ÇC]AS\s*:?\s*$/i.test(vd_limpar_(linhas[i]))) { ini = i; break; }
  var data = cp_hoje_();
  var novasTxt = novas.map(function (p) {
    var q = { pneu: !!p.pneu, codigo: String(p.codigo || '').replace(/\s+/g, '').toUpperCase(), descricao: String(p.descricao || '').toUpperCase(), tipos: p.tipos || [],
      medida: p.medida || '', categoria: p.categoria || '', marca: p.marca || '', qtd: p.qtd || '', complemento: true, compData: p.compData || data, valorOrc: p.valorOrc || '', obs: p.obs || '' };
    return vd_linhaPeca_(q, 0).replace(/^\d+\.\s*/, '');
  });
  var idxPecas = [], semOf = -1, fim = -1;
  if (ini >= 0) {
    for (var j = ini + 1; j < linhas.length; j++) {
      var l = vd_limpar_(linhas[j]).trim();
      if (!l) { if (idxPecas.length || semOf >= 0) break; continue; }
      if (/^(OBS|OBSERVA[ÇC][ÃA]O|PEDIDO ENVIADO|↳|FORNECIMENTO|FO\b|DADOS DO CARRO|-{3,}|={3,})/i.test(l)) break;
      if (/^NENHUMA PE[ÇC]A/i.test(l)) { semOf = j; break; }
      idxPecas.push(j);
    }
  }
  if (novasTxt.length) {
    if (ini < 0) {
      linhas.push('', '**PEÇAS:**');
      novasTxt.forEach(function (t) { linhas.push(t); });
      ini = linhas.length - novasTxt.length - 1;
      idxPecas = novasTxt.map(function (t, k) { return ini + 1 + k; });
    } else if (semOf >= 0) {
      linhas.splice.apply(linhas, [semOf, 1].concat(novasTxt));
      idxPecas = novasTxt.map(function (t, k) { return semOf + k; });
    } else {
      // depois da última peça que não é particular
      var primeiro = idxPecas.length ? idxPecas[0] : ini + 1;
      var depois = primeiro - 1;
      idxPecas.forEach(function (ix) { if (!vd_analisarPeca_(vd_limpar_(linhas[ix]).replace(/^\s*(?:\d+\s*[.)\-]|[-•*])\s*/, ''), 1).particular) depois = ix; });
      linhas.splice.apply(linhas, [depois + 1, 0].concat(novasTxt));
      var total = idxPecas.length + novasTxt.length;
      idxPecas = []; for (var t = 0; t < total; t++) idxPecas.push(primeiro + t);
    }
    idxPecas.forEach(function (ix, k) { linhas[ix] = (k + 1) + '. ' + linhas[ix].replace(/^\s*(?:\d+\s*[.)\-]|[-•*])\s*/, ''); });
  }
  if (nFo) {
    var achou = false;
    for (var a = 0; a < linhas.length; a++) {
      if (/^FORNECIMENTO COMPLEMENTO/i.test(vd_limpar_(linhas[a]).trim())) { linhas[a] = cp_linhaFo_(nFo); achou = true; break; }
    }
    if (!achou) {
      var pos = -1;
      for (var b = 0; b < linhas.length; b++) if (/^FORNECIMENTO \(SEGURADORA\)/i.test(vd_limpar_(linhas[b]).trim())) pos = b;
      if (pos < 0) {
        // logo depois da lista de peças
        pos = ini;
        for (var c2 = ini + 1; ini >= 0 && c2 < linhas.length; c2++) { var lc = vd_limpar_(linhas[c2]).trim(); if (!lc) break; pos = c2; }
        if (pos < 0) pos = linhas.length - 1;
        linhas.splice(pos + 1, 0, '', cp_linhaFo_(nFo));
      } else {
        linhas.splice(pos + 1, 0, cp_linhaFo_(nFo));
      }
    }
  }
  return linhas.join('\n');
}

/* 23/12/2026 (AVP1C05, Weslley: "pode") — o laudo HDI 6.0 trouxe o KIT HOMOCINETICA como peça nova, mas a homocinética já tinha sido
 * comprada e recebida no card de RETORNO da mesma placa: quase foi comprada duas vezes. A peça nova do complemento é comparada com
 * as COMPRAS dos outros cards abertos da placa. É só aviso (comentário + "OBS" na linha da peça, que o comprador e quem autoriza
 * veem): a peça entra do mesmo jeito, quem decide é a equipe. */
function cp_itemCompra_(nome) {
  var m = rc_marcas_(nome), partes = String(m.base || nome || '').split(/\s+-\s+/).map(function (x) { return x.trim(); }).filter(String), valor = '';
  if (partes.length > 1 && /^R\$/i.test(partes[partes.length - 1])) valor = partes.pop();
  var forn = '';
  if (partes.length > 1) forn = mg_ehFornecedor_(partes[0]) && !mg_ehFornecedor_(partes[partes.length - 1]) ? partes.shift() : partes.pop();
  var txt = partes.join(' - ').replace(/[\[\]]/g, ' ').replace(/\s+/g, ' ').trim(), mc = txt.match(/^(\S*\d\S*)\s+(.+)$/);
  var cod = mc && mc[1].length >= 4 ? mc[1] : '';
  return { codigo: cod, descricao: cod ? mc[2] : txt, nome: txt, fornecedor: forn, valor: valor };
}
/** Parecida o bastante para AVISAR (mais solta que cp_similar_, que decide sozinha): também vale a descrição curta contida na outra,
 *  com a mesma peça-base e o mesmo lado escrito nas duas — "HOMOCINETICA DIREITA" x "KIT HOMOCINETICA LADO RODA DIREITA COM REFAT". */
function cp_talvezMesma_(a, b) {
  if (cp_similar_(a, b) > 0) return true;
  var pa = cp_palavras_(a), pb = cp_palavras_(b), xa = cp_posicoes_(pa), xb = cp_posicoes_(pb);
  var lado = function (w) { return w !== 'LADO'; }, fa = cp_fortes_(pa).filter(lado), fb = cp_fortes_(pb).filter(lado);
  if (!fa.length || !fb.length || fa[0] !== fb[0] || cp_farolAux_(pa) !== cp_farolAux_(pb)) return false;
  if (!xa[1] || xa[1] !== xb[1] || [2, 3].some(function (e) { return xa[e] && xb[e] && xa[e] !== xb[e]; })) return false;
  var menor = fa.length <= fb.length ? fa : fb, maior = menor === fa ? fb : fa;
  return menor.every(function (w) { return maior.indexOf(w) >= 0; });
}
/** Marca em cada peça nova (`jaEm`, `obs`) a compra parecida achada em outro card aberto da placa. Falha de leitura não segura o complemento. */
function cp_compradasEmOutroCard_(card, pecas, board) {
  try {
    var novas = (pecas || []).filter(function (p) { return p && !p.pneu && !p.naoComprar; });
    var placa = vd_placaDoTexto_(card.name || '');
    if (!novas.length || !placa || !board) return;
    var outros = (vd_api_('/boards/' + board + '/cards', { cru: true, query: { fields: 'name,shortLink,shortUrl' } }) || []).filter(function (c) {
      return c.id !== card.id && c.shortLink !== card.shortLink && !vdf_cardProtegido_(c.name) && vd_mesmaPlaca_(vd_placaDoTexto_(c.name || '') || '', placa);
    });
    outros.slice(0, 5).forEach(function (c) {
      (vd_api_('/cards/' + c.id + '/checklists', { query: { checkItem_fields: 'name,state' } }) || []).forEach(function (k) {
        if (!/^(PAGAS|COMPLEMENTO|COMPRAD)/.test(vd_semAcento_(String(k.name || '').trim()))) return;
        (k.checkItems || []).forEach(function (i) {
          if (/↩/.test(i.name)) return;   // devolvida: não conta como compra
          var it = cp_itemCompra_(i.name), ki = cp_norm_(it.codigo);
          novas.forEach(function (p) {
            if (p.jaEm) return;
            var kp = cp_norm_(p.codigo || p.codigoOrc);
            var mesmoCod = kp.length >= 6 && !/^0+\d?$/.test(kp) && kp === ki;   // código curto (KIT1, 2525) é inventado: só vale a descrição
            if (!mesmoCod && !cp_talvezMesma_(p.descricao || p.descricaoOrc || '', it.descricao)) return;
            p.jaEm = { card: c.name, url: c.shortUrl, item: it.nome, fornecedor: it.fornecedor, valor: it.valor, recebida: i.state === 'complete' };
            var aviso = 'CONFERIR: já comprada no card ' + String(c.name).slice(0, 50) + (it.fornecedor ? ' (' + it.fornecedor + (it.valor ? ' ' + it.valor : '') + ')' : '');
            p.obs = p.obs ? p.obs + ' · ' + aviso : aviso;
          });
        });
      });
    });
  } catch (e) { console.log('compra em outro card: ' + e); }
}

/** Nome curto da peça para comentário. */
function cp_nome_(p) {
  return p.pneu ? 'PNEU ' + String(p.medida || '').replace(/\s+/g, '') + (p.marca ? ' ' + p.marca : '')
    : ((String(p.codigo || p.codigoOrc || '').replace(/\s+/g, '') + ' ').trim() + ' ' + String(p.descricao || p.descricaoOrc || '')).trim() + (p.qtd && +p.qtd > 1 ? ' (x' + p.qtd + ')' : '');
}

/** Texto do comentário do complemento. */
function cp_textoComentario_(quem, origem, anexo, novas, foNovas, jaTinha, urlTipos, pareadas, atualizadas, paraOficina, paraFo) {
  // 29/12/2026 (TBR8I78): pneu não tem tipo — o aviso dele é a marca
  var semTipo = novas.some(function (p) { return !p.pneu && !(p.tipos || []).length; }), pneusConf = novas.filter(vd_pneuDoOrc_);
  var t = '📄 **ORÇAMENTO COMPLEMENTAR**' + (origem ? ' (' + origem + ')' : '') + (quem ? ' — ' + quem : ' — robô') + (jaTinha ? ' · ' + jaTinha + ' já estavam no card' : '');
  if (novas.length) t += '\n➕ **Oficina:** ' + novas.map(cp_nome_).join('; ') + (semTipo ? ' — _marcar o tipo_' : '');
  pneusConf.forEach(function (p) { t += '\n🛞 **Confirmar o pneu ' + String(p.medida || '').replace(/\s+/g, '') + ':** o orçamento traz ' + vd_pneuDoOrc_(p) + ' — conferir marca e modelo e escrever a marca no pedido'; });
  novas.forEach(function (p) {   // 23/12/2026 (AVP1C05)
    if (p.jaEm) t += '\n⚠️ **Já comprada em outro card da placa:** ' + cp_nome_(p) + ' = ' + p.jaEm.item + (p.jaEm.fornecedor ? ' — ' + p.jaEm.fornecedor : '') + (p.jaEm.valor ? ' ' + p.jaEm.valor : '') +
      (p.jaEm.recebida ? ', recebida' : '') + ' · [' + p.jaEm.card + '](' + p.jaEm.url + '). Conferir: se for a mesma peça, marcar 🚫 não comprar no ✏️ EDITAR/INCLUIR PEÇA';
  });
  if (foNovas.length) t += '\n📦 **FO (' + CP.FO + '):** ' + foNovas.map(cp_nome_).join('; ');
  // peça pedida antes (marcada ➕ COMPLEMENTO à mão) que o PDF confirmou: não entra de novo
  (pareadas || []).forEach(function (x) {
    t += '\n🔁 **Já pedida:** ' + x.card + ' = ' + x.orc + ' no complementar' + (x.fo ? ' — ⚠️ a seguradora vai FORNECER esta peça (no card está como peça da oficina): conferir' : '') + ' — não repetida';
  });
  (paraOficina || []).forEach(function (x) {
    t += '\n🔁 **Passou para a oficina:** ' + cp_nome_(x.peca) + ' — era fornecida pela seguradora (' + String(x.item.name).split(/\s+[-—]\s+/)[0] + '), saiu do checklist ' + (x.item.lista || 'FORNECIMENTO') + ' · verificar compra do item';
  });
  if ((paraOficina || []).length) t += '\n⚠️ Se a seguradora entregar a peça revertida: **recusar na entrega** (ou devolver) e registrar na aba 📦 Recebimento.';
  (paraFo || []).forEach(function (x) {
    t += '\n🔁 **Passou para a seguradora:** ' + cp_nome_(x.peca) + ' — o orçamento novo traz como fornecida (item no FORNECIMENTO)' +
      (x.comprada ? ' · ⚠️ já comprada pela oficina — devolução a abrir' : x.autorizada ? ' · ⚠️ já autorizada pela diretoria — fica na lista; diretoria decide se tira do pedido' : x.naoComprar ? ' · estava como 🚫 não comprar' : ' · saiu da lista da oficina') + ' · verificar prazo do item';
  });
  (atualizadas || []).forEach(function (u) {
    t += '\n🔄 **Atualizada:** ' + (u.codigoAntigo || u.chave) + (u.codigo ? ' → código ' + u.codigo : '') + (u.valorOrc ? ' · orç. ' + u.valorOrc : '');
  });
  if (urlTipos && (semTipo || pneusConf.length)) t += '\n✏️ ' + urlTipos;
  return t;
}

/* ---------- caminho 1: formulário ---------- */

/** Formulário: compara um orçamento lido com o card. o = {oficina, fo}, idAnexo = anexo lido (se já está no card). */
function vdf_compararComplemento(token, shortLink, o, idAnexo) {
  vdf_usuario_(token);
  // 24/12/2026: sem o pedido completo (TRAVA fora do ar) toda peça parecia nova — recusa com aviso, como o resto do formulário
  var card = vdf_comCompleta_(vd_api_('/cards/' + shortLink, { query: { fields: 'name,desc,idBoard', checklists: 'all', checkItem_fields: 'name', attachments: 'true', attachment_fields: 'name,date,mimeType' } }));
  // 13/10/2026 (UIC5G94): orçamento ANTIGO do card (há outro orçamento/laudo anexado DEPOIS dele) foi substituído pelo
  // mais novo — reler não traz peça nova (o de 11/09 tinha tudo pela oficina; o laudo 2.1 passou tudo para a HDI)
  if (idAnexo) {
    var axA = (card.attachments || []).filter(function (x) { return x.id === idAnexo; })[0];
    var ehDoc = function (x) { var n = String(x.name || ''); return (/pdf/i.test(x.mimeType || '') || /\.pdf$/i.test(n)) && !ax_ehNota_(n) && !/^🚚 |^📸 |^🧾 /.test(n); };
    if (axA && (card.attachments || []).some(function (x) { return x.id !== axA.id && ehDoc(x) && String(x.date || '') > String(axA.date || ''); })) {
      return { oficina: [], fo: [], jaTinha: ((o && o.oficina) || []).length + ((o && o.fo) || []).length, pareadas: [], atualizar: [], paraOficina: [], jaProcessado: true, antigo: true };
    }
  }
  // 13/10/2026 (BDK2J49): "ler de novo" um orçamento que JÁ está no card e já foi processado não é complemento novo — as
  // peças dele contam como conhecidas (compradas no fluxo antigo, tiradas de propósito etc.). Só anexo novo é comparado sem ele.
  var excluir = idAnexo || '';
  if (excluir) {
    try {
      var axE = (card.attachments || []).filter(function (x) { return x.id === excluir; })[0];
      if ((axE && /^📄 ORÇ\+? · /.test(String(axE.name || ''))) ||
          JSON.parse(PropertiesService.getScriptProperties().getProperty('CP_VISTOS') || '[]').indexOf(excluir) >= 0) excluir = '';   // já processado
    } catch (e) {}
  }
  if (idAnexo && !excluir) {   // orçamento já processado: nada da OFICINA entra de novo (o cache pode não guardar orçamento grande)
    // ...mas peça FORNECIDA pela seguradora que não está em nenhum checklist entra (não gera compra; 13/10/2026, UIC5G94:
    // VENTOINHA do laudo 2.1 ficou de fora do card e reler o laudo não a trazia)
    var foFalta = [], paraFoRe = [];
    try { var cmpFo = cp_comparar_(card, { oficina: [], fo: (o && o.fo) || [] }, idAnexo); foFalta = cmpFo.fo || []; paraFoRe = cmpFo.paraFo || []; } catch (e) {}
    // aqui só entra peça que FALTA: código diferente de uma peça que já está no checklist (ex.: HDI "1988 FAROL DIREITO" x
    // "5U7941006C FAROL DIREITO") não troca o código bom do item
    var itensFo = [];
    (card.checklists || []).forEach(function (k) { if (/FORNECIMENTO/i.test(k.name || '')) (k.checkItems || []).forEach(function (i) { itensFo.push(String(i.name || '')); }); });
    foFalta = foFalta.filter(function (p) {
      var kcF = cp_norm_(p.codigo || p.codigoOrc); if (kcF.length >= 6 && cp_itemColado_(card, kcF)) return true;
      // 27/10/2026 (KPJ9A04): o orçamento diz explicitamente qual era o código antigo (riscado) — item com esse código recebe o novo
      var kaF = cp_norm_(p.codigoAntigo || ''); if (kaF.length >= 4 && itensFo.some(function (n) { return cp_norm_(n).indexOf(kaF) >= 0; })) return true;
      return !itensFo.some(function (n) { return cp_similar_(p.descricao || '', n.replace(/^\S*\d\S*\s+/, '').replace(/\s+-\s+[^-]+$/, '')) > 0; });
    });
    // ...e peça que ERA fornecida (está no checklist FORNECIMENTO) e o orçamento traz como da OFICINA (revertida pela
    // seguradora) entra, casando só pelo CÓDIGO (14/10/2026, JDC7H45: bandeja revertida para a oficina; o card encerrou)
    var revert = [], cmpOf = null;
    try { cmpOf = cp_comparar_(card, { oficina: (o && o.oficina) || [], fo: [] }, idAnexo); } catch (e) {}
    try {
      revert = ((cmpOf && cmpOf.paraOficina) || []).filter(function (x) {
        var kcR = cp_norm_(x.peca.codigo || x.peca.codigoOrc);
        return kcR.length >= 6 && cp_norm_(x.item.name).indexOf(kcR) >= 0;
      });
    } catch (e) {}
    // 22/10/2026 (Weslley, AYT6699: "leio um orçamento que o orçamentista já tinha lançado manualmente e o sistema não atualiza o
    // código"): reler o orçamento já processado também atualiza código/valor da peça que o card já tem (casada pelo código ou pela
    // descrição) — nada da oficina entra de novo; a mudança só vale quando quem editou clicar em Enviar
    // 05/11/2026 (Weslley, DPJ2D42: "importei de novo e não veio as peças que faltaram"): peça 🚫 "cliente fornece" que o leitor
    // novo passou a trazer e que o card não tem entra mesmo em orçamento já processado — não gera cotação, só registro
    var clienteNovas = ((cmpOf && cmpOf.oficina) || []).filter(function (p) { return p && p.naoComprar && !p.pneu; });
    var ofSaida = revert.map(function (x) { return x.peca; }).concat(clienteNovas);
    return { oficina: ofSaida, fo: foFalta, jaTinha: ((o && o.oficina) || []).length + ((o && o.fo) || []).length - foFalta.length - ofSaida.length, pareadas: [],
      atualizar: (cmpOf && cmpOf.atualizar) || [], casadas: (cmpOf && cmpOf.casadas) || [],
      paraOficina: revert.map(function (x) { return { itemId: x.item.id, nome: x.item.name, lista: x.item.lista || '', peca: cp_nome_(x.peca) }; }),
      paraFo: cp_paraFoSaida_(paraFoRe.filter(function (x) { return foFalta.indexOf(x.orc) >= 0; })), jaProcessado: true };
  }
  var r = cp_comparar_(card, { oficina: (o && o.oficina) || [], fo: (o && o.fo) || [] }, excluir);
  cp_compradasEmOutroCard_(card, r.oficina, card.idBoard);
  return { oficina: r.oficina, fo: r.fo, jaTinha: r.jaTinha, pareadas: r.pareadas, atualizar: r.atualizar || [], casadas: r.casadas || [], paraOficina: (r.paraOficina || []).map(function (x) { return { itemId: x.item.id, nome: x.item.name, lista: x.item.lista || '', peca: cp_nome_(x.peca) }; }),
    paraFo: cp_paraFoSaida_(r.paraFo) };
}

/** 03/11/2026 (SWQ0F73): `paraFo` de cp_comparar_ no formato que o formulário usa — {chave, codigo, peca, comprada, naoComprar}.
 *  O formulário tira da tela a peça não comprada (ela virou item FO) e, no Enviar, manda de volta para o comentário. */
function cp_paraFoSaida_(lista) {
  return (lista || []).map(function (x) { return { chave: x.chave, codigo: String(x.peca.codigo || '').replace(/\s+/g, ''), peca: cp_nome_(x.peca), comprada: !!x.comprada, autorizada: !!x.autorizada, naoComprar: !!x.naoComprar }; });
}

/** Algum item de FORNECIMENTO do card tem esse código colado na descrição (código seguido direto de letra)? */
function cp_itemColado_(card, kc) {
  return (card.checklists || []).some(function (k) {
    return /FORNECIMENTO/i.test(k.name || '') && (k.checkItems || []).some(function (i) {
      var n = vd_semAcento_(String(i.name || '')).toUpperCase();
      return n.indexOf(kc) === 0 && /^[A-Z]{3}/.test(n.slice(kc.length));
    });
  });
}

/** Anexo que não deu para tratar agora: o ciclo do complemento tenta de novo (até CP.TENTATIVAS vezes). */
function cp_tentarDepois_(idCard, idAnexo, nome) {
  sg_secao_('CP_RETRY', function () {
    var props = PropertiesService.getScriptProperties(), l = []; try { l = JSON.parse(props.getProperty('CP_RETRY') || '[]'); } catch (e) {}
    if (!l.some(function (x) { return x.a === idAnexo; })) l.push({ c: idCard, a: idAnexo, nome: nome || '', n: 1 });
    props.setProperty('CP_RETRY', JSON.stringify(l.slice(-20)));
  });
}
/** Anexos que o formulário subiu num complemento: o robô não precisa ler de novo. */
function cp_marcarVistos_(ids) {
  if (!ids || !ids.length) return;
  sg_secao_('CP_VISTOS', function () {   // ler-modificar-gravar protegido (10/10/2026)
    var props = PropertiesService.getScriptProperties();
    var l = []; try { l = JSON.parse(props.getProperty('CP_VISTOS') || '[]'); } catch (e) {}
    ids.forEach(function (id) { if (l.indexOf(id) < 0) l.push(id); });
    props.setProperty('CP_VISTOS', JSON.stringify(l.slice(-CP.MAX_VISTOS)));
  });
}

/* ---------- caminho 2: robô (orçamento anexado direto no card) ---------- */

function cp_ligado_() { return vd_prop_('CP_LIGADO', 'SIM') !== 'NAO'; }

/** Data de criação do card (pelo id do Trello). */
function cp_criadoEm_(id) { return parseInt(String(id).slice(0, 8), 16) * 1000; }

function cp_executar_() {
  if (!vd_ligado_() || vd_modo_() !== 'ATIVO' || !cp_ligado_()) return 0;
  var props = PropertiesService.getScriptProperties();
  // histórico do quadro: só os anexos novos desde a última rodada (antes baixava os anexos de todos os cards)
  var desde = vd_marca_('CP_ACT');
  if (!desde) {
    var antigo = +(vd_marca_('CP_DESDE') || 0);   // marcador antigo (ms) continua valendo na troca
    desde = new Date(antigo || Date.now()).toISOString();
    vd_marcaSet_('CP_ACT', desde);
    if (!antigo) return 0;
  }
  var vistos = []; try { vistos = JSON.parse(props.getProperty('CP_VISTOS') || '[]'); } catch (e) {}
  var prazo = vd_prazo_(60 * 1000);   // não passa do fim do ciclo (10/10/2026)
  var ctx = vd_contexto_();
  // anexos cuja leitura falhou (OCR do Google fora do ar na hora): tenta de novo nos ciclos seguintes, até 3 vezes (07/10/2026)
  var retry = []; try { retry = JSON.parse(props.getProperty('CP_RETRY') || '[]'); } catch (e) {}
  var retryNovo = [], n = 0, mudou = false;
  retry.forEach(function (x) {
    if (Date.now() > prazo) { retryNovo.push(x); return; }
    var a; try { a = vd_api_('/cards/' + x.c + '/attachments/' + x.a, { cru: true, query: { fields: 'name,mimeType,isUpload,bytes,url,date' } }); } catch (e) {
      if (!/^Error: Trello 404\b/.test(String(e)) && x.n < CP.TENTATIVAS) retryNovo.push({ c: x.c, a: x.a, nome: x.nome, n: x.n + 1 });   // 404: o anexo saiu do card
      return;
    }
    var res = false; try { res = cp_doAnexo_({ id: x.c, name: x.nome || '' }, a, ctx); } catch (e) { res = 'erro'; console.log('complemento (retry) ' + x.nome + ': ' + e); }
    if (res === 'erro' && x.n < CP.TENTATIVAS) retryNovo.push({ c: x.c, a: x.a, nome: x.nome, n: x.n + 1 });
    else if (res === true) n++;
  });
  if (retry.length !== retryNovo.length || retry.length) props.setProperty('CP_RETRY', JSON.stringify(retryNovo.slice(-20)));
  var acts = vd_acoesQuadro_(ctx.board, { filter: 'addAttachmentToCard', since: desde, limit: 100, fields: 'data,date', memberCreator: 'true', memberCreator_fields: 'username' });
  if (!acts.length) return n;
  acts.reverse();   // mais antigo primeiro
  var ultima = desde;
  for (var k = 0; k < acts.length; k++) {
    if (Date.now() > prazo) break;
    var ac = acts[k], d = ac.data || {}, c = d.card || {}, at = d.attachment || {};
    ultima = new Date(new Date(ac.date).getTime() + 1).toISOString();
    if (!c.id || !at.id || vistos.indexOf(at.id) >= 0) continue;
    if (vdf_cardProtegido_(c.name || '') || /^\s*AVISO\b/i.test(c.name || '') || /NOVO PEDIDO DE PE[ÇC]A/i.test(c.name || '')) continue;
    if (vd_legado_(c.id)) continue;
    var a;
    try { a = vd_api_('/cards/' + c.id + '/attachments/' + at.id, { cru: true, query: { fields: 'name,mimeType,isUpload,bytes,url,date' } }); } catch (e) { continue; }
    // mesmo arquivo subido de novo à mão (conteúdo igual, conferido por hash): apaga o repetido e comenta (06/10/2026)
    if (a.isUpload && ax_removerRepetido_(c.id, a, ac.memberCreator ? ac.memberCreator.username : '')) { vistos.push(a.id); mudou = true; continue; }
    if (ax_semLeituraRobo_(a.name)) { vistos.push(a.id); mudou = true; continue; }   // nota/foto/comprovante já batizado pelo sistema: não é orçamento
    if (!vd_anexoLegivel_(a)) continue;
    if (new Date(a.date).getTime() - cp_criadoEm_(c.id) <= CP.ESPERA_CRIACAO_MS) continue;   // orçamento original do card
    vistos.push(a.id); mudou = true;
    var res2 = 'erro';   // 24/12/2026: erro no meio (Trello 429, planilha fora) também volta para a fila — antes só ia para o log
    try { res2 = cp_doAnexo_(c, a, ctx); } catch (e) { console.log('complemento ' + c.name + ': ' + e); }
    if (res2 === true) n++;
    else if (res2 === 'erro') { retryNovo.push({ c: c.id, a: a.id, nome: c.name || '', n: 1 }); props.setProperty('CP_RETRY', JSON.stringify(retryNovo.slice(-20))); }
  }
  vd_marcaSet_('CP_ACT', ultima);
  if (mudou) props.setProperty('CP_VISTOS', JSON.stringify(vistos.slice(-CP.MAX_VISTOS)));
  return n;
}

/** Lê UM anexo novo; se for orçamento da mesma placa com peças novas, aplica o complemento.
 *  Devolve true (complemento aplicado), false (nada a fazer) ou 'erro' (não conseguiu ler — tentar de novo depois). */
function cp_doAnexo_(c, a, ctx) {
  var r = vd_lerAnexoTrello_(a, { orcCompleto: true });
  if (!r || r.erro) return 'erro';   // 24/12/2026: null = o Trello não entregou o arquivo — também tenta de novo (antes o complemento sumia calado)
  var card = vd_api_('/cards/' + c.id, { query: { fields: 'name,desc,idList,shortLink,shortUrl,labels', checklists: 'all', checkItem_fields: 'name', attachments: 'true', attachment_fields: 'name' } });
  if (vd_ehVitrineSemCompleta_(card.desc)) return 'erro';   // 24/12/2026: a TRAVA falhou — sem o pedido completo não compara; tenta de novo
  var an = vd_analisar_(card.desc || '', card.name);
  var lp = vd_linhasPecas_(an.div.bloco);
  // nome padronizado para o anexo subido à mão (05/10/2026): orçamento (complementar se o card já tem peças) ou Status do Pedido
  ax_batizarLido_(card, a, r, !!(lp.linhas.length || (card.attachments || []).some(function (x) { return String(x.name || '').indexOf(AX.ORC + AX.SEP) === 0; })));
  var placa = an.dados.placa;
  // 10/10/2026 (revisão): leitura que não serve não fica mais em silêncio — PDF em card que espera orçamento e não foi
  // reconhecido, ou orçamento de OUTRA placa, ganham um comentário (uma vez por anexo; o anexo é marcado visto)
  var listaNome = ''; try { listaNome = vd_nomeColuna_(vdf_nomeLista_(ctx, card.idList)); } catch (e) {}
  if (!r.orcamento) {
    // laudo HDI ainda sem peças ("Peças em processo de cotação"): não é erro de leitura — a HDI ainda não fechou as peças (11/10/2026, BXZ4J84)
    if (r.doc === 'LAUDO_HDI') {
      if (/FALTA DADOS/i.test(listaNome)) { try { vd_comentar_(card, '📄 «' + a.name + '» é o laudo da HDI, mas as peças ainda estão em cotação na HDI (o laudo não lista peças). Quando a HDI fechar as peças, anexar o laudo novo.'); } catch (e) {} }
      return false;
    }
    if (!r.doc && /pdf/i.test(a.mimeType || '') && /FALTA DADOS/i.test(listaNome)) {   // Status do Pedido / Peças HDI são anexos legítimos (r.doc)
      try { vd_comentar_(card, '📄 Li o anexo «' + a.name + '» mas não reconheci um orçamento de seguradora (Cilia, HDI ou Websoma/Porto)' + (r.doc ? ' — parece ' + (r.docNome || 'outro documento') : '') + '. Se for o orçamento, anexe o PDF original do sistema da seguradora (ou um print legível da lista de peças).'); } catch (e) {}
    }
    return false;
  }
  if (!lp.linhas.length && !lp.semOficina) return false;   // card sem lista: a importação normal cuida
  if (!placa || !(r.placas || []).some(function (p) { return vd_mesmaPlaca_(p, placa); })) {
    if (placa && (r.placas || []).length) { try { vd_comentar_(card, '📄 O anexo «' + a.name + '» é um orçamento (' + r.orcamento + ') da placa **' + r.placas.join(' / ') + '**, não deste card (' + placa + ') — não importei. Se for outro carro, anexe no card certo.'); } catch (e) {} }
    return false;
  }
  // 11/10/2026 (Weslley, "corrigir tudo"): dois casos em que o PDF anexado NÃO é complemento e o robô não importa —
  //  1) PDF do Cilia em sinistro HDI: o Cilia traz tudo como peça da oficina; o que a HDI fornece (FO) e o que a oficina compra
  //     quem diz é o laudo HDI (BXZ4J84/SDX5I55: FO virou "peça nova" e saiu do checklist FORNECIMENTO);
  //  2) card de RETORNO: o orçamento traz as peças do sinistro todo, já compradas no card original (BBV0H58/BAT9F19).
  var segCard = vd_semAcento_(((an.dados && an.dados.seguradora) || '') + ' ' + (card.name || ''));
  if (r.orcamento === 'CILIA' && /\bHDI\b/.test(segCard)) {
    try { vd_comentar_(card, '📄 «' + a.name + '» é o orçamento do **Cilia**; neste sinistro **HDI** quem diz o que a HDI fornece (FO) e o que a oficina compra é o laudo da HDI — não importei. Para complemento, anexe o PDF do laudo HDI.'); } catch (e) {}
    return false;
  }
  if (/\bRETORNO\b/.test(segCard)) {
    try { vd_comentar_(card, '📄 Card de **RETORNO**: o orçamento «' + a.name + '» traz as peças do sinistro todo (as do card original já foram compradas) — não importei. Peça nova do retorno entra pelo ✏️ EDITAR/INCLUIR PEÇA.'); } catch (e) {}
    return false;
  }
  var orc = r.orcFull || (r.orc ? { oficina: vd_orcExpandir_(r.orc.o), fo: vd_orcExpandir_(r.orc.f) } : null);
  if (!orc) return false;
  orc = vd_orcCss_(orc, card.name);   // CSS (Zacarias): tudo é FO (08/10/2026)
  var cmp = cp_comparar_(card, orc, a.id);
  if (!cmp.oficina.length && !cmp.fo.length && !(cmp.atualizar || []).length) return false;
  cp_compradasEmOutroCard_(card, cmp.oficina, ctx && ctx.board);
  cp_aplicar_(card, cmp, { origem: r.orcamento, anexo: a.name, quem: 'robô', token: null, ctx: ctx });
  return true;
}

/** 27/10/2026 (Weslley, KPJ9A04: "consegue dar uma passada em todos os cards e já ajeitar isso?") — diretoria.
 *  Relê o orçamento Cilia mais novo do card (leitor v6: código antigo riscado + novo) e, para cada peça cujo código
 *  antigo ainda está no card (item FO ou peça da oficina), troca pelo novo e registra — só o que é troca de código, nada mais.
 *  p = {shortLink, aplicar:true|false}. Devolve {trocas:[{onde, desc, antigo, novo}], anexo, aplicado}. */
function vdf_varrerTrocasCodigo(token, p) {
  var me = vdf_usuario_(token);
  if (!vdf_ehAutorizador_(me)) return { ok: false, faltas: ['Só a diretoria.'] };
  p = vdf_entrada_(p);
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,desc,idList,shortLink,shortUrl,idBoard,labels', checklists: 'all', checkItem_fields: 'name,state,due', attachments: 'true', attachment_fields: 'name,fileName,mimeType,isUpload,bytes,url,date' } });
  if (vdf_cardProtegido_(card.name)) return { ok: true, trocas: [], anexo: '', aplicado: false };
  var cilia = (card.attachments || []).filter(function (a) { return /CILIA/i.test(a.name || '') && /^📄 OR[ÇC]\+? · /.test(a.name || '') && vd_anexoLegivel_(a); })
    .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
  if (!cilia.length) return { ok: true, trocas: [], anexo: '', aplicado: false };
  var a = cilia[0], r = null;
  try { r = vd_lerAnexoTrello_(a, { orcCompleto: true }); } catch (e) { return { ok: false, faltas: ['não li o anexo: ' + e] }; }
  var orc = r && (r.orcFull || (r.orc ? { oficina: vd_orcExpandir_(r.orc.o), fo: vd_orcExpandir_(r.orc.f) } : null));
  if (!orc) return { ok: true, trocas: [], anexo: a.name, aplicado: false, semLeitura: true };
  var an = vd_analisar_(card.desc, card.name);
  var itensFo = []; (card.checklists || []).forEach(function (k) { if (/FORNECIMENTO/i.test(k.name || '')) (k.checkItems || []).forEach(function (i) { itensFo.push(vd_semAcento_(i.name)); }); });
  var trocas = [], foAplicar = [], atualizar = [];
  (orc.fo || []).forEach(function (x) {
    var ka = String(x.codigoAntigo || '').replace(/\s+/g, ''), kn = String(x.codigo || '').replace(/\s+/g, '');
    if (!ka || !kn || ka === kn) return;
    if (itensFo.some(function (n) { return vd_casaItem_(n, vd_semAcento_(ka)); }) && !itensFo.some(function (n) { return vd_casaItem_(n, vd_semAcento_(kn)); })) {
      trocas.push({ onde: 'FORNECIMENTO', desc: x.descricao, antigo: ka, novo: kn }); foAplicar.push(x);
    }
  });
  (orc.oficina || []).forEach(function (x) {
    var ka = String(x.codigoAntigo || '').replace(/\s+/g, ''), kn = String(x.codigo || '').replace(/\s+/g, '');
    if (!ka || !kn || ka === kn) return;
    var pc = (an.pecas || []).filter(function (c) { return cp_norm_(c.codigo) === cp_norm_(ka); })[0];
    if (pc && !(an.pecas || []).some(function (c) { return cp_norm_(c.codigo) === cp_norm_(kn); })) {
      trocas.push({ onde: 'oficina', desc: x.descricao, antigo: ka, novo: kn }); atualizar.push({ chave: vd_chavePeca_(pc), codigoAntigo: pc.codigo || '', codigo: kn, descricao: String(x.descricao || '').toUpperCase() });
    }
  });
  if (!trocas.length || !p.aplicar) return { ok: true, trocas: trocas, anexo: a.name, aplicado: false };
  var ctx = vd_contexto_();
  if (foAplicar.length) {
    vdf_checklistFornecimento_(card.id, foAplicar, null, 'FORNECIMENTO');
    try { vdf_registrarTrocasFo_(card, null, 'orçamento CILIA · ' + a.name, me.username); } catch (e) {}
  }
  if (atualizar.length) {
    cp_aplicar_(card, { oficina: [], fo: [], jaTinha: 0, pareadas: [], atualizar: atualizar, paraOficina: [], casadas: [] }, { origem: 'CILIA', anexo: a.name, quem: me.username, token: null, ctx: ctx });
  }
  return { ok: true, trocas: trocas, anexo: a.name, aplicado: true };
}

/** Aplica o complemento num card (robô). cmp = {oficina, fo, jaTinha}. */
function cp_aplicar_(card, cmp, o) {
  var nFoTotal = 0;
  // 29/12/2026 (TBR8I78): pneu de seguradora lido pelo robô entra sem a marca — a casa confirma no formulário
  if ((cmp.oficina || []).some(function (p) { return p && p.pneu; })) {
    var semSegP = false; try { var anP = vd_analisar_(card.desc || '', card.name); semSegP = vd_semSeguradora_(anP.dados.tipo) || vdf_ehParticular_(card, anP); } catch (eP) { console.log('pneu a confirmar: ' + eP); }
    cmp = Object.assign({}, cmp, { oficina: cmp.oficina.map(function (p) { return vd_pneuAConfirmar_(p, semSegP); }) });
  }
  if (cmp.fo.length) {
    vdf_checklistFornecimento_(card.id, cmp.fo, o.token, CP.FO);
    try { vdf_registrarTrocasFo_(card, o.token, 'orçamento ' + (o.origem || '') + (o.anexo ? ' · ' + o.anexo : ''), o.quem || 'robô'); } catch (e) {}   // 27/10/2026: código trocado no FO fica registrado
    nFoTotal = cp_contarChecklist_(card.id, CP.FO, o.token);
  }
  var div = vd_dividir_(card.desc);
  var blocoAtu = cp_atualizarNoBloco_(div.bloco, cmp.atualizar);
  var resto = cp_trocarCodigos_(div.resto, cmp.atualizar);   // cotações/autorizações/compras abaixo da linha seguem o código novo
  // código trocado não é peça nova: a base de assinaturas passa a ser a lista atualizada (as peças novas de verdade ficam fora dela)
  if ((cmp.atualizar || []).some(function (u) { return u.codigo; })) { try { vd_pkSet_(card.id, vd_linhasConsultor_(blocoAtu).map(vd_sigItem_)); } catch (e) {} }
  // 03/11/2026 (SWQ0F73): peça da oficina (ou 🚫) que o orçamento novo traz como fornecida e ainda NÃO foi comprada sai da lista
  // (o item FO já entrou acima); comprada fica — a regra de 28/10 (cp_foJaComprada_) abre a devolução na reavaliação
  var saemFo = (cmp.paraFo || []).filter(function (x) { return !x.comprada && !x.autorizada; });
  if (saemFo.length) { blocoAtu = cp_removerDoBloco_(blocoAtu, saemFo.map(function (x) { return x.chave; })); try { vd_pkSet_(card.id, vd_linhasConsultor_(blocoAtu).map(vd_sigItem_)); } catch (e) {} }
  var bloco = cp_inserirNoBloco_(blocoAtu, cmp.oficina, nFoTotal);
  vd_backup_(card, 'orçamento complementar (' + (o.origem || '') + ')');
  // peça que passou de FO para oficina: sai do checklist FORNECIMENTO (a linha da oficina já entrou acima)
  (cmp.paraOficina || []).forEach(function (x) {
    try { vd_api_('/cards/' + card.id + '/checkItem/' + x.item.id, { method: 'delete' }, o.token); } catch (e) { console.log('complemento/FO→oficina: ' + e); }
  });
  try { cp_revGuardar_(card.id, (cmp.paraOficina || []).map(function (x) { return x.item.name; }), o.quem || 'robô'); } catch (e) {}
  vd_gravarDesc_(card.id, bloco + (div.temMarcador ? '\n\n' + resto : '\n\n' + VD.MARCADOR), o.token);
  var quem = ''; try { quem = vdf_quemAvisar_(card, PropertiesService.getScriptProperties()); } catch (e) {}   // 29/12/2026: card da Rotina avisa a casa
  // com pneu a confirmar, o link abre o formulário inteiro: a tela curta diz "só falta marcar o tipo"
  var url = o.ctx && o.ctx.urlForm ? o.ctx.urlForm + '?card=' + card.shortLink + (cmp.oficina.some(vd_pneuDoOrc_) ? '' : '&so=tipos') : '';
  if (!o.semComentario) try { vd_comentar_(card, (quem && cmp.oficina.length ? '@' + quem + ' ' : '') + cp_textoComentario_('', o.origem, o.anexo, cmp.oficina, cmp.fo, cmp.jaTinha, url, cmp.pareadas, cmp.atualizar, cmp.paraOficina, cmp.paraFo)); } catch (e) {}
  try {
    ev_registrar_('COMPLEMENTO', card, o.quem || 'robô', cmp.oficina.map(ev_peca_).concat(cmp.fo.map(function (p) { var e = ev_peca_(p); e.fornecedor = 'SEGURADORA (FO)'; return e; })),
      { detalhe: cmp.oficina.length + ' oficina · ' + cmp.fo.length + ' FO · ' + (o.origem || '') });
  } catch (e) {}
  // só FO nova num card já encerrado: volta para FALTA CHEGAR (peça da oficina nova o robô devolve para cotação).
  // Peça que passou para a seguradora também reavalia (a coluna muda; a comprada abre a devolução em cp_foNaOficina_)
  if ((cmp.fo.length && !cmp.oficina.length) || (cmp.paraFo || []).length) { try { rc_reavaliarColuna_(card.id, o.token, o.quem || 'robô'); } catch (e) { console.log('complemento/coluna: ' + e); } }
}

/* ============================ FO QUE TAMBÉM ESTÁ NA OFICINA ============================
 * 07/10/2026 (RHM1J09): o orçamento dizia que a seguradora fornecia a MOLDURA (checklist FORNECIMENTO), mas a diretoria
 * mandou a oficina comprar e a peça entrou na lista PEÇAS (foi cotada, autorizada e comprada). O item FO pendente ficou
 * sobrando e segurava o card em FALTA CHEGAR. Regra: peça da oficina (lista PEÇAS, não "não comprar") com o MESMO CÓDIGO de
 * um item FORNECIMENTO ainda não entregue -> o item FO sai (a oficina venceu), com comentário. Roda no formulário (salvar
 * pedido, autorização) e no núcleo do robô. Devolve os nomes dos itens removidos. */
function cp_foNaOficina_(card, token, quem) {
  var an;
  try { an = vd_analisar_(card.desc || '', card.name || ''); } catch (e) { return []; }
  var codigos = {}, complementos = [];
  (an.pecas || []).forEach(function (p) { var k = cp_norm_(p.codigo); if (k.length >= 4) codigos[k] = p; if (p.complemento && !p.naoComprar) complementos.push(p); });
  // 16/11/2026 (Weslley, AVO4E81 Celta Yelum: "o orçamento do Celta não tem fornecimento, tem?"): a calota era FORNECIDA na versão
  // de 20/10 do orçamento e passou para OFICINA na de 30/10 (mesmo nº 964750.1); o robô importou a antiga, o consultor marcou a
  // peça 🚫 não comprar e o item FO ficou segurando o card em FALTA CHEGAR. Peça 🚫 não comprar só tira o item FO quando o
  // orçamento MAIS NOVO do card traz o código como peça da OFICINA (ofOrc, abaixo) — aí a seguradora não vai mandar.
  var naoCods = {};
  (an.naoComprar || []).forEach(function (p) { var k = cp_norm_(p.codigo); if (k.length >= 4) naoCods[k] = p; });
  if (!Object.keys(codigos).length && !complementos.length && !Object.keys(naoCods).length) return [];
  // 28/10/2026 (Weslley, RAM9I31): a peça da oficina JÁ COMPRADA (item no PAGAS) que a seguradora passou a fornecer num laudo novo
  // NÃO tira o item FO — o conflito vira devolução da compra da oficina (checklist DEVOLUÇÕES) e o card volta a FALTA CHEGAR
  var pagas = [];
  (card.checklists || []).forEach(function (k) { if (/^PAGAS/i.test(String(k.name || '').trim())) (k.checkItems || []).forEach(function (i) { pagas.push(i); }); });
  var pagoDe = function (p) {
    var kp = cp_norm_(p && p.codigo); if (kp.length < 4) return null;
    return pagas.filter(function (i) { return cp_norm_(rc_semMarcas_(i.name).split(/\s+-\s+/)[0]).indexOf(kp) >= 0; })[0] || null;
  };
  // 03/11/2026 (SWQ0F73): item FO que o orçamento MAIS NOVO do card (cache de leitura) ainda traz como fornecido não sai — a
  // seguradora é quem fornece, mesmo que a peça esteja na lista da oficina (foi para lá na versão anterior do orçamento)
  var foOrc = [], ofOrc = [];
  try {
    var anx = (card.attachments || vd_api_('/cards/' + card.id + '/attachments', { query: { fields: 'name,date,mimeType' } }) || [])
      .filter(function (a) { return /^📄 OR[ÇC]\+? · /.test(String(a.name || '')); })
      .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    var oU = anx.length ? cp_orcDoCache_(anx[0].id) : null;
    // 18/11/2026 (Weslley, UBD7A27 Tracker HDI: "ao ler novamente pelo formulário ele não tinha lido... o que houve?"): o orçamento
    // de 13/11 entrou pelo formulário com o card em FALTA CHEGAR; o robô só guarda a leitura de anexo de card em cotação, então
    // não havia leitura guardada, esta regra ficava muda e o item FO da guia (🚫 não comprar, "fornecida pela oficina" no
    // orçamento) segurou o card até 18/11. Sem leitura guardada e com item FO pendente de peça 🚫: lê o orçamento agora.
    if (!oU && anx.length && Object.keys(naoCods).length) {
      var pendNao = (card.checklists || []).some(function (k) {
        return /^FORNECIMENTO/i.test(String(k.name || '').trim()) && (k.checkItems || []).some(function (i) {
          return i.state !== 'complete' && !!naoCods[cp_norm_(vd_semAcento_(String(i.name || '')).split(/\s+/)[0])];
        });
      });
      if (pendNao) {
        try {
          var aU = (vd_api_('/cards/' + card.id + '/attachments', { query: { fields: 'name,date,mimeType,isUpload,url,bytes' } }) || []).filter(function (x) { return x.id === anx[0].id; })[0];
          if (aU && aU.isUpload) { vd_lerAnexoTrello_(aU, { orcCompleto: true }); oU = cp_orcDoCache_(aU.id); }
        } catch (e) { console.log('FO na oficina/ler orçamento: ' + e); }
      }
    }
    if (oU) (oU.fo || []).forEach(function (f) { var k = cp_norm_(f.codigo || f.codigoOrc); if (k.length >= 4) foOrc.push(k); });
    if (oU) (oU.oficina || []).forEach(function (f) { var k = cp_norm_(f.codigo || f.codigoOrc); if (k.length >= 4 && foOrc.indexOf(k) < 0) ofOrc.push(k); });
  } catch (e) { console.log('FO na oficina/orçamento: ' + e); }
  var removidos = [], conflitos = [];
  // 19/11/2026 (ACZ5D61 Basalt · O.S. 2826, alerta do monitoramento de 18/11 08h57): o complementar trouxe 9859552480 DEFLETOR
  // SUP DO RADIADOR como FO e DEFLETOR DIR / DEFLETOR INF DO RADIADOR para a oficina; a comparação por descrição achou o "SUP"
  // parecido com o "DIR" (eixos diferentes não conflitavam) e o robô apagou o item FO — a peça sumiu do card. Para tirar um
  // item FO por descrição, a posição tem de ser a MESMA nos dois (mesmos eixos, mesmos valores).
  var mesmaPeca = function (descOf, descFo) {
    if (!(cp_similar_(descOf || '', descFo || '') > 0)) return false;
    var xa = cp_posicoes_(cp_palavras_(descOf || '')), xb = cp_posicoes_(cp_palavras_(descFo || ''));
    var ka = Object.keys(xa), kb = Object.keys(xb);
    return ka.length === kb.length && ka.every(function (e) { return xb[e] === xa[e]; });
  };
  (card.checklists || []).forEach(function (k) {
    if (!/^FORNECIMENTO/i.test(String(k.name || '').trim())) return;
    (k.checkItems || []).forEach(function (i) {
      if (i.state === 'complete') return;
      var base = String(i.name).split(/\s+[-—]\s+/)[0];
      var m = vd_semAcento_(base).match(/^([A-Z0-9][A-Z0-9.\-\/]{3,})\s+(.*)$/);
      var kc = m ? cp_norm_(m[1]) : '', descFo = m ? m[2] : base;
      if (kc.length >= 4 && foOrc.indexOf(kc) >= 0) {
        // o orçamento mais novo diz que a seguradora fornece: fica; se a oficina já comprou, é o conflito de 28/10
        var pmFo = codigos[kc] || complementos.filter(function (p) { return mesmaPeca(p.descricao, descFo); })[0];
        var pagoFo = pmFo ? pagoDe(pmFo) : null;
        if (pagoFo) conflitos.push({ item: i, peca: pmFo, pago: pagoFo });
        return;
      }
      // mesmo código na lista da oficina — ou, sem o código bater, peça ➕ complemento da oficina com a mesma descrição
      // (07/10/2026, QPG1B84: orçamento complementar trocou a CALOTA de FO para oficina com código novo)
      var pm = (kc && codigos[kc]) || complementos.filter(function (p) { return mesmaPeca(p.descricao, descFo); })[0];
      if (!pm && kc && naoCods[kc] && ofOrc.indexOf(kc) >= 0) pm = naoCods[kc];   // 16/11/2026 (AVO4E81)
      if (!pm) return;
      // só é conflito quando o item FO nasceu DEPOIS da compra (laudo novo): item FO mais velho que a compra = a oficina venceu
      // (RHM1J09, 07/10) e ele sai como antes. A idade vem do id do Trello (ObjectId: 1ºs 8 hex = época em segundos).
      var pago = pagoDe(pm);
      if (pago && cp_idEpoca_(i.id) > cp_idEpoca_(pago.id)) { conflitos.push({ item: i, peca: pm, pago: pago }); return; }
      try {
        vd_api_('/cards/' + card.id + '/checkItem/' + i.id, { method: 'delete' }, token);
        removidos.push(i.name);
      } catch (e) { console.log('FO na oficina: ' + e); }
    });
  });
  var novos = [];
  if (conflitos.length) { try { novos = cp_foJaComprada_(card, conflitos, token, quem); } catch (e) { console.log('FO já comprada: ' + e); } }
  if (removidos.length) {
    try {
      vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '🔁 **Passou para a oficina** — ' + (quem || 'robô') + ': a peça está na lista da oficina (cotação/compra pela oficina), então saiu do checklist FORNECIMENTO: ' + removidos.map(function (n) { return n.split(/\s+[-—]\s+/)[0]; }).join('; ') } }, token);
    } catch (e) {}
    try { ev_registrar_('COMPLEMENTO', card, quem || 'robô', removidos.map(function (n) { return { peca: n.split(/\s+[-—]\s+/)[0], detalhe: 'FO → OFICINA (mesmo código ou mesma peça ➕ complemento na lista da oficina)' }; }), { detalhe: 'FO removida: ' + removidos.length }); } catch (e) {}
  }
  return removidos.concat(novos);   // quem chama reavalia a coluna quando a lista não vem vazia
}

function cp_idEpoca_(id) { var n = parseInt(String(id || '').slice(0, 8), 16); return isNaN(n) ? 0 : n; }

/** 28/10/2026 (Weslley, RAM9I31: "o robô precisa saber lidar com esse tipo de situação, abrir a pendência de devolução da oficina
 *  e pôr em FALTA CHEGAR"). A oficina comprou a peça (PAGAS) e o laudo novo da seguradora passou a fornecê-la (item FO novo com
 *  a mesma peça). Antes o robô apagava o item FO em silêncio e o card ficava encerrado com um 2º radiador a caminho.
 *  Agora: o item FO fica; a compra da oficina entra no checklist DEVOLUÇÕES (aguardando NF); comentário de registro; evento
 *  DEVOLUÇÃO; e a coluna é reavaliada por quem chamou (FO pendente -> FALTA CHEGAR). Uma vez por peça: com a devolução já
 *  aberta nada se repete. Devolve os nomes dos itens FO dos conflitos novos. */
function cp_foJaComprada_(card, conflitos, token, quem) {
  var devs = rc_devolucoes_(card), linhas = [], evs = [], novos = [];
  conflitos.forEach(function (c) {
    var basePago = rc_semMarcas_(c.pago.name).split(/\s+-\s+/)[0].trim();
    if (devs.some(function (d) { return d.peca === basePago; })) return;   // devolução já aberta: conflito conhecido
    var recebida = c.pago.state === 'complete', novo = null;
    try { novo = rc_registrarDevolucao_(card, { nome: c.pago.name }, 'seguradora passou a fornecer' + (recebida ? '' : ' · compra ainda não recebida'), false, token); } catch (e) { console.log('FO já comprada/devolução: ' + e); }
    /* 12/11/2026 (Weslley, RHZ4D88): a compra fica marcada "↩️ A DEVOLVER dd/MM" no próprio item do PAGAS — sai da retirada,
     * aparece com ↩️ na descrição e no formulário. Antes o item seguia igual aos outros e foi dado como retirado. */
    if (novo) { try { var itP = { id: c.pago.id, nome: c.pago.name }; rc_gravarMarcas_(card.id, itP, { devolvida: 'A DEVOLVER ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM') }, token); c.pago.name = itP.nome; } catch (e) { console.log('FO já comprada/marca: ' + e); } }
    var fo = String(c.item.name).split(/\s+[-—]\s+/), partes = rc_semMarcas_(c.pago.name).split(/\s+-\s+/);
    var forn = partes.length >= 2 ? partes[1] : '?';
    linhas.push('- ' + fo[0] + ' (seguradora' + (fo[1] ? ' · ' + fo[1] : '') + ') × compra da oficina ' + rc_semMarcas_(c.pago.name) + (recebida ? ' · ✔ recebida' : ' · ainda não recebida') +
      (novo ? '' : ' — ⚠️ não consegui abrir a devolução (controle desligado?)'));
    linhas.push('  ↩️ verificar devolução do item ' + basePago + ' ao fornecedor ' + forn + (recebida ? '' : ' (ou cancelar o pedido)') + '.');
    evs.push({ peca: basePago, fornecedor: forn, detalhe: 'seguradora passou a fornecer a peça (' + fo[0] + ') — devolução aberta' + (novo ? '' : ' (falhou)') });
    novos.push(c.item.name);
  });
  if (!novos.length) return [];
  var placa = ''; try { placa = vd_placaDoTexto_(card.name) || ''; } catch (e) {}
  try {
    vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '⚠️ **SEGURADORA PASSOU A FORNECER PEÇA JÁ COMPRADA PELA OFICINA** — ' + String(quem || 'robô').replace(/^@/, '') + (placa ? ' · ' + placa : '') + '\n' + linhas.join('\n') +
      '\n_O item da seguradora segue no FORNECIMENTO (o card fica em FALTA CHEGAR até a peça chegar); a compra da oficina está no checklist DEVOLUÇÕES aguardando a NF de devolução (aba 📦 Recebimento)._' } }, token);
  } catch (e) {}
  try { ev_registrar_('DEVOLUÇÃO', card, String(quem || 'robô').replace(/^@/, ''), evs, { detalhe: 'seguradora passou a fornecer peça já comprada · ' + novos.length + ' peça(s)' }); } catch (e) {}
  return novos;
}

/* ---------- FO revertida para a oficina (14/10/2026, JDC7H45) ----------
 * A peça sai do FORNECIMENTO, mas a seguradora pode entregá-la mesmo assim. Regra (Weslley): RECUSAR na entrega / devolver.
 * O card guarda as revertidas (FO_REV_<id>: [{nome, quando, por, fim}]) para a aba 📦 Recebimento avisar e registrar. */
function cp_revLista_(cardId) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('FO_REV_' + cardId) || '[]'); } catch (e) { return []; }
}
function cp_revGuardar_(cardId, nomes, por) {
  nomes = (nomes || []).filter(String);
  if (!nomes.length) return;
  sg_secao_('FO_REV_' + cardId, function () {
    var l = cp_revLista_(cardId), hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy');
    nomes.forEach(function (n) {
      var base = rc_semMarcas_(n).split(/\s+[-—]\s+/)[0].trim();
      if (!l.some(function (x) { return x.nome === base && !x.fim; })) l.push({ nome: base, quando: hoje, por: por || '' });
    });
    PropertiesService.getScriptProperties().setProperty('FO_REV_' + cardId, JSON.stringify(l.slice(-20)));
  });
}
/** Formulário (📦 Recebimento): peças revertidas ainda sem desfecho. Vai sempre ao Google (as propriedades por card não
 *  estão no servidor próprio). */
function vdf_foRevertidas(token, shortLink) {
  vdf_usuario_(token);
  var card = vd_api_('/cards/' + shortLink, { query: { fields: 'idBoard' } });
  if (PropertiesService.getScriptProperties().getProperty('FO_REV_' + card.id) === null) { try { cp_revDosComentarios_(card.id); } catch (e) { console.log('FO revertida (comentários): ' + e); } }
  return cp_revLista_(card.id).filter(function (x) { return !x.fim; });
}
/** Reversões anteriores a 14/10/2026 (ou sem a propriedade): lê os comentários "🔁 **Passou para a oficina:** X — era fornecida…"
 *  e os desfechos "↩️ **FO REVERTIDA …** — X". Grava a propriedade (mesmo vazia, para não ler de novo). */
function cp_revDosComentarios_(cardId) {
  var acts = vd_api_('/cards/' + cardId + '/actions', { cru: true, query: { filter: 'commentCard', limit: 300, fields: 'data,date' } }) || [];
  var l = [], fim = {};
  acts.slice().reverse().forEach(function (a) {   // mais antigo primeiro
    var txt = String((a.data && a.data.text) || ''), quando = Utilities.formatDate(new Date(a.date), 'America/Sao_Paulo', 'dd/MM/yyyy');
    txt.split('\n').forEach(function (ln) {
      var m = ln.match(/🔁 \*\*Passou para a oficina:\*\*\s*(.+?)\s+—\s+era fornecida/);
      if (m && !l.some(function (x) { return x.nome === m[1].trim(); })) l.push({ nome: m[1].trim(), quando: quando, por: '' });
      var f = ln.match(/↩️ \*\*FO REVERTIDA (RECUSADA|DEVOLVIDA)\*\*\s+—\s+(.+?)\s+·/);
      if (f) fim[f[2].trim()] = f[1].toLowerCase() + ' ' + quando.slice(0, 5);
    });
  });
  l.forEach(function (x) { if (fim[x.nome]) x.fim = fim[x.nome]; });
  PropertiesService.getScriptProperties().setProperty('FO_REV_' + cardId, JSON.stringify(l.slice(-20)));
}
/** Formulário (📦 Recebimento): a seguradora entregou peça revertida e foi recusada/devolvida. p = {shortLink, nome, acao: 'recusada'|'devolvida', obs} */
function vdf_foRevertidaDevolvida(token, p) {
  var me = vdf_usuario_(token);
  p = vdf_entrada_(p);
  var card = vd_api_('/cards/' + p.shortLink, { query: { fields: 'name,shortLink,shortUrl,idBoard,idList' } });
  if (!vdf_podeReceber_(me, card)) return { ok: false, faltas: ['Sua conta (' + me.username + ') não registra recebimento neste card.'] };
  var acao = p.acao === 'devolvida' ? 'devolvida' : 'recusada', obs = String(p.obs || '').replace(/\s*\n\s*/g, ' ').trim();
  var achou = null;
  sg_secao_('FO_REV_' + card.id, function () {
    var l = cp_revLista_(card.id);
    achou = l.filter(function (x) { return x.nome === p.nome && !x.fim; })[0] || null;
    if (!achou) return;
    achou.fim = acao + ' ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM') + ' ' + me.username;
    PropertiesService.getScriptProperties().setProperty('FO_REV_' + card.id, JSON.stringify(l));
  });
  if (!achou) return { ok: false, faltas: ['Peça revertida não encontrada (atualize a página).'] };
  try { vd_api_('/cards/' + card.id + '/actions/comments', { method: 'post', payload: { text: '↩️ **FO REVERTIDA ' + acao.toUpperCase() + '** — ' + achou.nome + ' · ' + me.fullName +
    '\n_A seguradora entregou a peça que tinha passado para a oficina em ' + achou.quando + ' — ' + (acao === 'recusada' ? 'recusada na entrega' : 'devolvida') + '; não entra no FORNECIMENTO._' + (obs ? '\n📝 ' + obs : '') } }, token); } catch (e) {}
  try { ev_registrar_('DEVOLUÇÃO FO', card, me.username, [{ peca: achou.nome, detalhe: 'revertida para a oficina — ' + acao }], { detalhe: 'FO revertida ' + acao + (obs ? ' — ' + obs : '') }); } catch (e) {}
  return { ok: true, url: card.shortUrl, nome: card.name, peca: achou.nome, acao: acao };
}
