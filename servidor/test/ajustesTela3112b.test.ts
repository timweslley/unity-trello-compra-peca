import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

// 31/12/2026, 4ª rodada (reavaliação de computador, celular e robô): o que foi corrigido na tela não volta. O uso real é testado no navegador.
const ler = (p: string) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const fonte = ler('apps-script/Formulario.html'), pagina = ler('powerup/formulario.html');
const funcao = (nome: string) => { const a = fonte.indexOf('function ' + nome + '('); expect(a).toBeGreaterThan(0); return fonte.slice(a, fonte.indexOf('\n}', a) + 2); };

describe('4ª rodada: tela final do pedido lista tudo o que falta', () => {
  const lista = (r: any, p: any, faltas: string[]) => new Function('window', 'V2_PARC_FALTAS', 'r', 'p', funcao('faltasFinal') + '; return faltasFinal(r, p);')({ V2_PARC_FALTAS: faltas }, faltas, r, p) as string[];
  it('parcial: separa os dados do carro, sem repetir, e junta a ordem que só o servidor cobra', () => {
    const l = lista({ faltasCard: ['Chassi', 'Nº da ordem (Databox)'] }, { parcial: true }, ['Dados do carro: falta unidade, carro (nome curto, para o título), chassi', 'Inclua pelo menos uma peça', 'item 2: código', 'item 2: código']);
    expect(l).toEqual(['unidade', 'carro (nome curto, para o título)', 'chassi', 'nenhuma peça lançada', 'peça 2: código', 'Nº da ordem (Databox)']);
  });
  it('envio normal: vale o que o cartão devolveu', () => expect(lista({ faltasCard: ['Modelo do carro'] }, {}, ['x'])).toEqual(['Modelo do carro']));
  it('sem corte em seis linhas', () => { expect(fonte).not.toContain('ult.faltas.slice(0, 6)'); expect(fonte).not.toContain('faltasCard.slice(0, 6)'); });
});

describe('4ª rodada: compra e autorização dizem o nome da peça', () => {
  const it0 = (o: any) => ({ dataset: { chave: o.chave, aut: o.aut || '' }, nome: o.chave, querySelector: (s: string) => (s === '.k-sel' ? { value: '' } : s === '.k-agora' && o.agora ? {} : null) });
  const semAut = (card: any, its: any[], foram: string[]) => new Function('CARD', '$', 'nomeLimpoPeca', 'foram', funcao('semAutNaCompra') + '; return semAutNaCompra(foram);')(card, () => ({ children: its }), (i: any) => i.nome, foram);
  const its = [it0({ chave: 'A', aut: '1' }), it0({ chave: 'B' }), it0({ chave: 'C', agora: true }), it0({ chave: 'D' })];
  it('peça recusada aparece; comprada agora e autorizada não', () => expect(semAut({ autorizadas: ['A'] }, its, ['D'])).toEqual(['B']));
  it('card sem autorização nenhuma não acusa', () => expect(semAut({ autorizadas: [] }, its, [])).toEqual([]));
  it.each(['txtForaAut(comprou)', 'nomesIndisp()', 'txtSemAutCompra(semAutN)', 'r.nadaNovo'])('usa %s', (x) => expect(fonte).toContain(x));
});

describe('4ª rodada: perguntas e bloqueios', () => {
  it.each(['v2afPrz', 'v2afIndJun', 'v2afColDuas', 'v2nfp-todas', 'V2_PARC_DURAS', 'V2_TENTOU_ENV', 'v2kt-fora'])('tem %s na fonte e na página', (x) => { expect(fonte).toContain(x); expect(pagina).toContain(x); });
  it('prazo só aceita número inteiro de zero para cima', () => {
    const a = fonte.indexOf('function prazoRuim('), cod = fonte.slice(a, fonte.indexOf('\n', a)), f = new Function('vl', cod + '; return prazoRuim;')((e: any) => e.value);
    const r = (v: string, bad = false) => f({ querySelector: () => ({ value: v, validity: { badInput: bad } }) });
    expect([r('-2'), r('1,5'), r('', true), r('0'), r('3'), r('')]).toEqual([true, true, true, false, false, false]);
  });
  it('data da chegada no futuro é barrada antes do envio', () => expect(fonte).toContain('a data da chegada não pode ser no futuro'));
  it('descartar a alteração não envia a compra junto', () => { expect(fonte).not.toContain('Descartar a alteração e enviar'); expect(fonte).not.toContain('Desistir do cancelamento e enviar'); });
  it('o rascunho guarda a origem da peça', () => { expect(fonte).toContain('origem: it.dataset.origem'); expect(fonte).toContain('nv.dataset.origem = i.origem'); });
});

describe('5ª passada: prazo que falta, devolução e cores', () => {
  it.each(['v2afPrzI', 'v2afPriIr', 'Incluir sem prazo', 'As notas que você marcou já foram salvas no card.', 'Voltou da compra:', 'fx-cob', 'v2af-env', 'Nada novo para salvar.', 'Falta acertar antes de enviar'])('tem %s na fonte e na página', (x) => { expect(fonte).toContain(x); expect(pagina).toContain(x); });
  it('kit sem prazo não vira "0 dias úteis" para quem autoriza', () => {
    expect(fonte).toContain("prA: semK ? '' : prK"); expect(fonte).toContain("prB: semB ? '' : prB");
    const a = fonte.indexOf('semD = function (q) {'), cod = fonte.slice(a, fonte.indexOf('; };', a) + 3), semD = new Function('var ' + cod + '; return semD;')();
    expect([semD({ dias: '' }), semD({}), semD({ dias: 0 }), semD({ dias: '3' })]).toEqual([true, true, false, false]);
  });
  it('o valor nasce dentro do quadro de custo no computador (o Tab não pula o prazo)', () => expect(fonte).toContain("dJ.classList.add('q-peca-cx'); cx.insertBefore(dJ, cx.firstChild)"));
  it('a data velha não aparece em peça sem prazo no Fornecimento', () => { expect(fonte).toContain("var prevTela = sit && !it.ok ? '' : it.dueIso || '';"); expect(fonte).toContain("d.dataset.due = it.dueIso || ''"); expect(fonte).toContain("esc(prevTela)"); });
  it('o aviso invisível do kit não conta como peça na autorização', () => expect(fonte).toContain("lv.dataset.fora = '1'"));
  it('o erro da placa, que fica fora do formulário, também sai', () => expect(fonte).toContain("e.target.id === 'placa'"));
});

describe('estoque próprio não pede nota na tela, igual ao robô', () => {
  const re = (txt: string, ini: string) => { const a = txt.indexOf(ini) + ini.length; return new Function('return ' + txt.slice(a, txt.indexOf(';', a)))() as RegExp; };
  const tela = re(fonte, 'var ESTOQUE = '), robo = re(ler('apps-script/Recebimento.gs'), 'var RC_NF_ESTOQUE = ');
  it.each([['WEV', true], ['WEV ESTOQUE', true], ['ESTOQUE WEV', true], ['ESTOQUE', true], ['WEVER PECAS', false], ['LOVAT', false]])('%s dispensa: %s', (forn, dispensa) => {
    expect(tela.test('TST001 FAROL DIREITO - ' + forn + ' - R$ 110,00')).toBe(dispensa);
    expect(robo.test(forn)).toBe(dispensa);
  });
});
