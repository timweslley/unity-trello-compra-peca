import { describe, expect, it } from 'vitest';
import { UltimaEscrita } from '../src/gas/propsPendentes.js';

describe('gravação da memória do robô refeita depois de falhar', () => {
  it('não passa por cima do que foi gravado depois (nota ligada e em seguida desligada)', () => {
    const u = new UltimaEscrita(), liga = { set: { RC_NFP_c: '{"i":{"a":"n"}}', FO_REV_c: 'x' }, del: ['VD_X'] };
    const em = u.anotar(liga.set, liga.del); u.anotar({ RC_NFP_c: '{}' }, []);
    expect(u.aindaVale(liga, em)).toEqual({ set: { FO_REV_c: 'x' }, del: ['VD_X'] });
  });
  it('apagar também conta como gravação mais nova, e vice-versa', () => {
    const u = new UltimaEscrita(), em = u.anotar({ A: '1' }, ['B']); u.anotar({ B: '2' }, ['A']);
    expect(u.aindaVale({ set: { A: '1' }, del: ['B'] }, em)).toEqual({ set: {}, del: [] });
  });
  it('sem gravação mais nova, ou depois de reiniciar, refaz tudo', () => {
    const l = { set: { A: '1' }, del: ['B'] }, u = new UltimaEscrita(), em = u.anotar(l.set, l.del);
    expect(u.aindaVale(l, em)).toEqual(l); expect(new UltimaEscrita().aindaVale(l, em)).toEqual(l);
  });
});
