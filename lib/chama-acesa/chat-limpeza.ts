// Limpeza das mídias do chat: arquivos com mais de MIDIA_DIAS (15) saem do Storage e a mensagem vira "Foto expirada" / "Áudio expirado".
// Também apaga arquivos sem mensagem (conversa/conta apagada em cascata, upload que falhou). Chamada por rota autenticada (cron da VPS).
import { supabaseRest } from "@/lib/panel-server";
import { copiaDenunciaVencida, corteExpiracao } from "./chat-midia";
import { apagarArquivos, listar } from "./chat-storage";

const LOTE = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ResultadoLimpeza { expiradas: number; orfaos: number; copiasDenuncia: number; lotes: number; dry: boolean }

/** Expira em lotes de 200 (até `maxLotes` por chamada). dry = só conta, não apaga nada. */
export async function expirarMidias(agora: number, opcoes: { dry?: boolean; maxLotes?: number } = {}): Promise<{ expiradas: number; lotes: number }> {
  const corte = corteExpiracao(agora);
  const dry = Boolean(opcoes.dry);
  let expiradas = 0;
  let lotes = 0;
  for (; lotes < (opcoes.maxLotes ?? 5); lotes++) {
    const l = await supabaseRest<{ id: string; midia_path: string }[]>(`/chama_mensagens?midia_path=not.is.null&criado=lt.${encodeURIComponent(corte)}&select=id,midia_path&order=criado.asc&limit=${LOTE}`);
    if (!l.length) break;
    if (dry) return { expiradas: l.length, lotes: 1 };
    await apagarArquivos(l.map((x) => x.midia_path));
    await supabaseRest(`/chama_mensagens?id=in.(${l.map((x) => x.id).join(",")})`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ midia_path: null, expirada: true }) });
    expiradas += l.length;
    if (l.length < LOTE) { lotes++; break; }
  }
  return { expiradas, lotes };
}

/** Pastas do bucket cuja conversa não existe mais (cascata) e arquivos de mensagem que não existem mais: apaga. */
export async function apagarOrfaos(opcoes: { dry?: boolean; maxPastas?: number } = {}): Promise<number> {
  const pastas = (await listar("", opcoes.maxPastas ?? 100)).map((x) => x.name).filter((n) => UUID.test(n));
  if (!pastas.length) return 0;
  const vivas = new Set((await supabaseRest<{ id: string }[]>(`/chama_conversas?id=in.(${pastas.join(",")})&select=id`)).map((x) => x.id.toLowerCase()));
  let n = 0;
  for (const pasta of pastas) {
    const arquivos = (await listar(pasta, 500)).filter((a) => a.id);
    if (!arquivos.length) continue;
    let apagar = arquivos.map((a) => `${pasta}/${a.name}`);
    if (vivas.has(pasta.toLowerCase())) {
      // Conversa viva: só vão os arquivos cuja mensagem não guarda mais esse caminho.
      const guardados = new Set((await supabaseRest<{ midia_path: string }[]>(`/chama_mensagens?conversa_id=eq.${pasta}&midia_path=not.is.null&select=midia_path&limit=5000`)).map((x) => x.midia_path));
      apagar = apagar.filter((c) => !guardados.has(c));
    }
    if (!apagar.length) continue;
    n += apagar.length;
    if (!opcoes.dry) await apagarArquivos(apagar);
  }
  return n;
}

/** Apaga as cópias de denúncia (pasta "denuncias/") com mais de 7 dias. Independe dos 15 dias das mensagens. */
export async function apagarCopiasDenuncia(agora: number, opcoes: { dry?: boolean } = {}): Promise<number> {
  const velhas = (await listar("denuncias", 500)).filter((a) => a.id && a.created_at && copiaDenunciaVencida(Date.parse(a.created_at), agora)).map((a) => `denuncias/${a.name}`);
  if (velhas.length && !opcoes.dry) await apagarArquivos(velhas);
  return velhas.length;
}

export async function limparMidias(agora = Date.now(), opcoes: { dry?: boolean } = {}): Promise<ResultadoLimpeza> {
  const e = await expirarMidias(agora, opcoes);
  const orfaos = await apagarOrfaos(opcoes).catch((x) => { console.error("chama-chat-orfaos", x instanceof Error ? x.message.slice(0, 200) : x); return 0; });
  const copiasDenuncia = await apagarCopiasDenuncia(agora, opcoes).catch((x) => { console.error("chama-chat-denuncias", x instanceof Error ? x.message.slice(0, 200) : x); return 0; });
  return { expiradas: e.expiradas, orfaos, copiasDenuncia, lotes: e.lotes, dry: Boolean(opcoes.dry) };
}
