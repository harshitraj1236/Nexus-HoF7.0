const AUTH_STORAGE_KEY = "nexus.auth"

function normalizeAuthSession(authSession) {
  if (!authSession) {
    return null
  }

  const accessToken = authSession.accessToken ?? authSession.token ?? null
  const user = authSession.user ?? null

  if (!accessToken || !user) {
    return null
  }

  return {
    accessToken,
    user,
  }
}

export function getStoredAuth() {
  if (typeof window === "undefined") {
    return null
  }

  const rawValue = window.localStorage.getItem(AUTH_STORAGE_KEY)

  if (!rawValue) {
    return null
  }

  try {
    return normalizeAuthSession(JSON.parse(rawValue))
  } catch {
    return null
  }
}

export function saveStoredAuth(authSession) {
  if (typeof window === "undefined") {
    return
  }

  const normalizedAuthSession = normalizeAuthSession(authSession)

  if (!normalizedAuthSession) {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
    return
  }

  window.localStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify(normalizedAuthSession),
  )
}

export function clearStoredAuth() {
  if (typeof window === "undefined") {
    return
  }

  window.localStorage.removeItem(AUTH_STORAGE_KEY)
}

export function getStoredToken() {
  return getStoredAuth()?.accessToken ?? null
}

export function getStoredUser() {
  return getStoredAuth()?.user ?? null
}

async function parseResponse(response) {
  return response.json().catch(() => ({}))
}

async function refreshAccessToken() {
  const response = await fetch("/api/users/refresh-token", {
    method: "POST",
    credentials: "include",
  })

  const data = await parseResponse(response)

  if (!response.ok || !data.accessToken || !data.user) {
    clearStoredAuth()
    return null
  }

  const refreshedSession = {
    accessToken: data.accessToken,
    user: data.user,
  }

  saveStoredAuth(refreshedSession)
  return refreshedSession
}

export async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    token = getStoredToken(),
    headers = {},
    retryOnAuthFailure = true,
  } = options

  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData

  const response = await fetch(path, {
    method,
    credentials: "include",
    headers: {
      ...(!isFormData && body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body !== undefined
      ? { body: isFormData ? body : JSON.stringify(body) }
      : {}),
  })

  if (response.status === 401 && retryOnAuthFailure && token) {
    const refreshedSession = await refreshAccessToken()

    if (refreshedSession?.accessToken) {
      return apiRequest(path, {
        ...options,
        token: refreshedSession.accessToken,
        retryOnAuthFailure: false,
      })
    }
  }

  const data = await parseResponse(response)

  if (!response.ok) {
    throw new Error(data.message || "Request failed")
  }

  return data
}

export async function fetchProfile(walletAddress) {
  if (!walletAddress) {
    throw new Error("walletAddress is required")
  }

  return apiRequest(`/api/users/profile/${walletAddress}`)
}
