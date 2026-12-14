"use client";

// "Como os irmãos vão te chamar?": passo obrigatório para quem ainda não tem nome (aparecia como "Membro" no feed e no chat).
// Grava pela rota de conta que já existe (nome_exibicao). Foto opcional. Regra do nome: validarNome (2+ letras, sem e-mail nem link).
import { useRef, useState } from "react";
import { validarNome } from "@/lib/chama-acesa/conta";
import type { ArmazemConta } from "@/lib/chama-acesa/armazem";
import { reduzirFoto } from "@/lib/chama-acesa/foto";
import { Avatar } from "./Avatar";

export function PassoNome({ conta, onSalvo }: { conta: ArmazemConta; onSalvo: () => void }) {
  const [nome, setNome] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const dadosFoto = useRef<{ dados: string; mime: string } | null>(null);
  const v = validarNome(nome);
  return (
    <div className="ch-avisos-cheio ch-passo-nome" role="dialog" aria-modal="true" aria-label="Como os irmãos vão te chamar?">
      <form className="ch-avisos-col" onSubmit={async (e) => {
        e.preventDefault();
        if (!v.ok) return setErro(v.erro);
        setSalvando(true);
        setErro("");
        try {
          await conta.agir({ tipo: "nome", nome: v.nome });
          if (dadosFoto.current) await conta.agir({ tipo: "foto", dados: dadosFoto.current.dados, mime: dadosFoto.current.mime }).catch(() => undefined); // foto é opcional: o nome já está salvo
          onSalvo();
        } catch (x) { setErro(x instanceof Error ? x.message : "Não deu para salvar agora. Tente de novo."); setSalvando(false); }
      }}>
        <h2>Como os irmãos vão te chamar?</h2>
        <p className="ch-suave">É assim que você aparece no feed, no ranking e nas mensagens.</p>
        <label className="ch-passo-nome-foto">
          <Avatar nome={nome || "?"} foto={foto} tamanho={88} />
          <span className="ch-link">{foto ? "Trocar a foto" : "Adicionar uma foto (opcional)"}</span>
          <input type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try { const p = await reduzirFoto(f); dadosFoto.current = p; setFoto(`data:${p.mime};base64,${p.dados}`); } catch (x) { setErro(x instanceof Error ? x.message : "Não deu para usar esta foto."); }
          }} />
        </label>
        <input className="ch-passo-nome-campo" type="text" value={nome} maxLength={40} autoComplete="given-name" autoCapitalize="words" placeholder="Seu nome" aria-label="Seu nome" onChange={(e) => { setNome(e.target.value); setErro(""); }} />
        {erro && <p role="alert" className="ch-nota">{erro}</p>}
        <button type="submit" className="ch-btn" disabled={salvando || !v.ok}>{salvando ? "Salvando…" : "Salvar"}</button>
      </form>
    </div>
  );
}
