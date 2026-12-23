/**
 * Leitores de documentos portados do robô (robo.js é cópia fiel do Apps Script).
 * Textos no formato de cada orçamento + trechos reais citados nos comentários do robô.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { lerTexto, melhorLeitura } from '../src/leitores/leitura.js';
import { extrairTexto, tipoArquivo } from '../src/leitores/texto.js';
import * as R from '../src/leitores/robo.js';

describe('orçamentos', () => {
  it('HDI: oficina × fornecidas pela HDI, valor líquido com desconto', () => {
    const t = `HDI SEGUROS Sinistro: 1234567-8 Cor: PRATA
      PEÇAS FORNECIDAS PELA OFICINA Código Descrição Qtd Unit Total Desconto (%)
      5U0807221 PARACHOQUE DIANTEIRO 1 1.000,00 1.000,00 10,00
      PEÇAS FORNECIDAS PELA HDI Código Descrição Qtd Unit Total Desconto (%)
      5U0941005 FAROL ESQUERDO 1 2.000,00 2.000,00 0,00
      OPERAÇÕES`;
    const l = lerTexto(t);
    expect(l.orcamento).toBe('HDI');
    expect(l.seguradora).toBe('HDI');
    expect(l.cor).toBe('PRATA');
    expect(l.oficina?.map((i) => [i.codigo, i.descricao, i.qtd, i.valorOrc])).toEqual([['5U0807221', 'PARACHOQUE DIANTEIRO', '1', 900]]);
    expect(l.fo?.map((i) => i.codigo)).toEqual(['5U0941005']);
  });

  it('Cilia: T/P, tipo GENUINA, oficina × seguradora, número com % é desconto', () => {
    const t = `Yelum Seguradora Fornecimento
      T 1,00 P 2,00 1 5U0807221 GENUINA PARACHOQUE DIANTEIRO OFICINA R$ 1.000,00 R$ 1.000,00 10,00 %
      T - 2 5U0941005 FAROL ESQUERDO SEGURADORA -`;
    const l = lerTexto(t);
    expect(l.orcamento).toBe('CILIA');
    expect(l.oficina?.[0]).toMatchObject({ codigo: '5U0807221', qtd: '1', valorOrc: 900 });
    expect(l.fo?.[0]).toMatchObject({ codigo: '5U0941005', qtd: '2' });
  });

  it('Cilia: código grudado na descrição é separado (caso real RHV1E04)', () => {
    const l = lerTexto(`Fornecimento T - 1 0000001 100260230EMBLEMA DA GRADE OFICINA R$ 50,00`);
    expect(l.oficina?.[0]).toMatchObject({ codigo: '100260230', descricao: 'EMBLEMA DA GRADE' });
  });

  it('Cilia: "CÓDIGO DIFERENTE" — código antigo riscado + código novo na mesma linha (KPJ9A04, 27/10/2026)', () => {
    const r = R.vd_lerOrcamento_('OPERAÇÕES QTD. CÓDIGO TIPO TÍTULO FORNECIMENTO PREÇO DESCONTO PREÇO LÍQUIDO T 8,00 P 8,00 1 52159768 GENUÍNA LATERAL EXTERNA DIR Seguradora R$ 6.962,24 0,29% R$ 6.942,24 T 1,00 P 4,00 1 52141759 52055306 GENUÍNAPARACHOQUE TRASEIRO\n(SEM SENSOR DE ESTACIONAMENTO )\nSeguradora R$ 1.481,76 38,00% R$ 918,69\nT 1,00 P 6,00 1 52176163 52147890 GENUÍNA PORTA DIANTEIRA DIR Seguradora R$ 3.591,94 38,00% R$ 2.227,00 R I 0,50 1 BANCO DIANTEIRO DIR Oficina - - -');
    expect(r.origem).toBe('CILIA');
    expect(r.fo.map((p: any) => [p.codigo, p.codigoAntigo || ''])).toEqual([['52159768', ''], ['52055306', '52141759'], ['52147890', '52176163']]);
    expect(r.fo[1].descricao).toMatch(/^PARACHOQUE TRASEIRO/);
    expect(r.fo[1].valorOrc).toBe(918.69);
    // BCB8218 (PDF conferido 27/10 à noite): "663111S000 riscado + 1632439", legenda CÓDIGO DIFERENTE, tipo PPC (paralela) — o novo
    // vale mesmo sendo de outra família
    const h = R.vd_lerOrcamento_('OPERAÇÕES QTD. CÓDIGO TIPO TÍTULO FORNECIMENTO PREÇO DESCONTO PREÇO LÍQUIDO T 2,00 P 4,00 1 663111S000 1632439 PPC PARALAMA DIANT ESQ Seguradora R$ 847,92 57,75% R$ 358,23 R I 0,50 1 BANCO DIANTEIRO DIR Oficina - - -');
    expect(h.fo.map((p: any) => [p.codigo, p.codigoAntigo || '', p.descricao])).toEqual([['1632439', '663111S000', 'PARALAMA DIANT ESQ']]);
    // VW troca o sufixo (tamanho muda): 6EA8374785AP → 6EA837478A5AP; BYD 10 dígitos (JDC7H45) sem coluna TIPO
    const v = R.vd_lerOrcamento_('OPERAÇÕES QTD. CÓDIGO TIPO TÍTULO FORNECIMENTO PREÇO DESCONTO PREÇO LÍQUIDO T - 1 6EA8374785AP 6EA837478A5AP PPG PESTANA EXT DO VIDRO DA PORTA DIANT DIR Seguradora R$ 12,00 10,00% R$ 10,80 T 0,25 1 1345777100 1438703600 HASTE DA BARRA ESTABILIZADORA Seguradora R$ 567,85 10,00% R$ 511,07 R I 0,50 1 BANCO DIANTEIRO DIR Oficina - - -');
    expect(v.fo.map((p: any) => [p.codigo, p.codigoAntigo || '', p.descricao])).toEqual([['6EA837478A5AP', '6EA8374785AP', 'PESTANA EXT DO VIDRO DA PORTA DIANT DIR'], ['1438703600', '1345777100', 'HASTE DA BARRA ESTABILIZADORA']]);
    // tipo colado no 2º código (AUP2482, varredura 27/10): "5U1941006 5U1941008DGENUINA FAROL" → código 5U1941008D, tipo GENUINA
    const col = R.vd_lerOrcamento_('OPERAÇÕES QTD. CÓDIGO TIPO TÍTULO FORNECIMENTO PREÇO DESCONTO PREÇO LÍQUIDO T 0,50 1 5U1941006 5U1941008DGENUINA FAROL DIREITO ARTEB, FOCO SIMPLES Seguradora R$ 900,00 10,00% R$ 810,00 R I 0,50 1 BANCO DIANTEIRO DIR Oficina - - -');
    expect(col.fo.map((p: any) => [p.codigo, p.codigoAntigo || '', p.descricao])).toEqual([['5U1941008D', '5U1941006', 'FAROL DIREITO ARTEB, FOCO SIMPLES']]);
    // palavra da descrição com dígito e barra (medida de pneu) não é código novo
    const pn = R.vd_lerOrcamento_('OPERAÇÕES QTD. CÓDIGO TIPO TÍTULO FORNECIMENTO PREÇO DESCONTO PREÇO LÍQUIDO T 1,00 1 00000010 205/55R16 PNEU DUNLOP Oficina R$ 500,00 - R$ 500,00 R I 0,50 1 BANCO DIANTEIRO DIR Oficina - - -');
    expect(pn.oficina.map((p: any) => [p.pneu, p.medida, p.codigoAntigo || ''])).toEqual([[true, '205/55R16', '']]);
  });
  it('Cilia: número ou letra colados entre o código e a descrição (23/12/2026, BAC4C86 e UBF2C91)', () => {
    const cab = 'OPERAÇÕES QTD. CÓDIGO TIPO TÍTULO FORNECIMENTO PREÇO DESCONTO PREÇO LÍQUIDO ';
    const r = R.vd_lerOrcamento_(cab + 'T 0,50 1 921021S000 11FAROL DIREITO \n(MÁSCARA NEGRA)Seguradora R$ 1.000,00 50,00 R$ 500,00 T 0,50 1 921011S000 10FAROL ESQUERDO \n(MÁSCARA NEGRA)Seguradora R$ 1.000,00 50,00 R$ 500,00 T 2,00 1 727127804RPARABRISA \n(CONSULTAR VIN) Oficina R$ 1.000,00 20,00 R$ 800,00 T 1,00 1 52181025PARACHOQUE DIANT Oficina R$ 100,00 - R$ 100,00');
    expect(r.fo.map((p: any) => [p.codigo, p.descricao, p.codigoAntigo || '', p.valorOrc])).toEqual([['921021S000', 'FAROL DIREITO MASCARA NEGRA', '', 500], ['921011S000', 'FAROL ESQUERDO MASCARA NEGRA', '', 500]]);
    expect(r.oficina.map((p: any) => [p.codigo, p.descricao, p.valorOrc])).toEqual([['727127804R', 'PARABRISA CONSULTAR VIN', 800], ['52181025', 'PARACHOQUE DIANT', 100]]);
  });
  it('Cilia: PG = genuína e PO = original, também coladas na descrição (23/12/2026, BDQ4E27)', () => {
    const r = R.vd_lerOrcamento_('OPERAÇÕES QTD. CÓDIGO TIPO TÍTULO FORNECIMENTO PREÇO DESCONTO PREÇO LÍQUIDO T - 1 525760D110 PG GUIA ESQ DO PARACHOQUE TRAS Oficina R$ 66,96 10,00 R$ 60,26 T 0,30 1 8156198010 PGLANTERNA TRASEIRA ESQ Oficina R$ 100,00 10,00 R$ 90,00 T 0,30 1 8156198011 PO LANTERNA TRASEIRA DIR Oficina R$ 100,00 10,00 R$ 90,00');
    expect(r.oficina.map((p: any) => [p.descricao, p.dica])).toEqual([['GUIA ESQ DO PARACHOQUE TRAS', 'GENUÍNA'], ['LANTERNA TRASEIRA ESQ', 'GENUÍNA'], ['LANTERNA TRASEIRA DIR', 'ORIGINAL']]);
  });
  it('cor azul do carro não vira seguradora AZUL (23/12/2026, RWE9J76)', () => {
    const l = R.vd_lerOrcamento_('Placa \nABC-1D23 Seguradora \nCor \nazul \nFORNECIMENTO T - 1 5U0807221 GENUINA PARACHOQUE Oficina R$ 10,00');
    expect([l.seguradora, l.cor]).toEqual(['', 'AZUL']);
    expect(R.vd_lerOrcamento_('Azul Seguros Cor azul FORNECIMENTO T - 1 5U0807221 GENUINA PARACHOQUE Oficina R$ 10,00').seguradora).toBe('AZUL');
  });
  it('Websoma/Soma: compra pela oficina × lista das fornecidas pela seguradora', () => {
    const t = `PEÇAS - TROCA (COMPRA PELA OFICINA) Código Descrição Tipo Qde Vlr Desc Vlr PINTURA
      5U0807221 PARACHOQUE DIANT GENUINO 1 1.000,00 10,00 900,00
      LISTA DAS PEÇAS FORNECIDAS PELA SEGURADORA Código Descrição Qde Vlr Desc Vlr PINTURA
      5U0941005 FAROL ESQ 1 2.000,00 0,00 2.000,00
      RESUMO`;
    const l = lerTexto(t);
    expect(l.orcamento).toBe('WEBSOMA');
    expect(l.oficina?.[0]).toMatchObject({ codigo: '5U0807221', valorOrc: 900, dica: 'GENUÍNA' });
    expect(l.fo?.[0]).toMatchObject({ codigo: '5U0941005' });
  });

  it('Soma/Porto detalhado só de mão de obra (01/12/2026, UBJ9J41): reconhecido como WEBSOMA sem peça, com a marca soMaoDeObra', () => {
    const t = `Sinistro: 531202 000000 0 Oficina: OFICINA EXEMPLO Licença: ABC1D23 ORÇAMENTO DETALHADO
      Canal de Regulação: PRESTADOR ORÇAMENTO 1 - OFICINA EXEMPLO LTDA LIBERADO
      PEÇAS - RECUPERAR Código Descrição Quantidade M.O. Total (R$) Pintura Total (R$) Restaurar
      52193682 PORTA CJ-LAT TRAS 1 0,00 0,00 5,00 355,00 450,00
      MONTAGEM - DESMONTAGEM Código Descrição Quantidade M.O. Total (R$)
      52174943 (RODA DE LL ARO 16") - Val. 2026/ 1 0,50 26,00
      SERVIÇOS DE TERCEIROS Código Descrição Quantidade Valor 2 440,00 RESUMO TOTAL GERAL LIBERADO`;
    const o = R.vd_lerOrcamento_(t) as any;
    expect(o.origem).toBe('WEBSOMA');
    expect(o.soMaoDeObra).toBe(true);
    expect(o.oficina).toEqual([]);
    expect(o.fo).toEqual([]);
    // com peça de troca continua pelo leitor Websoma normal (sem a marca)
    const c = R.vd_lerOrcamento_(t.replace('PEÇAS - RECUPERAR', 'PEÇAS - TROCA (COMPRA PELA OFICINA) Código Descrição Tipo Qde Vlr Desc Vlr PINTURA 5U0807221 PARACHOQUE DIANT GENUINO 1 1.000,00 10,00 900,00 PEÇAS - RECUPERAR')) as any;
    expect(c.origem).toBe('WEBSOMA');
    expect(c.soMaoDeObra).toBeUndefined();
    expect(c.oficina.length).toBe(1);
    // sem "LIBERADO" não é reconhecido (orçamento ainda não autorizado)
    expect((R.vd_lerOrcamento_(t.replace(/LIBERADO/g, 'EM ANALISE')) as any).origem).toBe('');
  });

  it('pneu vira medida/marca (trecho real "PNEU LANVIGATOR 195/ 55 R15")', () => {
    const l = lerTexto(`Fornecimento T - 2 0000002 PNEU LANVIGATOR 195/ 55 R15 OFICINA R$ 400,00`);
    expect(l.oficina?.[0]).toMatchObject({ pneu: true, medida: '195/55R15' });
  });
  it('pneu com a marca DEPOIS da medida (AVZ3I63, 01/12): "PNEU 265/65R17 ROADCRUZA RA1100"', () => {
    const l = lerTexto(`Fornecimento T - 1 0001 PNEU 265/65R17 ROADCRUZA RA1100 OFICINA R$ 850,00 - R$ 850,00`);
    expect(l.oficina?.[0]).toMatchObject({ pneu: true, medida: '265/65R17', marca: 'ROADCRUZA', valorOrc: 850 });
    expect((R.vd_pneuDaDescricao_('PNEU 205/55R16 91V') as any).marca).toBe('');
    expect((R.vd_pneuDaDescricao_('PNEU 205/55R16 DIANTEIRO DIREITO') as any).marca).toBe('');
    expect((R.vd_pneuDaDescricao_('PNEU LANVIGATOR 195/ 55 R15') as any).marca).toBe('LANVIGATOR');
  });
  it('seguradora "forte" (01/12, regra geral): rótulo "Seguradora: NOME" ou um único "NOME SEGUROS"; menção solta não é forte', () => {
    const soma = R.vd_lerOrcamento_('PEÇAS - TROCA (COMPRA PELA OFICINA) RESUMO Seguradora: AZUL COMPANHIA DE SEGUROS GERAIS CNPJ Faturamento: 00 agende no link Porto Seguro') as any;
    expect([soma.seguradora, soma.seguradoraForte]).toEqual(['AZUL', true]);
    const porto = R.vd_lerOrcamento_('PEÇAS - TROCA (COMPRA PELA OFICINA) Seguradora: PORTO SEGURO CIA DE SEGUROS GERAIS CNPJ Faturamento: 00') as any;
    expect([porto.seguradora, porto.seguradoraForte]).toEqual(['PORTO', true]);
    const cilia = R.vd_lerOrcamento_('Yelum Seguradora Fornecimento T - 1 5U0941005 FAROL ESQUERDO OFICINA R$ 10,00 regulador@hdi-yelum.com.br') as any;
    expect([cilia.seguradora, cilia.seguradoraForte]).toEqual(['YELUM', true]);
    const dois = R.vd_lerOrcamento_('Yelum Seguradora HDI Seguros Fornecimento T - 1 5U0941005 FAROL ESQUERDO OFICINA R$ 10,00') as any;
    expect(dois.seguradoraForte).toBeUndefined();
    const solta = R.vd_lerOrcamento_('Fornecimento T - 1 5U0941005 FAROL ESQUERDO OFICINA R$ 10,00 sinistro tokio') as any;
    expect([solta.seguradora, solta.seguradoraForte]).toEqual(['TOKIO', undefined]);
    expect(R.vd_chaveSeguradora_('Tokio Marine')).toBe('TOKIO');
    expect(R.vd_chaveSeguradora_('ZACARIAS')).toBe('');
  });
  it('"Orçamento - N" (COD:) com pneu "175/65/R14" e código 1756514IMP = pneu importado (DPJ2D42, 03/11)', () => {
    const t = 'Peças e Mão de Obra (9 itens) Operações Qtd Descrição/Código Fornecimento Preço Desconto Preço Líquido ' +
      'T R&I 0,50 1.00 ARO DE RODA DE AÇO Cód: H3BC1015BA Oficina R$ 563,99 - R$ 563,99 ' +
      'T R&I 0,50 1.00 FAROL DIREITO Cód: J7BZ13008S Cliente - - - ' +
      'T R&I 0,00 2.00 PNEU 175/65/R14 Cód: 1756514IMP Oficina R$ 300,00 - R$ 600,00 ' +
      'R&I 0,50 1.00 PARABARRO DIANT DIR Cód: E3B516114AB - - - - Total Peças: R$ 2.849,97';
    const l = R.vd_lerOrcamento_(t);
    // 05/11/2026 (Weslley: "importar sempre"): fornecimento CLIENTE entra como 🚫 não comprar "cliente fornece"
    expect(l.oficina.map((p: any) => (p.pneu ? ['PNEU', p.medida, p.categoria, p.qtd] : [p.codigo, p.descricao, !!p.naoComprar]))).toEqual([['H3BC1015BA', 'ARO DE RODA DE ACO', false], ['J7BZ13008S', 'FAROL DIREITO', true], ['PNEU', '175/65R14', 'IMPORTADO', '2']]);
    expect(l.oficina[1].naoMotivo).toBe('cliente fornece (orçamento)');
  });
  it('Cilia padrão: linha "CLIENTE - - -" entra como 🚫 cliente fornece e não desalinha os preços seguintes', () => {
    const t = 'OPERAÇÕES QTD. CÓDIGO TIPO TÍTULO FORNECIMENTO PREÇO DESCONTO PREÇO LÍQUIDO T 0,50 1 BH9A17757FA PARACHOQUE DIANTEIRO CLIENTE - - - T 1,00 1 J7BZ16005D GENUINA PARALAMA DIANT DIR OFICINA R$ 927,90 - R$ 927,90 R I 0,50 1 BANCO DIANTEIRO DIR Oficina - - -';
    const l = R.vd_lerOrcamento_(t);
    expect(l.oficina.map((p: any) => [p.codigo, p.descricao, !!p.naoComprar, p.valorOrc ?? null])).toEqual([['BH9A17757FA', 'PARACHOQUE DIANTEIRO', true, null], ['J7BZ16005D', 'PARALAMA DIANT DIR', false, 927.9]]);
  });
});

describe('dados do veículo (trechos reais)', () => {
  it('Cilia: marca/modelo/ano', () => {
    const l = lerTexto('CASCO - CHEVROLET - CRUZE SEDAN (2017 A 2019) LT 1.4 16V TURBO 2017 Autorizado');
    expect(l.origem).toBe('cilia');
    expect(l.ano).toBe('2017');
    expect(l.modelo).toMatch(/CRUZE/);
  });
  it('Cilia: marca-d\'água "NÃO AUTORIZADO" com letras soltas depois do ano (TBP3J46, Allianz)', () => {
    const l = lerTexto('CASCO - RAM - RAMPAGE LARAMIE 2.2 TURBO DIESEL 4X4 2025 N AO AU TO R IZ Placa Cor Chassi Quilometragem TBP-3J46 preto 98859125FSKS05635');
    expect(l.origem).toBe('cilia');
    expect(l.ano).toBe('2025');
    expect(l.modelo).toMatch(/RAMPAGE LARAMIE/);
    const g = lerTexto('CASCO - RAM - RAMPAGE LARAMIE 2.2 TURBO DIESEL 4X4 2025\nNão Autorizado\nPlaca\nTBP-3J46\nSeguradora Allianz Seguros');   // texto do OCR do Google
    expect(g.ano).toBe('2025');
    expect(g.modelo).toMatch(/RAMPAGE LARAMIE/);
  });
  it('HDI: Veiculo: código - modelo ano Placa:', () => {
    const l = lerTexto('Veiculo: 0016595 - CHEVROLET COBALT LTZ 1.8 8V ECONO.FLEX 4P AUT. 2015 Placa: ABC1D23');
    expect(l.origem).toBe('hdi');
    expect(l.ano).toBe('2015');
    expect(l.placas).toContain('ABC1D23');
  });
  it('chassi rotulado e placa', () => {
    const l = lerTexto('PLACA ABC1D23 CHASSI 9BWZZZ377VT004251 teste OCR');
    expect(l.chassis).toEqual(['9BWZZZ377VT004251']);
    expect(l.placas).toContain('ABC1D23');
  });
});

describe('documentos de fornecimento', () => {
  it('Status do Pedido do Cilia é reconhecido como FO', () => {
    expect(lerTexto('STATUS DO PEDIDO Peça Fornecedor Previsão de entrega').docNome).toBe('Status do Pedido Cilia');
  });
  it('Peças do sinistro do portal HDI é reconhecido como FO', () => {
    expect(lerTexto('Peças do Sinistro PEÇA Prev.Entrega Entrega Fornecedor').docNome).toBe('Peças HDI');
  });
  it('pareceres do Cilia: última atualização', () => {
    const d = R.pv_ultimaAtualizacaoCilia_('Última Atualização (17/09/26 - 15:22:11)') as Date;
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(8);
  });
});

describe('extração de texto', () => {
  it('tipo pelo conteúdo, mime ou nome', () => {
    expect(tipoArquivo('x.bin', null, Buffer.from('%PDF-1.4'))).toBe('pdf');
    expect(tipoArquivo('foto.JPG', null)).toBe('imagem');
    expect(tipoArquivo('nota.xml', 'text/xml')).toBe('outro');
  });

  const temPdftotext = (() => { try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); return true; } catch { return false; } })();
  it.skipIf(!temPdftotext)('PDF com texto: pdftotext gera as versões layout e simples, e a leitura escolhe a melhor', async () => {
    const pdf = pdfMinimo(['PECAS FORNECIDAS PELA OFICINA Codigo Descricao Qtd Unit Total Desconto (%)',
      '5U0807221 PARACHOQUE DIANTEIRO 1 1.000,00 1.000,00 10,00', 'OPERACOES']);
    const tx = await extrairTexto(pdf, 'orc.pdf', 'application/pdf');
    expect(tx.metodo).toBe('pdftotext');
    expect(Object.keys(tx.versoes).sort()).toEqual(['layout', 'simples']);
    const m = melhorLeitura(tx.versoes);
    expect(m?.leitura.orcamento).toBe('HDI');
    expect(m?.leitura.oficina?.[0]?.codigo).toBe('5U0807221');
  });
});

/** PDF de uma página com linhas de texto (Helvetica), montado à mão — só para o teste. */
function pdfMinimo(linhas: string[]): Buffer {
  const conteudo = 'BT /F1 9 Tf 20 800 Td 12 TL ' + linhas.map((l) => `(${l.replace(/[()\\]/g, '\\$&')}) '`).join(' ') + ' ET';
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let s = '%PDF-1.4\n';
  const pos: number[] = [];
  objs.forEach((o, i) => { pos.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = s.length;
  s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('');
  s += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(s, 'latin1');
}

describe('gabarito da conferência', () => {
  it('códigos importados do orçamento: só cards com a marca, sem pneu e sem complemento', async () => {
    const { codigosImportados } = await import('../src/leitores/anexos.js');
    const desc = ['**MODELO:** X', '', '**PEÇAS:**', '1. 5U0807221 | PARACHOQUE | GENUÍNA | ORÇ R$ 900,00',
      '2. PNEU | 195/55R15 | IMPORTADO', '3. 5U0941005 | FAROL | ORIGINAL | COMPLEMENTO 07/10', '4. 5U0-853-601 | GRADE | GENUÍNA', '',
      '**FORNECIMENTO (seguradora):** 2 peça(s)', '_Orçamento importado (CILIA)_'].join('\n');
    expect(codigosImportados(desc)).toEqual(['5U0807221', '5U0853601']);
    expect(codigosImportados(desc.replace('_Orçamento importado (CILIA)_', ''))).toEqual([]);
  });
});

describe('cor lida como nome de campo (TAJ0E65, 07/10/2026)', () => {
  const layout = 'DOLPHIN MINI GS EV ELÉTRICO 2025\n\nPlaca     Cor               Chassi         Quilometragem   Combustível\nTAJ0E65   -                 -              0               0/8\n';
  const simples = 'DOLPHIN MINI GS EV ELÉTRICO 2025\nPlaca\nTAJ0E65\n\nCor\n-\n\nChassi\n-\n\nQuilometragem\n0\n';
  it('nome de campo logo depois de "Cor" não vira cor (regra corrigida no robô)', () => {
    expect(lerTexto(layout).cor || '').toBe('');
    expect(lerTexto('PLACA ABC1D23 COR: PRATA CHASSI 123').cor).toBe('PRATA');
  });
  it('as duas versões do texto ficam sem cor', () => {
    expect(melhorLeitura({ layout, simples })?.leitura.cor || '').toBe('');
  });
});

describe('relatório de peças novo do Cilia (piece_report)', () => {
  it('fornecedor do bloco "FORNECIMENTO (MEDIADORA - CNPJ)", previsão e entrega pelos pareceres', () => {
    const t = `FORNECIMENTO (MEDIADORA X - 11111111000111)
CASA TESTE VEICULOS LTDA - 22222222000122
STATUS TIPO CÓDIGO TÍTULO FRETE QTD
DATA/HORA ENTREGA DATA/HORA ATUALIZAÇÃO
GENUÍNA 123450A100 PECA TESTE UM 3 dias 1 R$ 10,00 01/10/26 - 07:00 01/10/26 - 07:10 01/10/26 - 13:00 06/10/26 - 15:00 07/10/26 - 13:00
TOTAIS: 1 R$ 10,00
ÚLTIMOS PARECERES
Fluxo: 1 | Criado por: Webservice • X | Data de criação: 08/10/2026 - 03:00:00
Item(ns) entregue(s) em 06/10/2026 e confirmado(s) com fulano.
123450A100 PECA TESTE UM
Fluxo: 1 | Criado por: Webservice • X | Data de criação: 05/10/2026 - 03:00:00
123450A100 PECA TESTE UM - Previsão de entrega: 07/10/2026`;
    const r = R.pv_lerFornecimento_(t, [{ id: 1, nome: '123450A100 PECA TESTE UM', codigo: '123450A100', descricao: 'PECA TESTE UM' }], []);
    expect(r).toHaveLength(1);
    expect(r[0].fornecedor).toBe('CASA TESTE VEICULOS LTDA');
    expect(r[0].previsao.slice(0, 10)).toBe('2026-10-07');
    expect(r[0].entregue).toBe(true);
  });
  it('OCR do Google: código grudado no título é separado pelo código do parecer', () => {
    const t = `FORNECIMENTO (MEDIADORA X - 11111111000111)
CASA TESTE VEICULOS LTDA - 22222222000122
STATUS TIPO CÓDIGO TÍTULO FRETE QTDPREÇO NO PEDIDO
GENUÍNA 123450A100PECA TESTE UM
DATA/HORA ENTREGA
DATA/HORA ATUALIZAÇÃO
TOTAIS: 1
ÚLTIMOS PARECERES
Fluxo: 1 | Criado por: Webservice • X | Data de criação: 05/10/2026 - 03:00:00
123450A100 PECA TESTE UM - Previsão de entrega: 07/10/2026`;
    const r = R.pv_lerFornecimento_(t, [{ id: 1, nome: '123450 A100 PECA TESTE UM', codigo: '123450', descricao: 'A100 PECA TESTE UM' }], []);
    expect(r[0].fornecedor).toBe('CASA TESTE VEICULOS LTDA');
    expect(r[0].previsao.slice(0, 10)).toBe('2026-10-07');
  });
});
