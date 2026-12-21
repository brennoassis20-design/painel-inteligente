"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Login from "../../membros/Login";
import { comPrazo, enablePush, refreshPush, registerWorker, TENTE_DE_NOVO } from "../../membros/app";
import { captureRef, captureUtm, loadPixel, readUtm } from "../../membros/pixel";
import { api, areaHeaders, AuthError, readSession, writeSession } from "../../membros/session";
import { ChamaApp } from "../../membros/chama/ChamaApp";
import { criarArmazemRemoto } from "@/lib/chama-acesa/armazem";
import { detectarNoNavegador } from "@/lib/chama-acesa/plataforma";
import { escutarErrosGlobais, VERSAO_DO_APP } from "./erros";
import { apagarPainelGuardado } from "@/lib/chama-acesa/guardado";
import { Protecao } from "./Protecao";
import "./casa.css";

// O app Chama Acesa sozinho: sem área de membros, sem lista de produtos, sem "Carregando sua área…".
// Abre assim: tela da chama (igual à abertura do Android) → app. Sem sessão → login. Link do e-mail / volta da compra → entra sozinho.

type AreaPublica = { meta_pixel_id: string | null; has_free?: boolean; logo_url: string | null };
type Fase = "abrindo" | "login" | "compra" | "app";

/** Lê o e-mail e o id de dentro do token (sem ir ao servidor): o app mostra o e-mail em Minha conta. */
function quemEsta(): { email?: string; id?: string } {
  const token = readSession()?.accessToken;
  if (!token) return {};
  try {
    const parte = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const dados = JSON.parse(decodeURIComponent(escape(atob(parte)))) as { email?: string; sub?: string };
    return { email: dados.email, id: dados.sub };
  } catch {
    return {};
  }
}

export function ChamaCasa() {
  const [fase, setFase] = useState<Fase>("abrindo");
  const [area, setArea] = useState<AreaPublica | null>(null);
  const [link, setLink] = useState<{ token: string; refresh?: string } | null>(null);
  const [linkVencido, setLinkVencido] = useState(false);
  const [cadastro, setCadastro] = useState(false);
  const [compra, setCompra] = useState<{ key: string; status: "esperando" | "email"; email?: string } | null>(null);
  const [quem, setQuem] = useState<{ email?: string; id?: string }>({});

  const entrou = useCallback(() => {
    setQuem(quemEsta());
    setFase("app");
  }, []);
  const sair = useCallback(() => {
    apagarPainelGuardado();
    writeSession(null);
    setQuem({});
    setFase("login");
  }, []);

  // Antes da 1ª chamada à API: reconhece o app Android (?app=android) e grava a plataforma (localStorage + cookie).
  // Sessão vencida em qualquer chamada do app → volta para o login (em vez de travar em "Entre para continuar").
  const armazem = useMemo(() => {
    detectarNoNavegador();
    return criarArmazemRemoto(async (path, init) => {
      try {
        return await api(path, init);
      } catch (e) {
        if (e instanceof AuthError) sair();
        throw e;
      }
    });
  }, [sair]);

  useEffect(() => escutarErrosGlobais(), []);

  // Abertura: lê o link do e-mail (#access_token), a volta da compra (?transactionkey=) e decide a primeira tela.
  /* eslint-disable react-hooks/set-state-in-effect -- decide a primeira tela depois de montar (lê localStorage e o endereço) */
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const token = hash.get("access_token");
    const tipo = hash.get("type") || "";
    let temLink = false;
    if (token && tipo === "magiclink") {
      writeSession({ accessToken: token, refreshToken: hash.get("refresh_token") || undefined });
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } else if (token && ["invite", "recovery", "signup"].includes(tipo)) {
      temLink = true;
      setLink({ token, refresh: hash.get("refresh_token") || undefined });
    } else if (!token && (hash.get("error_code") === "otp_expired" || hash.get("error") === "access_denied")) {
      setLinkVencido(true);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    const query = new URLSearchParams(window.location.search);
    const chaveCompra = query.get("transactionkey") || "";
    setCadastro(/\/gratis\/?$/.test(window.location.pathname) || query.has("cadastro"));
    void registerWorker();
    captureUtm();
    captureRef();
    // Dados públicos da área (pixel, se tem cadastro grátis): em segundo plano, nunca segura a abertura.
    void fetch("/api/membros/area", { headers: areaHeaders() })
      .then((r) => (r.ok ? (r.json() as Promise<AreaPublica>) : null))
      .then((info) => {
        if (!info) return;
        setArea(info);
        loadPixel(info.meta_pixel_id);
      })
      .catch(() => undefined);
    if (/^[a-f0-9]{32}$/i.test(chaveCompra)) {
      setCompra({ key: chaveCompra, status: "esperando" });
      setFase("compra");
    } else if (readSession() && !temLink) {
      entrou();
    } else {
      setFase("login");
    }
  }, [entrou]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Volta do checkout (?transactionkey=): espera o webhook e entra sozinho, sem pedir e-mail e senha.
  useEffect(() => {
    if (!compra || compra.status !== "esperando") return;
    const limpar = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete("transactionkey");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    };
    let parar = false;
    let tentativas = 0;
    let timer = 0;
    const desistir = () => {
      limpar();
      setCompra(null);
      setFase(readSession() ? "app" : "login");
    };
    const tentar = async () => {
      if (parar) return;
      tentativas += 1;
      try {
        const r = await fetch("/api/membros/entrar-compra", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...areaHeaders() },
          body: JSON.stringify({ key: compra.key }),
        });
        const d = (await r.json().catch(() => ({}))) as { status?: string; email?: string; accessToken?: string; refreshToken?: string };
        if (parar) return;
        if (d.status === "ok" && d.accessToken) {
          writeSession({ accessToken: d.accessToken, refreshToken: d.refreshToken });
          apagarPainelGuardado(); // acabou de comprar: o painel guardado (grátis) não vale mais
          limpar();
          setCompra(null);
          entrou();
          return;
        }
        if (d.status === "email") {
          limpar();
          setCompra({ key: compra.key, status: "email", email: d.email });
          return;
        }
        if (d.status === "expired" || r.status === 400 || r.status === 404) return desistir();
      } catch {
        /* sem internet: tenta de novo */
      }
      if (tentativas >= 75) return desistir();
      timer = window.setTimeout(tentar, 2000);
    };
    timer = window.setTimeout(tentar, 0);
    return () => {
      parar = true;
      window.clearTimeout(timer);
    };
  }, [compra, entrou]);

  // Celular que já ligou os avisos: mantém a inscrição em dia.
  useEffect(() => {
    if (fase !== "app") return;
    void api<{ vapid?: string }>("/api/membros/avisos")
      .then((d) => (d?.vapid ? refreshPush(d.vapid) : undefined))
      .catch(() => undefined);
  }, [fase]);

  // Versão nova publicada: só troca quando o app volta do fundo depois de 30 s fora (nunca no meio de uma função).
  useEffect(() => {
    let saiuEm = 0;
    const aoMudar = async () => {
      if (document.visibilityState === "hidden") {
        saiuEm = Date.now();
        return;
      }
      if (!saiuEm || Date.now() - saiuEm < 30_000) return;
      saiuEm = 0;
      try {
        const r = await fetch("/api/chama-versao", { cache: "no-store" });
        const { versao } = (await r.json()) as { versao?: string };
        if (versao && VERSAO_DO_APP !== "dev" && versao !== VERSAO_DO_APP) window.location.reload();
      } catch {
        /* sem internet: segue na versão aberta */
      }
    };
    document.addEventListener("visibilitychange", aoMudar);
    // Ao abrir (21/12): o iPhone às vezes reabre o app com a versão antiga guardada; confere uma vez e recarrega (no máximo 1x a cada 10 min, sem laço).
    void (async () => {
      try {
        if (VERSAO_DO_APP === "dev") return;
        const ult = Number(window.sessionStorage.getItem("chama-recarregou") || 0);
        if (Date.now() - ult < 600_000) return;
        const r = await fetch("/api/chama-versao", { cache: "no-store" });
        const { versao } = (await r.json()) as { versao?: string };
        if (versao && versao !== VERSAO_DO_APP) {
          window.sessionStorage.setItem("chama-recarregou", String(Date.now()));
          window.location.reload();
        }
      } catch {
        /* sem internet: segue na versão aberta */
      }
    })();
    return () => document.removeEventListener("visibilitychange", aoMudar);
  }, []);

  const ativarPush = useCallback(async () => {
    const { vapid } = await comPrazo(api<{ vapid: string }>("/api/membros/avisos"), 15000, TENTE_DE_NOVO);
    await enablePush(vapid);
  }, []);

  if (fase === "abrindo") return <Abertura />;

  if (fase === "compra" && compra) {
    return (
      <div className="gp">
        <div className="gp-wrap gp-center">
          {compra.status === "esperando" ? (
            <>
              <h2>Pagamento aprovado!</h2>
              <p className="gp-muted">Liberando o seu acesso… leva poucos segundos. Não feche esta página.</p>
            </>
          ) : (
            <>
              <h2>Seu acesso está no seu e-mail</h2>
              <p className="gp-muted">
                Enviamos para <strong>{compra.email}</strong>. Abra o e-mail e toque em &quot;Entrar na área&quot;. Se não achar, olhe no spam ou em Promoções.
              </p>
              <button type="button" className="gp-btn gp-btn-gold" onClick={() => { writeSession(null); setCompra(null); setFase("login"); }}>
                Entrar com e-mail e senha
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (fase === "login" || link) {
    return (
      <div className="gp">
        <Login
          key={area ? "area" : "carregando"}
          canSignup={Boolean(area?.has_free)}
          brand="Chama Acesa"
          logo={area?.logo_url || null}
          linkToken={link?.token}
          linkRefresh={link?.refresh}
          linkExpired={linkVencido}
          startSignup={cadastro}
          onDone={() => {
            setLink(null);
            apagarPainelGuardado();
            entrou();
          }}
        />
      </div>
    );
  }

  return (
    <div className="gp chc-app">
      <main className="gp-wrap">
      <Protecao>
        <ChamaApp
          armazem={armazem}
          marca="Chama Acesa"
          email={quem.email}
          guardarComo={quem.id || quem.email}
          lerUtm={readUtm}
          onSair={sair}
          onAtivarPush={ativarPush}
        />
      </Protecao>
      </main>
    </div>
  );
}

/** A mesma tela da abertura do Android (fundo escuro + chama): a troca para o app não pisca. */
export function Abertura({ texto }: { texto?: string }) {
  return (
    <div className="chc-splash" aria-busy="true">
      <img src="/chama-acesa/icone-192.png" alt="" width={72} height={72} />
      {texto && <p>{texto}</p>}
    </div>
  );
}
