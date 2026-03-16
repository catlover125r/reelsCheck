// Update this to your server's address when deployed
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://reelchecker-production.up.railway.app'

export interface ReelRecord {
  id: string
  url: string
  status: 'pending' | 'processing' | 'done' | 'error'
  tier: 'text' | 'caption' | 'video' | 'video-enhanced' | null
  verdict: 'true' | 'false' | 'misleading' | 'unverifiable' | null
  confidence: 'high' | 'medium' | 'low' | null
  summary: string | null
  claims: { claim: string; verdict: string; explanation: string }[] | null
  sources: { title: string; url: string }[] | null
  error: string | null
  created_at: number
  updated_at: number
}

export async function submitReel(url: string): Promise<ReelRecord> {
  const res = await fetch(`${BASE_URL}/api/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error ?? 'Failed to submit reel')
  }
  return res.json()
}

export async function getResult(id: string): Promise<ReelRecord> {
  const res = await fetch(`${BASE_URL}/api/result/${id}`)
  if (!res.ok) throw new Error('Failed to fetch result')
  return res.json()
}

export async function requestVideoAnalysis(id: string): Promise<{ id: string; status: string }> {
  const res = await fetch(`${BASE_URL}/api/check/video`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error ?? 'Failed to request video analysis')
  }
  return res.json()
}
