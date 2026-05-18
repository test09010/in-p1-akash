import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Steadfast API Helper
const STEADFAST_API_KEY = 'tovmmjj5noa1vqtwgxj6kutlmpjfbrzr';
const STEADFAST_API_SECRET = '4nqp0k9xf9e7djwezyccyth3';

const steadfastApi = axios.create({
  baseURL: 'https://portal.packzy.com/api/v1',
  timeout: 20000,
});

// Add Interceptor to add headers
steadfastApi.interceptors.request.use((config) => {
  if (!STEADFAST_API_KEY || !STEADFAST_API_SECRET) {
    throw new Error('Steadfast API credentials are missing');
  }
  config.headers['Api-Key'] = STEADFAST_API_KEY.trim();
  config.headers['Secret-Key'] = STEADFAST_API_SECRET.trim();
  config.headers['Content-Type'] = 'application/json';
  
  console.log(`[Steadfast API] ${config.method?.toUpperCase()} ${config.url}`);
  return config;
});

// Diagnostic endpoint to check if the destination is reachable
app.get('/api/steadfast/ping', async (req, res) => {
  try {
    const start = Date.now();
    await axios.get('https://portal.packzy.com', { timeout: 5000 });
    res.json({ status: 'ok', latency: Date.now() - start });
  } catch (error: any) {
    res.status(500).json({ 
      status: 'error', 
      message: error.message, 
      code: error.code,
      details: 'Could not reach portal.packzy.com'
    });
  }
});

// Steadfast Endpoints
app.get('/api/steadfast/balance', async (req, res) => {
  try {
    const response = await steadfastApi.get('/get_balance');
    res.json(response.data);
  } catch (error: any) {
    const status = error.response?.status || 500;
    const data = error.response?.data || { message: error.message || 'Internal Server Error', code: error.code };
    console.error(`Steadfast Balance Error [${status}]:`, JSON.stringify(data));
    res.status(status).json(data);
  }
});

app.post('/api/steadfast/create-parcel', async (req, res) => {
  try {
    const response = await steadfastApi.post('/create_order', req.body);
    res.json(response.data);
  } catch (error: any) {
    const status = error.response?.status || 500;
    const data = error.response?.data || { message: error.message || 'Internal Server Error', code: error.code };
    console.error(`Steadfast Create Order Error [${status}]:`, JSON.stringify(data));
    res.status(status).json(data);
  }
});


app.get('/api/steadfast/status/:query', async (req, res) => {
  try {
    const q = req.params.query;
    const tryEndpoints = [
      `/status_by_cid/${q}`,
      `/status_by_trackingcode/${q}`,
      `/status_by_invoice/${q}`
    ];

    for (const endpoint of tryEndpoints) {
      try {
        console.log(`[Steadfast API] Auditing endpoint: ${endpoint}`);
        const response = await steadfastApi.get(endpoint);
        
        // Success criteria: body status is 200
        if (response.data && (response.data.status === 200 || response.data.status === '200')) {
          // As long as we get a 200, it means the record exists in some form
          return res.json(response.data);
        }
      } catch (err) {
        // Continue to next endpoint
      }
    }

    res.json({ status: 404, message: 'Consignment not found or status unknown in Steadfast system.' });
  } catch (error: any) {
    const status = error.response?.status || 500;
    const data = error.response?.data || { message: error.message || 'Internal Server Error' };
    res.status(status).json(data);
  }
});

app.get('/api/steadfast/fraud-check/:phone', async (req, res) => {
  try {
    // Official documentation says no API, but some merchants use this undocumented one
    const response = await steadfastApi.get(`/fraud_check/${req.params.phone}`);
    res.json(response.data);
  } catch (error: any) {
    // If it fails, we return a managed error
    const status = 200; // Return 200 as fallback so UI can show the message
    const data = { 
      status: 404, 
      message: 'Fraud check API might not be available for this API version or key. Official docs state it is restricted to web portal.',
      official_link: `https://steadfast.com.bd/user/frauds/check/${req.params.phone}`
    };
    res.status(200).json(data);
  }
});

// Since there is no common 'get all' endpoint for v1, we try multiple possible ones
app.get('/api/steadfast/orders', async (req, res) => {
  try {
    // Try recently added payments endpoint which sometimes lists consignments
    const response = await steadfastApi.get('/payments');
    res.json(response.data);
  } catch (error: any) {
    try {
      // Try return requests if payments fail
      const response = await steadfastApi.get('/get_return_requests');
      res.json(response.data);
    } catch (err2) {
      const status = error.response?.status || 500;
      const data = { message: 'Direct order listing not supported by this API version. Please track parcels added through the app.', status: 404 };
      res.status(200).json(data);
    }
  }
});

app.get('/api/steadfast/thanas', async (req, res) => {
  try {
    const response = await steadfastApi.get('/police_stations');
    res.json(response.data);
  } catch (error: any) {
    const status = error.response?.status || 500;
    const data = error.response?.data || { message: error.message || 'Thanas not found' };
    res.status(status).json(data);
  }
});

// Admin Authentication Check
app.post('/api/admin/verify', (req, res) => {
  const { pin } = req.body;
  if (pin === (process.env.ADMIN_PIN || 'akash365')) {
    res.json({ success: true, token: 'admin_session_token' }); // In real app, use JWT
  } else {
    res.status(401).json({ success: false, message: 'Invalid Admin PIN' });
  }
});

// Vite middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
