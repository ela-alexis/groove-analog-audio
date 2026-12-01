import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { TRACKS, usePlayer } from '@/store/player';

// Demo stations. Each one plays the first song that has its mood.
const STATIONS = [
  { id: 's1', freq: '88.1', name: 'Warm Static', blurb: 'Mellow loops for slow afternoons', mood: 'mellow' },
  { id: 's2', freq: '91.5', name: 'Midnight Drive', blurb: 'Moody tracks for empty roads', mood: 'night' },
  { id: 's3', freq: '95.7', name: 'Dreamy Mornings', blurb: 'Soft sounds to wake up to', mood: 'dreamy' },
  { id: 's4', freq: '101.3', name: 'Sunday Coffee', blurb: 'Soul and warmth, no rush', mood: 'coffee' },
];

export default function RadioScreen() {
  const insets = useSafeAreaInsets();
  const index = usePlayer((s) => s.index);
  const playing = usePlayer((s) => s.playing);
  const goTo = usePlayer((s) => s.goTo);
  const toggle = usePlayer((s) => s.toggle);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}
    >
      <Text style={styles.eyebrow}>LIVE LO-FI AND ANALOG STREAMS</Text>
      <Text style={styles.heading}>Radio</Text>
      <Text style={styles.sub}>Turn the dial and tune in</Text>

      <View style={styles.list}>
        {STATIONS.map((station) => {
          const trackIndex = TRACKS.findIndex((t) => t.moods.includes(station.mood));
          // If no song has this mood, the station is switched off.
          const available = trackIndex >= 0;
          const isOn = available && trackIndex === index;
          const isPlaying = isOn && playing;

          return (
            <Pressable
              key={station.id}
              disabled={!available}
              onPress={() => (isOn ? toggle() : goTo(trackIndex))}
              accessibilityRole="button"
              accessibilityLabel={`${isPlaying ? 'Pause' : 'Tune in to'} ${station.name}`}
              style={[styles.card, isOn && styles.cardOn, !available && { opacity: 0.4 }]}
            >
              <View style={styles.freqBox}>
                <Text style={[styles.freq, isOn && { color: '#E28A3B' }]}>{station.freq}</Text>
                <Text style={styles.fm}>FM</Text>
              </View>

              <View style={{ flex: 1 }}>
                {/* The name gets the whole width, so it is never cut off by the LIVE pill */}
                <Text numberOfLines={1} style={styles.name}>{station.name}</Text>
                <Text numberOfLines={1} style={styles.blurb}>{station.blurb}</Text>

                {/* The mood tag and the LIVE pill share this line (fixed height, so nothing jumps) */}
                <View style={styles.moodRow}>
                  <Text style={styles.mood}>#{station.mood}</Text>
                  {isPlaying && (
                    <View style={styles.livePill}>
                      <View style={styles.liveDot} />
                      <Text style={styles.liveText}>LIVE</Text>
                    </View>
                  )}
                </View>
              </View>

              <View style={styles.playCircle}>
                <Ionicons name={isPlaying ? 'pause' : 'play'} size={18} color="#E28A3B" />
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
    letterSpacing: 1.5,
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
    gap: 14,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2F2720',
    backgroundColor: '#1A1613',
  },
  cardOn: {
    borderColor: '#E28A3B',
  },
  freqBox: {
    width: 74,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#120F0D',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  freq: {
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 18,
    color: '#F4EADB',
  },
  fm: {
    marginTop: 2,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 10,
    letterSpacing: 2,
    color: '#8C7F72',
  },
  name: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    color: '#F4EADB',
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: 'rgba(226,138,59,0.15)',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E28A3B',
  },
  liveText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 9,
    letterSpacing: 1.5,
    color: '#E28A3B',
  },
  blurb: {
    marginTop: 3,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#A99B8B',
  },
  moodRow: {
    marginTop: 4,
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mood: {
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
    borderColor: '#5A3E22',
    alignItems: 'center',
    justifyContent: 'center',
  },
});