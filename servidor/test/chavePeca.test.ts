import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Funções do robô (Apps Script) carregadas do bundle extraído, sem serviços do Google.
const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');
const fns = new Function('console', src + '\nreturn { vd_chavePeca_, vd_codigoVazio_, vd_codigoDeEnchimento_, vd_codigoUtil_, vd_nomePeca_, vd_juntarMesmoCodigo_ };')(console) as Record<string, (...a: unknown[]) => unknown>;

describe('código de enchimento não identifica a peça (09/11/2026, ICT9375 Fusca: três peças com 0000)', () => {
  it('0000 / 000 / XXXX / ---- / N/A são enchimento; códigos reais não', () => {
    for (const c of ['0000', '000', '00000000', 'XXXX', '----', 'N/A', '0.000', '????']) expect(fns.vd_codigoDeEnchimento_(c), c).toBe(true);
    for (const c of ['5NN857537GRU', '0001', '00000014', 'A0000', 'ACESSORIO', '']) expect(fns.vd_codigoDeEnchimento_(c), c).toBe(false);
  });
  it('a chave passa a ser a descrição — três peças com 0000 viram três chaves', () => {
    const ks = [['0000', 'FAROL DIREITO'], ['0000', 'PARALAMA DIANTEIRO DIREITO'], ['0000', 'MOLDURA DO FAROL DIREITO (CROMADA)']]
      .map(([codigo, descricao]) => fns.vd_chavePeca_({ codigo, descricao }));
    expect(new Set(ks).size).toBe(3);
    expect(ks[0]).toBe('FAROL DIREITO');
    expect(fns.vd_chavePeca_({ codigo: '5NN857537GRU', descricao: 'COBERTURA' })).toBe('5NN857537GRU');
  });
  it('o nome do item de checklist não leva o 0000', () => {
    expect(fns.vd_nomePeca_({ codigo: '0000', descricao: 'Paralama Diant Dir' })).toBe('PARALAMA DIANT DIR');
    expect(fns.vd_nomePeca_({ codigo: 'J7BZ16005D', descricao: 'Paralama' })).toBe('J7BZ16005D PARALAMA');
    expect(fns.vd_codigoVazio_('0000')).toBe(true);
    expect(fns.vd_codigoVazio_('S/C')).toBe(true);
    expect(fns.vd_codigoVazio_('J7BZ16005D')).toBe(false);
  });
});

describe('texto sem número no campo código não junta peças (30/12/2026, RZS1J24: quatro kits com "PARALELO")', () => {
  type P = { codigo: string; descricao: string; qtd: string; tipos: string[] };
  const p = (codigo: string, descricao: string): P => ({ codigo, descricao, qtd: '1', tipos: ['PARALELO'] });
  const juntar = (l: P[]) => fns.vd_juntarMesmoCodigo_(l) as P[];
  it('PARALELO, KIT, S/C e ACESSORIO: cada peça continua na sua linha, com a quantidade e o nome dela', () => {
    for (const cod of ['PARALELO', 'paralelo', 'KIT', 'S/C', 'ACESSORIO', '']) {
      const nomes = ['KIT AMORTECEDOR TRAS', 'KIT 16 BUCHAS BIELETAS', 'KIT COXIM TRASEIRO ESQ', 'KIT COXIM TRASEIRO DIR'];
      const r = juntar(nomes.map((n) => p(cod, n)));
      expect(r.map((x) => x.descricao), cod).toEqual(nomes);
      expect(r.map((x) => x.qtd), cod).toEqual(['1', '1', '1', '1']);
      expect(new Set(r.map((x) => fns.vd_chavePeca_(x))).size, cod).toBe(4);
    }
  });
  it('código de verdade repetido continua virando uma linha com a quantidade somada (SEB5A18)', () => {
    const r = juntar([p('25798301', 'ADESIVO DA LATERAL DIREITA DA CAÇAMBA'), p('25798301', 'ADESIVO DA LATERAL ESQUERDA DA CAÇAMBA')]);
    expect(r.length).toBe(1);
    expect(r[0]!.qtd).toBe('2');
    expect(r[0]!.descricao).toBe('ADESIVO DA LATERAL DIR E ESQ DA CACAMBA');
  });
  it('o nome da peça não leva a palavra no lugar do código', () => {
    expect(fns.vd_nomePeca_({ codigo: 'PARALELO', descricao: 'Kit amortecedor' })).toBe('KIT AMORTECEDOR');
    expect(fns.vd_codigoUtil_('MLB5723775517')).toBe('MLB5723775517');
  });
});
