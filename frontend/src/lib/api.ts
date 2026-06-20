import type { User, Doc, Folder, Comment, Version, SearchResult, NotificationItem } from '../types'
import { getUserColor } from './utils'

const TOKEN_KEY = 'kb_token'
const USER_KEY = 'kb_user'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getCurrentUser(): User | null {
  const userStr = localStorage.getItem(USER_KEY)
  if (!userStr) return null
  try {
    return JSON.parse(userStr) as User
  } catch {
    return null
  }
}

function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

function setUser(user: User): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

interface ApiError extends Error {
  status: number
  data?: unknown
}

class ApiErrorClass extends Error implements ApiError {
  status: number
  data?: unknown

  constructor(message: string, status: number, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

async function request<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }

  const token = getToken()
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const config: RequestInit = {
    ...options,
    headers,
  }

  try {
    const response = await fetch(url, config)

    let data: unknown = null
    const contentType = response.headers.get('content-type')
    if (contentType && contentType.includes('application/json')) {
      try {
        data = await response.json()
      } catch {
        data = null
      }
    } else {
      data = await response.text()
    }

    if (!response.ok) {
      const message =
        (data && typeof data === 'object' && 'message' in data && typeof (data as { message: string }).message === 'string')
          ? (data as { message: string }).message
          : response.statusText || `HTTP ${response.status}`
      throw new ApiErrorClass(message, response.status, data)
    }

    return data as T
  } catch (error) {
    if (error instanceof ApiErrorClass) {
      throw error
    }
    throw new ApiErrorClass(
      error instanceof Error ? error.message : '网络请求失败',
      0
    )
  }
}

function toCamelCase(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
}

function convertKeysToCamelCase<T>(obj: any): T {
  if (obj === null || obj === undefined) return obj as T
  if (Array.isArray(obj)) {
    return obj.map((item) => convertKeysToCamelCase<any>(item)) as unknown as T
  }
  if (typeof obj !== 'object') return obj as T

  const result: Record<string, any> = {}
  for (const key of Object.keys(obj)) {
    const camelKey = toCamelCase(key)
    result[camelKey] = convertKeysToCamelCase(obj[key])
  }
  return result as T
}

function convertUser(data: any): User {
  const converted = convertKeysToCamelCase<User>(data)
  return {
    ...converted,
    display_name: converted.display_name ?? data.display_name,
  }
}

function convertDoc(data: any): Doc {
  const converted = convertKeysToCamelCase<Doc>(data)
  return {
    ...converted,
    folderId: converted.folderId ?? data.folder_id ?? null,
    folder_id: data.folder_id ?? converted.folderId ?? null,
    createdBy: converted.createdBy ?? data.user_id ?? 0,
    user_id: data.user_id ?? converted.createdBy ?? 0,
    createdAt: converted.createdAt ?? data.created_at ?? '',
    created_at: data.created_at ?? converted.createdAt ?? '',
    updatedAt: converted.updatedAt ?? data.updated_at ?? '',
    updated_at: data.updated_at ?? converted.updatedAt ?? '',
    lastEditedBy: converted.lastEditedBy ?? data.last_edited_by,
    last_edited_by: data.last_edited_by ?? converted.lastEditedBy,
    version: converted.version ?? data.version ?? 1,
  }
}

function convertFolder(data: any): Folder {
  const converted = convertKeysToCamelCase<Folder>(data)
  return {
    ...converted,
    parentId: converted.parentId ?? data.parent_id ?? null,
    parent_id: data.parent_id ?? converted.parentId ?? null,
    createdAt: converted.createdAt ?? data.created_at ?? '',
    created_at: data.created_at ?? converted.createdAt ?? '',
    updatedAt: converted.updatedAt ?? data.updated_at ?? '',
    updated_at: data.updated_at ?? converted.updatedAt ?? '',
    sort_order: data.sort_order ?? converted.sort_order,
    children: converted.children ? converted.children.map(convertFolder) : undefined,
  }
}

function convertVersion(data: any): Version {
  const converted = convertKeysToCamelCase<Version>(data)
  return {
    ...converted,
    docId: converted.docId ?? data.doc_id,
    doc_id: data.doc_id ?? converted.docId,
    version: converted.version ?? data.version ?? 1,
    title: converted.title ?? data.title,
    content: converted.content ?? data.content,
    description: converted.description ?? data.description,
    message: converted.message ?? data.message,
    createdBy: converted.createdBy ?? data.user_id,
    user_id: data.user_id ?? converted.createdBy,
    createdAt: converted.createdAt ?? data.created_at ?? '',
    created_at: data.created_at ?? converted.createdAt ?? '',
    username: converted.username ?? data.username,
    display_name: converted.display_name ?? data.display_name,
  }
}

function convertComment(data: any): Comment {
  const converted = convertKeysToCamelCase<Comment>(data)
  let position = converted.position
  if (data.position && typeof data.position === 'string') {
    try {
      position = JSON.parse(data.position)
    } catch {
      position = undefined
    }
  }

  const userId = converted.userId ?? data.user_id ?? 0
  const username = data['u.username'] ?? data.username ?? converted.username
  const displayName = data['u.display_name'] ?? data.display_name ?? converted.display_name
  const avatar = data['u.avatar'] ?? data.avatar

  const user: User | undefined = username
    ? {
        id: userId,
        username,
        display_name: displayName,
        avatar,
        color: getUserColor(userId),
      }
    : undefined

  return {
    ...converted,
    docId: converted.docId ?? data.doc_id ?? 0,
    doc_id: data.doc_id ?? converted.docId ?? 0,
    userId,
    user_id: data.user_id ?? converted.userId ?? 0,
    user,
    position,
    resolved: converted.resolved ?? data.resolved ?? false,
    createdAt: converted.createdAt ?? data.created_at ?? '',
    created_at: data.created_at ?? converted.createdAt ?? '',
    updatedAt: converted.updatedAt ?? data.updated_at ?? '',
    updated_at: data.updated_at ?? converted.updatedAt ?? '',
    username,
    display_name: displayName,
  }
}

function convertSearchResult(data: any): SearchResult {
  const converted = convertKeysToCamelCase<SearchResult>(data)
  return {
    ...converted,
    type: converted.type ?? 'doc',
    folder_id: data.folder_id ?? converted.folder_id,
    snippet: converted.snippet ?? data.snippet,
    createdAt: converted.createdAt ?? data.created_at,
    created_at: data.created_at ?? converted.createdAt,
    updatedAt: converted.updatedAt ?? data.updated_at ?? '',
    updated_at: data.updated_at ?? converted.updatedAt ?? '',
  }
}

function convertNotification(data: any): NotificationItem {
  const converted = convertKeysToCamelCase<NotificationItem>(data)
  return {
    ...converted,
    relatedId: converted.relatedId ?? data.related_id ?? 0,
    related_id: data.related_id ?? converted.relatedId ?? 0,
    isRead: converted.isRead ?? data.is_read ?? false,
    is_read: data.is_read ?? converted.isRead ?? false,
    createdAt: converted.createdAt ?? data.created_at ?? '',
    created_at: data.created_at ?? converted.createdAt ?? '',
  }
}

interface LoginResponse {
  token: string
  user: User
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  const data = await request<{ token: string; user: any }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
  const user = convertUser(data.user)
  setToken(data.token)
  setUser(user)
  return { token: data.token, user }
}

export function logout(): void {
  clearAuth()
}

export async function getMe(): Promise<User> {
  const data = await request<{ user: any }>('/api/auth/me')
  return convertUser(data.user)
}

export async function listDocs(folderId?: number | null): Promise<Doc[]> {
  const params = new URLSearchParams()
  if (folderId !== undefined && folderId !== null) {
    params.append('folder_id', String(folderId))
  }
  const query = params.toString()
  const data = await request<{ docs: any[] }>(`/api/docs${query ? `?${query}` : ''}`)
  return (data.docs || []).map(convertDoc)
}

export async function getDoc(id: number): Promise<Doc> {
  const data = await request<{ doc: any }>(`/api/docs/${id}`)
  return convertDoc(data.doc)
}

interface CreateDocParams {
  title: string
  content?: string
  folder_id?: number | null
}

export async function createDoc(params: CreateDocParams): Promise<Doc> {
  const body: any = {
    title: params.title,
    content: params.content ?? '',
  }
  if (params.folder_id !== undefined) {
    body.folder_id = params.folder_id
  }
  const data = await request<{ doc: any }>('/api/docs', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return convertDoc(data.doc)
}

interface UpdateDocParams {
  title?: string
  content?: string
  folder_id?: number | null
  yjs_state?: string
}

export async function updateDoc(id: number, params: UpdateDocParams): Promise<Doc> {
  const body: any = {}
  if (params.title !== undefined) body.title = params.title
  if (params.content !== undefined) body.content = params.content
  if (params.folder_id !== undefined) body.folder_id = params.folder_id
  if (params.yjs_state !== undefined) body.yjs_state = params.yjs_state

  const data = await request<{ doc: any }>(`/api/docs/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
  return convertDoc(data.doc)
}

export async function deleteDoc(id: number): Promise<void> {
  await request<{ success?: boolean }>(`/api/docs/${id}`, {
    method: 'DELETE',
  })
}

export async function listVersions(docId: number): Promise<Version[]> {
  const data = await request<{ versions: any[] }>(`/api/docs/${docId}/versions`)
  return (data.versions || []).map(convertVersion)
}

export async function getVersion(docId: number, versionId: number): Promise<Version> {
  const data = await request<{ version: any }>(`/api/docs/${docId}/versions/${versionId}`)
  return convertVersion(data.version)
}

interface RollbackParams {
  version_id: number
}

export async function rollbackDoc(docId: number, params: RollbackParams): Promise<Doc> {
  const data = await request<{ doc: any }>(`/api/docs/${docId}/rollback`, {
    method: 'POST',
    body: JSON.stringify(params),
  })
  return convertDoc(data.doc)
}

export async function listFolders(): Promise<Folder[]> {
  const data = await request<{ folders: any[] }>('/api/folders')
  return (data.folders || []).map(convertFolder)
}

export async function getFoldersTree(): Promise<Folder[]> {
  const data = await request<{ tree: any[] }>('/api/folders/tree')
  return (data.tree || []).map(convertFolder)
}

interface CreateFolderParams {
  name: string
  parent_id?: number | null
}

export async function createFolder(params: CreateFolderParams): Promise<Folder> {
  const body: any = { name: params.name }
  if (params.parent_id !== undefined) {
    body.parent_id = params.parent_id
  }
  const data = await request<{ folder: any }>('/api/folders', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return convertFolder(data.folder)
}

interface UpdateFolderParams {
  name?: string
  parent_id?: number | null
}

export async function updateFolder(id: number, params: UpdateFolderParams): Promise<Folder> {
  const body: any = {}
  if (params.name !== undefined) body.name = params.name
  if (params.parent_id !== undefined) body.parent_id = params.parent_id

  const data = await request<{ folder: any }>(`/api/folders/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
  return convertFolder(data.folder)
}

export async function deleteFolder(id: number): Promise<void> {
  await request<{ success?: boolean }>(`/api/folders/${id}`, {
    method: 'DELETE',
  })
}

export async function listComments(docId: number): Promise<Comment[]> {
  const data = await request<{ comments: any[] }>(`/api/comments/${docId}`)
  return (data.comments || []).map(convertComment)
}

interface CreateCommentParams {
  doc_id: number
  content: string
  position?: {
    line: number
    column: number
  }
}

export async function createComment(params: CreateCommentParams): Promise<Comment> {
  const body: any = {
    doc_id: params.doc_id,
    content: params.content,
  }
  if (params.position !== undefined) {
    body.position = JSON.stringify(params.position)
  }
  const data = await request<{ comment: any }>('/api/comments', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return convertComment(data.comment)
}

export async function deleteComment(id: number): Promise<void> {
  await request<{ success?: boolean }>(`/api/comments/${id}`, {
    method: 'DELETE',
  })
}

export async function searchDocs(q: string): Promise<SearchResult[]> {
  const params = new URLSearchParams({ q })
  const data = await request<{ results: any[] }>(`/api/search?${params.toString()}`)
  return (data.results || []).map(convertSearchResult)
}

export async function listUsers(): Promise<User[]> {
  const data = await request<{ users: any[] }>('/api/users')
  return (data.users || []).map(convertUser)
}

export async function listNotifications(): Promise<NotificationItem[]> {
  const data = await request<{ notifications: any[] }>('/api/notifications')
  return (data.notifications || []).map(convertNotification)
}

export async function markNotificationRead(id: string): Promise<void> {
  await request<{ success?: boolean }>(`/api/notifications/${id}/read`, {
    method: 'POST',
  })
}

export async function markAllNotificationsRead(): Promise<void> {
  await request<{ success?: boolean }>('/api/notifications/read-all', {
    method: 'POST',
  })
}
