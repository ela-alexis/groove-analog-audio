import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { TRACKS, playlistIndexes, usePlayer } from '@/store/player';

export default function TapeDeckScreen() {
  const insets = useSafeAreaInsets();
  const liked = usePlayer((s) => s.liked);
  const index = usePlayer((s) => s.index);
  const playing = usePlayer((s) => s.playing);
  const queue = usePlayer((s) => s.queue);
  const playlists = usePlayer((s) => s.playlists);
  const goTo = usePlayer((s) => s.goTo);
  const playQueue = usePlayer((s) => s.playQueue);
  const toggle = usePlayer((s) => s.toggle);
  const addSong = usePlayer((s) => s.addSong);
  const updateSong = usePlayer((s) => s.updateSong);
  const deleteSong = usePlayer((s) => s.deleteSong);
  const createPlaylist = usePlayer((s) => s.createPlaylist);
  const renamePlaylist = usePlayer((s) => s.renamePlaylist);
  const deletePlaylist = usePlayer((s) => s.deletePlaylist);
  const removeFromPlaylist = usePlayer((s) => s.removeFromPlaylist);
  // Not used directly: it just makes this screen refresh whenever a song is added, edited or deleted.
  usePlayer((s) => s.songsVersion);

  // The song form (used for both adding and editing).
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  // The playlist name form (used for both creating and renaming).
  const [plFormOpen, setPlFormOpen] = useState(false);
  const [plEditId, setPlEditId] = useState<string | null>(null);
  const [plName, setPlName] = useState('');
  const [plError, setPlError] = useState('');
  // Which playlist is opened to show its songs.
  const [openPl, setOpenPl] = useState<string | null>(null);

  // Songs you added, and songs you hearted.
  const mine = TRACKS.map((t, i) => ({ t, i })).filter((x) => x.t.mine);
  const saved = Object.keys(liked)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((i) => TRACKS[i]);

  // ---------- Song form ----------

  const openAdd = () => {
    setEditId(null);
    setTitle('');
    setArtist('');
    setUrl('');
    setError('');
    setFormOpen(true);
  };

  const openEdit = (id: string, t: { title: string; artist: string; url: string }) => {
    setEditId(id);
    setTitle(t.title);
    setArtist(t.artist);
    setUrl(t.url);
    setError('');
    setFormOpen(true);
  };

  const submit = () => {
    const input = { title, artist, url };
    const problem = editId ? updateSong(editId, input) : addSong(input);
    if (problem) {
      setError(problem);
      return;
    }
    setFormOpen(false);
  };

  // Opens the phone's file picker. The picker saves a copy of the chosen MP3 inside the app,
  // and we use that copy as the song's link (and fill in the title if it is still empty).
  const pickFromPhone = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];

      setUrl(asset.uri);
      if (!title.trim()) setTitle(asset.name.replace(/\.[^.]+$/, ''));
      setError('');
    } catch (e) {
      console.warn('[GROOVE] Could not pick the song', e);
      setError('Could not read that file. Please try another one.');
    }
  };

  const confirmDelete = (id: string, name: string) => {
    Alert.alert('Delete this song?', `"${name}" will be removed from your collection.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteSong(id) },
    ]);
  };

  // ---------- Playlist form ----------

  const openNewPlaylist = () => {
    setPlEditId(null);
    setPlName('');
    setPlError('');
    setPlFormOpen(true);
  };

  const openRenamePlaylist = (id: string, name: string) => {
    setPlEditId(id);
    setPlName(name);
    setPlError('');
    setPlFormOpen(true);
  };

  const submitPlaylist = () => {
    const problem = plEditId ? renamePlaylist(plEditId, plName) : createPlaylist(plName);
    if (problem) {
      setPlError(problem);
      return;
    }
    setPlFormOpen(false);
  };

  const confirmDeletePlaylist = (id: string, name: string) => {
    Alert.alert('Delete this playlist?', `"${name}" will be deleted. Your songs stay in the app.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (openPl === id) setOpenPl(null);
          deletePlaylist(id);
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>YOUR COLLECTION</Text>
      <Text style={styles.heading}>Tape Deck</Text>

      {/* ---------- My songs (Create, Read, Update, Delete) ---------- */}
      <View style={styles.sectionHead}>
        <View>
          <Text style={styles.sectionTitle}>My Songs</Text>
          <Text style={styles.count}>
            {mine.length === 1 ? '1 song added by you' : `${mine.length} songs added by you`}
          </Text>
        </View>
        <Pressable
          onPress={openAdd}
          accessibilityRole="button"
          accessibilityLabel="Add a song"
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="add" size={18} color="#120F0D" />
          <Text style={styles.addText}>ADD SONG</Text>
        </Pressable>
      </View>

      {mine.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="musical-notes-outline" size={30} color="#8C7F72" />
          <Text style={styles.emptyTitle}>No songs added yet</Text>
          <Text style={styles.emptyText}>
            Tap ADD SONG, then pick an MP3 from your phone or paste a link to one.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {mine.map(({ t, i }) => {
            const isCurrent = i === index;
            const isPlaying = isCurrent && playing;
            return (
              <View key={t.id} style={styles.row}>
                <Pressable
                  onPress={() => (isCurrent ? toggle() : goTo(i))}
                  accessibilityRole="button"
                  accessibilityLabel={`${isPlaying ? 'Pause' : 'Play'} ${t.title}`}
                  style={styles.rowMain}
                >
                  <View style={[styles.thumb, { backgroundColor: t.art[0] }]}>
                    <View style={[styles.thumbCircle, { backgroundColor: t.art[1] }]} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.title, isCurrent && { color: '#E28A3B' }]}
                    >
                      {t.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.artist}>
                      {t.artist}
                    </Text>
                  </View>
                  <View style={styles.playCircle}>
                    <Ionicons name={isPlaying ? 'pause' : 'play'} size={16} color="#E28A3B" />
                  </View>
                </Pressable>

                <View style={styles.actions}>
                  <Pressable
                    onPress={() => openEdit(t.id as string, t)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${t.title}`}
                    style={styles.actionBtn}
                  >
                    <Ionicons name="create-outline" size={18} color="#F4EADB" />
                    <Text style={styles.actionText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDelete(t.id as string, t.title)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${t.title}`}
                    style={styles.actionBtn}
                  >
                    <Ionicons name="trash-outline" size={18} color="#E5735A" />
                    <Text style={[styles.actionText, { color: '#E5735A' }]}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* ---------- Playlists (folders of songs) ---------- */}
      <View style={[styles.sectionHead, { marginTop: 36 }]}>
        <View>
          <Text style={styles.sectionTitle}>Playlists</Text>
          <Text style={styles.count}>
            {playlists.length === 1 ? '1 playlist' : `${playlists.length} playlists`}
          </Text>
        </View>
        <Pressable
          onPress={openNewPlaylist}
          accessibilityRole="button"
          accessibilityLabel="Create a playlist"
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="add" size={18} color="#120F0D" />
          <Text style={styles.addText}>NEW PLAYLIST</Text>
        </Pressable>
      </View>

      {playlists.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="folder-open-outline" size={30} color="#8C7F72" />
          <Text style={styles.emptyTitle}>No playlists yet</Text>
          <Text style={styles.emptyText}>
            Tap NEW PLAYLIST to make a folder for your favorite songs.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {playlists.map((pl) => {
            const idx = playlistIndexes(pl);
            const isOn = queue !== null && idx.length > 0 && queue.join(',') === idx.join(',');
            const isPlaying = isOn && playing;
            const isOpen = openPl === pl.id;
            return (
              <View key={pl.id} style={styles.row}>
                <View style={styles.rowMain}>
                  <Pressable
                    onPress={() => setOpenPl(isOpen ? null : pl.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${isOpen ? 'Close' : 'Open'} playlist ${pl.name}`}
                    style={styles.plHeader}
                  >
                    <View style={styles.folderBox}>
                      <Ionicons name="folder-outline" size={24} color="#E28A3B" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={[styles.title, isOn && { color: '#E28A3B' }]}>
                        {pl.name}
                      </Text>
                      <Text style={styles.artist}>
                        {idx.length === 1 ? '1 song' : `${idx.length} songs`}
                      </Text>
                    </View>
                    <Ionicons
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color="#8C7F72"
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      if (idx.length === 0) {
                        Alert.alert('Empty playlist', 'Add some songs to this playlist first.');
                        return;
                      }
                      if (isOn) toggle();
                      else playQueue(idx);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${isPlaying ? 'Pause' : 'Play'} playlist ${pl.name}`}
                    style={styles.playCircle}
                  >
                    <Ionicons name={isPlaying ? 'pause' : 'play'} size={16} color="#E28A3B" />
                  </Pressable>
                </View>

                {isOpen && (
                  <View style={styles.subList}>
                    {idx.length === 0 ? (
                      <Text style={styles.subEmpty}>This playlist is empty.</Text>
                    ) : (
                      idx.map((i) => {
                        const t = TRACKS[i];
                        const isCurrent = i === index;
                        return (
                          <View key={t.url} style={styles.subRow}>
                            <Pressable
                              onPress={() => (isCurrent ? toggle() : goTo(i))}
                              accessibilityRole="button"
                              accessibilityLabel={`Play ${t.title}`}
                              style={styles.subMain}
                            >
                              <View style={{ flex: 1 }}>
                                <Text
                                  numberOfLines={1}
                                  style={[styles.subTitle, isCurrent && { color: '#E28A3B' }]}
                                >
                                  {t.title}
                                </Text>
                                <Text numberOfLines={1} style={styles.artist}>
                                  {t.artist}
                                </Text>
                              </View>
                            </Pressable>
                            <Pressable
                              onPress={() => removeFromPlaylist(pl.id, t.url)}
                              hitSlop={8}
                              accessibilityRole="button"
                              accessibilityLabel={`Remove ${t.title} from ${pl.name}`}
                              style={styles.subRemove}
                            >
                              <Ionicons name="close" size={18} color="#E5735A" />
                            </Pressable>
                          </View>
                        );
                      })
                    )}
                  </View>
                )}

                <View style={styles.actions}>
                  <Pressable
                    onPress={() => openRenamePlaylist(pl.id, pl.name)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Rename ${pl.name}`}
                    style={styles.actionBtn}
                  >
                    <Ionicons name="create-outline" size={18} color="#F4EADB" />
                    <Text style={styles.actionText}>Rename</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDeletePlaylist(pl.id, pl.name)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${pl.name}`}
                    style={styles.actionBtn}
                  >
                    <Ionicons name="trash-outline" size={18} color="#E5735A" />
                    <Text style={[styles.actionText, { color: '#E5735A' }]}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* ---------- Hearted songs ---------- */}
      <View style={[styles.sectionHead, { marginTop: 36 }]}>
        <View>
          <Text style={styles.sectionTitle}>Saved Records</Text>
          <Text style={styles.count}>
            {saved.length === 1 ? '1 record in your crate' : `${saved.length} records in your crate`}
          </Text>
        </View>
      </View>

      {saved.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="heart-outline" size={30} color="#8C7F72" />
          <Text style={styles.emptyTitle}>Your crate is empty</Text>
          <Text style={styles.emptyText}>Tap the heart on any song and it will show up here.</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {saved.map((i) => {
            const t = TRACKS[i];
            const isCurrent = i === index;
            const isPlaying = isCurrent && playing;
            return (
              <Pressable
                key={i}
                onPress={() => (isCurrent ? toggle() : goTo(i))}
                accessibilityRole="button"
                accessibilityLabel={`${isPlaying ? 'Pause' : 'Play'} ${t.title}`}
                style={[styles.row, styles.rowMain]}
              >
                <View style={[styles.thumb, { backgroundColor: t.art[0] }]}>
                  <View style={[styles.thumbCircle, { backgroundColor: t.art[1] }]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={[styles.title, isCurrent && { color: '#E28A3B' }]}
                  >
                    {t.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.artist}>
                    {t.artist}
                  </Text>
                </View>
                <View style={styles.playCircle}>
                  <Ionicons name={isPlaying ? 'pause' : 'play'} size={16} color="#E28A3B" />
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* ---------- Add / edit song form ---------- */}
      <Modal
        visible={formOpen}
        animationType="slide"
        onRequestClose={() => setFormOpen(false)}
        statusBarTranslucent
      >
        <ScrollView
          style={styles.formScreen}
          contentContainerStyle={[
            styles.formContent,
            { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.eyebrow}>{editId ? 'EDIT RECORD' : 'NEW RECORD'}</Text>
          <Text style={styles.heading}>{editId ? 'Edit Song' : 'Add a Song'}</Text>

          <Text style={styles.label}>TITLE</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Rainy Window"
            placeholderTextColor="#8C7F72"
            style={styles.input}
            accessibilityLabel="Song title"
          />

          <Text style={styles.label}>ARTIST</Text>
          <TextInput
            value={artist}
            onChangeText={setArtist}
            placeholder="e.g. Juniper Vale"
            placeholderTextColor="#8C7F72"
            style={styles.input}
            accessibilityLabel="Artist name"
          />

          <Text style={styles.label}>MP3 LINK</Text>
          <TextInput
            value={url}
            onChangeText={setUrl}
            placeholder="https://.../song.mp3"
            placeholderTextColor="#8C7F72"
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            accessibilityLabel="Link to the MP3 file"
          />

          <Pressable
            onPress={pickFromPhone}
            accessibilityRole="button"
            accessibilityLabel="Pick a song from my phone"
            style={({ pressed }) => [styles.pickBtn, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="folder-open-outline" size={18} color="#E28A3B" />
            <Text style={styles.pickText}>PICK FROM MY PHONE</Text>
          </Pressable>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.formButtons}>
            <Pressable
              onPress={() => setFormOpen(false)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.cancelText}>CANCEL</Text>
            </Pressable>
            <Pressable
              onPress={submit}
              accessibilityRole="button"
              style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.saveText}>{editId ? 'SAVE CHANGES' : 'ADD TO COLLECTION'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </Modal>

      {/* ---------- Playlist name form ---------- */}
      <Modal
        visible={plFormOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPlFormOpen(false)}
        statusBarTranslucent
      >
        <View style={[styles.overlay, { paddingTop: insets.top + 80 }]}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>
              {plEditId ? 'Rename Playlist' : 'New Playlist'}
            </Text>

            <Text style={styles.label}>NAME</Text>
            <TextInput
              value={plName}
              onChangeText={setPlName}
              placeholder="e.g. Study Beats"
              placeholderTextColor="#8C7F72"
              style={styles.input}
              autoFocus
              maxLength={40}
              accessibilityLabel="Playlist name"
            />

            {plError ? <Text style={styles.error}>{plError}</Text> : null}

            <View style={styles.formButtons}>
              <Pressable
                onPress={() => setPlFormOpen(false)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.8 }]}
              >
                <Text style={styles.cancelText}>CANCEL</Text>
              </Pressable>
              <Pressable
                onPress={submitPlaylist}
                accessibilityRole="button"
                style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.saveText}>{plEditId ? 'SAVE NAME' : 'CREATE PLAYLIST'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  sectionHead: {
    marginTop: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 22,
    color: '#F4EADB',
  },
  count: {
    marginTop: 3,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    letterSpacing: 0.2,
    color: '#8C7F72',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#E28A3B',
  },
  addText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
    letterSpacing: 1.2,
    color: '#120F0D',
  },
  empty: {
    marginTop: 16,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2F2720',
    backgroundColor: '#1A1613',
  },
  emptyTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 15,
    color: '#F4EADB',
  },
  emptyText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    textAlign: 'center',
    color: '#A99B8B',
  },
  list: {
    marginTop: 16,
    gap: 12,
  },
  row: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2F2720',
    backgroundColor: '#1A1613',
    overflow: 'hidden',
  },
  rowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 6,
    overflow: 'hidden',
  },
  thumbCircle: {
    position: 'absolute',
    top: -16,
    right: -16,
    width: 44,
    height: 44,
    borderRadius: 22,
    opacity: 0.45,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    color: '#F4EADB',
  },
  artist: {
    marginTop: 2,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    letterSpacing: 0.2,
    color: '#8C7F72',
  },
  playCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#5A3E22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2F2720',
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  actionText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 0.8,
    color: '#F4EADB',
  },
  plHeader: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  folderBox: {
    width: 52,
    height: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#241D18',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  subList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2F2720',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  subEmpty: {
    paddingVertical: 14,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    textAlign: 'center',
    color: '#8C7F72',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  subMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  subTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    color: '#F4EADB',
  },
  subRemove: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formScreen: {
    flex: 1,
    backgroundColor: '#120F0D',
  },
  formContent: {
    paddingHorizontal: 24,
  },
  overlay: {
    flex: 1,
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  dialog: {
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2F2720',
    backgroundColor: '#1A1613',
  },
  dialogTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: '#F4EADB',
  },
  label: {
    marginTop: 22,
    marginBottom: 8,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    letterSpacing: 1.5,
    color: '#A99B8B',
  },
  input: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#1A1613',
    borderWidth: 1,
    borderColor: '#2F2720',
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    color: '#EFE6D8',
  },
  pickBtn: {
    marginTop: 14,
    height: 46,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#5A3E22',
    backgroundColor: '#1A1613',
  },
  pickText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 1.2,
    color: '#E28A3B',
  },
  error: {
    marginTop: 16,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#E5735A',
  },
  formButtons: {
    marginTop: 28,
    flexDirection: 'row',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1613',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  cancelText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 1.2,
    color: '#F4EADB',
  },
  saveBtn: {
    flex: 2,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E28A3B',
  },
  saveText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 1.2,
    color: '#120F0D',
  },
});