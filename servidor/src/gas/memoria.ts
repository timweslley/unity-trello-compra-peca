/**
 * 23/12/2026 (Weslley: "passar para o banco") — memória do robô no Postgres, ETAPA 1: cópia conferida.
 *
 * A memória do robô são as Propriedades do Script (limite do Google: 500 KB). Nesta etapa o Google continua valendo e nada é lido
 * daqui para decidir coisa alguma: tudo o que o servidor grava lá é gravado também na tabela memoria_robo e, a cada 30 min, os
 * dois lados são comparados. Falha do banco nunca chega ao robô (segundo plano, com nova tentativa).
 *
 * Diferença só conta quando a mesma CHAVE aparece em duas conferências seguidas (24/12/2026: antes exigia o mesmo valor, e chave que
 * muda sempre nunca era acertada). QT_* são contadores que o próprio Google mexe: são acertados, mas não contam como diferença.
 * Regra — uma gravação ainda a caminho do Google não é
 * diferença. A confirmada é registrada (memoria_conferencia) e o banco é acertado pelo Google.
 * Desligar: MEMORIA_BANCO=NAO. Acompanhar: GET /tarefas/robo/memoria.
 */
import { createHash } from 'node:crypto';

type Consulta = <T extends Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export type Tipo = 'falta no banco' | 'sobra no banco' | 'valor diferente';
export interface Diferenca { chave: string; tipo: Tipo; marca: string }

const SEGREDO = /TOKEN|SECRET|SEGREDO|SENHA|PASSW|CREDENC|COOKIE|BEARER|API_?KEY|PRIVATE|(^|_)KEY$|(^|_)CHAVE$/i;
const SO_GOOGLE = /^QT_/;
export const ehSegredo = (k: string): boolean => SEGREDO.test(k);
const md5 = (s: string): string => createHash('md5').update(Buffer.from(s, 'utf8')).digest('hex');
const limpo = (v: string): string => v.replace(/\u0000/g, '');   // o Postgres não aceita o caractere nulo em texto
const grupo = (k: string): string => (k.match(/^[A-Z]+_[A-Z0-9]*?(?=_|$|[0-9a-f]{24})/) || k.match(/^[A-Za-z]+/) || ['?'])[0];

/** Google × banco (md5 por chave). `ignorar` = chaves gravadas agora há pouco, ainda a caminho de um dos lados. */
export function comparar(google: Record<string, string>, banco: Map<string, string>, ignorar: Set<string>): Diferenca[] {
  const out: Diferenca[] = [];
  for (const [k, v] of Object.entries(google)) {
    if (ehSegredo(k) || ignorar.has(k)) continue;
    const g = md5(limpo(v)), b = banco.get(k);
    if (b === undefined) out.push({ chave: k, tipo: 'falta no banco', marca: g });
    else if (b !== g) out.push({ chave: k, tipo: 'valor diferente', marca: g });
  }
  for (const k of banco.keys()) if (!Object.prototype.hasOwnProperty.call(google, k) && !ignorar.has(k)) out.push({ chave: k, tipo: 'sobra no banco', marca: '' });
  return out;
}

export class MemoriaBanco {
  private espera = new Map<string, string | null>();
  private gravando: Promise<void> | null = null;
  private suspeitas = new Map<string, string>();
  private ultima = 0;
  private conferindo = false;
  private estado = { gravadas: 0, falhas: 0, ultimoErro: '', conferencias: 0, copiaInicial: 0, diferencas: 0, ultimaConferencia: '' };
  constructor(private readonly consulta: Consulta, private readonly aCadaMs = 30 * 60_000, private readonly suspeitaMs = 5 * 60_000) {}

  /** O servidor acabou de mandar isto para o Google: vai também para o banco, em segundo plano. */
  anotar(set: Record<string, string>, del: string[]): void {
    for (const [k, v] of Object.entries(set)) if (!ehSegredo(k)) this.espera.set(k, limpo(String(v)));
    for (const k of del) if (!ehSegredo(k)) this.espera.set(k, null);
    void this.descarregar();
  }

  /** Grava o que está em espera; o que falhar fica para a próxima. */
  descarregar(): Promise<void> {
    if (this.gravando) return this.gravando;
    this.gravando = (async () => {
      while (this.espera.size) {
        const lote = [...this.espera], set = lote.filter((x): x is [string, string] => x[1] !== null), del = lote.filter((x) => x[1] === null).map((x) => x[0]);
        if (set.length) await this.gravar(set);
        if (del.length) await this.consulta(`DELETE FROM memoria_robo WHERE chave = ANY($1::text[])`, [del]);
        for (const [k, v] of lote) if (this.espera.get(k) === v) this.espera.delete(k);   // mudou no meio: fica para a próxima volta
        this.estado.gravadas += lote.length;
      }
    })().catch((e) => { this.falhou(e); }).finally(() => { this.gravando = null; });
    return this.gravando;
  }

  private async gravar(linhas: Array<[string, string]>): Promise<void> {
    await this.consulta(`INSERT INTO memoria_robo (chave, valor) SELECT * FROM unnest($1::text[], $2::text[])
      ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor, alterada_em = now() WHERE memoria_robo.valor IS DISTINCT FROM EXCLUDED.valor`,
    [linhas.map((x) => x[0]), linhas.map((x) => x[1])]);
  }
  private falhou(e: unknown): void { this.estado.falhas++; this.estado.ultimoErro = new Date().toISOString() + ' ' + (e as Error).message.slice(0, 160); console.error('[memória no banco]', (e as Error).message); }

  /** Já é hora de comparar? (30 min; 5 min quando há diferença a confirmar) */
  naHora(): boolean { return !this.conferindo && Date.now() - this.ultima >= ([...this.suspeitas.keys()].some((k) => !SO_GOOGLE.test(k)) ? this.suspeitaMs : this.aCadaMs); }

  /** Compara com as propriedades que ACABARAM de ser lidas do Google (`google`, sem nada misturado). Nunca lança erro. */
  async conferir(google: Record<string, string>, recentes: Iterable<string>): Promise<Diferenca[]> {
    if (this.conferindo || !Object.keys(google).length) return [];   // leitura vazia não é memória vazia
    this.conferindo = true;
    try {
      const ignorar = new Set(recentes);
      for (const k of this.espera.keys()) ignorar.add(k);
      await this.descarregar();
      const banco = new Map((await this.consulta<{ chave: string; m: string }>(`SELECT chave, md5(valor) AS m FROM memoria_robo`)).map((r) => [r.chave, r.m]));
      for (const k of this.espera.keys()) ignorar.add(k);
      this.ultima = Date.now();
      const [ja] = await this.consulta<{ n: number }>(`SELECT count(*)::int AS n FROM memoria_conferencia`);
      const total = Object.keys(google).filter((k) => !ehSegredo(k)).length;
      if (!ja?.n) {   // primeira vez: copia tudo o que já existe (não é diferença)
        const novas = Object.entries(google).filter(([k]) => !ehSegredo(k) && !ignorar.has(k) && !banco.has(k)).map(([k, v]) => [k, limpo(v)] as [string, string]);
        for (let i = 0; i < novas.length; i += 500) await this.consulta(`INSERT INTO memoria_robo (chave, valor) SELECT * FROM unnest($1::text[], $2::text[]) ON CONFLICT (chave) DO NOTHING`,
          [novas.slice(i, i + 500).map((x) => x[0]), novas.slice(i, i + 500).map((x) => x[1])]);
        this.estado.copiaInicial = novas.length;
        await this.registrar(total, 0, [], 'cópia inicial: ' + novas.length);
        return [];
      }
      const dif = comparar(google, banco, ignorar), conf = dif.filter((d) => this.suspeitas.has(d.chave)), contam = conf.filter((d) => !SO_GOOGLE.test(d.chave));
      this.suspeitas = new Map(dif.filter((d) => !conf.includes(d)).map((d) => [d.chave, d.tipo + '|' + d.marca]));
      await this.registrar(total, this.suspeitas.size, contam);
      if (conf.length) {   // etapa 1: o Google vale — o banco é acertado por ele (sem passar por cima de gravação mais nova)
        const livres = conf.filter((d) => !this.espera.has(d.chave));
        const set = livres.filter((d) => d.tipo !== 'sobra no banco').map((d) => [d.chave, limpo(google[d.chave])] as [string, string]);
        const del = livres.filter((d) => d.tipo === 'sobra no banco').map((d) => d.chave);
        if (set.length) await this.gravar(set);
        if (del.length) await this.consulta(`DELETE FROM memoria_robo WHERE chave = ANY($1::text[])`, [del]);
        this.estado.diferencas += contam.length;
      }
      return conf;
    } catch (e) { this.ultima = Date.now() - this.aCadaMs + this.suspeitaMs; this.falhou(e); return []; }   // tenta de novo em 5 min
    finally { this.conferindo = false; }
  }

  private async registrar(chaves: number, suspeitas: number, conf: Diferenca[], nota = ''): Promise<void> {
    const por: Record<string, number> = {};
    for (const d of conf) { const k = d.tipo + ': ' + grupo(d.chave); por[k] = (por[k] || 0) + 1; }
    this.estado.conferencias++; this.estado.ultimaConferencia = new Date().toISOString();
    await this.consulta(`INSERT INTO memoria_conferencia (em, chaves, suspeitas, diferencas, detalhe) VALUES (clock_timestamp(), $1, $2, $3, $4)`,
      [chaves, suspeitas, conf.length, JSON.stringify(nota ? { nota } : por)]);
  }

  /** Para o endpoint de acompanhamento: só contagens e nomes de grupo. */
  async resumo(): Promise<Record<string, unknown>> {
    const base = { ...this.estado, emEspera: this.espera.size, aConfirmar: this.suspeitas.size };
    try {
      const [t] = await this.consulta<{ n: number; kb: number }>(`SELECT count(*)::int AS n, (coalesce(sum(length(chave) + length(valor)), 0) / 1024)::int AS kb FROM memoria_robo`);
      const [d] = await this.consulta<{ n: number; dif: number; desde: string | null }>(`SELECT count(*)::int AS n, coalesce(sum(diferencas), 0)::int AS dif, min(em)::text AS desde FROM memoria_conferencia`);
      const ult = await this.consulta(`SELECT em, chaves, suspeitas, diferencas, detalhe FROM memoria_conferencia ORDER BY em DESC LIMIT 20`);
      return { ok: true, vale: 'Google (etapa 1: o banco é cópia)', ...base, banco: { chaves: t?.n, kb: t?.kb }, total: { conferencias: d?.n, diferencas: d?.dif, desde: d?.desde }, ultimas: ult };
    } catch (e) { return { ok: false, erro: (e as Error).message.slice(0, 160), ...base }; }
  }
}
