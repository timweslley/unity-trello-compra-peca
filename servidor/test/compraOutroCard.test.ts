import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// 23/12/2026 (AVP1C05): peça nova do complemento que já foi comprada em outro card da placa (ex.: RETORNO) ganha aviso.
const src = readFileSync(path.resolve(__dirname, '..', 'recursos', 'formulario.gs.js'), 'utf8');
type Peca = { codigo?: string; descricao?: string; pneu?: boolean; medida?: string; naoComprar?: boolean; obs?: string; jaEm?: { item: string; fornecedor: string; valor: string; recebida: boolean } };
const RET = { id: 'r', name: 'ZZT9A05 SANDERO RETORNO', shortLink: 'ret', shortUrl: 'https://trello.com/c/ret' };
function roda(pecas: Peca[], itens: string[], o: { outros?: object[]; lista?: string; falha?: boolean } = {}) {
  const lidos: string[] = [];
  const f = new Function('console', 'Utilities', 'est', src + `
    mg_ehFornecedor_ = function (n) { return /^(AVENIDA|DIPAUTO|MEGA|MERCADO LIVRE)$/.test(n); };
    vd_api_ = function (cam) { est.lidos.push(cam); if (est.o.falha) throw new Error('fora do ar');
      if (/^\\/boards/.test(cam)) return [{ id: 'h', name: 'ZZT9A05 SANDERO HDI', shortLink: 'hdi' }].concat(est.o.outros || [est.RET]);
      return [{ name: est.o.lista || 'PAGAS', checkItems: est.itens.map(function (n) { return { name: n, state: 'complete' }; }) }]; };
    return { cp_compradasEmOutroCard_, cp_textoComentario_, cp_inserirNoBloco_, vd_analisar_ };`)({ log() {} }, { formatDate: () => '23/12' }, { lidos, o, itens, RET });
  f.cp_compradasEmOutroCard_({ id: 'h', name: 'ZZT9A05 SANDERO HDI', shortLink: 'hdi' }, pecas, 'B');
  return { p: pecas, f, lidos };
}
const KIT = () => ({ codigo: 'KIT1', descricao: 'KIT HOMOCINETICA LADO RODA DIREITA COM REFAT' });

describe('peça do complemento já comprada em outro card da placa', () => {
  it('AVP1C05: kit do laudo x homocinética do RETORNO', () => {
    const { p, f } = roda([KIT()], ['2525 HOMOCINETICA LADO DIREITO - AVENIDA - R$ 220,00 · 📍 B3']);
    expect(p[0].jaEm).toMatchObject({ item: '2525 HOMOCINETICA LADO DIREITO', fornecedor: 'AVENIDA', valor: 'R$ 220,00', recebida: true });
    const t = f.cp_textoComentario_('', 'HDI', '', p, [], 0, '');
    expect(t).toContain('Já comprada em outro card da placa'); expect(t).toContain('https://trello.com/c/ret');
    // a peça entra no card do mesmo jeito, com a observação que o comprador e quem autoriza veem
    const an = f.vd_analisar_(f.cp_inserirNoBloco_('**PEÇAS:**\n1. 123456 | FAROL ESQ | ORIGINAL', p, 0), 'ZZT9A05 SANDERO HDI');
    expect(an.pecas).toHaveLength(2); expect(an.pecas[1].obs).toMatch(/^CONFERIR: já comprada no card ZZT9A05 SANDERO RETORNO \(AVENIDA R\$ 220,00\)/);
  });
  it('mesmo código de verdade basta; formato antigo também', () => {
    expect(roda([{ codigo: '8200720546', descricao: 'MANGA' }], ['8200720546 PONTA DE EIXO - MEGA - R$ 600,00']).p[0].jaEm).toBeTruthy();
    expect(roda([KIT()], ['AVENIDA - [2525] HOMOCINETICA DIREITA - R$220,00']).p[0].jaEm).toMatchObject({ fornecedor: 'AVENIDA' });
  });
  it.each([
    ['outro lado', '2525 HOMOCINETICA LADO ESQUERDO - AVENIDA - R$ 220,00'],
    ['outro lado, descrição curta', 'HOMOCINETICA ESQUERDA - AVENIDA - R$ 220,00'],
    ['descrição curta sem lado', 'HOMOCINETICA - AVENIDA - R$ 220,00'],
    ['outra peça', 'KIT COIFA INTERNA DO SEMI EIXO DIREITO - DIPAUTO - R$ 40,00'],
    ['código inventado igual', 'KIT1 AMORTECEDOR DIANT - DIPAUTO - R$ 40,00'],
    ['devolvida', '2525 HOMOCINETICA LADO DIREITO - AVENIDA - R$ 220,00 · ↩️ DEVOLVIDA 12/12'],
  ])('sem aviso: %s', (_n, item) => { const { p } = roda([KIT()], [item]); expect(p[0].jaEm).toBeUndefined(); expect(p[0].obs).toBeUndefined(); });
  it('sem aviso: peça só fornecida pela seguradora, pneu, ou card de outra placa', () => {
    const item = ['2525 HOMOCINETICA LADO DIREITO - AVENIDA - R$ 220,00'];
    expect(roda([KIT()], item, { lista: 'FORNECIMENTO' }).p[0].jaEm).toBeUndefined();
    expect(roda([KIT()], item, { outros: [{ ...RET, name: 'ZZT9B01 GOL RETORNO' }] }).p[0].jaEm).toBeUndefined();
    expect(roda([{ pneu: true, medida: '195/60R16' }], item).lidos).toEqual([]);
  });
  it('Trello fora do ar não segura o complemento', () => expect(roda([KIT()], [], { falha: true }).p[0].jaEm).toBeUndefined());
});
