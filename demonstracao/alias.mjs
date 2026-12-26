// Deixa o Node abrir os arquivos do painel com "@/": usado só por demonstracao/exemplos.mjs.
import { registerHooks } from "node:module";
const raiz = new URL("../", import.meta.url).href;
registerHooks({
  resolve(alvo, contexto, seguir) {
    return seguir(alvo.startsWith("@/") ? `${raiz}${alvo.slice(2)}.ts` : alvo, contexto);
  },
});
