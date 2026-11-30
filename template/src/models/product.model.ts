import { Schema, model } from 'mongoose';

// A referência para Category demonstra o relacionamento referencing.
const productSchema = new Schema(
  {
    nome: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    descricao: { type: String, trim: true, maxlength: 500 },
    preco: { type: Number, required: true, min: 0, max: Number.MAX_SAFE_INTEGER, validate: Number.isFinite },
    estoque: { type: Number, required: true, min: 0, max: Number.MAX_SAFE_INTEGER, validate: Number.isSafeInteger },
    ativo: { type: Boolean, default: true },
    categoriaId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    tags: [{ type: String, trim: true }],
  },
  { timestamps: true },
);

productSchema.index({ categoriaId: 1, ativo: 1, createdAt: -1, _id: -1 });
export const Product = model('Product', productSchema);
