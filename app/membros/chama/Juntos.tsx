"use client";

// Devocional juntos (tela Hoje): chamar um amigo para o devocional do dia, ver quem já fez e lembrar quem falta.
// Os dois concluindo o dia = baú para cada um (o servidor entrega; aqui só mostra).
import { useCallback, useEffect, useState } from "react";
import type { ArmazemAmigos, PessoaAmigo } from "@/lib/chama-acesa/amigos";
import type { ArmazemJuntos, PainelJuntos } from "@/lib/chama-acesa/juntos";
import { Avatar } from "./Avatar";
import "./amigos.css";

const erroTxt = (e: unknown) => (e instanceof Error ? e.message : "Não deu certo. Tente de novo.");

export function DevocionalJuntos({ juntos, amigos, vez, onComunidade }: { juntos: ArmazemJuntos; amigos?: ArmazemAmigos; /** Muda quando o dia é concluído (recarrega o status). */ vez: number; onComunidade: () => void }) {
  const [p, setP] = useState<PainelJuntos | null>(null);
  const [escolher, setEscolher] = useState<PessoaAmigo[] | null>(null);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const recarregar = useCallback(() => juntos.painel().then(setP).catch(() => undefined), [juntos]);
  useEffect(() => { void recarregar(); }, [recarregar, vez]);

  const abrirEscolha = async () => {
    setErro("");
    if (!amigos) return;
    try {
      const l = await amigos.lista();
      const ja = new Set((p?.pares ?? []).map((x) => x.com.codigo));
      setEscolher(l.seguindo.filter((x) => x.relacao === "amigos" && !ja.has(x.codigo)));
    } catch (e) { setErro(erroTxt(e)); }
  };
  const chamar = async (a: PessoaAmigo) => {
    setOcupado(true);
    setErro("");
    try { setP(await juntos.chamar(a.codigo)); setEscolher(null); setMsg(`Convite enviado para ${a.nome}. Avisamos no celular.`); window.setTimeout(() => setMsg(""), 4000); } catch (e) { setErro(erroTxt(e)); } finally { setOcupado(false); }
  };
  const lembrar = async (id: string, nome: string) => {
    setOcupado(true);
    setErro("");
    try { setP(await juntos.lembrar(id)); setMsg(`Lembramos ${nome}.`); window.setTimeout(() => setMsg(""), 3000); } catch (e) { setErro(erroTxt(e)); } finally { setOcupado(false); }
  };

  if (!p) return null;
  const temPares = p.pares.length > 0;
  return (
    <section className="ch-cartao ch-juntos" aria-label="Devocional juntos">
      <div className="ch-juntos-cab">
        <span className="ch-etiqueta">🤝 Devocional juntos</span>
        {!temPares && <p className="ch-suave">Chame um amigo para fazer o devocional de hoje com você. Os dois concluindo, cada um ganha um baú.</p>}
      </div>

      {temPares && (
        <ul className="ch-am-lista">
          {p.pares.map((x) => (
            <li key={x.id} className="ch-am-pessoa">
              <Avatar nome={x.com.nome} foto={x.com.foto} tamanho={40} />
              <span className="ch-am-nome">
                <b>Você + {x.com.nome}</b>
                <small>{x.completo ? "🔥 Vocês oraram juntos hoje" : `${x.euFiz ? "✅ Você fez" : "⏳ Falta você"} · ${x.outroFez ? `✅ ${x.com.nome} fez` : `⏳ ${x.com.nome} ainda não`}`}</small>
              </span>
              {!x.completo && x.podeLembrar && <button type="button" className="ch-am-add" disabled={ocupado} onClick={() => void lembrar(x.id, x.com.nome)}>Lembrar</button>}
            </li>
          ))}
        </ul>
      )}

      {escolher && (
        escolher.length ? (
          <ul className="ch-am-lista" aria-label="Escolha um amigo">
            {escolher.map((a) => (
              <li key={a.codigo} className="ch-am-pessoa">
                <Avatar nome={a.nome} foto={a.foto} tamanho={40} />
                <span className="ch-am-nome"><b>{a.nome}</b><small>🔥 {a.chama} {a.chama === 1 ? "dia" : "dias"}</small></span>
                <button type="button" className="ch-am-add" disabled={ocupado} onClick={() => void chamar(a)}>Chamar</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ch-nota">Você ainda não tem amigos para chamar. <button type="button" className="ch-link" onClick={onComunidade}>Adicionar amigos</button></p>
        )
      )}

      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      {msg && <p role="status" className="ch-suave">{msg}</p>}

      {!escolher && p.restantes > 0 && (
        <button type="button" className={`ch-btn${temPares ? " ch-btn-claro" : ""}`} onClick={() => void abrirEscolha()}>{temPares ? "Chamar outro amigo" : "Chamar um amigo"}</button>
      )}
      {escolher && <button type="button" className="ch-link" onClick={() => setEscolher(null)}>Fechar</button>}
    </section>
  );
}
