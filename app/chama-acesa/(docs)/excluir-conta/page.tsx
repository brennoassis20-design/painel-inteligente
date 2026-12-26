import type { Metadata } from "next";

export const metadata: Metadata = { title: "Excluir conta · Chama Acesa" };

const EMAIL = "suporte.chamaacesa@gmail.com";

export default function ExcluirConta() {
  const assunto = encodeURIComponent("Excluir minha conta - Chama Acesa");
  return (
    <>
      <h1>Excluir minha conta</h1>
      <p className="ca-nota">Chama Acesa · Atualizada em 26/12/2026</p>
      <p>Você pode pedir a exclusão da sua conta e dos seus dados a qualquer momento.</p>

      <h2>Como pedir</h2>
      <ol>
        <li>Envie um e-mail para <a href={`mailto:${EMAIL}?subject=${assunto}`}>{EMAIL}</a>, com o assunto &quot;Excluir minha conta&quot;.</li>
        <li>Escreva do <b>mesmo e-mail</b> usado no cadastro, para confirmarmos que a conta é sua.</li>
        <li>Respondemos em até 15 dias e confirmamos quando a exclusão estiver concluída.</li>
      </ol>

      <h2>O que é apagado</h2>
      <p>Seu perfil (nome, foto, e-mail), seu progresso (dias, chama, XP, metas), leituras e anotações da Bíblia, amigos, reações, comentários, lembretes, assinatura de notificação e os registros de erros ligados à sua conta.</p>
      <p>As suas conversas do Bate-papo também são apagadas por inteiro, com mensagens, fotos e áudios, inclusive para a outra pessoa.</p>

      <h2>O que pode ser mantido</h2>
      <p>Registros de compra e fiscais, pelo prazo que a lei exigir. Se você tem assinatura ativa, cancele antes (pela Eduzz ou pela Google Play) para não ser cobrado de novo.</p>

      <p>Mais detalhes na <a href="/chama-acesa/privacidade">Política de Privacidade</a>.</p>
    </>
  );
}
