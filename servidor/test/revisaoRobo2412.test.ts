import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

// 24/12/2026 — revisão do robô: falha de leitura (planilha TRAVA, arquivo do Trello, OCR) tratada como "não tem nada". Dados inventados.
const mk = createRequire(import.meta.url)('./apoio/simuladorFormulario.cjs') as (o: object) => { W: any; f: any };
const D = (p: string) => '**MODELO:** GOL 1.0\n**ANO:** 2020/2021\n**CHASSI:** 9BWAG45U5LT001234\n**PLACA:** ABC1D23\n**COR:** BRANCO\n**SEGURADORA:** PORTO\n\n**PEÇAS:**\n' + p;
const FAROL = D('1. 5U0941005 | FAROL DIREITO | GENUÍNO'), NOME = 'ABC1D23 GOL BRANCO PORTO', IT = '6b2a00000000000000000001', AX = '6b2a00000000000000000088';
const BASE = `vd_modo_=function(){return 'ATIVO'};vd_ligado_=function(){return true};vd_legado_=function(){return false};vd_avisoDuplicado_=function(){};`;
const ORC = `return {orcamento:'CILIA',placas:['ABC1D23'],orcFull:{oficina:[{codigo:'7788990011',descricao:'RADIADOR',tipos:[],valorOrc:'500,00'}],fo:[]}}`;
const pdf = (id: string, name: string, date = '2026-12-20T10:00:00Z') => ({ id, name, isUpload: true, url: 'https://trello.com/1/' + id, fileName: name, mimeType: 'application/pdf', bytes: 10, date });
const temRadiador = (W: any) => /RADIADOR/.test(JSON.stringify(W.trava));

describe('a planilha falhou e o card só tem a vitrine', () => {
  for (const [nome, p] of [['só fornecimento', '_nenhuma peça pela oficina — somente fornecimento da seguradora_'], ['só 🚫', '1. 5U0941005 | FAROL DIREITO | GENUÍNO | NÃO COMPRAR: usa a velha']] as const)
    it(`${nome}: não acusa peça nova, não move e não troca a base`, () => {
      const { W, f } = mk({ patch: BASE });
      const c = W.novoCard(NOME, D(p), 'FALTA CHEGAR', { checklists: [{ id: 'fo', name: 'FORNECIMENTO', checkItems: [{ id: IT, name: '8877665544 GRADE - X', state: 'incomplete' }] }] });
      const ctx = f.vd_contexto_(); ctx.modoAtivo = true; ctx.prazo = Date.now() + 6e4;
      const base = W.props['VD_PK2_' + c.id]; W.cache = {}; W.falhaAba = 99;
      f.vd_conferirPosCotacao_(f.vd_api_('/cards/' + c.id, { query: { fields: 'name,desc,idList,labels' } }), ctx);
      expect(W.lista(c)).toBe('FALTA CHEGAR');
      expect(W.props['VD_PK2_' + c.id]).toBe(base);
      expect(W.comentarios).toEqual([]);
    });
  it('formulário: comparar o complemento recusa em vez de dizer que tudo é novo', () => {
    const { W, f } = mk({ patch: BASE }), c = W.novoCard(NOME, FAROL, 'EM COTAÇÃO'); W.user('timweslley'); W.cache = {}; W.falhaAba = 99;
    expect(() => f.vdf_compararComplemento('t', c.shortLink, { oficina: [{ codigo: '5U0941005', descricao: 'FAROL DIREITO' }], fo: [] }, 'zz')).toThrow(/pedido completo/);
  });
});

describe('orçamento complementar que falhou volta para a fila', () => {
  const montar = () => {
    const { W, f } = mk({ patch: BASE + `cp_criadoEm_=function(){return 0};cp_ligado_=function(){return true};ax_removerRepetido_=function(){return false};ax_batizarLido_=function(){};
      vd_acoesQuadro_=function(b,o){return __W.acts.filter(function(a){return a.date>=o.since})};vd_lerAnexoTrello_=function(){if(__W.estoura)throw new Error('Trello 429');if(__W.arqFora)return null;${ORC}};` });
    const at = pdf(AX, 'ORC COMPLEMENTAR.pdf', new Date().toISOString()), c = W.novoCard(NOME, FAROL, 'EM COTAÇÃO', { attachments: [at] });
    W.acts = [{ date: new Date().toISOString(), data: { card: { id: c.id, name: c.name }, attachment: { id: at.id } }, memberCreator: { username: 'jeziel' } }];
    f.vd_marcaSet_('CP_ACT', new Date(Date.now() - 6e5).toISOString()); W.cache = {};
    return { W, f, c };
  };
  for (const falha of ['falhaAba', 'arqFora', 'estoura'])
    it(falha, () => {
      const { W, f } = montar(); W[falha] = 1; f.cp_executar_(); expect(temRadiador(W)).toBe(false);
      W[falha] = 0; W.cache = {}; f.cp_executar_(); expect(temRadiador(W)).toBe(true);
      expect(JSON.parse(W.props.CP_RETRY)).toEqual([]);
    });
  it('desiste depois do limite; anexo apagado do card sai logo', () => {
    const { W, f, c } = montar(); W.arqFora = 1;
    for (let i = 0; i < 12; i++) f.cp_executar_();
    expect(JSON.parse(W.props.CP_RETRY)).toEqual([]);
    W.props.CP_RETRY = JSON.stringify([{ c: c.id, a: AX, nome: '', n: 1 }]); W.codigoFalha = 404; W.falhaFetch = (m: string, p: string) => /attachments\//.test(p);
    f.cp_executar_(); expect(JSON.parse(W.props.CP_RETRY)).toEqual([]);
  });
  const cilia = BASE + `cl_pdf_=function(){return {getBlob:function(){return {setName:function(){return this},getBytes:function(){return [1]}}}}};cl_outroOrcamento_=function(){return ''};cl_guardarPecas_=function(){return true};ax_batizarLido_=function(){};vd_lerAnexoTrello_=function(){if(__W.arqFora)return null;${ORC}};`;
  const VER = { versao_baixada: '123.1', pdf: 'p', placa: 'ABC1D23', conclusao: 'autorizado', status_data: '2026-12-23T10:00:00Z' };
  it('versão do Cilia com a planilha fora: sai com erro antes de anexar', () => {
    const { W, f } = mk({ patch: cilia }), c = W.novoCard(NOME, FAROL, 'EM COTAÇÃO'); W.cache = {}; W.falhaAba = 99;
    expect(() => f.cl_tratarVersao_('B', c, { k: 'x' }, VER, {})).toThrow(/falha de leitura/);
    expect(c.attachments).toHaveLength(0);
  });
  it('versão do Cilia com a leitura falha: o ciclo do complemento fica com ela', () => {
    const { W, f } = mk({ patch: cilia }), c = W.novoCard(NOME, FAROL, 'EM COTAÇÃO'); W.cache = {}; W.arqFora = 1;
    expect(f.cl_tratarVersao_('B', c, { k: 'x' }, VER, {}).acao).toMatch(/tenta de novo/);
    expect(JSON.parse(W.props.CP_RETRY)).toHaveLength(1);
  });
});

describe('leitor (OCR) fora do ar não prova que falta nota', () => {
  const casos: [string, string, string, object | null][] = [['nota trocada', 'NF ML + resumo - LOJA X - Farol Direito Gol - 18-12.pdf', 'MERCADO LIVRE', { a: 'velho', n: '123', e: 'LOJA X COMERCIO DE P' }], ['nota arrastada', '241958.pdf', 'LOJA X', null]];
  for (const [nome, arq, forn, liga] of casos)
    it(`${nome}: card fica em ENTREGUES; PDF ilegível para de segurar`, () => {
      const { W, f } = mk({ patch: `var AN={};vd_anxSet_=function(i,j){AN[i]=j};vd_anxGet_=function(i){return AN[i]||null};vd_anxTem_=function(i){return !!AN[i]};vd_ocr_=function(){throw new Error('OCR fora')};` });
      W.anexosOk = true;
      const c = W.novoCard(NOME, FAROL, 'ENTREGUES', { attachments: [pdf(AX, arq)], checklists: [{ id: 'p', name: 'PAGAS', checkItems: [{ id: IT, name: `5U0941005 FAROL DIREITO - ${forn} - R$ 900,00`, state: 'complete' }] }] });
      if (liga) W.props['RC_NFP_' + c.id] = JSON.stringify({ [IT]: liga });
      const rodar = () => { f.zero(); return f.rc_devolverEntregues_(f.vd_contexto_(), Date.now() + 6e4); };
      expect(rodar()).toBe(0); expect(W.lista(c)).toBe('ENTREGUES');
      W.cache['rc_nferr_' + AX] = '10'; rodar(); expect(W.lista(c)).not.toBe('ENTREGUES');
    });
});
