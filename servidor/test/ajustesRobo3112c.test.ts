import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

// 31/12/2026, revisão da 4ª rodada do robô. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const CAB = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** HDI\n\n**PEÇAS:**\n';
const PECAS = '1. 5U0941005 | FAROL DIREITO | ORIGINAL\n2. 5U0941006 | FAROL ESQUERDO | ORIGINAL\n\n_Orçamento importado (CILIA)_';
const COT = '\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ 400,00 - 3 dias úteis\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ 410,00 - 3 dias úteis';
const A = { chave: '5U0941005', fornecedor: 'IMPERIAL', valor: 400 }, B = { chave: '5U0941006', fornecedor: 'IMPERIAL', valor: 410 };
const abrir = (desc = CAB + PECAS + COT, col = 'PENDENTE AUTORIZAR') => { const { W, f } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO HDI', desc, col); W.user('timweslley'); return { W, f, c }; };
const ok = (r: any) => { expect(r.ok, JSON.stringify(r)).toBe(true); return r; };
const aut = (x: any, o: object) => ok(x.f.vdf_autorizar('t', { shortLink: x.c.shortLink, escolhas: [], ...o }));
const compra = (x: any, l: any[], o: object = {}) => ok(x.f.vdf_salvarCompra('t', { shortLink: x.c.shortLink, compras: l.map((y) => ({ dias: 3, ...y })), parcial: true, ...o }));
const cota = (x: any, o: object) => { x.W.user('comprasunity'); const r = ok(x.f.vdf_salvarCotacao('t', { shortLink: x.c.shortLink, cotacoes: [], nt: [], obs: [], semCot: [], remover: [], parcial: false, ...o })); x.W.user('timweslley'); return r; };
const devolve = (x: any) => ok(x.f.vdf_devolverCotacao('t', { shortLink: x.c.shortLink, geral: 'procurar mais barato', obs: [] }));
const novos = (x: any, fn: () => any) => { const n = x.W.comentarios.length, r = fn(); return { r, txt: x.W.comentarios.slice(n).map((y: any) => (typeof y === 'string' ? y : y.texto || y.text || JSON.stringify(y))).join('\n') }; };
const NAO = { chave: B.chave, naoComprar: true, motivo: 'cliente tem a peça' };

describe('peça já comprada não volta para AUTORIZADO COMPRA', () => {
  it('devolvida, recotada e a outra marcada 🚫', () => {
    const x = abrir(); aut(x, { escolhas: [A, B] }); compra(x, [A]); devolve(x);
    cota(x, { cotacoes: [{ chave: B.chave, fornecedor: 'ZULU', tipo: 'ORIGINAL', marca: '', valor: '390,00', dias: '2' }] });
    const { r, txt } = novos(x, () => aut(x, { marcas: [NAO] }));
    expect(r.lista).toBe('FALTA CHEGAR'); expect(txt).not.toMatch(/AUTORIZADO\*\*/);
  });
  it('autorização salva depois e retirada no Enviar', () => {
    const x = abrir(); aut(x, { escolhas: [A] }); compra(x, [A], { parcial: false }); aut(x, { escolhas: [B], parcial: true });
    const { r, txt } = novos(x, () => aut(x, { recusas: [B.chave], retirar: [B.chave] }));
    expect(r.lista).toBe('FALTA CHEGAR'); expect(txt).toMatch(/Retirou a autorização/); expect(txt).not.toMatch(/✅/);
  });
});

describe('comentário não se repete', () => {
  it('mesma recusa, com o resto já comprado', () => {
    const x = abrir(); aut(x, { escolhas: [A] }); compra(x, [A], { parcial: false });
    const um = novos(x, () => aut(x, { recusas: [B.chave] })), dois = novos(x, () => aut(x, { recusas: [B.chave] }));
    expect(um.r.nadaNovo).toBe(true); expect(um.txt).toMatch(/Não autorizada/); expect(dois.r.nadaNovo).toBe(true); expect(dois.txt).toBe('');
  });
  it('Enviar de novo sem mudar nada', () => {
    const x = abrir(); expect(novos(x, () => aut(x, { escolhas: [A], recusas: [B.chave] })).txt).toMatch(/AUTORIZADO/);
    expect(novos(x, () => aut(x, { recusas: [B.chave] })).txt).toBe('');
  });
});

it('nada novo: diz quantas peças ficaram sem escolha', () => {
  const x = abrir(); aut(x, { escolhas: [A] }); compra(x, [A], { parcial: false });
  const r = aut(x, {}); expect(r.nadaNovo).toBe(true); expect(r.semAut).toBe(1); expect(r.naoAutorizadas).toEqual([]);
});

it('peça sem código: a recusa acompanha a descrição corrigida', () => {
  const x = abrir(CAB + PECAS.replace('5U0941006 | FAROL ESQUERDO', 'S/C | FAROL ESQUERDO') + COT.replace('5U0941006 FAROL ESQUERDO', 'FAROL ESQUERDO'));
  aut(x, { recusas: ['FAROL ESQUERDO'], parcial: true });
  ok(x.f.vdf_corrigirPeca('t', { shortLink: x.c.shortLink, chave: 'FAROL ESQUERDO', descricao: 'FAROL ESQUERDO LED' }));
  expect(x.f.vdf_carregarCard('t', x.c.shortLink).autRecusadas).toEqual(['FAROL ESQUERDO LED']);
});

it('repetir só a observação não encerra a devolução para cotação', () => {
  const x = abrir(CAB + PECAS + COT, 'EM COTAÇÃO'), o = { obs: [{ chave: A.chave, texto: 'com lâmpada' }], parcial: true };
  cota(x, o); devolve(x); cota(x, o);
  expect(x.f.vdf_carregarCard('t', x.c.shortLink).devolucao).toBeTruthy();
});
