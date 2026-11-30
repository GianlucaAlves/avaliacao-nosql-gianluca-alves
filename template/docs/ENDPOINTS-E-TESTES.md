# Contrato da API

Base: `http://localhost:3000`. Requisições com corpo usam `Content-Type: application/json`. Respostas de erro usam `{ "erro": "mensagem" }` e não incluem detalhes internos.

| Método | Endpoint | Resultado |
|---|---|---|
| GET | `/api/health` | 200 com conexão ativa; 503 sem conexão |
| POST | `/api/products` | 201 com produto criado |
| GET | `/api/products/:id` | 200 com produto; 400 para ID inválido; 404 se ausente |
| GET | `/api/products` | 200 com items, page, limit, total e totalPages |
| PATCH | `/api/products/:id` | 200 com produto atualizado; 409 se a alteração exceder o saldo |
| DELETE | `/api/products/:id` | 200 com ativo=false, preservando o documento |
| GET | `/api/reports/stock-by-category` | 200 com totais dos produtos ativos por categoria |

## Criar e atualizar

```json
{
  "nome": "Monitor 24",
  "descricao": "Monitor Full HD",
  "preco": 899.9,
  "estoque": 10,
  "ativo": true,
  "categoriaId": "ID_DE_UMA_CATEGORIA_EXISTENTE",
  "tags": ["monitor", "fullhd"]
}
```

`nome`, `preco`, `estoque` e `categoriaId` são obrigatórios na criação. `ativo` tem padrão true; `tags`, array vazio. `descricao` é opcional. O serviço confirma a existência da categoria. Os IDs podem ser obtidos nos produtos carregados pelo seed, com `GET /api/products?limit=50`.

O PATCH aceita somente nome, descricao, preco, estoque, ativo, categoriaId, tags e estoqueDelta. Campos comuns são aplicados com `$set`; `estoqueDelta` usa `$inc`. Não é permitido enviar estoque e estoqueDelta juntos. Exemplo:

```json
{ "preco": 950, "estoqueDelta": -2, "descricao": "Monitor atualizado" }
```

Preço deve ser número finito não negativo; estoque e delta devem ser inteiros seguros. Uma retirada que ultrapasse o saldo retorna 409 sem aplicar nenhum dos campos enviados. O saldo é verificado atomicamente na escrita, inclusive em retiradas concorrentes. Strings numéricas, objetos como valores, campos desconhecidos e operadores diretos são recusados com 400.

## Filtros da listagem

| Parâmetro | Valores | Filtro construído |
|---|---|---|
| ativo | true ou false | Igualdade booleana |
| estoqueMax | Inteiro não negativo | estoque com `$lte` |
| precoMin / precoMax | Números não negativos | preco com `$gte` / `$lte` |
| termo | Texto de 1 a 80 caracteres | Regex literal, sem distinguir maiúsculas |
| modo | e ou ou | Combina ativo e faixa de preço com `$and` ou `$or` |
| somenteComDescricao | true ou false | descricao com `$exists` |
| categoriaId | ObjectId de 24 caracteres hexadecimais | Igualdade da referência |
| page / limit | Inteiros positivos | Padrões 1 e 10; limit limitado a 50 |

`modo=ou` combina somente as condições de ativo e preço; categoria, estoque, termo e existência continuam obrigatórios. Sem modo, a combinação é AND. `$exists:true` verifica a presença do campo, inclusive descrição vazia; não significa texto preenchido.

```text
GET /api/products?ativo=true
GET /api/products?estoqueMax=10
GET /api/products?precoMin=100&precoMax=500
GET /api/products?termo=usb
GET /api/products?ativo=true&precoMin=100
GET /api/products?ativo=true&precoMin=100&modo=ou
GET /api/products?somenteComDescricao=false
GET /api/products?page=2&limit=5
GET /api/products?limit=100
```

A ordenação é `createdAt:-1, _id:-1`. Páginas além do fim retornam items vazio e mantêm os totais. page=0, limit=0, parâmetros repetidos, desconhecidos ou aninhados são inválidos. O regex escapa metacaracteres: termo=.* busca literalmente os caracteres ponto e asterisco.

## Relatório

Cada linha contém categoriaId, categoria, quantidadeProdutos, totalUnidades e valorTotal. O pipeline seleciona ativos, agrupa por categoria, soma preço × estoque, busca o nome da categoria e ordena pelo valor total decrescente. A multiplicação usa Decimal128; o total é arredondado a duas casas na projeção e convertido para número JSON.

## Evidência de execução

`npm run verificar` executa o roteiro HTTP de `scripts/verificar-api.ts` contra uma API já iniciada. O arquivo `docs/evidencias/http.json` contém os métodos, URLs, corpos, status e respostas reais. Ele constitui o arquivo de evidências equivalente solicitado na atividade.
