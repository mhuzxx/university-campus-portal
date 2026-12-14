import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles.css';
import App from './App.jsx';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('University render error:', error, info); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="page-stage"><section className="content-card" style={{margin:'8vh auto',maxWidth:650}}>
      <h1>University — display error</h1>
      <p>React had a rendering issue. You can read the exact error below, or open the offline preview.</p>
      <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{String(this.state.error.message || this.state.error)}</pre>
      <p><a href="./preview.html">Open UI preview</a> · <button type="button" onClick={() => window.location.reload()}>Reload</button></p>
    </section></div>;
  }
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <ErrorBoundary>
        <HashRouter><App /></HashRouter>
      </ErrorBoundary>
    </React.StrictMode>
  );
} else { throw new Error('Missing #root element in index.html'); }
