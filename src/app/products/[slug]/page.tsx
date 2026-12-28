import React from 'react';
import { notFound } from 'next/navigation';
import dbConnect from '@/lib/dbConnect';
import Product, { IProduct } from '@/models/Product';
import Application, { IApplication } from '@/models/Application';
import Review, { IReview } from '@/models/Review';
import Faq, { IFaq } from '@/models/Faq';
import Category, { ICategory } from '@/models/Category';
import Settings, { ISettings } from '@/models/Settings';
import ImageCarousel from '@/components/products/ImageCarousel';
import ProductTabs from '@/components/products/ProductTabs';
import { Metadata } from 'next';
import { ChevronRight, Check, Star } from 'lucide-react';
import Link from 'next/link';
import CatalogButton from '@/components/products/CatalogButton';
import PageBanner from '@/components/ui/PageBanner';
import ProductRange from '@/components/home/ProductRange';
import { cachedFetch } from '@/lib/cache';

// Always fetch fresh — reviews and FAQs must appear immediately after admin saves
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product: IProduct | null = await cachedFetch(
    `product:meta:${slug}`,
    async () => {
      await dbConnect();
      return (await Product.findOne({ slug })
        .select('title metaTitle metaDescription shortDescription description focusKeyword category modelNumber ogTitle ogDescription images')
        .lean()) as unknown as IProduct | null;
    },
    600
  );

  if (!product) return { title: 'Not Found' };

  const title = product.metaTitle || product.title;
  const stripHtml = (html: string) => (html || '').replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
  const description = product.metaDescription || product.shortDescription?.trim() || stripHtml(product.description).substring(0, 160) || '';

  return {
    title: `${title} | LabZenix`,
    description: description,
    keywords: product.focusKeyword ? [product.focusKeyword, product.category, product.title, product.modelNumber] : [product.category, product.title, product.modelNumber],
    alternates: {
      canonical: `/products/${slug}`,
    },
    openGraph: {
      title: product.ogTitle ? `${product.ogTitle} | LabZenix` : `${title} | LabZenix`,
      description: product.ogDescription || description,
      url: `/products/${slug}`,
      images: [product.images?.[0] || '/og-image.png'],
    }
  };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const product: IProduct | null = await cachedFetch(
    `product:${slug}`,
    async () => {
      await dbConnect();
      return (await Product.findOne({ slug })
        .select('title modelNumber slug shortDescription description category usage images features featuresText specificationText specs youtubeUrl metaTitle metaDescription focusKeyword ogTitle ogDescription applications views createdAt')
        .lean()) as unknown as IProduct | null;
    },
    300
  );

  if (!product) notFound();

  // Fetch category for catalog
  const category: ICategory | null = await cachedFetch(
    `category:name:${product.category}`,
    async () => {
      await dbConnect();
      return (await Category.findOne({ name: product.category }).select('name catalogUrl').lean()) as unknown as ICategory | null;
    },
    600
  );

  // Fetch social media settings
  const settings: ISettings | null = await cachedFetch(
    `settings:global`,
    async () => {
      await dbConnect();
      return (await Settings.findOne({ configKey: 'global' }).select('social').lean()) as unknown as ISettings | null;
    },
    600
  );

  // Explicitly fetch reviews and FAQs from new collections
  await dbConnect();
  const rawReviews = await Review.find({ product: product._id }).select('author rating comment date images').lean() as IReview[];
  const rawFaqs = await Faq.find({ product: product._id }).select('question answer').lean() as IFaq[];

  // Fetch linked applications
  const linkedApplications = await Application.find({ _id: { $in: product.applications || [] } }).select('_id name slug').lean() as IApplication[];

  /* ─── JSON-LD Structured Data ───────────────────────────── */
  const reviews: { author: string; rating: number; comment: string; date?: string; images?: string[] }[] = JSON.parse(JSON.stringify(rawReviews ?? []));
  const faqs: { question: string; answer: string }[] = JSON.parse(JSON.stringify(rawFaqs ?? []));
  const averageRating = reviews.length > 0
    ? Number((reviews.reduce((sum, r) => sum + (r.rating ?? 0), 0) / reviews.length).toFixed(1))
    : 0;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://labzenix.com';
  const productUrl = `${siteUrl}/products/${product.slug}`;

  const cleanDescription = (product.metaDescription && product.metaDescription.trim().length > 0)
    ? product.metaDescription
    : (product.description ? product.description.replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim().substring(0, 500) : `${product.title} by LabZenix`);

  // Helper to extract YouTube video ID for VideoObject schema & thumbnails
  const getYouTubeId = (url?: string): string | null => {
    if (!url) return null;
    const trimmed = url.trim();
    const match = trimmed.match(/(?:youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/|live\/)([a-zA-Z0-9_-]{11})/);
    if (match && match[1]) return match[1];
    if (trimmed.length === 11 && !trimmed.includes('/') && !trimmed.includes('.')) return trimmed;
    return null;
  };

  const youtubeVideoId = getYouTubeId(product.youtubeUrl);

  // Tab 2: Specifications -> Schema.org additionalProperty
  const additionalProperty: { '@type': string; name: string; value: string }[] = [];
  if (product.specs && typeof product.specs === 'object') {
    for (const [key, val] of Object.entries(product.specs)) {
      if (val !== undefined && val !== null && String(val).trim().length > 0) {
        additionalProperty.push({
          '@type': 'PropertyValue',
          name: key.trim(),
          value: String(val).trim(),
        });
      }
    }
  }

  // Product schema — with sanitized plain-text description, specifications, and Google Merchant compliant offers
  const productSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: cleanDescription,
    sku: product.modelNumber || product.slug,
    mpn: product.modelNumber || product.slug,
    brand: {
      '@type': 'Brand',
      name: 'LabZenix',
    },
    manufacturer: {
      '@type': 'Organization',
      name: 'LabZenix Industries Pvt. Ltd.',
      url: siteUrl,
    },
    image: (product.images ?? []).map((img: string) =>
      img.startsWith('http') ? img : `${siteUrl}${img}`
    ),
    url: productUrl,
    // Google Merchant & Shopping 'Products' Tab compliance
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: '0',
      priceValidUntil: '2028-12-31',
      itemCondition: 'https://schema.org/NewCondition',
      availability: 'https://schema.org/InStock',
      url: productUrl,
      seller: {
        '@type': 'Organization',
        name: 'LabZenix Industries Pvt. Ltd.',
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 15,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
      },
    },
    ...(additionalProperty.length > 0 ? { additionalProperty } : {}),
  };

  // Tab 3: Features in Product Schema
  if (Array.isArray(product.features) && product.features.length > 0) {
    const validFeatures = product.features.map(f => String(f).trim()).filter(Boolean);
    if (validFeatures.length > 0) {
      productSchema.disambiguatingDescription = validFeatures.slice(0, 8).join('. ');
    }
  }

  // Real AggregateRating & Reviews — only added when authentic customer reviews exist
  if (reviews.length > 0) {
    const totalRating = reviews.reduce((sum, r) => sum + (r.rating ?? 0), 0);
    const avgRating = totalRating / reviews.length;
    productSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: parseFloat(avgRating.toFixed(1)),
      bestRating: 5,
      worstRating: 1,
      reviewCount: reviews.length,
    };
    productSchema.review = reviews.map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.author },
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.rating,
        bestRating: 5,
        worstRating: 1,
      },
      reviewBody: r.comment,
      ...(r.date ? { datePublished: new Date(r.date).toISOString().split('T')[0] } : {}),
    }));
  }

  // FAQPage schema — for FAQ Tab
  const faqSchema = faqs.length > 0
    ? {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.answer,
        },
      })),
    }
    : null;

  // VideoObject schema — for Video Tab
  const videoSchema = youtubeVideoId ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: `${product.title} - Operational & Demonstration Video`,
    description: cleanDescription,
    thumbnailUrl: [
      `https://img.youtube.com/vi/${youtubeVideoId}/hqdefault.jpg`,
      ...(product.images?.[0] ? [product.images[0].startsWith('http') ? product.images[0] : `${siteUrl}${product.images[0]}`] : [])
    ],
    uploadDate: product.createdAt ? new Date(product.createdAt).toISOString() : new Date().toISOString(),
    embedUrl: `https://www.youtube.com/embed/${youtubeVideoId}`,
    contentUrl: product.youtubeUrl,
  } : null;

  // Product Tabs Deep Navigation schema — for Google In-Page Sitelinks & Section Indexing
  const tabsNavigationSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${product.title} - Product Details, Specs & Features`,
    description: `Comprehensive technical details, specifications, features, demo video, customer reviews, and FAQs for ${product.title}.`,
    itemListElement: [
      {
        '@type': 'SiteNavigationElement',
        position: 1,
        name: 'Product Overview',
        url: `${productUrl}#overview`,
      },
      {
        '@type': 'SiteNavigationElement',
        position: 2,
        name: 'Technical Specifications',
        url: `${productUrl}#specs`,
      },
      {
        '@type': 'SiteNavigationElement',
        position: 3,
        name: 'Features & Capabilities',
        url: `${productUrl}#features`,
      },
      ...(youtubeVideoId ? [{
        '@type': 'SiteNavigationElement',
        position: 4,
        name: 'Operational Video',
        url: `${productUrl}#video`,
      }] : []),
      {
        '@type': 'SiteNavigationElement',
        position: 5,
        name: 'Customer Reviews',
        url: `${productUrl}#reviews`,
      },
      {
        '@type': 'SiteNavigationElement',
        position: 6,
        name: 'Frequently Asked Questions',
        url: `${productUrl}#faq`,
      },
      {
        '@type': 'SiteNavigationElement',
        position: 7,
        name: 'Request a Quote',
        url: `${productUrl}#quote`,
      },
    ],
  };

  // BreadcrumbList schema for rich search results
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: siteUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Products',
        item: `${siteUrl}/products`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.title,
        item: productUrl,
      },
    ],
  };

  return (
    <div className="bg-white">
      {/* ─── JSON-LD Structured Data ───────────────────────── */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(tabsNavigationSchema) }}
      />
      {videoSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(videoSchema) }}
        />
      )}
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}

      {/* Breadcrumb */}
      <PageBanner
        title={product.title}
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Products', href: '/products' },
          { label: product.title }
        ]}
        showBackButton={true}
      />

      {/* Product Detail Section */}
      <div className="w-full sm:w-[90%] mx-auto px-[5px] sm:px-4 py-6 sm:py-10 lg:py-16">
        {/* Card wrapper with gradient top border */}
        <div
          style={{
            borderRadius: '5px',
            background: 'white',
            boxShadow: '0 4px 24px 0 rgba(0,74,173,0.08)',
            border: '1px solid #e5e7eb',
            borderTop: '4px solid transparent',
            backgroundImage: 'linear-gradient(white, white), linear-gradient(90deg, #004aad 0%, #8b5cf6 100%)',
            backgroundOrigin: 'border-box',
            backgroundClip: 'padding-box, border-box',
          }}
          className="p-2 sm:p-8 lg:p-12"
        >
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-16">
            {/* Left Column - Image Carousel */}
            <div>
              <ImageCarousel images={product.images || []} alt={product.title} />
            </div>

            {/* Right Column - Product Info */}
            <div className="space-y-5 sm:space-y-8">
              {/* Category Badge */}
              <div>
                {linkedApplications.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-4 sm:mb-6">
                    {linkedApplications.map((app) => (
                      <Link
                        key={app._id.toString()}
                        href={`/applications?category=${app.slug}`}
                        className="text-[9px] font-bold text-gray-500 uppercase tracking-widest px-3 py-1 rounded-[5px] bg-gray-50 border border-gray-100 hover:border-primary hover:text-primary transition-all"
                      >
                        {app.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Title */}
              <div>
                <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-secondary uppercase tracking-tight leading-snug break-words mb-2">
                  {product.title}
                </h1>
              </div>

              {/* Product Short Description (falls back to clean excerpt of Overview) */}
              {(product.shortDescription?.trim() || product.description) && (
                <div className="py-1">
                  <p className="text-gray-600 leading-relaxed font-medium text-sm sm:text-base">
                    {(() => {
                      if (product.shortDescription && product.shortDescription.trim().length > 0) {
                        return product.shortDescription.trim();
                      }
                      const stripHtml = (html: string) =>
                        (html || '').replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
                      const plainDesc = stripHtml(product.description);
                      if (plainDesc.length <= 200) return plainDesc;
                      const sentenceEnd = plainDesc.slice(180, 320).search(/[.!?](?:\s|$)/);
                      if (sentenceEnd !== -1) {
                        return plainDesc.slice(0, 180 + sentenceEnd + 1);
                      }
                      const truncated = plainDesc.slice(0, 220);
                      const lastSpace = truncated.lastIndexOf(' ');
                      return (lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated).replace(/[,;:\s]+$/, '');
                    })()}
                  </p>
                </div>
              )}

              {/* Key Information Grid */}
              <div className="space-y-3 py-4 sm:py-6 border-y border-gray-100">
                {reviews.length > 0 && (
                  <a
                    href="#reviews"
                    className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-[5px] bg-amber-50/80 border border-amber-200/70 hover:border-amber-400 hover:bg-amber-50 hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200 group"
                  >
                    <span className="text-xs font-semibold text-gray-600">Rating :</span>
                    <span className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 transition-transform duration-200 group-hover:scale-105 ${star <= Math.round(averageRating)
                            ? 'fill-amber-400 text-amber-400'
                            : 'fill-gray-200 text-gray-200'
                            }`}
                        />
                      ))}
                    </span>
                    <span className="text-xs font-bold text-secondary">
                      {averageRating} of 5
                    </span>
                  </a>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[5px] bg-slate-50/90 border border-slate-200/80 hover:border-primary/40 hover:bg-blue-50/40 hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200 group">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-white shrink-0 transition-transform duration-200 group-hover:scale-110">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                    <span className="text-xs sm:text-sm text-gray-600 min-w-0 break-words">
                      Shipping Area:{' '}
                      <span className="font-bold text-secondary">All over the world</span>
                    </span>
                  </div>

                  {product.modelNumber && (
                    <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[5px] bg-slate-50/90 border border-slate-200/80 hover:border-primary/40 hover:bg-blue-50/40 hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200 group">
                      <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-white shrink-0 transition-transform duration-200 group-hover:scale-110">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                      <span className="text-xs sm:text-sm text-gray-600 min-w-0 break-words">
                        Model:{' '}
                        <span className="font-bold text-secondary">{product.modelNumber}</span>
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[5px] bg-slate-50/90 border border-slate-200/80 hover:border-primary/40 hover:bg-blue-50/40 hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200 group">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-white shrink-0 transition-transform duration-200 group-hover:scale-110">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                    <span className="text-xs sm:text-sm text-gray-600 min-w-0 break-words">
                      Brand:{' '}
                      <span className="font-bold text-secondary">LabZenix</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[5px] bg-slate-50/90 border border-slate-200/80 hover:border-emerald-400/50 hover:bg-emerald-50/40 hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200 group">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-white shrink-0 transition-transform duration-200 group-hover:scale-110">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                    <span className="text-xs sm:text-sm text-gray-600 min-w-0 break-words">
                      Availability:{' '}
                      <span className="font-bold text-emerald-600">In Stock</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Social Media Links */}
              {settings && settings.social && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 px-4 py-3 bordered rounded-[5px] bg-slate-50/90">
                  <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] shrink-0">Follow our updates:</p>
                  <div className="flex items-center flex-wrap gap-3">
                    {[
                      {
                        key: 'facebook',
                        icon: (props: React.SVGProps<SVGSVGElement>) => (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
                            <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                          </svg>
                        ),
                        colors: 'bg-[#1877F2]/10 text-[#1877F2] hover:bg-[#1877F2] hover:text-white'
                      },
                      {
                        key: 'linkedin',
                        icon: (props: React.SVGProps<SVGSVGElement>) => (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
                            <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect width="4" height="12" x="2" y="9" /><circle cx="4" cy="4" r="2" />
                          </svg>
                        ),
                        colors: 'bg-[#0A66C2]/10 text-[#0A66C2] hover:bg-[#0A66C2] hover:text-white'
                      },
                      {
                        key: 'instagram',
                        icon: (props: React.SVGProps<SVGSVGElement>) => (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
                            <rect width="20" height="20" x="2" y="2" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                          </svg>
                        ),
                        colors: 'bg-[#E1306C]/10 text-[#E1306C] hover:bg-[#E1306C] hover:text-white'
                      },
                      {
                        key: 'twitter',
                        icon: (props: React.SVGProps<SVGSVGElement>) => (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
                            <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
                          </svg>
                        ),
                        colors: 'bg-[#1DA1F2]/10 text-[#1DA1F2] hover:bg-[#1DA1F2] hover:text-white'
                      }
                    ].map((social) => {
                      if (!settings) return null;
                      const url = (settings.social as any)[social.key];
                      if (!url) return null;
                      const Icon = social.icon;
                      return (
                        <a
                          key={social.key}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full transition-colors duration-200 ${social.colors}`}
                          title={social.key.charAt(0).toUpperCase() + social.key.slice(1)}
                        >
                          <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <Link href="/contact" className="flex items-center justify-center px-6 py-3.5 sm:px-8 sm:py-4 rounded-[5px] bg-primary text-white font-black uppercase tracking-widest text-xs sm:text-sm hover:bg-secondary transition-all shadow-lg active:scale-95 flex-1 text-center">
                  Contact Now
                </Link>
                {category && category.catalogUrl && (
                  <CatalogButton
                    productName={product.title}
                    productId={product._id.toString()}
                    catalogUrl={category.catalogUrl}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Tabs Section */}
      <ProductTabs
        product={{
          _id: product._id.toString(),
          slug: product.slug,
          title: product.title,
          description: product.description,
          specificationText: product.specificationText,
          specs: product.specs,
          features: product.features,
          featuresText: product.featuresText,
          youtubeUrl: product.youtubeUrl,
          reviews: reviews,
          faqs: faqs,
        }}
      />

      {/* Related Products */}
      {product.category && (
        <div className="w-full sm:w-[90%] mx-auto px-[5px] sm:px-4 py-10 sm:py-16 border-t border-gray-200">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-black text-secondary uppercase tracking-tighter">Related Products</h2>
            <Link href={category?.slug ? `/category/${category.slug}` : `/products?category=${encodeURIComponent(product.category)}`} className="flex items-center text-primary hover:text-secondary transition-colors font-bold uppercase text-sm">
              View All <ChevronRight className="w-4 h-4 ml-2" />
            </Link>
          </div>
          <p className="text-gray-500">Browse more products in the {product.category} category.</p>
        </div>
      )}

      {/* Product Range Showcase */}
      <div className="border-t border-gray-100">
        <ProductRange />
      </div>
    </div>
  );
}
