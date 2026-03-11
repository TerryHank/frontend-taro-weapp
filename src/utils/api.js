import Taro from '@tarojs/taro'

const FALLBACK_API_BASE = Taro.getEnv() === Taro.ENV_TYPE.WEB ? '' : 'https://beadcraft.cvalab.top'
const API_BASE = process.env.TARO_APP_API_BASE || FALLBACK_API_BASE

function parseUploadResponse (res) {
  let body = {}
  try {
    body = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
  } catch (err) {
    body = { detail: 'Invalid server response' }
  }

  if (res.statusCode >= 400) {
    throw new Error(body.detail || 'Request failed')
  }

  return body
}

function buildUrl (path) {
  return `${API_BASE}${path}`
}

export async function fetchPalette () {
  const res = await Taro.request({
    url: buildUrl('/api/palette'),
    method: 'GET'
  })

  if (res.statusCode >= 400) {
    throw new Error(res.data?.detail || 'Failed to fetch palette')
  }

  return res.data
}

export async function generatePattern ({ filePath, fileObj, formData }) {
  if (Taro.getEnv() === Taro.ENV_TYPE.WEB) {
    const fd = new FormData()
    if (fileObj) {
      fd.append('file', fileObj, fileObj.name || 'upload.png')
    }
    Object.keys(formData).forEach((key) => {
      fd.append(key, formData[key])
    })

    const resp = await fetch(buildUrl('/api/generate'), {
      method: 'POST',
      body: fd
    })

    const data = await resp.json()
    if (!resp.ok) {
      throw new Error(data?.detail || 'Generation failed')
    }
    return data
  }

  const res = await Taro.uploadFile({
    url: buildUrl('/api/generate'),
    filePath,
    name: 'file',
    formData
  })

  return parseUploadResponse(res)
}

export async function updateCellColor (payload) {
  const res = await Taro.request({
    url: buildUrl('/api/update_cell'),
    method: 'POST',
    data: payload,
    header: {
      'content-type': 'application/json'
    }
  })

  if (res.statusCode >= 400) {
    throw new Error(res.data?.detail || 'Failed to update cell')
  }

  return res.data
}

export async function exportFile (type, payload) {
  const res = await Taro.request({
    url: buildUrl(`/api/export/${type}`),
    method: 'POST',
    data: payload,
    responseType: 'arraybuffer',
    header: {
      'content-type': 'application/json'
    }
  })

  if (res.statusCode >= 400) {
    throw new Error('Export failed')
  }

  return res.data
}

export function getApiBase () {
  return API_BASE || '/api (proxy)'
}

