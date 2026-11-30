import { Types } from 'mongoose';
import { Product } from '../models/product.model';
import { Category } from '../models/category.model';
import { HttpError } from '../utils/http-error';
import { parsePagination } from '../utils/pagination';
import { buildProductFilter } from '../utils/query-builders';
export { buildProductFilter } from '../utils/query-builders';

function validateId(id: unknown) {
  if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id)) throw new HttpError(400, 'ID inválido.');
  return new Types.ObjectId(id);
}

async function validateBody(data: Record<string, unknown>, update = false) {
  if (!data || Array.isArray(data) || typeof data !== 'object') throw new HttpError(400, 'Envie um objeto JSON.');
  const allowed = ['nome', 'descricao', 'preco', 'estoque', 'ativo', 'categoriaId', 'tags', ...(update ? ['estoqueDelta'] : [])];
  if (!Object.keys(data).length || Object.keys(data).some(key => !allowed.includes(key))) throw new HttpError(400, 'Campos não permitidos ou corpo vazio.');
  if (!update && ['nome', 'preco', 'estoque', 'categoriaId'].some(key => data[key] === undefined)) throw new HttpError(400, 'Informe nome, preco, estoque e categoriaId.');
  for (const [key, value] of Object.entries(data)) {
    if (['nome', 'descricao'].includes(key)) {
      const min = key === 'nome' ? 2 : 0;
      const max = key === 'nome' ? 100 : 500;
      if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) throw new HttpError(400, `${key} possui tamanho ou tipo inválido.`);
    }
    if (key === 'preco' && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER)) throw new HttpError(400, 'preco deve ser um número não negativo.');
    if (['estoque', 'estoqueDelta'].includes(key) && (typeof value !== 'number' || !Number.isSafeInteger(value) || (key === 'estoque' && value < 0))) throw new HttpError(400, `${key} deve ser inteiro válido.`);
    if (key === 'ativo' && typeof value !== 'boolean') throw new HttpError(400, 'ativo deve ser booleano.');
    if (key === 'tags' && (!Array.isArray(value) || value.length > 20 || value.some(tag => typeof tag !== 'string' || !tag.trim() || tag.trim().length > 50))) throw new HttpError(400, 'tags deve conter até 20 textos de 1 a 50 caracteres.');
  }
  if (data.estoque !== undefined && data.estoqueDelta !== undefined) throw new HttpError(400, 'Informe estoque ou estoqueDelta, não ambos.');
  if (data.categoriaId !== undefined && !(await Category.exists({ _id: validateId(data.categoriaId) }))) throw new HttpError(400, 'Categoria não encontrada.');
}

export async function createProduct(data: Record<string, unknown>) {
  await validateBody(data);
  return Product.create(data);
}

export async function getProductById(id: string) {
  validateId(id);
  const product = await Product.findById(id);
  if (!product) throw new HttpError(404, 'Produto não encontrado.');
  return product;
}

export async function updateProduct(id: string, data: Record<string, unknown>) {
  const filter: { _id: Types.ObjectId; estoque?: Record<string, number> } = { _id: validateId(id) };
  await validateBody(data, true);
  const { estoqueDelta, ...fields } = data;
  const operators: { $set?: typeof fields; $inc?: { estoque: number } } = {};
  if (Object.keys(fields).length) operators.$set = fields;
  if (typeof estoqueDelta === 'number') {
    operators.$inc = { estoque: estoqueDelta };
    // A condição é verificada na mesma escrita: retiradas concorrentes não geram estoque negativo.
    filter.estoque = { $gte: Math.max(0, -estoqueDelta), $lte: Math.min(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - estoqueDelta) };
  }
  const product = await Product.findOneAndUpdate(filter, operators, { new: true, runValidators: true });
  if (!product) {
    if (!(await Product.exists({ _id: filter._id }))) throw new HttpError(404, 'Produto não encontrado.');
    throw new HttpError(409, 'A alteração ultrapassa os limites do estoque.');
  }
  return product;
}

export async function deleteProduct(id: string) {
  validateId(id);
  const product = await Product.findByIdAndUpdate(id, { $set: { ativo: false } }, { new: true, runValidators: true });
  if (!product) throw new HttpError(404, 'Produto não encontrado.');
  return product;
}

export async function listProducts(query: Record<string, unknown>) {
  const filter = buildProductFilter(query);
  const { page, limit, skip } = parsePagination(query.page, query.limit);
  const [items, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}

export async function stockByCategory() {
  return Product.aggregate([
    { $match: { ativo: true } },
    { $group: {
      _id: '$categoriaId', quantidadeProdutos: { $sum: 1 }, totalUnidades: { $sum: '$estoque' },
      valorTotal: { $sum: { $multiply: [{ $toDecimal: '$preco' }, '$estoque'] } },
    } },
    { $lookup: { from: Category.collection.name, localField: '_id', foreignField: '_id', as: 'categoria' } },
    { $unwind: '$categoria' },
    { $project: { _id: 0, categoriaId: '$_id', categoria: '$categoria.nome', quantidadeProdutos: 1, totalUnidades: 1, valorTotal: { $toDouble: { $round: ['$valorTotal', 2] } } } },
    { $sort: { valorTotal: -1, categoria: 1, categoriaId: 1 } },
  ]);
}
