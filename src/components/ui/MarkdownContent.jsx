import React, { useLayoutEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { indexArticleHeadings } from '../../utils/extractHeadings.js';

const components = {
  h1: ({ node, ...props }) => <h1 className="text-3xl font-bold text-white mt-8 mb-4" {...props} />,
  h2: ({ node, ...props }) => <h2 className="text-2xl font-semibold text-white mt-7 mb-3 scroll-mt-28" {...props} />,
  h3: ({ node, ...props }) => <h3 className="text-xl font-semibold text-white mt-6 mb-3 scroll-mt-28" {...props} />,
  p: ({ node, ...props }) => <p className="mb-4 last:mb-0" {...props} />,
  ul: ({ node, ...props }) => <ul className="mb-4 list-disc pl-6 space-y-2" {...props} />,
  ol: ({ node, ...props }) => <ol className="mb-4 list-decimal pl-6 space-y-2" {...props} />,
  a: ({ node, ...props }) => <a className="text-emerald-400 hover:text-emerald-300 underline" {...props} />,
  pre: ({ node, ...props }) => <pre className="markdown-pre mb-4 rounded-lg border border-white/10 bg-black/50" {...props} />,
  code: ({ node, className, ...props }) => <code className={`markdown-code ${className || ''}`} {...props} />,
  table: ({ children }) => <div className="markdown-table"><table>{children}</table></div>,
  blockquote: ({ node, ...props }) => <blockquote className="border-l-4 border-emerald-500 pl-4 italic text-gray-400 mb-4" {...props} />,
};

export const MarkdownContent = ({ content, className = '', lang, onHeadings }) => {
  const container = useRef(null);
  useLayoutEffect(() => {
    if (onHeadings) onHeadings(indexArticleHeadings(container.current));
  }, [content, onHeadings]);
  return (
    <div ref={container} lang={lang} className={`reading-content text-gray-300 leading-7 ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content || ''}
      </ReactMarkdown>
    </div>
  );
};
