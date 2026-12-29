import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

// 28/12/2026 (Ranger presa em ENCERRADO): card com compra anterior à virada da nota por peça (16/11 12h). A compra que TEM nota indicada
// conta com nota; a que não tem segue a regra por fornecedor. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const DESC = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n1. AB1C13029XX | FAROL DIREITO | GENUÍNO\n2. AB1C17869YY | GUIA DIR | GENUÍNO';
const ID = (n: number) => '6af900000000000000000000'.slice(0, 23) + n;   // criado antes de 16/11/2026 12h
const nf = (id: string, name: string) => ({ id, name, isUpload: true, url: 'u/' + id, fileName: 'x.pdf', bytes: id.length * 100 + id.charCodeAt(0), date: '2026-11-18T10:00:00Z' });
const liga = (o: Record<number, string>) => Object.fromEntries(Object.entries(o).map(([n, a]) => [ID(+n), { a, n: '1', q: 'x' }]));
const abrir = (itens: string[], anexos: object[], ligas: object, cods: Record<string, string[]> = {}, lista = 'ENCERRADO COMPRAS/FORNEC.') => {
  const { W, f } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO PORTO', DESC, lista, { attachments: anexos, checklists: [{ id: 'p', name: 'PAGAS', checkItems: itens.map((name, i) => ({ id: ID(i + 1), name, state: 'complete' })) }] });
  W.anexosOk = true; W.props['RC_NFP_' + c.id] = JSON.stringify(ligas);
  Object.entries(cods).forEach(([id, cs]) => { W.cache['vd_anx_' + id] = JSON.stringify({ nf: { numero: '1', cods: cs } }); });
  return { W, f, c, regua: () => f.rc_notasOficina_(c) };
};
const FAROL = 'AB1C13029XX FAROL DIREITO - CAUNETO - R$ 900,00', GUIA = 'AB1C17869YY GUIA DIR - CAUNETO - R$ 100,00';
const NC = nf('nc', 'NF CAUNETO VEICULOS - 1 - 18-11.pdf'), COD = { nc: ['AB1C17869YY', 'ZZ9Z99999WW'] };   // a nota traz o farol com outro código

describe('compra anterior à virada com nota indicada', () => {
  it('a peça que está na nota com outro código, mas foi indicada, não segura o card', () => {
    expect(abrir([FAROL, GUIA], [NC], liga({ 1: 'nc', 2: 'nc' }), COD).regua()).toMatchObject({ faltamN: 0, faltam: [], pagas: 2 });
  });
  it('sem a indicação dessa peça, continua faltando', () => {
    const r = abrir([FAROL, GUIA], [NC], liga({ 2: 'nc' }), COD).regua(); expect(r.faltamN).toBe(1); expect(r.faltam[0]).toMatch(/CAUNETO — peça AB1C13029XX/);
  });
  it('ligação para anexo que saiu do card não conta', () => {
    expect(abrir([FAROL, GUIA], [NC], { ...liga({ 2: 'nc' }), [ID(1)]: { a: 'sumiu', n: '77', q: 'x' } }, COD).regua().faltamN).toBe(1);
  });
  it('indicar a nota que faltava leva o card a ENTREGUES', () => {
    const { W, f, c } = abrir([FAROL, GUIA], [NC], liga({ 2: 'nc' }), COD); W.user('timweslley');
    expect(f.vdf_indicarNota('t', { shortLink: c.shortLink, idAnexo: 'nc', ids: [ID(1), ID(2)] }).ok).toBe(true); expect(W.lista(c)).toBe('ENTREGUES');
  });
});

describe('a nota indicada não vale para a compra de outro fornecedor', () => {
  const PARA = 'AB1C16005B PARALAMA - LOJA AZUL - R$ 5,00', LANT = 'AB1C13404Z LANTERNA - LOJA VERDE - R$ 5,00', NX = nf('nx', 'NF TERCEIRA DISTRIB - 9 - 18-11.pdf');
  it('fornecedor sem nota continua faltando, e só ele é citado', () => {
    const r = abrir([PARA, LANT], [NX], liga({ 1: 'nx' })).regua(); expect(r.faltamN).toBe(1); expect(r.faltam).toEqual(['LOJA VERDE']);
  });
  it('as duas indicadas: nada falta', () => expect(abrir([PARA, LANT], [NX], liga({ 1: 'nx', 2: 'nx' })).regua().faltamN).toBe(0));
  it('duas peças no mesmo fornecedor, só uma indicada: a outra continua faltando', () => {
    const r = abrir([PARA, 'AB1C99999Q CAPO - LOJA AZUL - R$ 9,00', LANT], [NX], liga({ 1: 'nx', 3: 'nx' })).regua(); expect(r.faltamN).toBe(1); expect(r.faltam).toEqual(['LOJA AZUL']);
  });
});

describe('nada volta de ENTREGUES', () => {
  it('card que a regra por fornecedor já aceitava continua aceito', () => {
    const its = ['AB1C16005B PARALAMA - LOJA AZUL - R$ 5,00', 'AB1C13404Z CAPO - LOJA AZUL - R$ 5,00', 'AB1C11111T LANTERNA - LOJA VERDE - R$ 5,00'];
    const ax = [nf('n1', 'NF PRIMEIRA DISTRIB - 9 - 18-11.pdf'), nf('n22', 'NF SEGUNDA COMERCIO - 8 - 18-11.pdf')];
    expect(abrir(its, ax, {}).regua().faltamN).toBe(0); expect(abrir(its, ax, liga({ 1: 'n1', 2: 'n22' })).regua().faltamN).toBe(0);
  });
});
