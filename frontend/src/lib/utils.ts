const COLOR_PALETTE: string[] = [
  '#3b82f6',
  '#ef4444',
  '#22c55e',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
  '#84cc16',
  '#6366f1',
  '#14b8a6',
  '#a855f7',
]

function hashUserId(userId: number): number {
  let hash = 0
  const str = String(userId)
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash)
}

export function generateColor(seed: number): string {
  const index = seed % COLOR_PALETTE.length
  return COLOR_PALETTE[index]
}

export function getUserColor(userId: number): string {
  const hash = hashUserId(userId)
  return generateColor(hash)
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfYesterday = new Date(startOfToday)
  startOfYesterday.setDate(startOfYesterday.getDate() - 1)
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())

  const diffTime = now.getTime() - date.getTime()
  const diffDays = Math.floor((startOfToday.getTime() - startOfDate.getTime()) / (1000 * 60 * 60 * 24))

  if (startOfDate.getTime() === startOfToday.getTime()) {
    const diffMinutes = Math.floor(diffTime / (1000 * 60))
    if (diffMinutes < 1) {
      return '刚刚'
    }
    if (diffMinutes < 60) {
      return `${diffMinutes} 分钟前`
    }
    const diffHours = Math.floor(diffMinutes / 60)
    return `${diffHours} 小时前`
  }

  if (startOfDate.getTime() === startOfYesterday.getTime()) {
    return '昨天'
  }

  if (diffDays < 7) {
    return `${diffDays} 天前`
  }

  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日`
  }

  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

export function formatDateTime(dateStr: string): string {
  const date = new Date(dateStr)
  const datePart = formatDate(dateStr)

  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const timePart = `${hours}:${minutes}`

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfYesterday = new Date(startOfToday)
  startOfYesterday.setDate(startOfYesterday.getDate() - 1)
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())

  if (startOfDate.getTime() === startOfToday.getTime() || startOfDate.getTime() === startOfYesterday.getTime()) {
    return `${datePart} ${timePart}`
  }

  if (date.getFullYear() === now.getFullYear()) {
    return `${datePart} ${timePart}`
  }

  return `${datePart} ${timePart}`
}
