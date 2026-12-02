# Bate-papo Web

Aplicação de bate-papo construída com Node.js e Express.

## Executar localmente

Requer Node.js e npm. Defina uma chave de sessão com pelo menos 32 caracteres e inicie a aplicação:

```sh
export SESSION_SECRET="$(openssl rand -hex 32)"
npm install
npm run dev
```

Em desenvolvimento, se `REDIS_URL` não estiver definida, as sessões usam o armazenamento em memória do Express. Elas serão perdidas quando o processo reiniciar; esse modo não deve ser usado em produção.

## Configuração de produção

Configure estas variáveis no ambiente de deploy:

- `SESSION_SECRET`: segredo aleatório com pelo menos 32 caracteres. Gere um valor novo e mantenha-o fora do código-fonte.
- `REDIS_URL`: URL de conexão de uma instância Redis acessível pela aplicação.
- `NODE_ENV=production`: ativa cookies `Secure` e o suporte ao proxy HTTPS do deploy.

A aplicação falha na inicialização em produção se `SESSION_SECRET` ou `REDIS_URL` estiver ausente. As sessões são armazenadas no Redis com expiração e prefixo próprios. Cookies de sessão e de último acesso usam `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
