"use client";

import { Component, type ReactNode } from "react";
import { reportarErro } from "./erros";

// Rede de proteção do app: um erro em qualquer função NÃO vira tela branca.
// 1º e 2º erro em 1 minuto: registra e remonta o app sozinho (volta para a tela inicial, com a chama já guardada no aparelho).
// 3º erro seguido: mostra o botão para recarregar (algo mais sério; o registro já foi para a caixa-preta).
type Props = { children: ReactNode };
type State = { travou: boolean; chave: number; quedas: number[] };

export class Protecao extends Component<Props, State> {
  state: State = { travou: false, chave: 0, quedas: [] };
  private timer = 0;

  static getDerivedStateFromError(): Partial<State> {
    return { travou: true };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    const agora = Date.now();
    const quedas = [...this.state.quedas.filter((t) => t > agora - 60_000), agora];
    const recupera = quedas.length < 3;
    reportarErro(error, { origem: "tela", recuperou: recupera, pilhaExtra: (info.componentStack || "").slice(0, 1500) });
    this.setState({ quedas });
    if (recupera) this.timer = window.setTimeout(() => this.reabrir(), 700);
  }

  componentWillUnmount() {
    window.clearTimeout(this.timer);
  }

  private reabrir = () => {
    window.scrollTo({ top: 0 });
    this.setState((s) => ({ travou: false, chave: s.chave + 1 }));
  };

  render() {
    if (!this.state.travou) return <div key={this.state.chave}>{this.props.children}</div>;
    const desistiu = this.state.quedas.length >= 3;
    return (
      <div className="chc-splash" role="alert">
        <img src="/chama-acesa/icone-192.png" alt="" width={72} height={72} />
        {desistiu ? (
          <>
            <p>Algo travou por aqui. Sua chama está guardada.</p>
            <button type="button" className="chc-btn" onClick={() => window.location.reload()}>Recarregar o app</button>
            <button type="button" className="chc-link" onClick={this.reabrir}>Tentar de novo</button>
          </>
        ) : (
          <p>Um instante, reacendendo…</p>
        )}
      </div>
    );
  }
}
