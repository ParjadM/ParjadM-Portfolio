import React from 'react';
import { ArrowDown, ArrowUpRight, CodeXml, SquareTerminal } from 'lucide-react';
import { ProjectArtwork } from '../components/ui/ProjectArtwork.jsx';
import { Github, Linkedin, Instagram } from '../components/ui/Icons.jsx';
import { RippleButton } from '../components/ui/RippleButton.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { useTranslation } from 'react-i18next';
import { PageTransition } from '../components/ui/PageTransition.jsx';
import { SEO } from '../components/SEO.jsx';
import { GlassCard } from '../components/ui/GlassCard.jsx';
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx';
import { useFetchWithCache } from '../utils/useFetchWithCache.js';
import { formatDate } from '../utils/formatDate.js';
import { getAccent } from '../utils/themeTokens.js';
import { builtInProjects, localizedProjects } from '../data/builtInProjects.js';
import ParjadM from '../Images/ParjadM.webp';

const SKILLS = [
  'React', 'Node.js', 'Express', 'MongoDB', 'Python',
  'JavaScript', 'C++', 'Java', 'SQL', 'Git',
];

function Portrait() {
  return (
    <div className="home-portrait-frame">
      <div className="portrait-orbit" aria-hidden="true">
        <span /><span /><span />
      </div>
      <div className="portrait-disc">
        <img src={ParjadM} alt="Parjad Minooei" width={368} height={368} loading="eager" decoding="async" />
      </div>
      <div className="portrait-tools" aria-hidden="true">
        <span><CodeXml /></span>
        <span>
          <svg viewBox="-12 -12 24 24" fill="none" stroke="currentColor">
            <circle r="2" fill="currentColor" stroke="none" />
            {[0, 60, 120].map(angle => (
              <ellipse key={angle} rx="11" ry="4.2" transform={`rotate(${angle})`} />
            ))}
          </svg>
        </span>
        <span><SquareTerminal /></span>
      </div>
    </div>
  );
}

export const HomeSection = ({ theme }) => {
  const { t, i18n } = useTranslation();
  const accent = getAccent(theme);

  const { data: projectsData } = useFetchWithCache('/api/projects?page=1&limit=3');
  const featuredProjects = Array.isArray(projectsData?.projects) && projectsData.projects.length
    ? localizedProjects(projectsData.projects, i18n.language)
    : builtInProjects(t).slice(0, 3);

  const { data: blogData } = useFetchWithCache('/api/blog?page=1&limit=2');
  const latestPosts = Array.isArray(blogData?.posts) ? blogData.posts : [];

  const accentText = accent.text;
  const tagClasses = accent.tag;
  const [firstName, lastName] = t('home.title').split(' ');

  return (
  <PageTransition className="home-page text-white relative overflow-hidden">
    <SEO
        titleKey="seo.homeTitle"
        descriptionKey="seo.homeDesc"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'Parjad Minooei',
          url: 'https://www.parjadm.ca/',
          inLanguage: ['en', 'fr-CA'],
        }}
    />

    <section className="home-hero">
      <div className="home-hero-inner">
        <Reveal className="home-hero-copy" eager>
          <p className="home-availability">{t('home.ctaTitle')}</p>
          <h1 className="home-hero-title">{firstName} <span>{lastName}</span></h1>
          <p className="home-hero-subtitle">
            {t('home.subtitle1')}<strong>{t('home.subtitle2')}</strong>{t('home.subtitle3')}
          </p>
          <div className="home-hero-actions">
            <RippleButton to="/contact" theme={theme}>
              {t('home.cta')} <ArrowUpRight size={20} aria-hidden="true" />
            </RippleButton>
            <div className="home-hero-socials">
              <a href="https://github.com/ParjadM" target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Github aria-hidden="true" /></a>
              <a href="https://www.linkedin.com/in/parjadminooei" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Linkedin aria-hidden="true" /></a>
              <a href="https://www.instagram.com/parjad.m/" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Instagram aria-hidden="true" /></a>
            </div>
          </div>
        </Reveal>
        <Reveal className="home-hero-portrait" eager>
          <Portrait />
        </Reveal>
      </div>
      <a className="home-scroll-cue" href="#featured">
        <ArrowDown size={16} aria-hidden="true" /> {t('home.scroll')}
      </a>
    </section>

    {/* Featured projects */}
    {featuredProjects.length > 0 && (
      <section id="featured" className="home-band relative py-12 md:py-20 px-6 section-glow">
        <div className="container mx-auto max-w-6xl">
          <Reveal>
          <div className="home-band-heading flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between mb-8 md:mb-10">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white">{t('home.featuredTitle')}</h2>
            <LocalizedLink to="/projects" className={`text-sm font-semibold ${accentText} hover:underline shrink-0`}>
              {t('home.viewAllProjects')}
            </LocalizedLink>
          </div>
          </Reveal>
          <div className="home-featured-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProjects.map((project) => {
              const url = String(project.liveUrl || project.githubUrl || '').trim();
              const external = /^https?:\/\//i.test(url);
              const internal = url.startsWith('/') && !url.startsWith('//') && !url.includes('\\');
              const CardLink = external ? 'a' : LocalizedLink;
              const destination = external
                ? { href: url }
                : { to: internal ? url : '/projects' };
              return (
              <Reveal key={project.id || project.title}>
                  <GlassCard className="linked-card p-0 flex flex-col overflow-hidden h-full cursor-pointer">
                    <div className="w-full aspect-video bg-gradient-to-br from-white/5 to-white/10 overflow-hidden">
                      {project.image ? (
                        <img src={project.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                      ) : (
                        <ProjectArtwork project={project} />
                      )}
                    </div>
                    <div className="home-card-copy p-6 flex flex-col flex-grow">
                      <h3 className="text-xl font-bold text-white mb-2"><CardLink {...destination} className="stretched-card-link">{project.title}<ArrowUpRight size={20} aria-hidden="true" /></CardLink></h3>
                      <div className="home-project-tags flex flex-wrap gap-2 mb-3 min-h-[1.75rem]">
                        {(project.tags || []).slice(0, 3).map((tag) => (
                          <span key={tag} className={`${tagClasses} text-xs font-semibold px-2.5 py-1 rounded-full`}>{tag}</span>
                        ))}
                      </div>
                      <p className="text-gray-300 text-sm line-clamp-3">{project.description}</p>
                    </div>
                  </GlassCard>
              </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    )}

    {/* Skills strip */}
    <section className="home-band home-skills bg-dots">
      <div className="container mx-auto max-w-5xl text-center">
        <Reveal>
        <h2 className="text-2xl md:text-3xl font-bold text-white mb-6 md:mb-8">{t('home.skillsTitle')}</h2>
        <div className="home-skill-list">
          {SKILLS.map((skill) => (
            <span key={skill}>{skill}</span>
          ))}
        </div>
        </Reveal>
      </div>
    </section>

    {/* Latest blog posts */}
    {latestPosts.length > 0 && (
      <section className="home-band relative py-12 md:py-20 px-6">
        <div className="container mx-auto max-w-5xl">
          <Reveal>
          <div className="home-band-heading flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between mb-8 md:mb-10">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white">{t('home.latestPosts')}</h2>
            <LocalizedLink to="/blog" className={`text-sm font-semibold ${accentText} hover:underline shrink-0`}>
              {t('home.viewBlog')}
            </LocalizedLink>
          </div>
          </Reveal>
          <div className="home-post-grid grid grid-cols-1 md:grid-cols-2 gap-6">
            {latestPosts.map((post) => (
              <Reveal key={post.id}>
                  <GlassCard className="linked-card home-card-copy p-6 h-full cursor-pointer">
                    <div className="home-post-meta flex items-center justify-between mb-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${tagClasses}`}>{post.category || 'personal'}</span>
                      <span className="text-gray-400 text-xs">{formatDate(post.date, i18n.language)}</span>
                    </div>
                    <h3 lang="en" className="text-lg font-bold text-white mb-2 line-clamp-2"><LocalizedLink to={`/blog/${post.id}`} className="stretched-card-link">{post.title}</LocalizedLink></h3>
                    <p lang="en" className="text-gray-300 text-sm line-clamp-3">{post.excerpt}</p>
                  </GlassCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    )}

    {/* Closing CTA */}
    <section className="home-band home-contact-band relative py-12 md:py-20 px-6 section-glow">
      <div className="container mx-auto max-w-4xl">
        <Reveal>
        <div className="text-center">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-3">{t('home.ctaTitle')}</h2>
          <p className="text-gray-300 text-base md:text-lg mb-8 max-w-xl mx-auto">{t('home.ctaSubtitle')}</p>
          <RippleButton to="/contact" theme={theme}>
            {t('home.cta')} <ArrowUpRight size={20} aria-hidden="true" />
          </RippleButton>
        </div>
        </Reveal>
      </div>
    </section>
  </PageTransition>
);
};

export default HomeSection;
