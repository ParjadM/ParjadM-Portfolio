import React, { useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { blogPageSearch, readBlogPage } from '../../shared/blogPaging.js';
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx';
import { GlassCard } from '../components/ui/GlassCard.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { useTranslation } from 'react-i18next';
import { BlogCardSkeleton } from '../components/ui/Skeleton.jsx';
import { formatDate } from '../utils/formatDate.js';
import { GRID_PAGE_SIZE, Pagination } from '../components/ui/Pagination.jsx';
import { useFetchWithCache } from '../utils/useFetchWithCache.js';
import { SEO } from '../components/SEO.jsx';
import { getAccent } from '../utils/themeTokens.js';
import { NotFoundPage } from './NotFoundPage.jsx';
import './SecondaryPageControls.css';
import './BlogSection.css';

export const BlogSection = ({ theme }) => {
    const { t, i18n } = useTranslation();
    const { pathname, search } = useLocation();
    const navigate = useNavigate();
    const { page, category: selectedCategory } = readBlogPage(search);
    const pageLink = number => pathname + blogPageSearch(number, selectedCategory);
    const titleRef = useRef(null);
    const params = new URLSearchParams({ page: String(page), limit: String(GRID_PAGE_SIZE) });
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    const { data, isLoading: loading, error: fetchError } = useFetchWithCache(`/api/blog?${params}`);
    const posts = Array.isArray(data?.posts) ? data.posts : [];
    // The API sorts featured articles first. Give the first one the feature slot
    // on page one while keeping it in the server's page count.
    const featuredPost = selectedCategory === 'all' && page === 1 && posts[0]?.featured ? posts[0] : null;
    const gridPosts = featuredPost ? posts.slice(1) : posts;
    const totalItems = data?.pagination?.totalItems ?? posts.length;
    const error = fetchError ? t('blog.error') : '';

    const categories = {
        'all': t('blog.categories.all'),
        'technology': t('blog.categories.technology'),
        'tutorial': t('blog.categories.tutorial'),
        'personal': t('blog.categories.personal')
    };

    const selectCategory = (key) => {
        navigate(pathname + blogPageSearch(1, key));
    };

    const accent = getAccent(theme);
    const iconColor = accent.text;
    const categoryBgColor = accent.bgOnly;
    const tagColor = accent.tag;

    if (!loading && data?.pagination && page > data.pagination.totalPages) {
        return <NotFoundPage theme={theme} />;
    }

    return (
        <section id="blog" className="blog-page min-h-screen flex flex-col items-center justify-center py-20 px-4">
            <SEO
                title={page > 1 ? `${t('blog.seoTitle')} | ${t('pagination.page', { page })}` : t('blog.seoTitle')}
                description={page > 1 ? t('blog.seoArchiveDesc', { page }) : t('blog.seoDesc')}
                canonicalPath={`/blog${blogPageSearch(page, selectedCategory)}`}
                noindex={selectedCategory !== 'all'}
            />
            <div className="container mx-auto max-w-7xl">
                <Reveal>
                <div className="secondary-page-intro text-center mb-10 md:mb-16">
                    <h1 ref={titleRef} tabIndex={-1} className="scroll-mt-28 text-4xl md:text-5xl font-bold text-white mb-4">{t('blog.title')}</h1>
                    <p className="text-gray-300 max-w-2xl mx-auto text-lg">
                        {t('blog.subtitle')}
                    </p>
                </div>
                </Reveal>

                {i18n.language?.startsWith('fr') && (
                <Reveal>
                <div className="mb-8 max-w-2xl mx-auto text-center px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-100 text-sm">
                    {t('blog.englishOnly')}
                </div>
                </Reveal>
                )}

                <Reveal>
                <div className="blog-filters secondary-segmented flex flex-wrap justify-center gap-2.5 md:gap-3 mb-10 md:mb-12">
                    {Object.entries(categories).map(([key, label]) => (
                        <button
                            key={key}
                            onClick={() => selectCategory(key)}
                            aria-pressed={selectedCategory === key}
                            className={`px-4 py-2.5 text-sm md:px-6 md:py-3 md:text-base rounded-full font-medium transition-all duration-300 ${
                                selectedCategory === key
                                    ? `${categoryBgColor} text-white border-2 border-white/30`
                                    : 'bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white border-2 border-transparent'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                </Reveal>

                {featuredPost && (
                    <Reveal className="blog-featured mb-12">
                        <h2 className="blog-list-title text-2xl font-bold text-white mb-6 text-center">{t('blog.featured')}</h2>
                        <LocalizedLink to={`/blog/${featuredPost.id}`} className="block" aria-labelledby={`post-title-${featuredPost.id}`}>
                            <GlassCard theme={theme} className="p-0 md:p-0 group cursor-pointer hover:scale-[1.01] transition-transform duration-300 overflow-hidden">
                                {featuredPost.image && (
                                  <div className="blog-card-cover w-full aspect-[21/9] overflow-hidden bg-black/20 flex items-center justify-center">
                                    <img src={featuredPost.image} alt="" className="w-full h-full object-contain" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                                  </div>
                                )}
                                <div className="blog-card-body p-6 md:p-8">
                                <div className="blog-card-meta flex items-center justify-between mb-3">
                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${tagColor}`}>
                                        {categories[featuredPost.category] || 'Post'}
                                    </span>
                                    <span className="text-gray-400 text-xs">{featuredPost.readTime} • {formatDate(featuredPost.date, i18n.language)}</span>
                                </div>
                                <h3 id={`post-title-${featuredPost.id}`} lang="en" className="text-2xl font-bold text-white mb-3 group-hover:text-gray-200 transition-colors duration-300">
                                    {featuredPost.title}
                                </h3>
                                <p lang="en" className="text-gray-300 text-base mb-4 leading-relaxed">
                                    {featuredPost.excerpt}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {(featuredPost.tags || []).slice(0, 3).map(tag => (
                                        <span key={tag} className="px-2 py-1 bg-white/10 rounded text-xs text-gray-300">
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                                </div>
                            </GlassCard>
                        </LocalizedLink>
                    </Reveal>
                )}

                <div>
                    {(!featuredPost || gridPosts.length > 0) && <Reveal>
                    <h2 className="blog-list-title text-2xl font-bold text-white mb-8 text-center">
                        {selectedCategory === 'all' ? t('blog.blogLabel') : `${categories[selectedCategory]} ${t('blog.articlesLabel')}`}
                    </h2>
                    </Reveal>}
                    {!loading && error && (
                        <div role="alert" className="max-w-xl mx-auto rounded-2xl border border-amber-400/25 bg-amber-500/10 px-5 py-4 text-center text-sm text-amber-200">
                            {error}
                        </div>
                    )}
                    {loading && <p role="status" className="sr-only">{t('blog.loading')}</p>}
                    {!loading && !error && posts.length === 0 && <p role="status" className="text-center text-gray-300">{t('blog.empty')}</p>}
                    <div className="blog-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {loading && Array.from({ length: 6 }, (_, i) => <BlogCardSkeleton key={`skeleton-${i}`} />)}
                        {!loading && gridPosts.map(post => (
                            <Reveal key={post.id}>
                            <LocalizedLink to={`/blog/${post.id}`} className="block" aria-labelledby={`post-title-${post.id}`}>
                            <GlassCard theme={theme} className="p-0 group cursor-pointer hover:-translate-y-1 transition-transform duration-300 overflow-hidden">
                                {post.image && (
                                  <div className="blog-card-cover w-full aspect-video overflow-hidden bg-black/20 flex items-center justify-center">
                                    <img src={post.image} alt="" className="w-full h-full object-contain" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                                  </div>
                                )}
                                <div className="blog-card-body p-6">
                                <div className="blog-card-meta flex items-center justify-between mb-3">
                                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${tagColor}`}>
                                        {categories[post.category]}
                                    </span>
                                    <span className="text-gray-400 text-xs">{post.readTime}</span>
                                </div>
                                <h3 id={`post-title-${post.id}`} lang="en" className="text-lg font-bold text-white mb-3 group-hover:text-gray-200 transition-colors duration-300">
                                    {post.title}
                                </h3>
                                <p lang="en" className="text-gray-300 text-sm mb-4 leading-relaxed">
                                    {post.excerpt}
                                </p>
                                <div className="flex flex-wrap gap-1 mb-4">
                                    {(post.tags || []).slice(0, 2).map(tag => (
                                        <span key={tag} className="px-2 py-1 bg-white/10 rounded text-xs text-gray-300">
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                                <div className="blog-card-footer flex items-center justify-between">
                                    <span className="text-gray-400 text-xs">{formatDate(post.date, i18n.language)}</span>
                                    <span className={`text-xs font-medium ${iconColor} group-hover:translate-x-1 transition-transform duration-300`}>
                                        {t('blog.read')}
                                    </span>
                                </div>
                                </div>
                            </GlassCard>
                            </LocalizedLink>
                            </Reveal>
                        ))}
                    </div>
                    {!loading && (
                      <Pagination
                        page={page}
                        totalItems={totalItems}
                        pageSize={GRID_PAGE_SIZE}
                        hrefForPage={pageLink}
                        onChange={() => titleRef.current?.focus()}
                        theme={theme}
                      />
                    )}
                </div>
            </div>
        </section>
    );
};

export default BlogSection;
