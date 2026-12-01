# Relatório P2 — API de catálogo com MongoDB

Aluno: Gianluca Lourenço Alves

Curso: Desenvolvimento de Software Multiplataforma — 3º semestre, FATEC Jacareí

Disciplina: Banco de Dados Não Relacional · Professor: Wagner Luís dos Santos

Data: 30 de novembro de 2026

Repositório individual: https://github.com/GianlucaAlves/avaliacao-nosql-gianluca-alves

## 1. Implementação e execução

O projeto parte do template fornecido pelo professor, commit 6975c51a115666434cdc98d2c1743f3249634603. Foram mantidas a estrutura MVC, as rotas e a carga inicial de 16 produtos e 4 categorias. Os seis pontos de implementação foram completados: modelagem, CRUD, filtros, atualizações, paginação e relatório agregado.

O ambiente de verificação utilizou Node.js 24.15.0, MongoDB 7.0.24, TypeScript, Express e Mongoose. A API foi iniciada na porta 3000 após conectar ao banco de teste autenticado. O health check retornou HTTP 200 com database=true.

Para executar, entre em template/, instale com npm ci, copie .env.example para .env e configure uma URI de teste. Depois execute npm run build e npm start. Para desenvolvimento há npm run dev. O servidor compilado fica em dist/src/server.js; esse caminho foi ajustado no comando start. O seed apaga e recria produtos e categorias, portanto deve ser usado somente na base de testes.

## 2. Documentos e relacionamento

Product armazena nome, descricao, preco, estoque, ativo, tags, categoriaId e timestamps. Nome é obrigatório, recebe trim e tem de 2 a 100 caracteres. Preço é obrigatório e não negativo; estoque é obrigatório, inteiro e não negativo. A aplicação usa estoque, como no PDF e no código-base, para representar a quantidadeEstoque do roteiro impresso.

Category é uma coleção independente. O produto guarda seu ObjectId, pois a mesma categoria é compartilhada por vários produtos e pode ser alterada sem atualizar cópias em cada documento. A contrapartida é precisar de uma consulta adicional ou lookup para obter seu nome. O serviço confirma a existência da categoria na criação e na alteração da referência. O MongoDB não impõe uma chave estrangeira; por isso uma remoção administrativa de categorias exige cuidado.

Tags ficam embutidas: são pequenas e pertencem ao produto. Essa escolha simplifica a leitura. A API limita o array a 20 textos, evitando crescimento sem controle. Outro exemplo de embedding seria registrar, em um pedido, um pequeno retrato histórico da categoria ou do endereço usado na compra; ali a informação da época deve permanecer mesmo após uma mudança no cadastro.

## 3. CRUD, filtros e paginação

| Operação | Resultado observado |
|---|---|
| GET /api/health | 200, database=true |
| POST /api/products | 201, documento com _id e timestamps |
| GET /api/products/:id | 200; ID inválido 400; inexistente 404 |
| GET /api/products | 200, itens e metadados de paginação |
| PATCH /api/products/:id | 200, preço 950 e estoque de 10 para 8 |
| DELETE /api/products/:id | 200, ativo=false e histórico preservado |
| GET /api/reports/stock-by-category | 200, quatro categorias |

Filtros executados na listagem inicial:

- `ativo=true`: HTTP 200, 12 produtos.
- `estoqueMax=10`: HTTP 200, 9 produtos.
- `precoMin=100&precoMax=500`: HTTP 200, 6 produtos.
- `termo=uSb`: HTTP 200, 2 produtos.
- `ativo=true&precoMin=100`: HTTP 200, 9 produtos.
- `ativo=true&precoMin=100&modo=ou`: HTTP 200, 15 produtos.
- `somenteComDescricao=true`: HTTP 200, 16 produtos.

A ausência de descrição foi comprovada com um produto criado sem esse campo e somenteComDescricao=false. Regex com .* e colchetes foi tratado literalmente. Operadores diretos, parâmetros aninhados e tipos inválidos retornaram 400.

Paginação: page=1/limit=5 e page=2/limit=5 sem sobreposição; padrão 1/10; limit=100 reduzido para 50; página além do total com items vazio. Ordenação por createdAt e _id decrescentes. O PATCH usa $set e $inc. Duas retiradas simultâneas de 5 unidades sobre saldo 8 produziram um 200 e um 409; saldo final 3.



O nome do produto de teste passou de " Hub USB [Teste] " para "Hub USB [Teste]", comprovando o trim. A categoria usada já existia. O PATCH alterou preço e descrição com $set e retirou duas unidades com $inc. Uma retirada de nove sobre saldo oito retornou 409, sem alterar os dados. A proteção de saldo faz parte da condição da própria escrita, evitando que duas requisições consumam o mesmo estoque.

No DELETE foi adotada a desativação: ativo=false, com o documento ainda consultável por ID. A listagem sem filtro pode incluir produtos inativos; para exibir apenas disponíveis, use ativo=true.

O filtro lógico padrão é AND. modo=ou combina situação e faixa de preço com OR; os demais filtros continuam obrigatórios. A busca textual escapa caracteres especiais e aceita até 80 caracteres. A consulta de existência usa $exists: descrição vazia ainda conta como campo presente.

O retorno paginado contém items, page, limit, total e totalPages. O _id desempata datas iguais. skip/limit atende esta avaliação, embora páginas profundas descartem cada vez mais documentos; em um catálogo maior, um cursor pelo par createdAt/_id reduziria esse custo. Inserções entre requisições podem deslocar páginas, mesmo com ordenação determinística.

## 4. Relatório de estoque por categoria

O pipeline inicia com $match de produtos ativos. Em seguida, $group soma o número de produtos, as unidades e o valor de preço multiplicado pelo estoque. O $lookup recupera o nome da categoria; $unwind e $project organizam a resposta; $sort apresenta primeiro os maiores valores em estoque. O cálculo usa Decimal128 e o total é arredondado a duas casas antes da conversão para número JSON.

| Categoria | Produtos ativos | Unidades | Valor em estoque (R$) |
|---|---|---|---|
| Informática | 3 | 16 | 66.500,00 |
| Armazenamento | 3 | 91 | 18.380,00 |
| Periféricos | 3 | 62 | 14.959,00 |
| Áudio | 3 | 46 | 6.947,50 |

Por exemplo, Periféricos soma 40 mouses, 12 teclados e 10 monitores: 62 unidades. Seu valor é 65 × 40 + 280 × 12 + 899,90 × 10 = R$ 14.959,00. A webcam inativa não entra na soma. A mesma conferência foi feita automaticamente para todas as categorias. O produto criado pelo roteiro terminou inativo; por isso o relatório final ficou igual ao inicial.

## 5. Proteção dos dados

A URI fica no .env, ignorado pelo Git. Não foram incluídos senhas nem arquivos de backup na entrega. A API aceita apenas os campos previstos, verifica tipos e IDs e recusa operadores MongoDB enviados diretamente. O JSON tem limite de 50 KB e os erros não retornam stack trace, URI ou credenciais.

O laboratório foi restrito a 127.0.0.1:27020 e utilizou autenticação. O usuário da API recebeu somente readWrite em avaliacao_nosql_dsm_p2. A tentativa de executar usersInfo em admin foi negada com código 13. Backup e restauração utilizaram contas separadas, sem ampliar o acesso da aplicação. Este ensaio local não avalia segurança de publicação da API na internet.

## 6. Monitoramento com explain

A consulta do guia foi executada no mongosh 2.5.0:

```javascript
db.products.find({ ativo: true, preco: { $gte: 100, $lte: 1000 } })
  .explain('executionStats')
```

Retornou 6 produtos, executionTimeMillis=0, totalDocsExamined=17 e totalKeysExamined=0, com COLLSCAN. O índice composto criado começa por categoriaId; não foi adequado para essa consulta por situação e preço sem categoria.

Também foi comparada a mesma consulta por categoria e ativo, com ordenação createdAt/_id e limit=10:

| Plano | Tempo (ms) | Documentos / chaves | Retornados |
|---|---|---|---|
| COLLSCAN forçado com $natural | 1 | 17 / 0 | 3 |
| IXSCAN escolhido automaticamente | 0 | 3 / 3 | 3 |

O índice {categoriaId:1, ativo:1, createdAt:-1, _id:-1} reduz o conjunto examinado e atende a ordenação nesse filtro. O ganho observado foi na quantidade de documentos examinados; uma base de 17 produtos é pequena demais para concluir desempenho por milissegundos. O índice também exige espaço e manutenção nas escritas. Buscas de substring com regex continuam tendo limitações e não foram apresentadas como consultas indexadas eficientes.

## 7. Backup e restauração

Foi usado mongodump/mongorestore, versão 100.13.0, em uma base exclusivamente de teste. As requisições de alteração já haviam terminado quando o dump foi iniciado. O arquivo compactado foi restaurado no banco avaliacao_nosql_dsm_p2_restore, mantendo a origem intacta.

```powershell
mongodump --config "$env:BACKUP_CONFIG" --uri "$env:MONGODB_BACKUP_URI" --db avaliacao_nosql_dsm_p2 --archive=backup/backup.archive.gz --gzip
mongorestore --config "$env:RESTORE_CONFIG" --uri "$env:MONGODB_RESTORE_URI" --archive=backup/backup.archive.gz --gzip --nsFrom="avaliacao_nosql_dsm_p2.*" --nsTo="avaliacao_nosql_dsm_p2_restore.*"
```

As variáveis representam as conexões sem senha e os arquivos locais de configuração das contas de backup e restore. No ensaio, o arquivo de backup ficou em pasta temporária fora do repositório. As senhas não constam dos comandos publicados.

Foram comparados os documentos completos das duas coleções, ordenados por _id e serializados em Extended JSON: 17 produtos na origem e 17 no destino; 4 categorias na origem e 4 no destino. O produto adicional corresponde ao teste de CRUD e permanece inativo. Os índices também ficaram idênticos, incluindo o composto de produtos e o único de nome da categoria. Ambos os comandos encerraram com código 0. Logs, tamanho e SHA-256 do arquivo estão registrados em template/docs/evidencias/banco.json.

## 8. Arquivos de verificação

A compilação TypeScript, os 17 testes unitários e a análise estática passaram. Os testes HTTP executaram 61 requisições contra o servidor iniciado, verificando respostas e valores persistidos. Foram incluídos casos válidos, IDs inexistentes, preço negativo, estoque fracionário, injeção por parâmetros, regex literal e concorrência.

O arquivo template/docs/EVIDENCIAS.md reúne os resultados pedidos. As requisições e respostas reais estão em template/docs/evidencias/http.json, como evidência equivalente à coleção admitida na atividade. O script template/scripts/verificar-api.ts permite repetir o roteiro em uma base de demonstração. As estatísticas do mongosh estão em template/docs/evidencias/mongosh.json, e a comparação de planos e restauração em banco.json. Os IDs e horários são os da execução local; uma nova carga gera outros IDs.

## 9. Evidências visuais no Postman

A coleção COLECAO-POSTMAN.json foi importada e executada no Postman Desktop 12.14.3 em 30/11/2026, às 21h07. Foram executadas 20 requisições, com 27 verificações aprovadas, nenhuma falha e nenhum erro. A execução pelo Newman também passou nas mesmas 27 verificações.

As telas de criação e atualização mostram uma repetição manual das requisições da coleção. O produto criado foi desativado antes da captura do relatório, mantendo os totais das quatro categorias. Os registros de explain e restauração apresentados anteriormente correspondem à primeira execução do laboratório, antes destas verificações complementares.

![Figura 1 - Coleção executada no Postman: 27 verificações aprovadas, zero falhas e zero erros.](template/docs/evidencias/postman/01-colecao-executada.png)

![Figura 2 - POST de produto: HTTP 201, estoque 10, identificador e timestamps retornados.](template/docs/evidencias/postman/02-criacao-produto.png)

![Figura 3 - PATCH com $set e $inc: HTTP 200, preço 950 e estoque reduzido para 8.](template/docs/evidencias/postman/03-atualizacao-estoque.png)

![Figura 4 - GET do relatório: HTTP 200, quatro categorias e valores de estoque conferidos.](template/docs/evidencias/postman/04-relatorio-categorias.png)
