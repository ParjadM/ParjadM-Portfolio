import React, { useSyncExternalStore } from 'react';
import { Music, Radio, ShieldAlert } from 'lucide-react';
import {
    getConsentState,
    getServerConsentState,
    openPreferences,
    savePreferences,
    subscribeConsent,
} from '../../utils/consentManager.js';

export const MediaPlayerApp = ({ theme }) => {
    // Using a regular 1-hour Lofi mix VOD instead of a live stream, because live streams often block external embedding.
    const VIDEO_ID = 'n61ULEU7CO0'; // Famous Lofi Mix VOD
    const I_FRAME_SRC = `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&mute=0&controls=1&showinfo=0&rel=0&loop=1&playlist=${VIDEO_ID}`;
    const consentState = useSyncExternalStore(subscribeConsent, getConsentState, getServerConsentState);
    const marketingAllowed = Boolean(consentState.categories?.marketing);

    // Note: Due to browser autoplay policies and YouTube iframe API limitations, 
    // a pure custom UI overlaying a YouTube iframe requires the YouTube IFrame API.
    // To keep this lightweight and reliable, we will embed the iframe directly 
    // and style the container around it to look like a native media player.

    return (
        <div className="flex flex-col h-full w-full bg-gray-950 text-white overflow-hidden">
            {/* Header */}
            <div className="flex items-center px-4 py-3 bg-gray-900 border-b border-white/5">
                <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center mr-3">
                    <Music className="w-4 h-4 text-indigo-400" />
                </div>
                <div>
                    <h3 className="text-sm font-semibold">Lofi Radio</h3>
                    <p className="text-xs text-gray-400">beats to relax/study to</p>
                </div>
                <div className="ml-auto">
                    <Radio className="w-5 h-5 text-red-500 opacity-80" />
                </div>
            </div>

            {/* Video Container */}
            <div className="flex-1 bg-black relative">
                {marketingAllowed ? (
                    <iframe
                        width="100%"
                        height="100%"
                        src={I_FRAME_SRC}
                        title="Lofi Radio"
                        frameBorder="0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="absolute inset-0 w-full h-full"
                    ></iframe>
                ) : (
                    <div
                        data-testid="mediaplayer-consent-gate"
                        className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-950 p-6 text-center"
                    >
                        <ShieldAlert className="h-8 w-8 text-amber-400" />
                        <h4 className="text-sm font-semibold text-white">Lofi Radio Blocked Until Marketing Consent</h4>
                        <p className="max-w-sm text-xs text-gray-400">
                            Embedded audio streams via YouTube (youtube-nocookie.com). Enable Marketing consent to connect.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <button
                                type="button"
                                onClick={() => savePreferences({ ...consentState.categories, marketing: true })}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                            >
                                Enable Marketing & Play
                            </button>
                            <button
                                type="button"
                                onClick={openPreferences}
                                className="rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-gray-200 hover:bg-white/10"
                            >
                                Privacy Preferences
                            </button>
                        </div>
                    </div>
                )}
            </div>
            
            {/* Fake bottom controls for aesthetic (actual controls are in iframe) */}
            <div className="h-2 w-full bg-gray-800">
                <div className="h-full bg-indigo-500 w-1/3 animate-pulse" />
            </div>
        </div>
    );
};
