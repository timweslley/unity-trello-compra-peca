import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

// 31/12/2026 (Weslley: "pode fazer por sinistro também") — o robô e a API conferem SINISTRO e Nº da O.S., não só a placa.
// Caso que motivou: o único card aberto da placa era antigo e PARTICULAR e recebeu o orçamento da seguradora.
// Dados inventados (placas ZZT9…, sinistros e orçamentos de mentira).
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const CAMPO = `cf_defs_=function(){return {'Nº Ordem':{id:'cfOrdem',tipo:'number'}}};`;
// o quadro como o robô lê em PRODUÇÃO: só name,idList,shortLink,shortUrl,desc (sem customFieldItems nem anexos), com a descrição
// trocada pela completa (W.semCompleta = a troca falhou e veio a vitrine); base e aba de mentira para rodar o ciclo
const ROBO = CAMPO + `cl_cards_=function(){var l=Object.keys(__W.cards).map(function(k){var c=__W.cards[k];return {id:c.id,name:c.name,idList:c.idList,shortLink:c.shortLink,shortUrl:c.shortUrl,desc:c.desc}});return __W.semCompleta?l:vd_trocarPelaCompleta_(l)};
  cl_arquivo_=function(){return {getLastUpdated:function(){return new Date(__W.baseEm)}}};cl_json_=function(){return __W.base};
  cl_log_=function(l){l.forEach(function(x){__W.aba.push(x)})};cl_limparPecas_=function(){};
  cl_tratarVersao_=function(b,card,x,o){__W.tratados.push(card.name+' <- '+o.versao_baixada);return {acao:'anexei',anexou:true,card:card}};`;
const cab = (placa: string, mais: string, pecas = '1. 5U0941005 | FAROL DIREITO | ORIGINAL') => '**MODELO:** GOL\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ' + placa + '\n**COR:** BRANCO\n' + mais + '\n\n**PEÇAS:**\n' + pecas;
const SEG = (sin = '') => '**SEGURADORA:** HDI' + (sin ? '\n**SINISTRO:** ' + sin : ''), PART = '**TIPO:** PARTICULAR';
const ORC = (placa: string, sin: string, mais: object = {}) => ({ placa, sinistro: sin, seguradora: 'HDI SEGUROS', versao_baixada: '2990001.1', ...mais });
const ordem = (n: number) => [{ idCustomField: 'cfOrdem', value: { number: String(n) } }];
const SIN = '5123456789';

describe('robô (Cilia/HDI/SOMA): cl_acharCard_ só recusa o card claramente PARTICULAR; o resto é dúvida', () => {
  const sim = (semCompleta = false) => { const s = mk({ patch: ROBO }); s.W.semCompleta = semCompleta; return { ...s, achar: (o: object, base = 'CILIA') => s.f.cl_acharCard_('ZX4gRmnX', o, s.f.cl_base_(base)) }; };
  const um = (nome: string, desc: string, sin = SIN, extra: object = {}, semC = false) => { const a = sim(semC), c = a.W.novoCard(nome, desc, 'EM COTAÇÃO', extra); return { r: a.achar(ORC(nome.split(' ')[0], sin)), c, a }; };
  it('card único PARTICULAR × orçamento com sinistro → outroServico (completa, vitrine, card antigo, "PARTICULAR TOLEDO")', () => {
    for (const semC of [false, true]) { const { r, c } = um('ZZT9P01 GOL BRANCO PARTICULAR', cab('ZZT9P01', PART), SIN, {}, semC); expect(r.card).toBeUndefined(); expect(r.outroServico.map((x: any) => x.name)).toEqual([c.name]); expect(r.motivo).toBe('particular'); }
    expect(um('ZZT9P02 GOL BRANCO PARTICULAR', 'cliente vai pagar, trocar farol').r.motivo).toBe('particular');
    expect(um('ZZT9P02 GOL BRANCO PARTICULAR', 'agora é seguradora HDI, aguardando sinistro').r.motivo).toBe('particular');   // sem o número, o título é o que vale
    expect(um('ZZT9P03 GOL BRANCO PARTICULAR TOLEDO', 'x').r.motivo).toBe('particular');
    expect(um('ZZT9P03 GOL BRANCO', cab('ZZT9P03', PART)).r.motivo).toBe('particular');   // título sem seguradora + TIPO do cabeçalho padrão
  });
  it('NÃO é particular (aceita como sempre): seguradora em qualquer posição do título, vidro, "Tipo: particular" solto, peça/obs particular', () => {
    const casos: [string, string][] = [
      ['ZZT9P04 GOL BRANCO HDI PARTICULAR', 'trocar farol'], ['ZZT9P04 GOL BRANCO HDI + PARTICULAR', 'trocar farol'], ['ZZT9P04 GOL BRANCO HDI/PARTICULAR', 'trocar farol'],
      ['ZZT9P04 GOL BRANCO HDI', 'Tipo: particular a franquia\nfarol'], ['ZZT9P04 GOL BRANCO HDI', 'farol\ntipo particular: retrovisor'], ['ZZT9P04 GOL BRANCO', 'PARTICULAR\nfarol'],
      ['ZZT9P04 GOL BRANCO AUTOGLASS', 'vidro'], ['ZZT9P04 GOL BRANCO CARGLASS', cab('ZZT9P04', '**TIPO:** PARTICULAR\n**SEGURADORA:** CARGLASS')], ['ZZT9P04 GOL BRANCO MAXPAR', 'vidro, sinistro ' + SIN],
      ['ZZT9P04 GOL BRANCO HDI', cab('ZZT9P04', SEG() + '\n**OBS:** FRANQUIA PARTICULAR', '1. 5U0941005 | FAROL DIREITO | ORIGINAL\n2. 5U0857501 | RETROVISOR | ORIGINAL | PARTICULAR')],
    ];
    for (const [nome, desc] of casos) for (const semC of [false, true]) { const { r, c } = um(nome, desc, SIN, {}, semC); expect(r.card && r.card.name, nome + ' | ' + desc.slice(0, 30)).toBe(c.name); expect(r.aviso).toBeUndefined(); }
  });
  it('mesmo sinistro escrito de outro jeito → aceita sem aviso (pontos, zeros, /ano, sufixo de item, dois no campo, na OBS, título PARTICULAR com o nº)', () => {
    const casos: [string, string, string][] = [
      ['ZZT9P05 GOL BRANCO HDI', cab('ZZT9P05', SEG('51.2345.6789-0')), '0051234567890'], ['ZZT9P05 GOL BRANCO HDI', cab('ZZT9P05', SEG('51.2345.6789-0')), '512345678'],
      ['ZZT9P05 GOL BRANCO HDI', cab('ZZT9P05', SEG('531.26.02497/2026')), '5312602497'], ['ZZT9P05 GOL BRANCO HDI', cab('ZZT9P05', SEG(SIN + '-1')), SIN + '-2'],
      ['ZZT9P05 GOL BRANCO HDI', cab('ZZT9P05', SEG('111222333 / ' + SIN)), SIN], ['ZZT9P05 GOL BRANCO HDI', cab('ZZT9P05', SEG('111222333') + '\n**OBS:** SEGUNDO SINISTRO ' + SIN), SIN],
      ['ZZT9P05 GOL BRANCO PARTICULAR', 'virou sinistro HDI 51.2345.6789', SIN], ['ZZT9P05 GOL BRANCO PORTO', 'SINISTRO Nº ' + SIN, SIN], ['ZZT9P05 GOL BRANCO HDI', 'Sinistro: 2026/123456', '2026123456'],
      ['ZZT9P05 GOL BRANCO HDI', 'AVISO DE SINISTRO 1234567\nSINISTRO ' + SIN, SIN],
    ];
    for (const [nome, desc, sin] of casos) for (const semC of [false, true]) { const { r, c } = um(nome, desc, sin, {}, semC); expect(r.card && r.card.name, desc.slice(-40) + ' × ' + sin).toBe(c.name); expect(r.aviso, desc.slice(-40)).toBeUndefined(); }
  });
  it('sinistro DIFERENTE em card de seguradora NÃO recusa: aceita com aviso; data, número curto e texto não são sinistro (sem aviso)', () => {
    for (const semC of [false, true]) { const { r, c } = um('ZZT9P06 GOL BRANCO HDI', cab('ZZT9P06', SEG('5123456798')), SIN, {}, semC); expect(r.card.name).toBe(c.name); expect(r.aviso).toEqual({ doCard: '5123456798', doOrc: SIN }); }
    expect(um('ZZT9P06 GOL BRANCO PORTO', 'Nº SINISTRO: 9998887776').r.aviso).toEqual({ doCard: '9998887776', doOrc: SIN });
    for (const desc of ['DATA DO SINISTRO 01/12/2026\nfarol', 'entrada do sinistro: 12/2026\nfarol', 'aviso de sinistro 1234567', 'Sinistro: 01/12/2026', cab('ZZT9P06', SEG('2026')), cab('ZZT9P06', SEG('0001234')), cab('ZZT9P06', SEG('A INFORMAR')), cab('ZZT9P06', SEG())]) {
      const { r, c, a } = um('ZZT9P06 GOL BRANCO HDI', desc); expect(r.card.name, desc.slice(0, 40)).toBe(c.name); expect(r.aviso, desc.slice(0, 40)).toBeUndefined();
      expect(a.f.vdf_servicoDoCard_({ name: c.name, desc }).sinistro, desc.slice(0, 40)).toBe('');
    }
  });
  it('o Nº Ordem não entra na regra do robô (a base não traz O.S. e a leitura do quadro não traz o campo)', () => {
    const a = um('ZZT9P07 GOL BRANCO HDI', cab('ZZT9P07', SEG()), SIN, { customFieldItems: ordem(3501) });
    expect(a.a.achar(ORC('ZZT9P07', SIN, { os: '3777' })).card.name).toBe(a.c.name);
    const b = um('ZZT9P07 GOL BRANCO HDI', cab('ZZT9P07', SEG(SIN)), '7700099911', { customFieldItems: ordem(3501) });
    expect(b.a.achar(ORC('ZZT9P07', '7700099911', { os: '3501' })).aviso).toEqual({ doCard: SIN, doOrc: '7700099911' });   // dúvida com aviso, nunca recusa
  });
  it('orçamento sem sinistro (ou curto): como sempre, mesmo com card particular', () => {
    const { a, c } = um('ZZT9P08 GOL BRANCO PARTICULAR', cab('ZZT9P08', PART));
    for (const o of [ORC('ZZT9P08', ''), ORC('ZZT9P08', '123'), { placa: 'ZZT9P08' }]) expect(a.achar(o).card.name).toBe(c.name);
  });
  it('card particular que JÁ tem anexo deste orçamento é aceito — nas três bases (Cilia nº sem versão, HDI laudo, SOMA nº)', () => {
    const anexo = (n: string) => ({ attachments: [{ id: 'a1', name: n }] }), part = (ex: object) => { const a = sim(), c = a.W.novoCard('ZZT9P09 GOL BRANCO PARTICULAR', cab('ZZT9P09', PART), 'ENTREGUES', ex); return { a, c }; };
    const ci = part(anexo('Cilia - Orçamento 2990001.1 - ZZT9P09.pdf'));
    expect(ci.a.achar(ORC('ZZT9P09', SIN, { versao_baixada: '2990001.2' })).card.name).toBe(ci.c.name); expect(ci.a.achar(ORC('ZZT9P09', SIN, { versao_baixada: '2990002.1' })).outroServico).toHaveLength(1);
    const hd = part(anexo('HDI - Orçamento laudo 1.0 - ZZT9P09.pdf'));
    expect(hd.a.achar(ORC('ZZT9P09', SIN, { versao_baixada: '2.0' }), 'HDI').card.name).toBe(hd.c.name); expect(part({}).a.achar(ORC('ZZT9P09', SIN, { versao_baixada: '2.0' }), 'HDI').outroServico).toHaveLength(1);
    const so = part(anexo('SOMA - Orçamento 2026123456 - ZZT9P09.pdf'));
    expect(so.a.achar(ORC('ZZT9P09', SIN, { versao_baixada: '2026123456' }), 'SOMA').card.name).toBe(so.c.name); expect(so.a.achar(ORC('ZZT9P09', SIN, { versao_baixada: '2026999999' }), 'SOMA').outroServico).toHaveLength(1);
  });
  it('vários cards: o particular não entra no desempate; sinistro igual desempata; sinistro diferente só perde para um igual', () => {
    const a = sim(); a.W.novoCard('ZZT9P10 GOL BRANCO PARTICULAR', cab('ZZT9P10', PART), 'ENTREGUES');
    const s = a.W.novoCard('ZZT9P10 GOL BRANCO HDI', cab('ZZT9P10', SEG()), 'EM COTAÇÃO');
    expect(a.achar(ORC('ZZT9P10', SIN)).card.name).toBe(s.name); expect(a.achar(ORC('ZZT9P10', SIN, { seguradora: 'PORTO SEGURO' })).card.name).toBe(s.name);
    const b = sim(); b.W.novoCard('ZZT9P11 GOL BRANCO PARTICULAR', cab('ZZT9P11', PART), 'ENTREGUES'); const b2 = b.W.novoCard('ZZT9P11 GOL BRANCO HDI', cab('ZZT9P11', SEG('8800011122')), 'EM COTAÇÃO');
    const rb = b.achar(ORC('ZZT9P11', SIN)); expect(rb.card.name).toBe(b2.name); expect(rb.aviso).toEqual({ doCard: '8800011122', doOrc: SIN });   // antes era recusa
    const d = sim(); d.W.novoCard('ZZT9P12 GOL BRANCO HDI', cab('ZZT9P12', SEG()), 'EM COTAÇÃO'); d.W.novoCard('ZZT9P12 GOL PRATA HDI', cab('ZZT9P12', SEG()), 'EM COTAÇÃO'); d.W.novoCard('ZZT9P12 GOL BRANCO PARTICULAR', cab('ZZT9P12', PART), 'ENTREGUES');
    expect(d.achar(ORC('ZZT9P12', SIN)).varios).toHaveLength(2);
    const e = sim(); e.W.novoCard('ZZT9P13 GOL BRANCO HDI', cab('ZZT9P13', SEG('8800011122')), 'EM COTAÇÃO'); const e2 = e.W.novoCard('ZZT9P13 GOL PRATA HDI', cab('ZZT9P13', SEG(SIN)), 'EM COTAÇÃO');
    const re = e.achar(ORC('ZZT9P13', SIN)); expect(re.card.name).toBe(e2.name); expect(re.aviso).toBeUndefined();
    const g = sim(); g.W.novoCard('ZZT9P14 GOL BRANCO HDI', cab('ZZT9P14', SEG('8800011122')), 'EM COTAÇÃO'); g.W.novoCard('ZZT9P14 GOL PRATA HDI', cab('ZZT9P14', SEG('8800011133')), 'EM COTAÇÃO');
    expect(g.achar(ORC('ZZT9P14', SIN, { seguradora: 'PORTO SEGURO' })).varios).toHaveLength(2);   // dois diferentes, nenhum igual: continua "vários" como sempre
  });
  it('chave VD_CARD_POR_SINISTRO no principal: sem a chave = SOMBRA (aceita como o publicado e marca); SIM = regra; NAO = nem sombra', () => {
    const a = sim(), c = a.W.novoCard('ZZT9P15 GOL BRANCO PARTICULAR', cab('ZZT9P15', PART), 'ENTREGUES'), ach = () => a.f.cl_acharCard_('oH4TbTqb', ORC('ZZT9P15', SIN), a.f.cl_base_('CILIA'));
    expect(a.f.cl_porServicoModo_('oH4TbTqb')).toBe('SOMBRA'); expect(a.f.cl_porServicoModo_('ZX4gRmnX')).toBe('LIGADA');
    let r = ach(); expect(r.card.name).toBe(c.name); expect(r.sombra).toEqual({ motivo: 'particular' }); expect(r.outroServico).toBeUndefined();
    a.W.props.VD_CARD_POR_SINISTRO = 'NAO'; r = ach(); expect(r.card.name).toBe(c.name); expect(r.sombra).toBeUndefined();
    a.W.props.VD_CARD_POR_SINISTRO = 'SIM'; r = ach(); expect(r.outroServico).toHaveLength(1);
    // sombra não marca nem avisa card de seguradora com outro sinistro (aí nada mudaria)
    const b = sim(), cb = b.W.novoCard('ZZT9P16 GOL BRANCO HDI', cab('ZZT9P16', SEG('8800011122')), 'EM COTAÇÃO'), rb = b.f.cl_acharCard_('oH4TbTqb', ORC('ZZT9P16', SIN), b.f.cl_base_('CILIA'));
    expect(rb.card.name).toBe(cb.name); expect(rb.sombra).toBeUndefined(); expect(rb.aviso).toBeUndefined();
  });

  // ---- o ciclo inteiro (cl_executarBase_), com a base e a aba de mentira ----
  const cicloDe = (a: any, board: string) => {
    const W = a.W, B = a.f.cl_base_('CILIA'), kF = 'CL_FILA_' + board; W.aba = []; W.tratados = []; W.baseEm = Date.now();
    const quando = new Date().toISOString();
    const por = (placa: string, id: number, nv: string, sin = SIN) => ({ budget_id: id, placa, sinistro: sin, seguradora: 'PORTO SEGURO', versao_baixada: nv, pdf: 'x', dispara_compra: true, detalhe_em: new Date(Date.now() + 60000).toISOString(), status_data: quando });
    const fila = () => JSON.parse(W.props[kF] || '[]');
    const rodar = () => { const f0 = fila(); f0.forEach((x: any) => { x.prox = 0; }); W.props[kF] = JSON.stringify(f0); W.props['CL_ULT_' + board] = '0'; return a.f.cl_executarBase_(B, board, {}, Date.now() + 60000); };
    const envelhecer = (dias: number) => { const f0 = fila(); f0.forEach((x: any) => { const t = new Date(Date.now() - dias * 864e5).toISOString(); x.desde = t; if (x.os) x.os.desde = t; }); W.props[kF] = JSON.stringify(f0); };
    return { W, por, fila, rodar, envelhecer, base: (l: object[]) => { W.base = { gerado_em: quando, orcamentos: { RONDON: l } }; } };
  };
  it('ciclo (regra ligada): nada anexado, UMA linha na aba em vários ciclos, a rotina lê por vdf_orcamentosSemCard, e o card que nasce 7 dias depois recebe o orçamento', () => {
    const a = sim(), board = a.f.vd_board_(), k = cicloDe(a, board), W = a.W; W.props.VD_CARD_POR_SINISTRO = 'SIM';
    const c = W.novoCard('ZZT9P20 GOL BRANCO PARTICULAR', cab('ZZT9P20', PART), 'ENTREGUES'); k.base([k.por('ZZT9P20', 77, '2990003.1')]);
    k.rodar(); k.rodar(); k.rodar();
    const linhas = W.aba.filter((l: any[]) => /outro serviço/.test(l[7]));
    expect(W.tratados).toEqual([]); expect(linhas).toHaveLength(1);
    expect(linhas[0][3]).toBe('ZZT9P20'); expect(linhas[0][4]).toBe('2990003.1'); expect(linhas[0][6]).toBe(c.shortUrl);
    expect(linhas[0][7]).toBe('não anexei: a placa tem card, mas de outro serviço (particular): abrir card deste sinistro');
    expect(linhas[0][8]).toBe('sinistro ' + SIN + ' · orçamento 2990003.1 · card que existe: ' + c.shortLink);
    W.user('jeziel'); const lido = a.f.vdf_orcamentosSemCard('t');
    expect(lido.ok).toBe(true); expect(lido.itens).toHaveLength(1); expect(lido.itens[0]).toMatchObject({ placa: 'ZZT9P20', base: 'Cilia', casa: 'RONDON', orcamento: '2990003.1', sinistro: SIN, motivo: 'particular', cards: [c.shortLink] }); expect(lido.itens[0].desde).toMatch(/^\d{4}-\d\d-\d\dT/);
    // 7 dias depois (o "sem card" comum já teria desistido aos 3): continua na fila, olhando 1 vez por hora, sem linha nova
    k.envelhecer(7); k.rodar(); expect(k.fila()).toHaveLength(1); expect(k.fila()[0].prox - Date.now()).toBeGreaterThan(50 * 60000); expect(k.fila()[0].prox - Date.now()).toBeLessThan(61 * 60000);
    expect(W.aba.filter((l: any[]) => /outro serviço/.test(l[7]))).toHaveLength(1);
    const novo = W.novoCard('ZZT9P20 GOL BRANCO PORTO', cab('ZZT9P20', '**SEGURADORA:** PORTO\n**SINISTRO:** ' + SIN), 'EM COTAÇÃO');
    k.rodar(); expect(W.tratados).toEqual([novo.name + ' <- 2990003.1']); expect(k.fila()).toHaveLength(0); W.user('jeziel'); expect(a.f.vdf_orcamentosSemCard('t').itens).toEqual([]);
  });
  it('ciclo: recusado cujo card particular foi arquivado continua esperando (prazo de 30 dias); depois de 30 dias desiste com uma linha', () => {
    const a = sim(), board = a.f.vd_board_(), k = cicloDe(a, board), W = a.W; W.props.VD_CARD_POR_SINISTRO = 'SIM';
    const c = W.novoCard('ZZT9P21 GOL BRANCO PARTICULAR', cab('ZZT9P21', PART), 'ENTREGUES'); k.base([k.por('ZZT9P21', 78, '2990004.1')]);
    k.rodar(); k.envelhecer(5); delete W.cards[c.id]; k.rodar();
    expect(k.fila()).toHaveLength(1); W.user('jeziel'); expect(a.f.vdf_orcamentosSemCard('t').itens).toEqual([]);   // sem card nenhum agora: não é mais "outro serviço", mas segue na fila
    const novo = W.novoCard('ZZT9P21 GOL BRANCO PORTO', cab('ZZT9P21', '**SEGURADORA:** PORTO'), 'EM COTAÇÃO'); k.rodar(); expect(W.tratados).toEqual([novo.name + ' <- 2990004.1']);
    const b = sim(), kb = cicloDe(b, b.f.vd_board_()); b.W.props.VD_CARD_POR_SINISTRO = 'SIM'; b.W.novoCard('ZZT9P22 GOL BRANCO PARTICULAR', cab('ZZT9P22', PART), 'ENTREGUES'); kb.base([kb.por('ZZT9P22', 79, '2990005.1')]);
    kb.rodar(); kb.envelhecer(31); kb.rodar(); expect(kb.fila()).toHaveLength(0); expect(b.W.tratados).toEqual([]);
    expect(b.W.aba.map((l: any[]) => l[7]).filter((t: string) => /outro serviço/.test(t))).toEqual(['não anexei: a placa tem card, mas de outro serviço (particular): abrir card deste sinistro', 'não anexei: a placa continua só com card de outro serviço (particular)']);
  });
  it('ciclo: card de seguradora com OUTRO sinistro recebe o orçamento e a aba ganha o aviso uma vez por orçamento', () => {
    const a = sim(), board = a.f.vd_board_(), k = cicloDe(a, board), W = a.W; W.props.VD_CARD_POR_SINISTRO = 'SIM';
    const c = W.novoCard('ZZT9P23 GOL BRANCO HDI', cab('ZZT9P23', SEG('5123456798')), 'EM COTAÇÃO'); k.base([k.por('ZZT9P23', 80, '2990006.1')]);
    k.rodar(); expect(W.tratados).toEqual([c.name + ' <- 2990006.1']);
    k.base([k.por('ZZT9P23', 80, '2990006.2')]); W.baseEm = Date.now() + 5000; k.rodar(); expect(W.tratados).toHaveLength(2);   // versão nova do mesmo orçamento: anexa, sem repetir o aviso
    expect(W.aba.map((l: any[]) => l[7]).filter((t: string) => /conferir/.test(t))).toEqual(['anexei, mas o sinistro do card (5123456798) é diferente do orçamento (' + SIN + '): conferir']);
  });
  it('erro na conferência nova: segue como o publicado (sem recusa, sem aviso, sem sombra)', () => {
    const s = mk({ patch: ROBO + 'vdf_servicoDoCard_=function(){throw new Error("quebrou")};' }), c = s.W.novoCard('ZZT9P26 GOL BRANCO PARTICULAR', cab('ZZT9P26', PART), 'ENTREGUES');
    for (const v of ['SIM', '']) { s.W.props.VD_CARD_POR_SINISTRO = v; const r = s.f.cl_acharCard_(s.f.vd_board_(), ORC('ZZT9P26', SIN), s.f.cl_base_('CILIA')); expect(r.card.name).toBe(c.name); expect(r.outroServico).toBeUndefined(); expect(r.sombra).toBeUndefined(); expect(r.aviso).toBeUndefined(); }
  });
  it('ciclo: teto de 15 orçamentos presos (sai o mais antigo, com linha na aba) e falha ao gravar a fila não perde o registro da aba', () => {
    const a = mk({ patch: ROBO + 'CL.MAX_POR_RODADA=50;' }) as any, board = a.f.vd_board_(), k = cicloDe(a, board), W = a.W; W.props.VD_CARD_POR_SINISTRO = 'SIM';
    const orcs: object[] = [];
    for (let i = 0; i < 17; i++) { const placa = 'ZZT9R' + String(10 + i); W.novoCard(placa + ' GOL BRANCO PARTICULAR', cab(placa, PART), 'ENTREGUES'); orcs.push(k.por(placa, 100 + i, '29901' + String(10 + i) + '.1')); }
    k.base(orcs); k.rodar(); k.rodar();
    expect(k.fila()).toHaveLength(15); expect(W.tratados).toEqual([]);
    const cheia = W.aba.filter((l: any[]) => /fila cheia/.test(l[7])); expect(cheia).toHaveLength(2);
    expect(cheia[0][7]).toBe('não anexei: a placa tem card, mas de outro serviço (particular) — desisti: fila cheia'); expect(cheia[0][8]).toBe('mais de 15 orçamentos esperando card · sinistro ' + SIN);
    W.user('jeziel'); expect(a.f.vdf_orcamentosSemCard('t').itens).toHaveLength(15);
    // gravação da fila falha: a linha do ciclo já está na aba, e o erro também é registrado
    const b = mk({ patch: ROBO + `cl_filaFalha_=true;(function(){var p=PropertiesService.getScriptProperties(),o=p.setProperty;p.setProperty=function(k,v){if(__W.falhaFila&&/FILA_/.test(k))throw new Error('propriedade cheia');return o.apply(p,arguments)}})();` });
    const kb = cicloDe(b, b.f.vd_board_()); b.W.props.VD_CARD_POR_SINISTRO = 'SIM'; b.W.novoCard('ZZT9R40 GOL BRANCO PARTICULAR', cab('ZZT9R40', PART), 'ENTREGUES'); kb.base([kb.por('ZZT9R40', 200, '2990140.1')]);
    b.W.falhaFila = true; expect(() => kb.rodar()).not.toThrow();
    const t = b.W.aba.map((l: any[]) => l[7]); expect(t.some((x: string) => /outro serviço \(particular\): abrir card/.test(x))).toBe(true); expect(t).toContain('erro ao gravar a fila do robô (Cilia)');
  });
  it('ciclo em MODO SOMBRA (principal sem a chave): anexa como o publicado e grava uma linha "sombra"; com NAO não grava', () => {
    const a = sim(), board = a.f.vd_board_(), k = cicloDe(a, board), W = a.W; expect(a.f.cl_porServicoModo_(board)).toBe('SOMBRA');
    const c = W.novoCard('ZZT9P24 GOL BRANCO PARTICULAR', cab('ZZT9P24', PART), 'ENTREGUES'); k.base([k.por('ZZT9P24', 81, '2990007.1')]);
    k.rodar(); expect(W.tratados).toEqual([c.name + ' <- 2990007.1']); expect(k.fila()).toHaveLength(0);
    k.base([k.por('ZZT9P24', 81, '2990007.2')]); W.baseEm = Date.now() + 5000; k.rodar(); expect(W.tratados).toHaveLength(2);
    const sb = W.aba.filter((l: any[]) => /^sombra/.test(l[7])); expect(sb).toHaveLength(1); expect(sb[0][6]).toBe(c.shortUrl);
    expect(sb[0][7]).toBe('sombra: com a regra ligada eu NÃO anexaria aqui (card particular × orçamento com sinistro ' + SIN + ')'); expect(sb[0][8]).toBe('orçamento 2990007.1 · nada mudou: o robô seguiu como sempre');
    W.user('jeziel'); expect(a.f.vdf_orcamentosSemCard('t').itens).toEqual([]);
    const b = sim(), kb = cicloDe(b, b.f.vd_board_()); b.W.props.VD_CARD_POR_SINISTRO = 'NAO'; const cb = b.W.novoCard('ZZT9P25 GOL BRANCO PARTICULAR', cab('ZZT9P25', PART), 'ENTREGUES'); kb.base([kb.por('ZZT9P25', 82, '2990008.1')]);
    kb.rodar(); expect(b.W.tratados).toEqual([cb.name + ' <- 2990008.1']); expect(b.W.aba.filter((l: any[]) => /sombra|outro serviço|conferir/.test(l[7]))).toEqual([]);
  });
});

describe('API do formulário: vdf_buscarPlaca e a recusa "duplicado" de vdf_salvar dizem de que serviço é o card', () => {
  const pedido = (placa: string, tipo: string, seg: string, sin: string, ord: string, mais: object = {}) => ({ dados: { modelo: 'GOL', ano: '2020/2021', chassi: '9BWAG45U5LT009999', placa, ordem: ord },
    novo: { tipo, carro: 'GOL', cor: 'BRANCO', seguradora: seg, sinistro: sin }, pecas: [{ codigo: '5U0941006', descricao: 'FAROL ESQUERDO', tipos: ['ORIGINAL'], qtd: '1' }], obs: '', fileIds: [], ...(tipo === 'SEGURADORA' ? { orcamento: { origem: 'SOMA', fo: [] } } : {}), ...mais });
  it('vdf_buscarPlaca devolve sinistro, ordem, seguradora e particular (campos novos; os antigos continuam)', () => {
    const { W, f } = mk({ patch: CAMPO });
    const s = W.novoCard('ZZT9P20 GOL BRANCO HDI', cab('ZZT9P20', SEG('51.2345.6789')), 'EM COTAÇÃO', { customFieldItems: ordem(3501) });
    const p = W.novoCard('ZZT9P20 GOL BRANCO PARTICULAR', cab('ZZT9P20', PART), 'ENTREGUES');
    W.user('jeziel'); const r = f.vdf_buscarPlaca('t', 'ZZT9P20', '');
    const rs = r.find((x: any) => x.shortLink === s.shortLink), rp = r.find((x: any) => x.shortLink === p.shortLink);
    expect(rs).toMatchObject({ nome: s.name, lista: 'EM COTAÇÃO', porChassi: false, sinistro: '5123456789', ordem: '3501', seguradora: 'HDI', particular: false });
    expect(rp).toMatchObject({ nome: p.name, lista: 'ENTREGUES', porChassi: false, sinistro: '', ordem: '', seguradora: '', particular: true });
  });
  it('vdf_salvar duplicado: mesmoServico true (sinistro ou O.S.), false (outro serviço) e null (dúvida), com o texto de cada caso', () => {
    const { W, f } = mk({ patch: CAMPO });
    W.novoCard('ZZT9P21 GOL BRANCO HDI', cab('ZZT9P21', SEG('51.2345.6789')), 'EM COTAÇÃO', { customFieldItems: ordem(3501) });
    W.user('jeziel'); const n0 = Object.keys(W.cards).length;
    const t = f.vdf_salvar('t', pedido('ZZT9P21', 'SEGURADORA', 'HDI', '5123456789', '3600'));
    expect(t.ok, JSON.stringify(t)).toBe(false); expect(t.duplicado, JSON.stringify(t)).toBeDefined(); expect(t.duplicado[0]).toMatchObject({ mesmoServico: true, sinistro: '5123456789', ordem: '3501', particular: false });
    expect(t.faltas).toEqual(['Já existe card deste mesmo sinistro: ZZT9P21 GOL BRANCO HDI (EM COTAÇÃO). Atualize aquele card.']);
    const o = f.vdf_salvar('t', pedido('ZZT9P21', 'PARTICULAR', '', '', '3501'));   // sem sinistro, mesma O.S.
    expect(o.duplicado[0].mesmoServico).toBe(true); expect(o.faltas[0]).toBe('Já existe card deste mesmo serviço (mesmo nº da O.S.): ZZT9P21 GOL BRANCO HDI (EM COTAÇÃO). Atualize aquele card.');
    const x = f.vdf_salvar('t', pedido('ZZT9P21', 'SEGURADORA', 'HDI', '7700099911', '3600'));
    expect(x.ok).toBe(false); expect(x.duplicado[0].mesmoServico).toBe(false);
    expect(x.faltas).toEqual(['Já existe card desta placa, mas é de outro serviço (sinistro 5123456789): ZZT9P21 GOL BRANCO HDI (EM COTAÇÃO). Para abrir o card deste sinistro, confirme criar outro card.']);
    const d = f.vdf_salvar('t', pedido('ZZT9P21', 'PARTICULAR', '', '', ''));   // pedido sem sinistro e sem O.S.: não dá para dizer
    expect(d.duplicado[0].mesmoServico).toBeNull(); expect(d.faltas).toEqual(['Já existe card aberto com esta placa/chassi: ZZT9P21 GOL BRANCO HDI (EM COTAÇÃO). Atualize esse card ou confirme que quer criar outro.']);
    expect(Object.keys(W.cards).length).toBe(n0);   // QUANDO recusa não mudou: nada foi criado em nenhum dos casos
    // card particular × pedido de seguradora com sinistro: outro serviço; e o criarMesmoAssim continua sendo o que cria
    const b = mk({ patch: CAMPO }); b.W.novoCard('ZZT9P22 GOL BRANCO PARTICULAR', cab('ZZT9P22', PART), 'ENTREGUES'); b.W.user('jeziel');
    const y = b.f.vdf_salvar('t', pedido('ZZT9P22', 'SEGURADORA', 'HDI', '5123456789', '3600'));
    expect(y.duplicado[0]).toMatchObject({ mesmoServico: false, particular: true });
    expect(y.faltas[0]).toBe('Já existe card desta placa, mas é de outro serviço (particular): ZZT9P22 GOL BRANCO PARTICULAR (ENTREGUES). Para abrir o card deste sinistro, confirme criar outro card.');
    const z = b.f.vdf_salvar('t', pedido('ZZT9P22', 'SEGURADORA', 'HDI', '5123456789', '3600', { criarMesmoAssim: true }));
    expect(z.duplicado).toBeUndefined(); expect(Object.keys(b.W.cards).length).toBe(2);
  });
  it('31/12 (Weslley: "por O.S."): particular é um card por O.S. — outra O.S. cria o card sem recusa; mesma O.S. recusa; sem o nº em um dos lados, como sempre', () => {
    const { W, f } = mk({ patch: CAMPO }), n = () => Object.keys(W.cards).length;
    W.novoCard('ZZT9P30 GOL BRANCO PARTICULAR', cab('ZZT9P30', PART), 'ENTREGUES', { customFieldItems: ordem(2008) });
    W.novoCard('ZZT9P30 GOL BRANCO PARTICULAR', cab('ZZT9P30', PART), 'ENTREGUES', { customFieldItems: ordem(2245) });
    W.user('jeziel'); const n0 = n();
    // a busca da placa mostra os dois, cada um com a sua O.S. (é o que a tela tem para dizer "outra O.S.")
    expect(f.vdf_buscarPlaca('t', 'ZZT9P30', '').map((c: any) => [c.particular, c.ordem])).toEqual([[true, '2008'], [true, '2245']]);
    // mesma O.S. de um deles: recusa como sempre, dizendo qual é o card e qual é de outra O.S.
    const m = f.vdf_salvar('t', pedido('ZZT9P30', 'PARTICULAR', '', '', '2245'));
    expect(m.ok).toBe(false); expect(m.duplicado.map((c: any) => c.mesmoServico)).toEqual([false, true]); expect(m.faltas).toEqual(['Já existe card deste mesmo serviço (mesmo nº da O.S.): ZZT9P30 GOL BRANCO PARTICULAR (ENTREGUES). Atualize aquele card.']);
    // sem nº da ordem no pedido: indefinido → recusa de sempre
    const s = f.vdf_salvar('t', pedido('ZZT9P30', 'PARTICULAR', '', '', ''));
    expect(s.ok).toBe(false); expect(s.duplicado.map((c: any) => c.mesmoServico)).toEqual([null, null]); expect(n()).toBe(n0);
    // O.S. nova (3350): outro serviço — o card nasce sem pedir confirmação
    const o = f.vdf_salvar('t', pedido('ZZT9P30', 'PARTICULAR', '', '', '3350'));
    expect(o.ok, JSON.stringify(o)).toBe(true); expect(o.duplicado).toBeUndefined(); expect(n()).toBe(n0 + 1);
    // um dos cards da placa sem nº da ordem: dúvida → recusa, com o texto separando o que é de outra O.S.
    const b = mk({ patch: CAMPO }); b.W.novoCard('ZZT9P31 GOL BRANCO PARTICULAR', cab('ZZT9P31', PART), 'ENTREGUES', { customFieldItems: ordem(2008) }); b.W.novoCard('ZZT9P31 GOL BRANCO PARTICULAR', cab('ZZT9P31', PART), 'EM COTAÇÃO'); b.W.user('jeziel');
    const d = b.f.vdf_salvar('t', pedido('ZZT9P31', 'PARTICULAR', '', '', '3350'));
    expect(d.ok).toBe(false); expect(d.duplicado.map((c: any) => c.mesmoServico)).toEqual([false, null]);
    expect(d.faltas).toEqual(['Já existe card desta placa, mas é de outro serviço (particular, O.S. 2008): ZZT9P31 GOL BRANCO PARTICULAR (ENTREGUES). Para abrir o card desta O.S., confirme criar outro card.', 'Já existe card aberto com esta placa/chassi: ZZT9P31 GOL BRANCO PARTICULAR (EM COTAÇÃO). Atualize esse card ou confirme que quer criar outro.']);
    // card de SEGURADORA com outra O.S. × pedido particular: não afrouxa (dúvida, recusa de sempre)
    const g = mk({ patch: CAMPO }); g.W.novoCard('ZZT9P32 GOL BRANCO HDI', cab('ZZT9P32', SEG()), 'EM COTAÇÃO', { customFieldItems: ordem(2008) }); g.W.user('jeziel');
    const h = g.f.vdf_salvar('t', pedido('ZZT9P32', 'PARTICULAR', '', '', '3350')); expect(h.ok).toBe(false); expect(h.duplicado[0].mesmoServico).toBeNull();
    // o robô não olha O.S.: nada muda para ele
    expect(g.f.vdf_classeServico_({ particular: true, ordem: '2008', sinCands: [] }, { sinistro: '' })).toBe('');
  });
  it('31/12 (revisão): Nº da O.S. com mais de um número não vira "outra O.S."; "2.008" e " 2 008 " valem 2008; pedido de vidro fica na dúvida', () => {
    const txt = (v: string) => [{ idCustomField: 'cfOrdem', value: { text: v } }];
    const caso = (doCard: string, doPedido: string, seg = '') => { const { W, f } = mk({ patch: CAMPO.replace("tipo:'number'", "tipo:'text'") }); W.novoCard('ZZT9P40 GOL BRANCO PARTICULAR', cab('ZZT9P40', PART), 'ENTREGUES', { customFieldItems: txt(doCard) }); W.user('jeziel');
      const r = f.vdf_salvar('t', pedido('ZZT9P40', 'PARTICULAR', seg, '', doPedido)); return r.ok ? 'CRIOU' : (r.duplicado ? String(r.duplicado[0].mesmoServico) : JSON.stringify(r)); };
    // algum número em comum = mesma O.S. (recusa, "atualize aquele card")
    for (const [c, p] of [['2008/2', '2008'], ['2008', '2008 e 2009'], ['2008', '2.008'], ['2.008', '2008'], ['2008', ' 2 008 '], ['02008', '2008'], ['2008', '2008']]) expect(caso(c, p), c + ' × ' + p).toBe('true');
    // mais de um número em algum lado e nenhum em comum = dúvida (recusa de sempre)
    for (const [c, p] of [['2008/2', '3350'], ['2008', '3350 e 3496'], ['2008-2245', '3350/1']]) expect(caso(c, p), c + ' × ' + p).toBe('null');
    // um número de cada lado, diferentes = outra O.S. (card novo sem confirmação)
    for (const [c, p] of [['2008', '3350'], ['2.008', '3.350'], ['2008', ' 3 350 ']]) expect(caso(c, p), c + ' × ' + p).toBe('CRIOU');
    // pedido de vidro não entra na regra nova
    expect(caso('2008', '3350', 'CARGLASS')).toBe('null'); expect(caso('2008', '3350', 'PILKINGTON')).toBe('null');
    const { f } = mk({ patch: CAMPO });
    expect(f.vdf_ordemNums_('2.008')).toEqual(['2008']); expect(f.vdf_ordemNums_(' 2 008 ')).toEqual(['2008']); expect(f.vdf_ordemNums_('2008/2')).toEqual(['2008', '2']); expect(f.vdf_ordemNums_('')).toEqual([]);
    expect(f.vdf_servicoDoCard_({ name: 'ZZT9P40 GOL', desc: '', customFieldItems: txt('2008/2') }).ordem).toBe('2008/2');
  });
});
