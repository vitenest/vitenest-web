import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/hanken-grotesk';
import './index.css';
import App from './App.jsx';
import { ContentProvider } from './context/ContentContext';
import { ThemeProvider } from './context/ThemeContext';

class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error', error, errorInfo);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="page notice">
        <h1>Something went wrong</h1>
        <p>This page could not be shown. Reloading usually fixes it.</p>
        <button className="btn-primary" onClick={() => window.location.reload()}>Reload page</button>
      </main>
    );
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <ContentProvider>
          <App />
        </ContentProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
);
