import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TRACKS, usePlayer } from '@/store/player';

// Where the display name is saved on the phone.
export const NAME_KEY = 'groove.displayName.v1';

export default function SettingsScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);

  // Re-draw this screen when songs or playlists change, so the counts stay correct.
  usePlayer((s) => s.songsVersion);
  const playlists = usePlayer((s) => s.playlists);
  const deleteSong = usePlayer((s) => s.deleteSong);
  const deletePlaylist = usePlayer((s) => s.deletePlaylist);

  const mySongCount = TRACKS.filter((t) => t.mine).length;

  // Load the saved name once when the screen opens.
  useEffect(() => {
    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(NAME_KEY);
        if (raw) setName(raw);
      } catch (e) {
        console.warn('[GROOVE] Could not read your name', e);
      }
    };
    void load();
  }, []);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const saveName = async () => {
    try {
      await AsyncStorage.setItem(NAME_KEY, name.trim());
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.warn('[GROOVE] Could not save your name', e);
    }
  };

  const clearData = () => {
    Alert.alert(
      'Clear my data?',
      `This deletes your ${mySongCount} added song${mySongCount === 1 ? '' : 's'} and ${playlists.length} playlist${playlists.length === 1 ? '' : 's'}. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            // Delete your songs one by one, then your playlists.
            const songIds = TRACKS.filter((t) => t.mine && t.id).map((t) => t.id as string);
            songIds.forEach((id) => deleteSong(id));
            playlists.map((p) => p.id).forEach((id) => deletePlaylist(id));
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={goBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={24} color="#F4EADB" />
        </Pressable>
        <Text style={styles.topTitle}>Settings</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* Display name */}
        <Text style={styles.eyebrow}>YOUR PROFILE</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Display name</Text>
          <Text style={styles.cardText}>
            No account needed. Your name is only saved on this phone.
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="What should we call you?"
            placeholderTextColor="#8C7F72"
            maxLength={24}
            style={styles.input}
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={saveName}
            accessibilityLabel="Display name"
          />
          <Pressable
            onPress={saveName}
            accessibilityRole="button"
            accessibilityLabel="Save display name"
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name={saved ? 'checkmark' : 'save-outline'} size={16} color="#120F0D" />
            <Text style={styles.primaryText}>{saved ? 'SAVED' : 'SAVE NAME'}</Text>
          </Pressable>
        </View>

        {/* Your data */}
        <Text style={[styles.eyebrow, { marginTop: 28 }]}>YOUR DATA</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Saved on this phone</Text>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Songs you added</Text>
            <Text style={styles.statValue}>{mySongCount}</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Playlists</Text>
            <Text style={styles.statValue}>{playlists.length}</Text>
          </View>
          <Pressable
            onPress={clearData}
            disabled={mySongCount === 0 && playlists.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Clear my data"
            style={({ pressed }) => [
              styles.dangerBtn,
              mySongCount === 0 && playlists.length === 0 && { opacity: 0.4 },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Ionicons name="trash-outline" size={16} color="#E5604A" />
            <Text style={styles.dangerText}>CLEAR MY DATA</Text>
          </Pressable>
        </View>

        {/* About */}
        <Text style={[styles.eyebrow, { marginTop: 28 }]}>ABOUT</Text>
        <View style={styles.card}>
          <Text style={styles.aboutName}>GROOVE</Text>
          <Text style={styles.aboutTag}>ANALOG AUDIO</Text>
          <View style={styles.divider} />
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Version</Text>
            <Text style={styles.statValue}>1.0.0</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Course</Text>
            <Text style={styles.statValue}>CC 316</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Music from</Text>
            <Text style={styles.statValue}>Jamendo</Text>
          </View>
          <Text style={[styles.cardText, { marginTop: 12 }]}>
            Applications Development and Emerging Technologies, CTU.
          </Text>
        </View>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 22,
    color: '#F4EADB',
  },
  content: {
    paddingTop: 12,
    paddingBottom: 40,
  },
  eyebrow: {
    marginBottom: 10,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 11,
    letterSpacing: 2,
    color: '#E28A3B',
  },
  card: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#1A1613',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  cardTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    color: '#F4EADB',
  },
  cardText: {
    marginTop: 4,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: '#A99B8B',
  },
  input: {
    marginTop: 14,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 10,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#EFE6D8',
    backgroundColor: '#120F0D',
    borderWidth: 1,
    borderColor: '#2F2720',
  },
  primaryBtn: {
    marginTop: 12,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 10,
    backgroundColor: '#E28A3B',
  },
  primaryText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 1.4,
    color: '#120F0D',
  },
  statRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#A99B8B',
  },
  statValue: {
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    color: '#F4EADB',
  },
  dangerBtn: {
    marginTop: 18,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(229,96,74,0.5)',
  },
  dangerText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 1.4,
    color: '#E5604A',
  },
  aboutName: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 26,
    letterSpacing: 4,
    color: '#F4EADB',
  },
  aboutTag: {
    marginTop: 2,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 10,
    letterSpacing: 2,
    color: '#E28A3B',
  },
  divider: {
    marginTop: 14,
    height: 1,
    backgroundColor: '#2F2720',
  },
});