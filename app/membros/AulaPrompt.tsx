"use client";

import { useEffect, useRef, useState } from "react";
import type { PartesDoPrompt } from "@/lib/membros-prompt";

// Aula só de texto da área "prompts": prompt no quadro, botão de copiar e exemplo fora do quadro.
export function AulaPrompt({ antes, prompt, exemplo }: PartesDoPrompt) {
  const [estado, setEstado] = useState<"" | "copiado" | "negado">("");
  const quadro = useRef<HTMLPreElement>(null);
  const relogio = useRef(0);

  useEffect(() => () => window.clearTimeout(relogio.current), []);

  async function copiar() {
    window.clearTimeout(relogio.current);
    try {
      await navigator.clipboard.writeText(prompt);
      setEstado("copiado");
      relogio.current = window.setTimeout(() => setEstado(""), 2000);
    } catch {
      // Navegador negou: deixa o texto selecionado para a pessoa copiar à mão.
      if (quadro.current) window.getSelection()?.selectAllChildren(quadro.current);
      setEstado("negado");
    }
  }

  return (
    <div className="gp-prompt">
      {antes && <p className="gp-muted gp-desc">{antes}</p>}
      <pre ref={quadro} className="gp-prompt-box">{prompt}</pre>
      <div className="gp-prompt-acao">
        <p className={estado === "negado" ? "gp-prompt-aviso" : "gp-sr"} role="status">
          {estado === "negado" ? "Toque e segure para copiar" : estado === "copiado" ? "Copiado" : ""}
        </p>
        <button type="button" className="gp-btn gp-btn-light gp-prompt-copy" onClick={() => void copiar()}>
          {estado === "copiado" ? "Copiado" : "Copiar prompt"}
        </button>
      </div>
      {exemplo && <p className="gp-muted gp-desc">{exemplo}</p>}
    </div>
  );
}
