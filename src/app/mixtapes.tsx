import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { MIXTAPES, TRACKS, usePlayer } from '@/store/player';

export default function MixtapesScreen() {
  const insets = useSafeAreaInsets();
  const index = usePlayer((s) => s.index);
  const playing = usePlayer((s) => s.playing);
  const queue = usePlayer((s) => s.queue);
  const playQueue = usePlayer((s) => s.playQueue);
  const toggle = usePlayer((s) => s.toggle);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}
    >
      <Text style={styles.eyebrow}>CURATED AND CUSTOM</Text>
      <Text style={styles.heading}>Mixtapes</Text>
      <Text style={styles.sub}>{MIXTAPES.length} cassettes on the shelf</Text>

      <View style={styles.list}>
        {MIXTAPES.map((tape) => {
          // This tape is "on" only if it is the tape you started (its songs are the queue).
          const isOn = queue !== null && queue.join(',') === tape.tracks.join(',');
          const isPlaying = isOn && playing;

          return (
            <Pressable
              key={tape.id}
              onPress={() => (isOn ? toggle() : playQueue(tape.tracks))}
              accessibilityRole="button"
              accessibilityLabel={`${isPlaying ? 'Pause' : 'Play'} ${tape.title}`}
              style={[styles.card, isOn && { borderColor: tape.accent }]}
            >
              <View style={styles.cardTop}>
                <View style={[styles.tapeIcon, { backgroundColor: tape.accent }]}>
                  <MaterialCommunityIcons name="cassette" size={26} color="#120F0D" />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{tape.title}</Text>
                  <Text style={styles.blurb}>{tape.blurb}</Text>
                  <Text style={styles.meta}>
                    {tape.tracks.length} tracks · {tape.minutes} min
                  </Text>
                </View>

                <View style={[styles.playCircle, { borderColor: tape.accent }]}>
                  <Ionicons name={isPlaying ? 'pause' : 'play'} size={18} color={tape.accent} />
                </View>
              </View>

              <View style={styles.trackList}>
                {tape.tracks.map((t, n) => (
                  <Text
                    key={`${tape.id}-${n}`}
                    numberOfLines={1}
                    style={[styles.trackLine, isOn && t === index && { color: tape.accent }]}
                  >
                    {n + 1}. {TRACKS[t].title} · {TRACKS[t].artist}
                  </Text>
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#120F0D',
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  eyebrow: {
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    letterSpacing: 2,
    color: '#E28A3B',
  },
  heading: {
    marginTop: 6,
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 34,
    color: '#F4EADB',
  },
  sub: {
    marginTop: 6,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    letterSpacing: 0.5,
    color: '#8C7F72',
  },
  list: {
    marginTop: 24,
    gap: 16,
  },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2F2720',
    backgroundColor: '#1A1613',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  tapeIcon: {
    width: 52,
    height: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: '#F4EADB',
  },
  blurb: {
    marginTop: 2,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#A99B8B',
  },
  meta: {
    marginTop: 4,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    letterSpacing: 0.2,
    color: '#8C7F72',
  },
  playCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackList: {
    marginTop: 14,
    paddingTop: 12,
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2F2720',
  },
  trackLine: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#A99B8B',
  },
});