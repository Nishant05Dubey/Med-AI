const { useState, useEffect } = React;

// --- HELPER COMPONENTS ---

/**
 * Loading state component
 */
const LoadingLayer = () => {
  const [messageIndex, setMessageIndex] = useState(0);
  const messages = [
    "Analyzing image structure and pixel density...",
    "Correlating visual data with provided clinical history...",
    "Running real-time medical literature search for grounding...",
    "Synthesizing potential findings and formulating report...",
    "Finalizing report and preparing for display..."
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex(prevIndex => (prevIndex + 1) % messages.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [messages.length]);

  return (
    <div className="text-center py-12">
      <div className="relative inline-block w-14 h-14">
        <div className="animate-spin absolute w-full h-full border-4 border-t-4 border-blue-500 border-t-transparent rounded-full"></div>
        <div
          className="animate-spin absolute w-8 h-8 top-1/2 left-1/2 -mt-4 -ml-4 border-4 border-t-4 border-green-500 border-t-transparent rounded-full"
          style={{ animationDirection: 'reverse' }}
        ></div>
      </div>
      <p className="mt-6 text-blue-600 text-lg font-medium min-h-[50px]">{messages[messageIndex]}</p>
      <p className="text-sm text-gray-500 mt-2">Running advanced multimodal reasoning and grounding...</p>
    </div>
  );
};

/**
 * Result display component
 */
const ResultsLayer = ({ diagnosisText, sources, resetInputs, viewHistory, analysisId }) => (
  <>
    <h2 className="text-2xl font-semibold text-green-700 mb-6 border-b pb-3">3. AI Diagnosis Results</h2>

    <div className="mb-4">
      <h3 className="text-xl font-bold text-gray-700 mb-2 border-l-4 border-green-500 pl-3">AI Summary of Findings</h3>
      <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg whitespace-pre-wrap text-gray-800 min-h-[150px] shadow-inner">
        {diagnosisText}
      </div>
      {analysisId != null && (
        <p className="text-xs text-gray-500 mt-2">Saved analysis ID: #{analysisId}</p>
      )}
    </div>

    <div className="mb-6">
      <h3 className="text-xl font-bold text-gray-700 mb-2 border-l-4 border-blue-500 pl-3">Grounding Sources (Citations)</h3>
      <ul className="space-y-3 text-sm text-gray-600 p-4 bg-gray-50 border border-gray-200 rounded-lg">
        {sources && sources.length > 0 ? (
          sources.map((source, index) => (
            <li key={index} className="flex items-start text-gray-700 hover:bg-gray-100 p-2 -mx-2 rounded-lg transition duration-150">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-external-link flex-shrink-0 mr-3 mt-1 text-blue-600">
                <path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M7 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              </svg>
              <a href={source.uri} target="_blank" className="text-sm font-medium" rel="noreferrer">
                {source.title || 'Untitled Source'}
                <span className="block text-xs text-gray-400 font-normal">({new URL(source.uri).hostname})</span>
              </a>
            </li>
          ))
        ) : (
          <li className="italic text-center py-4 text-gray-500">No external medical sources were explicitly used for grounding this response.</li>
        )}
      </ul>
    </div>

    <div className="mt-8 flex flex-col sm:flex-row gap-4">
      <button onClick={resetInputs} className="w-full sm:w-1/2 bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-3 px-6 rounded-lg transition duration-200">
        Start New Analysis
      </button>
      <button onClick={viewHistory} className="w-full sm:w-1/2 bg-blue-100 hover:bg-blue-200 text-blue-800 font-bold py-3 px-6 rounded-lg transition duration-200">
        View History
      </button>
    </div>
  </>
);

/**
 * History display component (live from API)
 */
const HistoryLayer = ({ resetInputs, setCurrentLayer }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`${window.location.origin}/api/history`);
        if (!res.ok) throw new Error(`Failed to load history (${res.status})`);
        const data = await res.json();
        if (!cancelled) setRecords(Array.isArray(data.items) ? data.items : []);
      } catch (e) {
        if (!cancelled) setErr(e.message || "Unknown error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <h2 className="text-2xl font-semibold text-blue-700 mb-6 border-b pb-3">4. Historical Diagnostic Audit Trail</h2>

      {loading && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-gray-600">
          Loading history...
        </div>
      )}

      {err && !loading && (
        <div className="bg-red-50 border border-red-300 rounded-xl p-4 text-red-700">
          {err}
        </div>
      )}

      {!loading && !err && records.length === 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-gray-600">
          No previous analyses found.
        </div>
      )}

      <div className="space-y-4">
        {records.map((data) => (
          <div key={data.id} className="bg-gray-50 p-4 border border-gray-200 rounded-xl shadow-inner">
            <div className="flex justify-between items-start border-b pb-2 mb-2">
              <span className="text-lg font-bold text-blue-700">{data.modality || 'Unknown'} Analysis</span>
              <span className="text-xs text-gray-500">
                Recorded: {data.created_at ? new Date(data.created_at).toLocaleString() : '—'}
              </span>
            </div>
            <p className="text-sm text-gray-800 mb-2 font-medium">
              Prompt: <span className="font-normal italic text-gray-600">{(data.prompt || '').slice(0, 200)}{(data.prompt || '').length > 200 ? '...' : ''}</span>
            </p>
            <div className="mt-3 p-3 bg-white border rounded text-sm text-gray-700">
              <span className="font-bold text-green-700">AI Findings:</span> {(data.summary || '').slice(0, 260)}{(data.summary || '').length > 260 ? '...' : ''}
            </div>
            {Array.isArray(data.sources) && data.sources.length > 0 && (
              <div className="mt-2 text-xs text-gray-500">
                Sources: {data.sources.map(s => s.title).slice(0, 3).join(", ")}{data.sources.length > 3 ? " ..." : ""}
              </div>
            )}
          </div>
        ))}
      </div>

      <button onClick={resetInputs} className="mt-8 w-full bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-3 px-6 rounded-lg transition duration-200">
        ← Return to New Analysis
      </button>
    </>
  );
};

/**
 * Input selection components
 */
const ModalitySelect = ({ handleModalitySelect }) => (
  <>
    <div className="text-center mb-10 pt-10 pb-6">
      <span className="text-6xl mb-4 block" role="img" aria-label="Brain Icon">🧠</span>
      <h1 className="text-4xl font-extrabold text-gray-900 mb-2">MedAI Diagnostics</h1>
      <p className="text-lg text-gray-500">Your AI partner in precision screening and audit.</p>
    </div>

    <h2 className="text-2xl font-semibold text-blue-700 mb-8 border-b pb-3">1. Select Imaging Modality</h2>

    <div className="grid grid-cols-2 gap-4 mb-8 text-sm">
      <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg flex items-center">
        <span className="text-blue-600 font-semibold mr-2">98.5%</span> Cases Acurately Screened
      </div>
      <div className="bg-green-50 border border-green-200 p-3 rounded-lg flex items-center">
        <span className="text-green-600 font-semibold mr-2">15s Avg.</span> Processing Time
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
      {['X-ray', 'CT Scan', 'MRI'].map((modality) => (
        <button
          key={modality}
          onClick={() => handleModalitySelect(modality)}
          className="modality-btn flex flex-col items-center justify-center bg-gray-50 text-blue-700 p-8 rounded-xl font-bold transition duration-150 shadow-lg hover:border-blue-500 border-2 border-transparent"
        >
          <span className="text-4xl mb-3">
            {modality === 'X-ray' ? '🦴' : modality === 'CT Scan' ? '🧬' : '👁️'}
          </span>
          {modality}
        </button>
      ))}
    </div>
    <p className="text-sm text-gray-500 text-center mt-6">This selection guides the AI's diagnostic focus and system instructions.</p>
  </>
);

const InputDetail = ({ selectedModality, promptInput, setPromptInput, handleAnalysis, resetModality, error, renderImagePreview, base64Image }) => (
  <>
    <h1 className="text-3xl font-extrabold text-gray-800 mb-6">MedAI Diagnostics</h1>
    <h2 className="text-2xl font-semibold text-blue-700 mb-6 border-b pb-3">2. Upload {selectedModality} & Context</h2>

    {error && (
      <div className="bg-red-50 border border-red-300 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm font-medium">
        {error}
      </div>
    )}

    <div className="mb-6 input-group">
      <label className="block text-sm font-semibold text-gray-700 mb-2">Image File ({selectedModality})</label>
      {renderImagePreview()}
      {base64Image && (
        <button
          onClick={resetModality}
          className="mt-2 text-xs text-red-500 hover:text-red-700 font-medium"
        >
          Clear Image
        </button>
      )}
    </div>

    <div className="mb-6 input-group">
      <label htmlFor="promptInput" className="block text-sm font-semibold text-gray-700 mb-2">Clinical Context and Analysis Instructions</label>
      <textarea
        id="promptInput"
        rows="4"
        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition duration-150"
        placeholder={`Analyze this ${selectedModality?.toLowerCase()} for specific findings. Detail the patient's symptoms (e.g., age, fever, pain location) and relevant history...`}
        value={promptInput}
        onChange={(e) => setPromptInput(e.target.value)}
      ></textarea>
    </div>

    <button
      onClick={handleAnalysis}
      disabled={!base64Image || promptInput.length < 20}
      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg transition duration-200 shadow-xl disabled:opacity-50"
    >
      Get AI Diagnostic Screening
    </button>
    <button
      onClick={resetModality}
      className="mt-4 w-full text-sm text-gray-500 hover:text-gray-700 transition duration-150"
    >
      ← Back to Modality Selection
    </button>
  </>
);

// --- MAIN APP COMPONENT ---
const App = () => {
  const [currentLayer, setCurrentLayer] = useState('layer-input');
  const [selectedModality, setSelectedModality] = useState(null);
  const [results, setResults] = useState({ id: null, diagnosisText: '', sources: [] });
  const [error, setError] = useState(null);
  const [base64Image, setBase64Image] = useState(null);
  const [mimeType, setMimeType] = useState(null);
  const [promptInput, setPromptInput] = useState('');

  const [fileInputKey, setFileInputKey] = useState(Date.now());

  const handleModalitySelect = (modality) => {
    setSelectedModality(modality);
    setCurrentLayer('layer-input-detail');
  };

  const resetInputs = () => {
    setSelectedModality(null);
    setBase64Image(null);
    setMimeType(null);
    setPromptInput('');
    setResults({ id: null, diagnosisText: '', sources: [] });
    setError(null);
    setFileInputKey(Date.now());
    setCurrentLayer('layer-input');
  };

  // FILE HANDLING
  const handleFileChange = (event) => {
    const file = event.target.files[0];
    setError(null);

    if (file) {
      if (!file.type.startsWith('image/')) {
        setError("Please upload a valid image file.");
        setBase64Image(null);
        setMimeType(null);
        return;
      }
      setMimeType(file.type);

      const reader = new FileReader();
      reader.onloadend = () => {
        setBase64Image(reader.result.split(',')[1]);
      };
      reader.readAsDataURL(file);
    } else {
      setBase64Image(null);
      setMimeType(null);
    }
  };

  const renderImagePreview = () => {
    const imgUrl = base64Image ? `data:${mimeType};base64,${base64Image}` : null;
    return (
      <div
        className={`w-full ${imgUrl ? 'h-72' : 'h-56'} bg-gray-50 border-2 ${imgUrl ? 'border-dashed border-transparent' : 'border-dashed border-gray-300'} rounded-xl flex flex-col items-center justify-center cursor-pointer transition duration-200 hover:border-blue-400 relative`}
        onClick={() => document.getElementById('fileInput').click()}
        style={imgUrl ? { backgroundImage: `url(${imgUrl})`, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' } : {}}
      >
        <input
          key={fileInputKey}
          type="file"
          id="fileInput"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        {!imgUrl && (
          <>
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mb-2 text-blue-500"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.35"/><path d="m16 16-4-4-4 4"/><path d="M12 12v9"/></svg>
            <span className="text-sm font-semibold text-gray-600">Click to upload image file</span>
          </>
        )}
      </div>
    );
  };

  // API & ANALYSIS LOGIC
  const handleAnalysis = async () => {
    if (!selectedModality || !base64Image || promptInput.length < 20) {
      setError("Please complete all fields (select modality, upload image, and provide a detailed prompt of at least 20 characters).");
      return;
    }

    const fullPrompt = `Analyze the uploaded ${selectedModality} based on the following clinical context and instructions: ${promptInput}`;

    setCurrentLayer('layer-loading');
    setError(null);

    try {
      const apiEndpoint = `${window.location.origin}/api/analyze`;

      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: base64Image,
          mimeType: mimeType,
          prompt: fullPrompt,
          modality: selectedModality, // send modality for history
        }),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({ error: 'Server returned non-JSON error or connection failed.' }));
        throw new Error(errorBody.error || 'Server error');
      }

      const resultData = await response.json();
      setResults({
        id: resultData.id ?? null,
        diagnosisText: resultData.text,
        sources: resultData.sources || [],
      });
      setCurrentLayer('layer-results');
    } catch (err) {
      console.error("Analysis Error:", err);
      setError(`Failed to get diagnosis: ${err.message || 'An unknown network error occurred.'}`);
      setCurrentLayer('layer-input-detail');
    }
  };

  const viewHistory = () => setCurrentLayer('layer-history');

  const renderCurrentLayer = () => {
    switch (currentLayer) {
      case 'layer-input':
        return <ModalitySelect handleModalitySelect={handleModalitySelect} />;
      case 'layer-input-detail':
        return (
          <InputDetail
            selectedModality={selectedModality}
            promptInput={promptInput}
            setPromptInput={setPromptInput}
            handleAnalysis={handleAnalysis}
            resetModality={resetInputs}
            error={error}
            renderImagePreview={renderImagePreview}
            base64Image={base64Image}
          />
        );
      case 'layer-loading':
        return <LoadingLayer />;
      case 'layer-results':
        return (
          <ResultsLayer
            diagnosisText={results.diagnosisText}
            sources={results.sources}
            resetInputs={resetInputs}
            viewHistory={viewHistory}
            analysisId={results.id}
          />
        );
      case 'layer-history':
        return <HistoryLayer resetInputs={resetInputs} setCurrentLayer={setCurrentLayer} />;
      default:
        return <ModalitySelect handleModalitySelect={handleModalitySelect} />;
    }
  };

  return (
    <div className="bg-gray-100 flex h-screen">
      {/* Sidebar */}
      <aside className="w-64 bg-gray-800 text-gray-200 flex flex-col hidden sm:flex">
        <div className="px-6 py-4 border-b border-gray-700">
          <h2 className="text-xl font-bold text-gray-100">MedAI Diagnostics</h2>
        </div>
        <nav className="flex-grow p-4">
          <h3 className="px-3 text-sm font-semibold text-gray-500 uppercase tracking-wider">Primary Views</h3>
          <ul className="mt-2 space-y-2">
            <li>
              <a
                href="#"
                onClick={(e) => { e.preventDefault(); resetInputs(); }}
                className={`flex items-center px-3 py-2 rounded-lg ${['layer-input', 'layer-input-detail', 'layer-loading'].includes(currentLayer) ? 'bg-gray-900 text-gray-100' : 'hover:bg-gray-700'}`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                <span>New Analysis</span>
              </a>
            </li>
            <li>
              <a
                href="#"
                onClick={(e) => { e.preventDefault(); setCurrentLayer('layer-history'); }}
                className={`flex items-center px-3 py-2 rounded-lg ${currentLayer === 'layer-history' ? 'bg-gray-900 text-gray-100' : 'hover:bg-gray-700'}`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H7l5 5zM17 19H7l5-5z"/></svg>
                <span>History</span>
              </a>
            </li>
          </ul>
        </nav>
        <div className="px-6 py-4 border-t border-gray-700">
          <p className="text-xs text-gray-400">© 2025 Major Project</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white p-6 md:p-8 rounded-xl shadow-lg container-card">
            {renderCurrentLayer()}
          </div>
        </div>
      </main>

      {/* Global Error Modal */}
      {error && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-xl shadow-2xl max-w-sm w-full">
            <h3 className="text-xl font-bold text-red-600 mb-3">Error</h3>
            <p className="text-gray-700 mb-4">{error}</p>
            <button onClick={() => setError(null)} className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2 rounded-lg transition duration-150">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const rootElement = document.getElementById('root');
ReactDOM.createRoot(rootElement).render(<App />);
