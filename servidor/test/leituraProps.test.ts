import { describe, expect, it } from 'vitest';
import { propsDaLeitura } from '../src/gas/leituraProps.js';

const curta = async () => ({ RC_LOCAIS: 'x' }), cheia = async () => ({ RC_LOCAIS: 'x', RC_NFP_abc: '{"i":{"a":"n"}}' });
const falha = async (): Promise<Record<string, string>> => { throw new Error('fora'); };
describe('memória do robô na leitura do principal', () => {
  it('abrir card recebe a ligação das notas', async () => { expect(await propsDaLeitura('vdf_carregarCard', cheia, curta)).toHaveProperty('RC_NFP_abc'); });
  it('sem a memória completa, abrir card dá erro (a tela vai ao Google) em vez de dizer que não há nota', async () => {
    for (const fn of ['vdf_carregarCard', 'vdf_abrir']) await expect(propsDaLeitura(fn, falha, curta)).rejects.toThrow('memória do robô indisponível');
    await expect(propsDaLeitura('vdf_carregarCard', () => new Promise(() => {}), curta, 20)).rejects.toThrow('sem resposta');
  });
  it('o que não mostra card segue com a lista curta', async () => { for (const fn of ['vdf_iniciar', 'vdf_buscarPlaca']) expect(await propsDaLeitura(fn, falha, curta)).toEqual({ RC_LOCAIS: 'x' }); });
});
