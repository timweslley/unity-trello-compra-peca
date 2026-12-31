import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import * as R from '../src/leitores/robo.js';

// 31/12/2026 — três acertos do robô: seguradora Youse, observação repetida e "não autorizar" lembrado. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const CAB = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** HDI\n\n**PEÇAS:**\n';
const PECAS = '1. 5U0941005 | FAROL DIREITO | ORIGINAL\n2. 5U0941006 | FAROL ESQUERDO | ORIGINAL\n\n_Orçamento importado (CILIA)_';
const COT = '\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n5U0941005 FAROL DIREITO - ORIGINAL - R$ 400,00 - 3 dias úteis\n5U0941006 FAROL ESQUERDO - ORIGINAL - R$ 410,00 - 3 dias úteis';
const abrir = (desc: string, col: string) => { const { W, f } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO HDI', desc, col); return { W, f, c }; };

describe('seguradora do orçamento', () => {
  const ler = (cab: string) => R.vd_lerOrcamento_(cab + ' FORNECIMENTO T - 1 5U0807221 GENUINA PARACHOQUE Oficina R$ 10,00');
  it('Youse com oficina no Jardim Porto Alegre é YOUSE, não PORTO', () => {
    const l = ler('Youse Seguradora Rua das Flores, 10 Jardim Porto Alegre Toledo PR');
    expect([l.seguradora, l.seguradoraForte]).toEqual(['YOUSE', true]);
  });
  it.each(['Jardim Porto Alegre', 'Bairro Porto', 'Rua Porto Rico, 20', 'Cidade: Porto Velho'])('endereço "%s" sozinho não é seguradora', (e) => expect(ler(e + ' Toledo PR').seguradora).toBe(''));
  it.each([['Porto Seguro Cia', 'PORTO'], ['Seguradora Porto', 'PORTO'], ['Porto Seguros Jardim Porto Alegre', 'PORTO']])('"%s" continua PORTO', (t, s) => expect(ler(t).seguradora).toBe(s));
});

describe('observação enviada de novo', () => {
  const envio = (sl: string, obs: any[], semCot: any[] = [], cotacoes: any[] = []) => ({ shortLink: sl, cotacoes, nt: [], obs, semCot, remover: [], parcial: true });
  it('igual: responde certo e não repete a linha; diferente: entra', () => {
    const { W, f, c } = abrir(CAB + PECAS + COT, 'EM COTAÇÃO'); W.user('comprasunity');
    const o = [{ chave: '5U0941005', texto: 'com lâmpada' }];
    const ler = () => f.vdf_carregarCard('t', c.shortLink).cotacoes.obs.map((x: any) => x.texto);
    expect(f.vdf_salvarCotacao('t', envio(c.shortLink, o)).ok).toBe(true); expect(ler()).toEqual(['com lâmpada']);
    const desc = c.desc; expect(f.vdf_salvarCotacao('t', envio(c.shortLink, o)).ok).toBe(true); expect(ler()).toEqual(['com lâmpada']); expect(c.desc).toBe(desc);
    expect(f.vdf_salvarCotacao('t', envio(c.shortLink, [{ chave: '5U0941005', texto: 'sem lâmpada' }])).ok).toBe(true); expect(ler()).toEqual(['com lâmpada', 'sem lâmpada']);
    expect(f.vdf_salvarCotacao('t', envio(c.shortLink, [{ chave: '5U0941006', texto: 'com lâmpada' }])).ok).toBe(true); expect(ler()).toHaveLength(3);   // outra peça
  });
  it('motivo de não cotar repetido entra uma vez; a cotação que veio junto entra', () => {
    const { W, f, c } = abrir(CAB + PECAS, 'EM COTAÇÃO'); W.user('comprasunity');
    const s = [{ chave: '5U0941006', texto: 'fora de linha' }];
    expect(f.vdf_salvarCotacao('t', envio(c.shortLink, [], s)).ok).toBe(true);
    const r = f.vdf_salvarCotacao('t', envio(c.shortLink, [], s, [{ chave: '5U0941005', fornecedor: 'IMPERIAL', tipo: 'ORIGINAL', marca: '', valor: '400,00', dias: '2' }])); expect(r.ok, JSON.stringify(r)).toBe(true);
    const k = f.vdf_carregarCard('t', c.shortLink).cotacoes; expect(k.semCot).toHaveLength(1); expect(k.cotacoes).toHaveLength(1);
  });
});

describe('"não autorizar" lembrado', () => {
  const A = { chave: '5U0941005', fornecedor: 'IMPERIAL', valor: 400 }, B = '5U0941006';
  const novo = () => { const x = abrir(CAB + PECAS + COT, 'PENDENTE AUTORIZAR'); x.W.user('timweslley'); return x; };
  const recusadas = (f: any, c: any) => f.vdf_carregarCard('t', c.shortLink).autRecusadas;
  it('volta ao reabrir, no parcial e no enviado, e não autoriza nada', () => {
    for (const parcial of [true, false]) {
      const { f, c } = novo(); expect(recusadas(f, c)).toEqual([]);
      const r = f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [A], recusas: [B], parcial }); expect(r.ok, JSON.stringify(r)).toBe(true);
      expect(recusadas(f, c)).toEqual([B]); expect(f.vdf_carregarCard('t', c.shortLink).autorizadas.map((a: any) => a.chave)).toEqual([A.chave]);
    }
  });
  it('parcial só com recusa salva; enviar só com recusa continua pedindo uma escolha', () => {
    const { f, c } = novo();
    expect(f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [], recusas: [B], parcial: true })).toMatchObject({ ok: true, parcial: true, n: 0, recusadas: 1 });
    expect(recusadas(f, c)).toEqual([B]); expect(f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [], recusas: [B] }).ok).toBe(false);
  });
  it('some com cotação nova, com autorização e com devolução', () => {
    const a = novo(); a.f.vdf_autorizar('t', { shortLink: a.c.shortLink, escolhas: [], recusas: [B], parcial: true });
    a.f.vdf_autorizar('t', { shortLink: a.c.shortLink, escolhas: [{ chave: B, fornecedor: 'IMPERIAL', valor: 410 }], recusas: [], parcial: true }); expect(recusadas(a.f, a.c)).toEqual([]);
    const b = novo(); b.f.vdf_autorizar('t', { shortLink: b.c.shortLink, escolhas: [], recusas: [B], parcial: true });
    expect(b.f.vdf_devolverCotacao('t', { shortLink: b.c.shortLink, geral: 'cotar de novo', obs: [] }).ok).toBe(true); expect(recusadas(b.f, b.c)).toEqual([]);
    const d = novo(); d.f.vdf_autorizar('t', { shortLink: d.c.shortLink, escolhas: [], recusas: [B], parcial: true }); d.W.user('comprasunity');
    expect(d.f.vdf_salvarCotacao('t', { shortLink: d.c.shortLink, cotacoes: [{ chave: B, fornecedor: 'AVENIDA', tipo: 'ORIGINAL', marca: '', valor: '390,00', dias: '2' }], nt: [], obs: [], semCot: [], remover: [], parcial: true }).ok).toBe(true);
    expect(recusadas(d.f, d.c)).toEqual([]);
  });
  it('tela antiga, que não manda a lista, não muda o que estava guardado', () => {
    const { f, c } = novo(); f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [], recusas: [B], parcial: true });
    f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [A], parcial: true }); expect(recusadas(f, c)).toEqual([B]);
  });
});

describe('retirar autorização já salva e desfazer "não comprar"', () => {
  const A = { chave: '5U0941005', fornecedor: 'IMPERIAL', valor: 400 }, B = { chave: '5U0941006', fornecedor: 'IMPERIAL', valor: 410 };
  const novo = (col = 'PENDENTE AUTORIZAR', extra = '') => { const x = abrir(CAB + PECAS + COT + extra, col); x.W.user('timweslley'); return x; };
  const auts = (f: any, c: any) => f.vdf_carregarCard('t', c.shortLink).autorizadas.map((a: any) => a.chave);
  const envia = (f: any, c: any, o: object) => f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [], ...o });
  it('parcial: a peça retirada deixa de estar autorizada, fica em "não autorizar" e não vira cotação', () => {
    const { f, c } = novo(); envia(f, c, { escolhas: [A, B], parcial: true }); expect(auts(f, c)).toHaveLength(2);
    expect(envia(f, c, { recusas: [B.chave], retirar: [B.chave], parcial: true })).toMatchObject({ ok: true, parcial: true, retiradas: 1 });
    const k = f.vdf_carregarCard('t', c.shortLink); expect(auts(f, c)).toEqual([A.chave]); expect(k.autRecusadas).toEqual([B.chave]); expect(k.cotacoes.cotacoes).toHaveLength(2); expect(k.lista).toBe('PENDENTE AUTORIZAR');
    expect(envia(f, c, { escolhas: [B], recusas: [], parcial: true }).ok).toBe(true); expect(auts(f, c).sort()).toEqual([A.chave, B.chave]);   // pode autorizar de novo
  });
  it('enviar retirando uma: fecha só com a outra; retirando todas: não vai para compra', () => {
    const a = novo(); envia(a.f, a.c, { escolhas: [A, B], parcial: true });
    expect(envia(a.f, a.c, { recusas: [B.chave], retirar: [B.chave] })).toMatchObject({ ok: true, n: 1, total: 400, retiradas: 1, semAut: 1, lista: 'AUTORIZADO COMPRA' });
    const b = novo(); envia(b.f, b.c, { escolhas: [A], parcial: true });
    expect(envia(b.f, b.c, { recusas: [A.chave, B.chave], retirar: [A.chave] })).toMatchObject({ ok: true, n: 0, retiradas: 1, lista: 'PENDENTE AUTORIZAR' }); expect(auts(b.f, b.c)).toEqual([]);
  });
  it('autorização já enviada: retirar a única devolve o card para quem decide', () => {
    const { f, c } = novo(); expect(envia(f, c, { escolhas: [A] }).lista).toBe('AUTORIZADO COMPRA');
    expect(envia(f, c, { recusas: [A.chave], retirar: [A.chave], parcial: true }).ok).toBe(true);
    expect(f.vdf_carregarCard('t', c.shortLink)).toMatchObject({ lista: 'PENDENTE AUTORIZAR', autorizadas: [] });
  });
  it('sem p.retirar nada sai (tela antiga); peça não autorizada na lista é ignorada', () => {
    const { f, c } = novo(); envia(f, c, { escolhas: [A], parcial: true });
    envia(f, c, { recusas: [A.chave, B.chave], parcial: true }); expect(auts(f, c)).toEqual([A.chave]);
    expect(envia(f, c, { recusas: [B.chave], retirar: [B.chave], parcial: true })).toMatchObject({ ok: true, retiradas: 0 }); expect(auts(f, c)).toEqual([A.chave]);
  });
  it('peça já comprada não tem a autorização retirada', () => {
    const { W, f, c } = novo(); envia(f, c, { escolhas: [A] }); W.user('comprasunity');
    const r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [{ chave: A.chave, fornecedor: 'IMPERIAL', valor: 400, dias: '3' }], parcial: true }); expect(r.ok, JSON.stringify(r)).toBe(true);
    W.user('timweslley'); const x = envia(f, c, { recusas: [A.chave], retirar: [A.chave], parcial: true });
    expect(x.ok).toBe(false); expect(x.faltas[0]).toMatch(/já está comprada/); expect(auts(f, c)).toEqual([A.chave]);
  });
  it('desfazer "não comprar" devolve a peça sem decisão, com as cotações', () => {
    const { f, c } = novo(); envia(f, c, { escolhas: [A, B], parcial: true });
    expect(envia(f, c, { marcas: [{ chave: B.chave, naoComprar: true, motivo: 'cliente tem a peça' }], parcial: true }).ok).toBe(true);
    const nc = f.vdf_carregarCard('t', c.shortLink).pecas.filter((p: any) => p.naoComprar); expect(nc).toHaveLength(1); expect(nc[0]).toMatchObject({ chave: '', chaveNao: B.chave, podeVoltar: true });
    const r = envia(f, c, { voltar: [B.chave], parcial: true }); expect(r, JSON.stringify(r)).toMatchObject({ ok: true, voltaram: 1 });
    const k = f.vdf_carregarCard('t', c.shortLink); expect(k.pecas.filter((p: any) => p.naoComprar)).toEqual([]); expect(k.pecas).toHaveLength(2); expect(k.cotacoes.cotacoes).toHaveLength(2);
    expect(auts(f, c)).toEqual([A.chave]); expect(k.lista).toBe('PENDENTE AUTORIZAR');
    expect(envia(f, c, { voltar: [B.chave], parcial: true }).ok).toBe(false);
  });
});

describe('campo vazio no cabeçalho', () => {
  it('ANO vazio não pega a linha do chassi; os outros campos seguem iguais', () => {
    const { W, f, c } = abrir((CAB + PECAS).replace('2020/2021', ''), 'EM COTAÇÃO'); W.user('timweslley');
    const d = f.vdf_carregarCard('t', c.shortLink).dados;
    expect([d.ano, d.chassi, d.placa, d.modelo]).toEqual(['', '9BWAG45U5LT001234', 'ABC1D23', 'GOL 1.0']);
  });
  it('valor escrito na linha de baixo continua valendo', () => {
    const { W, f, c } = abrir((CAB + PECAS).replace('**ANO:** 2020/2021', '**ANO:**\n2020/2021'), 'EM COTAÇÃO'); W.user('timweslley');
    expect(f.vdf_carregarCard('t', c.shortLink).dados.ano).toBe('2020/2021');
  });
});

describe('enviar junto com "não comprar" ou complemento (2ª rodada)', () => {
  const A = { chave: '5U0941005', fornecedor: 'IMPERIAL', valor: 400 }, B = { chave: '5U0941006', fornecedor: 'IMPERIAL', valor: 410 };
  const novo = (col = 'PENDENTE AUTORIZAR') => { const x = abrir(CAB + PECAS + COT, col); x.W.user('timweslley'); return x; };
  const envia = (f: any, c: any, o: object) => f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [], ...o });
  const nao = { chave: B.chave, naoComprar: true, motivo: 'cliente tem a peça' };
  it('o que estava salvo como parcial é enviado e o card vai para a compra', () => {
    const { f, c } = novo(); envia(f, c, { escolhas: [A], parcial: true });
    expect(envia(f, c, { marcas: [nao] })).toMatchObject({ ok: true, n: 1, total: 400, nCard: 1, marcas: 1, semAut: 0, lista: 'AUTORIZADO COMPRA' });
  });
  it('a peça marcada "não comprar" era a única autorizada: nada é enviado para compra', () => {
    const { f, c } = novo(); envia(f, c, { escolhas: [B], parcial: true });
    const r = envia(f, c, { marcas: [nao] }); expect(r).toMatchObject({ ok: true, n: 0, marcas: 1 }); expect(r.lista).not.toBe('AUTORIZADO COMPRA');
  });
  it('salvar parcial com marca não envia; sem nada autorizado, só marca', () => {
    const a = novo(); envia(a.f, a.c, { escolhas: [A], parcial: true });
    expect(envia(a.f, a.c, { marcas: [nao], parcial: true }).lista).toBe('PENDENTE AUTORIZAR');
    const b = novo(); expect(envia(b.f, b.c, { marcas: [nao] })).toMatchObject({ ok: true, n: 0, marcas: 1 });
  });
  it('a resposta traz o total do card, não só o deste envio', () => {
    const { f, c } = novo(); envia(f, c, { escolhas: [A], parcial: true });
    expect(envia(f, c, { escolhas: [B] })).toMatchObject({ n: 1, total: 410, nCard: 2, totalCard: 810 });
  });
});
