import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createRequire } from 'node:module';

// 31/12/2026, 6ª passada — cinco acertos pequenos que a avaliação independente deixou em aberto. Dados inventados.
const ler = (p: string) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const fonte = ler('apps-script/Formulario.html'), pagina = ler('powerup/formulario.html');
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const trecho = (ini: string, fim: string) => { const a = fonte.indexOf(ini); expect(a, ini).toBeGreaterThan(0); return fonte.slice(a, fonte.indexOf(fim, a) + fim.length); };

describe('1) prazo muito alto pergunta antes, sem barrar', () => {
  const alto = new Function('window', 'var PRAZO_MAX = 90; ' + trecho('function milhar(n)', '\n') + trecho('window.V2_PRAZO_ALTO = ', '\n') + '; return window.V2_PRAZO_ALTO;')({}) as (v: unknown) => string;
  it.each([['1200', '1.200 dias úteis'], ['91', '91 dias úteis'], [' 1000000 ', '1.000.000 dias úteis']])('%s avisa', (v, t) => expect(alto(v)).toBe(t));
  it.each(['90', '0', '', '3', '1,5', '-200', 'abc', null])('%s não avisa', (v) => expect(alto(v)).toBe(''));
  it('o balão pergunta com o número e oferece corrigir ou seguir', () => {
    const texto = new Function('var PRAZO_MAX = 90; ' + trecho('function textoAlto(l)', '\n') + '; return textoAlto;')() as (l: any[]) => string;
    expect(texto([{ t: '1.200 dias úteis' }])).toBe('Prazo de 1.200 dias úteis. Está certo?');
    expect(texto([{ t: 'a' }, { t: 'b' }])).toBe('2 prazos acima de 90 dias úteis. Estão certos?');
  });
  it.each(['v2afAlto', 'v2afAltoIr', 'Está certo, salvar', 'Está certo, incluir', "prazosAltos('cot', bt)", "prazosAltos('compra', bt)"])('tem %s na fonte e na página', (x) => { expect(fonte).toContain(x); expect(pagina).toContain(x); });
  // DOM mínimo: as funções do balão são as da fonte; o trecho do tratador de clique é a própria linha da fonte
  const fluxo = (cots: { forn: string; valor: string; dias: string }[]) => {
    const item = { dataset: { chave: 'P1' } }, bal: any[] = [], bts: Record<string, any> = {}, atr: Record<string, string> = {};
    const linhas = cots.map((c) => { const campos: Record<string, any> = { '.q-forn': { value: c.forn }, '.q-valor': { value: c.valor }, '.q-dias': { value: c.dias, select() {}, closest: () => null } }; const l: any = { querySelector: (q: string) => campos[q] || null, closest: (q: string) => (q === '.item' ? item : q === '.cot' ? l : null), campos }; return l; });
    const a = fonte.indexOf("var pa = prazosAltos('cot', bt);"), linha = fonte.slice(a, fonte.indexOf('\n', a)).replace(/ \}\s*$/, '');
    const cod = "var LIB_ALTO = '', PRAZO_MAX = 90, CEL = false, window = {}, focos = [];" + trecho('function milhar(n)', '\n') + trecho('window.V2_PRAZO_ALTO = ', '\n') + 'var V2_PRAZO_ALTO = window.V2_PRAZO_ALTO;'
      + trecho('function prazosAltos(k, bt)', '\n  }\n') + trecho('function chaveAlto(l)', '\n') + trecho('function textoAlto(l)', '\n') + trecho('function perguntaAlto(bt, l)', '\n  }\n')
      + 'return { focos: focos, tentar: function (bt) { var e = { preventDefault: function () {}, stopImmediatePropagation: function () {} }; ' + linha + " return 'segue'; } };";
    const api: any = new Function('$$', 'vl', 'vis', 'g', 'balao', 'V2_BALAO', 'clicar', 'irAo', 'nomeLimpoPeca', 'e2', cod)(
      (q: string) => (q === '#cotItens > .item .cot' ? linhas : []), (e: any) => (e ? String(e.value || '').trim() : ''), () => true, (id: string) => (bts[id] = bts[id] || {}),
      (id: string, _bt: any, h: string, foco: string) => { bal.push({ id, h, foco }); return { getAttribute: (k: string) => atr[k] || null, setAttribute: (k: string, v: string) => { atr[k] = v; } }; },
      { fechar() {} }, (bt: any) => { bt.resultado = api.tentar(bt); }, (x: any) => api.focos.push(x.campo), () => 'FAROL', (t: string) => t);
    return { api, bal, bts, atr, linhas, bt: { id: 'btnCotParcial' } as any };
  };
  it('pergunta uma vez, segue depois do "Está certo, salvar" e volta a perguntar se o número muda', () => {
    const x = fluxo([{ forn: 'LOVAT', valor: '10,00', dias: '1200' }, { forn: 'IMPERIAL', valor: '9,00', dias: '3' }, { forn: '', valor: '', dias: '999' }]);
    expect(x.api.tentar(x.bt)).toBeUndefined(); expect(x.bal).toHaveLength(1);
    expect(x.bal[0].h).toContain('Prazo de 1.200 dias úteis. Está certo?'); expect(x.bal[0].h).toContain('FAROL, LOVAT: <b>1.200 dias úteis</b>'); expect(x.bal[0].h).not.toContain('999'); expect(x.bal[0].foco).toBe('v2afAltoIr');
    expect(x.atr['aria-describedby']).toBe('v2afAltoL v2afAltoD'); expect(x.bal[0].h).toContain('<ul class="v2af-ul" id="v2afAltoL">');
    x.bts.v2afAltoSim.onclick(); expect(x.bt.resultado).toBe('segue'); expect(x.bal).toHaveLength(1);
    expect(x.api.tentar(x.bt)).toBe('segue');
    x.linhas[0].campos['.q-dias'].value = '1300'; expect(x.api.tentar(x.bt)).toBeUndefined(); expect(x.bal[1].h).toContain('Prazo de 1.300 dias úteis');
  });
  it('"Corrigir" leva ao campo do prazo e não envia', () => {
    const x = fluxo([{ forn: 'LOVAT', valor: '10,00', dias: '500' }]); x.api.tentar(x.bt); x.bts.v2afAltoIr.onclick();
    expect(x.api.focos).toEqual([x.linhas[0].campos['.q-dias']]); expect(x.bt.resultado).toBeUndefined();
  });
  it('dentro do limite não pergunta', () => { const x = fluxo([{ forn: 'LOVAT', valor: '10,00', dias: '90' }]); expect(x.api.tentar(x.bt)).toBe('segue'); expect(x.bal).toHaveLength(0); });
  it('a pergunta do "sem prazo" vem antes, no mesmo clique; a compra e o "alterar prazo" usam o mesmo balão', () => {
    const sem = fonte.indexOf('return perguntaPrazo(bt, sp); }'), alto = fonte.indexOf("var pa = prazosAltos('cot', bt);"); expect(sem).toBeGreaterThan(0); expect(alto - sem).toBeGreaterThan(0); expect(alto - sem).toBeLessThan(80);
    const ind = fonte.indexOf('return perguntaPrazoInd(bt, pi); }'), comp = fonte.indexOf("var pk = prazosAltos('compra', bt);"); expect(comp).toBeGreaterThan(ind);
    expect(fonte).toContain("la = ta ? [{ campo: pd, it: bx.closest('.item'), forn: '', t: ta }] : []"); expect(fonte).toContain('perguntaAlto(bt, la)');
  });
  it('kit: uma escuta só no campo e trava de 400 ms contra o Enter repetido', () => {
    expect(fonte).toContain("if (!cd.dataset.altoOuve) { cd.dataset.altoOuve = '1'; cd.addEventListener('input'"); expect(fonte).toContain('if (altoK && Date.now() - (this._altoT || 0) < 400) return;');
  });
  it('o foco do balão nasce no Corrigir (botão seguro) e nada de confirm do navegador', () => {
    const p = trecho('function perguntaAlto(bt, l)', '\n  }\n');
    expect(p).toContain("'v2afAltoIr');"); expect(p).toContain('irAo({ campo: c0 })'); expect(p).not.toMatch(/\b(alert|confirm|prompt)\(/);
  });
});

describe('2) menor cotação não mistura parte de kit com avulsa', () => {
  const { f } = mk({});
  const menor = (pecas: any[], cots: any[]) => f.vd_menorCotacaoPorPeca_(pecas, cots) as Record<string, number>;
  const P = [{ chave: 'A', q: 1 }, { chave: 'B', q: 1 }, { chave: 'C', q: 1 }];
  const kit = (id: string, chave: string, valor: number) => ({ chave, valor, kit: { id, total: 0, n: 2 } });
  const soma = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
  it('kit 30 + 70 contra avulsas 50 + 60: vale o kit inteiro (100), nunca 30 + 60', () => {
    const m = menor(P, [kit('K1', 'A', 30), kit('K1', 'B', 70), { chave: 'A', valor: 50 }, { chave: 'B', valor: 60 }, { chave: 'C', valor: 10 }]);
    expect(m).toEqual({ A: 30, B: 70, C: 10 }); expect(soma(m)).toBe(110);
  });
  it('avulsas mais baratas que o kit: valem as avulsas', () => expect(menor(P, [kit('K1', 'A', 30), kit('K1', 'B', 70), { chave: 'A', valor: 40 }, { chave: 'B', valor: 45 }])).toEqual({ A: 40, B: 45 }));
  it('falta a avulsa de uma peça: vale o kit (não dá para comparar)', () => expect(menor(P, [kit('K1', 'A', 30), kit('K1', 'B', 70), { chave: 'A', valor: 5 }])).toEqual({ A: 30, B: 70 }));
  it('a quantidade da peça entra na comparação', () => {
    const Q = [{ chave: 'A', q: 3 }, { chave: 'B', q: 1 }];   // kit: 3×30 + 70 = 160 · avulsas: 3×20 + 90 = 150
    expect(menor(Q, [kit('K1', 'A', 30), kit('K1', 'B', 70), { chave: 'A', valor: 20 }, { chave: 'B', valor: 90 }])).toEqual({ A: 20, B: 90 });
  });
  it('dois kits que dividem uma peça não entram juntos', () => {
    const m = menor(P, [kit('K1', 'A', 10), kit('K1', 'B', 10), kit('K2', 'B', 5), kit('K2', 'C', 5), { chave: 'A', valor: 100 }, { chave: 'B', valor: 100 }, { chave: 'C', valor: 8 }]);
    expect(m).toEqual({ A: 10, B: 10, C: 8 });   // K1 + avulsa de C = 28; K2 + avulsa de A = 110; misturar K1 e K2 daria 20 e não existe
  });
  it('sem kit continua o menor de cada peça; peça sem cotação fica de fora', () => expect(menor(P, [{ chave: 'A', valor: 9 }, { chave: 'A', valor: 7 }, { chave: 'C', valor: NaN }])).toEqual({ A: 7 }));
  it('kit órfão (a outra peça ficou indisponível e saiu das cotações): a linha que sobrou não conta', () => {
    const o = { chave: 'B', valor: 200, kit: { id: 'K1', total: 1000, n: 2 } };
    expect(menor(P, [o, { chave: 'A', valor: 500 }, { chave: 'B', valor: 600 }])).toEqual({ A: 500, B: 600 });   // antes: 500 + 200 = 700
    expect(menor(P, [o, { chave: 'A', valor: 500 }])).toEqual({ A: 500 });   // sem avulsa, a peça do kit órfão fica sem preço
  });
  it('kit com peça que não está mais no pedido não conta', () => {
    const k3 = (chave: string, valor: number) => ({ chave, valor, kit: { id: 'K9', total: 90, n: 3 } });
    expect(menor(P.slice(0, 2), [k3('A', 30), k3('B', 30), k3('Z', 30), { chave: 'A', valor: 50 }, { chave: 'B', valor: 60 }])).toEqual({ A: 50, B: 60 });
    expect(menor(P.slice(0, 2), [k3('A', 30), k3('B', 30), { chave: 'A', valor: 50 }, { chave: 'B', valor: 60 }])).toEqual({ A: 50, B: 60 });   // o kit declara 3 peças e só 2 linhas chegaram
  });
  it('diz em quais peças o kit é o caminho mais barato', () => {
    const kd: Record<string, string> = {}; f.vd_menorCotacaoPorPeca_(P, [kit('K1', 'A', 30), kit('K1', 'B', 70), { chave: 'A', valor: 50 }, { chave: 'B', valor: 60 }, { chave: 'C', valor: 10 }], kd);
    expect(kd).toEqual({ A: 'K1', B: 'K1' });
  });
  const CAB = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** HDI\n\n**PEÇAS:**\n';
  const COTS = (kA: string, kB: string, aA: string, aB: string) => '\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ ' + kA + ' - 3 dias úteis - 🧩 KIT K1 R$ 1.000,00 (2 peças)\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ ' + kB + ' - 3 dias úteis - 🧩 KIT K1 R$ 1.000,00 (2 peças)'
    + '\n**LOVAT**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ ' + aA + ' - 2 dias úteis\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ ' + aB + ' - 2 dias úteis';
  const totais = (pecas: string, cots: string) => { const { W, f: g } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO HDI', CAB + pecas + '\n\n_Orçamento importado (CILIA)_' + cots, 'EM COTAÇÃO'); W.user('comprasunity'); return g.vdf_carregarCard('t', c.shortLink); };
  it('no card, seguradora × particular: cada grupo recebe a sua parte do caminho escolhido', () => {
    const pecas = '1. 5U0941005 | FAROL DIREITO | ORIGINAL\n2. 5U0941006 | FAROL ESQUERDO | ORIGINAL | PARTICULAR @fulano';
    const k = totais(pecas, COTS('300,00', '700,00', '500,00', '600,00')).totais;   // kit 1.000 < avulsas 1.100
    expect([k.seg.cot, k.part.cot, k.tot.cot]).toEqual([300, 700, 1000]); expect(k.menor).toEqual({ '5U0941005': { v: 300, kit: 'K1' }, '5U0941006': { v: 700, kit: 'K1' } });
    const a = totais(pecas, COTS('300,00', '700,00', '500,00', '400,00')).totais;   // avulsas 900 < kit 1.000
    expect([a.seg.cot, a.part.cot, a.tot.cot]).toEqual([500, 400, 900]); expect(a.menor['5U0941006']).toEqual({ v: 400, kit: '' });
  });
  it('no card, quantidade 2 numa das peças', () => {
    const pecas = '1. 5U0941005 | FAROL DIREITO | ORIGINAL | QTD 2\n2. 5U0941006 | FAROL ESQUERDO | ORIGINAL';
    expect(totais(pecas, COTS('300,00', '400,00', '250,00', '600,00')).totais.tot.cot).toBe(1000);   // kit 2×300 + 400 = 1.000 · avulsas 2×250 + 600 = 1.100
    expect(totais(pecas, COTS('300,00', '400,00', '150,00', '600,00')).totais.tot.cot).toBe(900);    // avulsas 2×150 + 600 = 900
  });
  it('a tela usa a conta do robô no selo "menor preço" e no balão da autorização', () => {
    const selo = new Function(trecho('function seloMenorKit(orig, ref)', '\n  }\n') + '; return seloMenorKit;')() as (o: any, r: any) => (l: any[]) => (q: any, t?: boolean) => string;
    const classico = (l: any[]) => (q: any, t?: boolean) => { const m = Math.min(...l.map((x) => x.valor)); return (q.valor === m ? (t ? ' 💲menor preço' : '<span class="selo preco">💲 menor preço</span>') : '') + (t ? ' ⏱menor prazo' : ''); };
    const kA = { chave: 'A', valor: 300, kit: { id: 'K1' } }, aA = { chave: 'A', valor: 500 }, kB = { chave: 'B', valor: 700, kit: { id: 'K1' } }, aB = { chave: 'B', valor: 400 };
    const avulsas = selo(classico, () => ({ A: { v: 500, kit: '' }, B: { v: 400, kit: '' } }));   // avulsas (900) ganham do kit (1.000)
    expect(avulsas([kA, aA])(kA)).toBe(''); expect(avulsas([kA, aA])(aA)).toContain('menor preço'); expect(avulsas([kA, aA])(aA, true)).toBe(' 💲menor preço ⏱menor prazo');
    const comKit = selo(classico, () => ({ A: { v: 300, kit: 'K1' }, B: { v: 700, kit: 'K1' } }));    // kit ganha
    expect(comKit([kB, aB])(kB)).toContain('menor preço'); expect(comKit([kB, aB])(aB)).toBe('');
    expect(selo(classico, () => null)([kB, aB])(aB)).toContain('menor preço');   // sem a conta do robô, o selo de sempre
    expect(selo(classico, () => ({ C: { v: 1, kit: '' } }))([{ chave: 'C', valor: 1 }, { chave: 'C', valor: 2 }])({ chave: 'C', valor: 1 })).toContain('menor preço');
    expect(fonte).toContain('if (ref && q && q.kit) { if (ref.kit !== q.kit.id) kitsEsc[q.kit.id] = q.fornecedor; return; }'); expect(fonte).toContain("' (menor, sem o kit: '");
  });
  it('no card: o total da lateral segue a regra', () => {
    const { W, f: g } = mk({});
    const desc = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** HDI\n\n**PEÇAS:**\n1. 5U0941005 | FAROL DIREITO | ORIGINAL\n2. 5U0941006 | FAROL ESQUERDO | ORIGINAL\n\n_Orçamento importado (CILIA)_'
      + '\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ 300,00 - 3 dias úteis - 🧩 KIT K1 R$ 1.000,00 (2 peças)\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ 700,00 - 3 dias úteis - 🧩 KIT K1 R$ 1.000,00 (2 peças)'
      + '\n**LOVAT**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ 500,00 - 2 dias úteis\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ 600,00 - 2 dias úteis';
    const c = W.novoCard('ABC1D23 GOL BRANCO HDI', desc, 'EM COTAÇÃO'); W.user('comprasunity');
    const card = g.vdf_carregarCard('t', c.shortLink);
    expect(card.cotacoes.cotacoes.filter((q: any) => q.kit).length).toBe(2);
    expect(card.totais.tot.cot).toBe(1000);   // antes: 300 (kit) + 600 (avulsa) = 900, compra que não existe
  });
});

describe('3) prazo das avulsas no quadro do kit', () => {
  const conj = new Function(trecho('function prazoTx(d)', '\n') + trecho('function prazoConj(ds)', '\n  }\n') + '; return prazoConj;')() as (d: unknown[]) => string;
  it('só uma sem prazo: diz o maior das outras e quantas faltam', () => expect(conj(['5', '', 2])).toBe('até 5 dias úteis · 1 peça sem prazo'));
  it('duas sem prazo', () => expect(conj([1, '', null])).toBe('até 1 dia útil · 2 peças sem prazo'));
  it('todas com prazo: o maior', () => expect(conj(['3', 7, 0])).toBe('7 dias úteis'));
  it('nenhuma com prazo: só "sem prazo"', () => expect(conj(['', undefined])).toBe('sem prazo'));
  it('o quadro usa esse texto', () => { expect(fonte).toContain("(melhor cotação de cada peça) · ' + e2(c.txB)"); expect(pagina).toContain('e2(c.txB)'); });
});

describe('4) balão da compra diz para onde volta cada peça indisponível', () => {
  it('texto por peça, sem o "ou"', () => {
    expect(fonte).not.toContain('volta para cotação ou autorização');
    const a = fonte.indexOf('var temNova = function (it) {'), b = fonte.indexOf('var misto = ', a), fim = fonte.indexOf('\n', b);
    const textos = new Function('ind', fonte.slice(a, fim) + ' return ind.map(function (it) { return dest(it, misto); });') as (ind: any[]) => string[];
    const peca = (forn: string | null) => ({ querySelector: () => (forn === null ? null : { value: forn }) });
    expect(textos([peca('LOVAT'), peca('IMPERIAL')])).toEqual(['volta para autorização, com a cotação nova', 'volta para autorização, com a cotação nova']);
    expect(textos([peca('  '), peca(null)])).toEqual(['volta para cotação', 'volta para cotação']);
    expect(textos([peca('LOVAT'), peca('')])).toEqual(['cotação nova guardada; vai para autorização depois de cotar a outra', 'volta para cotação']);
  });
  it('é a regra do robô: alguma peça sem cotação nova leva o card para EM COTAÇÃO', () => expect(ler('apps-script/FormularioServidor.gs')).toContain('var destino = (!temNova || semNova) ? VD.LISTA_COTACAO'));
  it('está na página publicada', () => expect(pagina).toContain('volta para autorização, com a cotação nova'));
});

describe('5) aviso rápido não cobre a barra do topo', () => {
  const topo = new Function(trecho('function topoAviso(r, alt)', '\n') + '; return topoAviso;')() as (r: any, alt?: number) => number;
  it('no celular nasce 8 px abaixo da barra; sem barra, no lugar de sempre', () => { expect(topo({ bottom: 63.6 }, 800)).toBe(72); expect(topo(null, 800)).toBe(12); expect(topo({ bottom: 0 }, 800)).toBe(12); });
  it('piso de 12 px e teto de 40% da altura da janela', () => { expect(topo({ bottom: 300 }, 500)).toBe(200); expect(topo({ bottom: 2 }, 500)).toBe(12); });
  it('só o celular muda de lugar; some por inteiro quando fechado; não segura o toque', () => {
    expect(fonte).toContain('html.v2toque.v2af #v2toast{top:var(--v2af-tt,12px)}'); expect(fonte).toContain('html.v2toque.v2af #v2toast:not(.on){transform:translateY(-8px);opacity:0;visibility:hidden;'); expect(fonte).not.toContain('translateY(calc(-100% - var(--v2af-tt');   // entra sem atravessar a barra do topo
    expect(fonte).not.toContain('html.v2af #v2toast{top:'); expect(fonte).toContain('html.v2af #v2toast{pointer-events:none}'); expect(fonte).toContain('if (!CEL) return;   // no computador o aviso fica à direita');
    expect(pagina).toContain('--v2af-tt');
  });
  it('no computador não sai da tela estreita', () => expect(fonte).toContain('html.v2pc.v2af #v2toast{max-width:calc(100vw - 24px);box-sizing:border-box}'));
  it('continua sendo aviso para o leitor de tela', () => expect(fonte).toContain("if (!t.getAttribute('role')) { t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); }"));
});

describe('3ª rodada (navegador real): quadro do kit e balões', () => {
  it('rádio do quadro "Kit ou avulsas?" (em #autItens, fora de .item) não dá erro; rádio da peça continua valendo', () => {
    const a = fonte.indexOf("if (r && r.type === 'radio' && r.closest('#autItens')) { var itR"), ini = fonte.lastIndexOf('function (e) {', a), fim = fonte.indexOf('}, true);', a);
    expect(a).toBeGreaterThan(0);
    let n = 0; const trata = new Function('totalAut', 'return ' + fonte.slice(ini, fim) + '};')(() => { n++; }) as (e: any) => void;
    const item = { dataset: { jaSem: '1' } as Record<string, string> };
    const radio = (dentro: boolean) => ({ type: 'radio', closest: (q: string) => (q === '#autItens' ? {} : q === '.item' && dentro ? item : null) });
    expect(() => trata({ target: radio(false) })).not.toThrow(); expect(n).toBe(0); expect(item.dataset.jaSem).toBe('1');
    trata({ target: radio(true) }); expect(n).toBe(1); expect(item.dataset.jaSem).toBeUndefined();
    expect(fonte).not.toContain("delete r.closest('.item').dataset.jaSem");
  });
  it('quadro do kit: corpo com rolagem e botões fora dele, nos dois aparelhos', () => {
    for (const x of ['#v2ktBal{display:flex;flex-direction:column;overflow:hidden !important;box-sizing:border-box}', 'html.v2pc #v2ktBal{max-height:calc(100vh - 16px) !important}', 'html.v2toque #v2ktBal{max-height:90vh !important}', '#v2ktBal > .v2kt-corpo{flex:1 1 auto;min-height:0;overflow-y:auto', "corpo.className = 'v2kt-corpo'", 'if (n !== bts0) corpo.appendChild(n);']) { expect(fonte).toContain(x); expect(pagina).toContain(x); }
    expect(fonte).not.toContain('#v2ktBal > .bts{position:sticky');
  });
  it('prazo do kit com ponto de milhar na linha pendente e no quadro da autorização, igual ao balão', () => {
    const tx = new Function(trecho('function prazoTx(d)', '\n') + '; return prazoTx;')() as (d: unknown) => string;
    expect([tx('1200'), tx(1200), tx('1'), tx('90'), tx('')]).toEqual(['1.200 dias úteis', '1.200 dias úteis', '1 dia útil', '90 dias úteis', 'sem prazo']);
    expect(fonte).toContain("(k.dias !== '' ? ' · ' + e2(prazoTx(k.dias)) : ' · sem prazo')");
  });
  it('balão "o kit só se compra inteiro" abre com o foco no Cancelar', () => expect(fonte).toContain("id=\"v2afKitPNao\">Cancelar</button></div>', 'v2afKitPNao');"));
});

describe('4ª rodada (acabamentos depois da 2ª conferência no ar)', () => {
  it('prazo com 4 dígitos ou mais ganha ponto de milhar no texto da tela; o resto fica igual', () => {
    const tx = new Function(trecho('function milharTx(v)', '\n') + '; return milharTx;')() as (v: string) => string;
    expect(tx('LOVAT - R$ 1.250,00 - 1200 dias úteis')).toBe('LOVAT - R$ 1.250,00 - 1.200 dias úteis');
    expect(tx('1200 dias úteis · 15000 d.u. · 1000 dia útil')).toBe('1.200 dias úteis · 15.000 d.u. · 1.000 dia útil');
    for (const igual of ['900 dias úteis', '1.200 dias úteis', 'R$ 1200,00 em 3 dias úteis', 'código 12345 dias', '10,1200 dias úteis']) expect(tx(igual)).toBe(igual);
    expect(fonte).toContain('OPTION|SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.tagName)) continue; var t = milharTx(v)');
  });
  it.each(['> div > .rodape button{white-space:normal !important', '> .abas.v2af-mais::after{content:"";position:sticky', "ab.classList.toggle('v2af-mais', mais)"])('celular: tem %s', (x) => { expect(fonte).toContain(x); expect(pagina).toContain(x); });
});

describe('5ª rodada: botão da lateral parado, kit pela metade, abas e previsão', () => {
  it('lateral do computador: nasce com folga, só cresce, nunca passa da altura máxima', () => {
    const alt = new Function('var FOLGA_LADO = 72; ' + trecho('function alturaLado(natural, maxima, guardada)', '\n') + '; return alturaLado;')() as (n: number, m: number, g: number) => number;
    expect(alt(500, 641, 0)).toBe(572);    // abertura: altura natural + folga
    expect(alt(600, 641, 0)).toBe(641);    // janela baixa: fica na altura máxima desde a abertura (o botão já nasce no pé)
    expect(alt(430, 641, 572)).toBe(572);  // o resumo encolheu (modo apertado): a lateral não encolhe, o botão não sobe
    expect(alt(560, 641, 572)).toBe(572);  // apareceu aviso em cima: cabe na folga
    expect(alt(700, 641, 572)).toBe(641);  // passou da folga: cresce até o máximo e para
  });
  it('a linha "Alterações não salvas" tem o lugar guardado e os botões ficam no pé; o remendo da margem saiu', () => {
    for (const x of ['html.v2pc.v2af #v2cLado > #v2cAcoes{margin-top:auto}', 'html.v2pc.v2af #v2cLado #v2cEstado:empty{display:flex !important;visibility:hidden}', 'html.v2pc.v2af #v2cLado #v2cEstado{min-height:34px']) { expect(fonte).toContain(x); expect(pagina).toContain(x); }
    expect(fonte).not.toContain('margemBotoes'); expect(fonte).not.toContain('ac.style.marginTop');
  });
  const kitF = new Function(trecho('function kitFaltando(itens)', '\n  }\n') + '; return kitFaltando;')() as (i: any[]) => any[];
  const K = (v: number) => ({ fornecedor: 'IMPERIAL', valor: v, kit: { id: 'K1', total: 1000, n: 2 } }), AV = { fornecedor: 'LOVAT', valor: 500 };
  const peca = (o: object) => ({ aberta: false, comprada: false, cots: [K(300), AV], sel: '', ...o });
  it('kit: uma peça marcada pelo kit e a outra em "ainda não comprar" avisa antes', () => {
    const a = peca({ sel: '0' }), b = peca({}), r = kitF([a, b]);
    expect(r).toHaveLength(1); expect(r[0].comprar).toEqual([a]); expect(r[0].falta).toEqual([b]); expect(r[0].forn).toBe('IMPERIAL');
  });
  it('kit: não avisa com as duas juntas, com as duas para depois, com a outra já comprada, indisponível ou comprando avulsa', () => {
    expect(kitF([peca({ sel: '0' }), peca({ sel: '0' })])).toEqual([]); expect(kitF([peca({}), peca({})])).toEqual([]);
    expect(kitF([peca({ sel: '0' }), peca({ comprada: true })])).toEqual([]); expect(kitF([peca({ sel: '0' }), peca({ aberta: true })])).toEqual([]);
    expect(kitF([peca({ sel: '1' }), peca({})])).toEqual([]); expect(kitF([peca({ sel: '0' }), peca({ cots: [AV] })])).toEqual([]);
  });
  it('kit: texto do balão, só "Voltar" (com o foco) e nada de enviar; vale no Enviar e no Salvar parcial', () => {
    const tx = new Function(trecho('function textoKitFalta(n)', '\n') + '; return textoKitFalta;')() as (n: number) => string;
    expect(tx(2)).toBe('Compre as duas juntas ou deixe as duas para depois.'); expect(tx(3)).toBe('Compre todas juntas ou deixe todas para depois.');
    const p = trecho('function perguntaKitFalta(bt, l)', '\n  }\n');
    expect(p).toContain(': <b>ainda não comprar</b></li>'); expect(p).toContain(': <b>marcada para comprar pelo kit</b></li>'); expect(p).toContain('id="v2afKitFNao">Voltar</button></div>\', \'v2afKitFNao\');'); expect(p).not.toContain('clicar(bt)');
    expect(fonte).toContain("(!parc || s0.dataset.v2tocado === '1')"); expect(fonte).toContain('return perguntaKitFalta(bt, kf); }');
  });
  it('celular: sombra também na borda esquerda quando há aba escondida desse lado', () => { for (const x of ['> .abas.v2af-menos::before{content:"";position:sticky;left:-12px', "ab.classList.toggle('v2af-menos', menos)"]) { expect(fonte).toContain(x); expect(pagina).toContain(x); } });
  it('previsão em outro ano (ou a mais de 11 meses) sai com o ano', () => {
    const pv = new Function(trecho('function v2PrevData(txt, iso, hoje)', '\n}\n') + '; return v2PrevData;')() as (t: string, i: string, h: Date) => string;
    const hoje = new Date(2026, 11, 31);
    expect(pv('04/02', '2027-02-04', hoje)).toBe('04/02/2027'); expect(pv('15/12 · atrasada', '2026-12-15', hoje)).toBe('15/12');
    expect(pv('20/01', '2026-01-20', hoje)).toBe('20/01/2026'); expect(pv('04/02', '', hoje)).toBe('04/02'); expect(pv('10/03', '2026-03-10', new Date(2026, 1, 1))).toBe('10/03');
    expect(fonte.split('v2PrevData(r.dueTxt, r.dueIso)').length).toBe(3);
  });
});

describe('6ª rodada: lateral dentro da janela, kit antes de tudo, ano na linha "Comprado de"', () => {
  const fn = new Function('var FOLGA_LADO = 72; ' + trecho('function alturaLado(natural, maxima, guardada)', '\n') + trecho('function cabeLado(maxCss, altJanela, topo)', '\n') + '; return { alt: alturaLado, cabe: cabeLado };')() as { alt: (n: number, m: number, g: number) => number; cabe: (m: number, j: number, t: number) => number };
  it.each([[756, 103, 687, 641], [617, 103, 548, 502], [756, 57, 687, 687], [1080, 103, 1011, 965]])('janela de %i px, lateral em y=%i: o pé fica 12 px acima do pé da janela', (jan, topo, maxCss, cabe) => {
    expect(fn.cabe(maxCss, jan, topo)).toBe(cabe); expect(topo + fn.alt(600, fn.cabe(maxCss, jan, topo), 0)).toBeLessThanOrEqual(jan - 12);
    expect(topo + fn.alt(900, fn.cabe(maxCss, jan, topo), 9999)).toBeLessThanOrEqual(jan - 12);   // nem a altura guardada passa da janela
  });
  it('usa o topo real da lateral, não uma constante', () => expect(fonte).toContain("BTL.topo = Math.max(BTL.topo || 0, Math.round(ld.getBoundingClientRect().top), parseFloat(cs.top) || 0);"));
  it('Salvar parcial: o kit pela metade é perguntado antes da pergunta das pré-marcadas', () => {
    const a = fonte.indexOf('window.V2_PRE_PARCIAL = function (bt) {'), lin = fonte.slice(a, fonte.indexOf('\n', a));
    expect(lin.indexOf('perguntaKitFalta(bt, kf0); return true;')).toBeGreaterThan(0); expect(lin.indexOf('perguntaKitFalta(bt, kf0)')).toBeLessThan(lin.indexOf('preMarcadas()'));
    expect(fonte).toContain("var parc = bt.id === 'btnCompraParcial' && !comPre;");
  });
  it('"Comprado de … previsão" ganha o ano quando a previsão do card com essa data é de outro ano', () => {
    const pc = new Function(trecho('function v2PrevData(txt, iso, hoje)', '\n}\n') + trecho('function v2PrevCard(curta, recebiveis, hoje)', '\n}\n') + '; return v2PrevCard;')() as (c: string, r: any[], h: Date) => string;
    const hoje = new Date(2026, 11, 31);
    expect(pc('04/02', [{ dueTxt: '04/02', dueIso: '2027-02-04' }, { dueTxt: '20/12 · atrasada', dueIso: '2026-12-20' }], hoje)).toBe('04/02/2027');
    expect(pc('20/12', [{ dueTxt: '20/12 · atrasada', dueIso: '2026-12-20' }], hoje)).toBe('20/12');
    expect(pc('04/02', [{ dueTxt: '04/02', dueIso: '2027-02-04' }, { dueTxt: '04/02', dueIso: '2026-02-04' }], hoje)).toBe('04/02');   // duas datas diferentes: não adivinha
    expect(pc('04/02', [], hoje)).toBe('04/02'); expect(fonte).toContain("txt(v2PrevCard(m[2]))");
  });
});

describe('7ª rodada: particular é um card por O.S. — os avisos de card existente dizem a O.S.', () => {
  const f = new Function(trecho('function notaDuplicado(c)', '\n') + trecho('function outraOs(lista, tipo, ordem)', '\n') + '; return { nota: notaDuplicado, outra: outraOs };')() as { nota: (c: any) => string; outra: (l: any[], t: string, o: string) => boolean };
  it('balão do envio: texto por card', () => {
    expect(f.nota({ mesmoServico: false, particular: true, ordem: '2105' })).toBe('outra O.S. (nº 2105)'); expect(f.nota({ mesmoServico: false, particular: true, ordem: '' })).toBe('outra O.S.');
    expect(f.nota({ mesmoServico: true, particular: true, ordem: '2105' })).toBe('mesmo serviço: atualize este card');
    expect(f.nota({ mesmoServico: null, particular: true, ordem: '2105' })).toBe(''); expect(f.nota({ mesmoServico: false, particular: false, ordem: '9' })).toBe(''); expect(f.nota(undefined)).toBe('');
  });
  it('busca da placa: "outra O.S." só com pedido particular, ordem digitada e diferente da de todos os particulares listados', () => {
    const l = [{ particular: true, ordem: '2105' }, { particular: false, ordem: '3000' }, { particular: true, ordem: '2200', arquivado: true }];
    expect(f.outra(l, 'PARTICULAR', '2300')).toBe(true); expect(f.outra(l, 'PARTICULAR', '2105')).toBe(false); expect(f.outra(l, 'PARTICULAR', '')).toBe(false);
    expect(f.outra(l, 'SEGURADORA', '2300')).toBe(false); expect(f.outra([{ particular: false, ordem: '1' }], 'PARTICULAR', '2')).toBe(false);
    expect(f.outra([{ particular: true, ordem: '' }], 'PARTICULAR', '2')).toBe(false);   // card sem nº da ordem: não dá para afirmar
  });
  it('o texto entra por textContent (escapado) e a tela clássica não muda', () => {
    for (const x of ["sp.textContent = ' · O.S. ' + String(c.ordem).trim();", "d.textContent = 'Este pedido é de outra O.S.: será um card novo.';", "sp.className = 'v2af-os'; sp.textContent = t;"]) { expect(fonte).toContain(x); expect(pagina).toContain(x); }
    expect(fonte).toContain("Atualizar o card <b>' + esc(c.nome) + '</b> — ' + esc(c.lista) + (c.porChassi ? ' (mesmo chassi, placa diferente)' : '') + '</button>';");
  });
});
