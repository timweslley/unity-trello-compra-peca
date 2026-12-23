import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 23/12/2026: quem é marcado no card aberto pela Rotina e laudo HDI sem data (MJH0051).
const ler = (a: string) => readFileSync(path.resolve(__dirname, '..', '..', 'apps-script', a), 'utf8');
const src = ['Validacao.gs', 'Campos.gs', 'FormularioServidor.gs', 'CiliaApi.gs'].map(ler).join('\n');
const DIA = 864e5;

function montar(o: { props?: Record<string, string>; unidade?: string; comentarios?: string[]; cards?: unknown[]; base?: unknown } = {}) {
  const props: Record<string, string> = { ...(o.props || {}) };
  const est = { log: [] as unknown[][], tratados: [] as string[], cards: o.cards || [] };
  const P = { getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = v; }, deleteProperty: (k: string) => { delete props[k]; } };
  const f = new Function('console', 'PropertiesService', 'Utilities', 'est', 'o', src + `
    vd_prop_ = function (k, d) { return d; };
    cf_defs_ = function () { return { Unidade: { id: 'U', opcoes: { TOLEDO: 't', RONDON: 'r', CASCAVEL: 'c', 'CAMPO MOURÃO': 'm' } } }; };
    vd_api_ = function (cam) {
      if (/customFieldItems/.test(cam)) return o.unidade ? [{ idCustomField: 'U', idValue: o.unidade }] : [];
      return (o.comentarios || []).map(function (t) { return { data: { text: t } }; });
    };
    cl_arquivo_ = function () { return { getLastUpdated: function () { return new Date(); } }; };
    cl_json_ = function () { return o.base; }; cl_dataBr_ = String; cl_limparPecas_ = function () {};
    cl_log_ = function (l) { est.log = est.log.concat(l); };
    cl_acharCard_ = function () { return est.cards.length ? { card: est.cards[0] } : { nenhum: true }; };
    cl_tratarVersao_ = function (b, c, x) { est.tratados.push(x.placa); return { acao: 'anexei', anexou: true }; };
    return { vdf_avisarCasa_, vdf_cardDaRotina_, vdf_equipeDoCard_, cl_executarBase_, CL_BASES };`)(
    { log() {} }, { getScriptProperties: () => P }, { formatDate: () => '00:46' }, est, o) as Record<string, any>;
  return { f, est, props, P };
}

describe('quem é marcado no card da Rotina', () => {
  it.each([['r', ['jeziel', 'edilsontibes1']], ['c', ['cascavelunity']], ['m', ['campomouraounitycarservice']], ['t', ['marimatos26', 'sidcleimalmann1']]])('unidade %s', (u, quem) => {
    expect(montar({ unidade: u }).f.vdf_avisarCasa_({ id: 'x' })).toEqual(quem);
    expect(montar().f.vdf_avisarCasa_({ id: 'x' }, u)).toEqual(quem);   // card recém-criado, campo ainda não gravado
  });
  it('a permissão de autorizar em Cascavel não muda', () => {
    expect(montar({ unidade: 'c' }).f.vdf_equipeDoCard_({ id: 'x' })).toEqual(['laisalmeida9', 'lucasmoreira50']);
  });
  it('reconhece o card da Rotina pela marca ou pelo comentário de abertura', () => {
    const abre = ['🤖 **Card aberto pela Rotina Unity** a partir de HDI'];
    let m = montar({ props: { VD_ROTINA_x: '1' } }); expect(m.f.vdf_cardDaRotina_({ id: 'x' }, 'jeziel', m.P)).toBe(true);
    m = montar({ comentarios: abre }); expect(m.f.vdf_cardDaRotina_({ id: 'x' }, 'timweslley', m.P)).toBe(true);
    m = montar({ comentarios: ['oi'] }); expect(m.f.vdf_cardDaRotina_({ id: 'x' }, 'timweslley', m.P)).toBe(false);
    m = montar({ comentarios: abre }); expect(m.f.vdf_cardDaRotina_({ id: 'x' }, 'jeziel', m.P)).toBe(false);
  });
});

describe('laudo HDI sem data', () => {
  const laudo = (dias: number) => ({ gerado_em: new Date().toISOString(), orcamentos: { RONDON: [{ budget_id: '1', placa: 'ZZT9A99', versao_baixada: '0.0', chave_versao: '0.0#a',
    dispara_compra: true, pdf: 'PDF/x.pdf', conclusao: 'Autorizado', conclusao_detalhe: null, detalhe_em: new Date(Date.now() - dias * DIA).toISOString() }] } });
  const K = 'RONDON|1|0.0#a', base = (o: object) => ({ props: { CLH_DESDE_B: '2026-01-01T00:00:00Z', ...o } });
  const roda = (m: ReturnType<typeof montar>) => m.f.cl_executarBase_(m.f.CL_BASES[1], 'B', {}, Date.now() + 60000);

  it('sem card ainda: espera; quando o card nasce, anexa', () => {
    const m = montar({ ...base({}), base: laudo(1) });
    roda(m); expect(JSON.parse(m.props.CLH_FILA_B)).toHaveLength(1);
    const fila = JSON.parse(m.props.CLH_FILA_B); delete fila[0].prox; m.props.CLH_FILA_B = JSON.stringify(fila);
    m.est.cards = [{ id: 'c' }]; roda(m); expect(m.est.tratados).toEqual(['ZZT9A99']);
  });
  it('dado como antigo por engano ganha outra chance; o antigo de verdade, não', () => {
    const feito = { CLH_FEITO_B: JSON.stringify({ [K]: 'sem card' }) };
    let m = montar({ ...base(feito), base: laudo(1), cards: [{ id: 'c' }] }); roda(m); expect(m.est.tratados).toEqual(['ZZT9A99']);
    m = montar({ ...base(feito), base: laudo(40), cards: [{ id: 'c' }] }); roda(m); expect(m.est.tratados).toEqual([]);
    m = montar({ ...base({ CLH_FEITO_B: JSON.stringify({ [K]: 'sem card — desisti' }) }), base: laudo(1), cards: [{ id: 'c' }] }); roda(m); expect(m.est.tratados).toEqual([]);
  });
});
