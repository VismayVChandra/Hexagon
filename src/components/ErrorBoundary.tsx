import { Component, type ErrorInfo, type ReactNode } from 'react';
import { analytics } from '../cloud/analytics';
import { isChunkLoadError, takeAutoReload } from '../lib/appErrors';
import { Bee } from './Bee';

interface Props {
  children: ReactNode;
  /** When this changes (for example the route), a shown error is cleared so moving to another screen works again. */
  resetKey?: string;
  /** Show the short version, for use around one screen instead of the whole app. */
  compact?: boolean;
}

interface State {
  error: Error | null;
}

const reload = () => window.location.reload();

/**
 * Catches a screen that breaks, so a bug shows a calm message and a way out instead of a blank page.
 * A piece of the app that has gone missing after an update gets one automatic reload instead.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isChunkLoadError(error)) {
      let store: Storage | null = null;
      try {
        store = sessionStorage;
      } catch {
        /* no storage: show the message instead of reloading */
      }
      if (takeAutoReload(store)) {
        reload();
        return;
      }
    } else {
      analytics.track('app_error');
    }
    // Kept for whoever is fixing it; nothing is sent anywhere.
    console.error('Hexagon screen error:', error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const missing = isChunkLoadError(error);
    return (
      <div className={`crash${this.props.compact ? ' crash-compact' : ''}`} role="alert">
        <Bee pose="sad" size={this.props.compact ? 84 : 112} />
        <h1 className="crash-title">{missing ? 'Hexagon just updated' : 'Something went wrong on this screen'}</h1>
        <p className="muted">
          {missing ? 'Reload to pick up the new version.' : 'Your study data is safe. Try again, or reload the app, and if it keeps happening, tell the person who shared Hexagon with you.'}
        </p>
        <div className="crash-actions">
          <button type="button" className="btn btn-primary" onClick={reload}>
            Reload the app
          </button>
          {!missing && (
            <button type="button" className="btn btn-quiet" onClick={() => this.setState({ error: null })}>
              Try again
            </button>
          )}
          <a className="btn btn-quiet" href="./">
            Go to Home
          </a>
        </div>
      </div>
    );
  }
}
