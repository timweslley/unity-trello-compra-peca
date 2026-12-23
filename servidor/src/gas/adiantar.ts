/**
 * 23/12/2026 (Weslley: "otimizar código e execução possível sem perda de função") — leituras adiantadas.
 *
 * O trabalhador é síncrono: cada GET ao Trello (~0,2 s) espera o anterior. Numa gravação do formulário são 6 a 8 leituras do
 * MESMO card em fila; na varredura do robô, 12 colunas em fila. Aqui o servidor lembra quais leituras cada função pediu em
 * seguida na última vez e, quando chega a primeira, dispara as outras em paralelo. A função continua pedindo tudo igual e
 * recebe a resposta da MESMA URL com a MESMA autorização — só não espera a fila.
 *
 * Cuidados:
 *  - só GET; resposta que não é 200 ou que falhou é descartada e a leitura é feita ao vivo (lição de 22/12: pré-leitura com erro
 *    nunca é reaproveitada);
 *  - qualquer gravação ao Trello joga fora o que foi adiantado; depois de gravação que muda o card (tudo menos comentário) nada
 *    mais é adiantado naquela chamada — o Trello pode levar ~1 s para refletir;
 *  - histórico do card (/actions) nunca é adiantado: é a conferência de última hora contra comentário repetido (20/10);
 *  - depois de comentário, leitura de dateLastActivity também não (o comentário mexe nela);
 *  - o adiantado vale por poucos segundos e só dentro da própria chamada;
 *  - robô: só as colunas (/lists/:id/cards), que já eram lidas uma atrás da outra.
 * A autorização nunca entra no que fica lembrado (é sempre a da leitura que disparou).
 */
export interface PedidoGet { url: string; metodo: string; cabecalhos: Record<string, string> }
export interface RespostaGet { status: number; cab: Record<string, string>; corpo: Uint8Array }
type Modo = 'card' | 'listas';
type Passo = { modelo: string | null; aut: string } | { gravou: 'comentario' | 'outra' };

const MAX_JUNTAS = 14, VALE_MS = 5_000;
const seguintes = new Map<string, string[]>();   // função + modelo da 1ª leitura → modelos das que vieram em seguida
const idDe = new Map<string, string>(), curtoDe = new Map<string, string>();   // shortLink ↔ id do card
export function esquecerAdiantadas(): void { seguintes.clear(); idDe.clear(); curtoDe.clear(); }

const autDe = (p: PedidoGet): string => JSON.stringify(Object.entries(p.cabecalhos || {}).map(([k, v]) => [k.toLowerCase(), v]).sort());

function modeloDe(p: PedidoGet, modo: Modo): { modelo: string; ref: string } | null {
  if (p.metodo !== 'GET' || /[?&](key|token|since|before)=/i.test(p.url)) return null;
  if (modo === 'listas') return /^https:\/\/api\.trello\.com\/1\/lists\/[a-f0-9]{24}\/cards(\?|$)/.test(p.url) ? { modelo: p.url, ref: '' } : null;
  const m = p.url.match(/^https:\/\/api\.trello\.com\/1\/cards\/([a-f0-9]{24}|[A-Za-z0-9]{8})((?:\/(?:checklists|attachments|customFieldItems))?(?:\?.*)?)$/);
  if (!m) return null;
  return { modelo: (m[1].length === 24 ? '{ID}' : '{CURTO}') + m[2], ref: m[1] };
}
const mesmoCard = (a: string, b: string): boolean => a === b || idDe.get(a) === b || idDe.get(b) === a;

export class Adiantador {
  private passos: Array<Passo & { ref?: string }> = [];
  private prontas = new Map<string, { em: number; r: Promise<RespostaGet | null> }>();
  private mudouCard = false;
  private comentou = false;
  usadas = 0;
  disparadas = 0;
  constructor(private readonly fn: string, private readonly modo: Modo, private readonly ler: (p: PedidoGet) => Promise<RespostaGet>) {}

  /** Chamar ANTES de qualquer gravação ao Trello sair. */
  gravacao(url: string, metodo: string): void {
    const comentario = metodo === 'POST' && /\/cards\/[^/]+\/actions\/comments(\?|$)/.test(url);
    this.prontas = new Map();
    if (comentario) this.comentou = true; else this.mudouCard = true;
    this.passos.push({ gravou: comentario ? 'comentario' : 'outra' });
  }

  /** Leitura pedida pela função: a adiantada, se houver, ou ao vivo (disparando as que costumam vir em seguida). */
  async get(p: PedidoGet): Promise<RespostaGet> {
    const m = modeloDe(p, this.modo), aut = autDe(p);
    this.passos.push({ modelo: m ? m.modelo : null, aut, ref: m?.ref });
    if (!m) return this.ler(p);
    const chave = p.url + '|' + aut, pronta = this.prontas.get(chave);
    if (pronta) {
      this.prontas.delete(chave);
      if (Date.now() - pronta.em < VALE_MS) {
        const r = await pronta.r;
        if (r) { this.usadas++; this.aprenderCard(m.ref, r); return r; }
      }
      return this.ler(p);
    }
    const depois = this.mudouCard ? [] : seguintes.get(this.fn + '|' + m.modelo) || [];
    const destino = this.prontas;   // gravação no meio troca o mapa: o que chegar depois cai no antigo e se perde
    const falta = depois.length ? this.disparar(depois, p, m.ref, aut, destino) : [];
    const r = await this.ler(p);
    if (r.status === 200) {
      this.aprenderCard(m.ref, r);
      if (falta.length && destino === this.prontas) this.disparar(falta, p, m.ref, aut, destino);   // agora o outro nome do card é conhecido
    }
    return r;
  }

  private disparar(modelos: string[], p: PedidoGet, ref: string, aut: string, destino: Map<string, { em: number; r: Promise<RespostaGet | null> }>): string[] {
    const falta: string[] = [];
    const id = ref.length === 24 ? ref : idDe.get(ref), curto = ref.length === 8 ? ref : curtoDe.get(ref);
    for (const mod of modelos) {
      if (this.comentou && /dateLastActivity/.test(mod)) continue;
      let url = mod;
      if (this.modo === 'card') {
        const quem = mod.startsWith('{ID}') ? id : curto;
        if (!quem) { falta.push(mod); continue; }
        url = 'https://api.trello.com/1/cards/' + quem + mod.replace(/^\{\w+\}/, '');
      }
      const chave = url + '|' + aut;
      if (url === p.url || destino.has(chave)) continue;
      this.disparadas++;
      destino.set(chave, { em: Date.now(), r: this.ler({ url, metodo: 'GET', cabecalhos: { ...p.cabecalhos } }).then((r) => (r.status === 200 ? r : null), () => null) });
    }
    return falta;
  }

  private aprenderCard(ref: string, r: RespostaGet): void {
    if (this.modo !== 'card' || ref.length !== 8 || idDe.has(ref)) return;
    try {
      const j = JSON.parse(new TextDecoder().decode(r.corpo)) as { id?: string };
      if (j && !Array.isArray(j) && /^[a-f0-9]{24}$/.test(String(j.id))) {
        if (idDe.size > 3000) { idDe.clear(); curtoDe.clear(); }
        idDe.set(ref, j.id!); curtoDe.set(j.id!, ref);
      }
    } catch { /* resposta sem id: segue sem o outro nome */ }
  }

  /** Fim da chamada: lembra, para cada trecho entre gravações, o que veio depois da 1ª leitura. */
  fim(): void {
    let cabeca: { modelo: string; aut: string; ref?: string } | null = null, lista: string[] = [];
    const guardar = (): void => {
      if (cabeca) {
        if (seguintes.size > 500) seguintes.clear();
        seguintes.set(this.fn + '|' + cabeca.modelo, lista.slice(0, MAX_JUNTAS));
      }
      cabeca = null; lista = [];
    };
    for (const x of this.passos) {
      if ('gravou' in x) { guardar(); if (x.gravou === 'outra' && this.modo === 'card') break; continue; }
      if (!x.modelo) { if (this.modo === 'listas') guardar(); continue; }
      const c = cabeca as { modelo: string; aut: string; ref?: string } | null;
      if (!c) { cabeca = { modelo: x.modelo, aut: x.aut, ref: x.ref }; continue; }
      if (x.aut !== c.aut || x.modelo === c.modelo || lista.includes(x.modelo)) continue;
      if (this.modo === 'card' && !mesmoCard(c.ref || '', x.ref || '')) continue;   // outro card na mesma chamada
      lista.push(x.modelo);
    }
    guardar();
    this.passos = []; this.prontas = new Map();
  }
}
