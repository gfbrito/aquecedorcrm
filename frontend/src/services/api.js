import axios from 'axios';
import { mockNumbers, mockConversations, mockCampaigns, mockAiSettings, mockExpertPrompts } from '../data/mockData';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('@SaasCrm:token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Optional: Response interceptor for auto-logout on 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // In a more robust setup, you'd attempt to refresh token here
      // For now, force logout if token is invalid
      console.warn('[API] Token expired or invalid, logging out.');
      localStorage.removeItem('@SaasCrm:token');
      localStorage.removeItem('@SaasCrm:user');
      window.dispatchEvent(new Event('auth:unauthorized'));
    }
    return Promise.reject(error);
  }
);

// PREVIEW MODE OVERRIDE
const originalGet = api.get;
api.get = async (url, config) => {
  if (url === '/numbers') return { data: { data: mockNumbers } };
  if (url === '/conversations') return { data: { data: mockConversations } };
  if (url === '/campaigns') return { data: { data: mockCampaigns } };
  if (url === '/settings') return { data: { data: mockAiSettings } };
  if (url.includes('/prompts')) return { data: { data: mockExpertPrompts } };
  return originalGet(url, config);
};

const originalPost = api.post;
api.post = async (url, data, config) => {
  if (url.includes('/prompts')) {
    const newPrompt = { 
      id: Date.now().toString(), 
      tag_name: data.tagName, 
      prompt_text: data.promptText, 
      is_active: true 
    };
    mockExpertPrompts.push(newPrompt);
    return { data: { data: newPrompt } };
  }
  return originalPost(url, data, config);
};

const originalDelete = api.delete;
api.delete = async (url, config) => {
  if (url.includes('/prompts')) return { data: { success: true } };
  return originalDelete(url, config);
};

export default api;
