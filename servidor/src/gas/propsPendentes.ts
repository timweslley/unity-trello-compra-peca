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
