import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { GlassCard } from '../components/ui/GlassCard.jsx';
import { PageTransition } from '../components/ui/PageTransition.jsx';
import { ExternalLink, Heart, Clock, User } from 'lucide-react';
import { SEO } from '../components/SEO.jsx';
import { getAccent } from '../utils/themeTokens.js';

function newsArticleUrl(value) {
    try {
        const url = typeof value === 'string' && new URL(value);
        return url && url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
    } catch {
        return null;
    }
}

export const TechNews = ({ theme }) => {
    const { t } = useTranslation();
    const accent = getAccent(theme);
    const [stories, setStories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        const fetchNews = async () => {
            try {
                // Fetch the top daily articles from Dev.to
                const res = await fetch('https://dev.to/api/articles?top=1&per_page=12');
                if (!res.ok) throw new Error('Feed unavailable');
                const data = await res.json();
                if (!Array.isArray(data)) throw new Error('Invalid feed');
                setStories(data.flatMap((story) => {
                    const url = newsArticleUrl(story?.url);
                    return url ? [{ ...story, url }] : [];
                }));
            } catch {
                setError(true);
            } finally {
                setLoading(false);
            }
        };

        fetchNews();
    }, []);

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.1 }
        }
    };

    const cardVariants = {
        hidden: { opacity: 0, y: 30 },
        visible: { 
            opacity: 1, 
            y: 0,
            transition: { type: 'spring', stiffness: 100, damping: 20 }
        }
    };

    return (
        <PageTransition>
            <SEO
                titleKey="seo.techNewsTitle"
                descriptionKey="seo.techNewsDesc"
            />
            <div className="container mx-auto px-4 lg:px-8 max-w-6xl pb-24">
                <div className="mb-12 text-center md:text-left pt-8">
                    <motion.h1 
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="text-4xl md:text-5xl font-extrabold text-white tracking-tight mb-4"
                    >
                        <span className={accent.text}>{t('explore.links.techNews.label')}</span>
                    </motion.h1>
                    <motion.p 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                        className="text-gray-400 text-lg md:text-xl max-w-2xl"
                    >
                        {t('explore.links.techNews.desc')}
                    </motion.p>
                </div>

                {loading ? (
                    <div role="status" className="flex flex-col items-center justify-center py-20 space-y-4">
                        <div className={`w-12 h-12 border-4 border-t-transparent rounded-full animate-spin ${accent.gradientSpinner}`}></div>
                        <p className="text-gray-400 font-medium animate-pulse">{t('newsFeed.loading')}</p>
                    </div>
                ) : error || !stories.length ? (
                    <div role="status" className="text-center py-20">
                        <p className="text-gray-300">{t('newsFeed.unavailable')}</p>
                        <a className="inline-block mt-3 underline underline-offset-4" href="https://dev.to/">{t('newsFeed.visit')}</a>
                    </div>
                ) : (
                    <motion.div 
                        variants={containerVariants}
                        initial="hidden"
                        animate="visible"
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
                    >
                        {stories.map((story) => {
                            const tags = story.tag_list || [];
                            const imageUrl = story.cover_image || story.social_image;
                            
                            return (
                                <motion.div key={story.id} variants={cardVariants} className="h-full">
                                    <a href={story.url} target="_blank" rel="noopener noreferrer" className="block h-full outline-none group">
                                        <GlassCard 
                                            theme={theme} 
                                            className="h-full flex flex-col overflow-hidden transition-all duration-300 group-hover:-translate-y-2 group-focus:-translate-y-2 group-hover:shadow-[0_20px_40px_-15px_rgba(0,0,0,0.5)] group-hover:border-white/30 p-0"
                                        >
                                            {/* Image Header */}
                                            <div className="relative w-full h-48 bg-gray-900/50 overflow-hidden">
                                                {imageUrl ? (
                                                    <img 
                                                        src={imageUrl} 
                                                        alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
                                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                                    />
                                                ) : (
                                                    <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br ${accent.gradientCardBg}`}>
                                                        <span className="text-4xl">💻</span>
                                                    </div>
                                                )}
                                                <div className="absolute top-3 right-3 p-2 rounded-full bg-black/50 backdrop-blur-md text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <ExternalLink className="w-4 h-4" />
                                                </div>
                                            </div>
                                            
                                            {/* Content */}
                                            <div className="p-6 flex flex-col flex-grow">
                                                {/* Tags */}
                                                <div className="flex flex-wrap gap-2 mb-3">
                                                    {tags.slice(0, 3).map(tag => (
                                                        <span key={tag} className={`text-xs font-medium px-2.5 py-1 rounded-full bg-white/5 border border-white/10 ${accent.text300}`}>
                                                            #{tag}
                                                        </span>
                                                    ))}
                                                </div>

                                                <h2 className="text-xl font-bold text-gray-100 group-hover:text-white transition-colors mb-3 line-clamp-3 leading-snug">
                                                    {story.title}
                                                </h2>
                                                
                                                <p className="text-sm text-gray-400 line-clamp-2 mb-6">
                                                    {story.description}
                                                </p>
                                                
                                                {/* Footer */}
                                                <div className="mt-auto pt-4 border-t border-white/10 flex items-center justify-between">
                                                    <div className="flex items-center space-x-3">
                                                        {story.user.profile_image ? (
                                                            <img src={story.user.profile_image} alt="" loading="lazy" referrerPolicy="no-referrer" width="32" height="32" className="w-8 h-8 rounded-full" />
                                                        ) : (
                                                            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                                                                <User className="w-4 h-4 text-gray-400" />
                                                            </div>
                                                        )}
                                                        <span className="text-sm font-medium text-gray-300 truncate max-w-[100px]">{story.user.name}</span>
                                                    </div>
                                                    
                                                    <div className="flex items-center space-x-4 text-xs font-medium text-gray-400">
                                                        <div className="flex items-center space-x-1">
                                                            <Heart className={`w-3.5 h-3.5 ${accent.text}`} />
                                                            <span>{story.public_reactions_count}</span>
                                                        </div>
                                                        <div className="flex items-center space-x-1">
                                                            <Clock className="w-3.5 h-3.5" />
                                                            <span>{story.reading_time_minutes}m</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </GlassCard>
                                    </a>
                                </motion.div>
                            );
                        })}
                    </motion.div>
                )}
            </div>
        </PageTransition>
    );
};

export default TechNews;
