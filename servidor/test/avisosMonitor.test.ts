import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/* 01/12/2026 — dois acertos vindos do monitor (16/11 a 01/12): aviso ⚠️ FALTA DADOS em rajada e lembrete ⏰ com a data
 * antiga quando o card volta para a mesma coluna. Os testes rodam as funções de apps-script/Validacao.gs com dublês. */
const src = readFileSync(path.resolve(__dirname, '..', '..', 'apps-script', 'Validacao.gs'), 'utf8');
function trecho(ini: string, fim: string) { const a = src.indexOf(ini), b = src.indexOf(fim, a); if (a < 0 || b < 0) throw new Error('trecho não achado: ' + ini); return src.slice(a, b); }
const codigo = trecho('var VD_FD = {', 'function vd_comentar_(') + trecho('function pz_colRevalida_()', 'function pz_labelId_(') + trecho('function vd_linkUnicoLigado_()', '/**\n * Garante em TODOS');

function mundo(o: { quadro?: string; props?: Record<string, string>; historico?: any[] | null }) {
  const p: Record<string, string> = { ...(o.props || {}) };
  const chamadas = { api: 0 };
  const f = new Function('console', 'props', 'chamadas', `
    var vd_board_ = function () { return ${JSON.stringify(o.quadro || 'ZX4gRmnX')}; };
    var vd_prop_ = function (k, d) { return props.getProperty(k) || d; };
    var vd_api_ = function () { chamadas.api++; ${o.historico === null ? "throw new Error('Trello 502');" : 'return ' + JSON.stringify(o.historico || []) + ';'} };
    ${codigo}
    return { vd_fdCalma_, pz_entradaColuna_, vd_anexarLink_ };`);
  const props = { getProperty: (k: string) => (k in p ? p[k] : null), setProperty: (k: string, v: string) => { p[k] = v; } };
  return { ...(f(console, props, chamadas) as any), props, p, chamadas };
}
const ID = '692e0000aaaaaaaaaaaaaaaa';   // 692e0000 hex = 02/12/2025… só importa a conta em segundos
const CRIADO = parseInt('692e0000', 16) * 1000;

describe('aviso ⚠️ FALTA DADOS sem rajada', () => {
  it('mesma falta avisada há 25 s por outra execução: não repete (EPU6J15)', () => {
    const m = mundo({ props: { ['VD_FDT_' + ID]: (CRIADO + 600000) + '|chassi|modelo' } });
    expect(m.vd_fdCalma_(ID, 'chassi|modelo', CRIADO + 625000, m.props)).toBe('IGUAL');
  });
  it('falta diferente 2 min depois do último aviso: segura; depois de 5 min, avisa', () => {
    const m = mundo({ props: { ['VD_FDT_' + ID]: (CRIADO + 600000) + '|chassi|modelo' } });
    expect(m.vd_fdCalma_(ID, 'chassi', CRIADO + 720000, m.props)).toBe('ESPERAR');
    expect(m.vd_fdCalma_(ID, 'chassi', CRIADO + 600000 + 301000, m.props)).toBe('');
  });
  it('mesma falta de novo depois de 10 min (ex.: card voltou a ficar incompleto): avisa', () => {
    const m = mundo({ props: { ['VD_FDT_' + ID]: (CRIADO + 600000) + '|chassi' } });
    expect(m.vd_fdCalma_(ID, 'chassi', CRIADO + 600000 + 11 * 60000, m.props)).toBe('');
  });
  it('card da Rotina com menos de 3 min: espera o orçamento entrar; card da equipe avisa na hora', () => {
    const rot = mundo({ props: { ['VD_ROTINA_' + ID]: '1' } });
    expect(rot.vd_fdCalma_(ID, 'chassi', CRIADO + 60000, rot.props)).toBe('ESPERAR');
    expect(rot.vd_fdCalma_(ID, 'chassi', CRIADO + 200000, rot.props)).toBe('');
    const eq = mundo({});
    expect(eq.vd_fdCalma_(ID, 'chassi', CRIADO + 60000, eq.props)).toBe('');
  });
  it('no principal vem ligado (02/12/2026); VD_FD_CALMA=NAO desliga', () => {
    const m = mundo({ quadro: 'PRINCIPAL', props: { VD_FD_CALMA: 'NAO', ['VD_FDT_' + ID]: (CRIADO + 600000) + '|chassi' } });
    expect(m.vd_fdCalma_(ID, 'chassi', CRIADO + 601000, m.props)).toBe('');
    const l = mundo({ quadro: 'PRINCIPAL', props: { ['VD_FDT_' + ID]: (CRIADO + 600000) + '|chassi' } });
    expect(l.vd_fdCalma_(ID, 'chassi', CRIADO + 601000, l.props)).toBe('IGUAL');
  });
});

describe('entrada na coluna quando o card sai e volta', () => {
  const volta = [{ type: 'updateCard', date: '2026-11-19T13:58:00.000Z', data: { listAfter: { id: 'ENT' } } }, { type: 'updateCard', date: '2026-11-19T12:00:00.000Z', data: { listAfter: { id: 'ENC' } } }];
  it('card voltou para a mesma coluna (atividade mudou): pega a entrada nova (AZV7F58)', () => {
    const m = mundo({ historico: volta, props: { PZ_COL_c1: 'ENT|2026-11-04T10:00:00.000Z|2026-11-10T09:00:00.000Z' } });
    expect(m.pz_entradaColuna_({ id: 'c1', idList: 'ENT', dateLastActivity: '2026-11-19T13:58:00.000Z' }, m.props)).toBe('2026-11-19T13:58:00.000Z');
    expect(m.p.PZ_COL_c1).toBe('ENT|2026-11-19T13:58:00.000Z|2026-11-19T13:58:00.000Z');
  });
  it('card parado (mesma atividade): usa o guardado, sem chamar o Trello', () => {
    const m = mundo({ historico: volta, props: { PZ_COL_c1: 'ENT|2026-11-04T10:00:00.000Z|2026-11-10T09:00:00.000Z' } });
    expect(m.pz_entradaColuna_({ id: 'c1', idList: 'ENT', dateLastActivity: '2026-11-10T09:00:00.000Z' }, m.props)).toBe('2026-11-04T10:00:00.000Z');
    expect(m.chamadas.api).toBe(0);
  });
  it('só comentário novo (não saiu da coluna): confere e mantém a entrada antiga', () => {
    const m = mundo({ historico: [{ type: 'updateCard', date: '2026-11-04T10:00:00.000Z', data: { listAfter: { id: 'ENT' } } }], props: { PZ_COL_c1: 'ENT|2026-11-04T10:00:00.000Z|2026-11-10T09:00:00.000Z' } });
    expect(m.pz_entradaColuna_({ id: 'c1', idList: 'ENT', dateLastActivity: '2026-11-20T08:00:00.000Z' }, m.props)).toBe('2026-11-04T10:00:00.000Z');
  });
  it('Trello fora na conferência: fica com a data que já tinha (não zera a contagem)', () => {
    const m = mundo({ historico: null, props: { PZ_COL_c1: 'ENT|2026-11-04T10:00:00.000Z|x' } });
    expect(m.pz_entradaColuna_({ id: 'c1', idList: 'ENT', dateLastActivity: 'y' }, m.props)).toBe('2026-11-04T10:00:00.000Z');
  });
  it('no principal com PZ_COL_REVALIDA=NAO segue como antes (guardado vale)', () => {
    const m = mundo({ quadro: 'PRINCIPAL', historico: volta, props: { PZ_COL_REVALIDA: 'NAO', PZ_COL_c1: 'ENT|2026-11-04T10:00:00.000Z' } });
    expect(m.pz_entradaColuna_({ id: 'c1', idList: 'ENT', dateLastActivity: '2026-11-19T13:58:00.000Z' }, m.props)).toBe('2026-11-04T10:00:00.000Z');
    expect(m.chamadas.api).toBe(0);
  });
});

describe('link do formulário anexado uma vez só', () => {
  function mundoLink(quadro: string, jaTem: any[], chave?: string) {
    const posts: any[] = [];
    const f = new Function('posts', `
      var VD_LINK = { EDITAR: '✏️ EDITAR/INCLUIR PEÇA', COMPRA: '💰 COTAÇÃO/COMPRA/RECEBIMENTO', RX_EDITAR: /EDITAR/, RX_COMPRA: /COTA[ÇC][ÃA]O/ };
      var vd_board_ = function () { return ${JSON.stringify(quadro)}; };
      var vd_prop_ = function (k, d) { return ${JSON.stringify(chave || '')} || d; };
      var vd_api_ = function (c, o) { if (o && o.method === 'post') { posts.push(o.payload); return {}; } return ${JSON.stringify(jaTem)}; };
      ${trecho('function vd_linkUnicoLigado_()', '/**\n * Garante em TODOS')}
      return vd_anexarLink_;`);
    return { anexar: f(posts) as (c: any, t: string, u: string) => boolean, posts };
  }
  const card = { id: 'c1', shortLink: 'abc' };
  it('o outro lado já anexou: não anexa de novo (jrwkuGdz)', () => {
    const m = mundoLink('ZX4gRmnX', [{ name: '✏️ EDITAR/INCLUIR PEÇA', url: 'u' }]);
    expect(m.anexar(card, 'EDITAR', 'https://f')).toBe(false);
    expect(m.posts.length).toBe(0);
    expect(m.anexar(card, 'COMPRA', 'https://f')).toBe(true);
    expect(m.posts[0]).toMatchObject({ url: 'https://f?card=abc&modo=compras', name: '💰 COTAÇÃO/COMPRA/RECEBIMENTO' });
  });
  it('no principal vem ligado; com VD_LINK_UNICO=NAO anexa como antes', () => {
    const m = mundoLink('PRINCIPAL', [{ name: '✏️ EDITAR/INCLUIR PEÇA', url: 'u' }], 'NAO');
    expect(m.anexar(card, 'EDITAR', 'https://f')).toBe(true);
    const l = mundoLink('PRINCIPAL', [{ name: '✏️ EDITAR/INCLUIR PEÇA', url: 'u' }]);
    expect(l.anexar(card, 'EDITAR', 'https://f')).toBe(false);
  });
});

describe('cópia oficial lida em lote: card com duas linhas na TRAVA', () => {
  it('vale a primeira linha com texto, não a última (RHH0C51)', () => {
    const linhas = [['c1', 'h', 'd', 'v', 'TEXTO ATUAL'], ['c2', 'h', 'd', 'v', ''], ['c1', 'h', 'd', 'v', 'TEXTO VELHO'], ['c2', 'h', 'd', 'v', 'SÓ NA SEGUNDA'], ['c3', 'h', 'd', 'v', '']];
    const f = new Function(`
      var VD_CMP_MEM = null, VD_CMP_H = {}, VD_CMP_EM = 0;
      var tr_aba_ = function () { return { getLastRow: function () { return ${linhas.length + 1}; }, getRange: function (l, c, nl, nc) { return { getValues: function () { return ${JSON.stringify(linhas)}.map(function (r) { return r.slice(c - 1, c - 1 + (nc || 1)); }); } }; } }; };
      ${trecho('function vd_completasTodas_()', '/** Troca, no que o Trello devolveu')}
      return vd_completasTodas_();`);
    expect(f()).toEqual({ c1: 'TEXTO ATUAL', c2: 'SÓ NA SEGUNDA', c3: '' });
  });
});

describe('resumo do comentário 💰 COTAÇÃO', () => {
  const srcF = readFileSync(path.resolve(__dirname, '..', '..', 'apps-script', 'FormularioServidor.gs'), 'utf8');
  const a = srcF.indexOf('function vdf_resumoCotacao_('), b = srcF.indexOf('/** Card já existe', a);
  const faz = (quadro: string, chave?: string) => new Function(`var vd_board_ = function () { return ${JSON.stringify(quadro)}; }; var vd_prop_ = function (k, d) { return ${JSON.stringify(chave || '')} || d; }; ${srcF.slice(a, b)} return vdf_resumoCotacao_;`)() as (...x: any[]) => string;
  it('envio só com observação depois de salvar aos poucos: não diz "0 cotação(ões)" (STG3I57)', () => {
    expect(faz('ZX4gRmnX')(false, 0, 0, 0, 1, 0, 0)).toBe('enviada (salva antes aos poucos) · 1 observação(ões)');
    expect(faz('ZX4gRmnX')(false, 6, 6, 1, 0, 2, 0)).toBe('6 cotação(ões) em 6 peça(s) · 1 NT · 2 sem cotação (com motivo)');
    expect(faz('ZX4gRmnX')(true, 0, 0, 0, 0, 0, 0)).toBe('enviada (salva antes aos poucos)');
  });
  it('no principal vem ligado; com VD_COT_RESUMO=NAO o texto é o de antes', () => {
    expect(faz('PRINCIPAL', 'NAO')(false, 0, 0, 0, 1, 0, 0)).toBe('0 cotação(ões) em 0 peça(s)');
    expect(faz('PRINCIPAL', 'NAO')(false, 6, 6, 1, 0, 0, 0)).toBe('6 cotação(ões) em 6 peça(s) · 1 NT');
    expect(faz('PRINCIPAL')(false, 0, 0, 0, 1, 0, 0)).toBe('enviada (salva antes aos poucos) · 1 observação(ões)');
  });
});
