import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export interface AboutContent {
  subtitle?: string;
  title?: string;
  titleHighlight?: string;
  description?: string;
}

function extractIntroText(rawHtml: string): string | null {
  const plain = (rawHtml || '')
    .replace(/<[^>]*>?/gm, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const headingMatch = plain.match(/Testing Instrument Categories in India/i);
  if (!headingMatch || headingMatch.index === undefined) return null;
  return plain.slice(0, headingMatch.index).trim() || null;
}

export default function AboutSummary({ initialContent }: { initialContent?: AboutContent | null }) {
  const content = initialContent;
  if (!content) return null;

  const hasRichStructure = /<(h[1-6]|ul|ol|li)\b/i.test(content.description || '');
  const introText = !hasRichStructure ? extractIntroText(content.description || '') : null;

  return (
    <section className="py-12 sm:py-16 px-4 sm:px-6 bg-white">
      <div className="w-full sm:w-[90%] max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="text-center max-w-4xl mx-auto mb-8 sm:mb-10">
          <span className="inline-flex items-center px-3 py-1 rounded-[5px] bg-primary/10 border border-primary/20 text-primary font-bold tracking-[0.2em] uppercase text-[11px] sm:text-xs mb-3.5">
            {content.subtitle || 'Precision & Quality'}
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-secondary uppercase tracking-tight leading-[1.18]">
            {content.title || 'About'}{' '}
            <span className="text-primary">{content.titleHighlight || 'LabZenix'}</span>
          </h2>
          <div className="w-16 h-1 bg-primary rounded-[5px] mx-auto mt-4" />
        </div>

        {/* Main Content Card */}
        <div className="bg-white rounded-[5px] border border-slate-200/80 border-t-[3px] border-t-primary shadow-[0_8px_32px_rgba(0,74,173,0.07)] overflow-hidden p-6 sm:p-8 md:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <div className="lg:col-span-8">
              <div className="border-l-[3px] border-primary pl-4 sm:pl-6">
                {introText ? (
                  <p className="text-sm sm:text-base md:text-[17px] text-slate-600 leading-[1.8] font-normal">
                    {introText}
                  </p>
                ) : (
                  <div
                    className="text-sm sm:text-base md:text-[17px] text-slate-600 text-left leading-[1.8] font-normal max-w-none [&>p]:mb-4 last:[&>p]:mb-0 [&>h2]:text-lg [&>h2]:font-black [&>h2]:text-secondary [&>h2]:mt-6 [&>h2]:mb-2 [&>h3]:text-base [&>h3]:font-bold [&>h3]:text-secondary [&>h3]:mt-5 [&>h3]:mb-2 [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:space-y-1.5"
                    dangerouslySetInnerHTML={{ __html: content.description || '' }}
                  />
                )}
              </div>
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-2.5 sm:gap-3 lg:items-end">
              <Link
                href="/about"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[5px] bg-primary hover:bg-[#003d8f] text-white font-bold text-xs sm:text-sm uppercase tracking-wider transition-all duration-200 shadow-sm hover:shadow-md group w-full sm:w-auto lg:w-52"
              >
                <span>More About Us</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                href="/products"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[5px] bg-slate-50 hover:bg-primary/5 text-secondary hover:text-primary border border-slate-200 hover:border-primary/30 font-bold text-xs sm:text-sm uppercase tracking-wider transition-all duration-200 w-full sm:w-auto lg:w-52"
              >
                <span>Browse Products</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
