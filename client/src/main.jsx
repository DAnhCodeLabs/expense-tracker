import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { StyleProvider } from '@ant-design/cssinjs';
import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './index.css';

dayjs.locale('vi');

const theme = {
  token: {
    motion: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    colorPrimary: '#006fa6',
    colorLink: '#006fa6',
    colorTextBase: '#06263a',
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
    borderRadius: 10,
    controlHeightLG: 44,
    colorTextDescription: '#4b6472',
    colorTextPlaceholder: '#647a87',
  },
  components: {
    Segmented: { trackBg: '#e3ebf1' },
  },
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* layer: đưa kiểu của Ant Design vào @layer antd khai báo trong index.css */}
    <StyleProvider layer>
      <ConfigProvider locale={viVN} theme={theme}>
        <AntdApp>
          <ErrorBoundary>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </ErrorBoundary>
        </AntdApp>
      </ConfigProvider>
    </StyleProvider>
  </StrictMode>,
);
