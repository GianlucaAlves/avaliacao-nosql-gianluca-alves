import { ErrorRequestHandler } from 'express';
import { HttpError } from '../utils/http-error';
import { Error as MongooseError } from 'mongoose';

// Não envia stack trace, URI, credenciais ou detalhes internos ao consumidor da API.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  void _next;
  const invalid = err instanceof MongooseError.ValidationError || err instanceof MongooseError.CastError;
  const malformed = err instanceof SyntaxError && 'status' in err && err.status === 400;
  const tooLarge = err && err.type === 'entity.too.large';
  const status = err instanceof HttpError ? err.statusCode : invalid || malformed ? 400 : tooLarge ? 413 : 500;
  const message = err instanceof HttpError ? err.message : invalid || malformed ? 'Dados inválidos na requisição.' : tooLarge ? 'Corpo da requisição excede 50 KB.' : 'Erro interno do servidor.';
  if (status === 500) console.error('Falha interna ao processar requisição.');
  res.status(status).json({ erro: message });
};
