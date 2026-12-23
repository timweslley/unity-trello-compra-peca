import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 22/12/2026 (23h38, 13 cards): a leitura da aba TRAVA falhou num ciclo e o robô julgou a VITRINE como se fosse a descrição
// completa — "PEÇA NOVA" com modelo, placa e chassi, e card de ENCERRADO/ENTREGUES para FALTA DADOS. (Dados inventados.)
const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');
const ID = '6aeb974139141b8f271e2d2c';
const VITRINE = '**FUSCA · 1980 · VERDE · PARTICULAR**\nZZT9A00\n\n1. **FAROL DIREITO**\n    - 🛒 LOJA · R$ 40,00 · previsão 10/11 ✔\n2. **PARALAMA DIREITO**';
const COMPLETA = 'MODELO: FUSCA\nANO: 1980\nPLACA: ZZT9A00\n\nPEÇAS:\n0000 | FAROL DIREITO | PARALELO\n0000 | PARALAMA DIREITO | PARALELO\n\n=== COTAÇÃO (compras) ===\n';

function montar() {
  const props: Record<string, string> = {}, cache: Record<string, string> = {}, acoes: string[] = [];
  const P = { getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = String(v); }, deleteProperty: (k: string) => { delete props[k]; }, getProperties: () => ({ ...props }) };
  const PropertiesService = { getScriptProperties: () => P };
  const CacheService = { getScriptCache: () => ({ get: (k: string) => cache[k] ?? null, put: (k: string, v: string) => { cache[k] = v; }, remove: (k: string) => { delete cache[k]; } }) };
  const Utilities = { DigestAlgorithm: { MD5: 'md5' }, Charset: { UTF_8: 'utf8' }, computeDigest: (_a: string, s: string) => Buffer.from(s), formatDate: () => '2026-12-22',
    base64Encode: (b: Buffer) => { let h = 7n; for (const x of b) h = (h * 1099511628211n + BigInt(x)) % (1n << 64n); return h.toString(36).padStart(12, '0').split('').reverse().join(''); } };
  const fim = `
    vd_mover_ = function (c, l) { ACOES.push('mover ' + l); };
    vd_comentar_ = function () { ACOES.push('comentar'); };
    vd_criador_ = function () { return ''; };
    vd_pecasSemCotacao_ = function () { return []; };
    tr_aba_ = function () { throw new Error('Sheets 503'); };
    return { vd_conferirPosCotacao_, vd_conferirCard_, vd_completa_, vd_fdPendentes_, FALTA: VD.LISTA_FALTA, COT: VD.LISTA_COTACAO };`;
  const f = new Function('console', 'PropertiesService', 'CacheService', 'Utilities', 'ACOES', src + fim)({ log() {} }, PropertiesService, CacheService, Utilities, acoes) as any;
  const ctx = { modoAtivo: true, urlForm: '', prazo: Date.now() + 60_000, listas: { [f.FALTA]: 'FALTA', [f.COT]: 'COT', ENCERRADO: 'ENC' } };
  const card = (desc: string) => ({ id: ID, name: 'ZZT9A00 FUSCA', desc, idList: 'ENC', shortLink: 'x', labels: [] });
  return { f, ctx, card, props, cache, acoes };
}

describe('card lido sem a descrição completa (22/12/2026)', () => {
  it('não acusa peça nova, não move, não troca a base e volta no próximo ciclo', () => {
    const m = montar();
    m.f.vd_conferirPosCotacao_(m.card(COMPLETA), m.ctx);
    const base = m.props['VD_PK2_' + ID];
    const r = m.f.vd_conferirPosCotacao_(m.card(VITRINE), m.ctx);
    expect(r.pular).toBe(true);
    expect(m.acoes).toEqual([]);
    expect(m.props['VD_PK2_' + ID]).toBe(base);
    expect(m.f.vd_fdPendentes_()).toContain(ID);
    expect(m.f.vd_conferirPosCotacao_(m.card(COMPLETA), m.ctx).acao).toBe('sem peça nova');
    expect(m.acoes).toEqual([]);
  });
  it('peça nova de verdade continua voltando o card', () => {
    const m = montar();
    m.f.vd_conferirPosCotacao_(m.card(COMPLETA), m.ctx);
    m.f.vd_conferirPosCotacao_(m.card(COMPLETA.replace('\n\n===', '\n0000 | GRADE | PARALELO\n\n===')), m.ctx);
    expect(m.acoes.filter((a) => a.startsWith('mover'))).toHaveLength(1);
  });
  it('EM COTAÇÃO / FALTA DADOS: card já conferido também espera', () => {
    const m = montar();
    m.props['VD_PK2_' + ID] = '[]'; m.props['VD_DUP_' + ID] = '1';
    expect(m.f.vd_conferirCard_(m.card(VITRINE), m.ctx).pular).toBe(true);
    expect(m.acoes).toEqual([]);
  });
  it('erro de leitura não fica guardado no cache como "sem completa"', () => {
    const m = montar();
    expect(m.f.vd_completa_(ID, VITRINE)).toBe('');
    expect(m.cache['vd_cmp_' + ID]).toBeUndefined();
  });
});
