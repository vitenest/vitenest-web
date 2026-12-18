import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import '@fontsource-variable/funnel-display';
import '@fontsource-variable/funnel-sans';
import './index.css';
import App from './App.jsx';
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
      <HelmetProvider>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </HelmetProvider>
    </ErrorBoundary>
  </StrictMode>,
);
