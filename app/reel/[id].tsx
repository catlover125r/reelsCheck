import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { getReelById, upsertReel } from '@/lib/store'
import { getResult, requestVideoAnalysis } from '@/lib/api'
import { VerdictBadge } from '@/components/VerdictBadge'
import type { ReelRecord } from '@/lib/api'

const TIER_LABEL: Record<string, string> = {
  text:            'Analyzed from transcript',
  caption:         'Analyzed from caption',
  video:           'Analyzed from video',
  'video-enhanced': 'Deep video analysis',
}

const CLAIM_COLORS: Record<string, string> = {
  true: '#4ade80',
  false: '#f87171',
  misleading: '#fb923c',
  unverifiable: '#94a3b8',
}

export default function DetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [reel, setReel] = useState<ReelRecord | null>(null)
  const [videoLoading, setVideoLoading] = useState(false)

  const load = useCallback(async () => {
    const local = await getReelById(id)
    if (local) {
      setReel(local)
      if (local.status === 'done' || local.status === 'error') return
    }
    const remote = await getResult(id).catch(() => null)
    if (remote) {
      await upsertReel(remote)
      setReel(remote)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  // Poll while processing
  useEffect(() => {
    if (!reel || reel.status === 'done' || reel.status === 'error') return
    const interval = setInterval(async () => {
      const result = await getResult(id).catch(() => null)
      if (result) {
        await upsertReel(result)
        setReel(result)
      }
    }, 4000)
    return () => clearInterval(interval)
  }, [reel?.status, id])

  async function handleAnalyzeVideo() {
    if (!reel) return
    Alert.alert(
      'Analyze Video',
      'This will download and analyze the full video with AI. It may take a minute.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Analyze',
          onPress: async () => {
            setVideoLoading(true)
            try {
              await requestVideoAnalysis(reel.id)
              setReel(prev => prev ? { ...prev, status: 'processing' } : prev)
            } catch (e) {
              Alert.alert('Error', e instanceof Error ? e.message : 'Failed to start video analysis')
            } finally {
              setVideoLoading(false)
            }
          },
        },
      ]
    )
  }

  if (!reel) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#60a5fa" />
      </View>
    )
  }

  const isProcessing = reel.status === 'pending' || reel.status === 'processing'
  const canAnalyzeVideo = !isProcessing && reel.tier !== 'video' && reel.tier !== 'video-enhanced'

  return (
    <>
      <Stack.Screen options={{ title: 'Fact Check' }} />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>

        {/* URL */}
        <Pressable onPress={() => Linking.openURL(reel.url)}>
          <Text style={styles.urlText} numberOfLines={2}>{reel.url}</Text>
        </Pressable>

        {/* Status / verdict */}
        {isProcessing ? (
          <View style={styles.processingBox}>
            <ActivityIndicator color="#60a5fa" />
            <Text style={styles.processingText}>Analyzing reel…</Text>
          </View>
        ) : reel.status === 'error' ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>Analysis failed</Text>
            <Text style={styles.errorBody}>{reel.error}</Text>
          </View>
        ) : (
          <>
            {/* Verdict card */}
            <View style={styles.verdictCard}>
              <VerdictBadge verdict={reel.verdict} size="lg" />
              {reel.confidence && (
                <Text style={styles.confidence}>Confidence: {reel.confidence}</Text>
              )}
              {reel.summary && <Text style={styles.summary}>{reel.summary}</Text>}
              {reel.tier && (
                <Text style={styles.tier}>{TIER_LABEL[reel.tier] ?? reel.tier}</Text>
              )}
            </View>

            {/* Claims */}
            {reel.claims && reel.claims.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Claims</Text>
                {reel.claims.map((claim, i) => (
                  <View key={i} style={styles.claimCard}>
                    <View style={styles.claimHeader}>
                      <Text
                        style={[
                          styles.claimVerdict,
                          { color: CLAIM_COLORS[claim.verdict] ?? '#94a3b8' },
                        ]}
                      >
                        {claim.verdict.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.claimText}>{claim.claim}</Text>
                    <Text style={styles.claimExplanation}>{claim.explanation}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Sources */}
            {reel.sources && reel.sources.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Sources</Text>
                {reel.sources.map((s, i) => (
                  <Pressable
                    key={i}
                    style={styles.sourceRow}
                    onPress={() => Linking.openURL(s.url)}
                  >
                    <Text style={styles.sourceTitle}>{s.title}</Text>
                    <Text style={styles.sourceUrl} numberOfLines={1}>{s.url}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}

        {/* Analyze Video button */}
        <View style={styles.videoSection}>
          <Pressable
            style={[
              styles.videoBtn,
              (!canAnalyzeVideo || videoLoading) && styles.videoBtnDisabled,
            ]}
            onPress={handleAnalyzeVideo}
            disabled={!canAnalyzeVideo || videoLoading}
          >
            {videoLoading ? (
              <ActivityIndicator size="small" color="#60a5fa" />
            ) : (
              <Text style={styles.videoBtnText}>
                {reel.tier === 'video' || reel.tier === 'video-enhanced'
                  ? 'Video analysis complete'
                  : 'Analyze Video'}
              </Text>
            )}
          </Pressable>
          {canAnalyzeVideo && (
            <Text style={styles.videoHint}>
              Downloads and analyzes the full video for a more thorough fact-check.
            </Text>
          )}
        </View>
      </ScrollView>
    </>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content: { padding: 16, gap: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },

  urlText: { color: '#60a5fa', fontSize: 13, textDecorationLine: 'underline' },

  processingBox: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#1e293b', borderRadius: 12, padding: 20,
  },
  processingText: { color: '#94a3b8', fontSize: 15 },

  errorBox: { backgroundColor: '#2d1b1b', borderRadius: 12, padding: 16 },
  errorTitle: { color: '#f87171', fontWeight: '700', marginBottom: 6 },
  errorBody: { color: '#fca5a5', fontSize: 13 },

  verdictCard: {
    backgroundColor: '#1e293b', borderRadius: 14, padding: 20, gap: 10,
  },
  confidence: { color: '#64748b', fontSize: 13 },
  summary: { color: '#e2e8f0', fontSize: 15, lineHeight: 22 },
  tier: { color: '#475569', fontSize: 12 },

  section: { gap: 10 },
  sectionTitle: { color: '#94a3b8', fontSize: 13, fontWeight: '600', letterSpacing: 0.5 },

  claimCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 14, gap: 6 },
  claimHeader: { flexDirection: 'row' },
  claimVerdict: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  claimText: { color: '#e2e8f0', fontSize: 14, fontWeight: '500' },
  claimExplanation: { color: '#94a3b8', fontSize: 13, lineHeight: 19 },

  sourceRow: { backgroundColor: '#1e293b', borderRadius: 10, padding: 12 },
  sourceTitle: { color: '#e2e8f0', fontSize: 14, fontWeight: '500' },
  sourceUrl: { color: '#60a5fa', fontSize: 12, marginTop: 2 },

  videoSection: { marginTop: 8, gap: 8 },
  videoBtn: {
    backgroundColor: '#1e3a5f', borderRadius: 12, padding: 16,
    alignItems: 'center',
  },
  videoBtnDisabled: { backgroundColor: '#1e293b', opacity: 0.5 },
  videoBtnText: { color: '#60a5fa', fontWeight: '600', fontSize: 15 },
  videoHint: { color: '#475569', fontSize: 12, textAlign: 'center' },
})
