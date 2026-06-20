export interface User {
  id: number
  username: string
  email?: string
  avatar?: string
  color?: string
  display_name?: string
}

export interface Folder {
  id: number
  name: string
  parentId: number | null
  parent_id?: number | null
  children?: Folder[]
  docs?: Doc[]
  createdAt: string
  created_at?: string
  updatedAt: string
  updated_at?: string
  sort_order?: number
}

export interface Doc {
  id: number
  title: string
  content: string
  folderId: number | null
  folder_id?: number | null
  createdBy: number
  user_id?: number
  createdAt: string
  created_at?: string
  updatedAt: string
  updated_at?: string
  lastEditedBy?: number
  last_edited_by?: number
  version: number
}

export interface Comment {
  id: number
  docId: number
  doc_id?: number
  userId: number
  user_id?: number
  user?: User
  content: string
  position?: {
    line: number
    column: number
  }
  resolved: boolean
  createdAt: string
  created_at?: string
  updatedAt: string
  updated_at?: string
  username?: string
  display_name?: string
}

export interface Version {
  id: number
  docId: number
  doc_id?: number
  content: string
  createdBy: number
  user_id?: number
  user?: User
  message?: string
  createdAt: string
  created_at?: string
  version?: number
  title?: string
  description?: string
  username?: string
  display_name?: string
}

export interface PresenceUser extends User {
  socketId: string
  cursor?: {
    line: number
    column: number
  }
  lastActive: string
}

export interface SearchResult {
  type: 'doc' | 'folder'
  id: number
  title: string
  matches?: string[]
  updatedAt: string
  folder_id?: number | null
  snippet?: string
  createdAt?: string
  created_at?: string
  updated_at?: string
}

export interface NotificationItem {
  id: string
  type: string
  title: string
  content: string
  relatedId: number
  related_id?: number
  isRead: boolean
  is_read?: boolean
  createdAt: string
  created_at?: string
}
