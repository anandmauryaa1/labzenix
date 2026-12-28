import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';
import Review from '@/models/Review';
import Faq from '@/models/Faq';
import User from '@/models/User';
import { handleProductionError } from '@/lib/errorHandler';
import { getAuthUser, hasPermission } from '@/lib/auth';
import { invalidateProductCaches } from '@/lib/cacheRevalidation';
import { cachedFetch } from '@/lib/cache';
import { z } from 'zod';
import { logger } from '@/lib/logger';

const productSchema = z.object({
  title: z.string().min(1, 'Title is required').trim(),
  modelNumber: z.string().min(1, 'Model number is required').trim(),
  slug: z.string().min(1, 'Slug is required').trim(),
  shortDescription: z.string().trim().min(1, 'Product description is required').max(260, 'Short description should be 260 characters or fewer'),
  description: z.string().min(1, 'Overview is required').trim(),
  category: z.string().min(1, 'Category is required').trim(),
  usage: z.string().optional(),
  images: z.array(z.string()).optional(),
  features: z.array(z.string()).optional(),
  featuresText: z.string().optional(),
  specificationText: z.string().optional(),
  specs: z.record(z.string(), z.any()).optional(),
  youtubeUrl: z.string().optional(),
  metaTitle: z.string().min(1, 'Meta title is required').trim(),
  metaDescription: z.string().min(1, 'Meta description is required').trim(),
  applications: z.array(z.string()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await dbConnect();
    const { searchParams } = new URL(req.url);
    const applicationSlug = searchParams.get('application');
    const categoryParam = searchParams.get('category');
    const fieldsParam = searchParams.get('fields');
    
    const cacheKey = `api:products:v2:${applicationSlug || 'all'}:${categoryParam || 'all'}:${fieldsParam || 'full'}`;

    const products = await cachedFetch(
      cacheKey,
      async () => {
        await dbConnect();
        let query: Record<string, any> = {};
        
        if (applicationSlug) {
          const Application = (await import('@/models/Application')).default;
          const app = await Application.findOne({ slug: applicationSlug }).select('_id').lean();
          if (app) {
            query.applications = app._id;
          }
        }

        if (categoryParam) {
          const decodedCat = decodeURIComponent(categoryParam).trim();
          const escaped = decodedCat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const regexPattern = escaped
            .replace(/\\&/g, '(\\&|and)')
            .replace(/[-\s]+/g, '[-\\s]+');
          query.category = { $regex: new RegExp(`^${regexPattern}$`, 'i') };
        }

        let selectFields = '_id title modelNumber slug shortDescription description category usage images features specs createdAt';
        let shouldPopulate = true;

        if (fieldsParam === 'card') {
          selectFields = '_id title modelNumber slug category images shortDescription description createdAt';
          shouldPopulate = false;
        }

        let queryBuilder = Product.find(query)
          .sort({ createdAt: 1, _id: 1 })
          .select(selectFields)
          .lean();

        if (shouldPopulate) {
          queryBuilder = queryBuilder.populate({ path: 'author', model: User, select: 'name' });
        }

        return queryBuilder;
      },
      120 // 2 min cache
    );
    
    return NextResponse.json(JSON.parse(JSON.stringify(products)), {
      headers: {
        'Cache-Control': 'public, max-age=120, s-maxage=600, stale-while-revalidate=1200'
      }
    });
  } catch (error) {
    return handleProductionError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });

    const canEditProducts = await hasPermission(req, 'products');
    if (!canEditProducts) return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });

    await dbConnect();
    const rawBody = await req.json();
    
    const result = productSchema.safeParse(rawBody);
    if (!result.success) {
      return NextResponse.json({ error: 'Validation failed', details: result.error.format() }, { status: 400 });
    }

    const body = result.data;
    const { reviews, faqs } = rawBody;
    
    let authorId = user.id;
    
    // Handle legacy dummy dev sessions
    if (authorId === 'dummy-id') {
      const firstAdmin = await User.findOne({ role: 'admin' });
      if (firstAdmin) {
        authorId = firstAdmin._id;
      } else {
        return NextResponse.json({ error: 'System configuration error: No admin found.' }, { status: 500 });
      }
    }
    
    const product = await Product.create({
      ...body,
      author: authorId
    });

    // Save reviews and FAQs referencing the newly created product
    if (Array.isArray(reviews) && reviews.length > 0) {
      const reviewsToInsert = reviews.map(({ _id, ...r }: any) => ({ ...r, product: product._id }));
      await Review.insertMany(reviewsToInsert);
    }
    
    if (Array.isArray(faqs) && faqs.length > 0) {
      const faqsToInsert = faqs.map(({ _id, ...f }: any) => ({ ...f, product: product._id }));
      await Faq.insertMany(faqsToInsert);
    }

    const productJson = product.toJSON();
    productJson.reviews = Array.isArray(reviews) ? reviews : [];
    productJson.faqs = Array.isArray(faqs) ? faqs : [];
    
    // Revalidate cached pages
    await invalidateProductCaches(product.slug);
    
    logger.info('Product created successfully', { productId: product._id, slug: product.slug, user: user.username });
    return NextResponse.json(JSON.parse(JSON.stringify(productJson)), { status: 201 });
  } catch (error: any) {
    return handleProductionError(error);
  }
}