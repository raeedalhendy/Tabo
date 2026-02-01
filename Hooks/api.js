// Hooks/api.js
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE = 'https://7stars-events.com/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 20000,
  headers: {
    Accept: 'application/json',
  },
});

// Attach token (if present) from AsyncStorage to every request
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('Token');
      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      // ignore token read errors, but log for debugging
      console.warn('api: failed to read token for request interceptor', e);
    }
    // ensure Accept header
    config.headers = config.headers || {};
    config.headers.Accept = config.headers.Accept || 'application/json';
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: central place to handle common response errors (optional)
api.interceptors.response.use(
  (resp) => resp,
  (error) => {
    // You may handle global errors here (401 refresh token, logging, ...)
    // console.warn('api response error', error?.response?.status, error?.message);
    return Promise.reject(error);
  }
);

export default api;
