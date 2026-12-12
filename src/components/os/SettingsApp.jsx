import React, { useState } from 'react';
import { Check, Monitor, Image as ImageIcon, Settings as SettingsIcon, Shield, Cpu, HardDrive, Terminal } from 'lucide-react';
import ring from '../../assets/os/clock-ring.webp';
import { getAchievements } from '../../os/achievements.js';
import { openPreferences } from '../../utils/consentManager.js';
import { clearNonConsentBrowserStorage } from '../../utils/consentStorage.js';

export const SettingsApp = ({ theme, osState }) => {
    const { wallpaper, setWallpaper, osTheme, setOsTheme, navigate } = osState || {};
    const [activeTab, setActiveTab] = useState('personalization');
    const [customUrl, setCustomUrl] = useState(wallpaper && wallpaper.startsWith('http') ? wallpaper : '');

    return (
        <div className="os-settings flex flex-col h-full w-full bg-[#06111b] text-gray-200">
            <div className="flex shrink-0 gap-1 overflow-auto border-b border-white/10 bg-white/5 p-2">
                {[
                    { id: 'personalization', label: 'Personalization', Icon: Monitor },
                    { id: 'system', label: 'System', Icon: SettingsIcon },
                    { id: 'privacy', label: 'Privacy', Icon: Shield },
                ].map(({ id, label, Icon }) => (
                    <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        aria-pressed={activeTab === id}
                        className="flex grow items-center justify-center gap-2 min-h-11 px-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/5 aria-pressed:bg-cyan-400/10 aria-pressed:text-cyan-200"
                    >
                        <Icon className="hidden sm:block w-4 h-4" />
                        {label}
                    </button>
                ))}
            </div>

            {/* Content Area */}
            <div key={activeTab} className="flex-1 min-h-0 min-w-0 p-5 lg:p-6 overflow-y-auto">
                <div className="max-w-2xl mx-auto space-y-8">
                    
                    {activeTab === 'personalization' && (
                        <>
                            {/* Header */}
                            <div>
                                <h1 className="text-3xl font-light text-white mb-1">Personalization</h1>
                                <p className="text-gray-400 text-sm">Customize how your workspace looks and feels.</p>
                            </div>

                    {/* Wallpaper Section */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-medium text-gray-300 flex items-center">
                            <ImageIcon className="w-4 h-4 mr-2" />
                            Desktop Background
                        </h3>
                        
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(max(30%,7rem),1fr))] gap-3">
                            {[
                                { id: 'orbit', name: 'Orbit', type: 'image' },
                                { id: 'blobs', name: 'Fluid Blobs', preview: 'bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500' },
                                { id: 'solid', name: 'Solid Dark', preview: 'bg-gray-950' },
                                { id: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2064&auto=format&fit=crop', name: 'Abstract Liquid', type: 'image' },
                                { id: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2072&auto=format&fit=crop', name: 'Earth Space', type: 'image' },
                                { id: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=2070&auto=format&fit=crop', name: 'Cyber Neon', type: 'image' },
                                { id: 'https://images.unsplash.com/photo-1506744626753-140285396207?q=80&w=2070&auto=format&fit=crop', name: 'Mountain Lake', type: 'image' }
                            ].map(wp => (
                                <button
                                    type="button"
                                    key={wp.id}
                                    onClick={() => setWallpaper(wp.id)}
                                    aria-pressed={wallpaper === wp.id}
                                    className="relative rounded-xl overflow-hidden w-full aspect-video min-h-20 bg-black border-2 border-white/10 hover:border-white/40 aria-pressed:border-cyan-300 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
                                >
                                    {wp.type === 'image' ? (
                                        <img src={wp.id === 'orbit' ? ring : wp.id} alt="" referrerPolicy="no-referrer"
                                            onError={event => { event.currentTarget.hidden = true; }}
                                            className={`absolute inset-0 w-full h-full ${wp.id === 'orbit' ? 'object-contain pb-4' : 'object-cover'}`} />
                                    ) : (
                                        <span className={`absolute inset-0 ${wp.preview} opacity-80`} />
                                    )}
                                    <span className="absolute inset-x-0 bottom-0 bg-black/75 py-1 px-1 text-xs sm:text-sm font-medium text-white">{wp.name}</span>
                                    {wallpaper === wp.id && <Check aria-hidden="true" className="absolute top-1 right-1 rounded-full bg-cyan-300 text-black w-5 h-5 p-0.5" />}
                                </button>
                            ))}
                        </div>

                        <form className="mt-4 flex gap-2" onSubmit={(event) => {
                            event.preventDefault();
                            if (customUrl.trim()) setWallpaper(customUrl.trim());
                        }}>
                            <input
                                type="text"
                                inputMode="url"
                                aria-label="Custom image URL"
                                placeholder="Custom image URL"
                                value={customUrl}
                                onChange={(e) => setCustomUrl(e.target.value)}
                                className="min-w-0 flex-1 bg-gray-800/50 border border-white/20 rounded-lg px-3 py-2 text-base text-white focus:outline-cyan-300"
                            />
                            <button
                                type="submit"
                                className="min-h-11 bg-cyan-300 hover:bg-cyan-200 text-slate-950 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                            >
                                Apply
                            </button>
                        </form>
                    </div>

                    {/* Theme Accent Color */}
                    <div className="space-y-4 pt-6 border-t border-white/10">
                        <h3 className="text-sm font-medium text-gray-300 flex items-center">
                            <Monitor className="w-4 h-4 mr-2" />
                            System Accent Color
                        </h3>
                        <div className="flex flex-wrap gap-3">
                            {[
                                { id: 'emerald', color: 'bg-emerald-500' },
                                { id: 'blue', color: 'bg-blue-500' },
                                { id: 'purple', color: 'bg-purple-500' },
                                { id: 'pink', color: 'bg-pink-500' },
                            ].map(t => (
                                <button
                                    key={t.id}
                                    type="button"
                                    aria-label={`${t.id} accent`}
                                    aria-pressed={osTheme === t.id}
                                    onClick={() => setOsTheme(t.id)}
                                    className={`w-11 h-11 rounded-full ${t.color} aria-pressed:ring-2 aria-pressed:ring-white aria-pressed:ring-offset-2 aria-pressed:ring-offset-slate-900`}
                                    title={t.id}
                                />
                            ))}
                        </div>
                    </div>
                    </>
                    )}

                    {activeTab === 'system' && (
                        <>
                            <div>
                                <h1 className="text-3xl font-light text-white mb-1">System</h1>
                                <p className="text-gray-400 text-sm">Hardware specifications and storage.</p>
                            </div>

                            {/* System Specs Mockup */}
                            <div className="space-y-4">
                                <h3 className="text-sm font-medium text-gray-300 flex items-center">
                                    <Cpu className="w-4 h-4 mr-2" />
                                    System Information
                                </h3>
                        
                        <div className="bg-gray-800/50 rounded-lg border border-white/5 p-4 space-y-3 text-sm">
                            <div className="flex justify-between">
                                <span className="text-gray-400">Processor</span>
                                <span className="text-gray-200">Neural Engine v4.0</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Installed RAM</span>
                                <span className="text-gray-200">128 GB Unified Memory</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">System Type</span>
                                <span className="text-gray-200">WebOS 64-bit architecture</span>
                            </div>
                            <div className="flex flex-wrap gap-2 justify-between items-center pt-2 mt-2 border-t border-white/5">
                                <span className="text-gray-400 flex items-center"><HardDrive className="w-3.5 h-3.5 mr-1.5"/> Local Storage</span>
                                <button 
                                    onClick={() => {
                                        if (window.confirm("Clear all local storage (Notes, Settings, etc.)?")) {
                                            clearNonConsentBrowserStorage();
                                            window.location.reload();
                                        }
                                    }}
                                    className="min-h-11 px-3 py-1 bg-red-500/20 text-red-300 hover:bg-red-500/30 rounded transition-colors text-xs font-medium"
                                >
                                    Format Drive
                                </button>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate?.('/cli')}
                            className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 transition-colors text-sm font-medium"
                        >
                            <Terminal className="w-4 h-4" /> Open Fullscreen CLI
                        </button>
                        <div className="mt-6 space-y-2">
                            <h3 className="text-sm font-medium text-gray-300">Achievements</h3>
                            {getAchievements().map(a => (
                                <div key={a.id} className={`text-xs px-3 py-2 rounded-lg border ${a.unlocked ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-white/5 bg-white/5 text-gray-500'}`}>
                                    {a.unlocked ? '✓' : '○'} {a.label} — {a.desc}
                                </div>
                            ))}
                        </div>
                            </div>
                        </>
                    )}

                    {activeTab === 'privacy' && (
                        <>
                            <div>
                                <h1 className="text-3xl font-light text-white mb-1">Privacy & Security</h1>
                                <p className="text-gray-400 text-sm">Manage your security settings.</p>
                            </div>
                            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-4 rounded-lg flex items-start space-x-3">
                                <Shield className="w-5 h-5 flex-shrink-0 mt-0.5" />
                                <div className="space-y-3">
                                    <div>
                                        <h4 className="font-medium text-emerald-300 mb-1">Consent & Storage Controls</h4>
                                        <p className="text-sm opacity-80">OS files, notes, wallpapers, and window state are saved to your browser only when Preferences consent is enabled.</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={openPreferences}
                                        className="min-h-11 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                                    >
                                        Manage Cookie & Privacy Preferences
                                    </button>
                                </div>
                            </div>
                        </>
                    )}

                </div>
            </div>
        </div>
    );
};
