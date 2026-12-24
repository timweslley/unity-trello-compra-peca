import { it, expect, vi, beforeEach, afterEach } from 'vitest';
// 24/12/2026 (revisão): memória do robô entre duas instâncias, chave do robô e banco sem resposta. Google e banco falsos; código real de ponte.ts.
vi.mock('node:worker_threads', async (o) => ({ ...(await o<any>()), Worker: class { constructor() { throw new Error('sem trabalhador no teste'); } } }));
const real = Date.now;
let desvio = 0, google: Record<string, string> = {}, banco: Record<string, any> = {}, modo = 'ok';
let aoGravar: null | ((op: any) => void) = null; const enviados: any[] = [];
vi.mock('../src/db.js', () => ({ banco: () => { throw new Error('x'); }, migrar: async () => [], fecharBanco: async () => {},
  consulta: async (sql: string, p: any[] = []) => {
    if (modo === 'pendurado') return new Promise(() => {});
    if (/INSERT INTO guardado .*robo_lider/s.test(sql)) return [{ nome: 'robo_lider' }];
    if (/INSERT INTO guardado/.test(sql)) { banco[p[0]] = p[1]; return []; }
    if (/LIKE 'props_pendentes_%'/.test(sql)) return Object.keys(banco).filter((k) => k.startsWith('props_pendentes_')).sort().map((nome) => ({ nome, valor: banco[nome] }));
    if (/DELETE FROM guardado WHERE nome = \$1/.test(sql)) { delete banco[p[0]]; return []; }
    return []; } }));
beforeEach(() => { desvio = 0; google = {}; banco = {}; modo = 'ok'; aoGravar = null; enviados.length = 0; Date.now = () => real() + desvio;
  process.env.DATABASE_URL = 'postgres://falso'; process.env.OCR_URL = process.env.URL_APP = 'http://falso.test/exec'; process.env.ROBO_SERVIDOR = 'ATIVO';
  vi.resetModules(); vi.stubGlobal('fetch', async (u: any, o: any) => {
    const b = JSON.parse(o?.body || '{}'), op = b.args?.[1] || {};
    if (b.fn !== 'vdf_servidorProps') throw new Error('rede bloqueada ' + u);
    if (op.ler) return { json: async () => ({ ok: true, r: { ...google } }) };
    enviados.push(op); if (aoGravar) aoGravar(op); Object.assign(google, op.set || {}); (op.del || []).forEach((k: string) => delete google[k]);
    return { json: async () => ({ ok: true, r: { ok: true } }) }; }); });
afterEach(() => { Date.now = real; vi.unstubAllGlobals(); });
const min = 60_000, em = () => Date.now();
const le = async (P: any, sl: string) => { await P.ehCardTesteDoPrincipal(sl); await new Promise((r) => setTimeout(r, 30)); return P.ehCardTesteDoPrincipal(sl); };

it('A: instância nova lembrou o pendente a caminho da antiga; a antiga entregou; o Google mudou depois', async () => {
  const t = em(); banco['props_pendentes_' + t] = JSON.stringify({ set: { TST_CARDS: '["VELHO"]' }, del: [], em: t });
  const P = await import('../src/gas/ponte.js'); await le(P, 'x');
  google.TST_CARDS = '["VELHO"]'; delete banco['props_pendentes_' + t];   // a instância antiga confirmou e tirou do banco
  google.TST_CARDS = '["NOVO"]';                                          // gravação mais nova (antiga ou Google)
  desvio = 6 * 60 * min; expect([await le(P, 'NOVO'), await le(P, 'VELHO')]).toEqual([true, false]);
});
it('B: instância nova não reenvia o lote que a antiga ainda pode estar entregando; depois de 5 min, sim', async () => {
  const t = em(); banco['props_pendentes_' + t] = JSON.stringify({ set: { RC_NFP_c: 'v1' }, del: [], em: t });
  const P = await import('../src/gas/ponte.js');
  await P.refazerPropsPendentes(); expect(enviados.length).toBe(0);
  desvio = 6 * min; await P.refazerPropsPendentes(); expect(google.RC_NFP_c).toBe('v1'); expect(Object.keys(banco)).toEqual([]);
});
it('C: chave VD_ROBO_SERVIDOR volta a NAO no Google; o servidor ATIVO precisa perceber e religar', async () => {
  google.VD_ROBO_SERVIDOR = 'NAO'; const P = await import('../src/gas/ponte.js');
  await P.minutoRobo().catch(() => null); expect(google.VD_ROBO_SERVIDOR).toBe('SIM');
  google.VD_ROBO_SERVIDOR = 'NAO'; 
  for (let i = 0; i < 3; i++) { desvio += 60 * min; await P.minutoRobo().catch(() => null); await new Promise((r) => setTimeout(r, 30)); }
  expect(google.VD_ROBO_SERVIDOR).toBe('SIM');
}, 15000);
it('D: banco que não responde (pendurado) não segura a leitura da memória do robô', async () => {
  google.TST_CARDS = '["X"]'; modo = 'pendurado'; const P = await import('../src/gas/ponte.js');
  expect(await Promise.race([P.ehCardTesteDoPrincipal('X'), new Promise((r) => setTimeout(() => r('travou'), 3000))])).toBe(true);
});
