import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const api = {
  // HCP endpoints
  getHCPs: async (params = {}) => {
    const response = await axiosInstance.get('/api/hcps', { params });
    return response.data;
  },

  getHCP: async (id) => {
    const response = await axiosInstance.get(`/api/hcps/${id}`);
    return response.data;
  },

  createHCP: async (data) => {
    const response = await axiosInstance.post('/api/hcps', data);
    return response.data;
  },

  // Interaction endpoints
  getInteractions: async (params = {}) => {
    const response = await axiosInstance.get('/api/interactions', { params });
    return response.data;
  },

  getInteraction: async (id) => {
    const response = await axiosInstance.get(`/api/interactions/${id}`);
    return response.data;
  },

  createInteraction: async (data) => {
    const response = await axiosInstance.post('/api/interactions', data);
    return response.data;
  },

  updateInteraction: async (id, data) => {
    const response = await axiosInstance.put(`/api/interactions/${id}`, data);
    return response.data;
  },

  deleteInteraction: async (id) => {
    const response = await axiosInstance.delete(`/api/interactions/${id}`);
    return response.data;
  },

  // Materials and Samples
  getMaterials: async (params = {}) => {
    const response = await axiosInstance.get('/api/materials', { params });
    return response.data;
  },

  getSamples: async (params = {}) => {
    const response = await axiosInstance.get('/api/samples', { params });
    return response.data;
  },

  // Chat / AI Assistant
  sendChatMessage: async (message, conversationHistory = []) => {
    const response = await axiosInstance.post('/api/chat', {
      message,
      conversation_history: conversationHistory,
    });
    return response.data;
  },

  summarizeVoiceNote: async (transcript, hcpId = null) => {
    const response = await axiosInstance.post('/api/voice-summarize', {
      transcript,
      hcp_id: hcpId,
    });
    return response.data;
  },

  // Extract interaction details (no save) - for form auto-fill
  extractInteraction: async (message) => {
    const response = await axiosInstance.post('/api/extract-interaction', {
      message,
    });
    return response.data;
  },

  // Follow-ups
  getFollowUps: async (params = {}) => {
    const response = await axiosInstance.get('/api/follow-ups', { params });
    return response.data;
  },

  createFollowUp: async (data) => {
    const response = await axiosInstance.post('/api/follow-ups', data);
    return response.data;
  },

  // Agent tools info
  getAgentTools: async () => {
    const response = await axiosInstance.get('/api/agent/tools');
    return response.data;
  },

  // Health check
  healthCheck: async () => {
    const response = await axiosInstance.get('/health');
    return response.data;
  },
};

export default api;
