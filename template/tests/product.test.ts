import { describe, expect, it } from 'vitest';
import { parsePagination } from '../src/utils/pagination';
import { buildProductFilter } from '../src/utils/query-builders';
import { Product } from '../src/models/product.model';

describe('Limites e filtros', () => {
  it('aplica os padrões, limita a 50 e calcula skip', () => {
    expect(parsePagination()).toEqual({ page: 1, limit: 10, skip: 0 });
    expect(parsePagination('2', '100')).toEqual({ page: 2, limit: 50, skip: 50 });
  });
  it.each(['0', '-1', '1.5', 'abc', '', '9007199254740992'])('rejeita página %s', page => {
    expect(() => parsePagination(page)).toThrow();
  });
  it('rejeita paginação repetida e parâmetros com operadores', () => {
    expect(() => parsePagination(['1', '2'])).toThrow();
    expect(() => buildProductFilter({ ativo: { $ne: false } })).toThrow();
    expect(() => buildProductFilter({ $where: 'true' })).toThrow();
  });
  it('combina ativo e preço com OR sem ampliar os demais filtros', () => {
    expect(buildProductFilter({ ativo: 'true', precoMin: '100', modo: 'ou', estoqueMax: '5' })).toEqual({ $and: [{ $or: [{ ativo: true }, { preco: { $gte: 100 } }] }, { estoque: { $lte: 5 } }] });
  });
  it('escapa regex e implementa ausência de descrição', () => {
    expect(buildProductFilter({ termo: '.*[usb]', somenteComDescricao: 'false' })).toEqual({ $and: [{ nome: { $regex: '\\.\\*\\[usb\\]', $options: 'i' } }, { descricao: { $exists: false } }] });
  });
  it('recusa intervalo invertido, booleano inválido e regex longa', () => {
    for (const query of [{ precoMin: '2', precoMax: '1' }, { ativo: '1' }, { termo: 'a'.repeat(81) }]) expect(() => buildProductFilter(query)).toThrow();
  });
});

describe('Validação do documento', () => {
  it.each([{ preco: -1 }, { estoque: -1 }, { estoque: 1.5 }, { nome: ' ' }, { estoque: undefined }])('recusa documento inválido: %j', values => {
    const product = new Product({ nome: 'Monitor', preco: 100, estoque: 2, categoriaId: '012345678901234567890123', ...values });
    expect(product.validateSync()).toBeDefined();
  });
});
