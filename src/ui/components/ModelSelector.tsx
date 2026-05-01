import React, { useEffect, useState } from 'react';
import '../components/ModelSelector.css';

interface Model {
  id: string;
  name: string;
  description: string;
  inputTokenPrice: number;
  outputTokenPrice: number;
  maxTokens: number;
}

interface ModelSelectorProps {
  onModelSelected?: (modelId: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({ onModelSelected, isOpen, onClose }) => {
  const [models, setModels] = useState<Model[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      loadModels();
    }
  }, [isOpen]);

  const loadModels = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await (window as any).api.getModels();
      if (result.success) {
        setModels(result.models);
        setSelectedModel(result.selectedModel);
      } else {
        setError(result.error || 'Failed to load models');
      }
    } catch (err) {
      setError('Error loading models: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectModel = async (modelId: string) => {
    try {
      const result = await (window as any).api.setModel(modelId);
      if (result.success) {
        setSelectedModel(modelId);
        onModelSelected?.(modelId);
        setTimeout(onClose, 300);
      }
    } catch (err) {
      setError('Error selecting model: ' + (err as Error).message);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="model-selector-overlay" onClick={onClose}>
      <div className="model-selector-modal" onClick={(e) => e.stopPropagation()}>
        <div className="model-selector-header">
          <h2>Select AI Model</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        {loading && <div className="loading">Loading models...</div>}
        {error && <div className="error-message">{error}</div>}

        <div className="models-grid">
          {models.map((model) => (
            <div
              key={model.id}
              className={`model-card ${selectedModel === model.id ? 'selected' : ''}`}
              onClick={() => handleSelectModel(model.id)}
            >
              <div className="model-header">
                <h3>{model.name}</h3>
                {selectedModel === model.id && <span className="selected-badge">✓</span>}
              </div>
              
              <p className="model-description">{model.description}</p>
              
              <div className="model-pricing">
                <div className="pricing-item">
                  <span className="label">Input:</span>
                  <span className="price">${model.inputTokenPrice}/1M tokens</span>
                </div>
                <div className="pricing-item">
                  <span className="label">Output:</span>
                  <span className="price">${model.outputTokenPrice}/1M tokens</span>
                </div>
              </div>

              <div className="model-stats">
                <span className="stat">Max: {(model.maxTokens / 1000).toLocaleString()}K tokens</span>
              </div>

              <button 
                className={`select-btn ${selectedModel === model.id ? 'active' : ''}`}
                onClick={() => handleSelectModel(model.id)}
              >
                {selectedModel === model.id ? 'Selected' : 'Select'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
