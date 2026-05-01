import React, { useState } from 'react';

interface PDFViewerProps {
  docIds: string[];
}

const PDFViewer: React.FC<PDFViewerProps> = ({ docIds }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  if (docIds.length === 0) {
    return null;
  }

  const currentDocId = docIds[currentIndex];

  return (
    <div className="pdf-viewer">
      <div className="pdf-viewer-header">
        <h4>Viewing: {currentDocId}</h4>
        {docIds.length > 1 && (
          <div className="pdf-navigation">
            <button
              onClick={() => setCurrentIndex(prev => (prev > 0 ? prev - 1 : docIds.length - 1))}
              className="nav-button"
            >
              ◀
            </button>
            <span className="page-info">{currentIndex + 1} / {docIds.length}</span>
            <button
              onClick={() => setCurrentIndex(prev => (prev < docIds.length - 1 ? prev + 1 : 0))}
              className="nav-button"
            >
              ▶
            </button>
          </div>
        )}
      </div>
      
      <div className="pdf-viewer-content">
        <p className="pdf-message">
          ℹ️ PDF preview not available in UI. Use the chat to ask questions about your PDFs.
        </p>
      </div>
    </div>
  );
};

export default PDFViewer;
