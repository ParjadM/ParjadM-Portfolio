import React from 'react';
import { useTranslation } from 'react-i18next';
import { openChatbot, buildProjectPageContext } from '../utils/chatbotEvents.js';
import { getAccent } from '../utils/themeTokens.js';

export function ProjectAskAi({ project, theme = 'green' }) {
  const { t } = useTranslation();
  const accentTokens = getAccent(theme);
  const accent = `${accentTokens.text300} ${accentTokens.btnIdle}`;

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    openChatbot({
      message: t('chatbot.projectQuestion', { title: project.title }),
      pageContext: buildProjectPageContext(project),
      autoSend: true,
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-haspopup="dialog"
      className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors ${accent}`}
      aria-label={t('chatbot.askProjectLabel', { title: project.title })}
    >
      {t('chatbot.askProject')}
    </button>
  );
}
