import { View, Text, StyleSheet } from 'react-native'
import type { ReelRecord } from '@/lib/api'

type Verdict = ReelRecord['verdict'] | 'pending' | 'processing' | 'error'

const CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  true:          { label: 'TRUE',         bg: '#1a4a2e', color: '#4ade80' },
  false:         { label: 'FALSE',        bg: '#4a1a1a', color: '#f87171' },
  misleading:    { label: 'MISLEADING',   bg: '#4a3a1a', color: '#fb923c' },
  unverifiable:  { label: 'UNVERIFIABLE', bg: '#2a2a3a', color: '#94a3b8' },
  pending:       { label: 'PENDING',      bg: '#1e293b', color: '#64748b' },
  processing:    { label: 'ANALYZING…',   bg: '#1e293b', color: '#60a5fa' },
  error:         { label: 'ERROR',        bg: '#3a1a2a', color: '#e879f9' },
}

export function VerdictBadge({
  verdict,
  size = 'sm',
}: {
  verdict: Verdict
  size?: 'sm' | 'lg'
}) {
  const cfg = CONFIG[verdict ?? 'pending'] ?? CONFIG['pending']
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }, size === 'lg' && styles.badgeLg]}>
      <Text style={[styles.text, { color: cfg.color }, size === 'lg' && styles.textLg]}>
        {cfg.label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  badgeLg: {
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  textLg: {
    fontSize: 15,
    letterSpacing: 1,
  },
})
