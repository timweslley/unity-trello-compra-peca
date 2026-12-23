import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { Pedidos } from '../src/gas/pedidos.js';

// 23/12/2026 — revisão do formulário, 1º grupo: gravações que apagavam dado (ou furavam permissão) e respondiam "ok".
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const AUT = '\n\n**AUTORIZAÇÃO 21/12/2026 10:00 - timweslley**\nAUTORIZADO: IMPERIAL - 5U0941005 FAROL DIREITO - R$ 900,00\nAUTORIZADO: IMPERIAL - 5U0807221 PARACHOQUE DIANTEIRO - R$ 400,00';
const SEM_AUT = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n1. 5U0941005 | FAROL DIREITO | GENUÍNO\n2. 5U0807221 | PARACHOQUE DIANTEIRO | PARALELO\n\n_Orçamento importado (CILIA)_\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\n5U0941005 FAROL DIREITO - GENUÍNO - R$ 900,00 - 3 dias úteis\n5U0807221 PARACHOQUE DIANTEIRO - PARALELO - R$ 400,00 - 3 dias úteis';
const NOME = 'ABC1D23 GOL BRANCO PORTO';
const dados = { modelo: 'GOL 1.0', ano: '2020/2021', chassi: '9BWAG45U5LT001234', placa: 'ABC1D23' };
const novo = { tipo: 'SEGURADORA', carro: 'GOL', cor: 'BRANCO', seguradora: 'PORTO' };
const P1 = { codigo: '5U0941005', descricao: 'FAROL DIREITO', tipos: ['GENUÍNO'], qtd: '1' }, P2 = { codigo: '5U0807221', descricao: 'PARACHOQUE DIANTEIRO', tipos: ['PARALELO'], qtd: '1' };
const P3 = { codigo: '5U0853653', descricao: 'GRADE', tipos: ['PARALELO'], qtd: '1', complemento: true };
const ESC = [{ chave: '5U0941005', fornecedor: 'IMPERIAL', valor: 900 }, { chave: '5U0807221', fornecedor: 'IMPERIAL', valor: 400 }];
const completa = (W: any, c: any): string => W.trava.find((r: any) => r[0] === c.id)[4];
const pedido = (c: any, mais: object = {}) => JSON.parse(JSON.stringify({ shortLink: c?.shortLink, dados, novo, pecas: [P1, P2], obs: 'x', fileIds: [], ...mais }));

describe('1 — falha ao ler a descrição completa', () => {
  it.each(['timweslley', 'jeziel'])('salvar o pedido recusa e não apaga nada (%s)', (u) => {
    const { W, f } = mk({}), c = W.novoCard(NOME, SEM_AUT + AUT, 'AUTORIZADO COMPRA'), antes = completa(W, c), desc = c.desc;
    W.user(u); W.cache = {}; W.falhaAba = 99;
    expect(() => f.vdf_salvar('t', pedido(c))).toThrow(/Não consegui ler o pedido completo/);
    expect(completa(W, c)).toBe(antes); expect(c.desc).toBe(desc); expect(W.lista(c)).toBe('AUTORIZADO COMPRA'); expect(W.comentarios).toEqual([]);
  });
  it('uma falha só: tenta de novo e salva normalmente, com cotação e autorização', () => {
    const { W, f } = mk({}), c = W.novoCard(NOME, SEM_AUT + AUT, 'AUTORIZADO COMPRA');
    W.user('timweslley'); W.cache = {}; W.falhaAba = 1;
    expect(f.vdf_salvar('t', pedido(c)).ok).toBe(true);
    expect(completa(W, c)).toMatch(/AUTORIZADO: IMPERIAL - 5U0941005/); expect(completa(W, c)).toMatch(/R\$ 400,00 - 3 dias/);
  });
  it('cotação, autorização, compra, devolução e indisponível também recusam', () => {
    for (const [fn, u, p] of [['vdf_salvarCotacao', 'comprasunity', {}], ['vdf_autorizar', 'timweslley', { escolhas: ESC }], ['vdf_salvarCompra', 'comprasunity', { compras: [] }],
      ['vdf_devolverCotacao', 'timweslley', { motivo: 'refazer' }], ['vdf_cotacaoIndisponivel', 'comprasunity', { itens: [] }]] as Array<[string, string, object]>) {
      const { W, f } = mk({}), c = W.novoCard(NOME, SEM_AUT, 'PENDENTE AUTORIZAR'), antes = completa(W, c);
      W.user(u); W.cache = {}; W.falhaAba = 99;
      expect(() => f[fn]('t', { shortLink: c.shortLink, ...p }), fn).toThrow(/Não consegui ler o pedido completo/);
      expect(completa(W, c)).toBe(antes);
    }
  });
});

describe('2 — valores do orçamento lidos enquanto alguém autoriza', () => {
  const anexo = { attachments: [{ id: 'an1', name: 'orc.pdf', mimeType: 'application/pdf', isUpload: true, bytes: 10, url: 'x' }] };
  it('a autorização fica e o valor entra', () => {
    const { W, f } = mk({}), c = W.novoCard(NOME, SEM_AUT, 'PENDENTE AUTORIZAR', anexo);
    W.user('comprasunity');
    W.ocr = () => { W.user('timweslley'); expect(f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: ESC }).ok).toBe(true); W.user('comprasunity'); };
    expect(f.testeValores(W, c)).toMatchObject({ ok: true, preenchidas: 1 });
    expect(completa(W, c)).toMatch(/AUTORIZADO: IMPERIAL - 5U0941005/); expect(completa(W, c)).toMatch(/1\.200,00/);
  });
});

describe('3 — peça incluída por outra pessoa com a tela aberta', () => {
  const abrir = () => { const { W, f } = mk({}), c = W.novoCard(NOME, SEM_AUT + AUT, 'FALTA CHEGAR'); const base = f.vdf_basePecas_(f.vd_analisar_(completa(W, c), c.name)); W.user('timweslley'); return { W, f, c, base }; };
  it('recusa dizendo qual peça; com a peça acrescentada, salva', () => {
    const { W, f, c, base } = abrir();
    expect(base).toEqual(['5U0941005', '5U0807221']);
    const b = f.vdf_salvar('t', pedido(c, { pecas: [P1, P2, P3], basePecas: base })); expect(b.ok).toBe(true); expect(b.basePecas).toContain('5U0853653');
    W.user('jeziel');
    const a = f.vdf_salvar('t', pedido(c, { basePecas: base }));
    expect(a.ok).toBe(false); expect(a.faltas[0]).toMatch(/GRADE/); expect(completa(W, c)).toMatch(/GRADE/);
    expect(f.vdf_salvar('t', pedido(c, { pecas: [P1, P2, P3], basePecas: base })).ok).toBe(true);
  });
  it('tirar de propósito uma peça que estava na tela continua valendo', () => {
    const { W, f, c, base } = abrir();
    expect(f.vdf_salvar('t', pedido(c, { pecas: [P1], basePecas: base })).ok).toBe(true); expect(completa(W, c)).not.toMatch(/2\. 5U0807221/);
  });
  it('trocar o código de uma peça e tela antiga (sem basePecas) seguem como antes', () => {
    const { W, f, c, base } = abrir();
    expect(f.vdf_salvar('t', pedido(c, { pecas: [{ ...P1, codigo: '5U0941005A' }, P2], basePecas: base })).ok).toBe(true);
    W.user('timweslley'); expect(f.vdf_salvar('t', pedido(c)).ok).toBe(true);
  });
});

describe('4 — seguradora trocada por CARGLASS & cia.', () => {
  it.each(['CARGLASS', 'PILKINGTON', 'AUTOGLASS', 'MAXPAR'])('consultor não passa o pedido para particular com %s; a diretoria passa', (s) => {
    const { W, f } = mk({}), c = W.novoCard(NOME, SEM_AUT, 'PENDENTE AUTORIZAR'), p = { novo: { ...novo, seguradora: s } };
    W.user('jeziel'); const r = f.vdf_salvar('t', pedido(c, p));
    expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/Só a diretoria muda o tipo/); expect(c.name).toBe(NOME);
    W.user('timweslley'); expect(f.vdf_salvar('t', pedido(c, p)).ok).toBe(true);
  });
  it('consultor continua editando pedido que já era da CARGLASS e trocando PORTO por AZUL', () => {
    const { W, f } = mk({}), c = W.novoCard('ABC1D23 GOL BRANCO CARGLASS', SEM_AUT.replace('PORTO', 'CARGLASS'), 'EM COTAÇÃO');
    W.user('jeziel'); expect(f.vdf_salvar('t', pedido(c, { novo: { ...novo, seguradora: 'CARGLASS' } })).ok).toBe(true);
    const c2 = W.novoCard(NOME, SEM_AUT, 'EM COTAÇÃO'); W.user('jeziel');
    expect(f.vdf_salvar('t', pedido(c2, { novo: { ...novo, seguradora: 'AZUL' } })).ok).toBe(true);
  });
});

describe('5 — falha de leitura do Trello não é "vazio"', () => {
  it('compra: não vai a FALTA CHEGAR', () => {
    const { W, f } = mk({}), c = W.novoCard(NOME, SEM_AUT + AUT, 'AUTORIZADO COMPRA'); W.user('comprasunity');
    W.falhaFetch = (m: string, p: string, _b: unknown, u: URL) => m === 'GET' && /^\/cards\/[^/]+$/.test(p) && u.searchParams.get('checklists') === 'all' && u.searchParams.get('fields') === 'id';
    const r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [] });
    expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(/Não consegui conferir/); expect(W.lista(c)).toBe('AUTORIZADO COMPRA');
  });
  it('card novo: não cria repetido', () => {
    const { W, f } = mk({}); W.novoCard(NOME, SEM_AUT, 'EM COTAÇÃO'); W.user('jeziel');
    W.falhaFetch = (_m: string, q: string) => /boards\/.*\/cards/.test(q);
    const p = pedido(null, { orcamento: { origem: 'CILIA', fo: [] } }), r = f.vdf_salvar('t', p);
    expect(r.ok).toBe(false); expect(Object.keys(W.cards)).toHaveLength(1);
    W.falhaFetch = null; expect(f.vdf_salvar('t', { ...p, criarMesmoAssim: true }).ok).toBe(true);
  });
});

// ---------- 6: conexão cai no meio da gravação — a tela real contra o registro real de pedidos ----------
function bancoFalso() {
  const m = new Map<string, { rid: string; estado: string; resposta: string | null }>(); const b = { fora: false };
  const q = (async (sql: string, p: any[] = []) => {
    await new Promise((ok) => setTimeout(ok, 1)); if (b.fora) throw new Error('banco fora');
    if (/DO NOTHING/.test(sql)) { if (m.has(p[0])) return []; m.set(p[0], { rid: p[0], estado: /'descartado'/.test(sql) ? 'descartado' : 'rodando', resposta: null }); return [{ rid: p[0] }]; }
    if (/DO UPDATE/.test(sql)) { m.set(p[0], { rid: p[0], estado: p[1], resposta: p[2] }); return []; }
    if (/^SELECT/.test(sql)) return m.has(p[0]) ? [m.get(p[0])] : [];
    return [];
  }) as any;
  return { q, b, m };
}
type Rede = (corpo: any, seguir: () => Promise<string>) => Promise<{ status: number; t: string }>;
function tela(rede: Rede, ped: Pedidos, durMs = 0) {
  const conta = { servidor: 0, google: 0 }, ls: Record<string, string> = { vd_leitura_srv: '1', vd_grava_srv: '1' };
  const ctx: any = { console, setTimeout, clearTimeout, setInterval, clearInterval, AbortController, location: { search: '', hash: '' }, localStorage: { getItem: (k: string) => ls[k] || null, setItem: (k: string, v: string) => { ls[k] = v; } },
    document: { createElement: () => ({ style: {} }), body: { appendChild() {} } }, $: () => null, PU: false, guardar() {}, telaLogin() {}, TOKEN: 'x', PU_CFG: { URL_APP: 'http://google.invalid', URL_SERVIDOR: 'http://srv.invalid/api', SERVIDOR_RID: true } };
  ctx.window = ctx;
  ctx.fetch = async (u: string, o: any) => {
    const c = JSON.parse(o.body);
    if (!u.startsWith('http://srv')) { conta.google++; return { status: 200, text: async () => '{"ok":true,"r":"google"}' }; }
    const seguir = c.fn === 'vdf_estadoPedido' ? async () => JSON.stringify({ ok: true, r: await ped.estado(c.rid) })
      : () => ped.executar(c.rid, async () => { conta.servidor++; await new Promise((ok) => setTimeout(ok, durMs)); return '{"ok":true,"r":"servidor"}'; });
    const x = await rede(c, seguir); return { status: x.status, text: async () => x.t };
  };
  vm.createContext(ctx); vm.runInContext(readFileSync(path.resolve(__dirname, '..', '..', 'tools', 'estatico_chamar.js'), 'utf8'), ctx);
  vm.runInContext('SRV_ESPERA = { passo: 5, semResposta: 60, total: 2000, consulta: 500, mudo: 40 }', ctx);
  return { conta, enviar: () => vm.runInContext("chamar('vdf_salvarCotacao', 't', {})", ctx) as Promise<unknown> };
}
const caiu = () => { throw new TypeError('Failed to fetch'); };
describe('6 — conexão cai no meio da gravação', () => {
  const est = (c: any) => c.fn === 'vdf_estadoPedido';
  it.each(['queda', '500', '503', '504', 'resposta cortada'])('gravou e a resposta se perdeu (%s): uma gravação só', async (tipo) => {
    const t = tela(async (c, s) => { const r = await s(); if (est(c)) return { status: 200, t: r }; if (tipo === 'queda') caiu(); return tipo === 'resposta cortada' ? { status: 200, t: '{"ok":tr' } : { status: +tipo, t: '' }; }, new Pedidos(bancoFalso().q));
    expect(await t.enviar()).toBe('servidor'); expect(t.conta).toEqual({ servidor: 1, google: 0 });
  });
  it('ainda gravando: a tela espera o resultado', async () => {
    const t = tela(async (c, s) => { if (est(c)) return { status: 200, t: await s() }; void s(); return caiu(); }, new Pedidos(bancoFalso().q), 120);
    expect(await t.enviar()).toBe('servidor'); expect(t.conta).toEqual({ servidor: 1, google: 0 });
  });
  it('nunca chegou: vai ao Google, e o pedido atrasado é recusado', async () => {
    let atrasado: (() => Promise<string>) | null = null;
    const t = tela(async (c, s) => { if (est(c)) return { status: 200, t: await s() }; atrasado = s; return caiu(); }, new Pedidos(bancoFalso().q));
    expect(await t.enviar()).toBe('google'); expect(await atrasado!()).toMatch(/descartado/); expect(t.conta).toEqual({ servidor: 0, google: 1 });
  });
  it('servidor mudo: pede para conferir o card; no próximo envio usa o Google sem dúvida pendente', async () => {
    const t = tela(async () => caiu(), new Pedidos(bancoFalso().q));
    await expect(t.enviar()).rejects.toThrow(/confira o card/); expect(t.conta).toEqual({ servidor: 0, google: 0 });
    expect(await t.enviar()).toBe('google');
  });
  it('servidor recebeu e ficou mudo: não trava em "Enviando…"', async () => {
    const nunca = () => new Promise<never>(() => undefined);
    const a = tela(async (c, s) => { const r = await s(); return est(c) ? { status: 200, t: r } : nunca(); }, new Pedidos(bancoFalso().q));
    expect(await a.enviar()).toBe('servidor'); expect(a.conta).toEqual({ servidor: 1, google: 0 });
    const b = tela(async (c, s) => (est(c) ? { status: 200, t: await s() } : nunca()), new Pedidos(bancoFalso().q));
    expect(await b.enviar()).toBe('google'); expect(b.conta).toEqual({ servidor: 0, google: 1 });
    const d = tela(async (c, s) => ({ status: 200, t: await s() }), new Pedidos(bancoFalso().q), 150);   // só demorou: espera
    expect(await d.enviar()).toBe('servidor'); expect(d.conta).toEqual({ servidor: 1, google: 0 });
  });
  it('banco fora: grava assim mesmo e não repete', async () => {
    const bf = bancoFalso(); bf.b.fora = true;
    const t = tela(async (c, s) => { const r = await s(); if (est(c)) return { status: 200, t: r }; return caiu(); }, new Pedidos(bf.q));
    expect(await t.enviar()).toBe('servidor'); expect(t.conta).toEqual({ servidor: 1, google: 0 });
  });
  it('troca de instância num deploy: a resposta vem do banco', async () => {
    const bf = bancoFalso(), a = new Pedidos(bf.q), b = new Pedidos(bf.q); let n = 0;
    await a.executar('pedido-1234', async () => { n++; return '{"ok":true}'; }); await new Promise((ok) => setTimeout(ok, 10));
    expect(await b.estado('pedido-1234')).toEqual({ estado: 'feito', resposta: '{"ok":true}' });
    expect(await b.executar('pedido-1234', async () => { n++; return ''; })).toBe('{"ok":true}'); expect(n).toBe(1);
  });
  it('sem queda, nada muda: uma gravação, e "nada gravado" / 413 vão ao Google', async () => {
    const t = tela(async (_c, s) => ({ status: 200, t: await s() }), new Pedidos(bancoFalso().q)); expect(await t.enviar()).toBe('servidor'); expect(t.conta).toEqual({ servidor: 1, google: 0 });
    for (const x of [{ status: 413, t: '' }, { status: 200, t: '{"ok":false,"erro":"servidor (nada gravado): desligada"}' }]) { const g = tela(async () => x, new Pedidos(bancoFalso().q)); expect(await g.enviar()).toBe('google'); }
  });
});

describe.skipIf(!process.env.TEST_DATABASE_URL)('6 — registro de pedidos no Postgres', () => {
  it('SQL de verdade: feito, repetido e descartado', async () => {
    const pg = (await import('pg')).default, c = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await c.connect();
    try {
      await c.query('DROP SCHEMA IF EXISTS pedidos_teste CASCADE; CREATE SCHEMA pedidos_teste; SET search_path TO pedidos_teste');
      await c.query(readFileSync(path.resolve(__dirname, '..', 'migrations', '013_pedido_gravacao.sql'), 'utf8'));
      const q = (async (s: string, p: unknown[] = []) => (await c.query(s, p)).rows) as any, a = new Pedidos(q), b = new Pedidos(q);
      await a.executar('pedido-0001', async () => '{"ok":true}'); await new Promise((ok) => setTimeout(ok, 100));
      expect(await b.estado('pedido-0001')).toEqual({ estado: 'feito', resposta: '{"ok":true}' });
      expect(await b.estado('pedido-0002')).toEqual({ estado: 'nada' });
      expect(await a.executar('pedido-0002', async () => 'x')).toMatch(/já foi recebido|descartado/);
    } finally { await c.query('DROP SCHEMA IF EXISTS pedidos_teste CASCADE'); await c.end(); }
  });
});
