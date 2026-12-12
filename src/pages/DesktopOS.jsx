import React, { Suspense, useState, useEffect, useCallback, useRef } from 'react';
import './DesktopOS.css';
import { OsDock } from '../components/os/OsDock.jsx';
import { OsHome } from '../components/os/OsHome.jsx';
import { OsAppIcon } from '../components/os/OsAppIcon.jsx';
import { useAssistantVoice } from '../components/os/useAssistantVoice.js';
import { useLocalizedNavigate } from '../utils/useLocalizedNavigate.js';
import { useTranslation } from 'react-i18next';
import { Window } from '../components/ui/Window.jsx';
import {
    Activity, Bot, Calculator, Camera, CloudSun, Code, Compass, FileEdit, FileText, Folder, Gamepad2,
    Globe, Loader2, Monitor, Music, Newspaper, Settings, Store, Terminal, Video,
} from 'lucide-react';
import { SEO } from '../components/SEO.jsx';
import { OsBootScreen } from '../components/os/OsBootScreen.jsx';
import { OsNotifications } from '../components/os/OsNotifications.jsx';
import { loadFileSystem, saveFileSystem } from '../os/filesystem.js';
import { onLaunchApp, onOpenFile, consumePendingLaunch } from '../os/events.js';
import { unlockAchievement } from '../os/achievements.js';
import { pushRecentApp } from '../os/session.js';
import { haptic } from '../utils/haptics.js';
import {
    readPreferenceSession,
    readPreferenceStorage,
    writePreferenceSession,
    writePreferenceStorage,
} from '../utils/consentStorage.js';

const Notepad = React.lazy(() => import('../components/os/Notepad.jsx').then(module => ({ default: module.Notepad })));
const BrowserApp = React.lazy(() => import('../components/os/BrowserApp.jsx').then(module => ({ default: module.BrowserApp })));
const CalculatorApp = React.lazy(() => import('../components/os/CalculatorApp.jsx').then(module => ({ default: module.CalculatorApp })));
const WeatherApp = React.lazy(() => import('../components/os/WeatherApp.jsx').then(module => ({ default: module.WeatherApp })));
const SettingsApp = React.lazy(() => import('../components/os/SettingsApp.jsx').then(module => ({ default: module.SettingsApp })));
const MediaPlayerApp = React.lazy(() => import('../components/os/MediaPlayerApp.jsx').then(module => ({ default: module.MediaPlayerApp })));
const SnakeGameApp = React.lazy(() => import('../components/os/SnakeGameApp.jsx').then(module => ({ default: module.SnakeGameApp })));
const CameraApp = React.lazy(() => import('../components/os/CameraApp.jsx').then(module => ({ default: module.CameraApp })));
const AIAssistantApp = React.lazy(() => import('../components/os/AIAssistantApp.jsx').then(module => ({ default: module.AIAssistantApp })));
const FileSystemApp = React.lazy(() => import('../components/os/FileSystemApp.jsx').then(module => ({ default: module.FileSystemApp })));
const YoutubeApp = React.lazy(() => import('../components/os/YoutubeApp.jsx').then(module => ({ default: module.YoutubeApp })));
const TerminalApp = React.lazy(() => import('../components/os/TerminalApp.jsx').then(module => ({ default: module.TerminalApp })));
const TaskManagerApp = React.lazy(() => import('../components/os/TaskManagerApp.jsx').then(module => ({ default: module.TaskManagerApp })));
const NativePortfolio = React.lazy(() => import('../components/os/NativeSiteApps.jsx').then(m => ({ default: m.PortfolioApp })));
const NativeProjects = React.lazy(() => import('../components/os/NativeSiteApps.jsx').then(m => ({ default: m.ProjectsApp })));
const NativeBlog = React.lazy(() => import('../components/os/NativeSiteApps.jsx').then(m => ({ default: m.BlogApp })));
const NativeStats = React.lazy(() => import('../components/os/NativeSiteApps.jsx').then(m => ({ default: m.StatsApp })));
const NativeTechNews = React.lazy(() => import('../components/os/NativeSiteApps.jsx').then(m => ({ default: m.TechNewsApp })));
const AppStoreApp = React.lazy(() => import('../components/os/AppStoreApp.jsx').then(m => ({ default: m.AppStoreApp })));

const APPS = [
    { id: 'browser', title: 'Web Browser', icon: <Compass className="w-4 h-4 text-blue-500" />, component: BrowserApp },
    { id: 'filesystem', title: 'File Explorer', icon: <Folder className="w-4 h-4 text-yellow-500" />, component: FileSystemApp },
    { id: 'youtube', title: 'YouTube', icon: <Video className="w-4 h-4 text-red-500" />, component: YoutubeApp },
    { id: 'assistant', title: 'AI Assistant', icon: <Bot className="w-4 h-4 text-emerald-500" />, component: AIAssistantApp, defaultSize: { width: 470, height: 560 } },
    { id: 'camera', title: 'Camera', icon: <Camera className="w-4 h-4 text-pink-500" />, component: CameraApp },
    { id: 'settings', title: 'Settings', icon: <Settings className="w-4 h-4 text-gray-400" />, component: SettingsApp, defaultSize: { width: 660, height: 570 } },
    { id: 'portfolio', title: 'Portfolio Home', icon: <Globe className="w-4 h-4 text-blue-400" />, component: NativePortfolio },
    { id: 'projects', title: 'Projects', icon: <Folder className="w-4 h-4 text-amber-400" />, component: NativeProjects },
    { id: 'blog', title: 'Blog', icon: <FileText className="w-4 h-4 text-emerald-400" />, component: NativeBlog },
    { id: 'calculator', title: 'Calculator', icon: <Calculator className="w-4 h-4 text-orange-400" />, component: CalculatorApp, defaultSize: { width: 380, height: 510 } },
    { id: 'weather', title: 'Weather', icon: <CloudSun className="w-4 h-4 text-sky-400" />, component: WeatherApp },
    { id: 'music', title: 'Media Player', icon: <Music className="w-4 h-4 text-purple-500" />, component: MediaPlayerApp },
    { id: 'snake', title: 'Snake Game', icon: <Gamepad2 className="w-4 h-4 text-green-500" />, component: SnakeGameApp, defaultSize: { width: 600, height: 650 } },
    { id: 'terminal', title: 'Command Prompt', icon: <Terminal className="w-4 h-4 text-emerald-400" />, component: TerminalApp },
    { id: 'notepad', title: 'Notepad', icon: <FileEdit className="w-4 h-4 text-purple-400" />, component: Notepad },
    { id: 'news', title: 'Tech Hub', icon: <Newspaper className="w-4 h-4 text-pink-400" />, component: NativeTechNews },
    { id: 'stats', title: 'Stats & ClickUp', icon: <Activity className="w-4 h-4 text-red-400" />, component: NativeStats },
    { id: 'taskmanager', title: 'Task Manager', icon: <Monitor className="w-4 h-4 text-cyan-400" />, component: TaskManagerApp },
    { id: 'appstore', title: 'App Store', icon: <Store className="w-4 h-4 text-sky-400" />, component: AppStoreApp, defaultSize: { width: 720, height: 560 } },
    { id: 'github', title: 'GitHub', icon: <Code className="w-4 h-4 text-white" />, url: 'https://github.com/ParjadM' },
];

const loadSavedWindows = () => {
    try {
        const saved = JSON.parse(readPreferenceStorage('os_windows') || '[]');
        return saved.filter(w => APPS.some(a => a.id === w.id && a.component))
            .map(({ id, isMinimized }, index) => ({ id, isMinimized: !!isMinimized, zIndex: index + 1 }));
    } catch {
        return [];
    }
};

function useMedia(query) {
    const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const media = window.matchMedia(query);
        const update = () => setMatches(media.matches);
        media.addEventListener('change', update);
        update();
        return () => media.removeEventListener('change', update);
    }, [query]);
    return matches;
}

function foreground(windows, id, mobile) {
    const nextZ = Math.max(0, ...windows.map(w => w.zIndex)) + 1;
    const updated = windows.map(w => {
        if (w.id === id) return { ...w, isMinimized: false, zIndex: nextZ };
        return mobile ? { ...w, isMinimized: true } : w;
    });
    if (!updated.some(w => w.id === id)) updated.push({ id, zIndex: nextZ, isMinimized: false });
    return updated;
}

export const DesktopOS = () => {
    const navigate = useLocalizedNavigate();
    const { t } = useTranslation();
    const apps = APPS.map(app => ({ ...app, label: t(`os.labels.${app.id}`, app.title) }));
    const [windows, setWindows] = useState(loadSavedWindows);
    const stage = useRef(null);
    const [bounds, setBounds] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
    const [widgetClosed, setWidgetClosed] = useState(false);
    const [wallpaper, setWallpaper] = useState(() => readPreferenceStorage('os_wallpaper') || 'orbit');
    const [osTheme, setOsTheme] = useState(() => readPreferenceStorage('os_theme') || 'emerald');
    const [isOsBooted, setIsOsBooted] = useState(() => readPreferenceSession('os_booted') === '1');
    const [switchIndex, setSwitchIndex] = useState(null);
    const [notepadFile, setNotepadFile] = useState(null);
    const [photos, setPhotos] = useState([]);
    const [fileSystem, setFileSystem] = useState(loadFileSystem);
    const mobile = useMedia('(max-width: 767px), (max-height: 499px)');
    const wide = useMedia('(min-width: 1024px) and (min-height: 550px) and (min-aspect-ratio: 6/5)');
    const targets = [...windows].sort((a, b) => b.zIndex - a.zIndex);
    const activeId = targets.find(w => !w.isMinimized)?.id;
    const voice = useAssistantVoice(activeId === 'assistant');

    useEffect(() => {
        const observer = new ResizeObserver(([{ contentRect }]) => setBounds(contentRect));
        observer.observe(stage.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!mobile) return;
        setWindows(prev => {
            const top = Math.max(...prev.filter(w => !w.isMinimized).map(w => w.zIndex));
            return prev.map(w => w.zIndex === top ? w : { ...w, isMinimized: true });
        });
    }, [mobile]);

    useEffect(() => {
        const prev = document.documentElement.style.overscrollBehaviorY;
        document.documentElement.style.overscrollBehaviorY = 'contain';
        return () => { document.documentElement.style.overscrollBehaviorY = prev; };
    }, []);

    useEffect(() => { writePreferenceStorage('os_wallpaper', wallpaper); }, [wallpaper]);
    useEffect(() => { writePreferenceStorage('os_theme', osTheme); }, [osTheme]);
    useEffect(() => { saveFileSystem(fileSystem); }, [fileSystem]);
    useEffect(() => {
        const ordered = [...windows].sort((a, b) => a.zIndex - b.zIndex);
        writePreferenceStorage('os_windows', JSON.stringify(ordered.map(({ id, isMinimized }) => ({ id, isMinimized }))));
    }, [windows]);

    useEffect(() => {
        const saved = readPreferenceStorage('os_camera_photos');
        if (saved) {
            try { setPhotos(JSON.parse(saved)); } catch (e) {}
        }
    }, []);

    useEffect(() => {
        setFileSystem(prev => {
            const newFs = JSON.parse(JSON.stringify(prev));
            const users = newFs.children.find(c => c.name === 'Users');
            const guest = users?.children.find(c => c.name === 'Guest');
            const pictures = guest?.children.find(c => c.name === 'Pictures');
            if (pictures) {
                pictures.children = photos.map(p => ({
                    name: `Snapshot-${p.id}.jpg`,
                    type: 'image',
                    url: p.url
                }));
            }
            return newFs;
        });
    }, [photos]);

    const openApp = useCallback((id) => {
        const app = APPS.find(a => a.id === id);
        if (!app) return;
        haptic();
        if (app.url) {
            window.open(app.url, '_blank', 'noopener,noreferrer');
            return;
        }
        setWindows(prev => foreground(prev, id, mobile));
        pushRecentApp(id);
        unlockAchievement('used_gui');
    }, [mobile]);

    useEffect(() => {
        if (!isOsBooted) return;
        unlockAchievement('first_boot');
        writePreferenceSession('os_booted', '1');
        const pending = consumePendingLaunch();
        if (pending?.appId) openApp(pending.appId);
    }, [isOsBooted, openApp]);

    useEffect(() => onLaunchApp(({ appId }) => openApp(appId)), [openApp]);
    useEffect(() => onOpenFile(({ file, appId }) => {
        if (appId === 'notepad' || file?.type === 'file') {
            setNotepadFile(file);
            openApp('notepad');
        }
    }), [openApp]);

    const closeApp = id => {
        if (id === 'terminal') setWidgetClosed(true);
        setWindows(prev => prev.filter(w => w.id !== id));
    };
    const minimize = id => setWindows(prev => prev.map(w => w.id === id ? { ...w, isMinimized: true } : w));
    const focus = id => setWindows(prev => foreground(prev, id, mobile));
    const toggle = id => activeId === id ? minimize(id) : focus(id);
    const exit = () => navigate('/');

    useEffect(() => {
        const onKeyDown = event => {
            if (event.key === 'Escape') setSwitchIndex(null);
            if (!targets.length || document.querySelector('dialog[open]')) return;
            if (event.altKey && (event.key === 'Tab' || event.key === '`')) {
                event.preventDefault();
                setSwitchIndex(i => ((i ?? 0) + 1) % targets.length);
            }
        };
        const onKeyUp = event => {
            if (event.key !== 'Alt' || switchIndex === null) return;
            if (targets[switchIndex]) focus(targets[switchIndex].id);
            setSwitchIndex(null);
        };
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    });

    const createFileSystemItem = (type) => {
        setFileSystem(prev => {
            const newFs = JSON.parse(JSON.stringify(prev));
            const users = newFs.children.find(c => c.name === 'Users');
            const guest = users?.children.find(c => c.name === 'Guest');
            const docs = guest?.children.find(c => c.name === 'Documents');
            if (docs) {
                if (type === 'folder') {
                    const name = `New Folder ${docs.children.length + 1}`;
                    docs.children.push({ name, type: 'folder', children: [] });
                } else if (type === 'file') {
                    const name = `New Document ${docs.children.length + 1}.txt`;
                    docs.children.push({ name, type: 'file', content: '' });
                }
            }
            return newFs;
        });
        openApp('filesystem');
    };

    const menuItems = {
        newFolder: () => createFileSystemItem('folder'),
        newDocument: () => createFileSystemItem('file'),
        openTerminal: () => openApp('terminal'),
        openCli: () => navigate('/cli'),
        changeWallpaper: () => setWallpaper(wallpaper === 'orbit' ? 'blobs' : wallpaper === 'blobs' ? 'solid' : 'orbit'),
        closeAll: () => { setWidgetClosed(true); setWindows([]); },
    };

    // Keep the same keyed Terminal mounted when it expands out of the desktop widget.
    const showWidget = wide && !widgetClosed && !windows.some(w => w.id === 'terminal');
    const visibleWindows = showWidget ? [...windows, { id: 'terminal', widget: true, zIndex: 0 }] : windows;
    const osState = { wallpaper, setWallpaper, fileSystem, setFileSystem, osTheme, setOsTheme, openApp,
        windows, APPS: apps, notepadFile, setNotepadFile, navigate };

    return (
        <div className="os-shell" data-wide={wide} data-accent={osTheme}>
            <SEO titleKey="seo.osTitle" descriptionKey="seo.osDesc" />
            <h1 className="sr-only">{t('explore.links.os.label')}</h1>
            {!isOsBooted && <OsBootScreen onComplete={() => setIsOsBooted(true)} fastBoot={mobile} />}
            <OsNotifications />
            <div className="os-desktop" inert={isOsBooted ? undefined : ''}>
                <OsHome apps={apps} wide={wide} covered={mobile && !!activeId} wallpaper={wallpaper} osTheme={osTheme}
                    openApp={openApp} voice={voice} exit={exit} menuItems={menuItems} />

                <div className="os-windows" ref={stage}>
                    {visibleWindows.map(({ id, isMinimized, zIndex, widget }) => {
                        const app = apps.find(a => a.id === id);
                        const App = app.component;
                        return (
                            <Window key={id} id={id} title={app.label} icon={<OsAppIcon id={id} icon={app.icon} />}
                                screen={bounds} mobile={mobile} isMinimized={isMinimized} isFocused={activeId === id} zIndex={zIndex}
                                widget={widget} onExpand={() => openApp(id)}
                                onClose={closeApp} onMinimize={widget ? () => {
                                    setWindows(prev => [...prev, { id, zIndex: 0, isMinimized: true }]);
                                } : minimize}
                                onFocus={focus} defaultSize={app.defaultSize}>
                                <Suspense fallback={<div className="h-full grid place-items-center">
                                    <Loader2 className="animate-spin" aria-label={t('os.loading')} />
                                </div>}>
                                    <App theme={osTheme} osState={osState} widget={widget}
                                        isFocused={activeId === id} voice={id === 'assistant' ? voice : undefined} />
                                </Suspense>
                            </Window>
                        );
                    })}
                </div>

                <OsDock apps={apps} windows={windows} activeId={activeId} openApp={openApp} toggle={toggle} exit={exit} />
                {switchIndex !== null && (
                    <div className="os-switcher" onClick={() => setSwitchIndex(null)}>
                        {targets.map((win, index) => {
                            const app = apps.find(a => a.id === win.id);
                            return (
                                <button key={win.id} className="os-shortcut" aria-pressed={index === switchIndex}
                                    onClick={() => focus(win.id)}>
                                    <span className="os-tile"><OsAppIcon id={app.id} icon={app.icon} /></span>
                                    {app.label}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default DesktopOS;
