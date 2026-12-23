/**
 * 23/12/2026 (Weslley: "a leitura do card pelo servidor mostra nenhuma nota ligada à peça mesmo quando há"): a leitura do quadro
 * principal recebia só a lista curta de configurações (vdf_propsServidor). O que o robô guarda POR CARD — a ligação nota ↔ peça
 * (RC_NFP_), a peça revertida (FO_REV_)… — não vinha, e a tela lia "não tem" onde o certo era "não sei".
 *
 * Agora a leitura usa a mesma cópia completa das gravações. Sem ela, abrir um card dá ERRO aqui, e a tela pergunta ao Google (é o
 * que ela já faz com qualquer erro da leitura); só o que não mostra card (iniciar, buscar placa) segue com a lista curta.
 */
export const SEM_CARD = new Set(['vdf_iniciar', 'vdf_buscarPlaca']);
type Props = Record<string, string>;
export async function propsDaLeitura(fn: string, completa: () => Promise<Props>, curta: () => Promise<Props>, prazoMs = 5000): Promise<Props> {
  let rel: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([completa(), new Promise<never>((_, falha) => { rel = setTimeout(() => falha(new Error(`sem resposta em ${prazoMs} ms`)), prazoMs); })]);
  } catch (e) {
    if (SEM_CARD.has(fn)) return curta();
    throw new Error('servidor: memória do robô indisponível agora (' + (e as Error).message + ')');
  } finally { clearTimeout(rel); }
}
