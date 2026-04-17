/**
 * App.js — Root component for the Scanned PDF Editor.
 * Manages global state and renders child components.
 */

import React, { useState, useCallback } from 'react';
import axios from 'axios';
import UploadPanel from './components/UploadPanel';
import EditorPanel from './components/EditorPanel';
import StatusBar from './components/StatusBar';
import './App.css';

// Base URL of the FastAPI backend
const API_BASE = 'http://localhost:8000';

/**
 * Application states:
 *  "idle"       → nothing uploaded yet
 *  "uploading"  → file is being sent / OCR running
 *  "editing"    → OCR done; user can edit text
 *  "generating" → PDF generation in progress
 */

function App() {
  const [appState, setAppState] = useState('idle');
  const [selectedFile, setSelectedFile] = useState(null);
  const [extractedText, setExtractedText] = useState('');
  const [pageCount, setPageCount] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // ── Upload & OCR ───────────────────────────────────────────────────────────

  /**
   * Called when the user clicks "Extract Text".
   * Sends the PDF to POST /upload and stores the returned text.
   */
  const handleUpload = useCallback(async (file) => {
    if (!file) {
      setErrorMessage('Please select a PDF file first.');
      return;
    }

    setAppState('uploading');
    setErrorMessage('');
    setStatusMessage('Converting PDF pages to images…');

    const formData = new FormData();
    formData.append('file', file);

    try {
      setStatusMessage('Running OCR — this may take a moment for large PDFs…');
      const response = await axios.post(`${API_BASE}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120_000, // 2-minute timeout for slow OCR
      });

      const { text, page_count } = response.data;
      setExtractedText(text);
      setPageCount(page_count);
      setAppState('editing');
      setStatusMessage(`OCR complete — ${page_count} page${page_count !== 1 ? 's' : ''} extracted.`);
    } catch (err) {
      setAppState('idle');
      const detail =
        err.response?.data?.detail ||
        err.message ||
        'Upload failed. Make sure the backend is running.';
      setErrorMessage(detail);
      setStatusMessage('');
    }
  }, []);

  // ── PDF Generation ─────────────────────────────────────────────────────────

  /**
   * Called when the user clicks "Generate PDF".
   * POSTs the edited text to /generate and triggers a file download.
   */
  const handleGenerate = useCallback(async () => {
    if (!extractedText.trim()) {
      setErrorMessage('There is no text to export.');
      return;
    }

    setAppState('generating');
    setErrorMessage('');
    setStatusMessage('Building PDF…');

    try {
      const response = await axios.post(
        `${API_BASE}/generate`,
        { text: extractedText },
        {
          responseType: 'blob',   // Receive binary data
          timeout: 60_000,
        }
      );

      // Create a temporary anchor to trigger download
      const url = window.URL.createObjectURL(
        new Blob([response.data], { type: 'application/pdf' })
      );
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'edited_document.pdf');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setAppState('editing');
      setStatusMessage('PDF downloaded successfully.');
    } catch (err) {
      setAppState('editing');
      const detail =
        err.response?.data?.detail ||
        err.message ||
        'PDF generation failed.';
      setErrorMessage(detail);
      setStatusMessage('');
    }
  }, [extractedText]);

  // ── Reset ──────────────────────────────────────────────────────────────────

  const handleReset = useCallback(() => {
    setAppState('idle');
    setSelectedFile(null);
    setExtractedText('');
    setPageCount(0);
    setStatusMessage('');
    setErrorMessage('');
  }, []);

  // ── Render ─────────────────────────────────────────────────────────────────

  const isLoading = appState === 'uploading' || appState === 'generating';

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="app-header">
        <div className="header-left">
          <span className="header-logo">⬛</span>
          <div>
            <h1 className="header-title">PDF OCR Editor</h1>
            <p className="header-sub">Extract · Edit · Export</p>
          </div>
        </div>
        <div className="header-right">
          {appState !== 'idle' && (
            <button className="btn btn-ghost" onClick={handleReset}>
              ↺ New Document
            </button>
          )}
        </div>
      </header>

      {/* ── Main Content ── */}
      <main className="app-main">
        {/* Upload panel — always visible in idle; collapsed otherwise */}
        {appState === 'idle' && (
          <UploadPanel
            selectedFile={selectedFile}
            onFileSelect={setSelectedFile}
            onUpload={() => handleUpload(selectedFile)}
            isLoading={isLoading}
          />
        )}

        {/* Uploading spinner */}
        {appState === 'uploading' && (
          <div className="loading-screen">
            <div className="spinner" />
            <p className="loading-label">{statusMessage}</p>
          </div>
        )}

        {/* Editor — shown after successful OCR */}
        {(appState === 'editing' || appState === 'generating') && (
          <EditorPanel
            text={extractedText}
            pageCount={pageCount}
            onTextChange={setExtractedText}
            onGenerate={handleGenerate}
            isGenerating={appState === 'generating'}
          />
        )}
      </main>

      {/* ── Status Bar ── */}
      <StatusBar
        message={statusMessage}
        error={errorMessage}
        onClearError={() => setErrorMessage('')}
      />
    </div>
  );
}

export default App;
