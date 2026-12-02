import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');

const DESC = '**FORD F-350 CC XL 2011/2011 · PRATA · TOKIO**\nZZT9C01 · 9BFJW3492BB085451\n\nPEÇAS:\n6C3Z8200BD | GRADE DO RADIADOR | PARALELO\n1C3Z17626AAC | DEFLETOR INFERIOR DO PARACHOQUE DIANT | PARALELO\n\n===== COTAÇÃO =====\nCOTAÇÃO 10/11/2026 21:27 - comprasunity\n**IMPERIAL**\n6C3Z8200BD GRADE DO RADIADOR - PARALELO - R$ 1.195,00 - 3 dias úteis\n1C3Z17626AAC DEFLETOR INFERIOR DO PARACHOQUE DIANT - PARALELO - R$ 220,00 - 3 dias úteis\nAUTORIZAÇÃO 11/11/2026 10:34 - timweslley\nAUTORIZADO: IMPERIAL - 6C3Z8200BD GRADE DO RADIADOR - R$ 1.195,00\nAUTORIZADO: IMPERIAL - 1C3Z17626AAC DEFLETOR INFERIOR DO PARACHOQUE DIANT - R$ 220,00\n';

/** vdf_autorizar com o mundo de fora trocado por dublês: quem é o usuário, o card, o PAGAS e a chave ligada/desligada. */
function ambiente(o: { usuario: string; pagas?: string[]; ligada?: boolean; principal?: boolean }) {
  const estado: any = { desc: null, comentarios: [] as string[], reavaliou: 0 };
  const f = new Function('console', 'Utilities', 'PropertiesService', 'estado', src + `
    var __props = {};
    PropertiesService = { getScriptProperties: function () { return { getProperty: function (k) { return __props[k] || null; }, setProperty: function (k, v) { __props[k] = v; } }; } };
    vdf_usuario_ = function () { return { username: ${JSON.stringify(o.usuario)}, fullName: ${JSON.stringify(o.usuario)} }; };
    vdf_entrada_ = function (p) { return p; };
    vd_contexto_ = function () { return { listas: { 'AUTORIZADO COMPRA': 'L1' }, urlForm: '' }; };
    vd_board_ = function () { return ${o.ligada === false || o.principal ? "'PRINCIPAL'" : "'ZX4gRmnX'"}; };
    vd_prop_ = function (k, d) { return ${o.ligada === false ? "k === 'VD_NC_COMPRADOR' ? 'NAO' : d" : 'd'}; };
    vd_criador_ = function () { return 'sinistrosunity'; };
    vdf_equipeDoCard_ = function () { return []; };
    vdf_naDiretoria_ = function () { return false; };
    vd_api_ = function (caminho, op) {
      if (op && op.method === 'post' && /comments/.test(caminho)) { estado.comentarios.push(op.payload.text); return {}; }
      return { id: 'c1', name: 'ZZT9C01 F350 PRATA TOKIO', desc: ${JSON.stringify(DESC)}, idList: 'L1', shortLink: 'x', shortUrl: 'u', idBoard: 'b', labels: [],
        checklists: [{ name: 'PAGAS', checkItems: ${JSON.stringify((o.pagas || []).map((n) => ({ name: n })))} }] };
    };
    vd_backup_ = function () {}; vd_gravarDesc_ = function (id, d) { estado.desc = d; }; vd_pkSet_ = function () {}; ev_registrar_ = function () {};
    vdf_arquivarRecusado_ = function () { return false; }; rc_reavaliarColuna_ = function () { estado.reavaliou++; return 'ENCERRADO COMPRAS/FORNEC.'; }; vd_marcar_ = function () {};
    return { vdf_autorizar, vd_analisar_ };`)(console, { formatDate: () => '01/12/2026 21:00' }, {}, estado) as Record<string, (...a: any[]) => any>;
  return { f, estado };
}
const marca = (motivo: string) => ({ shortLink: 'x', escolhas: [], marcas: [{ chave: '1C3Z17626AAC', naoComprar: true, motivo }], obs: [], geral: '', parcial: false });

describe('comprador marca 🚫 não comprar com motivo (Weslley, 01/12/2026 — ATV4G70)', () => {
  it('peça da seguradora autorizada e ainda não comprada: grava, comenta e reavalia a coluna', () => {
    const { f, estado } = ambiente({ usuario: 'comprasunity' });
    const r = f.vdf_autorizar('t', marca('peça incluída por engano'));
    expect(r.ok).toBe(true);
    expect(r.marcas).toBe(1);
    const an = f.vd_analisar_(estado.desc, 'ZZT9C01 F350 PRATA TOKIO');
    expect(an.pecas.map((p: any) => p.codigo)).toEqual(['6C3Z8200BD']);   // o defletor saiu das peças a comprar
    expect((an.naoComprar || []).map((p: any) => p.codigo)).toEqual(['1C3Z17626AAC']);
    expect(estado.comentarios[0]).toMatch(/Peças marcadas na autorização/);
    expect(estado.comentarios[0]).toMatch(/Não comprar\*\*: .*DEFLETOR INFERIOR.*PEÇA INCLUÍDA POR ENGANO|Não comprar\*\*: .*DEFLETOR INFERIOR.*peça incluída por engano/i);
    expect(estado.reavaliou).toBe(1);
  });

  it('sem motivo é recusado; peça já comprada pede o cancelamento da compra antes', () => {
    const a = ambiente({ usuario: 'comprasunity' });
    const r1 = a.f.vdf_autorizar('t', marca(''));
    expect(r1.ok).toBe(false);
    expect(r1.faltas[0]).toMatch(/escreva o motivo/);
    expect(a.estado.desc).toBeNull();
    const b = ambiente({ usuario: 'comprasunity', pagas: ['1C3Z17626AAC DEFLETOR INFERIOR DO PARACHOQUE DIANT - IMPERIAL - R$ 220,00'] });
    const r2 = b.f.vdf_autorizar('t', marca('peça incluída por engano'));
    expect(r2.ok).toBe(false);
    expect(r2.faltas[0]).toMatch(/já está comprada — cancele a compra antes/);
    expect(b.estado.desc).toBeNull();
  });

  it('o comprador continua sem poder autorizar cotação nem marcar complemento', () => {
    const a = ambiente({ usuario: 'comprasunity' });
    const r1 = a.f.vdf_autorizar('t', { shortLink: 'x', escolhas: [{ chave: '6C3Z8200BD', fornecedor: 'IMPERIAL', valor: 1195 }], marcas: [], obs: [], geral: '', parcial: false });
    expect(r1.ok).toBe(false);
    expect(r1.faltas[0]).toMatch(/Só a diretoria autoriza/);
    const r2 = a.f.vdf_autorizar('t', { shortLink: 'x', escolhas: [], marcas: [{ chave: '6C3Z8200BD', complemento: true }], obs: [], geral: '', parcial: false });
    expect(r2.ok).toBe(false);
    expect(a.estado.desc).toBeNull();
  });

  it('no principal vem ligado por padrão (01/12/2026 21h35, OK do Weslley)', () => {
    const a = ambiente({ usuario: 'comprasunity', principal: true });
    const r = a.f.vdf_autorizar('t', marca('peça incluída por engano'));
    expect(r.ok).toBe(true);
    expect(a.estado.desc).not.toBeNull();
  });

  it('com a chave desligada (VD_NC_COMPRADOR=NAO no principal) nada muda: o comprador é recusado como antes', () => {
    const a = ambiente({ usuario: 'comprasunity', ligada: false });
    const r = a.f.vdf_autorizar('t', marca('peça incluída por engano'));
    expect(r.ok).toBe(false);
    expect(r.faltas[0]).toMatch(/Só a diretoria autoriza/);
    expect(a.estado.desc).toBeNull();
  });

  it('quem não é comprador nem diretoria continua recusado', () => {
    const a = ambiente({ usuario: 'fulanoqualquer' });
    const r = a.f.vdf_autorizar('t', marca('peça incluída por engano'));
    expect(r.ok).toBe(false);
    expect(a.estado.desc).toBeNull();
  });
});
