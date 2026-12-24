/**
 * 23/12/2026 (SEB0J49): a nota desligada da peça em 25/11 continuava ligada. Gravação da memória do robô que falha é guardada e refeita
 * DEPOIS da próxima que dá certo — se as duas eram da mesma chave, a antiga voltava por cima da nova. Agora, ao refazer, sai do lote
 * a chave que o servidor gravou de novo depois daquela falha.
 */
export interface Lote { set: Record<string, string>; del: string[]; em?: number }
export class UltimaEscrita {
  private quando = new Map<string, number>();
  private relogio = 0;
  /** Hora desta gravação (sempre crescente, mesmo no mesmo milissegundo). */
  anotar(set: Record<string, string>, del: string[]): number {
    this.relogio = Math.max(Date.now(), this.relogio + 1);
    for (const k of [...Object.keys(set), ...del]) this.quando.set(k, this.relogio);
    return this.relogio;
  }
  /** O que ainda vale refazer de um lote gravado em `em`. */
  aindaVale(l: Lote, em: number): { set: Record<string, string>; del: string[] } {
    const vale = (k: string): boolean => (this.quando.get(k) ?? 0) <= em;
    return { set: Object.fromEntries(Object.entries(l.set || {}).filter(([k]) => vale(k))), del: (l.del || []).filter(vale) };
  }
}

/**
 * 24/12/2026 (revisão): o que o servidor gravou vale sobre a leitura do Google até ele CONFIRMAR que recebeu (antes: 60 s, e com o
 * Google fora por mais tempo a gravação seguinte no mesmo card apagava a anterior). Confirmada, ainda vale para leitura que
 * começou antes da confirmação.
 */
export class EscritasRecentes {
  private m = new Map<string, { v: string | null; em: number; ok?: number }>();
  anotar(set: Record<string, string>, del: string[], em: number): void {
    for (const [k, v] of Object.entries(set)) this.m.set(k, { v, em });
    for (const k of del) this.m.set(k, { v: null, em });
  }
  /** Pendente de antes (outra instância): entra sem passar por cima de gravação mais nova. */
  lembrar(l: Lote): void {
    const em = l.em ?? 0, livre = (k: string): boolean => (this.m.get(k)?.em ?? -1) < em;
    this.anotar(Object.fromEntries(Object.entries(l.set || {}).filter(([k]) => livre(k))), (l.del || []).filter(livre), em);
  }
  confirmar(set: Record<string, string>, del: string[], em: number): void {
    for (const k of [...Object.keys(set), ...del]) { const x = this.m.get(k); if (x && x.em <= em) x.ok = Date.now(); }
  }
  /** Lote de outra instância que saiu do banco: já está no Google, que volta a valer. */
  esquecer(l: Lote): void {
    for (const k of [...Object.keys(l.set || {}), ...(l.del || [])]) if (this.m.get(k)?.em === (l.em ?? 0)) this.m.delete(k);
  }
  chaves(): string[] { return [...this.m.keys()]; }
  /** Põe por cima do que foi lido do Google numa leitura começada em `inicio`. */
  aplicar(v: Record<string, string>, inicio: number): void {
    for (const [k, x] of this.m) {
      if (x.ok && Date.now() - x.ok > 180_000) { this.m.delete(k); continue; }
      if (!x.ok || x.ok >= inicio - 60_000) { if (x.v === null) delete v[k]; else v[k] = x.v; }
    }
  }
}
