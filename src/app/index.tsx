import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MIXTAPES, TRACKS, initAudio, usePlayer } from '@/store/player';

const SPIN_MS = 1800;
const REEL_MS = 1400;
const STARTING_CRATE = 248;

// Same key the Settings page saves the display name under.
const NAME_KEY = 'groove.displayName.v1';

const SLEEVE = 140;
const DISC = 132;
const PEEK = 34;
const SLEEVE_ITEM_W = SLEEVE + PEEK;

const CASSETTE_W = 264;
const CASSETTE_H = 168;

// The quick genre chips. `tag` is the word Jamendo understands.
const GENRES = [
  { label: 'Jazz', tag: 'jazz' },
  { label: 'Pop', tag: 'pop' },
  { label: 'Rock', tag: 'rock' },
  { label: 'Electronic', tag: 'electronic' },
  { label: 'Hip Hop', tag: 'hiphop' },
  { label: 'Lofi', tag: 'lofi' },
  { label: 'Classical', tag: 'classical' },
  { label: 'Ambient', tag: 'ambient' },
  { label: 'Lounge', tag: 'lounge' },
];

function formatTime(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const minutes = Math.floor(s / 60);
  const seconds = String(s % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

// Picks dark or cream text so a label is readable on any background colour.
function readableInk(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55 ? '#1A1613' : '#F4EADB';
}

// Smooth endless rotation that freezes in place when paused, then resumes from the same angle.
function useSpin(playing: boolean, ms: number) {
  const spin = useRef(new Animated.Value(0)).current;
  const resumeFrom = useRef(0);

  useEffect(() => {
    const run = (from: number) => {
      spin.setValue(from);
      Animated.timing(spin, {
        toValue: 1,
        duration: ms * (1 - from),
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) run(0);
      });
    };

    if (playing) {
      run(resumeFrom.current);
    } else {
      spin.stopAnimation((value) => {
        resumeFrom.current = value;
      });
    }
    return () => spin.stopAnimation();
  }, [playing, ms, spin]);

  return spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
}

function SpinningRecord({ size = 200, playing }: { size?: number; playing: boolean }) {
  const rotate = useSpin(playing, SPIN_MS);
  const label = size * 0.34;

  return (
    <Animated.View
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: size / 2, transform: [{ rotate }] },
      ]}
    >
      {[0.9, 0.78, 0.66, 0.54].map((r) => (
        <View
          key={r}
          style={[
            styles.ring,
            { width: size * r, height: size * r, borderRadius: (size * r) / 2 },
          ]}
        />
      ))}
      <View
        style={[styles.label, { width: label, height: label, borderRadius: label / 2 }]}
      >
        <View style={styles.tick} />
      </View>
      <View style={styles.hole} />
    </Animated.View>
  );
}

function Reel({ size, spinning }: { size: number; spinning: boolean }) {
  const rotate = useSpin(spinning, REEL_MS);
  return (
    <Animated.View
      style={[
        styles.reel,
        { width: size, height: size, borderRadius: size / 2, transform: [{ rotate }] },
      ]}
    >
      {[0, 60, 120].map((deg) => (
        <View
          key={deg}
          style={{
            position: 'absolute',
            width: 2,
            height: size * 0.62,
            backgroundColor: '#D8C8A6',
            transform: [{ rotate: `${deg}deg` }],
          }}
        />
      ))}
      <View
        style={{
          width: size * 0.34,
          height: size * 0.34,
          borderRadius: size * 0.17,
          backgroundColor: '#120F0D',
          borderWidth: 2,
          borderColor: '#D8C8A6',
        }}
      />
    </Animated.View>
  );
}

function CassetteCard({
  title,
  blurb,
  accent,
  minutes,
  trackCount,
  active,
  spinning,
  onPress,
}: {
  title: string;
  blurb: string;
  accent: string;
  minutes: number;
  trackCount: number;
  active: boolean;
  spinning: boolean;
  onPress: () => void;
}) {
  const ink = readableInk(accent);
  const screws = [
    { left: 8, top: 8 },
    { right: 8, top: 8 },
    { left: 8, bottom: 8 },
    { right: 8, bottom: 8 },
  ] as const;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${spinning ? 'Pause' : 'Play'} mixtape ${title}. ${blurb}`}
      style={({ pressed }) => [{ width: CASSETTE_W }, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <View style={[styles.cassette, active && { borderColor: '#E28A3B' }]}>
        {screws.map((pos, i) => (
          <View key={i} style={[styles.screw, pos]} />
        ))}

        <View style={styles.tapeLabel}>
          <View style={[styles.band, { backgroundColor: accent }]}>
            <Text numberOfLines={1} style={[styles.bandTitle, { color: ink }]}>
              {title}
            </Text>
            <Text style={[styles.bandSide, { color: ink }]}>A</Text>
          </View>
          <View style={styles.rule} />
          <View style={styles.rule} />
          <Text style={styles.labelMeta}>
            C-{minutes} · {trackCount} TRACKS
          </Text>
        </View>

        <View style={styles.tapeWindow}>
          <Reel size={32} spinning={spinning} />
          <View style={styles.tapeStrip} />
          <Reel size={32} spinning={spinning} />
        </View>
        <View style={styles.notch} />
      </View>

      <Text style={styles.cassetteTitle}>{title}</Text>
      <Text style={styles.cassetteBlurb}>{blurb}</Text>
    </Pressable>
  );
}

function RecordSleeve({
  title,
  artist,
  art,
  active,
  onPress,
}: {
  title: string;
  artist: string;
  art: string[];
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title} by ${artist}`}
      style={{ width: SLEEVE_ITEM_W }}
    >
      <View style={{ width: SLEEVE_ITEM_W, height: SLEEVE }}>
        <View style={styles.sleeveDisc}>
          <View style={[styles.sleeveLabel, { backgroundColor: art[1] }]} />
        </View>
        <View style={[styles.sleeve, { backgroundColor: art[0] }]}>
          <View style={[styles.sleeveCircle, { backgroundColor: art[1] }]} />
          <View
            style={[
              styles.sleeveOutline,
              active
                ? { borderWidth: 2, borderColor: '#E28A3B' }
                : { borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
            ]}
          />
        </View>
      </View>
      <Text
        numberOfLines={1}
        style={[styles.sleeveTitle, active && { color: '#E28A3B' }]}
      >
        {title}
      </Text>
      <Text numberOfLines={1} style={styles.sleeveArtist}>
        {artist}
      </Text>
    </Pressable>
  );
}

// One song row. Used by Heavy Rotation (with a rank) and by search results (without one).
function TrackRow({
  rank,
  title,
  artist,
  art,
  active,
  playing,
  onPress,
}: {
  rank?: number;
  title: string;
  artist: string;
  art: string[];
  active: boolean;
  playing: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${active && playing ? 'Pause' : 'Play'} ${title} by ${artist}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#2A231D' }]}
    >
      {rank !== undefined ? (
        <Text style={styles.rank}>#{String(rank).padStart(2, '0')}</Text>
      ) : null}
      <View style={[styles.thumb, { backgroundColor: art[0] }]}>
        <View style={[styles.thumbCircle, { backgroundColor: art[1] }]} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[styles.rowTitle, active && { color: '#E28A3B' }]}>
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.rowArtist}>
          {artist}
        </Text>
      </View>
      <View style={[styles.rowPlay, active && styles.rowPlayActive]}>
        <Ionicons
          name={active && playing ? 'pause' : 'play'}
          size={14}
          color={active ? '#120F0D' : '#E28A3B'}
        />
      </View>
    </Pressable>
  );
}

export default function CrateDiggingScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<string | null>(null);
  const [barWidth, setBarWidth] = useState(1);
  // The display name saved in Settings (empty = none saved).
  const [name, setName] = useState('');

  // Everything about the music comes from the shared player.
  const index = usePlayer((s) => s.index);
  const playing = usePlayer((s) => s.playing);
  const position = usePlayer((s) => s.position);
  const duration = usePlayer((s) => s.duration);
  const liked = usePlayer((s) => s.liked);
  const queue = usePlayer((s) => s.queue);
  const results = usePlayer((s) => s.results);
  const loading = usePlayer((s) => s.searching);
  const searchError = usePlayer((s) => s.searchError);
  const goTo = usePlayer((s) => s.goTo);
  const playQueue = usePlayer((s) => s.playQueue);
  const playResult = usePlayer((s) => s.playResult);
  const searchSongs = usePlayer((s) => s.searchSongs);
  const toggle = usePlayer((s) => s.toggle);
  const next = usePlayer((s) => s.next);
  const prev = usePlayer((s) => s.prev);
  const seek = usePlayer((s) => s.seek);
  const toggleLike = usePlayer((s) => s.toggleLike);

  const track = TRACKS[index];
  const isLiked = liked[index] === true;
  const crateCount = STARTING_CRATE + Object.keys(liked).length;
  const progress = duration > 0 ? Math.min(1, position / duration) : 0;

  // The 3 most-played songs, each remembering its position in TRACKS.
  // Worked out here (not at the top of the file) so it always uses the current song list.
  const heavy = TRACKS.map((t, i) => ({ ...t, i }))
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 3);

  // Real-time search: songs match on title, artist or mood; mixtapes on title or blurb.
  const q = query.trim().toLowerCase();
  const isSearching = q.length > 0 || genre !== null;
  const genreLabel = GENRES.find((g) => g.tag === genre)?.label ?? '';
  const trackResults =
    q.length > 0
      ? TRACKS.map((t, i) => ({ ...t, i })).filter((t) =>
          [t.title, t.artist, ...t.moods].some((field) => field.toLowerCase().includes(q)),
        )
      : [];
  const mixtapeResults =
    q.length > 0
      ? MIXTAPES.filter(
          (m) => m.title.toLowerCase().includes(q) || m.blurb.toLowerCase().includes(q),
        )
      : [];

  useEffect(() => {
    void initAudio();
  }, []);

  // Read the saved display name every time this tab comes into view,
  // so a name saved in Settings shows up as soon as you come back.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      AsyncStorage.getItem(NAME_KEY)
        .then((value) => {
          if (alive) setName((value ?? '').trim());
        })
        .catch((e) => console.warn('[GROOVE] Could not read your name', e));
      return () => {
        alive = false;
      };
    }, []),
  );

  // Ask Jamendo for songs when the search word or genre changes.
  // We wait half a second after typing stops, so we don't ask on every letter.
  useEffect(() => {
    const id = setTimeout(
      () => {
        void searchSongs(query, genre);
      },
      query.trim() ? 500 : 0,
    );
    return () => clearTimeout(id);
  }, [query, genre, searchSongs]);

  const onSeek = (touchX: number) => {
    if (duration <= 0) return;
    const fraction = Math.min(1, Math.max(0, touchX / barWidth));
    seek(fraction * duration);
  };

  const renderTape = ({ item }: { item: (typeof MIXTAPES)[number] }) => {
    // A tape is "on" only if it is the tape you started (its songs are the queue).
    const active = queue !== null && queue.join(',') === item.tracks.join(',');
    return (
      <CassetteCard
        title={item.title}
        blurb={item.blurb}
        accent={item.accent}
        minutes={item.minutes}
        trackCount={item.tracks.length}
        active={active}
        spinning={active && playing}
        onPress={() => (active ? toggle() : playQueue(item.tracks))}
      />
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <Text style={styles.wordmark}>GROOVE</Text>
          <Text style={styles.tagline}>ANALOG AUDIO</Text>
          {name ? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={styles.greeting}
              accessibilityLabel={`Hi, ${name}`}
            >
              Hi, <Text style={styles.greetingName}>{name}</Text>
            </Text>
          ) : null}
        </View>

        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Ionicons name="search" size={16} color="#8C7F72" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search records, artists, moods…"
              placeholderTextColor="#8C7F72"
              style={styles.input}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Search records, artists and moods"
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => setQuery('')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Ionicons name="close-circle" size={18} color="#8C7F72" />
              </Pressable>
            ) : null}
          </View>

          {/* Opens the Settings page */}
          <Pressable
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            style={({ pressed }) => [styles.settingsBtn, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="settings-outline" size={20} color="#F4EADB" />
          </Pressable>
        </View>

        {/* Quick genre chips: tap one to browse that genre, tap it again to turn it off */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsContent}
        >
          {GENRES.map((g) => {
            const on = genre === g.tag;
            return (
              <Pressable
                key={g.tag}
                onPress={() => setGenre(on ? null : g.tag)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${g.label} genre`}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{g.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View
          style={styles.crate}
          accessible
          accessibilityLabel={`${crateCount} records collected`}
        >
          <Text style={styles.eyebrow}>IN YOUR CRATE</Text>
          <View style={styles.crateRow}>
            <Text style={styles.crateCount}>{crateCount}</Text>
            <Text style={styles.crateLabel}>records collected</Text>
          </View>
        </View>

        {isSearching ? (
          <View style={styles.shelfSection}>
            <Text style={styles.eyebrow}>DUG UP</Text>
            <Text style={styles.shelfTitle} accessibilityRole="header">
              {q.length > 0 ? `Results for “${query.trim()}”` : `${genreLabel} records`}
            </Text>

            {/* Songs already in your crate */}
            {q.length > 0 ? (
              <>
                {trackResults.length === 0 && mixtapeResults.length === 0 ? (
                  <Text style={styles.empty}>No matches in your crate.</Text>
                ) : null}

                {trackResults.map((t) => (
                  <TrackRow
                    key={t.i}
                    title={t.title}
                    artist={t.artist}
                    art={t.art}
                    active={t.i === index}
                    playing={playing}
                    onPress={() => (t.i === index ? toggle() : goTo(t.i))}
                  />
                ))}

                {mixtapeResults.length > 0 ? (
                  <FlatList
                    horizontal
                    data={mixtapeResults}
                    keyExtractor={(m) => m.id}
                    renderItem={renderTape}
                    ItemSeparatorComponent={() => <View style={{ width: 14 }} />}
                    showsHorizontalScrollIndicator={false}
                    style={[styles.shelf, { marginTop: 16 }]}
                    contentContainerStyle={styles.shelfContent}
                  />
                ) : null}
              </>
            ) : null}

            {/* Real songs from Jamendo */}
            <Text style={[styles.eyebrow, { marginTop: q.length > 0 ? 28 : 0, marginBottom: 8 }]}>
              FROM JAMENDO
            </Text>

            {loading ? <Text style={styles.empty}>Searching Jamendo…</Text> : null}
            {!loading && searchError ? <Text style={styles.empty}>{searchError}</Text> : null}

            {results.map((t) => (
              <TrackRow
                key={t.url}
                title={t.title}
                artist={t.artist}
                art={t.art}
                active={track?.url === t.url}
                playing={playing}
                onPress={() => (track?.url === t.url ? toggle() : playResult(t.url))}
              />
            ))}
          </View>
        ) : (
          <>
            <View style={styles.hero}>
              <Text style={styles.eyebrow}>
                ● NOW SPINNING · TRACK {String(index + 1).padStart(2, '0')} / {String(TRACKS.length).padStart(2, '0')}
              </Text>
              <View style={{ marginTop: 20 }}>
                <SpinningRecord size={200} playing={playing} />
              </View>

              <View style={styles.nowRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.trackTitle} numberOfLines={1}>{track.title}</Text>
                  <Text style={styles.trackArtist} numberOfLines={1}>{track.artist}</Text>
                </View>
                <Pressable
                  onPress={toggleLike}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={isLiked ? 'Remove from crate' : 'Add to crate'}
                  accessibilityState={{ selected: isLiked }}
                  style={styles.heartBtn}
                >
                  <Ionicons
                    name={isLiked ? 'heart' : 'heart-outline'}
                    size={26}
                    color={isLiked ? '#E28A3B' : '#A99B8B'}
                  />
                </Pressable>
              </View>

              <View style={styles.progressWrap}>
                <Pressable
                  onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
                  onPress={(e) => onSeek(e.nativeEvent.locationX)}
                  hitSlop={{ top: 14, bottom: 14 }}
                  accessibilityRole="adjustable"
                  accessibilityLabel="Seek"
                  style={styles.seekHit}
                >
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
                  </View>
                </Pressable>
                <View style={styles.times}>
                  <Text style={styles.timeText}>{formatTime(position)}</Text>
                  <Text style={styles.timeText}>{formatTime(duration)}</Text>
                </View>
              </View>

              <View style={styles.controls}>
                <Pressable
                  onPress={prev}
                  accessibilityRole="button"
                  accessibilityLabel="Previous track"
                  style={({ pressed }) => [styles.skipBtn, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="play-skip-back" size={20} color="#F4EADB" />
                </Pressable>

                <Pressable
                  onPress={toggle}
                  accessibilityRole="button"
                  accessibilityLabel={playing ? 'Pause record' : 'Drop the needle'}
                  style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name={playing ? 'pause' : 'play'} size={16} color="#120F0D" />
                  <Text style={styles.ctaText}>{playing ? 'PAUSE RECORD' : 'DROP THE NEEDLE'}</Text>
                </Pressable>

                <Pressable
                  onPress={next}
                  accessibilityRole="button"
                  accessibilityLabel="Next track"
                  style={({ pressed }) => [styles.skipBtn, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="play-skip-forward" size={20} color="#F4EADB" />
                </Pressable>
              </View>
            </View>

            <View style={styles.shelfSection}>
              <Text style={styles.eyebrow}>PULLED FROM THE SHELF</Text>
              <Text style={styles.shelfTitle} accessibilityRole="header">Recently Played</Text>
              <FlatList
                horizontal
                data={TRACKS}
                keyExtractor={(t, i) => `${i}-${t.title}`}
                renderItem={({ item, index: i }) => (
                  <RecordSleeve
                    title={item.title}
                    artist={item.artist}
                    art={item.art}
                    active={i === index}
                    onPress={() => (i === index ? toggle() : goTo(i))}
                  />
                )}
                ItemSeparatorComponent={() => <View style={{ width: 8 }} />}
                showsHorizontalScrollIndicator={false}
                style={styles.shelf}
                contentContainerStyle={styles.shelfContent}
              />
            </View>

            <View style={styles.panel}>
              <Text style={styles.eyebrow}>HEAVY ROTATION</Text>
              <Text style={styles.panelTitle} accessibilityRole="header">Your Rotation</Text>
              {heavy.map((t, rankIndex) => (
                <TrackRow
                  key={t.i}
                  rank={rankIndex + 1}
                  title={t.title}
                  artist={t.artist}
                  art={t.art}
                  active={t.i === index}
                  playing={playing}
                  onPress={() => (t.i === index ? toggle() : goTo(t.i))}
                />
              ))}
            </View>

            <View style={styles.shelfSection}>
              <Text style={styles.eyebrow}>RECORDED FOR YOU</Text>
              <Text style={styles.shelfTitle} accessibilityRole="header">Curated Mixtapes</Text>
              <FlatList
                horizontal
                data={MIXTAPES}
                keyExtractor={(m) => m.id}
                renderItem={renderTape}
                ItemSeparatorComponent={() => <View style={{ width: 14 }} />}
                showsHorizontalScrollIndicator={false}
                snapToInterval={CASSETTE_W + 14}
                snapToAlignment="start"
                decelerationRate="fast"
                style={styles.shelf}
                contentContainerStyle={styles.shelfContent}
              />
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#120F0D',
    paddingHorizontal: 16,
  },
  content: {
    paddingBottom: 28,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 16,
  },
  wordmark: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    letterSpacing: 4,
    color: '#F4EADB',
  },
  tagline: {
    marginTop: 2,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 10,
    letterSpacing: 2,
    color: '#E28A3B',
  },
  // "Hi," and the name share ONE font and ONE size; only the colour differs.
  greeting: {
    marginTop: 12,
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 22,
    color: '#A99B8B',
  },
  greetingName: {
    color: '#E28A3B',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#1A1613',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  settingsBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1613',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  input: {
    flex: 1,
    height: 46,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#EFE6D8',
  },
  chipsScroll: {
    marginTop: 12,
    marginHorizontal: -16,
    flexGrow: 0,
  },
  chipsContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1613',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  chipOn: {
    backgroundColor: '#E28A3B',
    borderColor: '#E28A3B',
  },
  chipText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    letterSpacing: 0.6,
    color: '#A99B8B',
  },
  chipTextOn: {
    color: '#120F0D',
  },
  empty: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: '#A99B8B',
  },
  crate: {
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#1A1613',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  crateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 6,
  },
  crateCount: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 32,
    color: '#F4EADB',
  },
  crateLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#A99B8B',
  },
  hero: {
    marginTop: 28,
    alignItems: 'center',
  },
  eyebrow: {
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    letterSpacing: 2,
    color: '#E28A3B',
  },
  disc: {
    backgroundColor: '#0B0908',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  label: {
    backgroundColor: '#E28A3B',
    alignItems: 'center',
  },
  tick: {
    marginTop: 6,
    width: 2,
    height: 10,
    backgroundColor: '#F4EADB',
  },
  hole: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#120F0D',
  },
  nowRow: {
    marginTop: 20,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trackTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: '#F4EADB',
  },
  trackArtist: {
    marginTop: 2,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    letterSpacing: 1,
    color: '#8C7F72',
  },
  heartBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressWrap: {
    alignSelf: 'stretch',
    marginTop: 14,
  },
  seekHit: {
    height: 20,
    justifyContent: 'center',
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#2A231D',
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  progressFill: {
    height: 4,
    backgroundColor: '#E28A3B',
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  timeText: {
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    color: '#8C7F72',
  },
  controls: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: 10,
  },
  skipBtn: {
    width: 48,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1613',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  cta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#E28A3B',
  },
  ctaText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 1.4,
    color: '#120F0D',
  },
  shelfSection: {
    marginTop: 36,
  },
  shelfTitle: {
    marginTop: 2,
    marginBottom: 14,
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: '#F4EADB',
  },
  shelf: {
    marginHorizontal: -16,
  },
  shelfContent: {
    paddingHorizontal: 16,
  },
  sleeve: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: SLEEVE,
    height: SLEEVE,
    borderRadius: 4,
    overflow: 'hidden',
  },
  sleeveCircle: {
    position: 'absolute',
    top: -SLEEVE * 0.25,
    right: -SLEEVE * 0.25,
    width: SLEEVE * 0.9,
    height: SLEEVE * 0.9,
    borderRadius: SLEEVE * 0.45,
    opacity: 0.4,
  },
  sleeveOutline: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 4,
    pointerEvents: 'none',
  },
  sleeveDisc: {
    position: 'absolute',
    left: SLEEVE - DISC + PEEK,
    top: (SLEEVE - DISC) / 2,
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    backgroundColor: '#0B0908',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sleeveLabel: {
    width: DISC * 0.34,
    height: DISC * 0.34,
    borderRadius: DISC * 0.17,
  },
  sleeveTitle: {
    marginTop: 10,
    width: SLEEVE,
    fontFamily: 'Inter_700Bold',
    fontSize: 15,
    color: '#F4EADB',
  },
  sleeveArtist: {
    marginTop: 2,
    width: SLEEVE,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 10,
    letterSpacing: 0.2,
    color: '#8C7F72',
  },
  panel: {
    marginTop: 36,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#1A1613',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  panelTitle: {
    marginTop: 2,
    marginBottom: 6,
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: '#F4EADB',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
  },
  rank: {
    width: 30,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    color: '#E28A3B',
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 4,
    overflow: 'hidden',
  },
  thumbCircle: {
    position: 'absolute',
    top: -12,
    right: -12,
    width: 36,
    height: 36,
    borderRadius: 18,
    opacity: 0.4,
  },
  rowTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    color: '#F4EADB',
  },
  rowArtist: {
    marginTop: 2,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 10,
    letterSpacing: 0.2,
    color: '#8C7F72',
  },
  rowPlay: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,138,59,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowPlayActive: {
    backgroundColor: '#E28A3B',
    borderColor: '#E28A3B',
  },
  cassette: {
    width: CASSETTE_W,
    height: CASSETTE_H,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#241E19',
    borderWidth: 1,
    borderColor: '#3A3028',
  },
  screw: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4A3E33',
  },
  tapeLabel: {
    height: 78,
    borderRadius: 6,
    backgroundColor: '#D8C8A6',
    overflow: 'hidden',
  },
  band: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  bandTitle: {
    flex: 1,
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 15,
  },
  bandSide: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
  },
  rule: {
    height: 1,
    marginTop: 9,
    marginHorizontal: 10,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  labelMeta: {
    position: 'absolute',
    right: 10,
    bottom: 5,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 8,
    letterSpacing: 0.4,
    color: 'rgba(0,0,0,0.55)',
  },
  tapeWindow: {
    position: 'absolute',
    bottom: 30,
    left: (CASSETTE_W - 150) / 2,
    width: 150,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#0E0B09',
    borderWidth: 1,
    borderColor: '#3A3028',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
  },
  reel: {
    backgroundColor: '#17120F',
    borderWidth: 2,
    borderColor: 'rgba(216,200,166,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapeStrip: {
    position: 'absolute',
    left: 40,
    right: 40,
    height: 3,
    backgroundColor: '#4B3523',
  },
  notch: {
    position: 'absolute',
    bottom: 8,
    left: (CASSETTE_W - 110) / 2,
    width: 110,
    height: 14,
    borderRadius: 3,
    backgroundColor: '#17120F',
    borderWidth: 1,
    borderColor: '#3A3028',
  },
  cassetteTitle: {
    marginTop: 10,
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 17,
    color: '#F4EADB',
  },
  cassetteBlurb: {
    marginTop: 2,
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    color: '#8C7F72',
  },
});
