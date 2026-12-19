import api from '../config/axios.config';

export async function askAiChat(message, options = {}) {
  const response = await api.post('/ai-chat', { message }, {
    schoolScoped: true,
    timeout: 270000,
    ...options,
  });
  return response.data?.data || response.data;
}
