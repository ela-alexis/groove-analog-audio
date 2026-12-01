import { forwardRef, useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { SpaceMono_400Regular } from '@expo-google-fonts/space-mono';
import { usePathname } from 'expo-router';
import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { TRACKS, loadLibrary, usePlayer, type Playlist } from '@/store/player';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

// Turns seconds into "m:ss" (for example 83 -> "1:23").
function fmt(seconds: number) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

// A big vinyl record. It spins while `spinning` is true and stops where it is when false.
const VINYL = 280;

function SpinningVinyl({ spinning, accent }: { spinning: boolean; accent: string }) {
  const angle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (spinning) {
      angle.stopAnimation((value) => {
        const start = value % 360;
        angle.setValue(start);
        Animated.loop(
          Animated.timing(angle, {
            toValue: start + 360,
            duration: 4000,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ).start();
      });
    } else {
      angle.stopAnimation();
    }
  }, [spinning, angle]);

  const rotate = angle.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  });

  const ring = (size: number) => ({
    width: size,
    height: size,
    borderRadius: size / 2,
    top: (VINYL - size) / 2,
    left: (VINYL - size) / 2,
  });

  return (
    <Animated.View style={[styles.vinyl, { transform: [{ rotate }] }]}>
      <View style={[styles.groove, ring(262)]} />
      <View style={[styles.groove, ring(228)]} />
      <View style={[styles.groove, ring(194)]} />
      <View style={[styles.groove, ring(160)]} />
      <View style={[styles.vinylLabel, { backgroundColor: accent }]}>
        <View style={styles.labelNotch} />
        <View style={styles.spindle} />
      </View>
    </Animated.View>
  );
}

// Small now-playing bar. It sits right above the tabs (except on Crate Digging).
// Tapping the cover or title opens the full-screen player.
function MiniPlayer() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [barWidth, setBarWidth] = useState(0);
  // The "add to playlist" panel and the "up next" panel inside the full-screen player.
  const [pickerOpen, setPickerOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [pickError, setPickError] = useState('');
  const index = usePlayer((s) => s.index);
  const playing = usePlayer((s) => s.playing);
  const position = usePlayer((s) => s.position);
  const duration = usePlayer((s) => s.duration);
  const liked = usePlayer((s) => s.liked[s.index] === true);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const queue = usePlayer((s) => s.queue);
  const playlists = usePlayer((s) => s.playlists);
  const goTo = usePlayer((s) => s.goTo);
  const playQueue = usePlayer((s) => s.playQueue);
  const toggle = usePlayer((s) => s.toggle);
  const next = usePlayer((s) => s.next);
  const prev = usePlayer((s) => s.prev);
  const seek = usePlayer((s) => s.seek);
  const toggleLike = usePlayer((s) => s.toggleLike);
  const toggleShuffle = usePlayer((s) => s.toggleShuffle);
  const cycleRepeat = usePlayer((s) => s.cycleRepeat);
  const createPlaylist = usePlayer((s) => s.createPlaylist);
  const addToPlaylist = usePlayer((s) => s.addToPlaylist);
  const removeFromPlaylist = usePlayer((s) => s.removeFromPlaylist);
  const track = TRACKS[index];
  const progress = duration > 0 ? Math.min(1, position / duration) : 0;

  // The songs the Next button walks through (a mixtape/playlist, or all songs).
  const list = queue && queue.length > 0 ? queue : TRACKS.map((_, i) => i);
  const pos = list.indexOf(index);
  const after = pos >= 0 ? list.slice(pos + 1) : list;
  const before = pos > 0 ? list.slice(0, pos) : [];
  // With "repeat all" the list loops, so the earlier songs come around again at the end.
  const upcoming = repeat === 'all' ? [...after, ...before] : after;

  const openPicker = () => {
    setNewName('');
    setPickError('');
    setPickerOpen(true);
  };

  // Tap a playlist: add the current song to it, or take it out if it is already there.
  const togglePlaylist = (pl: Playlist) => {
    if (pl.songs.includes(track.url)) removeFromPlaylist(pl.id, track.url);
    else addToPlaylist(pl.id, track.url);
  };

  // Make a new playlist and put the current song straight into it.
  const createAndAdd = () => {
    const problem = createPlaylist(newName);
    if (problem) {
      setPickError(problem);
      return;
    }
    const all = usePlayer.getState().playlists;
    const created = all[all.length - 1];
    if (created) addToPlaylist(created.id, track.url);
    setNewName('');
    setPickError('');
  };

  // Tap a song in "Up Next": jump to it and keep following the same mixtape/playlist.
  const jumpTo = (i: number) => {
    if (queue && queue.length > 0) {
      const p = queue.indexOf(i);
      playQueue(p > 0 ? [...queue.slice(p), ...queue.slice(0, p)] : queue);
    } else {
      goTo(i);
    }
  };

  return (
    <View style={styles.mini}>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <View style={styles.row}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open full player"
          style={styles.openArea}
        >
          <View style={[styles.thumb, { backgroundColor: track.art[0] }]}>
            <View style={[styles.thumbCircle, { backgroundColor: track.art[1] }]} />
          </View>

          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={styles.title}>{track.title}</Text>
            <Text numberOfLines={1} style={styles.artist}>{track.artist}</Text>
          </View>
        </Pressable>

        <Pressable
          onPress={toggleLike}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={liked ? 'Remove from crate' : 'Add to crate'}
          style={styles.iconBtn}
        >
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={22}
            color={liked ? '#E28A3B' : '#A99B8B'}
          />
        </Pressable>

        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pause' : 'Play'}
          style={styles.playBtn}
        >
          <Ionicons name={playing ? 'pause' : 'play'} size={20} color="#120F0D" />
        </Pressable>

        <Pressable
          onPress={next}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Next track"
          style={styles.iconBtn}
        >
          <Ionicons name="play-skip-forward" size={20} color="#A99B8B" />
        </Pressable>
      </View>

      {/* Full-screen player */}
      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={() => {
          if (pickerOpen) setPickerOpen(false);
          else if (queueOpen) setQueueOpen(false);
          else setOpen(false);
        }}
        statusBarTranslucent
      >
        <View
          style={[
            styles.full,
            { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          <View style={styles.fullTop}>
            <View style={styles.topSide}>
              <Pressable
                onPress={() => setOpen(false)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Close player"
                style={styles.iconBtn}
              >
                <Ionicons name="chevron-down" size={28} color="#F4EADB" />
              </Pressable>
            </View>

            <Text style={styles.fullEyebrow}>NOW SPINNING</Text>

            <View style={[styles.topSide, { justifyContent: 'flex-end' }]}>
              <Pressable
                onPress={openPicker}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Add to playlist"
                style={styles.iconBtn}
              >
                <Ionicons name="add-circle-outline" size={28} color="#F4EADB" />
              </Pressable>
              <Pressable
                onPress={toggleLike}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={liked ? 'Remove from crate' : 'Add to crate'}
                style={styles.iconBtn}
              >
                <Ionicons
                  name={liked ? 'heart' : 'heart-outline'}
                  size={26}
                  color={liked ? '#E28A3B' : '#F4EADB'}
                />
              </Pressable>
            </View>
          </View>

          <View style={styles.fullArtWrap}>
            <SpinningVinyl spinning={playing} accent={track.art[1]} />
          </View>

          <Text numberOfLines={1} style={styles.fullTitle}>{track.title}</Text>
          <Text numberOfLines={1} style={styles.fullArtist}>{track.artist}</Text>

          {/* Progress bar: tap anywhere on it to jump to that spot */}
          <Pressable
            onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
            onPress={(e) => {
              if (barWidth > 0 && duration > 0) {
                const fraction = Math.min(1, Math.max(0, e.nativeEvent.locationX / barWidth));
                seek(fraction * duration);
              }
            }}
            accessibilityRole="adjustable"
            accessibilityLabel="Seek"
            style={styles.fullBarHit}
          >
            <View style={styles.fullBarTrack}>
              <View style={[styles.fullBarFill, { width: `${progress * 100}%` }]} />
            </View>
          </Pressable>
          <View style={styles.fullTimes}>
            <Text style={styles.fullTime}>{fmt(position)}</Text>
            <Text style={styles.fullTime}>{fmt(duration)}</Text>
          </View>

          {/* Controls: shuffle, previous, play/pause, next, repeat */}
          <View style={styles.fullControls}>
            <Pressable
              onPress={toggleShuffle}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={shuffle ? 'Shuffle on' : 'Shuffle off'}
              style={styles.fullSmallBtn}
            >
              <MaterialCommunityIcons
                name="shuffle-variant"
                size={24}
                color={shuffle ? '#E28A3B' : '#8C7F72'}
              />
              <View style={[styles.dot, shuffle && styles.dotOn]} />
            </Pressable>

            <Pressable
              onPress={prev}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Previous track"
              style={styles.fullSideBtn}
            >
              <Ionicons name="play-skip-back" size={30} color="#F4EADB" />
            </Pressable>

            <Pressable
              onPress={toggle}
              accessibilityRole="button"
              accessibilityLabel={playing ? 'Pause' : 'Play'}
              style={styles.fullPlayBtn}
            >
              <Ionicons name={playing ? 'pause' : 'play'} size={34} color="#120F0D" />
            </Pressable>

            <Pressable
              onPress={next}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Next track"
              style={styles.fullSideBtn}
            >
              <Ionicons name="play-skip-forward" size={30} color="#F4EADB" />
            </Pressable>

            <Pressable
              onPress={cycleRepeat}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Repeat ${repeat}`}
              style={styles.fullSmallBtn}
            >
              <MaterialCommunityIcons
                name={repeat === 'one' ? 'repeat-once' : 'repeat'}
                size={24}
                color={repeat === 'off' ? '#8C7F72' : '#E28A3B'}
              />
              <View style={[styles.dot, repeat !== 'off' && styles.dotOn]} />
            </Pressable>
          </View>

          {/* Opens the "Up Next" list */}
          <Pressable
            onPress={() => setQueueOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Show up next list"
            style={({ pressed }) => [styles.queueBtn, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="list" size={18} color="#E28A3B" />
            <Text style={styles.queueBtnText}>UP NEXT</Text>
          </Pressable>

          {/* "Add to playlist" panel (sits on top of the player) */}
          {pickerOpen && (
            <View style={[styles.sheetOverlay, { paddingTop: insets.top + 60 }]}>
              <View style={styles.sheet}>
                <Text style={styles.sheetTitle}>Add to playlist</Text>
                <Text numberOfLines={1} style={styles.sheetSub}>
                  {track.title}
                </Text>

                {playlists.length === 0 ? (
                  <Text style={styles.sheetEmpty}>
                    You have no playlists yet. Create one below.
                  </Text>
                ) : (
                  <ScrollView style={styles.sheetList} keyboardShouldPersistTaps="handled">
                    {playlists.map((pl) => {
                      const inIt = pl.songs.includes(track.url);
                      return (
                        <Pressable
                          key={pl.id}
                          onPress={() => togglePlaylist(pl)}
                          accessibilityRole="button"
                          accessibilityLabel={`${inIt ? 'Remove from' : 'Add to'} ${pl.name}`}
                          style={styles.plRow}
                        >
                          <Ionicons name="folder-outline" size={22} color="#E28A3B" />
                          <Text numberOfLines={1} style={styles.plName}>
                            {pl.name}
                          </Text>
                          <Ionicons
                            name={inIt ? 'checkmark-circle' : 'ellipse-outline'}
                            size={24}
                            color={inIt ? '#E28A3B' : '#5A4E44'}
                          />
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}

                <View style={styles.newRow}>
                  <TextInput
                    value={newName}
                    onChangeText={setNewName}
                    placeholder="New playlist name"
                    placeholderTextColor="#8C7F72"
                    style={styles.sheetInput}
                    maxLength={40}
                    accessibilityLabel="New playlist name"
                  />
                  <Pressable
                    onPress={createAndAdd}
                    accessibilityRole="button"
                    accessibilityLabel="Create playlist and add song"
                    style={styles.sheetCreate}
                  >
                    <Ionicons name="add" size={22} color="#120F0D" />
                  </Pressable>
                </View>
                {pickError ? <Text style={styles.sheetErr}>{pickError}</Text> : null}

                <Pressable
                  onPress={() => setPickerOpen(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.sheetDone, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.sheetDoneText}>DONE</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* "Up Next" panel (sits on top of the player) */}
          {queueOpen && (
            <View style={[styles.sheetOverlay, { paddingTop: insets.top + 60 }]}>
              <View style={styles.sheet}>
                <Text style={styles.sheetTitle}>Up Next</Text>
                <Text numberOfLines={1} style={styles.sheetSub}>
                  Now playing: {track.title}
                </Text>

                {shuffle ? (
                  <Text style={styles.queueNote}>
                    Shuffle is on, so the next song is picked at random. Turn shuffle off to see the
                    order.
                  </Text>
                ) : repeat === 'one' ? (
                  <Text style={styles.queueNote}>
                    Repeat one is on, so this song will play again and again.
                  </Text>
                ) : upcoming.length === 0 ? (
                  <Text style={styles.queueNote}>
                    This is the last song. Turn on repeat to loop the list.
                  </Text>
                ) : (
                  <ScrollView style={styles.queueList}>
                    {upcoming.map((i, n) => {
                      const t = TRACKS[i];
                      if (!t) return null;
                      return (
                        <Pressable
                          key={`${i}-${n}`}
                          onPress={() => {
                            jumpTo(i);
                            setQueueOpen(false);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Play ${t.title}`}
                          style={styles.qRow}
                        >
                          <Text style={styles.qNum}>{n + 1}</Text>
                          <View style={{ flex: 1 }}>
                            <Text numberOfLines={1} style={styles.plName}>
                              {t.title}
                            </Text>
                            <Text numberOfLines={1} style={styles.artist}>
                              {t.artist}
                            </Text>
                          </View>
                          <Ionicons name="play" size={16} color="#E28A3B" />
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}

                <Pressable
                  onPress={() => setQueueOpen(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.sheetDone, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.sheetDoneText}>CLOSE</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

// One tab button. Expo Router tells it whether it is the active tab (isFocused).
type TabButtonProps = TabTriggerSlotProps & { label: string; icon: IconName };

const TabButton = forwardRef<View, TabButtonProps>(function TabButton(
  { label, icon, isFocused, ...props },
  ref,
) {
  const color = isFocused ? '#E28A3B' : '#8C7F72';
  return (
    <Pressable
      ref={ref as never}
      {...props}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      accessibilityLabel={label}
      style={styles.tab}
    >
      <View style={[styles.indicator, isFocused && { backgroundColor: '#E28A3B' }]} />
      <MaterialCommunityIcons name={icon} size={22} color={color} />
      <Text numberOfLines={1} style={[styles.tabLabel, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
});

export default function RootLayout() {
  const insets = useSafeAreaInsets();
  const libraryVersion = usePlayer((s) => s.libraryVersion);
  // Crate Digging is the home tab ("/"). It has its own vinyl player, so we hide the bar there.
  const pathname = usePathname();
  const onCrateDigging = pathname === '/' || pathname === '/index';

  // Load the custom fonts. `fontsLoaded` becomes true when they are ready.
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_700Bold,
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceMono_400Regular,
  });

  // When the app starts, fetch the real songs. The Tabs below remount when they arrive.
  useEffect(() => {
    void loadLibrary();
  }, []);

  // Wait for the fonts (or an error, so the app still opens with normal fonts if they fail).
  if (!fontsLoaded && !fontError) return null;

  return (
    <>
      <StatusBar style="light" />
      <Tabs key={libraryVersion} style={styles.root}>
        <TabSlot style={styles.slot} />
        {!onCrateDigging && <MiniPlayer />}
        <TabList style={[styles.tabsRow, { paddingBottom: Math.max(insets.bottom, 6) }]}>
          <TabTrigger name="index" href="/" asChild>
            <TabButton label="Crate Digging" icon="album" />
          </TabTrigger>
          <TabTrigger name="tape-deck" href="/tape-deck" asChild>
            <TabButton label="Tape Deck" icon="record-player" />
          </TabTrigger>
          <TabTrigger name="radio" href="/radio" asChild>
            <TabButton label="Radio" icon="radio-tower" />
          </TabTrigger>
          <TabTrigger name="mixtapes" href="/mixtapes" asChild>
            <TabButton label="Mixtapes" icon="cassette" />
          </TabTrigger>
          {/* Settings is a hidden tab: it can be opened, but it has no button in the tab bar */}
          <TabTrigger name="settings" href="/settings" style={styles.hiddenTab} />
        </TabList>
      </Tabs>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#120F0D',
  },
  slot: {
    flex: 1,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#15110F',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2F2720',
  },
  hiddenTab: {
    display: 'none',
  },
  tab: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingTop: 2,
  },
  indicator: {
    position: 'absolute',
    top: 0,
    width: 24,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'transparent',
  },
  tabLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    letterSpacing: 0.3,
  },
  mini: {
    backgroundColor: '#1C1713',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(226,138,59,0.3)',
  },
  progressTrack: {
    height: 2,
    backgroundColor: '#2A231D',
  },
  progressFill: {
    height: 2,
    backgroundColor: '#E28A3B',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  openArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 42,
    height: 42,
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
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    color: '#F4EADB',
  },
  artist: {
    marginTop: 1,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 10,
    letterSpacing: 0.2,
    color: '#8C7F72',
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#E28A3B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: {
    flex: 1,
    backgroundColor: '#120F0D',
    paddingHorizontal: 24,
  },
  fullTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topSide: {
    width: 76,
    flexDirection: 'row',
    alignItems: 'center',
  },
  fullEyebrow: {
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    letterSpacing: 2,
    color: '#E28A3B',
  },
  fullArtWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vinyl: {
    width: VINYL,
    height: VINYL,
    borderRadius: VINYL / 2,
    backgroundColor: '#0B0908',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  groove: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: '#1F1814',
  },
  vinylLabel: {
    position: 'absolute',
    top: (VINYL - 100) / 2 - 1,
    left: (VINYL - 100) / 2 - 1,
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelNotch: {
    position: 'absolute',
    top: 10,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#120F0D',
    opacity: 0.55,
  },
  spindle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#120F0D',
  },
  fullTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    color: '#F4EADB',
    textAlign: 'center',
  },
  fullArtist: {
    marginTop: 6,
    marginBottom: 16,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    letterSpacing: 1,
    color: '#A99B8B',
    textAlign: 'center',
  },
  fullBarHit: {
    paddingVertical: 12,
    justifyContent: 'center',
  },
  fullBarTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#2A231D',
    overflow: 'hidden',
  },
  fullBarFill: {
    height: 4,
    backgroundColor: '#E28A3B',
  },
  fullTimes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  fullTime: {
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    color: '#8C7F72',
  },
  fullControls: {
    marginTop: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fullSmallBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  dotOn: {
    backgroundColor: '#E28A3B',
  },
  fullSideBtn: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullPlayBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#E28A3B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueBtn: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#5A3E22',
    backgroundColor: '#1A1613',
  },
  queueBtnText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
    letterSpacing: 1.6,
    color: '#E28A3B',
  },
  sheetOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  sheet: {
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2F2720',
    backgroundColor: '#1A1613',
  },
  sheetTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: '#F4EADB',
  },
  sheetSub: {
    marginTop: 4,
    marginBottom: 12,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 12,
    letterSpacing: 0.2,
    color: '#8C7F72',
  },
  sheetEmpty: {
    paddingVertical: 14,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#A99B8B',
  },
  sheetList: {
    maxHeight: 240,
  },
  plRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2F2720',
  },
  plName: {
    flex: 1,
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    color: '#F4EADB',
  },
  queueNote: {
    paddingVertical: 14,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: '#A99B8B',
  },
  queueList: {
    maxHeight: 380,
  },
  qRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2F2720',
  },
  qNum: {
    width: 22,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 12,
    textAlign: 'center',
    color: '#8C7F72',
  },
  newRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sheetInput: {
    flex: 1,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#120F0D',
    borderWidth: 1,
    borderColor: '#2F2720',
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#EFE6D8',
  },
  sheetCreate: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#E28A3B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetErr: {
    marginTop: 10,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#E5735A',
  },
  sheetDone: {
    marginTop: 16,
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#241D18',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  sheetDoneText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 1.2,
    color: '#F4EADB',
  },
});