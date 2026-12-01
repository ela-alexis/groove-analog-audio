import { create } from 'zustand';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Track = {
  title: string;
  artist: string;
  url: string;
  art: string[];
  plays: number;
  moods: string[];
  // Only songs the user added themselves have these two.
  id?: string;
  mine?: boolean;
};

// What the "add / edit song" form sends in.
export type SongInput = { title: string; artist: string; url: string };

// A playlist remembers its songs by their audio link (not by position),
// so it stays correct when songs are added or deleted.
export type Playlist = { id: string; name: string; songs: string[] };

// Free demo songs used until the real songs from Jamendo arrive (or if the internet fails).
const song = (n: number) => `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${n}.mp3`;

export const TRACKS: Track[] = [
  { title: 'Amber Hours', artist: 'The Meridian', url: song(1), art: ['#2B1408', '#E28A3B'], plays: 31, moods: ['warm', 'sunset', 'mellow'] },
  { title: 'After Midnight', artist: 'Velo Rouge', url: song(2), art: ['#150C0B', '#C4531F'], plays: 58, moods: ['night', 'drive', 'moody'] },
  { title: 'Soft Static', artist: 'Juniper Vale', url: song(3), art: ['#3A2418', '#E8A24F'], plays: 44, moods: ['dreamy', 'morning', 'mellow'] },
  { title: 'Parallel Lines', artist: 'The Sundays Club', url: song(4), art: ['#1C2A22', '#D9B79A'], plays: 37, moods: ['sunday', 'soul', 'coffee'] },
];

// Cassette mixtapes. `tracks` = positions in TRACKS that belong on each tape.
export const MIXTAPES = [
  { id: 'm1', title: 'Golden Hour', blurb: 'Handpicked for the last light', accent: '#E28A3B', tracks: [0, 2], minutes: 38 },
  { id: 'm2', title: 'Night Drive', blurb: 'Handpicked for empty highways', accent: '#B8452E', tracks: [1, 3], minutes: 41 },
  { id: 'm3', title: 'Sunday Soul', blurb: 'Handpicked for slow mornings', accent: '#A68A64', tracks: [3, 0, 2], minutes: 36 },
];

// Repeat modes: off = stop after the last song, all = loop the whole list, one = loop this song.
export type RepeatMode = 'off' | 'all' | 'one';

type PlayerState = {
  index: number;
  playing: boolean;
  position: number;
  duration: number;
  liked: Record<number, true>;
  shuffle: boolean;
  repeat: RepeatMode;
  // The list of songs Next/Previous walk through. null = all songs.
  queue: number[] | null;
  // Goes up by 1 every time the whole song list is replaced, so the tabs refresh.
  libraryVersion: number;
  // Goes up by 1 every time a song is added, edited or deleted.
  songsVersion: number;
  // The playlists the user made.
  playlists: Playlist[];
  // Search results from Jamendo (not part of the main song list until you play one).
  results: Track[];
  searching: boolean;
  searchError: string;
  goTo: (i: number) => void;
  playQueue: (tracks: number[]) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  finished: () => void;
  seek: (seconds: number) => void;
  toggleLike: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  // Each of these returns a message if the input is wrong, or null when it worked.
  addSong: (input: SongInput) => string | null;
  updateSong: (id: string, input: SongInput) => string | null;
  deleteSong: (id: string) => void;
  createPlaylist: (name: string) => string | null;
  renamePlaylist: (id: string, name: string) => string | null;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (playlistId: string, url: string) => string | null;
  removeFromPlaylist: (playlistId: string, url: string) => void;
  // Looks for songs on Jamendo by a typed word and/or a genre. Empty search clears the results.
  searchSongs: (query: string, genre: string | null) => Promise<void>;
  // Plays a search result (and lines up the other results after it).
  playResult: (url: string) => void;
};

// The songs Next/Previous should walk through right now.
function currentList(queue: number[] | null): number[] {
  return queue && queue.length > 0 ? queue : TRACKS.map((_, i) => i);
}

// Picks a random song from the list that is not the one playing right now.
function randomOther(current: number, list: number[]) {
  const others = list.filter((i) => i !== current);
  if (others.length === 0) return current;
  return others[Math.floor(Math.random() * others.length)];
}

// Turns a playlist into positions in TRACKS (songs that no longer exist are skipped).
export function playlistIndexes(pl: Playlist): number[] {
  return pl.songs.map((u) => TRACKS.findIndex((t) => t.url === u)).filter((i) => i >= 0);
}

// One audio player for the whole app. It is created the first time anything asks for it.
let player: AudioPlayer | null = null;
let finishHandled = false;

// Safety net for songs that never start.
let userPaused = false;
let skipStreak = 0;
let watchdog: ReturnType<typeof setTimeout> | null = null;
const START_TIMEOUT_MS = 10000;
const MAX_SKIPS_IN_A_ROW = 3;

// Only the newest search is allowed to show its results.
let searchToken = 0;

function getPlayer(): AudioPlayer {
  if (!player) {
    player = createAudioPlayer({ uri: TRACKS[0].url });
    player.addListener('playbackStatusUpdate', (status) => {
      usePlayer.setState({
        playing: status.playing,
        position: status.currentTime,
        duration: status.duration,
      });
      // The song is really playing, so forget any earlier failed songs.
      if (status.currentTime > 1) skipStreak = 0;
      // When a song ends, decide what happens next (only once per ending).
      if (status.didJustFinish && !finishHandled) {
        finishHandled = true;
        usePlayer.getState().finished();
      } else if (!status.didJustFinish) {
        finishHandled = false;
      }
    });
  }
  return player;
}

// Call once when the app starts.
export async function initAudio() {
  try {
    await setAudioModeAsync({ playsInSilentMode: true });
  } catch (e) {
    console.warn('Could not set up audio', e);
  }
  getPlayer();
}

// Colors and moods handed out in turn to the songs we fetch (Jamendo does not give us these yet).
const PALETTES = [
  ['#2B1408', '#E28A3B'],
  ['#150C0B', '#C4531F'],
  ['#3A2418', '#E8A24F'],
  ['#1C2A22', '#D9B79A'],
];
const MOOD_SETS = [
  ['warm', 'sunset', 'mellow'],
  ['night', 'drive', 'moody'],
  ['dreamy', 'morning', 'mellow'],
  ['sunday', 'soul', 'coffee'],
];

// ---------- The song list ----------

// TRACKS is always: the base songs (demo or Jamendo), then the songs you added,
// then the songs you played from a search.
let baseTracks: Track[] = TRACKS.slice();
let mySongs: Track[] = [];
let extraTracks: Track[] = [];
const MY_SONGS_KEY = 'groove.mySongs.v1';

// Rebuilds TRACKS and keeps hearts, the queue and the current song lined up.
// It follows each song by its link, so it works no matter how the list changed.
// Returns false if the song that was playing is no longer in the list.
function rebuildTracks(rename?: { from: string; to: string }): boolean {
  const oldUrls = TRACKS.map((t) => t.url);
  TRACKS.splice(0, TRACKS.length, ...baseTracks, ...mySongs, ...extraTracks);

  const s = usePlayer.getState();
  const newPos = (old: number) => {
    let u = oldUrls[old];
    if (u === undefined) return -1;
    if (rename && u === rename.from) u = rename.to;
    return TRACKS.findIndex((t) => t.url === u);
  };

  const liked: Record<number, true> = {};
  Object.keys(s.liked)
    .map(Number)
    .forEach((k) => {
      const n = newPos(k);
      if (n >= 0) liked[n] = true;
    });

  let queue: number[] | null = null;
  if (s.queue) {
    const q = s.queue.map(newPos).filter((n) => n >= 0);
    queue = q.length > 0 ? q : null;
  }

  const idx = newPos(s.index);
  usePlayer.setState(idx >= 0 ? { liked, queue, index: idx } : { liked, queue });
  return idx >= 0;
}

async function saveMySongs() {
  try {
    await AsyncStorage.setItem(MY_SONGS_KEY, JSON.stringify(mySongs));
  } catch (e) {
    console.warn('[GROOVE] Could not save your songs', e);
  }
}

async function loadMySongs() {
  try {
    const raw = await AsyncStorage.getItem(MY_SONGS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    mySongs = Array.isArray(parsed) ? parsed : [];
    console.log('[GROOVE] Loaded', mySongs.length, 'of your own songs');
  } catch (e) {
    console.warn('[GROOVE] Could not read your songs', e);
    mySongs = [];
  }
}

// Returns a friendly message if something is wrong, or null if the song is fine.
function checkSong(input: SongInput): string | null {
  if (!input.title.trim()) return 'Please enter a title.';
  if (!input.artist.trim()) return 'Please enter an artist.';
  if (!/^(https?|file):\/\/\S+$/i.test(input.url.trim())) {
    return 'The audio must be a web link (http/https) or a file from your phone.';
  }
  return null;
}

// ---------- Playlists (saved on the phone) ----------

const PLAYLISTS_KEY = 'groove.playlists.v1';

async function savePlaylists(list: Playlist[]) {
  try {
    await AsyncStorage.setItem(PLAYLISTS_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn('[GROOVE] Could not save your playlists', e);
  }
}

async function loadPlaylists() {
  try {
    const raw = await AsyncStorage.getItem(PLAYLISTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list: Playlist[] = Array.isArray(parsed) ? parsed : [];
    usePlayer.setState({ playlists: list });
    console.log('[GROOVE] Loaded', list.length, 'playlists');
  } catch (e) {
    console.warn('[GROOVE] Could not read your playlists', e);
  }
}

// Returns a friendly message if the playlist name is not OK, or null if it is fine.
function checkPlaylistName(name: string, all: Playlist[], ignoreId?: string): string | null {
  const clean = name.trim();
  if (!clean) return 'Please enter a playlist name.';
  if (clean.length > 40) return 'Please keep the name under 40 letters.';
  const taken = all.some((p) => p.id !== ignoreId && p.name.toLowerCase() === clean.toLowerCase());
  if (taken) return 'You already have a playlist with that name.';
  return null;
}

// ---------- Jamendo ----------

type JamendoTrack = {
  id: string;
  name: string;
  artist_name: string;
  audio: string;
};

// Some genres are tagged in many ways on Jamendo (for example "pop" is often "poprock" or "indiepop").
// Each genre chip searches all of these words at once. A genre not listed here just uses its own name.
const GENRE_TAGS: Record<string, string[]> = {
  pop: ['pop', 'poprock', 'indiepop', 'electropop', 'synthpop', 'dancepop'],
};

// Turns one Jamendo song into one of our tracks.
function toTrack(r: JamendoTrack, i: number): Track {
  return {
    title: r.name,
    artist: r.artist_name,
    url: r.audio,
    art: PALETTES[i % PALETTES.length],
    plays: 20 + (Number(r.id) % 60),
    moods: MOOD_SETS[i % MOOD_SETS.length],
  };
}

// Loads your own songs and playlists, fetches real songs from Jamendo, and builds the full list.
// It tries three searches in order and uses the first one that returns enough songs.
// If anything goes wrong (no key, no internet), the demo songs stay as the base.
export async function loadLibrary() {
  await loadMySongs();
  await loadPlaylists();

  let fresh: Track[] | null = null;
  const clientId = process.env.EXPO_PUBLIC_JAMENDO_CLIENT_ID;
  console.log('[GROOVE] loadLibrary started. Key found:', !!clientId);

  if (!clientId) {
    console.warn('[GROOVE] No Jamendo client id found in .env.local');
  } else {
    const base =
      `https://api.jamendo.com/v3.0/tracks/?client_id=${clientId}` +
      `&format=json&limit=12&order=popularity_month&audioformat=mp31&imagesize=300`;

    const attempts = [
      { label: 'tags', query: '&fuzzytags=lofi+chillout+lounge+ambient' },
      { label: 'search', query: '&search=chill' },
      { label: 'popular', query: '' },
    ];

    try {
      for (const attempt of attempts) {
        const res = await fetch(base + attempt.query);
        const json = await res.json();
        const results: JamendoTrack[] = Array.isArray(json?.results) ? json.results : [];
        console.log('[GROOVE] Search', attempt.label, 'gave', results.length, 'songs');

        const candidate: Track[] = results.filter((r) => !!r.audio).map(toTrack);

        // Not enough songs from this search? Try the next one.
        if (candidate.length >= 6) {
          fresh = candidate;
          break;
        }
      }
    } catch (e) {
      console.warn('[GROOVE] Could not load songs from Jamendo', e);
    }
  }

  // Don't swap the list while a song is playing.
  if (usePlayer.getState().playing) {
    console.log('[GROOVE] A song is playing, not swapping the list');
    return;
  }

  if (fresh) baseTracks = fresh;
  rebuildTracks();
  getPlayer().replace({ uri: TRACKS[0].url });
  usePlayer.setState({
    index: 0,
    position: 0,
    duration: 0,
    liked: {},
    queue: null,
    libraryVersion: usePlayer.getState().libraryVersion + 1,
  });
  console.log('[GROOVE] Library ready:', TRACKS.length, 'songs');
}

export const usePlayer = create<PlayerState>((set, get) => {
  // Starts a song without touching the queue (used by next, prev and finished).
  // Also starts a timer: if the song has not started after 10 seconds, skip it.
  const start = (i: number) => {
    const p = getPlayer();
    p.replace({ uri: TRACKS[i].url });
    p.play();
    userPaused = false;
    set({ index: i, position: 0, duration: 0 });

    if (watchdog) clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      const s = get();
      if (s.index !== i || userPaused || s.position >= 0.5) return;
      if (skipStreak >= MAX_SKIPS_IN_A_ROW) {
        console.log('[GROOVE] Several songs in a row would not start, stopping');
        return;
      }
      skipStreak += 1;
      console.log('[GROOVE] Song did not start, skipping:', TRACKS[i]?.title);
      s.next();
    }, START_TIMEOUT_MS);
  };

  // Saves a new playlists list in the app and on the phone.
  const setPlaylists = (list: Playlist[]) => {
    set({ playlists: list });
    void savePlaylists(list);
  };

  return {
    index: 0,
    playing: false,
    position: 0,
    duration: 0,
    liked: {},
    shuffle: false,
    repeat: 'off',
    queue: null,
    libraryVersion: 0,
    songsVersion: 0,
    playlists: [],
    results: [],
    searching: false,
    searchError: '',

    // Play one song by itself. This leaves any mixtape and goes back to "all songs".
    goTo: (i) => {
      skipStreak = 0;
      start(i);
      set({ queue: null });
    },

    // Play a list of songs (like a mixtape) from its first song.
    playQueue: (tracks) => {
      if (tracks.length === 0) return;
      skipStreak = 0;
      set({ queue: tracks });
      start(tracks[0]);
    },

    toggle: () => {
      const p = getPlayer();
      if (get().playing) {
        userPaused = true;
        p.pause();
        set({ playing: false });
      } else {
        userPaused = false;
        p.play();
        set({ playing: true });
      }
    },

    // The Next button: a random song from the list when shuffle is on, otherwise the next one.
    next: () => {
      const { index, shuffle, queue } = get();
      const list = currentList(queue);
      if (shuffle) {
        start(randomOther(index, list));
        return;
      }
      const pos = list.indexOf(index);
      start(list[(pos + 1) % list.length]);
    },

    prev: () => {
      const { index, position, queue, seek } = get();
      if (position > 3) {
        seek(0);
        return;
      }
      const list = currentList(queue);
      const pos = list.indexOf(index);
      start(list[(pos - 1 + list.length) % list.length]);
    },

    // Runs by itself when a song reaches its end.
    finished: () => {
      const { index, shuffle, repeat, queue, seek } = get();
      const p = getPlayer();
      const list = currentList(queue);

      if (repeat === 'one') {
        // Play the same song again.
        seek(0);
        p.play();
        return;
      }

      if (shuffle) {
        start(randomOther(index, list));
        return;
      }

      const pos = list.indexOf(index);
      const isLast = pos === list.length - 1;
      if (isLast && repeat === 'off') {
        // End of the list and no repeat: stop and rewind.
        p.pause();
        seek(0);
        set({ playing: false });
        return;
      }

      start(list[(pos + 1) % list.length]);
    },

    seek: (seconds) => {
      void getPlayer().seekTo(seconds);
      set({ position: seconds });
    },

    toggleLike: () => {
      const { index, liked } = get();
      const nextLiked = { ...liked };
      if (nextLiked[index]) delete nextLiked[index];
      else nextLiked[index] = true;
      set({ liked: nextLiked });
    },

    toggleShuffle: () => {
      set({ shuffle: !get().shuffle });
    },

    // Goes off -> all -> one -> off each time it is called.
    cycleRepeat: () => {
      const order: RepeatMode[] = ['off', 'all', 'one'];
      const nextMode = order[(order.indexOf(get().repeat) + 1) % order.length];
      set({ repeat: nextMode });
    },

    // CREATE: add a song to your songs and save it on the phone.
    addSong: (input) => {
      const error = checkSong(input);
      if (error) return error;

      mySongs.push({
        id: `my-${Date.now()}`,
        mine: true,
        title: input.title.trim(),
        artist: input.artist.trim(),
        url: input.url.trim(),
        art: PALETTES[mySongs.length % PALETTES.length],
        plays: 0,
        moods: ['custom'],
      });
      rebuildTracks();
      void saveMySongs();
      set({ songsVersion: get().songsVersion + 1 });
      return null;
    },

    // UPDATE: change the title, artist or link of a song you added.
    updateSong: (id, input) => {
      const error = checkSong(input);
      if (error) return error;

      const pos = mySongs.findIndex((s) => s.id === id);
      if (pos < 0) return 'That song could not be found.';

      const oldUrl = mySongs[pos].url;
      const newUrl = input.url.trim();
      const urlChanged = oldUrl !== newUrl;
      mySongs[pos] = {
        ...mySongs[pos],
        title: input.title.trim(),
        artist: input.artist.trim(),
        url: newUrl,
      };
      rebuildTracks(urlChanged ? { from: oldUrl, to: newUrl } : undefined);
      void saveMySongs();

      // Playlists remember songs by link, so point them at the new link.
      if (urlChanged) {
        setPlaylists(
          get().playlists.map((pl) => ({
            ...pl,
            songs: pl.songs.map((u) => (u === oldUrl ? newUrl : u)),
          }))
        );
      }

      // If this song is the one loaded in the player and its link changed, reload it.
      const { index, playing } = get();
      if (urlChanged && TRACKS[index]?.id === id) {
        const p = getPlayer();
        p.replace({ uri: newUrl });
        if (playing) p.play();
        set({ position: 0, duration: 0 });
      }
      set({ songsVersion: get().songsVersion + 1 });
      return null;
    },

    // DELETE: remove a song you added and keep everything else lined up.
    deleteSong: (id) => {
      const d = TRACKS.findIndex((t) => t.id === id);
      if (d < 0) return;
      const removedUrl = TRACKS[d].url;
      const wasCurrent = get().index === d;

      mySongs = mySongs.filter((s) => s.id !== id);
      rebuildTracks();
      void saveMySongs();
      if (watchdog) clearTimeout(watchdog);

      // Take the song out of every playlist too.
      setPlaylists(
        get().playlists.map((pl) => ({ ...pl, songs: pl.songs.filter((u) => u !== removedUrl) }))
      );

      if (wasCurrent) {
        // The deleted song was loaded in the player: stop and go back to the first song.
        userPaused = true;
        const p = getPlayer();
        p.pause();
        p.replace({ uri: TRACKS[0].url });
        set({
          index: 0,
          playing: false,
          position: 0,
          duration: 0,
          songsVersion: get().songsVersion + 1,
        });
        return;
      }

      set({ songsVersion: get().songsVersion + 1 });
    },

    // CREATE a playlist (an empty folder for songs).
    createPlaylist: (name) => {
      const error = checkPlaylistName(name, get().playlists);
      if (error) return error;
      setPlaylists([...get().playlists, { id: `pl-${Date.now()}`, name: name.trim(), songs: [] }]);
      return null;
    },

    // UPDATE a playlist's name.
    renamePlaylist: (id, name) => {
      const error = checkPlaylistName(name, get().playlists, id);
      if (error) return error;
      setPlaylists(get().playlists.map((p) => (p.id === id ? { ...p, name: name.trim() } : p)));
      return null;
    },

    // DELETE a playlist (the songs themselves are not deleted).
    deletePlaylist: (id) => {
      setPlaylists(get().playlists.filter((p) => p.id !== id));
    },

    // Put a song (by its link) into a playlist.
    addToPlaylist: (playlistId, url) => {
      const pl = get().playlists.find((p) => p.id === playlistId);
      if (!pl) return 'That playlist could not be found.';
      if (pl.songs.includes(url)) return 'That song is already in this playlist.';
      setPlaylists(
        get().playlists.map((p) => (p.id === playlistId ? { ...p, songs: [...p.songs, url] } : p))
      );
      return null;
    },

    // Take a song out of a playlist.
    removeFromPlaylist: (playlistId, url) => {
      setPlaylists(
        get().playlists.map((p) =>
          p.id === playlistId ? { ...p, songs: p.songs.filter((u) => u !== url) } : p
        )
      );
    },

    // Search Jamendo by a typed word and/or a genre.
    searchSongs: async (query, genre) => {
      const q = query.trim();
      const token = ++searchToken;

      // Nothing to search for: clear the results.
      if (!q && !genre) {
        set({ results: [], searching: false, searchError: '' });
        return;
      }

      const clientId = process.env.EXPO_PUBLIC_JAMENDO_CLIENT_ID;
      if (!clientId) {
        set({ results: [], searching: false, searchError: 'No Jamendo key found in .env.local.' });
        return;
      }

      set({ searching: true, searchError: '' });

      const base =
        `https://api.jamendo.com/v3.0/tracks/?client_id=${clientId}` +
        `&format=json&limit=20&order=popularity_month&audioformat=mp31&imagesize=300`;

      // Genre tags can come back empty, so we try several ways, one after another,
      // and use the first one that finds songs.
      const attempts: string[] = [];
      if (genre) {
        const words = GENRE_TAGS[genre] ?? [genre];
        const withWord = q ? `&search=${encodeURIComponent(q)}` : '';
        // 1) any of the related tags (fuzzytags)
        attempts.push(`&fuzzytags=${words.map(encodeURIComponent).join('+')}${withWord}`);
        // 2) the exact genre tag (tags)
        attempts.push(`&tags=${encodeURIComponent(genre)}${withWord}`);
        // 3) just the genre name as a plain word search
        attempts.push(`&search=${encodeURIComponent(`${genre} ${q}`.trim())}`);
      } else {
        attempts.push(`&search=${encodeURIComponent(q)}`);
      }

      try {
        let found: Track[] = [];
        for (const extra of attempts) {
          const res = await fetch(base + extra);
          const json = await res.json();
          if (token !== searchToken) return;
          const raw: JamendoTrack[] = Array.isArray(json?.results) ? json.results : [];
          found = raw.filter((r) => !!r.audio).map(toTrack);
          console.log('[GROOVE] Search gave', found.length, 'songs for', extra);
          if (found.length > 0) break;
        }
        set({
          results: found,
          searching: false,
          searchError: found.length > 0 ? '' : 'No songs found. Try another search.',
        });
      } catch (e) {
        if (token !== searchToken) return;
        console.warn('[GROOVE] Search failed', e);
        set({ results: [], searching: false, searchError: 'Could not reach Jamendo. Check your internet.' });
      }
    },

    // Play a search result: add all the results to the song list, then play from the tapped one.
    playResult: (url) => {
      const { results } = get();
      if (!results.some((t) => t.url === url)) return;

      const known = new Set(TRACKS.map((t) => t.url));
      const fresh = results.filter((t) => !known.has(t.url));
      if (fresh.length > 0) {
        extraTracks = [...extraTracks, ...fresh];
        rebuildTracks();
        set({ songsVersion: get().songsVersion + 1 });
      }

      const order = results
        .map((t) => TRACKS.findIndex((x) => x.url === t.url))
        .filter((i) => i >= 0);
      const tapped = TRACKS.findIndex((t) => t.url === url);
      const p = order.indexOf(tapped);
      const lined = p > 0 ? [...order.slice(p), ...order.slice(0, p)] : order;
      if (lined.length === 0) return;

      skipStreak = 0;
      set({ queue: lined });
      start(lined[0]);
    },
  };
});