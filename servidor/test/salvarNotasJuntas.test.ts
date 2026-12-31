import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';

// 31/12/2026 (RZS1J24 · O.S. 3540): indicar várias notas de uma vez, com um Salvar só. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const html = fs.readFileSync(new URL('../../apps-script/Formulario.html', import.meta.url), 'utf8');
const bloco = html.slice(html.indexOf('CAMADA 2.0 — NOTA INDICADA POR PEÇA'), html.indexOf('CAMADA 2.0 — "Enviar para a diretoria autorizar"'));
const rotNota = new Function(bloco.slice(bloco.indexOf('  function rotNota(n) {'), bloco.indexOf('  function resto(i) {')) + ';return rotNota')() as (n: object) => string;

describe('nome curto da nota que já tem a peça', () => {
  it.each([
    ['NF ML + resumo - LOJA SUL PECAS - COXIM MOTOR - 18-12.pdf', 'LOJA SUL PECAS'],
    ['NF ML - LOJA SUL - 18-12.pdf', 'LOJA SUL'],
    ['NF LOJA LESTE LTDA - 04784 - 19-12.pdf', 'LOJA LESTE LTDA nº 4784'],
    ['NF T.O LOJA & CIA L - 97363 - 28-12.pdf', 'T.O LOJA & CIA L nº 97363'],
    ['📦 NF · ABC1D23 · LOJA.pdf', 'ABC1D23 · LOJA'],
    ['DACE ML + resumo - FULANO - FAROL - 18-12.pdf', 'FULANO'],
    ['scan.pdf', 'scan'], ['', 'outra nota'],
  ])('%s', (nome, esperado) => expect(rotNota({ nome })).toBe(esperado));
});

describe('a tela tem um Salvar só', () => {
  it('um botão no fim da lista, e nenhum dentro de cada nota', () => {
    expect(bloco.split('v2nfp-salvar">').length - 1).toBe(1); expect(bloco).toContain('>Salvar notas</button>'); expect(bloco).toContain('v2nfpTirBal');
  });
});

describe('gravação nota por nota, na ordem da tela', () => {
  const ID = (n: number) => '6b2a0000000000000000000' + n, nf = (id: string, name: string) => ({ id, name, isUpload: true, url: 'u/' + id, fileName: 'x.pdf', bytes: 10, date: '2026-12-20T10:00:00Z' });
  const DESC = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n1. 5U0941005 | FAROL DIREITO | GENUÍNO';
  const abrir = () => {
    const { W, f } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO PORTO', DESC, 'ENCERRADO COMPRAS/FORNEC.', { attachments: [nf('n1', 'NF LOJA A - 1 - 20-12.pdf'), nf('n2', 'NF LOJA B - 2 - 20-12.pdf')],
      checklists: [{ id: 'p', name: 'PAGAS', checkItems: ['5U0941005 FAROL - LOJA A - R$ 9,00', '5U0941006 GUIA - LOJA B - R$ 9,00'].map((name, i) => ({ id: ID(i + 1), name, state: 'complete' })) }] });
    W.anexosOk = true; W.user('timweslley');
    return { W, c, liga: () => Object.fromEntries(Object.entries(JSON.parse(W.props['RC_NFP_' + c.id] || '{}')).map(([k, v]: any) => [k.slice(-1), v.a])), ind: (a: string, ids: number[], vistas?: number[]) => f.vdf_indicarNota('t', { shortLink: c.shortLink, idAnexo: a, ids: ids.map(ID), ...(vistas ? { vistas: vistas.map(ID) } : {}) }) };
  };
  it('duas notas em seguida: as duas ficam e o card anda só na última', () => {
    const t = abrir(); expect(t.ind('n1', [1]).ok).toBe(true); expect(t.W.lista(t.c)).toMatch(/ENCERRADO/); expect(t.ind('n2', [2]).ok).toBe(true);
    expect(t.liga()).toEqual({ 1: 'n1', 2: 'n2' }); expect(t.W.lista(t.c)).toBe('ENTREGUES');
  });
  it('peça que passa para outra nota: gravar só a nova já resolve', () => {
    const t = abrir(); t.ind('n1', [1, 2]); expect(t.ind('n2', [2]).ok).toBe(true); expect(t.liga()).toEqual({ 1: 'n1', 2: 'n2' });
    expect(t.ind('n1', [1]).nada).toBe(true);
  });
  it('tela desatualizada não solta a peça que um colega ligou na mesma nota', () => {
    const t = abrir(); t.ind('n1', [2]); expect(t.ind('n1', [1], []).ok).toBe(true); expect(t.liga()).toEqual({ 1: 'n1', 2: 'n1' });
    t.ind('n1', [1], [1, 2]); expect(t.liga()).toEqual({ 1: 'n1' });
    t.ind('n1', []); expect(t.liga()).toEqual({});   // sem o campo (rotinas): lista completa, como antes
  });
});
