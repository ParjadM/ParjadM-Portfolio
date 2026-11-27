import React, { useEffect, useRef } from 'react';
import { getAccent } from '../../utils/themeTokens.js';

export const GlassCard = ({ children, className = '', theme = 'green', onMouseEnter, onMouseLeave, onClick }) => {
  const frame = useRef(null);
  const pointer = useRef(null);
  const card = useRef(null);
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);
  const accent = getAccent(theme);
  const gradientClass = accent.gradientBorder;

  const handleMouseMove = (e) => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    pointer.current = { x: e.clientX, y: e.clientY };
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const node = card.current;
      if (!node || !pointer.current) return;
      const rect = node.getBoundingClientRect();
      node.style.setProperty('--glow-x', `${pointer.current.x - rect.left}px`);
      node.style.setProperty('--glow-y', `${pointer.current.y - rect.top}px`);
    });
  };

  return (
    <div ref={card}
      className={`glass-card relative bg-white/[0.03] backdrop-blur-xl backdrop-saturate-150 rounded-2xl border border-white/10 shadow-[0_8px_28px_0_rgba(0,0,0,0.28)] transition-all duration-300 hover:border-white/20 hover:bg-white/[0.06] hover:shadow-[0_12px_32px_0_rgba(0,0,0,0.34)] group overflow-hidden ${className}`}
      onMouseMove={handleMouseMove}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      {/* Interactive Radial Gradient */}
      <div 
        className="pointer-events-none absolute -inset-px rounded-2xl opacity-0 transition duration-500 group-hover:opacity-100"
        style={{
          background: `radial-gradient(600px circle at var(--glow-x, 0px) var(--glow-y, 0px), rgba(255,255,255,0.06), transparent 40%)`,
        }}
      />

      {/* Animated Gradient Border */}
      <div className={`absolute inset-0 rounded-2xl bg-gradient-to-r ${gradientClass} opacity-0 group-hover:opacity-20 transition-opacity duration-500 pointer-events-none`} style={{ padding: '1px' }}>
        <div className="w-full h-full bg-transparent rounded-2xl"></div>
      </div>
      
      {/* Glass Reflection Effect */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/[0.15] via-white/[0.02] to-transparent opacity-40 group-hover:opacity-80 transition-opacity duration-500 pointer-events-none"></div>
      
      {/* Subtle Neon Glow Effect */}
      <div className={`absolute inset-0 rounded-2xl bg-gradient-to-r ${gradientClass} opacity-0 group-hover:opacity-[0.08] blur-xl transition-all duration-500 pointer-events-none`}></div>
      
      {/* Content */}
      <div className="relative z-10 transition-all duration-500 group-hover:drop-shadow-md">
        {children}
      </div>
    </div>
  );
};
