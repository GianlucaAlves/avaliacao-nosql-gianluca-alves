# API do catálogo

Aplicação Node.js, TypeScript, Express e Mongoose, organizada em rotas, controladores, serviços e modelos. Instruções completas na [raiz do repositório](../README.md).

```powershell
npm ci
Copy-Item .env.example .env
# Configure a conexão com um banco de teste.
npm run build
npm start
```

`npm run dev` inicia o modo de desenvolvimento. `npm run seed` apaga produtos e categorias e insere os dados de demonstração; utilize exclusivamente no banco de teste. `npm test` executa os testes unitários. Com a API e o banco disponíveis, `npm run verificar` executa os testes HTTP e grava suas respostas em `docs/evidencias/http.json`.

Consulte [endpoints](docs/ENDPOINTS-E-TESTES.md), [modelagem](docs/MODELAGEM.md), [evidências](docs/EVIDENCIAS.md) e [administração](docs/ROTEIRO-ADMINISTRACAO.md).
