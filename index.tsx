import '@fontsource/inter/latin-300.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AlertProvider } from './components/GlobalAlert';
import { ThemeProvider } from './contexts/ThemeContext';
import { APP_NAME, COPYRIGHT_TEXT, OFFICIAL_WEBSITE_URL } from './constants/brand.ts';
import { APP_VERSION } from './constants/links';

console.log(
  `%c ${APP_NAME} v${APP_VERSION} %c\n` +
  `%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━%c\n` +
  `  🎬 AI 漫剧生成平台\n` +
  `  🏠 默认平台: ${OFFICIAL_WEBSITE_URL}\n` +
  `  ${COPYRIGHT_TEXT}\n` +
  `%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━%c`,
  'background: #0f766e; color: #fff; font-size: 14px; font-weight: bold; padding: 4px 12px; border-radius: 4px;',
  '',
  'color: #0f766e;', '',
  'color: #0f766e;', ''
);

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AlertProvider>
          <App />
        </AlertProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
