import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { GlassCard } from '../components/ui/GlassCard.jsx';
import { MarkdownContent } from '../components/ui/MarkdownContent.jsx';
import { ArticleSkeleton } from '../components/ui/Skeleton.jsx';
import { SEO } from '../components/SEO.jsx';
import { useTranslation } from 'react-i18next';
import { setActivePageContext, clearActivePageContext, buildBlogPageContext } from '../utils/chatbotEvents.js';
import { BlogAiExplain } from '../components/BlogAiExplain.jsx';
import { readingTimeMinutes } from '../utils/readingTime.js';
import { formatDate } from '../utils/formatDate.js';
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx';
import { BlogTableOfContents } from '../components/blog/BlogTableOfContents.jsx';
import { BlogComments } from '../components/blog/BlogComments.jsx';
import { EditorialAd } from '../components/EditorialAd.jsx';
import { SITE_URL, SITE_NAME } from '../config/site.js';
import { useFetchWithCache } from '../utils/useFetchWithCache.js';
import { getAccent } from '../utils/themeTokens.js';
import { BLOG_RELATED_LIMIT } from '../../shared/blogPaging.js';
import './SecondaryPages.css';

export const BlogPostPage = ({ theme }) => {
    const { t, i18n } = useTranslation();
    const { id } = useParams();
    const [headings, setHeadings] = useState([]);

    const { data, isLoading: loading, errorStatus } = useFetchWithCache(`/api/blog/${id}`);
    const post = data?.post;
    const { data: relatedData } = useFetchWithCache(post ? `/api/blog/${id}/related?limit=${BLOG_RELATED_LIMIT}` : null);
    const related = Array.isArray(relatedData?.posts) ? relatedData.posts : data?.related?.posts ?? [];

    useEffect(() => {
        if (!post) return undefined;
        setActivePageContext(buildBlogPageContext(post, `/blog/${id}`));
        return () => clearActivePageContext();
    }, [post, id]);

    if (loading) {
        return (
            <section className="min-h-screen py-32 px-4">
                <SEO titleKey="blog.seoTitle" descriptionKey="blog.seoDesc" canonicalPath={`/blog/${id}`} englishOnly />
                <p role="status" className="sr-only">{t('blog.loading')}</p>
                <ArticleSkeleton />
            </section>
        );
    }

    if (!post) {
        const missing = errorStatus === 400 || errorStatus === 404;
        return (
            <section className="article-page min-h-screen flex items-center justify-center py-20 px-4">
                {missing
                    ? <SEO titleKey="seo.notFoundTitle" descriptionKey="seo.notFoundDesc" notFound />
                    : <SEO titleKey="blog.seoTitle" descriptionKey="blog.seoDesc" canonicalPath={`/blog/${id}`} englishOnly />}
                <div className="container mx-auto max-w-3xl text-center">
                    <GlassCard className="p-8">
                        <h1 className="text-2xl font-bold text-white mb-4">{t(missing ? 'blog.notFound' : 'blog.error')}</h1>
                        <LocalizedLink to="/blog" replace className="article-back text-emerald-400 hover:underline">{t('blog.backToBlog')}</LocalizedLink>
                    </GlassCard>
                </div>
            </section>
        );
    }

    const accent = getAccent(theme);
    const tagColor = accent.tag;
    const ogImage = `${SITE_URL}/api/og/${post.id || id}`;
    const readMins = readingTimeMinutes(post.content);
    const categoryLabel = category => t(`blog.categories.${category}`, { defaultValue: category });

    const jsonLd = [
        {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: post.title,
            description: post.excerpt || post.content?.slice(0, 160),
            image: ogImage,
            datePublished: post.date,
            inLanguage: 'en',
            author: { '@type': 'Person', name: SITE_NAME, url: SITE_URL },
            publisher: { '@type': 'Person', name: SITE_NAME },
            mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}/blog/${post.id || id}` },
            keywords: (post.tags || []).join(', '),
        },
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
                { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
                { '@type': 'ListItem', position: 3, name: post.title, item: `${SITE_URL}/blog/${post.id || id}` },
            ],
        },
    ];

    return (
        <section className="article-page article-page-content min-h-screen flex items-center justify-center py-20 px-4">
            <SEO
                title={`${post.title} — Parjad Minooei`}
                description={post.excerpt || post.content?.substring(0, 150)}
                image={ogImage}
                type="article"
                jsonLd={jsonLd}
                englishOnly
                canonicalPath={`/blog/${post.id || id}`}
            />
            <div className="container mx-auto max-w-5xl">
                <div className="article-breadcrumb mb-6">
                    <LocalizedLink to="/blog" replace className="article-back text-gray-300 hover:text-white">{t('blog.backToBlog')}</LocalizedLink>
                </div>

                <div className="lg:grid lg:grid-cols-[minmax(0,200px)_1fr] lg:gap-10">
                    <aside className="hidden lg:block">
                        <BlogTableOfContents headings={headings} theme={theme} mode="sidebar" />
                    </aside>

                    <div>
                        <article className="article-surface">
                            <div className="flex items-center justify-between mb-4">
                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${tagColor}`}>{categoryLabel(post.category || 'personal')}</span>
                                <span className="text-gray-400 text-xs">{post.readTime || t('blog.minRead', { count: readMins })} • {formatDate(post.date, i18n.language)}</span>
                            </div>
                            {post.image && (
                                <div className="article-cover w-full rounded mb-6 bg-black/20 overflow-hidden flex items-center justify-center">
                                    <img
                                      src={post.image}
                                      alt=""
                                      loading="lazy"
                                      decoding="async"
                                      referrerPolicy="no-referrer"
                                      className="w-full h-auto max-h-[32rem] object-contain"
                                    />
                                </div>
                            )}
                            <h1 lang="en" className="text-3xl font-bold text-white mb-6">{post.title}</h1>
                            <BlogTableOfContents headings={headings} theme={theme} mode="mobile" />
                            <BlogAiExplain postId={post.id || id} theme={theme} />
                            <MarkdownContent lang="en" content={post.content} articleTitle={post.title} onHeadings={setHeadings} />
                        </article>

                        <EditorialAd articleId={post.id || id} />

                        <BlogComments postId={post.id || id} />

                        {related.length > 0 && (
                            <div className="mt-12">
                                <h2 className="text-2xl font-bold text-white mb-6">{t('blog.related')}</h2>
                                <div className="article-related grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    {related.map((p) => (
                                        <LocalizedLink key={p.id} to={`/blog/${p.id}`} className="block">
                                            <GlassCard className="p-5 h-full group cursor-pointer hover:scale-[1.02] transition-transform duration-300">
                                                <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold mb-3 ${tagColor}`}>
                                                    {categoryLabel(p.category || 'personal')}
                                                </span>
                                                <h3 lang="en" className="text-sm font-bold text-white mb-2 group-hover:text-gray-200 transition-colors line-clamp-2">
                                                    {p.title}
                                                </h3>
                                                <p lang="en" className="text-gray-400 text-xs line-clamp-3">{p.excerpt}</p>
                                            </GlassCard>
                                        </LocalizedLink>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
};

export default BlogPostPage;
