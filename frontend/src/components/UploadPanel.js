/**
 * UploadPanel.js
 * Handles file selection (click or drag-and-drop) and triggers the OCR upload.
 */

import React, { useRef, useState, useCallback } from 'react';
import './UploadPanel.css';

function UploadPanel({ selectedFile, onFileSelect, onUpload, isLoading }) {
  const fileInputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // ── Drag-and-Drop Handlers ─────────────────────────────────────────────

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === 'application/pdf') {
      onFileSelect(file);
    }
  }, [onFileSelect]);

  // ── File Input Handler ─────────────────────────────────────────────────

  const handleFileChange = useCallback((e) => {
    const file = e.target.files?.[0];
    if (file) onFileSelect(file);
  }, [onFileSelect]);

  // ── Helpers ────────────────────────────────────────────────────────────

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="upload-panel">
      {/* Drag-and-drop zone */}
      <div
        className={`drop-zone ${isDragOver ? 'drag-over' : ''} ${selectedFile ? 'has-file' : ''}`}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
        aria-label="Upload PDF"
      >
        {/* Hidden native file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          onChange={handleFileChange}
          style={{ display: 'none' }}
          aria-hidden="true"
        />

        {selectedFile ? (
          /* File selected state */
          <div className="file-info">
            <span className="file-icon">📄</span>
            <div className="file-details">
              <span className="file-name">{selectedFile.name}</span>
              <span className="file-size">{formatFileSize(selectedFile.size)}</span>
            </div>
            <button
              className="change-file-btn"
              onClick={(e) => { e.stopPropagation(); onFileSelect(null); }}
              title="Remove file"
            >
              ✕
            </button>
          </div>
        ) : (
          /* Empty state */
          <div className="drop-prompt">
            <div className="drop-icon">⬆</div>
            <p className="drop-title">Drop a PDF here</p>
            <p className="drop-sub">or click to browse</p>
            <p className="drop-note">Scanned / image-based PDFs only · Multi-page supported</p>
          </div>
        )}
      </div>

      {/* Action button */}
      <div className="upload-actions">
        <button
          className="btn btn-primary upload-btn"
          onClick={onUpload}
          disabled={!selectedFile || isLoading}
        >
          {isLoading ? (
            <>
              <span className="btn-spinner" />
              Processing…
            </>
          ) : (
            '▶ Extract Text via OCR'
          )}
        </button>

        <ul className="upload-hints">
          <li>OCR works best on clear, high-contrast scans</li>
          <li>Large PDFs may take 30–60 seconds</li>
          <li>Multi-page PDFs are fully supported</li>
        </ul>
      </div>
    </div>
  );
}

export default UploadPanel;
