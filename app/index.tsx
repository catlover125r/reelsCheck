import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from 'react-native'
import { router, useFocusEffect, Stack } from 'expo-router'
import * as Linking from 'expo-linking'
import { getAllReels, upsertReel } from '@/lib/store'
import { getResult } from '@/lib/api'
import { VerdictBadge } from '@/components/VerdictBadge'
import type { ReelRecord } from '@/lib/api'

export default function FeedScreen() {
  const [reels, setReels] = useState<ReelRecord[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const reelsRef = useRef<ReelRecord[]>([])

  const load = useCallback(async () => {
    const rows = await getAllReels()
    reelsRef.current = rows
    setReels(rows)
  }, [])

  // Reload list whenever screen is focused
  useFocusEffect(useCallback(() => { load() }, [load]))

  // Handle deep links from the share extension: reelcheck://reel/REEL_ID
  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url))
    Linking.getInitialURL().then(url => { if (url) handleDeepLink(url) })
    return () => sub.remove()
  }, [])

  async function handleDeepLink(url: string) {
    const parsed = Linking.parse(url)
    // reelcheck://reel/ID
    if (parsed.hostname === 'reel' && parsed.path) {
      const id = parsed.path.replace(/^\//, '')
      const result = await getResult(id)
      await upsertReel(result)
      await load()
      router.push(`/reel/${id}`)
    }
  }

  // Poll processing reels every 4 seconds
  useEffect(() => {
    const id = setInterval(async () => {
      const pending = reelsRef.current.filter(r => r.status === 'pending' || r.status === 'processing')
      if (!pending.length) return
      for (const reel of pending) {
        const result = await getResult(reel.id).catch(() => null)
        if (result && result.updated_at !== reel.updated_at) {
          await upsertReel(result)
        }
      }
      await load()
    }, 4000)
    return () => clearInterval(id)
  }, [load])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }, [load])

  function verdictStatus(reel: ReelRecord) {
    if (reel.status === 'processing' || reel.status === 'pending') return reel.status
    if (reel.status === 'error') return 'error'
    return reel.verdict ?? 'unverifiable'
  }

  function shortUrl(url: string) {
    return url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48)
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'ReelCheck' }} />
      <FlatList
        data={reels}
        keyExtractor={item => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#64748b" />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No reels yet</Text>
            <Text style={styles.emptyBody}>
              Share an Instagram Reel to ReelCheck using the iOS share sheet to get started.
            </Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => router.push(`/reel/${item.id}`)}
          >
            <View style={styles.rowLeft}>
              {(item.status === 'pending' || item.status === 'processing') ? (
                <ActivityIndicator size="small" color="#60a5fa" style={styles.spinner} />
              ) : (
                <Text style={styles.reelIcon}>🎬</Text>
              )}
              <View style={styles.rowText}>
                <Text style={styles.rowUrl} numberOfLines={1}>{shortUrl(item.url)}</Text>
                {item.summary && (
                  <Text style={styles.rowSummary} numberOfLines={2}>{item.summary}</Text>
                )}
              </View>
            </View>
            <VerdictBadge verdict={verdictStatus(item)} />
          </Pressable>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  separator: { height: 1, backgroundColor: '#1e293b' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  rowPressed: { backgroundColor: '#1e293b' },
  rowLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  spinner: { width: 24 },
  reelIcon: { fontSize: 22, width: 30, textAlign: 'center' },
  rowText: { flex: 1 },
  rowUrl: { color: '#e2e8f0', fontSize: 14, fontWeight: '500' },
  rowSummary: { color: '#64748b', fontSize: 12, marginTop: 2 },
  empty: { flex: 1, alignItems: 'center', paddingTop: 100, paddingHorizontal: 32 },
  emptyTitle: { color: '#e2e8f0', fontSize: 18, fontWeight: '600', marginBottom: 8 },
  emptyBody: { color: '#64748b', fontSize: 14, textAlign: 'center', lineHeight: 20 },
})
