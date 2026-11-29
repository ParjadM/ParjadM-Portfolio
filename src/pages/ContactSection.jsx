import React, { useState } from 'react';
import { Github, Linkedin, Instagram } from '../components/ui/Icons.jsx';
import { GlassCard } from '../components/ui/GlassCard.jsx';
import { Reveal } from '../components/Reveal.jsx';
import { useTranslation } from 'react-i18next';
import { PageTransition } from '../components/ui/PageTransition.jsx';
import { SEO } from '../components/SEO.jsx';
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx';
import { getAccent } from '../utils/themeTokens.js';
import './SecondaryPageControls.css';
import './SecondaryPages.css';

export const ContactSection = ({ theme }) => {
    const { t } = useTranslation();
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        subject: '',
        message: '',
        company: '' // honeypot
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitStatus, setSubmitStatus] = useState('');

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setSubmitStatus('');
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setSubmitStatus('');
        
        try {
            const res = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            if (!res.ok || (await res.json())?.ok !== true) {
                throw new Error('Failed to send');
            }
            setSubmitStatus('success');
            setFormData({ name: '', email: '', subject: '', message: '', company: '' });
        } catch {
            setSubmitStatus('error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const contactMethods = [
        {
            icon: <Github size={24} />,
            title: "GitHub",
            value: "github.com/ParjadM",
            href: "https://github.com/ParjadM",
            description: t('contact.info.githubDesc')
        },
        {
            icon: <Linkedin size={24} />,
            title: "LinkedIn",
            value: "linkedin.com/in/parjadminooei",
            href: "https://www.linkedin.com/in/parjadminooei",
            description: t('contact.info.linkedinDesc')
        },
        {
            icon: <Instagram size={24} />,
            title: "Instagram",
            value: "instagram.com/parjad.m",
            href: "https://www.instagram.com/parjad.m/",
            description: t('contact.info.instagramDesc')
        }
    ];

    const accent = getAccent(theme);
    const gradientClass = accent.gradientBtn;

    return (
        <PageTransition className="contact-page min-h-screen flex items-center justify-center py-20 px-4">
            <SEO 
                titleKey="seo.contactTitle"
                descriptionKey="seo.contactDesc"
            />
            <div className="container mx-auto max-w-6xl">
                {/* Header */}
                <Reveal>
                <div className="secondary-page-intro text-center mb-10 md:mb-16">
                    <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">{t('contact.title')}</h1>
                    <p className="text-gray-300 max-w-2xl mx-auto text-lg">
                        {t('contact.subtitle')}
                    </p>
                </div>
                </Reveal>

                <div className="contact-layout grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
                    {/* Contact Form */}
                    <Reveal>
                    <GlassCard className="contact-form-card p-6 md:p-8">
                        <h2 className="text-2xl font-bold text-white mb-6">{t('contact.form.title')}</h2>
                        <noscript><p className="mb-4">{t('contact.form.enable')}</p></noscript>
                        <form method="post" action="/api/contact" onSubmit={handleSubmit} className="mobile-input">
                          <fieldset className="space-y-6 min-w-0" disabled={typeof window === 'undefined'}>
                            {/* Honeypot field */}
                            <div className="hidden" aria-hidden="true">
                                <label>
                                    Company
                                    <input name="company" tabIndex={-1} autoComplete="off" value={formData.company} onChange={handleInputChange} />
                                </label>
                            </div>
                            <div className="contact-name-email grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-2">
                                        {t('contact.form.nameLabel')}
                                    </label>
                                    <input
                                        type="text"
                                        id="name"
                                        name="name"
                                        value={formData.name}
                                        readOnly={isSubmitting}
                                        onChange={handleInputChange}
                                        required
                                        autoComplete="name"
                                        inputMode="text"
                                        className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:border-white/40 focus:bg-white/10 transition-all duration-300"
                                        placeholder={t('contact.form.namePlaceholder')}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-2">
                                        {t('contact.form.emailLabel')}
                                    </label>
                                    <input
                                        type="email"
                                        id="email"
                                        name="email"
                                        value={formData.email}
                                        readOnly={isSubmitting}
                                        onChange={handleInputChange}
                                        required
                                        autoComplete="email"
                                        inputMode="email"
                                        className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:border-white/40 focus:bg-white/10 transition-all duration-300"
                                        placeholder={t('contact.form.emailPlaceholder')}
                                    />
                                </div>
                            </div>
                            
                            <div>
                                <label htmlFor="subject" className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('contact.form.subjectLabel')}
                                </label>
                                <input
                                    type="text"
                                    id="subject"
                                    name="subject"
                                    value={formData.subject}
                                    readOnly={isSubmitting}
                                    onChange={handleInputChange}
                                    required
                                    autoComplete="off"
                                    className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:border-white/40 focus:bg-white/10 transition-all duration-300"
                                    placeholder={t('contact.form.subjectPlaceholder')}
                                />
                            </div>
                            
                            <div>
                                <label htmlFor="message" className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('contact.form.messageLabel')}
                                </label>
                                <textarea
                                    id="message"
                                    name="message"
                                    value={formData.message}
                                    readOnly={isSubmitting}
                                    onChange={handleInputChange}
                                    required
                                    rows={6}
                                    className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:border-white/40 focus:bg-white/10 transition-all duration-300 resize-y"
                                    placeholder={t('contact.form.messagePlaceholder')}
                                />
                            </div>
                            
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className={`contact-submit w-full py-4 px-6 rounded-lg font-semibold text-white transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed ${gradientClass}`}
                            >
                                {isSubmitting ? (
                                    <div className="flex items-center justify-center">
                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                        {t('contact.form.sending')}
                                    </div>
                                ) : (
                                    t('contact.form.send')
                                )}
                            </button>

                            <LocalizedLink to="/privacy" className="contact-privacy inline-block text-sm underline underline-offset-4">{t('footer.privacy')}</LocalizedLink>
                            
                            <div role="status" className={submitStatus === 'success' ? 'p-4 bg-green-500/20 border border-green-500/30 rounded-lg text-green-300 text-center' : 'sr-only'}>
                                {isSubmitting ? t('contact.form.sending') : submitStatus === 'success' && t('contact.form.success')}
                            </div>
                            {submitStatus === 'error' && (
                                <div role="alert" className="p-4 bg-red-500/20 border border-red-500/30 rounded-lg text-red-300 text-center">
                                    {t('contact.form.error')}
                                </div>
                            )}
                          </fieldset>
                        </form>
                    </GlassCard>
                    </Reveal>

                    {/* Contact Methods */}
                    <div className="contact-sidebar space-y-6 md:space-y-8">
                        <Reveal>
                        <GlassCard className="contact-methods-card p-6 md:p-8">
                            <h2 className="text-2xl font-bold text-white mb-6">{t('contact.info.title')}</h2>
                            <div className="contact-methods space-y-6">
                                {contactMethods.map((method, index) => (
                                    <a
                                        key={index}
                                        href={method.href}
                                        target={method.href.startsWith('http') ? '_blank' : '_self'}
                                        rel={method.href.startsWith('http') ? 'noopener noreferrer' : ''}
                                        className="flex items-center p-4 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 hover:border-white/20 transition-all duration-300 group"
                                    >
                                        <div aria-hidden="true" className={`shrink-0 p-3 rounded-lg bg-white/10 group-hover:bg-white/20 transition-all duration-300 ${accent.text}`}>
                                            {method.icon}
                                        </div>
                                        <div className="ml-4 flex-1 min-w-0">
                                            <h3 className="font-semibold text-white group-hover:text-white transition-colors duration-300">
                                                {method.title}
                                            </h3>
                                            <p className="text-sm text-gray-400 group-hover:text-gray-300 transition-colors duration-300">
                                                {method.description}
                                            </p>
                                            <p className={`contact-method-value text-xs mt-1 truncate font-medium ${accent.text300Soft}`}>
                                                {method.value}
                                            </p>
                                        </div>
                                    </a>
                                ))}
                            </div>
                        </GlassCard>
                        </Reveal>
                        
                        <Reveal>
                        <GlassCard className="contact-availability p-6 md:p-8 overflow-hidden relative">
                            <div className="relative z-10">
                                <h2 className="text-2xl font-bold text-white mb-4">{t('contact.info.availability')}</h2>
                                <div className="flex items-center space-x-4">
                                    <div className="relative">
                                        <div className={`w-4 h-4 rounded-full ${accent.bgPing} animate-ping absolute`}></div>
                                        <div className={`w-4 h-4 rounded-full ${accent.bgPing} relative`}></div>
                                    </div>
                                    <p className="text-gray-300">{t('contact.info.availabilityStatus')}</p>
                                </div>
                                <div className="contact-availability-detail mt-6 p-4 bg-white/5 rounded-lg border border-white/10 flex items-center justify-between">
                                    <div className="text-gray-400 text-sm">{t('contact.info.responseTime')}</div>
                                    <div className="text-white font-medium">{t('contact.info.responseTimeValue')}</div>
                                </div>
                                <div className="contact-availability-detail mt-3 p-4 bg-white/5 rounded-lg border border-white/10 flex items-center justify-between">
                                    <div className="text-gray-400 text-sm">{t('contact.info.location')}</div>
                                    <div className="text-white font-medium">{t('contact.info.locationValue')}</div>
                                </div>
                            </div>
                        </GlassCard>
                        </Reveal>
                    </div>
                </div>
            </div>
        </PageTransition>
    );
};

export default ContactSection;
