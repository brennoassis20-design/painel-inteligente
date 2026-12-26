import type { Metadata } from "next";

export const metadata: Metadata = { title: "Regras da Comunidade · Chama Acesa" };

const EMAIL = "suporte.chamaacesa@gmail.com";

export default function Regras() {
  return (
    <>
      <h1>Regras da Comunidade</h1>
      <p className="ca-nota">Chama Acesa · Atualizadas em 26/12/2026</p>
      <p>A Comunidade existe para um animar o outro na caminhada com Deus. Quem escreve comentários ou mensagens no app aceita estas regras.</p>

      <h2>O que combina com a Comunidade</h2>
      <ul>
        <li>Palavras de ânimo, gratidão e oração.</li>
        <li>Respeito por todos, inclusive por quem pensa diferente ou é de outra igreja.</li>
      </ul>

      <h2>O que não é permitido</h2>
      <ul>
        <li>Ofensa, humilhação, ameaça, perseguição ou assédio.</li>
        <li>Ódio ou preconceito por raça, cor, religião, origem, sexo, orientação sexual, idade ou deficiência.</li>
        <li>Conteúdo sexual. Qualquer conteúdo que explore ou coloque em risco crianças e adolescentes leva à exclusão da conta e à denúncia às autoridades.</li>
        <li>Violência, incentivo ao suicídio ou à automutilação, drogas e atividades ilegais.</li>
        <li>Propaganda, venda, pedido de dinheiro, corrente, golpe ou link.</li>
        <li>Telefone, endereço ou outros dados pessoais, seus ou de outra pessoa.</li>
        <li>Passar-se por outra pessoa.</li>
      </ul>

      <h2>Como denunciar e bloquear</h2>
      <p>Toque em <b>Denunciar</b> no comentário, no perfil da pessoa ou na conversa. Quem foi denunciado não fica sabendo quem denunciou. Em <b>Bloquear</b>, no perfil, vocês deixam de se ver no app.</p>

      <h2>O que acontece com quem descumpre</h2>
      <p>Um filtro automático recusa parte do que não é permitido. Comentário denunciado por mais de uma pessoa fica escondido até a nossa equipe revisar. Conforme o caso, apagamos o conteúdo, desativamos a escrita de comentários ou encerramos a conta.</p>

      <h2>Contato</h2>
      <p>Dúvida ou pedido de revisão: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. Veja também a <a href="/chama-acesa/privacidade">Política de Privacidade</a>.</p>
      <p>Se você está passando por um momento muito difícil, ligue 188 (CVV). É grátis, 24 horas.</p>
    </>
  );
}
