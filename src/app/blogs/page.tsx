import dbConnect from '@/lib/dbConnect';
import Blog from '@/models/Blog';
import { Calendar, User, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { getPageMetadata } from '@/lib/seo';
import FadeIn from '@/components/ui/FadeIn';
import PageBanner from '@/components/ui/PageBanner';
import BlogNewsletter from '@/components/blogs/BlogNewsletter';

export async function generateMetadata() {
  return await getPageMetadata('blogs');
}

export const dynamic = 'force-dynamic';

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const searchParamsObj = await searchParams;
  const currentPage = parseInt(searchParamsObj.page || '1');
  const limit = 12;
  const skip = (currentPage - 1) * limit;

  let totalBlogs = 0;
  let totalPages = 1;
  let blogs: any[] = [];

  try {
    await dbConnect();
    totalBlogs = await Blog.countDocuments({ status: { $ne: 'draft' } });
    totalPages = Math.ceil(totalBlogs / limit);
    blogs = await Blog.find({ status: { $ne: 'draft' } })
      .populate('author', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
  } catch {
    // DB unavailable — render empty state
  }

  return (
    <div className="bg-white overflow-hidden">
      <PageBanner
        title="Our Blogs"
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Blogs' }
        ]}
      />
      {/* Blog Hero */}
      {/* <section className="bg-gray-50 py-24 border-b border-gray-100 flex justify-center">
        <div className="max-w-7xl auto px-4 sm:px-6 lg:px-8 text-center">
          <FadeIn direction="up">
            <span className="text-primary font-black tracking-[0.3em] uppercase text-[10px] mb-4 block">
              Our Blogs
            </span>
            <h1 className="text-4xl md:text-7xl font-black text-secondary mb-6 uppercase tracking-tighter leading-none">
              Our <span className="text-primary">Blogs</span>
            </h1>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed font-medium">
              Stay updated with the latest industry standards, maintenance tips, and technological breakthroughs in laboratory testing.
            </p>
          </FadeIn>
        </div>
      </section> */}

      {/* Blog Feed */}
      <section className="py-8 sm:py-14 md:py-20 px-[5px] sm:px-4 bg-white relative">
        <div className="absolute top-0 left-0 w-64 h-64 bg-primary/5 rounded-full -ml-32 -mt-32 blur-3xl opacity-50" />
        <div className="w-full sm:w-[90%] mx-auto px-[5px] sm:px-4 relative z-10">
          {blogs.length === 0 ? (
            <div className="text-center py-20 sm:py-32">
              <p className="text-gray-400 font-bold uppercase tracking-widest text-xs sm:text-sm">The Knowledge Center is currently being updated.</p>
            </div>
          ) : (() => {
            const getExcerpt = (blog: any, maxLen: number) => {
              const raw = (blog.content || '')
                .replace(/<[^>]*>?/gm, ' ')
                .replace(/&amp;/g, '&')
                .replace(/&nbsp;/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
              const source = blog.metaDescription && maxLen <= 160 ? blog.metaDescription : raw || blog.metaDescription || '';
              if (source.length <= maxLen) return source;
              const sliced = source.slice(0, maxLen);
              const lastSpace = sliced.lastIndexOf(' ');
              return `${(lastSpace > 0 ? sliced.slice(0, lastSpace) : sliced).replace(/[,;:\s]+$/, '')}...`;
            };

            const featuredBlog = currentPage === 1 ? blogs[0] : null;
            const remainingBlogs = currentPage === 1 ? blogs.slice(1) : blogs;

            return (
              <div className="space-y-8 sm:space-y-10">
                {/* Featured First Blog — Expanded with more excerpt */}
                {featuredBlog && (
                  <FadeIn direction="up" delay={0.05}>
                    <Link href={`/blogs/${featuredBlog.slug}`} className="group block">
                      <article className="grid grid-cols-1 lg:grid-cols-12 bg-white rounded-[5px] border border-slate-200/80 border-t-[3px] border-t-primary shadow-[0_12px_36px_rgba(0,74,173,0.09)] hover:shadow-[0_18px_44px_rgba(0,74,173,0.14)] hover:-translate-y-1 transition-all duration-300 overflow-hidden">
                        <div className="lg:col-span-6 relative aspect-[16/10] lg:aspect-auto lg:min-h-[340px] bg-slate-50 overflow-hidden">
                          <span className="absolute top-3.5 left-3.5 z-20 inline-flex items-center px-2.5 py-1 rounded-[5px] bg-primary text-white text-[10px] font-black uppercase tracking-widest shadow-sm">
                            Latest
                          </span>
                          <Image
                            src={featuredBlog.image || 'https://images.unsplash.com/photo-1579154341098-e4e158cc7f55?auto=format&fit=crop&q=80&w=800'}
                            alt={featuredBlog.title}
                            fill
                            className="object-contain p-4 transition-transform duration-500 ease-out group-hover:scale-105"
                            priority
                          />
                        </div>

                        <div className="lg:col-span-6 p-5 sm:p-8 lg:p-10 flex flex-col justify-center">
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400 font-bold uppercase tracking-wider mb-3 pb-3 border-b border-slate-100">
                            {featuredBlog.category && (
                              <span className="px-2 py-0.5 rounded-[5px] bg-primary/10 text-primary font-extrabold tracking-wider">
                                {featuredBlog.category}
                              </span>
                            )}
                            <span className="flex items-center">
                              <Calendar className="w-3.5 h-3.5 mr-1.5 text-primary" />
                              {new Date(featuredBlog.createdAt).toLocaleDateString()}
                            </span>
                            <span className="flex items-center">
                              <User className="w-3.5 h-3.5 mr-1.5 text-primary" />
                              {featuredBlog.author?.name || 'Editorial Team'}
                            </span>
                          </div>

                          <h2 className="text-xl sm:text-2xl lg:text-[28px] font-black text-secondary leading-snug tracking-tight mb-3 group-hover:text-primary transition-colors">
                            {featuredBlog.title}
                          </h2>

                          <p className="text-sm sm:text-[15px] text-slate-600 leading-[1.75] mb-6 line-clamp-5">
                            {getExcerpt(featuredBlog, 340)}
                          </p>

                          <div>
                            <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[5px] bg-primary group-hover:bg-secondary text-white font-bold uppercase text-xs tracking-wider transition-colors duration-200 shadow-sm">
                              Read Full Story
                              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                            </span>
                          </div>
                        </div>
                      </article>
                    </Link>
                  </FadeIn>
                )}

                {/* Remaining Blogs — Compact 3-Column Grid */}
                {remainingBlogs.length > 0 && (
                  <FadeIn stagger direction="none">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                      {remainingBlogs.map((blog: any) => (
                        <FadeIn key={blog._id} direction="up" delay={0.08}>
                          <Link href={`/blogs/${blog.slug}`} className="group block h-full">
                            <article className="bg-white rounded-[5px] border border-slate-200/80 flex flex-col overflow-hidden h-full cursor-pointer shadow-sm hover:border-primary/35 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                              <div className="block overflow-hidden relative aspect-[16/9] bg-slate-50">
                                <Image
                                  src={blog.image || 'https://images.unsplash.com/photo-1579154341098-e4e158cc7f55?auto=format&fit=crop&q=80&w=800'}
                                  alt={blog.title}
                                  fill
                                  className="object-contain p-2.5 transition-transform duration-500 ease-out group-hover:scale-105"
                                />
                              </div>

                              <div className="p-3.5 sm:p-4 flex flex-col flex-grow">
                                <div className="flex items-center space-x-3 text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2 border-b border-slate-50 pb-2">
                                  <span className="flex items-center">
                                    <Calendar className="w-3 h-3 mr-1 text-primary" />
                                    {new Date(blog.createdAt).toLocaleDateString()}
                                  </span>
                                  <span className="flex items-center truncate">
                                    <User className="w-3 h-3 mr-1 text-primary shrink-0" />
                                    {blog.author?.name || 'Editorial Team'}
                                  </span>
                                </div>

                                <h2 className="text-sm sm:text-[15px] font-bold text-secondary mb-1.5 leading-snug tracking-tight line-clamp-2 group-hover:text-primary transition-colors">
                                  {blog.title}
                                </h2>

                                <p className="text-xs text-slate-600 leading-relaxed mb-3 flex-grow line-clamp-2">
                                  {getExcerpt(blog, 120)}
                                </p>

                                <span className="inline-flex items-center text-primary group-hover:text-secondary font-bold uppercase text-[10px] tracking-wider mt-auto transition-colors">
                                  Read Story
                                  <ArrowRight className="w-3 h-3 ml-1 transition-transform duration-200 group-hover:translate-x-1" />
                                </span>
                              </div>
                            </article>
                          </Link>
                        </FadeIn>
                      ))}
                    </div>
                  </FadeIn>
                )}
              </div>
            );
          })()}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-12 sm:mt-16 md:mt-20 flex justify-center space-x-2 sm:space-x-3 items-center">
              <Link
                href={`/blogs?page=${Math.max(1, currentPage - 1)}`}
                className={`w-10 h-10 sm:w-12 sm:h-12 border border-gray-100 flex items-center justify-center transition-all ${currentPage === 1 ? 'opacity-20 cursor-not-allowed pointer-events-none' : 'hover:bg-secondary hover:text-white hover:border-secondary'}`}
              >
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </Link>

              <div className="flex space-x-3">
                {Array.from({ length: totalPages }).map((_, i) => {
                  const pageNum = i + 1;
                  const isActive = pageNum === currentPage;
                  return (
                    <Link
                      key={pageNum}
                      href={`/blogs?page=${pageNum}`}
                      className={`w-14 h-14 flex items-center justify-center font-black text-[14px] border transition-all duration-300 ${isActive ? 'bg-primary border-primary text-white shadow-xl shadow-primary/20 scale-110' : 'bg-white border-gray-100 text-secondary hover:border-primary'}`}
                    >
                      {pageNum}
                    </Link>
                  );
                })}
              </div>

              <Link
                href={`/blogs?page=${Math.min(totalPages, currentPage + 1)}`}
                className={`w-14 h-14 border border-gray-100 flex items-center justify-center transition-all ${currentPage === totalPages ? 'opacity-20 cursor-not-allowed pointer-events-none' : 'hover:bg-secondary hover:text-white hover:border-secondary'}`}
              >
                <ChevronRight className="w-5 h-5" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Newsletter */}
      <BlogNewsletter />
    </div>
  );
}
