import React, { useLayoutEffect, useMemo, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';
import { indexArticleHeadings } from '../../utils/extractHeadings.js';

const components = {
  h1: ({ node, ...props }) => <h1 className="text-3xl font-bold text-white mt-8 mb-4" {...props} />,
  h2: ({ node, ...props }) => <h2 className="text-2xl font-semibold text-white mt-7 mb-3 scroll-mt-28" {...props} />,
  h3: ({ node, ...props }) => <h3 className="text-xl font-semibold text-white mt-6 mb-3 scroll-mt-28" {...props} />,
  p: ({ node, ...props }) => <p className="mb-4 last:mb-0" {...props} />,
  ul: ({ node, ...props }) => <ul className="mb-4 list-disc pl-6 space-y-2" {...props} />,
  ol: ({ node, ...props }) => <ol className="mb-4 list-decimal pl-6 space-y-2" {...props} />,
  a: ({ node, ...props }) => <a className="text-emerald-400 hover:text-emerald-300 underline" {...props} />,
  code: ({ node, className, ...props }) => <code className={`markdown-code ${className || ''}`} {...props} />,
  img: ({ node, ...props }) => <img alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" {...props} />,
  blockquote: ({ node, ...props }) => <blockquote className="border-l-4 border-emerald-500 pl-4 italic text-gray-400 mb-4" {...props} />,
};

function headingText(node) {
  return node.value ?? node.children?.map(headingText).join('') ?? '';
}

function structureArticleHeadings({ title }) {
  const normalized = value => value.trim().replace(/\s+/g, ' ').toLowerCase();
  return tree => {
    const first = tree.children[0];
    if (first?.type === 'heading' && first.depth === 1 && normalized(headingText(first)) === normalized(title)) {
      tree.children.shift();
    }
    for (const node of tree.children) {
      if (node.type === 'heading' && node.depth === 1) node.depth = 2;
    }
  };
}

export const MarkdownContent = ({ content, className = '', lang, articleTitle, onHeadings }) => {
  const container = useRef(null);
  const { t } = useTranslation();
  const markdownComponents = useMemo(() => ({
    ...components,
    pre: ({ node, ...props }) => <pre {...props} role="region" tabIndex={0} aria-label={t('a11y.codeBlock', { lng: lang })} className="markdown-pre mb-4 rounded-lg border border-white/10 bg-black/50" />,
    table: ({ children }) => <div className="markdown-table" role="region" tabIndex={0} aria-label={t('a11y.dataTable', { lng: lang })}><table>{children}</table></div>,
  }), [t, lang]);
  useLayoutEffect(() => {
    if (onHeadings) onHeadings(indexArticleHeadings(container.current));
  }, [articleTitle, content, onHeadings]);
  return (
    <div ref={container} lang={lang} className={`reading-content text-gray-300 leading-7 ${className}`}>
      <ReactMarkdown remarkPlugins={articleTitle ? [remarkGfm, [structureArticleHeadings, { title: articleTitle }]] : [remarkGfm]} components={markdownComponents}>
        {content || ''}
      </ReactMarkdown>
    </div>
  );
};
