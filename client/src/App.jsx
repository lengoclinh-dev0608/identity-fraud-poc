import { useState, useEffect } from 'react';
import FingerprintJS from '@fingerprintjs/fingerprintjs';
import axios from 'axios';
import { 
  Shield, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Globe, 
  Monitor, 
  Fingerprint,
  Zap,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
  Info,
  MapPin,
  Clock,
  Cpu,
  Eye
} from 'lucide-react';

// Use environment variable for API URL (set in Vercel dashboard)
// For local dev: VITE_API_URL=http://localhost:3001
// For production: VITE_API_URL=https://your-server.vercel.app/api
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function App() {
  const [visitorId, setVisitorId] = useState(null);
  const [clientData, setClientData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [simulateSpoof, setSimulateSpoof] = useState(false);

  // Initialize FingerprintJS and collect client data
  useEffect(() => {
    const initFingerprint = async () => {
      try {
        const fp = await FingerprintJS.load();
        const fpResult = await fp.get();
        setVisitorId(fpResult.visitorId);

        // Collect real browser data
        const data = {
          os: getOS(),
          browser: getBrowser(),
          platform: navigator.platform,
          language: navigator.language,
          languages: navigator.languages?.join(', '),
          cookiesEnabled: navigator.cookieEnabled,
          doNotTrack: navigator.doNotTrack,
          hardwareConcurrency: navigator.hardwareConcurrency,
          deviceMemory: navigator.deviceMemory,
          maxTouchPoints: navigator.maxTouchPoints,
          screenResolution: `${window.screen.width}x${window.screen.height}`,
          colorDepth: window.screen.colorDepth,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          timezoneOffset: new Date().getTimezoneOffset()
        };
        setClientData(data);
        setLoading(false);
      } catch (err) {
        console.error('Fingerprint error:', err);
        setError('Failed to initialize fingerprinting');
        setLoading(false);
      }
    };

    initFingerprint();
  }, []);

  // Detect OS from userAgent
  function getOS() {
    const ua = navigator.userAgent;
    if (ua.includes('Win')) return 'Windows';
    if (ua.includes('Mac')) return 'macOS';
    if (ua.includes('Linux')) return 'Linux';
    if (ua.includes('Android')) return 'Android';
    if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS';
    return 'Unknown';
  }

  // Detect browser from userAgent
  function getBrowser() {
    const ua = navigator.userAgent;
    if (ua.includes('Firefox')) return 'Firefox';
    if (ua.includes('Edg')) return 'Edge';
    if (ua.includes('Chrome')) return 'Chrome';
    if (ua.includes('Safari')) return 'Safari';
    if (ua.includes('Opera')) return 'Opera';
    return 'Unknown';
  }

  // Analyze identity
  const handleAnalyze = async () => {
    setAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      // Prepare data - spoof if toggle is on
      const dataToSend = simulateSpoof 
        ? {
            visitorId,
            clientData: {
              ...clientData,
              os: clientData?.os === 'Windows' ? 'Linux' : 
                  clientData?.os === 'macOS' ? 'Windows' :
                  clientData?.os === 'Linux' ? 'iOS' : 'Android',
              browser: clientData?.browser === 'Chrome' ? 'Firefox' :
                       clientData?.browser === 'Firefox' ? 'Safari' :
                       clientData?.browser === 'Safari' ? 'Edge' : 'Chrome'
            }
          }
        : { visitorId, clientData };

      const response = await axios.post(`${API_URL}/analyze`, dataToSend);
      setResult(response.data);
    } catch (err) {
      console.error('Analysis error:', err);
      setError(err.response?.data?.message || err.message || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  // Risk level styling
  const getRiskStyle = (level) => {
    switch (level) {
      case 'HIGH': return { bg: 'bg-red-500/20', border: 'border-red-500', text: 'text-red-400', glow: 'glow-red' };
      case 'MEDIUM': return { bg: 'bg-yellow-500/20', border: 'border-yellow-500', text: 'text-yellow-400', glow: 'glow-yellow' };
      default: return { bg: 'bg-green-500/20', border: 'border-green-500', text: 'text-green-400', glow: 'glow-green' };
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 animate-spin mx-auto mb-4 text-brand-400" />
          <p className="text-gray-400">Initializing Device Fingerprinting...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="text-center mb-10">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Shield className="w-10 h-10 text-brand-400" />
            <h1 className="text-4xl font-bold bg-gradient-to-r from-brand-400 to-cyan-400 bg-clip-text text-transparent">
              Device Identity & Fraud Detection
            </h1>
          </div>
          <p className="text-gray-400 max-w-2xl mx-auto">
            Real-time fingerprinting and fraud detection system. Analyzes device identity, 
            detects spoofing attempts, and calculates risk scores.
          </p>
        </header>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Left Column - Device Info */}
          <div className="space-y-6">
            {/* Visitor ID Card */}
            <div className="card-glass rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <Fingerprint className="w-6 h-6 text-brand-400" />
                <h2 className="text-xl font-semibold">Visitor ID</h2>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-4 font-mono text-sm break-all">
                {visitorId || 'Generating...'}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Unique browser fingerprint generated by FingerprintJS
              </p>
            </div>

            {/* Client Data Card */}
            <div className="card-glass rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <Monitor className="w-6 h-6 text-cyan-400" />
                <h2 className="text-xl font-semibold">Detected Device Info</h2>
              </div>
              {clientData && (
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <InfoRow label="OS" value={clientData.os} />
                  <InfoRow label="Browser" value={clientData.browser} />
                  <InfoRow label="Platform" value={clientData.platform} />
                  <InfoRow label="Language" value={clientData.language} />
                  <InfoRow label="Screen" value={clientData.screenResolution} />
                  <InfoRow label="Timezone" value={clientData.timezone} />
                  <InfoRow label="CPU Cores" value={clientData.hardwareConcurrency} />
                  <InfoRow label="Touch Points" value={clientData.maxTouchPoints} />
                </div>
              )}
            </div>

            {/* Spoof Toggle */}
            <div className="card-glass rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <AlertTriangle className={`w-6 h-6 ${simulateSpoof ? 'text-red-400' : 'text-gray-500'}`} />
                  <div>
                    <h2 className="text-lg font-semibold">Simulate Spoofing Attack</h2>
                    <p className="text-sm text-gray-400">
                      Send fake OS/Browser data to test detection
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSimulateSpoof(!simulateSpoof)}
                  className="focus:outline-none"
                >
                  {simulateSpoof ? (
                    <ToggleRight className="w-12 h-12 text-red-500" />
                  ) : (
                    <ToggleLeft className="w-12 h-12 text-gray-500" />
                  )}
                </button>
              </div>
              {simulateSpoof && (
                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <p className="text-red-400 text-sm flex items-center gap-2">
                    <Eye className="w-4 h-4" />
                    Spoofing active: Will send 
                    <span className="font-mono bg-red-500/20 px-1 rounded">
                      {clientData?.os === 'Windows' ? 'Linux' : 
                       clientData?.os === 'macOS' ? 'Windows' :
                       clientData?.os === 'Linux' ? 'iOS' : 'Android'}
                    </span> 
                    instead of 
                    <span className="font-mono bg-gray-500/20 px-1 rounded">{clientData?.os}</span>
                  </p>
                </div>
              )}
            </div>

            {/* Analyze Button */}
            <button
              onClick={handleAnalyze}
              disabled={analyzing}
              className={`w-full py-4 px-6 rounded-xl font-semibold text-lg transition-all duration-300 flex items-center justify-center gap-3
                ${analyzing 
                  ? 'bg-gray-600 cursor-not-allowed' 
                  : 'bg-gradient-to-r from-brand-500 to-cyan-500 hover:from-brand-600 hover:to-cyan-600 hover:shadow-lg hover:shadow-brand-500/25'
                }`}
            >
              {analyzing ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Zap className="w-5 h-5" />
                  Analyze Identity
                </>
              )}
            </button>
          </div>

          {/* Right Column - Results */}
          <div className="space-y-6">
            {error && (
              <div className="card-glass rounded-2xl p-6 border border-red-500/50">
                <div className="flex items-center gap-3 text-red-400">
                  <XCircle className="w-6 h-6" />
                  <span>{error}</span>
                </div>
              </div>
            )}

            {result && (
              <>
                {/* Risk Score Card */}
                <div className={`card-glass rounded-2xl p-6 border ${getRiskStyle(result.risk_level).border} ${getRiskStyle(result.risk_level).glow}`}>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold">Risk Assessment</h2>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRiskStyle(result.risk_level).bg} ${getRiskStyle(result.risk_level).text}`}>
                      {result.risk_level}
                    </span>
                  </div>
                  
                  {/* Risk Score Gauge */}
                  <div className="relative pt-4">
                    <div className="flex items-center justify-center">
                      <div className={`relative w-32 h-32 rounded-full ${getRiskStyle(result.risk_level).bg} flex items-center justify-center pulse-ring ${getRiskStyle(result.risk_level).text}`}>
                        <span className={`text-4xl font-bold ${getRiskStyle(result.risk_level).text}`}>
                          {result.risk_score}
                        </span>
                      </div>
                    </div>
                    <div className="text-center mt-4">
                      <p className="text-gray-400">Risk Score (0-100)</p>
                    </div>
                  </div>

                  {/* Risk Bar */}
                  <div className="mt-6">
                    <div className="h-3 bg-gray-700 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-500 ${
                          result.risk_level === 'HIGH' ? 'bg-red-500' :
                          result.risk_level === 'MEDIUM' ? 'bg-yellow-500' : 'bg-green-500'
                        }`}
                        style={{ width: `${result.risk_score}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                      <span>Safe</span>
                      <span>Suspicious</span>
                      <span>Fraudulent</span>
                    </div>
                  </div>
                </div>

                {/* Signals Card */}
                <div className="card-glass rounded-2xl p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <AlertTriangle className="w-6 h-6 text-yellow-400" />
                    <h2 className="text-xl font-semibold">Detection Signals</h2>
                    <span className="ml-auto px-2 py-0.5 bg-gray-700 rounded text-sm">
                      {result.signals.length}
                    </span>
                  </div>
                  
                  {result.signals.length === 0 ? (
                    <div className="flex items-center gap-3 text-green-400 bg-green-500/10 p-4 rounded-lg">
                      <CheckCircle className="w-5 h-5" />
                      <span>No suspicious signals detected</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {result.signals.map((signal, index) => (
                        <div 
                          key={index}
                          className="flex items-start gap-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg"
                        >
                          <XCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                          <span className="text-red-300 text-sm font-mono break-all">{signal}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Geo Info Card */}
                <div className="card-glass rounded-2xl p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <Globe className="w-6 h-6 text-blue-400" />
                    <h2 className="text-xl font-semibold">Geolocation</h2>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <InfoRow 
                      label="IP Address" 
                      value={result.identity_details.ip.address} 
                      icon={<Cpu className="w-4 h-4" />}
                    />
                    <InfoRow 
                      label="Country" 
                      value={result.identity_details.ip.country}
                      icon={<MapPin className="w-4 h-4" />}
                    />
                    <InfoRow 
                      label="City" 
                      value={result.identity_details.ip.city}
                      icon={<MapPin className="w-4 h-4" />}
                    />
                    <InfoRow 
                      label="Timezone" 
                      value={result.identity_details.ip.timezone}
                      icon={<Clock className="w-4 h-4" />}
                    />
                  </div>
                </div>

                {/* User Agent Card */}
                <div className="card-glass rounded-2xl p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <Info className="w-6 h-6 text-purple-400" />
                    <h2 className="text-xl font-semibold">Parsed User-Agent</h2>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <InfoRow label="Browser" value={`${result.identity_details.user_agent.browser} ${result.identity_details.user_agent.browser_version}`} />
                    <InfoRow label="OS" value={`${result.identity_details.user_agent.os} ${result.identity_details.user_agent.os_version}`} />
                    <InfoRow label="Device" value={result.identity_details.user_agent.device} />
                    <InfoRow label="Vendor" value={result.identity_details.user_agent.device_vendor} />
                  </div>
                  <div className="mt-4 p-3 bg-slate-800/50 rounded-lg">
                    <p className="text-xs text-gray-500 mb-1">Raw User-Agent:</p>
                    <p className="text-xs font-mono text-gray-400 break-all">
                      {result.identity_details.user_agent.raw}
                    </p>
                  </div>
                </div>
              </>
            )}

            {!result && !error && (
              <div className="card-glass rounded-2xl p-12 text-center">
                <Shield className="w-16 h-16 mx-auto mb-4 text-gray-600" />
                <h3 className="text-xl font-semibold text-gray-400 mb-2">Ready to Analyze</h3>
                <p className="text-gray-500">
                  Click "Analyze Identity" to send your device data to the fraud detection API
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="text-center mt-12 text-gray-500 text-sm">
          <p>Device Identity & Fraud Detection PoC • FingerprintJS + Node.js</p>
        </footer>
      </div>
    </div>
  );
}

// Helper component for info rows
function InfoRow({ label, value, icon }) {
  return (
    <div className="flex items-center gap-2 p-2 bg-slate-800/30 rounded-lg">
      {icon && <span className="text-gray-500">{icon}</span>}
      <div className="overflow-hidden">
        <p className="text-gray-500 text-xs">{label}</p>
        <p className="text-gray-200 truncate">{value || 'N/A'}</p>
      </div>
    </div>
  );
}
