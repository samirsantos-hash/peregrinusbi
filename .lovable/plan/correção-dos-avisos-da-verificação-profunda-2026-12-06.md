# Correção dos avisos da verificação profunda

A verificação deixou 9 avisos médios. O plano corrige 7 e trata os 2 de respostas a compradores como comportamento esperado, com uma proteção extra.

## 1. Login não revela estado de bloqueio
- Hoje qualquer pessoa digita um e-mail e descobre se ele está bloqueado e quantas tentativas restam.
- Passa a responder sempre a mesma mensagem neutra para senha errada e bloqueio ("E-mail ou senha incorretos, ou acesso temporariamente bloqueado. Tente mais tarde ou redefina a senha.").
- A regra continua igual: 3 erros alertam, 5 bloqueiam por 30 minutos. Só deixa de mostrar contador e minutos.

## 2. Avisos falsos do Mercado Livre (dois endereços de recebimento)
- Exigir o código do aplicativo em todo aviso (hoje é opcional em um deles).
- Aceitar só caminhos no formato esperado por tipo de aviso (pergunta, pedido, anúncio, reclamação); qualquer outro é descartado sem consultar o ML.
- Gravar o aviso como "não confirmado" e só gerar alerta para a loja depois que o ML confirmar que o item pertence a ela (já existe; passa a valer nos dois endereços).
- Limitar a frequência por loja para impedir uso em massa.
- Observação: o ML não assina os avisos, então não existe verificação perfeita; isso reduz o risco ao mínimo possível.

## 3. Quem perde o acesso a uma loja deixa de vê-la
- Status das lojas conectadas: além de "foi quem conectou", exigir que a loja ainda esteja entre as liberadas da pessoa (master continua vendo todas).
- Carteiras: ao remover lojas de alguém, retirar também a atribuição da carteira; e a leitura da carteira passa a exigir acesso atual.

## 4. Importação de arquivos respeita a regra da pasta
- A importação só abre arquivos se a pessoa também puder ler aquela pasta (master, admin ou gerente), igual à regra de armazenamento.

## 5. Respostas a compradores (2 avisos)
- Manter: responder perguntas é função do consultor.
- Reforço: confirmar no servidor que a pergunta pertence a uma loja liberada para a pessoa antes de enviar; registrar autor e texto no histórico de auditoria.
- Marcar esses dois avisos como "comportamento esperado" com justificativa.

## Verificação
- Testes das regras: mensagem neutra no bloqueio; aviso sem código ou com caminho inválido recusado; pessoa sem a loja não vê status nem carteira; importação negada para quem não lê a pasta.
- Nova verificação rápida e marcar os 7 avisos como corrigidos.
- Não publicar (publicação suspensa até nova autorização).

## Detalhes técnicos
- `auth-guard`: unificar 401/429 em um único corpo; o front (`Auth`) deixa de ler `restantes`/`minutos`.
- `ml-webhook` e `ml-notificacoes`: `application_id` obrigatório; regex por `topic` (`/questions/\d+`, `/orders/\d+`, `/items/MLB\d+`, `/claims/\d+`); rate limit por `user_id`.
- Migração: `ml_minhas_contas_status()` filtra `cust_id = ANY(get_allowed_cust_ids())`; política "Assigned users can view portfolio" passa a exigir interseção com `allowed_cust_ids`; fluxo de remoção limpa `assigned_to`.
- `ingest-sftp`: exigir `is_admin()` ou gerente além de `dados.importar`.
- `ml-responder-pergunta` / `ml-questions-answer`: checar `ml_pode_gerir_conta` da conta dona da pergunta e gravar em `ml_audit_log`.
