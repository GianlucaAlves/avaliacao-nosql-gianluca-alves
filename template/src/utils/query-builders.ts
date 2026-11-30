import { FilterQuery, Types } from 'mongoose';
import { HttpError } from './http-error';

export function buildProductFilter(query: Record<string, unknown>): FilterQuery<unknown> {
  const allowed = ['page', 'limit', 'ativo', 'precoMin', 'precoMax', 'estoqueMax', 'termo', 'modo', 'somenteComDescricao', 'categoriaId'];
  for (const [key, value] of Object.entries(query)) {
    if (!allowed.includes(key) || typeof value !== 'string') throw new HttpError(400, 'Parâmetro de consulta inválido.');
  }
  const boolean = (value: unknown, name: string) => {
    if (value !== 'true' && value !== 'false') throw new HttpError(400, `${name} deve ser true ou false.`);
    return value === 'true';
  };
  const number = (value: unknown, name: string) => {
    if (typeof value !== 'string' || !/^\d+(\.\d+)?$/.test(value) || !Number.isFinite(Number(value)) || Number(value) > Number.MAX_SAFE_INTEGER) {
      throw new HttpError(400, `${name} deve ser um número não negativo.`);
    }
    return Number(value);
  };
  const logical: FilterQuery<unknown>[] = [];
  if (query.ativo !== undefined) logical.push({ ativo: boolean(query.ativo, 'ativo') });
  const price: Record<string, number> = {};
  if (query.precoMin !== undefined) price.$gte = number(query.precoMin, 'precoMin');
  if (query.precoMax !== undefined) price.$lte = number(query.precoMax, 'precoMax');
  if (price.$gte !== undefined && price.$lte !== undefined && price.$gte > price.$lte) throw new HttpError(400, 'Intervalo de preço inválido.');
  if (Object.keys(price).length) logical.push({ preco: price });
  if (query.modo !== undefined && query.modo !== 'ou' && query.modo !== 'e') throw new HttpError(400, 'modo deve ser e ou ou.');
  const conditions: FilterQuery<unknown>[] = [];
  if (logical.length) conditions.push(query.modo === 'ou' ? { $or: logical } : { $and: logical });
  if (query.estoqueMax !== undefined) {
    const stock = number(query.estoqueMax, 'estoqueMax');
    if (!Number.isSafeInteger(stock)) throw new HttpError(400, 'estoqueMax deve ser inteiro.');
    conditions.push({ estoque: { $lte: stock } });
  }
  if (query.termo !== undefined) {
    const term = (query.termo as string).trim();
    if (!term || term.length > 80) throw new HttpError(400, 'termo deve ter entre 1 e 80 caracteres.');
    conditions.push({ nome: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } });
  }
  if (query.somenteComDescricao !== undefined) conditions.push({ descricao: { $exists: boolean(query.somenteComDescricao, 'somenteComDescricao') } });
  if (query.categoriaId !== undefined) {
    if (!/^[a-f\d]{24}$/i.test(query.categoriaId as string)) throw new HttpError(400, 'categoriaId inválido.');
    conditions.push({ categoriaId: new Types.ObjectId(query.categoriaId as string) });
  }
  return conditions.length ? { $and: conditions } : {};
}
