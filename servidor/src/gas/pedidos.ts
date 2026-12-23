/**
 * 23/12/2026 (revisão do formulário) — cada gravação do formulário tem um número (rid) e roda uma vez só.
 *
 * Quando a conexão cai no meio, a tela pergunta "o pedido N entrou?" (fn vdf_estadoPedido):
 *  - feito       → devolve a resposta que se perdeu;
 *  - rodando     → a tela espera;
 *  - nada        → o pedido nunca chegou; o número é DESCARTADO na mesma hora (se chegar atrasado, é recusado);
 *  - desconhecido→ não dá para afirmar (erro no meio, banco fora): a tela manda conferir o card.
 * O banco cobre a troca de instância num deploy; sem banco, vale a memória do processo e a gravação não para.
 */
type Consulta = <T extends Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export type Estado = { estado: 'feito' | 'rodando' | 'nada' | 'desconhecido'; resposta?: string };
export const ridValido = (r: unknown): r is string => typeof r === 'string' && /^[\w-]{8,64}$/.test(r);
const recusa = (erro: string): string => JSON.stringify({ ok: false, erro });

export class Pedidos {
  private mem = new Map<string, { p: Promise<string>; estado: 'rodando' | 'feito' | 'erro'; resposta?: string; em: number }>();
  private descartados = new Map<string, number>();
  private limpezaEm = 0;
  constructor(private readonly consulta: Consulta, private readonly esperaBancoMs = 3000) {}

  private banco<T extends Record<string, unknown>>(sql: string, params: unknown[]): Promise<T[]> {
    let rel: NodeJS.Timeout | undefined;
    const q = this.consulta<T>(sql, params); q.catch(() => undefined);
    return Promise.race([q, new Promise<never>((_, n) => { rel = setTimeout(() => n(new Error('banco demorou')), this.esperaBancoMs); })]).finally(() => clearTimeout(rel));
  }

  /** Roda a gravação uma vez só; o mesmo número de novo recebe a resposta da primeira. */
  executar(rid: unknown, rodar: () => Promise<string>): Promise<string> {
    if (!ridValido(rid)) return rodar();
    const ja = this.mem.get(rid); if (ja) return ja.p;
    if (this.descartados.has(rid)) return Promise.resolve(recusa('Este envio chegou atrasado e foi descartado. Confira o card.'));
    this.limpar();
    const reg: { p: Promise<string>; estado: 'rodando' | 'feito' | 'erro'; resposta?: string; em: number } = { p: Promise.resolve(''), estado: 'rodando', em: Date.now() };
    reg.p = (async () => {
      try {
        const novo = await this.banco(`INSERT INTO pedido_gravacao (rid, estado) VALUES ($1, 'rodando') ON CONFLICT (rid) DO NOTHING RETURNING rid`, [rid]);
        if (!novo.length) {
          const [l] = await this.banco<{ estado: string; resposta: string | null }>(`SELECT estado, resposta FROM pedido_gravacao WHERE rid = $1`, [rid]);
          reg.estado = l?.estado === 'feito' ? 'feito' : 'erro';
          return reg.resposta = l?.estado === 'feito' && l.resposta ? l.resposta : recusa(l?.estado === 'descartado' ? 'Este envio chegou atrasado e foi descartado. Confira o card.' : 'Este envio já foi recebido. Confira o card antes de repetir.');
        }
      } catch (e) { console.error('[pedido] registrar', (e as Error).message); }   // banco fora: a gravação segue, com a memória do processo
      try {
        const t = await rodar();
        reg.estado = 'feito'; reg.resposta = t; void this.guardar(rid, 'feito', t);
        return t;
      } catch (e) { reg.estado = 'erro'; void this.guardar(rid, 'erro', null); throw e; }
    })();
    this.mem.set(rid, reg);
    return reg.p;
  }

  async estado(rid: unknown): Promise<Estado> {
    if (!ridValido(rid)) return { estado: 'desconhecido' };
    const m = this.mem.get(rid);
    if (m) return m.estado === 'feito' ? { estado: 'feito', resposta: m.resposta } : { estado: m.estado === 'rodando' ? 'rodando' : 'desconhecido' };
    this.descartados.set(rid, Date.now());   // antes de qualquer espera: se o pedido chegar agora, é recusado
    try {
      const novo = await this.banco(`INSERT INTO pedido_gravacao (rid, estado) VALUES ($1, 'descartado') ON CONFLICT (rid) DO NOTHING RETURNING rid`, [rid]);
      if (novo.length) return { estado: 'nada' };
      const [l] = await this.banco<{ estado: string; resposta: string | null }>(`SELECT estado, resposta FROM pedido_gravacao WHERE rid = $1`, [rid]);
      if (l?.estado === 'descartado') return { estado: 'nada' };
      if (l) this.descartados.delete(rid);   // já registrado por outra instância: quem responde é o banco
      if (l?.estado === 'feito' && l.resposta) return { estado: 'feito', resposta: l.resposta };
      return { estado: l?.estado === 'rodando' ? 'rodando' : 'desconhecido' };
    } catch (e) { console.error('[pedido] estado', (e as Error).message); return { estado: 'desconhecido' }; }
  }

  private async guardar(rid: string, estado: string, resposta: string | null): Promise<void> {
    try {
      await this.consulta(`INSERT INTO pedido_gravacao (rid, estado, resposta) VALUES ($1, $2, $3) ON CONFLICT (rid) DO UPDATE SET estado = EXCLUDED.estado, resposta = EXCLUDED.resposta`, [rid, estado, resposta]);
    } catch (e) { console.error('[pedido] guardar', (e as Error).message); }
  }

  private limpar(): void {
    const agora = Date.now(); if (agora - this.limpezaEm < 60 * 60_000) return; this.limpezaEm = agora;
    for (const [k, v] of this.mem) if (v.estado !== 'rodando' && agora - v.em > 60 * 60_000) this.mem.delete(k);
    for (const [k, v] of this.descartados) if (agora - v > 60 * 60_000) this.descartados.delete(k);
    this.consulta(`DELETE FROM pedido_gravacao WHERE em < now() - interval '2 days'`).catch((e) => console.error('[pedido] limpar', (e as Error).message));
  }
}
