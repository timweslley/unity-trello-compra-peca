import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

// 31/12/2026 (Weslley: "corrigir os 9 graves e o visual do celular"). Guarda contra a volta dos 9 defeitos; o uso real é testado na tela.
const ler = (p: string) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const fonte = ler('apps-script/Formulario.html'), pagina = ler('powerup/formulario.html'), cfg = ler('powerup/config.js');
const bloco = fonte.slice(fonte.indexOf('AJUSTES DO FLUXO (31/12/2026,'));

// Trecho real da contagem de compras sem nota, com a página simulada.
function faltam(card: any, env?: { card: string; ids: string[] }) {
  const ini = fonte.indexOf('window.V2_NOTAS_FALTAM = function () {'), corpo = fonte.slice(ini, fonte.indexOf('\n  };', ini) + 5);
  const window: any = { CARD: card, V2_NF_ENV: env };
  return new Function('window', 'pagas', 'semNf', 'V2_NF_ENV', corpo + '; return window.V2_NOTAS_FALTAM();')(window, () => card.pagas, (_c: any, p: any) => !!p.dispensa, env);
}

describe('ajustes do fluxo', () => {
  it('a página publicada tem o mesmo bloco da fonte, com chave para desligar', () => {
    expect(bloco.length).toBeGreaterThan(20000); expect(pagina).toContain('AJUSTES DO FLUXO (31/12/2026,'); expect(cfg).toMatch(/AJUSTES_FLUXO: '(teste|todos)'/);
  });
  it('avisos em balão, nunca alert/confirm/prompt', () => expect(bloco).not.toMatch(/(^|[^.\w])(alert|confirm|prompt)\(/m));
  it.each(['v2afAbas', 'v2afAut', 'v2afRem', 'v2afRasc', 'beforeunload', 'v2afDuas', 'v2afSec', 'v2afCol', 'v2afInd'])('tem %s', (x) => expect(bloco).toContain(x));
  it('a tela final não diz mais "Nada mais a fazer"', () => expect(fonte).not.toContain('Nada mais a fazer neste card'));
  it('o erro de não comprar diz a peça', () => { expect(fonte).toContain("': escreva o motivo de não comprar'"); expect(fonte).not.toContain('Não comprar: escreva o motivo (vai para o card)'); });
  it('o rascunho não vai para o servidor', () => expect(bloco).not.toMatch(/fetch\(|XMLHttpRequest/));
});

describe('compras sem nota indicada', () => {
  const base = { shortLink: 'X', nfPecaLigada: true, notasCard: [{ id: 'n1' }], pagas: [{ id: 'a' }, { id: 'b' }, { id: 'c', dispensa: true }] };
  it('conta só a que exige nota e não tem', () => expect(faltam({ ...base, nfPecas: { a: { a: 'n1' } } })).toBe(1));
  it('nota que saiu do card não conta', () => expect(faltam({ ...base, nfPecas: { a: { a: 'n9' } } })).toBe(2));
  it('nota enviada agora já conta, só no mesmo card', () => {
    expect(faltam({ ...base, nfPecas: {} }, { card: 'X', ids: ['a', 'b'] })).toBe(0); expect(faltam({ ...base, nfPecas: {} }, { card: 'Y', ids: ['a', 'b'] })).toBe(2);
  });
  it('card que segue a regra antiga (por fornecedor) não cobra por peça', () => expect(faltam({ ...base, nfPecaLigada: false })).toBe(0));
});

describe('completado 31/12: rascunho por placa, prazo e recusas', () => {
  // o código real do rascunho, com armazenamento simulado
  function rasc(ini: Record<string, any> = {}, naTela: any[] = []) {
    const a = fonte.indexOf("var CHAVE_R = 'v2_rascunhos_pedido'"), cod = fonte.slice(a, fonte.indexOf('  window.V2_RASC_SOLTAR', a));
    const mem: Record<string, string> = {}; Object.keys(ini).forEach((k) => (mem[k] = JSON.stringify(ini[k])));
    const ls = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; } };
    const itens = naTela.map((p) => ({ querySelector: (c: string) => ({ value: p[c] || '' }) }));
    return { mem, ...new Function('localStorage', 'window', 'itensDoPedido', cod + '; return { chaveR, livreR, lerTodosR, gravarTodosR, apagarRascunho, porPlaca: window.V2_RASC_PLACA };')(ls, {}, () => itens) };
  }
  const r = (placa: string, idade = 0) => ({ quando: Date.now() - idade, campos: { placa, carro: 'X' }, itens: [] });
  it('placa completa vira a chave; incompleta fica sem placa', () => { const x = rasc(); expect(x.chaveR('abc-1d23')).toBe('ABC1D23'); expect(x.chaveR('ABC')).toBe('SEM PLACA'); });
  it('traz o rascunho do formato antigo e não perde os novos', () => {
    const x = rasc({ v2_rascunho_pedido: r('ABC1D23'), v2_rascunhos_pedido: { QWE1A23: r('QWE1A23') } });
    expect(Object.keys(x.lerTodosR()).sort()).toEqual(['ABC1D23', 'QWE1A23']); expect(x.mem.v2_rascunho_pedido).toBeUndefined();
  });
  it('apagar um não apaga o outro; vencido (3 dias) sai', () => {
    const x = rasc({ v2_rascunhos_pedido: { A: r('A'), B: r('B'), C: r('C', 4 * 86400000) } }); x.apagarRascunho('A'); expect(Object.keys(x.lerTodosR())).toEqual(['B']);
  });
  it('guarda no máximo 8, tirando os mais antigos', () => {
    const x = rasc(), m: any = {}; for (let i = 0; i < 10; i++) m['P' + i] = r('P' + i, i * 1000); x.gravarTodosR(m); expect(Object.keys(x.lerTodosR())).toHaveLength(8); expect(x.lerTodosR().P9).toBeUndefined();
  });
  it('salvar o card da mesma placa só apaga o rascunho cujas peças já estão nele (31/12, 3ª rodada)', () => {
    const ini = { v2_rascunhos_pedido: { ABC1D23: { ...r('ABC1D23'), itens: [{ codigo: '52-1', descricao: 'FAROL' }] }, 'ABC1D23#2': { ...r('ABC1D23'), itens: [{ codigo: '99', descricao: 'GRADE' }] }, QWE1A23: r('QWE1A23') } };
    const x = rasc(ini, [{ '.f-codigo': '521', '.f-desc': 'FAROL DIREITO' }]);
    expect(x.porPlaca('ABC-1D23')).toBe(1); expect(Object.keys(x.lerTodosR()).sort()).toEqual(['ABC1D23#2', 'QWE1A23']);
  });
  it.each(['V2_PREV_LOCAL', 'recusas: recusas', 'c.autRecusadas', 'segurarLado'])('tem %s', (x) => { expect(fonte).toContain(x); expect(pagina).toContain(x); });
});

describe('retirar autorização, voltar a comprar e peças já marcadas (31/12)', () => {
  it.each(['Ao salvar, a autorização desta peça é retirada', 'Continuam autorizadas', 'Voltar a comprar', 'V2_PRE_PARCIAL', 'com o fornecedor da autorização'])('tem "%s" na fonte e na página', (x) => {
    expect(fonte).toContain(x); expect(pagina).toContain(x);
  });
  it('o tratador antigo só zera as pré-marcadas depois de consultar o aviso', () => {
    const i = fonte.indexOf('V2_PRE_PARCIAL('); expect(i).toBeGreaterThan(0); expect(i).toBeLessThan(fonte.indexOf('AJUSTES DO FLUXO (31/12/2026,'));
  });
  it('a linha da cotação separa valor e prazo sem perder texto', () => {
    const m = bloco.match(/nodeValue\.replace\((\/ — \(\?=R\\\$\)\/), '\\n'\)/); expect(m).toBeTruthy();
    expect('IMPERIAL — GENUÍNO — R$ 1.305,00 — 3 dias úteis'.replace(/ — (?=R\$)/, '\n')).toBe('IMPERIAL — GENUÍNO\nR$ 1.305,00 — 3 dias úteis');
  });
});

describe('2ª rodada de avaliação (31/12)', () => {
  it('abrir card existente tira da tela a pergunta da placa e os rascunhos', () => {
    const i = fonte.indexOf('CARD_EDICAO = c.shortLink; CARD = c;'); expect(i).toBeGreaterThan(0);
    expect(fonte.slice(i, i + 220)).toContain("$('cardsPlaca').innerHTML = ''"); expect(fonte.slice(i, i + 220)).toContain("$('v2rascunho').remove()");
    expect(fonte).toContain('if (window.CARD_EDICAO) return box.remove();');
  });
  // código real dos textos finais da autorização
  const ini = fonte.indexOf('function txtSemAut(r)'), cod = fonte.slice(ini, fonte.indexOf('function enviarAutorizacao(parcial)', ini));
  const T = new Function('esc', 'fmtValor', cod + '; return { txtSemAut, txtNoCard };')((x: any) => String(x), (v: number) => 'R$ ' + v);
  it('peça retirada não é contada de novo como sem autorização', () => {
    expect(T.txtSemAut({ semAut: 1, retiradas: 1 })).toBe(''); expect(T.txtSemAut({ semAut: 3, retiradas: 1 })).toContain('Mais 2 peça(s) sem autorização'); expect(T.txtSemAut({ semAut: 2 })).toContain('2 peça(s) sem autorização');
  });
  it('total do card só aparece quando é maior que o do envio (e servidor antigo não quebra)', () => {
    expect(T.txtNoCard({ n: 1, nCard: 3, totalCard: 900 })).toContain('3 peças, R$ 900'); expect(T.txtNoCard({ n: 3, nCard: 3 })).toBe(''); expect(T.txtNoCard({ n: 3 })).toBe('');
  });
  it.each(['v2afTirou', "'Salvar notas'", 'Use dias úteis em número inteiro'])('tem %s na fonte e na página', (x) => { expect(fonte).toContain(x); expect(pagina).toContain(x); });
});

describe('3ª rodada de avaliação (31/12)', () => {
  const a = fonte.indexOf('function qtdInvalida(q)'), Q = new Function(fonte.slice(a, fonte.indexOf('function coletar()', a)) + '; return { qtdInvalida, RE_DURA };')();
  it.each([['', false], ['1', false], ['2,5', false], ['0', true], ['-1', true], ['0,5', true], ['x', true]])('quantidade "%s" inválida = %s', (q, r) => expect(Q.qtdInvalida(q)).toBe(r));
  it('quantidade e valor inválidos seguram também o Salvar parcial', () => { expect(Q.RE_DURA.test('Item 1: quantidade inválida (use 1 ou mais)')).toBe(true); expect(Q.RE_DURA.test('Item 1: valor inválido (use 12,50)')).toBe(true); expect(Q.RE_DURA.test('Item 1: falta o código')).toBe(false); });
  it('previsão antiga não aparece em item ainda sem prazo', () => {
    const i = fonte.indexOf('function semPrazoNome(it)'), f = new Function(fonte.slice(i, fonte.indexOf('\n', i)) + '; return semPrazoNome;')();
    expect(f({ nome: 'RETROVISOR - EM COTAÇÃO, AINDA SEM PRAZO' })).toBe(true); expect(f({ nome: 'RETROVISOR - RUFATO' })).toBe(false);
  });
  it('nota marcada na tela sai da conta das que faltam; "só as que chegaram"', () => {
    const i = fonte.indexOf('window.V2_NOTAS_FALTAM = function () {'), corpo = fonte.slice(i, fonte.indexOf('\n  };', i) + 5), w: any = { CARD: { shortLink: 'X', nfPecaLigada: true, notasCard: [], nfPecas: {} } };
    new Function('window', 'pagas', 'semNf', corpo)(w, () => [{ id: 'a', ok: true }, { id: 'b' }, { id: 'c', ok: true }], () => false);
    expect(w.V2_NOTAS_FALTAM()).toBe(3); expect(w.V2_NOTAS_FALTAM(['a'])).toBe(2); expect(w.V2_NOTAS_FALTAM([], true)).toBe(2);
  });
  it('robô: recusa não é "sem decisão", texto sem asteriscos e devolve o que falta', () => {
    const gs = ler('apps-script/FormularioServidor.gs'); expect(gs).toContain('semAut - recusas.length'); expect(gs).not.toContain('**💾 Salvar parcial**'); expect(gs).toContain('faltasCard:');
  });
  it('parcial que já está completo ("ok" do robô) não diz FALTA DADOS; quantidade inválida não vira "Falta quantidade inválida"', () => {
    expect(fonte).toContain("!/→|volta para|continua em|^ok$/.test(r.acao || '')"); expect(pagina).toContain("continua em|^ok$/");
    expect(fonte).toContain("inv = l.filter(function (x) { return /inválid/.test(x); })");
  });
  it.each(['v2afParc', 'v2afFaParc', 'v2cpTodas', 'V2_KITS', 'v2confSeg', 'Completar o pedido'])('tem %s na fonte e na página', (x) => { expect(fonte).toContain(x); expect(pagina).toContain(x); });
});
