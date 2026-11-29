import React, { useState, useEffect, useId } from 'react';
import { Github, Instagram, Linkedin } from '../components/ui/Icons.jsx';
import { GlassCard } from '../components/ui/GlassCard.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { useTranslation } from 'react-i18next';
import { PageTransition } from '../components/ui/PageTransition.jsx';
import { SEO } from '../components/SEO.jsx';
import { JobFitChecker } from '../components/JobFitChecker.jsx';
import { fetchGitHubStats } from '../utils/githubStats.js';
import { getAccent } from '../utils/themeTokens.js';
import ParjadImage from '../Images/Parjad.webp';
import './SecondaryPageControls.css';
import './SecondaryPages.css';

export const AboutSection = ({ theme }) => {
    const { t } = useTranslation();
    const accent = getAccent(theme);
    const tabsId = useId();
    const [activeTab, setActiveTab] = useState('story');
    const [quickStats, setQuickStats] = useState({ repos: null });

    useEffect(() => {
        const controller = new AbortController();
        fetchGitHubStats(controller.signal)
            .then((gh) => {
                if (!controller.signal.aborted && typeof gh?.public_repos === 'number') {
                    setQuickStats({ repos: gh.public_repos });
                }
            })
            .catch(() => {});
        return () => controller.abort();
    }, []);

    const tabs = [
        { id: 'story', label: t('about.tabs.story') },
        { id: 'education', label: t('about.tabs.education') },
        { id: 'interests', label: t('about.tabs.interests') }
    ];

    function handleTabKey(event, index) {
        const lastIndex = tabs.length - 1;
        const destinations = {
            ArrowLeft: index === 0 ? lastIndex : index - 1,
            ArrowRight: index === lastIndex ? 0 : index + 1,
            Home: 0,
            End: lastIndex,
        };
        const indexToFocus = destinations[event.key];
        if (typeof indexToFocus !== 'number') return;

        event.preventDefault();
        const nextTab = tabs[indexToFocus].id;
        setActiveTab(nextTab);
        document.getElementById(`${tabsId}-tab-${nextTab}`).focus();
    }

    const tabContent = {
        story: {
            title: t('about.panelTitles.story'),
            content: (
                <div className="space-y-6">
                    <p className="text-gray-300 leading-relaxed">
                        {t('about.storyText1')}
                    </p>
                    <p className="text-gray-300 leading-relaxed">
                        {t('about.storyText2')}
                    </p>
                    {t('about.storyText3_title') && (
                        <h3 className="text-lg font-bold text-white mt-8 mb-2">
                            {t('about.storyText3_title')}
                        </h3>
                    )}
                    <p className="text-gray-300 leading-relaxed">
                        {t('about.storyText3')}
                    </p>
                </div>
            )
        },
        education: {
            title: t('about.panelTitles.education'),
            content: (
                <div className="space-y-6">
                    {t('about.education', { returnObjects: true }).map(course => (
                        <div key={course.title} className="border-l-4 border-white/20 pl-6">
                            <h3 className="text-xl font-bold text-white mb-2">{course.title}</h3>
                            <p className="text-gray-400 mb-1">{course.qualification}</p>
                            <p className="text-gray-300">{course.description}</p>
                        </div>
                    ))}
                </div>
            )
        },
        interests: {
            title: t('about.panelTitles.interests'),
            content: (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {t('about.interests', { returnObjects: true }).map(group => (
                        <div key={group.title} className="space-y-4">
                            <h3 className="text-lg font-bold text-white">{group.title}</h3>
                            <ul className="space-y-3">
                                {group.items.map(item => (
                                    <li key={item} className="flex items-center space-x-3">
                                        <span aria-hidden="true" className={`w-2 h-2 rounded-full ${accent.bgDot}`}></span>
                                        <span className="text-gray-300">{item}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            )
        }
    };

    const iconColor = accent.text;
    const borderColor = accent.borderSolid;
    const borderTheme = accent.portraitBorder;
    const glowTheme = accent.portraitGlow;

    return (
        <PageTransition className="about-page min-h-screen flex items-center justify-center py-20 px-4">
            <SEO 
                titleKey="seo.aboutTitle"
                descriptionKey="seo.aboutDesc"
            />
            <div className="container mx-auto max-w-6xl">
                {/* Header */}
                <div className="secondary-page-intro text-center mb-10 md:mb-16">
                    <Reveal eager>
                    <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">{t('about.title')}</h1>
                    <p className="text-gray-300 max-w-2xl mx-auto text-lg">
                        {t('about.subtitle')}
                    </p>
                    </Reveal>
                </div>

                <div className="about-layout grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">
                    {/* Profile Section */}
                    <div className="lg:col-span-1">
                        <Reveal>
                        <GlassCard className="about-profile p-6 md:p-8 text-center" theme={theme}>
                            <div className="about-profile-portrait relative inline-block mx-auto mb-6">
                                <div aria-hidden="true" className={`portrait-border-glow ${glowTheme}`} />
                                <div className={`portrait-border ${borderTheme}`}>
                                    <img 
                                        src={ParjadImage}
                                        width="368"
                                        height="368"
                                        alt="Parjad Minooei" 
                                        className="w-44 h-44 sm:w-48 sm:h-48 object-cover"
                                    />
                                </div>
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2">Parjad Minooei</h2>
                            <p className="text-gray-400 mb-4">{t('about.role')}</p>
                            <p className="text-gray-300 text-sm mb-6">
                                {t('about.location')}
                            </p>
                            
                            {/* Quick Stats */}
                            <div className="about-profile-stats grid grid-cols-2 gap-3 mb-6">
                                <div className="text-center p-3 rounded-xl bg-white/5 border border-white/10">
                                    <div className={`text-2xl font-bold ${iconColor}`}>4+</div>
                                    <div className="text-gray-400 text-xs mt-1">{t('about.yearsLearning')}</div>
                                </div>
                                <div className="text-center p-3 rounded-xl bg-white/5 border border-white/10">
                                    <div className={`text-2xl font-bold ${iconColor}`}>{quickStats.repos ?? '—'}</div>
                                    <div className="text-gray-400 text-xs mt-1">{t('about.publicRepos')}</div>
                                </div>
                            </div>

                            {/* Social Links */}
                            <div className="flex justify-center space-x-4">
                                <a aria-label="GitHub" href="https://github.com/ParjadM" target="_blank" rel="noopener noreferrer" className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all duration-300 text-gray-300 hover:text-white">
                                    <Github size={20} aria-hidden="true" />
                                </a>
                                <a aria-label="LinkedIn" href="https://www.linkedin.com/in/parjadminooei" target="_blank" rel="noopener noreferrer" className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all duration-300 text-gray-300 hover:text-white">
                                    <Linkedin size={20} aria-hidden="true" />
                                </a>
                                <a aria-label="Instagram" href="https://www.instagram.com/parjad.m/" target="_blank" rel="noopener noreferrer" className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all duration-300 text-gray-300 hover:text-white">
                                    <Instagram size={20} aria-hidden="true" />
                                </a>
                            </div>
                        </GlassCard>
                        </Reveal>
                    </div>

                    {/* Content Section */}
                    <div className="lg:col-span-2">
                        <Reveal>
                        <GlassCard className="about-biography p-6 md:p-8" theme={theme}>
                            {/* Tab Navigation */}
                            <div role="tablist" aria-label={t('about.title')} className="secondary-segmented flex flex-wrap gap-2 mb-8">
                                {tabs.map((tab, index) => (
                                    <button
                                        key={tab.id}
                                        id={`${tabsId}-tab-${tab.id}`}
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === tab.id}
                                        aria-controls={`${tabsId}-panel-${tab.id}`}
                                        tabIndex={activeTab === tab.id ? 0 : -1}
                                        onKeyDown={event => handleTabKey(event, index)}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 ${
                                            activeTab === tab.id
                                                ? `${accent.bgOnly} text-white border-2 ${borderColor}`
                                                : 'bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white border-2 border-transparent'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Tab Content */}
                            {tabs.map(({ id }) => (
                                <div
                                    key={id}
                                    id={`${tabsId}-panel-${id}`}
                                    role="tabpanel"
                                    aria-labelledby={`${tabsId}-tab-${id}`}
                                    hidden={activeTab !== id}
                                    tabIndex={0}
                                >
                                    <h2 className="text-2xl font-bold text-white mb-6">{tabContent[id].title}</h2>
                                    {tabContent[id].content}
                                </div>
                            ))}
                        </GlassCard>
                        </Reveal>
                    </div>
                </div>

                <Reveal>
                <div className={`about-job-fit mt-10 rounded-2xl p-[1.5px] bg-gradient-to-r ${accent.gradientPanel}`}>
                    <JobFitChecker theme={theme} />
                </div>
                </Reveal>
            </div>
        </PageTransition>
    );
};

export default AboutSection;
