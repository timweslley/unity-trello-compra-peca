import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

// 29/12/2026 (Weslley, TBR8I78: "sempre confirmar"): pneu de seguradora lido pelo robô espera a casa confirmar a marca. Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const PN = 'PNEU GOODYEAR EFFICIENTGRIP 185 65 R15', NOME = 'ABC1D23 GOL BRANCO PORTO';
const D = (seg: string, p: string) => '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**ORDEM:** 9999\n**COR:** BRANCO\n**SEGURADORA:** ' + seg + '\n\n**PEÇAS:**\n' + p;
const FAROL = '1. 5U0941005 | FAROL DIREITO | GENUÍNO';
const BASE = `vd_modo_=function(){return 'ATIVO'};vd_ligado_=function(){return true};vd_legado_=function(){return false};vd_avisoDuplicado_=function(){};ax_batizarLido_=function(){};
  cf_unidadeDoCard_=function(){return 'RONDON'};vd_faltaOrdem_=function(){return ''};
  vd_lerAnexoTrello_=function(){return {orcamento:'SOMA',placas:['ABC1D23'],orc:__W.orc}};`;
function monta(o: { nome?: string; seg?: string; lista?: string; rotina?: boolean; props?: object; desc?: string } = {}) {
  const { W, f } = mk({ patch: BASE });
  const c = W.novoCard(o.nome || NOME, D(o.seg || 'PORTO', FAROL), o.lista || 'FALTA CHEGAR', { attachments: [{ id: 'ax', name: 'c.pdf' }] });
  Object.assign(W.props, o.props || {}); if (o.rotina) { W.props['VD_ROTINA_' + c.id] = '1'; W.criador = 'timweslley'; }
  // o mesmo caminho do robô: lê, guarda no formato curto e lê de volta
  W.orc = { o: f.vd_orcCompacto_([{ ...f.vd_pneuDaDescricao_(o.desc || PN), qtd: '1', descricaoOrc: o.desc || PN }]), f: [] };
  const ctx = f.vd_contexto_(); ctx.modoAtivo = true; ctx.prazo = Date.now() + 6e4; ctx.urlForm = 'https://x/f.html';
  const ler = () => f.vd_api_('/cards/' + c.id, { query: { fields: 'name,desc,idList,labels' } });
  const an = () => { const k = ler(); return f.vd_analisar_(k.desc, k.name); };
  return { W, f, c, ctx, ler, an, pneu: () => an().pecas.filter((p: any) => p.pneu) };
}
const complemento = (m: ReturnType<typeof monta>) => m.f.cp_doAnexo_(m.c, { id: 'ax', name: 'c.pdf' }, m.ctx);

describe('complemento lido pelo robô', () => {
  it('TBR8I78: entra sem a marca, vai para FALTA DADOS e avisa a casa', () => {
    const m = monta({ rotina: true }); complemento(m);
    expect(m.pneu()).toHaveLength(1); expect(m.pneu()[0]).toMatchObject({ medida: '185/65R15', marca: '', obs: 'ORÇAMENTO: GOODYEAR EFFICIENTGRIP' });
    m.f.vd_conferirPosCotacao_(m.ler(), m.ctx);
    expect(m.W.lista(m.c)).toBe('FALTA DADOS PARA COTAR');
    const t = m.W.comentarios.join('\n');
    expect(t).toMatch(/Confirmar o pneu 185\/65R15:\*\* o orçamento traz GOODYEAR EFFICIENTGRIP/); expect(t).toMatch(/falta a marca do pneu/);
    expect(t).toContain('@jeziel @edilsontibes1'); expect(t).not.toContain('timweslley');
    expect(t).not.toMatch(/marcar o tipo|so=tipos/); expect(t).not.toMatch(/faturad|seguir com|cotar|comprar/i);
  });
  it('card aberto por pessoa: avisa quem abriu', () => {
    const m = monta(); complemento(m); m.f.vd_conferirPosCotacao_(m.ler(), m.ctx);
    expect(m.W.comentarios).toHaveLength(2); m.W.comentarios.forEach((x: string) => expect(x).toMatch(/^@jeziel (?!@)/));
  });
  it('o mesmo orçamento lido de novo não repete o pneu', () => { const m = monta(); complemento(m); complemento(m); expect(m.pneu()).toHaveLength(1); });
  it('formulário: sem a marca recusa; com a marca volta para cotação', () => {
    const m = monta(); complemento(m); m.f.vd_conferirPosCotacao_(m.ler(), m.ctx); m.W.user('timweslley');
    const k = m.f.vdf_carregarCard('t', m.c.shortLink);
    const envia = (marca: string) => m.f.vdf_salvar('t', { shortLink: m.c.shortLink, dados: { ...k.dados, ordem: '9999' }, basePecas: k.basePecas, orcamento: { origem: 'SOMA', fo: [] }, obs: '', fileIds: [],
      novo: { tipo: 'SEGURADORA', carro: 'GOL', cor: 'BRANCO', seguradora: 'PORTO' }, pecas: k.pecas.map((p: any) => p.pneu ? { ...p, marca } : p) });
    expect(JSON.stringify(envia('').faltas)).toMatch(/falta a marca do pneu/); expect(m.W.lista(m.c)).toBe('FALTA DADOS PARA COTAR');
    const r = envia('GOODYEAR'); expect(r.faltas || []).toEqual([]); expect(r.ok).toBe(true);
    expect(m.pneu()[0].marca).toBe('GOODYEAR'); expect(m.W.lista(m.c)).toBe('EM COTAÇÃO');
  });
  it.each([
    ['particular', { nome: 'ABC1D23 GOL BRANCO PARTICULAR', seg: 'PARTICULAR' }],
    ['VD_PNEU_CONFIRMA=NAO', { props: { VD_PNEU_CONFIRMA: 'NAO' } }],
    ['VD_PNEU_MARCA=NAO', { props: { VD_PNEU_MARCA: 'NAO' } }],
  ])('fica como antes: %s', (_n, o) => { const m = monta(o); complemento(m); expect(m.pneu()[0]).toMatchObject({ marca: 'GOODYEAR' }); expect(m.pneu()[0].obs || '').toBe(''); });
});

describe('os outros caminhos do robô', () => {
  it('retorno não recebe complemento do robô (11/10); peça de retorno fica com a marca', () => {
    const m = monta({ nome: 'ABC1D23 GOL BRANCO RETORNO', seg: 'RETORNO' }); expect(complemento(m)).toBe(false); expect(m.pneu()).toHaveLength(0);
    m.f.cp_aplicar_({ ...m.ler(), shortLink: 'x' }, { oficina: m.f.vd_orcExpandir_(m.W.orc.o), fo: [] }, { quem: 'robô', ctx: m.ctx }); expect(m.pneu()[0].marca).toBe('GOODYEAR');
  });
  it('primeiro orçamento importado', () => {
    const m = monta({ lista: 'EM COTAÇÃO' }), k = { ...m.ler(), shortLink: m.c.shortLink };
    const r = m.f.vd_importarOrcamento_(k, m.an(), { orcamento: { origem: 'SOMA', anexo: 'c.pdf', oficina: m.f.vd_orcExpandir_(m.W.orc.o), fo: [] } }, m.ctx);
    expect(m.pneu()[0]).toMatchObject({ marca: '', obs: 'ORÇAMENTO: GOODYEAR EFFICIENTGRIP' }); expect(r.texto).toContain('confirmar a marca do pneu'); expect(r.texto).not.toContain('marcar o tipo');
  });
  const pedido = (mais: object) => ({ dados: { modelo: 'GOL', ano: '2020/2021', chassi: '9BWAG45U5LT001234', placa: 'ABC1D23', ordem: '9999' }, novo: { tipo: 'SEGURADORA', carro: 'GOL', cor: 'BRANCO', seguradora: 'PORTO' },
    pecas: [{ pneu: true, medida: '185/65R15', marca: 'GOODYEAR', categoria: '', qtd: '1' }], orcamento: { origem: 'SOMA', fo: [] }, obs: '', fileIds: [], ...mais });
  it.each([['Rotina', { rotina: true }, 'FALTA DADOS PARA COTAR', ''], ['pessoa no formulário', {}, 'EM COTAÇÃO', 'GOODYEAR']])('card novo — %s', (_n, mais, lista, marca) => {
    const { W, f } = mk({ patch: BASE }); W.user('timweslley');
    const r = f.vdf_salvar('t', pedido(mais)); expect(r.ok).toBe(true);
    const c: any = Object.values(W.cards)[0]; expect(W.lista(c)).toBe(lista);
    expect(f.vd_analisar_(W.trava.find((x: any) => x[0] === c.id)[4], c.name).pecas[0].marca).toBe(marca);
  });
});

describe('texto do orçamento', () => {
  const { f } = mk({});
  it.each([['PNEU PIRELLI P7 205/55R16', 'PIRELLI P7'], ['PNEU 175/70R14 HIFLY HF201', 'HIFLY HF201'], ['', 'HIFLY']])('%s', (descricaoOrc, x) =>
    expect(f.vd_pneuTextoOrc_({ marca: x.split(' ')[0], descricaoOrc })).toBe(x));
  it('leitura guardada antiga (sem o modelo) continua valendo', () => expect(f.vd_orcExpandir_([['P', '185/65R15', 'HIFLY', '2']])[0]).toEqual({ pneu: true, medida: '185/65R15', marca: 'HIFLY', categoria: '', qtd: '2' }));
  it('🚫 não comprar, 👤 particular e só categoria não mudam', () => {
    for (const p of [{ pneu: true, marca: 'HIFLY', naoComprar: true }, { pneu: true, marca: 'HIFLY', particular: true }, { pneu: true, marca: '', categoria: 'IMPORTADO' }, { codigo: '1', descricao: 'FAROL' }]) expect(f.vd_pneuAConfirmar_(p, false)).toBe(p);
  });
});
