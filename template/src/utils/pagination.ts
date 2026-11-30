import { HttpError } from './http-error';

export function parsePagination(page: unknown = '1', limit: unknown = '10') {
  const integer = (value: unknown, name: string) => {
    if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1) {
      throw new HttpError(400, `${name} deve ser um inteiro positivo.`);
    }
    return Number(value);
  };
  const currentPage = integer(page, 'page');
  const pageSize = Math.min(integer(limit, 'limit'), 50);
  const skip = (currentPage - 1) * pageSize;
  if (!Number.isSafeInteger(skip)) throw new HttpError(400, 'page excede o intervalo permitido.');
  return { page: currentPage, limit: pageSize, skip };
}
