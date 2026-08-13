import axios from 'axios'

// In local development with Vite, /api is proxied to localhost:8000.
// In production (Vercel), VITE_API_URL can point to your deployed backend (e.g., https://your-backend.onrender.com).
const API_URL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
  : '/api'

export const analyzePDF = async (file, onProgress) => {
  const formData = new FormData()
  formData.append('file', file)
  const response = await axios.post(`${API_URL}/analyze`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (onProgress && e.total) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    },
  })
  return response.data
}

export const exportDocument = async (file, format) => {
  const formData = new FormData()
  formData.append('file', file)
  const response = await axios.post(`${API_URL}/export/${format}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    responseType: 'text',
  })
  return response.data
}

export const exportTableFile = async (file, format) => {
  /** Export tables as CSV or Excel and trigger browser download. */
  const formData = new FormData()
  formData.append('file', file)
  const response = await axios.post(`${API_URL}/export/${format}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    responseType: 'blob',
  })
  return response.data
}

export const chatWithDocument = async (question, elements, filename, apiKey, model = 'llama-3.1-8b-instant') => {
  const response = await axios.post(
    `${API_URL}/chat`,
    { question, elements, filename, model },
    {
      headers: {
        'Content-Type': 'application/json',
        'X-Groq-Api-Key': apiKey,
      },
    }
  )
  return response.data
}
