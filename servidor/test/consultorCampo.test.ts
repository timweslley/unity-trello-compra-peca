import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 17/12/2026 (Weslley: "Ajusta rotina pra colocar o @ certo") — campo Consultor com "sidi"/"SID" virava "@sidi", que não é
// usuário do Trello. Agora só vale membro do quadro; apelido que bate com um membro só vira o @ dele; senão quem criou o card.
const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');

const MEMBROS = [
  ['TIM', 'timweslley'], ['BRUNO DOS SANTOS', 'sinistrosunity'], ['CONTAS', 'contas13'], ['BRUNO BOSCO', 'brunobosco3'],
  ['JEZIEL BARBOZA', 'jeziel'], ['MARIANA MATOS', 'marimatos26'], ['SIDCLEI MALMANN', 'sidcleimalmann1'],
  ['EDILSON TIBES', 'edilsontibes1'], ['LUCAS MOREIRA', 'lucasmoreira50'], ['COMERCIAL UNITY', 'comercialunity']
];

function montar(opts: { props?: Record<string, string>; campo?: string; criador?: string; chamadas?: string[] } = {}) {
  const store: Record<string, string> = {};
  const cache = { get: (k: string) => store[k] ?? null, put: (k: string, v: string) => { store[k] = v; }, remove: (k: string) => { delete store[k]; } };
  const CacheService = { getScriptCache: () => cache };
  const chamadas = opts.chamadas || [];
  const api = (url: string) => {
    chamadas.push(url);
    if (/customFieldItems/.test(url)) return opts.campo === undefined ? [] : [{ idCustomField: 'cfC', value: { text: opts.campo } }];
    if (/\/actions/.test(url)) return opts.criador ? [{ memberCreator: { username: opts.criador } }] : [];
    return [];
  };
  const fim = `
    vd_membrosQuadro_ = function () { return MEMBROS; };
    vd_prop_ = function (k, d) { return (PROPS[k] !== undefined) ? PROPS[k] : d; };
    vd_api_ = API;
    cf_defs_ = function () { return { Consultor: { id: 'cfC' } }; };
    vd_completa_ = function () { return ''; };
    return { vd_consultorDoCampo_, vd_criador_ };`;
  return new Function('console', 'CacheService', 'MEMBROS', 'PROPS', 'API', src + fim)(console, CacheService, MEMBROS, opts.props || {}, api) as Record<string, (...a: any[]) => any>;
}

describe('campo Consultor só aceita membro do quadro (17/12/2026)', () => {
  const f = montar();
  it('usuário membro (com ou sem @) fica como está', () => {
    expect(f.vd_consultorDoCampo_('@sidcleimalmann1')).toBe('sidcleimalmann1');
    expect(f.vd_consultorDoCampo_('jeziel')).toBe('jeziel');
  });
  it('apelido do Sid vira o @ dele', () => {
    expect(f.vd_consultorDoCampo_('sidi')).toBe('sidcleimalmann1');
    expect(f.vd_consultorDoCampo_('@sidi')).toBe('sidcleimalmann1');
    expect(f.vd_consultorDoCampo_('SID')).toBe('sidcleimalmann1');
    expect(f.vd_consultorDoCampo_('Sidclei')).toBe('sidcleimalmann1');
  });
  it('outros consultores pelo primeiro nome', () => {
    expect(f.vd_consultorDoCampo_('JEZIEL')).toBe('jeziel');
    expect(f.vd_consultorDoCampo_('Mariana')).toBe('marimatos26');
    expect(f.vd_consultorDoCampo_('Edilson')).toBe('edilsontibes1');
  });
  it('não membro e empate não valem (cai em quem criou o card)', () => {
    expect(f.vd_consultorDoCampo_('@conferente85')).toBe('');   // não pode virar @contas13
    expect(f.vd_consultorDoCampo_('Bruno')).toBe('');           // dois Brunos no quadro
    expect(f.vd_consultorDoCampo_('xy')).toBe('');
    expect(f.vd_consultorDoCampo_('')).toBe('');
  });
  it('VD_CONSULTOR_MEMBRO=NAO volta à regra antiga (só o formato)', () => {
    expect(montar({ props: { VD_CONSULTOR_MEMBRO: 'NAO' } }).vd_consultorDoCampo_('sidi')).toBe('sidi');
  });
});

describe('vd_criador_ com o campo', () => {
  it('"@conferente85" (fora do quadro) → quem criou o card', () => {
    expect(montar({ campo: '@conferente85', criador: 'jeziel' }).vd_criador_('c1')).toBe('jeziel');
  });
  it('"sidi" em card aberto pela diretoria → Sid pelo apelido', () => {
    expect(montar({ campo: 'sidi', criador: 'timweslley' }).vd_criador_('c1')).toBe('sidcleimalmann1');
  });
  it('campo mudou: recalcula na hora quando quem chamou passa os campos do card', () => {
    const chamadas: string[] = [];
    const f = montar({ campo: 'sidi', criador: 'sidcleimalmann1', chamadas });
    expect(f.vd_criador_('c1')).toBe('sidcleimalmann1');
    const n = chamadas.length;
    // mesmo campo → cache, sem nova chamada
    expect(f.vd_criador_('c1', [{ idCustomField: 'cfC', value: { text: 'sidi' } }])).toBe('sidcleimalmann1');
    expect(chamadas.length).toBe(n);
    // diretoria corrigiu o campo para o Jeziel → vale na hora
    expect(f.vd_criador_('c1', [{ idCustomField: 'cfC', value: { text: '@jeziel' } }])).toBe('jeziel');
  });
});
