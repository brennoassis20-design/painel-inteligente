"use client";

import { useEffect, useRef, useState } from "react";
import type { ArmazemConta } from "@/lib/chama-acesa/armazem";
import { MAX_NOME, ROTULO_PLANO_ANDROID, type Conta as DadosConta } from "@/lib/chama-acesa/conta";
import { reduzirFoto } from "@/lib/chama-acesa/foto";
import { precosDe } from "@/lib/chama-acesa/precos";
import { ehPremium } from "@/lib/chama-acesa/premium";
import type { Plataforma } from "@/lib/chama-acesa/plataforma";
import { lerSonsLigados, prepararSons, salvarSonsLigados, tocarSom } from "@/lib/chama-acesa/sons";
import type { Letra, Tema } from "@/lib/chama-acesa/tema";
import { Avatar } from "./Avatar";
import { CodigoConta } from "./Amigos";
import { IconeCamera, IconeVoltar } from "./Icones";

/** Tela "Conta": nome de exibição, foto, e-mail (só leitura), plano, preferência do ranking e sair. */
export function ContaTela({ armazem, codigo, linkConvite, textoConvite, onVoltar, onMudou, onAssinar, gratidao = [], onGratidao, plataforma = "web", extraConta, onSair, onNotificacoes, dicaAvisos, chama, ligaNome, lembrete, tema, onTema, letra = "normal", onLetra, topo, onPersonagem }: {
  /** Abre o editor do personagem (a foto de quem não é Premium). */
  onPersonagem?: () => void;
  /** Resumo no topo (talentos, brasas, versículos, maná). */
  topo?: React.ReactNode;
  armazem: ArmazemConta;
  /** Código da conta (8 caracteres) e convite, para o amigo te achar. */
  codigo?: string;
  linkConvite?: string;
  textoConvite?: string;
  /** Opções da oferta de gratidão com link (vazio = item escondido). */
  gratidao?: { valor: number; href: string | null }[];
  onGratidao?: (valor: number, href: string) => void;
  /** "web" = textos do paywall antigo; "android" = Premium pelo Google Play. */
  plataforma?: Plataforma;
  /** Android: bloco extra (ex.: "Restaurar compras"). */
  extraConta?: React.ReactNode;
  /** Dias de chama, liga e horário do lembrete diário (só para mostrar). */
  chama: number;
  ligaNome: string;
  lembrete: string | null;
  /** Aparência: escuro (padrão) ou claro; a escolha fica salva no aparelho. */
  tema: Tema;
  onTema: (t: Tema) => void;
  /** Tamanho da letra do app inteiro. */
  letra?: Letra;
  onLetra?: (l: Letra) => void;
  onVoltar: () => void;
  /** Avisa o app que nome, foto ou preferência mudaram (para atualizar o ranking e o topo). */
  onMudou: () => void;
  onAssinar: () => void;
  onSair?: () => void;
  /** Dica discreta quando o aparelho bloqueou as notificações (como liberar nos ajustes). */
  dicaAvisos?: string;
  /** Abre o painel de avisos (lembrete diário e notificações). */
  onNotificacoes?: () => void;
}) {
  const [conta, setConta] = useState<DadosConta | null>(null);
  const [nome, setNome] = useState("");
  const [msg, setMsg] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [sons, setSons] = useState(lerSonsLigados);
  const mudarSons = (v: boolean) => {
    salvarSonsLigados(v);
    setSons(v);
    tocarSom("certo"); // desligado, não toca
    prepararSons();
  };
  const arquivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    armazem.carregar().then((c) => {
      if (!vivo) return;
      setConta(c);
      setNome(c.nome);
    }).catch((e) => vivo && setMsg({ tom: "erro", texto: e instanceof Error ? e.message : "Não deu para abrir a sua conta." }));
    return () => { vivo = false; };
  }, [armazem]);

  const rodar = async (fn: () => Promise<DadosConta>, ok: string) => {
    if (ocupado) return;
    setOcupado(true);
    setMsg(null);
    try {
      const c = await fn();
      setConta(c);
      setNome(c.nome);
      setMsg({ tom: "ok", texto: ok });
      onMudou();
    } catch (e) {
      setMsg({ tom: "erro", texto: e instanceof Error ? e.message : "Não deu certo. Tente de novo." });
    } finally {
      setOcupado(false);
    }
  };

  if (!conta) {
    return (
      <div className="ch-cheia ch-passo">
        <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
        {msg ? <p role="alert" className="ch-nota">{msg.texto}</p> : <p className="ch-suave">Abrindo a sua conta…</p>}
      </div>
    );
  }
  const mudouNome = nome.trim() !== conta.nome.trim();
  const premium = ehPremium(conta.plano);
  return (
    <div className="ch-cheia ch-passo ch-conta">
      <header className="ch-conta-cab">
        <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
        <h1>Minha conta</h1>
      </header>
      {topo}

      <section className="ch-conta-foto" aria-label="Foto">
        <div className="ch-foto-grande">
          <Avatar nome={conta.nome} foto={conta.foto} tamanho={112} />
          <input
            ref={arquivo}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void rodar(async () => { const p = await reduzirFoto(f); return armazem.agir({ tipo: "foto", dados: p.dados, mime: p.mime }); }, "Foto atualizada.");
            }}
          />
          {premium && <button type="button" className="ch-camera" aria-label={conta.foto ? "Trocar a foto" : "Colocar uma foto"} disabled={ocupado} onClick={() => arquivo.current?.click()}><IconeCamera /></button>}
        </div>
        {onPersonagem && <button type="button" className="ch-btn ch-perfil-editar" onClick={onPersonagem}><span aria-hidden="true">✎</span> Editar meu personagem</button>}
        {!premium && <small className="ch-suave" style={{ fontSize: 14 }}>Sua foto é o seu personagem. Foto do celular é do Premium.</small>}
        <span className="ch-suave" style={{ fontSize: 14 }}>{chama} {chama === 1 ? "dia" : "dias"} de chama · Liga {ligaNome}</span>
        {premium && conta.foto && <button type="button" className="ch-link" disabled={ocupado} onClick={() => void rodar(() => armazem.agir({ tipo: "removerFoto" }), "Foto removida.")}>Remover a foto</button>}
      </section>

      <section className="ch-cartao" aria-label="Perfil">
        <label className="ch-campo">
          <span>Nome no ranking</span>
          <input type="text" value={nome} maxLength={MAX_NOME} onChange={(e) => setNome(e.target.value)} autoComplete="nickname" />
          <small className="ch-suave" style={{ fontWeight: 400, fontSize: 14 }}>Só o primeiro nome aparece para os outros.</small>
        </label>
        <button type="button" className="ch-btn" disabled={ocupado || !mudouNome} onClick={() => void rodar(() => armazem.agir({ tipo: "nome", nome }), "Nome salvo.")}>Salvar o nome</button>
        <div className="ch-troca">
          <span className="t" id="ch-rotulo-ranking">Aparecer no ranking<small>Desligado: você aparece como “Membro”, sem foto.</small></span>
          <button
            type="button"
            role="switch"
            aria-checked={conta.mostrarNoRanking}
            aria-labelledby="ch-rotulo-ranking"
            className="ch-switch"
            disabled={ocupado}
            onClick={() => void rodar(() => armazem.agir({ tipo: "mostrar", valor: !conta.mostrarNoRanking }), !conta.mostrarNoRanking ? "Seu nome e foto aparecem no ranking." : "Você aparece como Membro, sem foto.")}
          />
        </div>
        <label className="ch-campo">
          <span>E-mail</span>
          <input type="email" value={conta.email} readOnly aria-readonly="true" />
        </label>
      </section>

      {codigo && <CodigoConta codigo={codigo} link={linkConvite ?? ""} texto={textoConvite ?? ""} />}

      <section className="ch-cartao lista" aria-label="Configurações">
        {dicaAvisos && <p className="ch-nota ch-dica-avisos" role="note">{dicaAvisos}</p>}
        <div className="ch-item"><span>Notificações</span>{onNotificacoes ? <button type="button" className="ch-link" onClick={onNotificacoes}>{lembrete ? `Lembrete às ${lembrete}` : "Ligar avisos"}</button> : <span className="v">{lembrete ?? "Desligado"}</span>}</div>
        <div className="ch-item">
          <span id="ch-rotulo-aparencia">Aparência</span>
          <div className="ch-segm" role="radiogroup" aria-labelledby="ch-rotulo-aparencia">
            <button type="button" role="radio" aria-checked={tema === "claro"} onClick={() => onTema("claro")}>Claro</button>
            <button type="button" role="radio" aria-checked={tema === "escuro"} onClick={() => onTema("escuro")}>Escuro</button>
          </div>
        </div>
        <div className="ch-item">
          <span id="ch-rotulo-sons">Sons do app</span>
          <div className="ch-segm" role="radiogroup" aria-labelledby="ch-rotulo-sons" data-sem-som>
            <button type="button" role="radio" aria-checked={sons} onClick={() => mudarSons(true)}>Ligados</button>
            <button type="button" role="radio" aria-checked={!sons} onClick={() => mudarSons(false)}>Desligados</button>
          </div>
        </div>
        {onLetra && (
          <div className="ch-item">
            <span id="ch-rotulo-letra">Tamanho da letra</span>
            <div className="ch-segm" role="radiogroup" aria-labelledby="ch-rotulo-letra">
              <button type="button" role="radio" aria-checked={letra === "normal"} onClick={() => onLetra("normal")}>Normal</button>
              <button type="button" role="radio" aria-checked={letra === "grande"} onClick={() => onLetra("grande")}>Grande</button>
              <button type="button" role="radio" aria-checked={letra === "maior"} onClick={() => onLetra("maior")}>Maior</button>
            </div>
          </div>
        )}
        <div className="ch-item"><span>Plano</span><span className="plano">{ROTULO_PLANO_ANDROID[conta.plano]}</span></div>
      </section>

      {conta.plano === "gratis" ? (
        <div className="ch-card">
          <span className="ch-etiqueta">Chama Acesa Premium</span>
          <p className="ch-suave">O app é grátis para sempre. O Premium tira os anúncios, libera o devocional narrado e guarda 3 brasas: {precosDe(plataforma).mensal}/mês ou {precosDe(plataforma).vitalicio} uma vez.</p>
          <button type="button" className="ch-btn ch-btn-grande" onClick={onAssinar}>Seja Premium</button>
        </div>
      ) : conta.plano === "mensal" ? (
        <p className="ch-suave">Premium mensal em dia <span className="ch-selo-premium">★ Premium</span>. {plataforma === "android" ? "Para cancelar, abra a Google Play, Pagamentos e assinaturas." : "Para cancelar, use o link do recibo da Eduzz no seu e-mail."} Seu progresso fica guardado.</p>
      ) : (
        <p className="ch-suave">Premium sem mensalidade <span className="ch-selo-premium">★ Premium</span>. Obrigado por apoiar o Chama Acesa.</p>
      )}
      {plataforma === "android" && extraConta}

      {gratidao.length > 0 && (
        <div className="ch-card">
          <span className="ch-etiqueta">Apoie o Chama Acesa 🙏</span>
          <p className="ch-suave">O app continua grátis para todos. Se ele te faz bem e você quiser ajudar a mantê-lo, qualquer valor é recebido com gratidão.</p>
          <div className="ch-gratidao">
            {gratidao.map((g) => g.href && <button key={g.valor} type="button" className="ch-btn ch-btn-claro" onClick={() => onGratidao?.(g.valor, g.href!)}>R$ {g.valor}</button>)}
          </div>
        </div>
      )}

      {msg && <p role={msg.tom === "erro" ? "alert" : "status"} className={msg.tom === "erro" ? "ch-nota" : "ch-suave"}>{msg.texto}</p>}
      <div className="ch-conta-links">
        {onSair && <button type="button" className="ch-sair" onClick={onSair}>Sair da conta</button>}
        <a className="ch-link" href="/chama-acesa/excluir-conta" target="_blank" rel="noreferrer">Excluir minha conta</a>
      </div>
    </div>
  );
}
