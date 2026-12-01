# Avaliação prática P2 — Catálogo de produtos

Gianluca Alves · DSM, 3º semestre · FATEC Jacareí · 30/11/2026

API REST de produtos e categorias, desenvolvida a partir do [template do professor Wagner](https://github.com/Prof-Wagner-FATEC/avaliacao_NOSQL), versão-base `6975c51a115666434cdc98d2c1743f3249634603`. A estrutura MVC original está em `template/`.

## Executar

Requisitos: Node.js 20 ou superior e MongoDB. Na pasta `template/`:

```powershell
npm ci
Copy-Item .env.example .env
# Configure MONGODB_URI no arquivo .env com um banco exclusivo de testes.
npm run build
npm start
```

Para desenvolvimento, use `npm run dev`. Para carregar os 16 produtos e as 4 categorias de demonstração, execute `npm run seed` apenas no banco de teste: esse comando apaga as duas coleções antes da carga. Outra opção, após o build, é `node dist/src/seed.js`.

O health check fica em `http://localhost:3000/api/health`. O build mantém a pasta `src` em `dist`: o arquivo do servidor é `dist/src/server.js`.

## Testes e entrega

```powershell
npm test
# Com a API iniciada e a base de testes carregada:
npm run verificar
```

O segundo comando faz requisições HTTP reais, cria um produto de teste, altera o estoque e desativa esse produto ao final. Grava as respostas em `template/docs/evidencias/http.json`. Requer uma base pequena de demonstração; não execute em uma base real.

- [Evidências resumidas](template/docs/EVIDENCIAS.md): endpoints, filtros, aggregation, explain e restauração.
- [Relatório da avaliação](RELATORIO.md).
- [Contrato da API](template/docs/ENDPOINTS-E-TESTES.md).
- [Modelagem](template/docs/MODELAGEM.md).
- [Resultados HTTP](template/docs/evidencias/http.json) e [verificação do banco](template/docs/evidencias/banco.json).

A aplicação usa o campo `estoque`, conforme o PDF e o template; ele representa a quantidade em estoque do roteiro impresso. O DELETE desativa o produto e mantém seu histórico. Não há arquivo `.env`, senha ou dump no repositório.

A [coleção Postman](template/docs/COLECAO-POSTMAN.json) pode ser importada e executada na ordem indicada. A validação com Newman passou nas 20 requisições e 27 verificações; [resultados da coleção](template/docs/evidencias/postman-execucao.json). Use apenas a base de demonstração.

[Relatório PDF com os prints](RELATORIO.pdf) · [Capturas do Postman](template/docs/evidencias/postman/). A execução no aplicativo aprovou as 27 verificações da coleção, sem falhas ou erros.
