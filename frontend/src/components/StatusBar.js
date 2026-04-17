/**
 * StatusBar.js
 * Persistent bottom bar that shows success messages and errors.
 */

import React from 'react';
import './StatusBar.css';

function StatusBar({ message, error, onClearError }) {
  if (!message && !error) return null;

  return (
    <div className={`status-bar ${error ? 'status-error' : 'status-ok'}`}>
      <span className="status-icon">{error ? '✕' : '✓'}</span>
      <span className="status-text">{error || message}</span>
      {error && (
        <button className="status-close" onClick={onClearError} aria-label="Dismiss error">
          ✕
        </button>
      )}
    </div>
  );
}

export default StatusBar;
