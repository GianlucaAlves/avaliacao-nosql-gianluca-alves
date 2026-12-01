# Evidências — Avaliação prática P2

Nome: Gianluca Lourenço Alves. Turma: DSM, 3º semestre, FATEC Jacareí. Data: 30/11/2026.

Repositório: https://github.com/GianlucaAlves/avaliacao-nosql-gianluca-alves

## API e operadores

Foram verificadas 61 requisições HTTP reais. O arquivo equivalente à coleção de testes é [evidencias/http.json](evidencias/http.json), com requisições e respostas; o roteiro executável está em scripts/verificar-api.ts. Também passaram 17 testes unitários, a compilação TypeScript e a análise estática.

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

## Aggregation

Somente produtos ativos, com $match, $group, $multiply, $lookup, $unwind, $project e $sort. O produto criado no teste foi desativado e não alterou os totais finais.

| Categoria | Produtos ativos | Unidades | Valor em estoque (R$) |
|---|---|---|---|
| Informática | 3 | 16 | 66.500,00 |
| Armazenamento | 3 | 91 | 18.380,00 |
| Periféricos | 3 | 62 | 14.959,00 |
| Áudio | 3 | 46 | 6.947,50 |

## Segurança e explain

.env ignorado pelo Git; campos e filtros permitidos explicitamente; regex escapada e limitada. MongoDB autenticado em loopback. Usuário da aplicação: readWrite somente no banco de teste; tentativa de usersInfo no admin negada com código 13.

Consulta do guia no mongosh 2.5.0: ativo=true e preço entre 100 e 1000. executionStats: 0 ms, 17 documentos, 0 chaves, 6 retornados; plano COLLSCAN. Evidência: evidencias/mongosh.json.

Na mesma consulta por categoria e ativo, a varredura forçada examinou 17 documentos e 0 chaves (1 ms). O plano automático usou IXSCAN, examinando 3 documentos e 3 chaves (0 ms), com 3 retornados em ambos. O índice atende categoria, ativo e ordenação; não cobre o filtro por preço sem categoria. Base pequena: tempos não representam benchmark. Planos em evidencias/banco.json.

## Backup e restauração

MongoDB 7.0.24; mongodump version: 100.13.0. Comandos executados, com caminhos e conexões locais representados por variáveis:

```powershell
mongodump --config "$env:BACKUP_CONFIG" --uri "$env:MONGODB_BACKUP_URI" --db avaliacao_nosql_dsm_p2 --archive=backup/backup.archive.gz --gzip
mongorestore --config "$env:RESTORE_CONFIG" --uri "$env:MONGODB_RESTORE_URI" --archive=backup/backup.archive.gz --gzip --nsFrom="avaliacao_nosql_dsm_p2.*" --nsTo="avaliacao_nosql_dsm_p2_restore.*"
```

Sem novas escritas durante o dump. Origem e destino distintos, ambos de teste. Conferidos 17 produtos e 4 categorias, documentos completos idênticos e índices preservados. Os comandos encerraram com código 0. Senhas ficaram em arquivos locais externos ao repositório; dump não incluído. Logs e SHA-256 em evidencias/banco.json. Detalhes para repetir em ROTEIRO-ADMINISTRACAO.md.

## Coleção Postman

A coleção COLECAO-POSTMAN.json contém 20 requisições em ordem, incluindo CRUD, filtros, paginação, relatório e casos inválidos. Foi executada com o Newman, executor da coleção Postman: 20 requisições e 27 verificações aprovadas, sem falhas. O registro dessa execução complementar está em evidencias/postman-execucao.json. A coleção cria e desativa seu próprio produto de demonstração; os registros anteriores de explain e restauração correspondem à primeira execução, antes deste teste complementar.

## Prints do Postman

Coleção importada e executada no Postman Desktop 12.14.3 às 21h07 de 30/11/2026: 20 requisições, 27 verificações aprovadas, zero falhas e zero erros. As quatro capturas em evidencias/postman/ mostram o resumo da execução, o POST 201, o PATCH 200 com estoque 8 e o GET 200 do relatório por categoria. Estão incorporadas à seção 9 do relatório PDF. Metadados e hashes: evidencias/postman-desktop.json.
