/**
 * EditorPanel.js
 * Displays the OCR-extracted text in an editable textarea.
 * Provides stats (word count, char count, pages) and a "Generate PDF" button.
 */

import React, { useMemo } from 'react';
import './EditorPanel.css';

function EditorPanel({ text, pageCount, onTextChange, onGenerate, isGenerating }) {

  // ── Computed stats ─────────────────────────────────────────────────────

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = trimmed.length;
    const lines = text.split('\n').length;
    return { words, chars, lines };
  }, [text]);

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="editor-panel">
      {/* Toolbar */}
      <div className="editor-toolbar">
        <div className="toolbar-left">
          <span className="toolbar-label">EXTRACTED TEXT</span>
          <div className="stats-row">
            <span className="stat">
              <span className="stat-val">{pageCount}</span> page{pageCount !== 1 ? 's' : ''}
            </span>
            <span className="stat-sep">·</span>
            <span className="stat">
              <span className="stat-val">{stats.words.toLocaleString()}</span> words
            </span>
            <span className="stat-sep">·</span>
            <span className="stat">
              <span className="stat-val">{stats.chars.toLocaleString()}</span> chars
            </span>
          </div>
        </div>

        <div className="toolbar-right">
          <button
            className="btn btn-primary generate-btn"
            onClick={onGenerate}
            disabled={isGenerating || !text.trim()}
          >
            {isGenerating ? (
              <>
                <span className="btn-spinner-dark" />
                Building PDF…
              </>
            ) : (
              '⬇ Generate PDF'
            )}
          </button>
        </div>
      </div>

      {/* Editor area */}
      <div className="editor-container">
        <textarea
          className="editor-textarea"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          spellCheck={true}
          placeholder="No text extracted yet…"
          aria-label="Extracted and editable document text"
        />
      </div>

      {/* Footer hint */}
      <div className="editor-footer">
        <span>Edit the text above, then click <strong>Generate PDF</strong> to export.</span>
        <span>Line breaks and page markers are preserved in the output.</span>
      </div>
    </div>
  );
}

export default EditorPanel;
