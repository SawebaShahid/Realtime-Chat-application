import axios from 'axios';

// Create axios instance
const api = axios.create({
  baseURL: '',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to automatically inject JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('chat_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export const authService = {
  async login(payload: any) {
    const res = await api.post('/api/auth/login', payload);
    return res.data;
  },
  async register(payload: any) {
    const res = await api.post('/api/auth/register', payload);
    return res.data;
  },
  async getMe() {
    const res = await api.get('/api/auth/me');
    return res.data;
  },
  async socialLogin(firebaseToken: string) {
    const res = await api.post('/api/auth/social', { firebaseToken });
    return res.data;
  }
};

export const userService = {
  async getUsers(search = '') {
    const res = await api.get(`/api/users?search=${encodeURIComponent(search)}`);
    return res.data;
  },
  async updateProfile(payload: { name?: string; username?: string; avatar?: string }) {
    const res = await api.post('/api/profile/update', payload);
    return res.data;
  }
};

export const chatService = {
  async getRecentChats() {
    const res = await api.get('/api/chats');
    return res.data;
  },
  async getMessages(params: { receiverId?: string; groupId?: string }) {
    const query = params.receiverId 
      ? `receiverId=${params.receiverId}` 
      : `groupId=${params.groupId}`;
    const res = await api.get(`/api/messages?${query}`);
    return res.data;
  },
  async uploadFile(filename: string, base64Data: string) {
    const res = await api.post('/api/upload', { filename, base64Data });
    return res.data;
  },
  async createGroup(payload: { name: string; description?: string; avatar?: string; members: string[] }) {
    const res = await api.post('/api/groups', payload);
    return res.data;
  },
  async updateGroupMembers(groupId: string, members: string[]) {
    const res = await api.post(`/api/groups/${groupId}/members`, { members });
    return res.data;
  }
};

export default api;