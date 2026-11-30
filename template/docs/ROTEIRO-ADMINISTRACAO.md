# Administração do banco de teste

A aplicação conecta com usuário que possui somente `readWrite` em `avaliacao_nosql_dsm_p2`. O laboratório foi executado com autenticação e acesso restrito a 127.0.0.1:27020. Backup e restauração utilizaram contas separadas, com roles backup e restore. A conta da aplicação não recebeu privilégios administrativos.

## Explain

No mongosh, conectado com a URI mantida localmente:

```javascript
db.getSiblingDB('avaliacao_nosql_dsm_p2').products.find({
  ativo: true, preco: { $gte: 100, $lte: 1000 }
}).explain('executionStats')
```

Para comparar o mesmo filtro e a mesma ordenação com e sem índice:

```javascript
const produtos = db.getSiblingDB('avaliacao_nosql_dsm_p2').products;
const filtro = { categoriaId: ObjectId('ID_DE_CATEGORIA'), ativo: true };
produtos.find(filtro).sort({createdAt:-1,_id:-1}).limit(10)
  .hint({$natural:1}).explain('executionStats');
produtos.find(filtro).sort({createdAt:-1,_id:-1}).limit(10)
  .explain('executionStats');
```

Substitua o ID por uma categoria existente. As estatísticas observadas estão em EVIDENCIAS.md e em evidencias/banco.json. A comparação com `$natural` força uma varredura da coleção sem remover os índices.

## Backup e restauração

Comandos em PowerShell, adaptados à execução do laboratório. As variáveis contêm URIs com usuário e authSource, sem senha; cada arquivo de configuração local contém a senha da respectiva conta. Esses arquivos não fazem parte da entrega. As ferramentas também permitem solicitar senha de forma interativa.

```powershell
mongodump --config "$env:BACKUP_CONFIG" --uri "$env:MONGODB_BACKUP_URI" --db avaliacao_nosql_dsm_p2 --archive=backup/backup.archive.gz --gzip
mongorestore --config "$env:RESTORE_CONFIG" --uri "$env:MONGODB_RESTORE_URI" --archive=backup/backup.archive.gz --gzip --nsFrom="avaliacao_nosql_dsm_p2.*" --nsTo="avaliacao_nosql_dsm_p2_restore.*"
```

Crie a pasta backup antes de executar os comandos. No laboratório o arquivo ficou em uma pasta temporária externa ao repositório. Não houve novas escritas durante o dump lógico. A restauração foi feita em outro banco de teste, sem sobrescrever a origem. Foram comparados todos os documentos, ordenados por _id e serializados em Extended JSON, e as definições dos índices das duas coleções.

A versão das ferramentas, o tamanho e o SHA-256 do arquivo e os logs da execução estão em evidencias/banco.json. Não são ensaios de recuperação contínua ou de uma implantação em produção.
