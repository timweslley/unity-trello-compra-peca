import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

// 30/12/2026 — peça já autorizada é comprada com o card em EM COTAÇÃO (complemento novo sem cotação segurava tudo). Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const NOME = 'ABC1D23 GOL BRANCO PORTO';
const CAB = '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n';
const DESC = CAB + '1. 5U0941005 | FAROL DIREITO | ORIGINAL\n2. 5U0941006 | FAROL ESQUERDO | ORIGINAL\n3. KITM3 | PARACHOQUE DIANTEIRO | PARALELO'
  + '\n\n_Orçamento importado (CILIA)_\n\n===== COTAÇÃO =====\n\n**COTAÇÃO 20/12/2026 - X**\n**IMPERIAL**\nKITM3 PARACHOQUE DIANTEIRO - PARALELO - R$ 400,00 - 3 dias úteis\n**AVENIDA**\nKITM3 PARACHOQUE DIANTEIRO - PARALELO - R$ 450,00 - 3 dias úteis';
const AUTORIZA = { chave: 'KITM3', fornecedor: 'IMPERIAL', valor: 400 };
const COMPRA = { ...AUTORIZA, dias: 3 };
const pagas = (c: any) => c.checklists.filter((k: any) => /^PAGAS/.test(k.name)).flatMap((k: any) => k.checkItems.map((i: any) => i.name));
const abrir = (envio: 'enviada' | 'parcial' | 'nenhuma' = 'enviada', desc = DESC) => {
  const { W, f } = mk({}), c = W.novoCard(NOME, desc, 'EM COTAÇÃO'); W.user('timweslley');
  if (envio !== 'nenhuma') expect(f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [AUTORIZA], parcial: envio === 'parcial' }).ok).toBe(true);
  expect(W.lista(c)).toBe('EM COTAÇÃO'); W.user('comprasunity'); W.comentarios.length = 0;
  return { W, f, c };
};

describe('compra de peça autorizada em EM COTAÇÃO', () => {
  it.each([true, false])('entra e o card fica na coluna enquanto faltar cotar (parcial=%s)', (parcial) => {
    const { W, f, c } = abrir(), r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [COMPRA], parcial });
    expect(r, JSON.stringify(r)).toMatchObject({ ok: true, pagas: 1, pendentes: 0, foraAut: [], lista: 'EM COTAÇÃO' });
    expect(r.faltaCotar).toEqual(['5U0941005 FAROL DIREITO', '5U0941006 FAROL ESQUERDO']);
    expect(pagas(c)).toHaveLength(1); expect(W.lista(c)).toBe('EM COTAÇÃO');
    if (parcial) expect(W.comentarios).toEqual([]); else expect(W.comentarios.join('\n')).toMatch(/segue em EM COTAÇÃO[^\n]*FAROL DIREITO; [^\n]*FAROL ESQUERDO/);
    f.rc_reavaliarColuna_(c.id, 't', 'robo'); expect(W.lista(c)).toBe('EM COTAÇÃO');
  });
  it('depois os faróis seguem o caminho normal até FALTA CHEGAR', () => {
    const { W, f, c } = abrir(); expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [COMPRA], parcial: true }).ok).toBe(true);
    const far = ['5U0941005', '5U0941006'].map((chave) => ({ chave, fornecedor: 'IMPERIAL', tipo: 'ORIGINAL', marca: '', valor: '900,00', dias: '2' }));
    const q = f.vdf_salvarCotacao('t', { shortLink: c.shortLink, cotacoes: far, nt: [], obs: [], semCot: [], remover: [] }); expect(q.ok, JSON.stringify(q)).toBe(true); expect(W.lista(c)).toBe('PENDENTE AUTORIZAR');
    W.user('timweslley'); const e = far.map((x) => ({ chave: x.chave, fornecedor: 'IMPERIAL', valor: 900 }));
    expect(f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: e }).ok).toBe(true); expect(W.lista(c)).toBe('AUTORIZADO COMPRA');
    W.user('comprasunity'); expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: e.map((x) => ({ ...x, dias: 2 })) })).toMatchObject({ ok: true, pagas: 2 });
    expect(W.lista(c)).toBe('FALTA CHEGAR'); expect(pagas(c)).toHaveLength(3);
  });
  it.each([
    ['autorização só salva como parcial', 'parcial', COMPRA, /autorização ainda não foi enviada/],
    ['sem autorização', 'nenhuma', COMPRA, /autorização ainda não foi enviada/],
    ['cotação diferente da autorizada, mesmo com motivo', 'enviada', { chave: 'KITM3', fornecedor: 'AVENIDA', valor: 450, dias: 3, just: 'URGENTE' }, /essa cotação não está autorizada/],
    ['envio sem peça escolhida', 'enviada', null, /pelo menos uma peça já autorizada/],
  ] as const)('recusa: %s', (_n, envio, compra, msg) => {
    const { W, f, c } = abrir(envio), antes = JSON.stringify(c);
    const r = f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: compra ? [compra] : [] });
    expect(r.ok).toBe(false); expect(r.faltas[0]).toMatch(msg); expect(JSON.stringify(c)).toBe(antes); expect(W.comentarios).toEqual([]);
  });
  it('parcial que depois é enviada sem mudar nada passa a valer', () => {
    const { W, f, c } = abrir(); W.user('timweslley'); W.props['VDF_AUT_ENV_' + c.id] = '01/01/2020 10:00';
    expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [COMPRA], parcial: true }).ok).toBe(false);
    expect(f.vdf_autorizar('t', { shortLink: c.shortLink, escolhas: [AUTORIZA] })).toMatchObject({ ok: true, repetida: true });
    expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [COMPRA], parcial: true }).ok).toBe(true);
  });
  it('devolvida para cotação: a autorização antiga não vale', () => {
    const { W, f, c } = abrir(); W.user('timweslley');
    const d = f.vdf_devolverCotacao('t', { shortLink: c.shortLink, motivo: 'cotar de novo' });
    if (d.ok) { W.user('comprasunity'); expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [COMPRA], parcial: true }).ok).toBe(false); } else expect(d.faltas.length).toBeGreaterThan(0);
  });
  it('chave desligada: volta a recusar; FALTA DADOS nunca aceita', () => {
    const { W, f, c } = abrir(); W.props.VD_COMPRA_ANTES_AUT = 'NAO';
    expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [COMPRA] }).ok).toBe(false);
    delete W.props.VD_COMPRA_ANTES_AUT; c.idList = 'L0'; expect(f.vdf_salvarCompra('t', { shortLink: c.shortLink, compras: [COMPRA] }).ok).toBe(false);
  });
});

describe('tela da compra em EM COTAÇÃO', () => {
  it.each(['apps-script/Formulario.html', 'powerup/formulario.html'])('%s libera só com peça autorizada por comprar', (arq) => {
    const html = readFileSync(path.resolve(__dirname, '..', '..', arq), 'utf8'), linha = html.match(/^\s*function compraEmCotacao\(\).*$/m)![0];
    const item = (aut: string, sel: boolean, feito: boolean) => ({ dataset: { aut }, querySelector: (s: string) => (s === '.k-sel' ? sel : feito) });
    const roda = (lista: string, its: object[], ligado = true) => vm.runInNewContext(linha + '\ncompraEmCotacao()', { ANTES_AUT_LIGADO: ligado, listaCard: () => lista, $$: () => its });
    expect(roda('EM COTACAO', [item('', false, false), item('{}', true, false)])).toBe(true);
    expect(roda('EM COTACAO', [item('', true, false)])).toBe(false); expect(roda('EM COTACAO', [item('{}', true, true)])).toBe(false);
    expect(roda('FALTA DADOS PARA COTAR', [item('{}', true, false)])).toBe(false); expect(roda('EM COTACAO', [item('{}', true, false)], false)).toBe(false);
    expect(html).toContain('!compraAntesAut() && !compraEmCotacao()) cartao.push');
  });
});
