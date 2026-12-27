// Aula só de texto da área "prompts": separa o prompt (o que a pessoa copia) da instrução e do exemplo.
export const AREA_PROMPTS = "prompts";

export type PartesDoPrompt = { antes: string; prompt: string; exemplo: string };

const INSTRUCAO = /^\s*Copie o prompt abaixo:\s*$/;
const EXEMPLO = /^\s*Exemplo(?: de respostas)?:/;

// Devolve null quando a aula não tem a linha "Copie o prompt abaixo:" (ex.: "Comece aqui") ou não há prompt depois dela.
export function separarPrompt(descricao: string | null | undefined): PartesDoPrompt | null {
  const linhas = String(descricao || "").replace(/\r\n?/g, "\n").split("\n");
  const inicio = linhas.findIndex((linha) => INSTRUCAO.test(linha));
  if (inicio < 0) return null;
  const resto = linhas.slice(inicio + 1);
  // A última linha de exemplo: um "Exemplo:" no meio do prompt continua fazendo parte dele.
  const fim = resto.findLastIndex((linha) => EXEMPLO.test(linha));
  const prompt = (fim < 0 ? resto : resto.slice(0, fim)).join("\n").trim();
  if (!prompt) return null;
  return {
    antes: linhas.slice(0, inicio).join("\n").trim(),
    prompt,
    exemplo: fim < 0 ? "" : resto.slice(fim).join("\n").trim(),
  };
}
