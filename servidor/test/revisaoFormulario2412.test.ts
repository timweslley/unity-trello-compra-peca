import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };

// 24/12/2026 — tela aberta antes não desfaz o que um colega mudou. Dados inventados.
const COT = '\n\n_Orçamento importado (CILIA)_\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n5U0941005 FAROL DIREITO - GENUÍNO - R$ 900,00 - 3 dias úteis';
const D = (pecas: string, seg = 'PORTO') => `**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** ${seg}\n\n**PEÇAS:**\n${pecas}${COT}`;
const DUAS = '1. 5U0941005 | FAROL DIREITO | GENUÍNO\n2. 5U0807221 | PARACHOQUE DIANTEIRO | PARALELO';
function abrir(desc: string, lista = 'EM COTAÇÃO') {
  const { W, f } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO PORTO', desc, lista);
  const tela = () => JSON.parse(JSON.stringify(f.vdf_carregarCard('t', c.shortLink)));
  const envio = (r: any, m: any = {}) => JSON.parse(JSON.stringify({ shortLink: c.shortLink, dados: { ...r.dados, ordem: r.ordem || '' }, pecas: r.pecas, obs: r.obs || '', fileIds: [],
    novo: { tipo: r.tipo, carro: 'GOL', cor: r.dados.cor, seguradora: r.dados.seguradora, sinistro: r.dados.sinistro || '' }, basePecas: r.basePecas, basePedido: r.basePedido, ...m }));
  return { W, f, c, tela, envio, completa: () => W.trava.find((l: any[]) => l[0] === c.id)[4] as string };
}
describe('o que o colega mudou depois que a tela abriu', () => {
  const casos: Array<[string, (r: any) => any, RegExp]> = [
    ['quantidade', (r) => ({ pecas: [r.pecas[0], { ...r.pecas[1], qtd: '4' }] }), /quantidade agora é 4/],
    ['não comprar', (r) => ({ pecas: [r.pecas[0], { ...r.pecas[1], naoComprar: true, naoMotivo: 'cliente não quer' }] }), /não comprar \(cliente não quer\)/],
    ['peça tirada', (r) => ({ pecas: [r.pecas[0]] }), /foi tirada do pedido/],
    ['tipo', (r) => ({ pecas: [r.pecas[0], { ...r.pecas[1], tipos: ['ORIGINAL'] }] }), /tipo agora é ORIGINAL/],
    ['observação', () => ({ obs: 'CLIENTE QUER ORIGINAL' }), /CLIENTE QUER ORIGINAL/],
    ['chassi', (r) => ({ dados: { ...r.dados, chassi: '9BWAG45U5LT009999' } }), /chassi agora é 9BWAG45U5LT009999/],
  ];
  it.each(casos)('%s: a tela velha é recusada e nada é gravado; fazendo a mesma mudança, passa', (_n, mudar, aviso) => {
    const s = abrir(D(DUAS)), velha = s.tela(), m = mudar(velha);
    expect(s.f.vdf_salvar('t', s.envio(velha, m)).ok).toBe(true);
    const antes = s.completa(), r = s.f.vdf_salvar('t', s.envio(velha));
    expect(r.ok).toBe(false); expect(r.mudouNoCard).toBe(true); expect(r.faltas.join(' ')).toMatch(aviso); expect(s.completa()).toBe(antes);
    expect(s.f.vdf_salvar('t', s.envio(velha, m)).ok).toBe(true);
  });
});
describe('gravação normal não é recusada', () => {
  const P: Array<[string, string]> = [['peças', DUAS], ['pneu, quantidade e obs', '1. PNEU 195/55R15 | PIRELLI | QTD 2\n2. 5U0807221 | PARACHOQUE DIANTEIRO | GENUÍNO/ORIGINAL | QTD 3 | OBS: SEM FURO'], ['não comprar', DUAS + ' | NÃO COMPRAR: aditivo']];
  it.each(P)('%s: sem mudança, com mudança própria e salvando duas vezes na mesma tela', (_n, pecas) => {
    const s = abrir(D(pecas)), t = s.tela(), r1 = s.f.vdf_salvar('t', s.envio(t)); expect(r1.faltas || []).toEqual([]);
    const m = { obs: 'MINHA OBS', pecas: [{ ...t.pecas[0], qtd: '5' }, ...t.pecas.slice(1)], basePecas: r1.basePecas, basePedido: r1.basePedido };
    const r2 = s.f.vdf_salvar('t', s.envio(t, m)); expect(r2.faltas || []).toEqual([]);
    const r3 = s.f.vdf_salvar('t', s.envio(t, { ...m, obs: 'OUTRA', basePecas: r2.basePecas, basePedido: r2.basePedido })); expect(r3.faltas || []).toEqual([]);
  });
  it('colega mexeu em outra peça e eu na minha: só recusa o que eu desfaria; tela antiga (sem basePedido) segue como antes', () => {
    const s = abrir(D(DUAS)), t = s.tela();
    expect(s.f.vdf_salvar('t', s.envio(t, { basePedido: undefined, obs: 'X' })).ok).toBe(true);
    expect(s.f.vdf_salvar('t', s.envio(t, { basePedido: undefined })).ok).toBe(true);
  });
  it('mesmo código em duas linhas (uma 🚫): sem mudança passa; mudança do colega é percebida', () => {
    const s = abrir(D('1. 5U0941005 | FAROL DIREITO | GENUÍNO\n2. 5U0941005 | FAROL DIREITO | GENUÍNO | NÃO COMPRAR: aditivo')), t = s.tela();
    const an = (q: number) => ({ dados: {}, pecas: [{ codigo: '5U0941005', qtd: q }], naoComprar: [{ codigo: '5U0941005', naoComprar: true }] });
    expect(t.pecas.length).toBe(2);
    const b = s.f.vdf_basePedido_(an(1)), a = s.f.vdf_basePedido_(an(3));
    expect(s.f.vdf_desfariaNoCard_(b, a, b, an(3), '').length).toBe(1); expect(s.f.vdf_desfariaNoCard_(b, b, b, an(1), '')).toEqual([]);
  });
});
