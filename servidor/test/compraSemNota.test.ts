import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

// 23/12/2026: compra sem nota (EDSON sempre; demais pela diretoria) e ligação nota ↔ peça que acompanha a troca do anexo. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const DESC = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n1. 5U0941005 | FAROL DIREITO | GENUÍNO';
const ID = (n: number) => '6b2a0000000000000000000' + n;   // criado em 12/2026: depois da virada da nota por peça
const nf = (id: string, name: string) => ({ id, name, isUpload: true, url: 'u/' + id, fileName: 'x.pdf', bytes: 10, date: '2026-12-20T10:00:00Z' });
const abrir = (itens: string[], anexos: object[] = [], ligas: object | null = null, lista = 'ENCERRADO COMPRAS/FORNEC.') => {
  const { W, f } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO PORTO', DESC, lista, { attachments: anexos, checklists: [{ id: 'p', name: 'PAGAS', checkItems: itens.map((name, i) => ({ id: ID(i + 1), name, state: 'complete' })) }] });
  W.anexosOk = true;
  if (ligas) W.props['RC_NFP_' + c.id] = JSON.stringify(ligas);
  return { W, f, c, regua: () => f.rc_notasOficina_(c), chama: (n: number, mais = {}) => f.vdf_compraSemNota('t', { shortLink: c.shortLink, id: ID(n), ...mais }) };
};
const FAROL = '5U0941005 FAROL DIREITO - IMPERIAL - R$ 900,00';

describe('fornecedor que nunca dá nota', () => {
  it.each(['FAROL USADO - EDSON - R$ 500,00', 'FAROL USADO - EDSON HONDA - R$ 500,00', 'trocador de calor usado edson/500,00', 'EDSON - FAROL - R$ 500,00', 'FAROL USADO EDSON 500,00', 'FAROL USADO EDSON', 'FAROL (EDSON) 500,00', 'FAROL-EDSON-500,00', 'FAROL – EDSON – R$ 5,00', 'FAROL - EDSON/HONDA - R$ 5,00', 'FAROL - EDSON. - R$ 5,00', 'farol usado edson 500,00 PIX', 'FAROL - EDSON - 2X R$ 5,00', 'FAROL - EDSON - R$ 5,00 - BOLETO', 'FAROL - EDSON - R$ 5,00 2X', 'FAROL USADO EDSON 500,00 BOLETO'])('dispensa: %s', (n) => {
    const r = abrir([n]).regua(); expect(r).toMatchObject({ faltamN: 0, pagas: 0, semNota: 1 });
  });
  it.each(['FAROL - EDSON AUTOPECAS - R$ 500,00', 'NUMERO DE CHASSI/VIDRO ML MATRIZ / 200,00', 'FAROL - EDISON - R$ 500,00', 'FAROL - NEDSON - R$ 5,00', 'FAROL - JOSE EDSON - R$ 5,00', 'FAROL - AUTO PECAS EDSON - R$ 500,00', 'FAROL - IMPERIAL/EDSON - R$ 5,00', 'FAROL - EDSON - IMPERIAL - R$ 5,00', 'PACOTE DE PEÇAS (VILSON) - VILSON - R$ 10.000,00'])('continua exigindo: %s', (n) => expect(abrir([n]).regua().faltamN).toBe(1));
  it('EDSON não cobre a compra de outro fornecedor', () => { const r = abrir(['FAROL USADO - EDSON - R$ 1,00', FAROL]).regua(); expect(r.faltamN).toBe(1); expect(r.faltam[0]).toMatch(/IMPERIAL/); });
});

describe('autorizada pela diretoria', () => {
  it('compras não autoriza; diretoria autoriza, comenta quem foi e o card anda; dá para voltar', () => {
    const { W, c, regua, chama } = abrir([FAROL]); W.user('comprasunity');
    expect(chama(1)).toMatchObject({ ok: false }); expect(regua().faltamN).toBe(1);
    W.user('timweslley'); expect(chama(1).ok).toBe(true); expect(regua()).toMatchObject({ faltamN: 0, semNota: 1 }); expect(W.lista(c)).toBe('ENTREGUES');
    expect(W.comentarios.join()).toMatch(/COMPRA AUTORIZADA SEM NOTA.*timweslley/s); expect(JSON.parse(W.props['RC_NFP_' + c.id])[ID(1)]).toMatchObject({ s: 1, q: 'timweslley' });
    expect(chama(1).nada).toBe(true); expect(chama(1, { tirar: true }).ok).toBe(true); expect(regua().faltamN).toBe(1);
  });
  it('compra com nota indicada não é dispensada; indicar nota desfaz a dispensa', () => {
    const N = nf('n1', 'NF IMPERIAL - 123 - 20-12.pdf');
    const a = abrir([FAROL], [N], { [ID(1)]: { a: 'n1', n: '123' } }); a.W.user('timweslley'); expect(a.chama(1).faltas[0]).toMatch(/já tem nota/);
    const b = abrir([FAROL], [N], { [ID(1)]: { s: 1, q: 'timweslley' } }); b.W.user('timweslley');
    expect(b.f.vdf_indicarNota('t', { shortLink: b.c.shortLink, idAnexo: 'n1', ids: [ID(1)] }).ok).toBe(true); expect(b.regua()).toMatchObject({ faltamN: 0, semNota: 0, pagas: 1 });
  });
});

describe('duas pessoas ao mesmo tempo', () => {
  it('nota indicada antes do clique em voltar a exigir: avisa, não diz que voltou a exigir', () => {
    const { W, c, chama } = abrir([FAROL], [nf('n1', 'NF IMPERIAL - 123 - 20-12.pdf')], { [ID(1)]: { a: 'n1', n: '123', q: 'colega' } }); W.user('timweslley');
    const antes = W.props['RC_NFP_' + c.id];
    expect(chama(1, { tirar: true })).toMatchObject({ ok: false, recarregar: true }); expect(W.props['RC_NFP_' + c.id]).toBe(antes); expect(W.comentarios).toEqual([]);
  });
  it('voltar a exigir não apaga a nota que um colega acabou de indicar', () => {
    const { W, c, chama } = abrir([FAROL], [nf('n1', 'NF IMPERIAL - 123 - 20-12.pdf')], { [ID(1)]: { s: 1, q: 'timweslley' } }); W.user('timweslley');
    const k = 'RC_NFP_' + c.id, nota = JSON.stringify({ [ID(1)]: { a: 'n1', n: '123', q: 'colega' } }); let v = W.props[k], n = 0;
    Object.defineProperty(W.props, k, { configurable: true, enumerable: true, get: () => (++n > 2 ? nota : v), set: (x) => { v = x; } });
    expect(chama(1, { tirar: true })).toMatchObject({ ok: false, recarregar: true }); expect(v).toContain('"s":1'); expect(W.comentarios).toEqual([]);
  });
});

describe('troca do anexo da mesma nota', () => {
  const L = { [ID(1)]: { a: 'velho', n: '123', q: 'x' } };
  it('anexo ligado saiu e a mesma nota está no card: continua valendo', () => { const t = abrir([FAROL], [nf('novo', 'NF IMPERIAL - 000123 - 20-12.pdf')], L); expect(t.regua().faltamN).toBe(0); expect(t.f.rc_nfPecasCard_(t.c)[ID(1)].a).toBe('novo'); });
  it('nota de outro número, ou duas notas diferentes de mesmo número: não adivinha', () => {
    expect(abrir([FAROL], [nf('o', 'NF IMPERIAL - 124 - 20-12.pdf')], L).regua().faltamN).toBe(1);
    expect(abrir([FAROL], [nf('o', 'NF IMPERIAL - 123 - 20-12.pdf'), nf('p', 'NF OUTRA LOJA - 123 - 19-12.pdf')], L).regua().faltamN).toBe(1);
  });
  it('mesmo número de OUTRO emitente, ou NFS-e, não serve (ligação nova e antiga)', () => {
    const E = { [ID(1)]: { ...L[ID(1)], e: 'IMPERIAL' } };
    for (const lig of [L, E]) for (const nome of ['NF GAUCHO FOZ - 123 - 02-11.pdf', 'NFS-e IMPERIAL - 123 - 20-12.pdf']) expect(abrir([FAROL], [nf('o', nome)], lig).regua().faltamN, nome).toBe(1);
    expect(abrir([FAROL], [nf('o', 'NF IMPERIAL - 123 - 20-12.pdf')], E).regua().faltamN).toBe(0);
  });
  it('cidade em comum não basta na ligação antiga; razão social completa do mesmo emitente vale', () => {
    const F = '5U0941005 FAROL - FIAT CASCAVEL - R$ 9,00';
    expect(abrir([F], [nf('o', 'NF VW CASCAVEL - 123 - 20-12.pdf')], L).regua().faltamN).toBe(1); expect(abrir([F], [nf('o', 'NF FIAT CASCAVEL - 123 - 20-12.pdf')], L).regua().faltamN).toBe(0);
    expect(abrir([FAROL], [nf('o', 'NF IMPERIAL COM DE PECAS LTDA - 123 - 20-12.pdf')], { [ID(1)]: { ...L[ID(1)], e: 'IMPERIAL' } }).regua().faltamN).toBe(0);
  });
  it('ligação antiga: parcela ou forma de pagamento no fim do item não é fornecedor', () => {
    for (const F of ['FAROL - IMPERIAL - R$ 5,00 - BOLETO', 'FAROL - IMPERIAL - 2X R$ 5,00']) expect(abrir([F], [nf('o', 'NF IMPERIAL - 123 - 20-12.pdf')], L).regua().faltamN).toBe(0);
  });
  describe('nota nova sem número no nome ("NF ML + resumo")', () => {
    const ML = nf('ml', 'NF ML + resumo - LOJA X - Farol Direito Gol - 18-12.pdf'), E = { [ID(1)]: { ...L[ID(1)], e: 'LOJA X COMERCIO DE P' } }, FML = '5U0941005 FAROL DIREITO - MERCADO LIVRE - R$ 900,00';
    const lida = (W: any, numero: string, emitente: string, id = 'ml') => { W.cache['vd_anx_' + id] = JSON.stringify({ nf: { numero, emitente } }); };
    const com = (numero: string, emitente: string) => { const t = abrir([FML], [ML], E); lida(t.W, numero, emitente); return t.regua().faltamN; };
    it('mesmo número e emitente na leitura guardada: a ligação acompanha', () => expect(com('123', 'LOJA X COMERCIO DE P')).toBe(0));
    it('outro número ou outro emitente: não serve', () => { expect(com('124', 'LOJA X COMERCIO DE P')).toBe(1); expect(com('123', 'OUTRA LOJA LTDA')).toBe(1); });
    it('ainda não lida: o robô lê antes de decidir; leitura que falha segura o card, limite de leituras também', () => {
      const t = abrir([FML], [{ ...ML, url: 'https://trello.com/1/ml' }], E); t.W.falhaFetch = () => true; expect(t.regua().faltamN).toBe(1); expect(t.f.rc_lerNotasTrocadas_(t.c, 0)).toBe(1); expect(t.f.rc_lerNotasTrocadas_(t.c, Date.now())).toBe(1);
      lida(t.W, '123', 'LOJA X COMERCIO DE P'); expect(t.f.rc_lerNotasTrocadas_(t.c, 0)).toBe(0); expect(t.regua().faltamN).toBe(0);
    });
    it('sem ligação quebrada nada é lido', () => { const t = abrir([FML], [ML], { [ID(1)]: { a: 'ml', n: '' } }); expect(t.f.rc_lerNotasTrocadas_(t.c, 0)).toBe(0); expect(t.W.log.filter((l: string) => /u\/ml|ANEXOS/.test(l))).toEqual([]); });
    it('indicar a nota guarda o número e o emitente lidos, para a próxima troca', () => {
      const t = abrir([FML], [ML]); lida(t.W, '0123', 'LOJA X COMERCIO DE P'); t.W.user('timweslley');
      expect(t.f.vdf_indicarNota('t', { shortLink: t.c.shortLink, idAnexo: 'ml', ids: [ID(1)] }).ok).toBe(true); expect(JSON.parse(t.W.props['RC_NFP_' + t.c.id])[ID(1)]).toMatchObject({ a: 'ml', n: '123', e: 'LOJA X COMERCIO DE P' });
    });
  });
  it('sem nota nenhuma no card: volta a faltar', () => expect(abrir([FAROL], [], L).regua().faltamN).toBe(1));
  it('número lido da chave da NF-e no nome do arquivo', () => { const { f } = mk({}); expect(f.rc_nfNumeroDoNome_('41261212345678000199550010000001231000004567.pdf')).toBe('123'); });
  it('cópia repetida apagada pelo robô: a peça passa para a que fica', () => {
    const { W, f, c } = abrir([FAROL], [], { [ID(1)]: { a: 'copia', n: '', q: 'x' } }); f.rc_nfTrocarAnexo_(c.id, 'copia', 'fica'); expect(JSON.parse(W.props['RC_NFP_' + c.id])[ID(1)].a).toBe('fica');
  });
});
