export interface User {
  id: number
  username: string
  email?: string
  avatar?: string
  color?: string
}

export interface Folder {
  id: number
  name: string
  parentId: number | null
  children?: Folder[]
  docs?: Doc[]
  createdAt: string
  updatedAt: string
}

export interface Doc {
  id: number
  title: string
  content: string
  folderId: number | null
  createdBy: number
  createdAt: string
  updatedAt: string
  lastEditedBy?: number
  version: number
}

export interface Comment {
  id: number
  docId: number
  userId: number
  user?: User
  content: string
  position?: {
    line: number
    column: number
  }
  resolved: boolean
  createdAt: string
  updatedAt: string
}

export interface Version {
  id: number
  docId: number
  content: string
  createdBy: number
  user?: User
  message?: string
  createdAt: string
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
}
