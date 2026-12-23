import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { MemoriaBanco, comparar, ehSegredo } from '../src/gas/memoria.js';

// 23/12/2026: memória do robô no banco, etapa 1 (cópia conferida). Dados inventados.
const BANCO = process.env.TEST_DATABASE_URL;
const SQL = readFileSync(path.resolve(__dirname, '..', 'migrations', '012_memoria_robo.sql'), 'utf8');
type C = ConstructorParameters<typeof MemoriaBanco>[0];
interface Lado { consulta: C; tudo: () => Promise<Record<string, string>>; mexer: (k: string, v: string | null) => Promise<void>; limpar: () => Promise<void>; fim: () => Promise<void> }

function simulado(): Lado & { fora: boolean } {
  const m = new Map<string, string>(); let conf = 0;
  const l = { fora: false,
    consulta: (async (sql: string, p: unknown[] = []) => {
      await new Promise((ok) => setTimeout(ok, 2));
      if (l.fora) throw new Error('banco fora');
      if (/^INSERT INTO memoria_robo/.test(sql)) { (p[0] as string[]).forEach((k, i) => { if (!/DO NOTHING/.test(sql) || !m.has(k)) m.set(k, (p[1] as string[])[i]); }); return []; }
      if (/^DELETE FROM memoria_robo/.test(sql)) { (p[0] as string[]).forEach((k) => m.delete(k)); return []; }
      if (/md5\(valor\)/.test(sql)) return [...m].map(([chave, v]) => ({ chave, m: createHash('md5').update(v).digest('hex') }));
      if (/^INSERT INTO memoria_conferencia/.test(sql)) { conf++; return []; }
      if (/count\(\*\)::int AS n FROM memoria_conferencia$/.test(sql)) return [{ n: conf }];
      return [{ n: m.size, kb: 0, dif: 0, desde: null }];
    }) as unknown as C,
    tudo: async () => Object.fromEntries(m), mexer: async (k: string, v: string | null) => { if (v === null) m.delete(k); else m.set(k, v); },
    limpar: async () => { m.clear(); conf = 0; l.fora = false; }, fim: async () => undefined };
  return l;
}
async function real(): Promise<Lado> {
  const c = new pg.Client({ connectionString: BANCO }); await c.connect();
  await c.query('DROP SCHEMA IF EXISTS memoria_teste CASCADE; CREATE SCHEMA memoria_teste; SET search_path TO memoria_teste'); await c.query(SQL);
  const q = async (s: string, p: unknown[] = []) => (await c.query(s, p)).rows;
  return { consulta: q as unknown as C, tudo: async () => Object.fromEntries((await q('SELECT chave, valor FROM memoria_robo')).map((r) => [r.chave, r.valor])),
    mexer: async (k, v) => { await q('DELETE FROM memoria_robo WHERE chave = $1', [k]); if (v !== null) await q('INSERT INTO memoria_robo (chave, valor) VALUES ($1, $2)', [k, v]); },
    limpar: async () => { await q('TRUNCATE memoria_robo, memoria_conferencia'); }, fim: async () => { await c.query('DROP SCHEMA memoria_teste CASCADE'); await c.end(); } };
}

const GOOGLE = { VD_PK2_abc: '["FAROL ÇÃO"]', SLA_1: '10', NU_ACT: '2026-12-23', TRELLO_TOKEN: 'inventado', TRELLO_KEY: 'inventada' };
for (const [nome, criar, pular] of [['simulado', async () => simulado(), false], ['Postgres', real, !BANCO]] as Array<[string, () => Promise<Lado>, boolean]>) {
  describe.skipIf(pular)('memória do robô no banco (' + nome + ')', () => {
    let l: Lado;
    beforeAll(async () => { l = await criar(); });
    afterAll(async () => { await l?.fim(); });
    beforeEach(async () => { await l.limpar(); });

    it('1ª conferência copia tudo, menos token e chave, e não conta como diferença', async () => {
      const m = new MemoriaBanco(l.consulta);
      expect(await m.conferir(GOOGLE, [])).toEqual([]);
      expect(await l.tudo()).toEqual({ VD_PK2_abc: '["FAROL ÇÃO"]', SLA_1: '10', NU_ACT: '2026-12-23' });
      expect(await m.conferir(GOOGLE, [])).toEqual([]);
      expect(await m.conferir(GOOGLE, [])).toEqual([]);
    });
    it('grava, regrava e apaga na ordem; segredo nunca entra', async () => {
      const m = new MemoriaBanco(l.consulta);
      m.anotar({ A: '1', B: '2', X_TOKEN: 's' }, []); m.anotar({ A: '3' }, ['B']); m.anotar({ B: '4' }, []); m.anotar({}, ['A']);
      while (((await m.resumo()).emEspera as number) > 0) await m.descarregar();
      expect(await l.tudo()).toEqual({ B: '4' });
    });
    it('diferença só conta na 2ª vez seguida; então é registrada e o banco é acertado pelo Google', async () => {
      const m = new MemoriaBanco(l.consulta);
      await m.conferir(GOOGLE, []);
      await l.mexer('SLA_1', '99'); await l.mexer('NU_ACT', null); await l.mexer('SOBRA_1', 'x');
      expect(await m.conferir(GOOGLE, [])).toEqual([]);
      expect((await m.conferir(GOOGLE, [])).map((d) => d.chave + ' ' + d.tipo).sort()).toEqual(['NU_ACT falta no banco', 'SLA_1 valor diferente', 'SOBRA_1 sobra no banco']);
      expect(await l.tudo()).toEqual({ VD_PK2_abc: '["FAROL ÇÃO"]', SLA_1: '10', NU_ACT: '2026-12-23' });
    });
    it('gravação a caminho do Google não é diferença e não volta ao valor antigo', async () => {
      const m = new MemoriaBanco(l.consulta);
      await m.conferir(GOOGLE, []);
      m.anotar({ SLA_1: '11' }, []);
      for (let i = 0; i < 3; i++) expect(await m.conferir(GOOGLE, ['SLA_1'])).toEqual([]);
      expect((await l.tudo()).SLA_1).toBe('11');
    });
    it('leitura vazia do Google não apaga nada', async () => {
      const m = new MemoriaBanco(l.consulta);
      await m.conferir(GOOGLE, []);
      for (let i = 0; i < 3; i++) await m.conferir({}, []);
      expect(Object.keys(await l.tudo())).toHaveLength(3);
    });
  });
}

describe('memória do robô: banco fora do ar', () => {
  it('nunca dá erro para o robô e grava tudo quando o banco volta', async () => {
    const l = simulado(), m = new MemoriaBanco(l.consulta); l.fora = true;
    m.anotar({ A: '1' }, []); await m.descarregar(); m.anotar({ A: '2', B: '1' }, []); await m.descarregar();
    expect(await m.conferir(GOOGLE, [])).toEqual([]);
    expect((await m.resumo()).ok).toBe(false);
    l.fora = false; await m.descarregar();
    expect(await l.tudo()).toEqual({ A: '2', B: '1' });
  });
  it('compara sem expor segredo', () => {
    expect(['TRELLO_TOKEN', 'TRELLO_KEY', 'CL_SENHA'].every(ehSegredo)).toBe(true);
    expect(['VD_PK2_x', 'SLA_I_x', 'LIC_SRV', 'VD_ROBO_SERVIDOR'].some(ehSegredo)).toBe(false);
    expect(comparar({ TRELLO_TOKEN: 'a' }, new Map(), new Set())).toEqual([]);
  });
});
