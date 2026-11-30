# Modelagem documental

Category contém nome obrigatório, único, entre 2 e 60 caracteres; descrição opcional até 200 caracteres; ativa e timestamps.

Product contém nome obrigatório com trim, de 2 a 100 caracteres; descrição opcional até 500; preço obrigatório e não negativo; estoque obrigatório, inteiro e não negativo; ativo com padrão true; categoriaId obrigatório, referenciando Category; tags como array de strings e timestamps. A API limita tags a 20 entradas de até 50 caracteres cada.

O campo `estoque` representa a quantidade de unidades. Foi mantido o nome do PDF e do projeto-base, correspondente a quantidadeEstoque no roteiro impresso.

## Referência para a categoria

Uma categoria é compartilhada por vários produtos e pode mudar independentemente. Guardar apenas seu ObjectId evita repetir o nome em todo produto e simplifica uma alteração do cadastro. A desvantagem é que uma leitura com nome da categoria exige outra consulta, populate ou lookup. No relatório, o lookup ocorre depois do agrupamento, reduzindo a quantidade de documentos relacionados.

O MongoDB não cria uma chave estrangeira relacional. O serviço verifica a existência de Category no POST e quando categoriaId muda no PATCH. Esta API não oferece remoção de categorias; uma remoção administrativa precisa preservar a integridade das referências.

## Embedding

Tags são pequenas, pertencem ao produto e costumam ser lidas junto com ele; por isso ficam no próprio documento. A vantagem é resolver a leitura em uma consulta. A limitação é que arrays sem limite aumentam o documento e tornam sua atualização mais cara; a API restringe seu tamanho.

Em um pedido, faria sentido embutir um pequeno retrato histórico da categoria ou do endereço usado na compra. Nesse caso, preservar o valor da época é desejável. No catálogo, duplicar o nome atual da categoria em cada produto exigiria sincronizar todas as cópias.

## Índice e paginação

O índice `{ categoriaId:1, ativo:1, createdAt:-1, _id:-1 }` atende a igualdade de categoria e situação e à ordenação da listagem. Ele tem custo de armazenamento e manutenção nas escritas. Não atende bem uma busca por ativo e preço sem categoria, nem o regex de substring sem prefixo.

A paginação usa skip/limit, suficiente para esta base. O _id desempata produtos com o mesmo createdAt. Em páginas muito profundas, skip percorre e descarta muitos resultados; uma aplicação maior poderia adotar cursor com o par createdAt e _id. A ordenação é determinística, mas inserções entre duas requisições ainda podem deslocar páginas, pois não há snapshot entre elas.
