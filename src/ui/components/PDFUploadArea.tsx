import React, { useState, useRef } from 'react';

interface PDFUploadAreaProps {
  onPDFsUploaded: (pdfs: Array<{ name: string; docId: string }>) => void;
}

const PDFUploadArea: React.FC<PDFUploadAreaProps> = ({ onPDFsUploaded }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const processFiles = async (files: FileList) => {
    const pdfFiles = Array.from(files).filter(f => f.type === 'application/pdf');
    
    if (pdfFiles.length === 0) {
      alert('Please select PDF files');
      return;
    }

    if (pdfFiles.length > 5) {
      alert('Maximum 5 PDFs at once');
      return;
    }

    setIsUploading(true);

    try {
      const fileDataArray = [];
      for (const file of pdfFiles) {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i += 1) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);
        fileDataArray.push({
          name: file.name,
          data: base64
        });
      }

      const result = await window.api.uploadPDFs(fileDataArray);
      
      if (result.success && result.pdfs) {
        onPDFsUploaded(result.pdfs);
      } else {
        alert(`Error: ${result.error}`);
      }
    } catch (error: any) {
      alert(`Upload failed: ${error.message}`);
    } finally {
      setIsUploading(false);
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    processFiles(e.dataTransfer.files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      processFiles(e.target.files);
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div
      className={`pdf-upload-area ${isDragging ? 'dragging' : ''} ${isUploading ? 'uploading' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
      />
      
      <div className="upload-content">
        {isUploading ? (
          <>
            <span className="upload-icon">⟳</span>
            <p>Uploading PDFs...</p>
          </>
        ) : (
          <>
            <span className="upload-icon">📄</span>
            <p><strong>Drop PDFs here</strong></p>
            <p className="upload-hint">or click to browse (Max 5 files)</p>
          </>
        )}
      </div>
    </div>
  );
};

export default PDFUploadArea;
