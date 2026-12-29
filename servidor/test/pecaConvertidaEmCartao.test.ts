import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 29/12/2026 — "Converter em cartão" no item do checklist: a peça volta ao card do carro e o cartão criado é arquivado. Dados inventados.
const src = readFileSync(path.resolve(__dirname, '..', '..', 'apps-script', 'TravaChecklist.gs'), 'utf8');
const CARRO = 'a'.repeat(24), NOVO = 'b'.repeat(24), LISTA = 'c'.repeat(24), PECA = 'ABC123 FRISO DA PORTA - FORN - R$ 10,00';
type Chamada = { caminho: string; metodo: string; payload: Record<string, unknown> };

function rodar(op: { retrato?: unknown[]; licenca?: string; legado?: boolean; falhaItem?: boolean; acoes?: unknown[] } = {}) {
  const chamadas: Chamada[] = [], comentarios: Array<{ id: string; texto: string }> = [], data = new Date(Date.now() - 5 * 60_000);
  const acao = {
    id: 'd'.repeat(24), date: data.toISOString(), type: 'convertToCardFromCheckItem', memberCreator: { username: 'fulano', fullName: 'Fulano' },
    data: { card: { id: NOVO, name: PECA, shortLink: 'NOVO0001' }, cardSource: { id: CARRO, name: 'ZZT9A99 CARRO', shortLink: 'CARRO001' }, checklist: { id: LISTA, name: 'PAGAS' } },
  };
  const amb = {
    console: { log() {} },
    vd_ligado_: () => true, vd_modo_: () => 'ATIVO', vd_board_: () => 'quadro', vd_prop_: (_k: string, d: string) => d,
    vd_marca_: () => '2026-01-01T00:00:00Z', vd_marcaSet_: () => {}, vd_legado_: (id: string) => !!op.legado && id === CARRO,
    vd_acoesQuadro_: (_b: string, q: { filter: string }) => (op.acoes || [acao]).filter((a) => q.filter.split(',').includes((a as { type: string }).type)),
    vd_api_: (caminho: string, o: { method?: string; payload?: Record<string, unknown> } = {}) => {
      if (!o.method) return [];
      if (op.falhaItem && /checkItems$/.test(caminho)) throw new Error('HTTP 500');
      chamadas.push({ caminho, metodo: o.method, payload: o.payload || {} });
      return {};
    },
    vd_comentar_: (c: { id: string }, texto: string) => { comentarios.push({ id: c.id, texto }); },
    ev_registrar_: () => {}, es_autor_: () => '', pv_curto_: (n: string) => n.split(' - ')[0],
    PropertiesService: { getScriptProperties: () => ({}) },
    CacheService: { getScriptCache: () => ({ getAll: () => (op.licenca ? { ['ck_' + op.licenca]: JSON.stringify([data.getTime()]) } : {}) }) },
  };
  const retrato = op.retrato ? { id: LISTA, name: 'PAGAS', itens: op.retrato } : null;
  const f = new Function(...Object.keys(amb), src + '\nck_retratar_ = function () {}; ck_retrato_ = function (c, l) { return c === "' + CARRO + '" && l === "' + LISTA + '" ? ' + JSON.stringify(retrato) + ' : null; };\nreturn ck_executar_;')(...Object.values(amb)) as () => number;
  return { n: f(), chamadas, comentarios };
}

describe('peça convertida em cartão', () => {
  it('volta ao checklist com a previsão, o cartão criado é arquivado e o aviso sai no card do carro', () => {
    const r = rodar({ retrato: [{ n: PECA, s: 'incomplete', d: '2026-12-30T15:00:00.000Z' }] });
    expect(r.n).toBe(1);
    expect(r.chamadas).toEqual([
      { caminho: `/checklists/${LISTA}/checkItems`, metodo: 'post', payload: { name: PECA, pos: 'bottom', due: '2026-12-30T15:00:00.000Z' } },
      { caminho: `/cards/${NOVO}`, metodo: 'put', payload: { closed: 'true' } },
    ]);
    expect(r.comentarios).toHaveLength(1);
    expect(r.comentarios[0].id).toBe(CARRO);
    expect(r.comentarios[0].texto).toContain('voltou ao checklist: ABC123 FRISO DA PORTA (o cartão criado foi arquivado) — se já chegou');
  });
  it('peça que já estava recebida volta com o ✔', () => {
    const r = rodar({ retrato: [{ n: PECA, s: 'complete', d: '' }] });
    expect(r.chamadas[0].payload).toEqual({ name: PECA, pos: 'bottom', checked: 'true' });
    expect(r.comentarios[0].texto).not.toContain('se já chegou');
  });
  it('sem retrato: a peça volta do mesmo jeito', () => expect(rodar().chamadas[0].payload).toEqual({ name: PECA, pos: 'bottom' }));
  it('se a peça não voltou, o cartão criado não é arquivado e nada é excluído', () => {
    const r = rodar({ falhaItem: true });
    expect(r.chamadas).toEqual([]);
    expect(r.comentarios[0].texto).toContain('não consegui desfazer');
  });
  it('card antigo e ação oficial não são mexidos', () => {
    expect(rodar({ legado: true }).chamadas).toEqual([]);
    expect(rodar({ licenca: CARRO }).chamadas).toEqual([]);
  });
  it('as outras ações seguem iguais (item incluído à mão continua saindo)', () => {
    const outra = { id: 'e'.repeat(24), date: new Date(Date.now() - 5 * 60_000).toISOString(), type: 'createCheckItem', memberCreator: { username: 'fulano' },
      data: { card: { id: CARRO, name: 'ZZT9A99 CARRO' }, checklist: { id: LISTA, name: 'PAGAS' }, checkItem: { id: 'i1', name: PECA } } };
    expect(rodar({ acoes: [outra] }).chamadas.map((c) => c.metodo + ' ' + c.caminho)).toEqual([`delete /cards/${CARRO}/checkItem/i1`]);
  });
});
