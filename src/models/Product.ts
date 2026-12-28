import mongoose, { Document } from 'mongoose';

export interface IProduct extends Document {
  _id: mongoose.Types.ObjectId;
  title: string;
  modelNumber: string;
  slug: string;
  shortDescription?: string;
  description: string;
  category: string;
  usage: 'Laboratory' | 'Production' | 'R&D';
  images: string[];
  features: string[];
  featuresText: string;
  specificationText: string;
  specs: Record<string, any>;
  youtubeUrl: string;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  ogTitle: string;
  ogDescription: string;
  author: mongoose.Types.ObjectId;
  applications: mongoose.Types.ObjectId[];
  views: number;
  createdAt: Date;
}

const ProductSchema = new mongoose.Schema<IProduct>({
  title:       { type: String, required: [true, 'Product title is required'],   trim: true },
  modelNumber: { type: String, required: [true, 'Model number is required'],    trim: true },
  slug:             { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  shortDescription: { type: String, default: '', trim: true, maxlength: [260, 'Short description should be 260 characters or fewer'] },
  description:      { type: String, required: [true, 'Description is required'],    trim: true },
  category:    { type: String, required: [true, 'Category is required'],        trim: true, index: true },
  usage: {
    type: String,
    required: [true, 'Usage type is required'],
    enum: ['Laboratory', 'Production', 'R&D'],
    index: true
  },
  images:            { type: [String], default: [] },
  features:          { type: [String], default: [] },
  featuresText:      { type: String,   default: '',  trim: true },
  specificationText: { type: String,   default: '',  trim: true },
  specs:             { type: mongoose.Schema.Types.Mixed, default: {} },
  youtubeUrl:        { type: String,   default: '',  trim: true },
  views:             { type: Number,   default: 0,   index: true },

  metaTitle: {
    type: String,
    required: [true, 'SEO title is required'],
    trim: true,
    maxlength: [70, 'SEO title should be 70 characters or fewer'],
  },
  metaDescription: {
    type: String,
    required: [true, 'SEO description is required'],
    trim: true,
    maxlength: [165, 'SEO description should be 165 characters or fewer'],
  },
  focusKeyword: { type: String, default: '', trim: true },
  ogTitle: { type: String, default: '', trim: true },
  ogDescription: { type: String, default: '', trim: true },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  applications: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Application',
    index: true
  }],
  createdAt: { type: Date, default: Date.now, index: true },
});

// ─── ESR Rule Compound Indexes ────────────────────────────────────────────────
// Rule: Equality (category, usage) -> Sort (createdAt, views) -> Range
ProductSchema.index({ category: 1, usage: 1, createdAt: -1 });  // E: category, E: usage, S: createdAt
ProductSchema.index({ category: 1, views: -1 });              // E: category, S: views
ProductSchema.index({ views: -1, createdAt: 1 });              // S: views, S: createdAt (Hot Selling)
ProductSchema.index({ createdAt: -1 });                      // S: createdAt

// Full-text search index — used by $text queries on the catalog
ProductSchema.index(
  { title: 'text', modelNumber: 'text', description: 'text', featuresText: 'text', category: 'text' },
  {
    weights: { title: 10, modelNumber: 8, description: 5, featuresText: 3, category: 2 },
    name: 'ProductTextIndex'
  }
);

export default mongoose.models.Product || mongoose.model<IProduct>('Product', ProductSchema);