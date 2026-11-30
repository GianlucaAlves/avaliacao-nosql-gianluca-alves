import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
const baseUrl = process.env.API_URL ?? 'http://127.0.0.1:3000';
interface ProductData { _id: string; nome: string; preco: number; estoque: number; ativo: boolean; categoriaId: string; descricao?: string; }
interface ReportRow { categoriaId: string; categoria: string; quantidadeProdutos: number; totalUnidades: number; valorTotal: number; }
const records: { teste: string; status: number; [key: string]: unknown }[] = [];
async function call(label: string, method: string, path: string, expected: number | number[], body?: unknown) {
  const response = await fetch(baseUrl + path, { method, ...(body !== undefined ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  const json = await response.json();
  records.push({ teste: label, method, path, ...(body !== undefined ? { body } : {}), esperado: expected, status: response.status, response: json });
  assert([expected].flat().includes(response.status), `${label}: HTTP ${response.status}`);
  return json;
}
const ids = (items: ProductData[]) => items.map(item => item._id).sort();
async function main() {
  const health = await call('Conexão com MongoDB', 'GET', '/api/health', 200);
  assert.equal(health.database, true);
  const baseline = await call('Lista inicial completa', 'GET', '/api/products?limit=50', 200);
  assert(baseline.items.length >= 2 && baseline.items.length < 50, 'Use apenas a base de testes do seed.');
  const products = baseline.items;
  const categoryId = products[0].categoriaId;
  const filters: [string, string, (p: ProductData) => boolean][] = [
    ['Igualdade', 'ativo=true', p => p.ativo === true],
    ['Comparação', 'estoqueMax=10', p => p.estoque <= 10],
    ['Intervalo', 'precoMin=100&precoMax=500', p => p.preco >= 100 && p.preco <= 500],
    ['Regex sem diferença entre maiúsculas e minúsculas', 'termo=uSb', p => /usb/i.test(p.nome)],
    ['Regex literal', 'termo=.*', p => p.nome.includes('.*')],
    ['AND', 'ativo=true&precoMin=100', p => p.ativo === true && p.preco >= 100],
    ['OR', 'ativo=true&precoMin=100&modo=ou', p => p.ativo === true || p.preco >= 100],
    ['OR com estoque aplicado fora do OR', 'ativo=true&precoMin=100&modo=ou&estoqueMax=5', p => (p.ativo === true || p.preco >= 100) && p.estoque <= 5],
    ['Existência', 'somenteComDescricao=true', p => Object.hasOwn(p, 'descricao')],
    ['Categoria e situação', `categoriaId=${categoryId}&ativo=true`, p => p.categoriaId === categoryId && p.ativo === true],
  ];
  for (const [label, query, matches] of filters) {
    const result = await call(label, 'GET', '/api/products?limit=50&' + query, 200);
    const expected = products.filter(matches);
    assert.deepEqual(ids(result.items), ids(expected), label);
    assert.equal(result.total, expected.length);
  }
  const first = await call('Página 1', 'GET', '/api/products?page=1&limit=5', 200);
  const second = await call('Página 2', 'GET', '/api/products?page=2&limit=5', 200);
  assert.equal(first.items.length, 5);
  assert.equal(second.items.length, 5);
  assert(!ids(first.items).some((id: string) => ids(second.items).includes(id)));
  assert.deepEqual([...first.items, ...second.items].map((p: ProductData) => p._id), products.slice(0, 10).map((p: ProductData) => p._id));
  const repeated = await call('Ordenação estável', 'GET', '/api/products?page=1&limit=5', 200);
  assert.deepEqual(ids(first.items), ids(repeated.items));
  const defaults = await call('Paginação padrão', 'GET', '/api/products', 200);
  assert.equal(defaults.page, 1); assert.equal(defaults.limit, 10);
  const capped = await call('Limite 100 reduzido a 50', 'GET', '/api/products?limit=100', 200);
  assert.equal(capped.limit, 50); assert(capped.items.length <= 50);
  const empty = await call('Página além do total', 'GET', '/api/products?page=999', 200);
  assert.equal(empty.items.length, 0); assert.equal(empty.total, products.length);
  const report = await call('Relatório agregado inicial', 'GET', '/api/reports/stock-by-category', 200);
  for (const row of report) {
    const active = products.filter((p: ProductData) => p.ativo && p.categoriaId === row.categoriaId);
    assert.equal(row.quantidadeProdutos, active.length);
    assert.equal(row.totalUnidades, active.reduce((sum: number, p: ProductData) => sum + p.estoque, 0));
    assert.equal(Math.round(row.valorTotal * 100), active.reduce((sum: number, p: ProductData) => sum + Math.round(p.preco * 100) * p.estoque, 0));
    assert.equal(typeof row.categoria, 'string');
  }
  assert.equal(report.reduce((sum: number, row: ReportRow) => sum + row.quantidadeProdutos, 0), products.filter((p: ProductData) => p.ativo).length);
  const payload = { nome: ' Hub USB [Teste] ', preco: 99.9, estoque: 10, categoriaId: categoryId, tags: ['usb', 'teste'] };
  const created = await call('Criação válida sem descrição', 'POST', '/api/products', 201, payload);
  assert.equal(created.nome, payload.nome.trim()); assert(created.createdAt && created.updatedAt);
  const id = created._id;
  const fetched = await call('Consulta do produto criado', 'GET', '/api/products/' + id, 200);
  assert.equal(fetched.estoque, 10);
  const missing = await call('Descrição ausente com $exists:false', 'GET', '/api/products?somenteComDescricao=false&limit=50', 200);
  assert(missing.items.some((p: ProductData) => p._id === id));
  const literal = await call('Busca com colchetes literais', 'GET', '/api/products?termo=%5BTeste%5D', 200);
  assert(literal.items.some((p: ProductData) => p._id === id));
  const patched = await call('Atualização com $set e $inc', 'PATCH', '/api/products/' + id, 200, { preco: 950, descricao: 'Monitor atualizado', estoqueDelta: -2 });
  assert.equal(patched.preco, 950); assert.equal(patched.estoque, 8); assert.equal(patched.descricao, 'Monitor atualizado');
  await call('Retirada além do saldo', 'PATCH', '/api/products/' + id, 409, { estoqueDelta: -9 });
  await Promise.all([call('Retirada concorrente A', 'PATCH', '/api/products/' + id, [200, 409], { estoqueDelta: -5 }), call('Retirada concorrente B', 'PATCH', '/api/products/' + id, [200, 409], { estoqueDelta: -5 })]);
  // As duas requisições disputam o mesmo saldo: a ordem de chegada não faz parte do contrato.
  const concurrentRecords = records.filter(r => r.teste.startsWith('Retirada concorrente'));
  assert.deepEqual(concurrentRecords.map(r => r.status).sort(), [200, 409]);
  const afterConcurrency = await call('Saldo após concorrência', 'GET', '/api/products/' + id, 200);
  assert.equal(afterConcurrency.estoque, 3);
  for (const bad of [{ preco: -1 }, { preco: '10' }, { estoque: 1.5 }, { estoque: -1 }, { ativo: 'true' }, { nome: ' ' }, { tags: [{}] }, { categoriaId: 'invalido' }, { categoriaId: '000000000000000000000000' }, { $set: { preco: 1 } }]) {
    await call('POST rejeita ' + JSON.stringify(bad), 'POST', '/api/products', 400, { ...payload, ...bad });
  }
  await call('POST sem campos obrigatórios', 'POST', '/api/products', 400, {});
  await call('PATCH rejeita operadores diretos', 'PATCH', '/api/products/' + id, 400, { $inc: { estoque: 10 } });
  await call('PATCH rejeita estoque e delta juntos', 'PATCH', '/api/products/' + id, 400, { estoque: 10, estoqueDelta: 1 });
  await call('PATCH rejeita delta fracionário', 'PATCH', '/api/products/' + id, 400, { estoqueDelta: 0.5 });
  await call('ID malformado', 'GET', '/api/products/invalido', 400);
  await call('ID inexistente', 'GET', '/api/products/000000000000000000000000', 404);
  await call('PATCH inexistente', 'PATCH', '/api/products/000000000000000000000000', 404, { preco: 10 });
  await call('DELETE inexistente', 'DELETE', '/api/products/000000000000000000000000', 404);
  for (const query of ['page=0', 'page=1.5', 'limit=0', 'limit=-1', 'page=abc', 'page=1&page=2', 'ativo[$ne]=false', '$where=true', 'ativo=1', 'precoMin=500&precoMax=100', 'estoqueMax=1.5', 'termo=' + 'a'.repeat(81)]) {
    await call('Consulta inválida ' + query, 'GET', '/api/products?' + query, 400);
  }
  const removed = await call('Exclusão lógica', 'DELETE', '/api/products/' + id, 200);
  assert.equal(removed.ativo, false);
  const history = await call('Histórico preservado', 'GET', '/api/products/' + id, 200);
  assert.equal(history.ativo, false);
  const finalReport = await call('Relatório após desativação', 'GET', '/api/reports/stock-by-category', 200);
  assert.deepEqual(finalReport, report);
  mkdirSync('docs/evidencias', { recursive: true });
  writeFileSync('docs/evidencias/http.json', JSON.stringify({ executadoEm: new Date().toISOString(), baseUrl, requisicoes: records.length, aprovado: true, relatorioInicial: report, registros: records }, null, 2) + '\n');
  console.log(`${records.length} requisições HTTP verificadas. CRUD, filtros, paginação, aggregation e concorrência aprovados.`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
