import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('頁面渲染發生錯誤：', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            maxWidth: 420,
            margin: '15vh auto',
            padding: '24px 20px',
            textAlign: 'center',
            fontFamily: 'inherit',
          }}
        >
          <h2 style={{ marginBottom: 12 }}>畫面暫時出了問題</h2>
          <p style={{ marginBottom: 16, lineHeight: 1.6 }}>
            請重新整理頁面再試一次；若持續發生，請直接向店家點餐。
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ padding: '10px 20px', cursor: 'pointer' }}
          >
            重新整理
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
