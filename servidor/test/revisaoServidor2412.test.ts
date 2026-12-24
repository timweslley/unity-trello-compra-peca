import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { ErroTrello } from '../src/trello/api.js';
import { EscritasRecentes } from '../src/gas/propsPendentes.js';
import { MemoriaBanco } from '../src/gas/memoria.js';

// 24/12/2026 — revisão do servidor. Dados inventados.
describe('gravação que o Google ainda não confirmou', () => {
  it('continua valendo sobre a leitura velha, por mais que demore; confirmada, sai depois de um tempo', () => {
    const real = Date.now; let t = real(); Date.now = () => t;
    try {
      const e = new EscritasRecentes(); e.anotar({ A: 'nova' }, ['B'], t);
      t += 20 * 60_000; const v: Record<string, string> = { A: 'velha', B: 'x', C: '1' }; e.aplicar(v, t);
      expect(v).toEqual({ A: 'nova', C: '1' });
      e.confirmar({ A: 'nova' }, ['B'], t); const l = { A: 'velha' }; e.aplicar(l, t - 5000); expect(l.A).toBe('nova');
      t += 200_000; const w = { A: 'do Google' }; e.aplicar(w, t); expect(w.A).toBe('do Google'); expect(e.chaves()).toEqual([]);
    } finally { Date.now = real; }
  });
  it('confirmação de lote antigo não confirma gravação mais nova; pendente de antes não passa por cima', () => {
    const e = new EscritasRecentes(); e.anotar({ A: '2' }, [], 20); e.confirmar({ A: '1' }, [], 10); e.lembrar({ set: { A: '1', D: '4' }, del: [], em: 10 });
    const v: Record<string, string> = {}; e.aplicar(v, Date.now() + 1e6); expect(v).toEqual({ A: '2', D: '4' });
  });
});
it('token não aparece no erro do Trello', () => {
  const e = new ErroTrello(429, '/tokens/SEGREDO123/webhooks', 'limite'); expect(e.message + e.caminho).not.toContain('SEGREDO123');
});
it('memória: chave que muda a cada conferência é acertada; contador do Google não conta como diferença', async () => {
  const { createHash } = await import('node:crypto'); const m = new Map([['A', '0'], ['QT_DIA_x', '0']]), dif: number[] = [];
  const mem = new MemoriaBanco((async (sql: string, p: unknown[] = []) => {
    if (/^INSERT INTO memoria_robo/.test(sql)) (p[0] as string[]).forEach((k, i) => m.set(k, (p[1] as string[])[i]));
    if (/md5\(valor\)/.test(sql)) return [...m].map(([chave, v]) => ({ chave, m: createHash('md5').update(v).digest('hex') }));
    if (/^INSERT INTO memoria_conferencia/.test(sql)) dif.push(p[2] as number);
    return [{ n: 1 }];
  }) as never);
  await mem.conferir({ A: '1', QT_DIA_x: '1' }, []); await mem.conferir({ A: '2', QT_DIA_x: '2' }, []);
  expect(Object.fromEntries(m)).toEqual({ A: '2', QT_DIA_x: '2' }); expect(dif).toEqual([0, 1]);
});
it('robô com a planilha guardada na memória enxerga quem salvou no meio do ciclo', () => {
  const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
  const { W, f } = mk({}), D = '**MODELO:** GOL\n**PLACA:** ABC1D23\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n1. 5U0941005 | FAROL DIREITO | GENUÍNO';
  const c = W.novoCard('ABC1D23 GOL', D, 'EM COTAÇÃO'); f.vd_completasTodas_();
  const card = f.vd_api_('/cards/' + c.id, { query: { fields: 'name,desc' } }); expect(f.vd_descMudou_(card)).toBe(false);
  // outro processo gravou: Trello e cache comum novos, memória do robô velha
  const nova = D + '\n2. 5U0807221 | PARACHOQUE | GENUÍNO'; c.desc = 'vitrine nova';
  W.cache['vd_cmpg_' + c.id] = '#' + f.tr_hash_('vitrine nova') + '|' + Date.now() + '|' + nova;
  expect(f.vd_descMudou_(card)).toBe(true);
});
