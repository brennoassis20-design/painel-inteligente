// "Criar estudo com N notas": a IA junta as anotações da pessoa num estudo curto (tema, versículos, perguntas e oração).
// Mesmo motor da explicação (OpenRouter, mesmo modelo) e o MESMO limite diário de IA. Lógica PURA; a chamada fica na rota.
import { MAX_TEXTO_NOTA, referenciaDaNota, type Nota } from "./biblia-estudo.ts";
import { AVISO_IA } from "./biblia-ia.ts";

export const TEMA_ESTUDO = "Estudo";
export const MAX_NOTAS_ESTUDO = 12;
export const MIN_NOTAS_ESTUDO = 1;

export interface EstudoIa {
  tema: string;
  resumo: string;
  versiculos: { ref: string; ideia: string }[];
  perguntas: string[];
  oracao: string;
}

/** A nota guardada é um estudo? (fica em Notas com o tema "Estudo"). */
export const ehEstudo = (n: Pick<Nota, "tema">) => n.tema === TEMA_ESTUDO;

export function validarIdsEstudo(cru: unknown): { ok: true; ids: string[] } | { ok: false; erro: string } {
  const ids = Array.isArray(cru) ? [...new Set(cru.map((x) => String(x).slice(0, 60)).filter(Boolean))] : [];
  if (ids.length < MIN_NOTAS_ESTUDO) return { ok: false, erro: "Escolha ao menos uma nota." };
  if (ids.length > MAX_NOTAS_ESTUDO) return { ok: false, erro: `Escolha até ${MAX_NOTAS_ESTUDO} notas de cada vez.` };
  return { ok: true, ids };
}

export const PROMPT_ESTUDO = `Você é um mentor bíblico que ajuda leitores brasileiros a transformar suas anotações num estudo curto. Escreva em português do Brasil, tom pastoral, simples e sóbrio.
Regras obrigatórias:
- Use SOMENTE o que está nas notas e nos versículos fornecidos. NÃO invente fatos, citações, nomes nem referências. Em "versiculos" cite apenas passagens que aparecem nas notas.
- Encontre o fio condutor entre as notas e dê um tema curto (até 8 palavras).
- Perguntas para pensar: 3 a 4, práticas, que ajudem a aplicar, sem culpa exagerada.
- Oração: curta (até 60 palavras), em primeira pessoa, ligada ao tema.
Responda SOMENTE com um objeto JSON, texto simples sem markdown: {"tema": "...", "resumo": "2 ou 3 frases juntando as notas", "versiculos": [{"ref": "Livro cap:vers", "ideia": "o que a pessoa percebeu, em 1 frase"}], "perguntas": ["...", "..."], "oracao": "..."}`;

/** Monta o pedido: cada nota com a referência, o trecho bíblico (se houver) e o que a pessoa escreveu. */
export function montarPromptEstudo(notas: Nota[], texto: (n: Nota) => string): { system: string; user: string } {
  const blocos = notas.map((n, i) => {
    const trecho = texto(n).trim();
    return `Nota ${i + 1} — ${referenciaDaNota(n)}${n.tema ? ` (tema: ${n.tema})` : ""}\n${trecho ? `Versículo(s): ${trecho.slice(0, 700)}\n` : ""}Anotação: ${n.texto.slice(0, 1200)}`;
  });
  return { system: PROMPT_ESTUDO, user: `Crie um estudo curto com estas ${notas.length} notas:\n\n${blocos.join("\n\n").slice(0, 9000)}` };
}

const txt = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Garante o formato mesmo que a IA mande algo torto. null = resposta inútil. */
export function normalizarEstudo(cru: unknown): EstudoIa | null {
  if (!cru || typeof cru !== "object") return null;
  const o = cru as Record<string, unknown>;
  const lista = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);
  const e: EstudoIa = {
    tema: txt(o.tema, 80),
    resumo: txt(o.resumo, 600),
    versiculos: lista(o.versiculos, 8)
      .map((x) => (x && typeof x === "object" ? { ref: txt((x as Record<string, unknown>).ref, 60), ideia: txt((x as Record<string, unknown>).ideia, 240) } : { ref: "", ideia: "" }))
      .filter((x) => x.ref),
    perguntas: lista(o.perguntas, 4).map((x) => txt(x, 220)).filter(Boolean),
    oracao: txt(o.oracao, 500),
  };
  if (!e.tema || (!e.resumo && !e.perguntas.length)) return null;
  return e;
}

/** O estudo em texto simples (é o que fica salvo na nota). Cabe sempre em MAX_TEXTO_NOTA. */
export function estudoParaTexto(e: EstudoIa, notas: Pick<Nota, "sigla" | "cap" | "vIni" | "vFim">[] = []): string {
  const linhas: string[] = [e.tema, ""];
  if (e.resumo) linhas.push(e.resumo, "");
  const refs = e.versiculos.length ? e.versiculos : notas.map((n) => ({ ref: referenciaDaNota(n), ideia: "" }));
  if (refs.length) linhas.push("Versículos", ...refs.map((v) => `- ${v.ref}${v.ideia ? `: ${v.ideia}` : ""}`), "");
  if (e.perguntas.length) linhas.push("Para pensar", ...e.perguntas.map((p, i) => `${i + 1}. ${p}`), "");
  if (e.oracao) linhas.push("Oração", e.oracao, "");
  linhas.push(AVISO_IA);
  return linhas.join("\n").slice(0, MAX_TEXTO_NOTA);
}

/** Onde o estudo é ancorado (a nota precisa de livro/capítulo): a primeira nota escolhida. */
export function ancoraDoEstudo(notas: Nota[]): { sigla: string; cap: number; vIni: number; vFim: number } | null {
  const n = notas[0];
  return n ? { sigla: n.sigla, cap: n.cap, vIni: n.vIni, vFim: n.vFim } : null;
}

export function estudoMock(notas: Nota[]): EstudoIa {
  return {
    tema: "Estudo de exemplo da bancada",
    resumo: `Exemplo: aqui a IA junta as ${notas.length} notas num fio só. Na versão real, o resumo vem das suas anotações.`,
    versiculos: notas.slice(0, 4).map((n) => ({ ref: referenciaDaNota(n), ideia: "Exemplo da ideia que você anotou." })),
    perguntas: ["Exemplo: o que este tema pede de mim esta semana?", "Exemplo: que passo pequeno posso dar hoje?"],
    oracao: "Exemplo de oração: Senhor, ajuda-me a viver o que li hoje. Amém.",
  };
}
