import { Component, Fragment, type ReactNode } from 'react';

interface Props {
  /** When it changes (a different route), a failed section tries again. */
  resetKey?: string;
  children: ReactNode;
}
interface State {
  failed: boolean;
  attempt: number;
}

// Contains a crash with a clear message instead of a blank page. "Reintentar" remounts the
// children through a new key, so their state starts fresh.
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  override componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.retry();
  }

  private readonly retry = () => {
    this.setState((state) => ({ failed: false, attempt: state.attempt + 1 }));
  };

  override render() {
    if (this.state.failed) {
      return (
        <div className="problem" role="alert">
          <p>Algo falló en esta sección.</p>
          <button type="button" className="btn" onClick={this.retry}>
            Reintentar
          </button>
        </div>
      );
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}
