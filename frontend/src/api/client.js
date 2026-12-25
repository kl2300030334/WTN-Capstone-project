import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('finvault_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
      localStorage.removeItem('finvault_token');
      localStorage.removeItem('finvault_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const AuthAPI = {
  login: (data) => api.post('/api/auth/login', data),
  register: (data) => api.post('/api/auth/register', data),
  me: () => api.get('/api/auth/me'),
};

export const CustomerAPI = {
  getProfile: () => api.get('/api/customers/me'),
  updateProfile: (data) => api.put('/api/customers/me', data),
  listBeneficiaries: () => api.get('/api/beneficiaries'),
  addBeneficiary: (data) => api.post('/api/beneficiaries', data),
  deleteBeneficiary: (id) => api.delete(`/api/beneficiaries/${id}`),
};

export const AccountAPI = {
  list: () => api.get('/api/accounts'),
  create: (data) => api.post('/api/accounts', data),
  getOne: (accountNumber) => api.get(`/api/accounts/${accountNumber}`),
  getBalance: (accountNumber) => api.get(`/api/accounts/${accountNumber}/balance`),
  deposit: (accountNumber, data) => api.post(`/api/accounts/${accountNumber}/deposit`, data),
  withdraw: (accountNumber, data) => api.post(`/api/accounts/${accountNumber}/withdraw`, data),
};

export const TransferAPI = {
  send: (data) => api.post('/api/transfers', data),
  list: () => api.get('/api/transfers'),
  getByRef: (ref) => api.get(`/api/transfers/${ref}`),
};

export const TransactionAPI = {
  list: (params) => api.get('/api/transactions', { params }),
  byAccount: (accountNumber) => api.get(`/api/transactions/account/${accountNumber}`),
};

export const NotificationAPI = {
  list: () => api.get('/api/notifications'),
  unreadCount: () => api.get('/api/notifications/unread-count'),
  markRead: (id) => api.patch(`/api/notifications/${id}/read`),
  markAllRead: () => api.post('/api/notifications/read-all'),
};

export const AdminAPI = {
  customers: () => api.get('/api/admin/customers'),
  customerStats: () => api.get('/api/admin/customers/stats'),
  updateKyc: (id, kycStatus) => api.patch(`/api/admin/customers/${id}/kyc`, { kycStatus }),
  accounts: () => api.get('/api/admin/accounts'),
  accountStats: () => api.get('/api/admin/accounts/stats'),
  updateAccountStatus: (id, status) => api.patch(`/api/admin/accounts/${id}/status`, { status }),
  transactions: (params) => api.get('/api/admin/transactions', { params }),
  transfers: () => api.get('/api/admin/transfers'),
  reportSummary: () => api.get('/api/admin/reports/summary'),
};

export default api;
