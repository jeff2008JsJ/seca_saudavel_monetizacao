# 🌱 Projeto Seca Saudável

Aplicação web de acompanhamento de hábitos saudáveis, com desafios de 30 dias, treinos, evolução do usuário e assinatura Premium.

> Projeto de desenvolvimento full-stack para portfólio, com foco em experiência do usuário, integração de serviços, persistência de dados e segurança de aplicações web.

## ✨ Funcionalidades

- Cadastro, login e recuperação de senha.
- Experiência gratuita e assinatura Premium.
- Integração de assinatura recorrente com Mercado Pago.
- Painel de acompanhamento de progresso e histórico.
- Academia com planos de treino, biblioteca de exercícios e vídeos demonstrativos.
- Checklist de exercícios e acompanhamento semanal.
- Recursos de geração de planos com IA para assinantes Premium, quando configurados.
- Persistência de dados em PostgreSQL.
- Sessões armazenadas no PostgreSQL.
- Interface adaptada para desktop e dispositivos móveis.
- Termos de uso, política de privacidade e fluxo de exclusão de conta.

## 🧰 Tecnologias

| Camada | Tecnologias |
|---|---|
| Backend | Node.js, Express |
| Frontend | HTML, CSS e JavaScript |
| Banco de dados | PostgreSQL, Supabase |
| Autenticação e sessão | express-session, bcryptjs, connect-pg-simple |
| Pagamentos | Mercado Pago |
| E-mail | Resend |
| Segurança | Helmet, express-rate-limit, validação de origem/CSRF |
| IA | Integração opcional com OpenAI ou Google Gemini |
| Hospedagem | Render |

## 🏗️ Arquitetura resumida

1. O navegador acessa a interface web.
2. O backend Node.js/Express fornece as rotas da aplicação e as APIs.
3. O PostgreSQL armazena contas, dados de acompanhamento, assinaturas e sessões.
4. O Mercado Pago processa as assinaturas; notificações são recebidas por webhook e validadas no servidor.
5. O serviço de e-mail é usado no fluxo de recuperação de senha.
6. O módulo de IA pode gerar sugestões de planos quando o provedor e as credenciais estão configurados.

## ▶️ Executar localmente

**Pré-requisitos**
- Node.js 22.x, conforme definido em `package.json`.
- Banco PostgreSQL acessível.
- Credenciais de serviços externos apenas se for testar pagamentos, e-mail, IA ou WhatsApp Business.

**Passos**
1. Clone este repositório.
2. Instale as dependências:
   ```bash
   npm install
   ```
3. Crie seu arquivo local `.env` com as variáveis necessárias, seguindo o modelo de configuração do projeto.
4. Inicie a aplicação:
   ```bash
   npm start
   ```
5. Acesse `http://localhost:3000`.

> Nunca publique o arquivo `.env`, tokens, senhas, chaves privadas ou dados reais de usuários. Não compartilhe credenciais de produção em issues, prints ou documentação.

### Pagamentos Premium no Mercado Pago

- **Produção (Render):** use `NODE_ENV=production` e configure `MP_ACCESS_TOKEN` com a credencial de produção da integração da loja real. O checkout usa o e-mail cadastrado no Seca Saudável; o comprador deve entrar no Mercado Pago com esse e-mail, em uma conta real diferente da conta da loja.
- **Teste sem cobrança real:** use um ambiente separado com `NODE_ENV=development`, credenciais de teste conforme a [documentação de Assinaturas do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/subscriptions/additional-content/your-integrations/test/accounts) e, se precisar substituir o e-mail do cadastro, defina `MP_TEST_PAYER_EMAIL` com o e-mail do comprador de teste. Não misture comprador de teste com vendedor real ou vice-versa.
- Se aparecer **“Both payer and collector must be real or test users”**, confira a conta associada ao token no painel do Mercado Pago e a conta do comprador usada no checkout. O prefixo do token sozinho não identifica o ambiente.

## WhatsApp Business (opcional)

1. No [Meta for Developers](https://developers.facebook.com/apps/), crie um app com o produto **WhatsApp** e vincule um número à sua conta WhatsApp Business. Esta integração usa a **Cloud API oficial**, não automatiza conversas do WhatsApp pessoal.
2. No servidor, configure `WHATSAPP_TOKEN` (token com permissão `whatsapp_business_messaging` para a conta), `WHATSAPP_PHONE_NUMBER_ID` (ID do número, não o telefone), `WHATSAPP_APP_SECRET` (segredo do app Meta) e `WHATSAPP_VERIFY_TOKEN` (um segredo aleatório criado por você para verificar o webhook). Deixe-os vazios para manter o recurso desativado.
3. Na configuração do WhatsApp no app Meta, informe a URL de callback `https://SEU-DOMINIO/api/webhooks/whatsapp` e o mesmo token de verificação. Inscreva a conta WhatsApp Business no app e assine o campo **messages**. Teste primeiro com um número de teste da Meta.
4. No [WhatsApp Manager](https://business.facebook.com/wa/manage/), crie e aguarde a aprovação dos modelos transacionais abaixo, sem cabeçalho, rodapé ou botões obrigatórios. Configure o nome exato de cada modelo aprovado no servidor; um nome em branco desativa apenas aquele envio.

| Variável | Exemplo de corpo do modelo | Variáveis do corpo (em ordem) |
| --- | --- | --- |
| `WHATSAPP_WELCOME_TEMPLATE` | Bem-vindo(a) ao Projeto Seca Saudável! Sua conta foi criada com sucesso. Para deixar de receber avisos, responda PARAR. | Nenhuma |
| `WHATSAPP_BILLING_TEMPLATE` | Confira a situação da sua assinatura Premium do Projeto Seca Saudável na aba Conta. Se precisar de ajuda, fale com o suporte. Para deixar de receber avisos, responda PARAR. | Nenhuma |
| `WHATSAPP_RENEWAL_TEMPLATE` | Sua assinatura Premium do Projeto Seca Saudável tem renovação prevista para {{1}}. Para deixar de receber avisos, responda PARAR. | `{{1}}`: data da próxima cobrança, no formato `DD/MM/AAAA` |

Os padrões são versão Graph `v23.0`, idioma `pt_BR` e aviso com até 3 dias de antecedência (de 1 a 30, em `WHATSAPP_RENEWAL_DAYS`). A data vem de `next_payment_date` do Mercado Pago e é interpretada no horário de São Paulo. O servidor verifica as renovações a cada hora e evita repetir o aviso na mesma data de cobrança. Avisos de cobrança são acionados quando a assinatura passa a pausada ou quando um evento de pagamento recorrente confirma uma recusa; para receber esse último evento, assine também `subscription_authorized_payment` no Mercado Pago.

As mensagens proativas só são enviadas com autorização explícita. O cliente pode alterar a preferência em **Conta** ou responder **STOP**, **PARAR** ou **SAIR**. Os envios são assíncronos, não alteram a situação da cobrança e não são reenviados automaticamente se a API da Meta falhar; confira os logs do servidor no teste de ativação.

Para habilitar respostas a mensagens recebidas, defina `WHATSAPP_AI_REPLIES=true` e configure o provedor de IA conforme o [`.env.example`](.env.example). O assistente usa um contexto curto das conversas recentes, não acessa contas e orienta a falar com o suporte para questões de cobrança. Sem provedor configurado ou em caso de falha da IA, envia uma resposta padrão com o caminho para o suporte. Revise a política de privacidade e teste todos os fluxos com o número de teste antes de liberar para clientes.

A preferência em **Conta** usa `PUT /api/account/whatsapp`. O `GET /api/webhooks/whatsapp` verifica o callback da Meta; o `POST` valida `X-Hub-Signature-256` sobre o corpo bruto e só confirma o recebimento após gravar a mensagem e um eventual pedido de cancelamento.

## 🔐 Segurança e privacidade

- Segredos e credenciais devem permanecer em variáveis de ambiente.
- O conteúdo Premium é entregue pelo backend após a verificação da assinatura.
- O webhook de pagamentos valida a assinatura da notificação.
- Senhas são armazenadas com hash.
- A aplicação inclui controles de sessão, limitação de requisições e cabeçalhos de segurança.
- Antes de uma publicação, revise os Termos de Uso e a Política de Privacidade para garantir que os dados e contatos estejam corretos.

## 🧪 Testes importantes antes de publicar

- Cadastro, login, logout e recuperação de senha.
- Acesso gratuito versus acesso Premium.
- Criação, atualização e cancelamento de assinatura em ambiente de teste.
- Recebimento e validação de webhooks.
- Persistência do progresso após novo login.
- Layout e navegação em celular e desktop.
- Exclusão de conta e remoção dos dados associados.

## 📌 Status do projeto

Aplicação em evolução. Consulte os arquivos de documentação e o histórico do repositório para detalhes das versões e alterações.

## 👨‍💻 Desenvolvedor

**Jefferson Carvalho Santos**

Bacharel em Sistemas de Informação, com experiência em operações, produção, qualidade e logística e foco em desenvolvimento de soluções tecnológicas e automação de processos.

- [GitHub](https://github.com/jeff2008JsJ)
- [LinkedIn](https://www.linkedin.com/in/jerfferson-carvalho-b0099a177/)

---

*Projeto desenvolvido para aplicar tecnologia na criação de soluções digitais úteis, integrando desenvolvimento web, dados e serviços externos.*
