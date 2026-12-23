import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

// 23/12/2026 (Weslley): "retorno é sempre a oficina que paga" — também no carro de concessionária (ZACARIAS, FANCAR, GERMANO).
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const P1 = { codigo: '55500111', descricao: 'PARACHOQUE', tipos: ['GENUÍNO'], qtd: '1' }, P2 = { codigo: '55500222', descricao: 'FAROL', tipos: ['GENUÍNO'], qtd: '1' };
const pedido = (tipo: string, carro: string, mais: object = {}) => ({ dados: { modelo: 'S10', ano: '2020/2021', chassi: '9BWAG45U5LT001234', placa: 'ABC1D23', ordem: '9999' },
  novo: { tipo, carro, cor: 'BRANCO', seguradora: tipo === 'RETORNO' ? '' : 'PORTO' }, pecas: [P1], obs: '', fileIds: [], ...mais });
const fo = (c: any) => c.checklists.filter((k: any) => /^FORNECIMENTO/.test(k.name)).flatMap((k: any) => k.checkItems.map((i: any) => i.name));
const oficina = (W: any, f: any, c: any) => f.vd_analisar_(W.trava.find((r: any) => r[0] === c.id)[4], c.name).pecas.map((x: any) => x.codigo);
const RET = '**MODELO:** S10\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**ORDEM:** 9999\n**COR:** BRANCO\n**SEGURADORA:** RETORNO\n\n**PEÇAS:**\n1. 55500111 | PARACHOQUE | GENUÍNO';

describe('retorno de carro de concessionária', () => {
  it.each(['ZACARIAS', 'FANCAR', 'GERMANO'])('card novo de retorno %s: peça na oficina e EM COTAÇÃO', (css) => {
    const { W, f } = mk({}); W.user('timweslley');
    const r = f.vdf_salvar('t', pedido('RETORNO', 'S10 ' + css)); expect(r.faltas || []).toEqual([]); expect(r.ok).toBe(true);
    const c: any = Object.values(W.cards)[0];
    expect(c.name).toMatch(/RETORNO$/); expect(W.lista(c)).toBe('EM COTAÇÃO'); expect(oficina(W, f, c)).toEqual(['55500111']); expect(fo(c)).toEqual([]);
  });
  it('conserto normal da concessionária continua FORNECIMENTO', () => {
    const { W, f } = mk({}); W.user('timweslley');
    expect(f.vdf_salvar('t', pedido('SEGURADORA', 'S10 ZACARIAS')).ok).toBe(true);
    const c: any = Object.values(W.cards)[0];
    expect(fo(c).join()).toMatch(/55500111 PARACHOQUE.*ZACARIAS/); expect(oficina(W, f, c)).toEqual([]);
  });
  it('acrescentar peça num retorno que já existe também fica na oficina', () => {
    const { W, f } = mk({}), c = W.novoCard('ABC1D23 S10 ZACARIAS BRANCO RETORNO', RET, 'EM COTAÇÃO'); W.user('timweslley');
    expect(f.vdf_salvar('t', pedido('RETORNO', 'S10 ZACARIAS', { shortLink: c.shortLink, pecas: [P1, P2] })).ok).toBe(true);
    expect(oficina(W, f, c)).toEqual(['55500111', '55500222']); expect(fo(c)).toEqual([]);
  });
  it('orçamento lido no card: só o conserto vira fornecimento', () => {
    const { f } = mk({}), orc = { origem: 'CILIA', oficina: [P1], fo: [] };
    expect(f.vd_orcCss_(orc, 'ABC1D23 S10 ZACARIAS BRANCO RETORNO').oficina).toHaveLength(1);
    expect(f.vd_orcCss_(orc, 'ABC1D23 S10 ZACARIAS BRANCO PORTO').fo[0].fornecedor).toBe('ZACARIAS');
  });
});
