const geoip = require('geoip-lite');
const UAParser = require('ua-parser-js');

// Known datacenter/hosting IP ranges (simplified for PoC)
const DATACENTER_ASNS = [
  'amazon', 'aws', 'google', 'gcp', 'microsoft', 'azure',
  'digitalocean', 'linode', 'vultr', 'ovh', 'hetzner',
  'cloudflare', 'fastly', 'akamai'
];

// Bot keywords in User-Agent
const BOT_KEYWORDS = [
  'curl', 'python', 'wget', 'httpie', 'postman', 'insomnia',
  'bot', 'spider', 'crawler', 'headless', 'phantom', 'selenium',
  'puppeteer', 'playwright', 'webdriver'
];

/**
 * Extract real client IP from request (Vercel-optimized)
 * Priority: x-real-ip (Vercel) > x-forwarded-for > socket
 */
function extractRealIP(req) {
  // Vercel provides real IP in x-real-ip header
  const realIP = req.headers['x-real-ip'];
  if (realIP) return realIP;

  // Vercel also sets x-forwarded-for
  const xForwardedFor = req.headers['x-forwarded-for'];
  if (xForwardedFor) {
    const ips = xForwardedFor.split(',').map(ip => ip.trim());
    return ips[0];
  }

  // Cloudflare (if using)
  const cfIP = req.headers['cf-connecting-ip'];
  if (cfIP) return cfIP;

  // Direct connection fallback
  let socketIP = req.socket?.remoteAddress;
  if (socketIP && socketIP.startsWith('::ffff:')) {
    socketIP = socketIP.substring(7);
  }
  return socketIP || 'unknown';
}

/**
 * Check if IP belongs to a datacenter/hosting provider
 */
function isDatacenterIP(geoData) {
  if (!geoData || !geoData.org) return false;
  const org = geoData.org.toLowerCase();
  return DATACENTER_ASNS.some(provider => org.includes(provider));
}

/**
 * Detect bot signatures in User-Agent
 */
function detectBot(userAgent) {
  if (!userAgent) return { isBot: true, reason: 'MISSING_USER_AGENT' };
  const ua = userAgent.toLowerCase();
  for (const keyword of BOT_KEYWORDS) {
    if (ua.includes(keyword)) {
      return { isBot: true, reason: `BOT_DETECTED: ${keyword}` };
    }
  }
  return { isBot: false, reason: null };
}

/**
 * Normalize OS names for comparison
 */
function normalizeOS(os) {
  if (!os) return 'unknown';
  const lower = os.toLowerCase();
  if (lower.includes('windows') || lower.includes('win')) return 'windows';
  if (lower.includes('mac') || lower.includes('darwin')) return 'macos';
  if (lower.includes('linux') || lower.includes('ubuntu') || lower.includes('debian')) return 'linux';
  if (lower.includes('android')) return 'android';
  if (lower.includes('ios') || lower.includes('iphone') || lower.includes('ipad')) return 'ios';
  if (lower.includes('chrome os') || lower.includes('chromeos')) return 'chromeos';
  return lower;
}

/**
 * Normalize browser names for comparison
 */
function normalizeBrowser(browser) {
  if (!browser) return 'unknown';
  const lower = browser.toLowerCase();
  if (lower.includes('chrome') && !lower.includes('chromium')) return 'chrome';
  if (lower.includes('firefox')) return 'firefox';
  if (lower.includes('safari') && !lower.includes('chrome')) return 'safari';
  if (lower.includes('edge')) return 'edge';
  if (lower.includes('opera')) return 'opera';
  if (lower.includes('brave')) return 'brave';
  if (lower.includes('chromium')) return 'chromium';
  return lower;
}

/**
 * Compare client-reported data vs User-Agent parsed data
 */
function checkConsistency(clientData, parsedUA) {
  const signals = [];
  if (!clientData) {
    signals.push('MISSING_CLIENT_DATA');
    return signals;
  }

  // OS Consistency Check
  if (clientData.os && parsedUA.os.name) {
    const clientOS = normalizeOS(clientData.os);
    const headerOS = normalizeOS(parsedUA.os.name);
    if (clientOS !== headerOS && clientOS !== 'unknown' && headerOS !== 'unknown') {
      signals.push(`OS_MISMATCH: client="${clientData.os}" vs header="${parsedUA.os.name}"`);
    }
  }

  // Browser Consistency Check
  if (clientData.browser && parsedUA.browser.name) {
    const clientBrowser = normalizeBrowser(clientData.browser);
    const headerBrowser = normalizeBrowser(parsedUA.browser.name);
    if (clientBrowser !== headerBrowser && clientBrowser !== 'unknown' && headerBrowser !== 'unknown') {
      signals.push(`BROWSER_MISMATCH: client="${clientData.browser}" vs header="${parsedUA.browser.name}"`);
    }
  }

  // Platform consistency (mobile vs desktop)
  if (clientData.platform) {
    const isMobileClient = ['android', 'ios', 'mobile'].some(p => 
      clientData.platform.toLowerCase().includes(p)
    );
    const isMobileUA = parsedUA.device.type === 'mobile' || parsedUA.device.type === 'tablet';
    if (isMobileClient !== isMobileUA) {
      signals.push(`PLATFORM_MISMATCH: client="${clientData.platform}" vs device="${parsedUA.device.type || 'desktop'}"`);
    }
  }

  return signals;
}

/**
 * Calculate risk score based on signals
 */
function calculateRiskScore(signals) {
  let score = 0;
  for (const signal of signals) {
    if (signal.includes('MISMATCH')) score += 30;
    else if (signal.includes('BOT_DETECTED')) score += 25;
    else if (signal.includes('MISSING')) score += 15;
    else if (signal.includes('DATACENTER') || signal.includes('VPN')) score += 20;
    else score += 10;
  }
  return Math.min(score, 100);
}

/**
 * Vercel Serverless Function Handler
 */
module.exports = async (req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');

  // Handle OPTIONS (preflight)
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  // Only accept POST
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const { visitorId, clientData } = req.body || {};
    const userAgent = req.headers['user-agent'] || '';

    // Extract and analyze IP
    const ip = extractRealIP(req);
    const geoData = geoip.lookup(ip);

    // Parse User-Agent
    const parser = new UAParser(userAgent);
    const parsedUA = parser.getResult();

    // Collect fraud signals
    const signals = [];

    // Bot detection
    const botCheck = detectBot(userAgent);
    if (botCheck.isBot) {
      signals.push(botCheck.reason);
    }

    // Datacenter/VPN detection
    if (isDatacenterIP(geoData)) {
      signals.push('VPN_DATACENTER: IP belongs to hosting provider');
    }

    // Consistency checks
    const consistencySignals = checkConsistency(clientData, parsedUA);
    signals.push(...consistencySignals);

    // Missing fingerprint
    if (!visitorId) {
      signals.push('MISSING_FINGERPRINT: No visitor ID provided');
    }

    // Calculate risk score
    const riskScore = calculateRiskScore(signals);

    // Build response
    const response = {
      timestamp: new Date().toISOString(),
      risk_score: riskScore,
      risk_level: riskScore >= 60 ? 'HIGH' : riskScore >= 30 ? 'MEDIUM' : 'LOW',
      signals: signals,
      identity_details: {
        visitor_id: visitorId || null,
        ip: {
          address: ip,
          country: geoData?.country || 'Unknown',
          city: geoData?.city || 'Unknown',
          region: geoData?.region || 'Unknown',
          timezone: geoData?.timezone || 'Unknown',
          ll: geoData?.ll || null
        },
        user_agent: {
          raw: userAgent,
          browser: parsedUA.browser.name || 'Unknown',
          browser_version: parsedUA.browser.version || 'Unknown',
          os: parsedUA.os.name || 'Unknown',
          os_version: parsedUA.os.version || 'Unknown',
          device: parsedUA.device.type || 'desktop',
          device_vendor: parsedUA.device.vendor || 'Unknown'
        },
        client_reported: clientData || null
      }
    };

    console.log(`[${new Date().toISOString()}] Analysis: IP=${ip}, Risk=${riskScore}, Signals=${signals.length}`);

    res.status(200).json(response);
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
};
