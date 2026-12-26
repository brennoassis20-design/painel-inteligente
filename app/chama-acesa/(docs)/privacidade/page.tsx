import type { Metadata } from "next";

export const metadata: Metadata = { title: "Política de Privacidade · Chama Acesa" };

const EMAIL = "suporte.chamaacesa@gmail.com";

export default function Privacidade() {
  return (
    <>
      <h1>Política de Privacidade</h1>
      <p className="ca-nota">Chama Acesa · Atualizada em 26/12/2026</p>
      <p>Esta política explica, em linguagem simples, quais dados o app Chama Acesa usa, para quê, com quem são compartilhados e como você exerce seus direitos, conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>

      <h2>1. Quem é o responsável</h2>
      <p>Brenno Assis Lima, desenvolvedor do app (Pruma Digital). Contato para qualquer assunto de privacidade: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.</p>

      <h2>2. Quais dados coletamos</h2>
      <ul>
        <li><b>Conta:</b> e-mail, nome e WhatsApp (informados no cadastro) e a senha, que fica protegida pelo serviço de autenticação.</li>
        <li><b>Foto de perfil:</b> opcional. Você escolhe se envia e pode remover quando quiser.</li>
        <li><b>Seu progresso no app:</b> dias concluídos, chama, XP, metas, leituras da Bíblia, destaques e anotações que você escrever, e o uso do recurso &quot;Explicar&quot; da Bíblia.</li>
        <li><b>Amigos e feed:</b> quem você segue e quem segue você, bloqueios, suas conquistas publicadas no feed, as reações e os comentários que você faz e recebe, e as denúncias enviadas.</li>
        <li><b>Bate-papo:</b> as mensagens, fotos e áudios que você envia, para entregá-los à pessoa com quem você conversa. Fotos e áudios são apagados depois de 15 dias. Se um deles for denunciado, guardamos uma cópia por 7 dias para a nossa equipe avaliar.</li>
        <li><b>Lembretes:</b> o horário do lembrete que você escolheu e a assinatura de notificação do seu aparelho (web push), usada só para enviar os avisos que você ativou.</li>
        <li><b>Compra:</b> dados da compra enviados pela plataforma de pagamento (Eduzz ou Google Play), como e-mail, produto e situação do pagamento, para liberar seu acesso. Não recebemos nem guardamos o número do seu cartão.</li>
        <li><b>Erros do app:</b> quando algo falha, registramos a tela, o erro, o tipo de aparelho e a sua conta, para corrigir o problema.</li>
        <li><b>Dados técnicos mínimos:</b> informações comuns de conexão (como endereço IP e tipo de aparelho/navegador) registradas pela hospedagem para segurança e funcionamento, e a origem do link pelo qual você chegou (para sabermos qual divulgação funcionou).</li>
      </ul>

      <h2>3. Para que usamos</h2>
      <ul>
        <li>Fazer o app funcionar: entrar na conta, guardar seu progresso, chama e metas.</li>
        <li>Enviar os lembretes que você ativou.</li>
        <li>Mostrar o ranking, o feed e os amigos, e entregar as mensagens do Bate-papo.</li>
        <li>Encontrar e corrigir erros do app.</li>
        <li>Dar suporte e responder seus pedidos.</li>
        <li>Liberar e manter o acesso Premium depois da compra.</li>
      </ul>
      <p><b>Não vendemos seus dados.</b> Também não os usamos para nada além do que está descrito aqui.</p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Só com os serviços necessários para o app existir:</p>
      <ul>
        <li><b>Supabase:</b> banco de dados e autenticação.</li>
        <li><b>Vercel:</b> hospedagem do app.</li>
        <li><b>Eduzz:</b> pagamento e liberação do acesso.</li>
        <li><b>Google Play:</b> quando houver compra feita dentro do app Android.</li>
        <li><b>Brevo:</b> envio de e-mails (por exemplo, de acesso e avisos).</li>
        <li><b>Meta (Facebook/Instagram):</b> o Pixel da Meta registra visitas e ações no app (por exemplo, abrir uma tela ou fazer o cadastro) junto com dados técnicos do aparelho e do navegador, para medirmos e melhorarmos a divulgação do app nas redes da Meta. Suas anotações, leituras e seu progresso não são enviados à Meta.</li>
        <li><b>Serviço de notificações do seu navegador/aparelho:</b> entrega dos lembretes (web push).</li>
        <li><b>Serviço de inteligência artificial:</b> o recurso &quot;Explicar&quot; da Bíblia envia a esse serviço apenas a referência e o texto do trecho bíblico, sem seu nome, e-mail ou outros dados pessoais.</li>
      </ul>
      <p>Também podemos compartilhar dados se uma lei ou ordem judicial exigir.</p>

      <h2>5. O que seus amigos veem</h2>
      <p>Quem você segue e quem segue você pode ver seu nome de exibição, sua foto, sua chama e suas conquistas. Em Conta, você pode desligar a opção de mostrar seu nome e foto no ranking, e pode bloquear pessoas.</p>
      <p>Na Comunidade, suas conquistas e seus comentários podem ser vistos por outras pessoas que usam o app, com seu nome e sua foto. Quando um comentário, um perfil ou uma conversa é denunciado, nossa equipe lê o que foi denunciado para decidir, conforme as <a href="/chama-acesa/regras">Regras da Comunidade</a>.</p>

      <h2>6. Anúncios</h2>
      <p>Hoje o app não exibe anúncios. Se isso mudar, esta política será atualizada antes, com a rede de anúncios usada, e você será avisado no app. Usuários Premium não verão anúncios.</p>

      <h2>7. Seus direitos</h2>
      <p>Você pode pedir a qualquer momento: confirmação de que tratamos seus dados, acesso a eles, correção, exclusão, portabilidade, informação sobre com quem compartilhamos e revogação de consentimento. Basta escrever para <a href={`mailto:${EMAIL}`}>{EMAIL}</a> pelo e-mail do seu cadastro. Respondemos em até 15 dias.</p>
      <p>Para apagar sua conta e seus dados, veja <a href="/chama-acesa/excluir-conta">como pedir a exclusão</a>.</p>

      <h2>8. Por quanto tempo guardamos</h2>
      <p>Enquanto sua conta existir. Ao excluí-la, apagamos seus dados pessoais e seu progresso. Podemos manter apenas o que a lei exigir, como registros de compra e fiscais, pelo prazo legal.</p>

      <h2>9. Segurança</h2>
      <p>Usamos conexão segura (HTTPS), autenticação e controle de acesso aos dados. Nenhum sistema é 100% imune, mas trabalhamos para proteger suas informações.</p>

      <h2>10. Crianças</h2>
      <p>O app não é destinado a menores de 13 anos sem acompanhamento de um responsável. Se soubermos que coletamos dados de uma criança sem autorização do responsável, vamos apagá-los.</p>

      <h2>11. Mudanças nesta política</h2>
      <p>Podemos atualizar esta página. A data de atualização fica no topo; mudanças importantes serão avisadas no app.</p>

      <h2>12. Contato</h2>
      <p><a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
    </>
  );
}
