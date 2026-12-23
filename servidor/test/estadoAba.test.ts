import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 23/12/2026: prazos e lembretes por card vão das Propriedades para a aba ESTADO sem perder nada (Estado.gs).
const src = readFileSync(path.resolve(__dirname, '..', '..', 'apps-script', 'Estado.gs'), 'utf8');
const id = (n: number) => n.toString(16).padStart(24, '0');
type Aba = unknown[][] | null;
/** mundo = o que sobrevive entre execuções. A gravação na aba só "pousa" no fim da execução (como no servidor) e pode falhar. */
function mundo(o: { aba?: Aba; board?: string; liga?: string } = {}) {
  const w = { props: { EST_ABA: o.liga ?? 'SIM' } as Record<string, string>, aba: (o.aba === undefined ? [['Chave', 'Valor', 'Quando']] : o.aba) as Aba, fora: false, criou: 0 };
  const roda = <T>(fn: (p: any) => T, falhaGravar = false): T => {
    const mem: unknown[][] | null = w.aba && w.aba.map((l) => l.slice());
    const props = { getProperty: (k: string) => (k in w.props ? w.props[k] : null), setProperty: (k: string, v: string) => { w.props[k] = String(v); }, deleteProperty: (k: string) => { delete w.props[k]; }, getProperties: () => ({ ...w.props }) };
    const sh = (m: unknown[][]) => ({ getLastRow: () => m.length, appendRow: (r: unknown[]) => { m.push(r.slice()); }, setFrozenRows() {},
      getRange: (l: number, c: number, nl = 1, nc = 1) => ({ getValue: () => m[l - 1]?.[c - 1] ?? '', getValues: () => Array.from({ length: nl }, (_, i) => Array.from({ length: nc }, (_, j) => m[l - 1 + i]?.[c - 1 + j] ?? '')),
        setValues: (v: unknown[][]) => v.forEach((r, i) => { const x = (m[l - 1 + i] ||= []); r.forEach((y, j) => { x[c - 1 + j] = y; }); }) }) });
    let nova: unknown[][] | null = mem;
    const ss = { getSheetByName: () => { if (w.fora) throw new Error('Sheets 503'); return nova && sh(nova); }, insertSheet: () => { w.criou++; nova = []; return sh(nova); } };
    const est = new Function('vd_board_', 'vd_prop_', 'vd_planilhaBackup_', 'PropertiesService', 'vd_legado_', 'console', src + '; return est_props_;')(
      () => o.board ?? 'principal', (k: string, d: string) => w.props[k] ?? d, () => ({ getParent: () => ss }), { getScriptProperties: () => props }, () => false, { log() {} });
    try { return fn(est()); } finally { if (!falhaGravar) w.aba = nova; }
  };
  return { w, roda };
}
const K = 'PZ_COL_' + id(1), S = 'SLA_' + id(2) + '_x_2026', S2 = 'SLA_I_' + id(3) + '_2026-12-20';

describe('aba ESTADO', () => {
  it('sem a aba no principal: não cria, não apaga nada e segue nas Propriedades', () => {
    const { w, roda } = mundo({ aba: null }); w.props[K] = 'lista|data';
    roda((p) => { expect(p.getProperty(K)).toBe('lista|data'); p.setProperty(S, 'hoje'); });
    expect(w.criou).toBe(0); expect(w.props[K]).toBe('lista|data'); expect(w.props[S]).toBe('hoje');
  });
  it('copia numa execução e só apaga na seguinte, depois de ler da aba', () => {
    const { w, roda } = mundo(); Object.assign(w.props, { [K]: 'lista|data', [S]: 'ontem', VD_OUTRA: 'fica' });
    roda((p) => { expect(p.getProperty(K)).toBe('lista|data'); }); expect(w.props[K]).toBe('lista|data');
    roda((p) => { expect(p.getProperty(K)).toBe('lista|data'); expect(p.getProperty(S)).toBe('ontem'); });
    expect(K in w.props || S in w.props).toBe(false); expect(w.props.VD_OUTRA).toBe('fica'); expect(w.props.EST_MIGROU).toBe('SIM');
    roda((p) => expect(p.getProperty(S)).toBe('ontem'));
  });
  it('gravação da planilha que se perde não apaga as Propriedades', () => {
    const { w, roda } = mundo(); w.props[K] = 'lista|data';
    for (let i = 0; i < 3; i++) roda((p) => { p.getProperty(K); }, true);
    expect(w.props[K]).toBe('lista|data'); roda(() => 0); roda((p) => expect(p.getProperty(K)).toBe('lista|data')); expect(K in w.props).toBe(false);
  });
  it('valor alterado durante a mudança: vale o novo', () => {
    const { w, roda } = mundo(); w.props[K] = 'velho';
    roda((p) => { p.setProperty(K, 'novo'); expect(p.getProperty(K)).toBe('novo'); });
    roda((p) => expect(p.getProperty(K)).toBe('novo')); expect(K in w.props).toBe(false);
  });
  it('planilha fora do ar: antes da mudança segue; depois dela espera o próximo ciclo em vez de repetir lembretes', () => {
    const { w, roda } = mundo(); w.props[S2] = 'ontem'; w.fora = true;
    roda((p) => expect(p.getProperty(S2)).toBe('ontem')); w.fora = false; roda(() => 0); roda(() => 0); w.fora = true;
    expect(() => roda(() => 0)).toThrow(/próximo ciclo/); w.fora = false; roda((p) => expect(p.getProperty(S2)).toBe('ontem'));
  });
  it('mais de 400 chaves: vai aos poucos e termina sem perder nenhuma', () => {
    const { w, roda } = mundo(); for (let i = 0; i < 1000; i++) w.props['PZ_AT_' + id(i)] = 'v' + i;
    for (let i = 0; i < 6; i++) roda(() => 0);
    expect(Object.keys(w.props).filter((k) => /^PZ_AT_/.test(k))).toHaveLength(0);
    roda((p) => { for (let i = 0; i < 1000; i++) if (p.getProperty('PZ_AT_' + id(i)) !== 'v' + i) throw new Error('perdeu ' + i); }); expect(w.aba).toHaveLength(1001);
  });
  it('desligado: tudo como antes', () => { const { w, roda } = mundo({ liga: 'NAO' }); roda((p) => p.setProperty(K, 'x')); expect(w.props[K]).toBe('x'); });
});
