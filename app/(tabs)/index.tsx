import React, { useState, useEffect } from 'react';
import { StyleSheet, FlatList, View, Text, TouchableOpacity, Alert, TextInput, RefreshControl, Image, ScrollView } from 'react-native';
import { Audio } from 'expo-av';
import * as MediaLibrary from 'expo-media-library';
import { useRouter } from 'expo-router';

interface AudioFile {
  id: string;
  filename: string;
  uri: string;
  duration?: number;
}

export default function HomeScreen() {
  const router = useRouter();
  const [audioFiles, setAudioFiles] = useState<AudioFile[]>([]);
  const [filteredAudioFiles, setFilteredAudioFiles] = useState<AudioFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPlayingIndex, setCurrentPlayingIndex] = useState<number | null>(null);
  const [currentTrackData, setCurrentTrackData] = useState<AudioFile | null>(null);
  const [playbackPosition, setPlaybackPosition] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);

  useEffect(() => {
    // Set up audio session for background playback
    const setupAudioSession = async () => {
      try {
        await Audio.setAudioModeAsync({
          staysActiveInBackground: true,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
        });
      } catch (error) {
        console.error('Error setting up audio session:', error);
      }
    };

    setupAudioSession();
    loadAudioFiles();
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredAudioFiles(audioFiles);
    } else {
      const filtered = audioFiles.filter(file =>
        file.filename.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredAudioFiles(filtered);
    }
  }, [searchQuery, audioFiles]);

  const loadAudioFiles = async () => {
    try {
      setLoading(true);
      console.log('Starting to load audio files...');
      
      const { status } = await MediaLibrary.requestPermissionsAsync();
      console.log('Permission status:', status);
      
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please grant media library permissions to access audio files.');
        setLoading(false);
        return;
      }

      console.log('Getting audio files from media library...');
      const media = await MediaLibrary.getAssetsAsync({
        mediaType: 'audio',
      });

      console.log('Total audio files found:', media.assets.length);
      
      if (media.assets.length === 0) {
        console.log('No audio files found on device');
        Alert.alert('No Audio Files', 'No audio files found on your device. Please add some music files.');
      }

      const audioData: AudioFile[] = media.assets.map(asset => ({
        id: asset.id,
        filename: asset.filename || 'Unknown',
        uri: asset.uri,
        duration: asset.duration,
      }));

      console.log('Processed audio files:', audioData.length);
      setAudioFiles(audioData);
      setFilteredAudioFiles(audioData);
    } catch (error) {
      console.error('Error loading audio files:', error);
      Alert.alert('Error', `Failed to load audio files: ${error}`);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAudioFiles();
    setRefreshing(false);
  };

  const playSound = async (audioFile: AudioFile, index: number) => {
    try {
      if (sound) {
        await sound.unloadAsync();
      }

      setCurrentTrackData(audioFile);
      setCurrentPlayingIndex(index);

      // Navigate to player screen
      router.push({
        pathname: '/(tabs)/player',
        params: {
          track: JSON.stringify(audioFile),
          allTracks: JSON.stringify(filteredAudioFiles),
          currentIndex: index.toString(),
        },
      });
    } catch (error) {
      console.error('Error playing sound:', error);
      Alert.alert('Error', 'Failed to play audio');
    }
  };

  const stopSound = async () => {
    if (sound) {
      await sound.stopAsync();
      setIsPlaying(false);
      setCurrentTrack(null);
      setCurrentTrackData(null);
      setPlaybackPosition(0);
    }
  };

  const togglePlayPause = async () => {
    if (!sound) return;
    
    try {
      if (isPlaying) {
        await sound.pauseAsync();
        setIsPlaying(false);
      } else {
        await sound.playAsync();
        setIsPlaying(true);
      }
    } catch (error) {
      console.error('Error toggling playback:', error);
    }
  };

  const formatDuration = (duration?: number) => {
    if (!duration) return '0:00';
    const minutes = Math.floor(duration / 60);
    const seconds = Math.floor(duration % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const renderAudioItem = ({ item, index }: { item: AudioFile; index: number }) => (
    <TouchableOpacity
      style={[
        styles.audioItem,
        currentTrack === item.id && styles.audioItemActive
      ]}
      onPress={() => currentTrack === item.id ? stopSound() : playSound(item, index)}
    >
      <View style={styles.audioItemContent}>
        <View style={styles.audioItemLeft}>
          <View style={[
            styles.albumArt,
            currentTrack === item.id && styles.albumArtActive
          ]}>
            <Text style={styles.albumArtText}>♪</Text>
          </View>
          <View style={styles.audioItemInfo}>
            <Text style={styles.audioTitle} numberOfLines={1}>
              {item.filename.replace(/\.[^/.]+$/, '')}
            </Text>
            <Text style={styles.audioArtist} numberOfLines={1}>
              Unknown Artist
            </Text>
          </View>
        </View>
        <View style={styles.audioItemRight}>
          <Text style={styles.audioDuration}>
            {formatDuration(item.duration)}
          </Text>
          <TouchableOpacity
            style={styles.playIconSmall}
            onPress={() => currentTrack === item.id ? stopSound() : playSound(item, index)}
          >
            <Text style={styles.playIconSmallText}>
              {currentTrack === item.id && isPlaying ? '⏸' : '▶'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading audio files...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>SoundWave</Text>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search music..."
          placeholderTextColor="#888"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recently Played</Text>
        <TouchableOpacity onPress={() => {}}>
          <Text style={styles.viewAllText}>View All</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredAudioFiles}
        renderItem={renderAudioItem}
        keyExtractor={(item) => item.id}
        style={styles.audioList}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E85D75" />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              {searchQuery ? 'No audio files found' : 'No audio files found'}
            </Text>
            <TouchableOpacity style={styles.reloadButton} onPress={loadAudioFiles}>
              <Text style={styles.reloadButtonText}>🔄 Reload</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {currentTrackData && (
        <TouchableOpacity
          style={styles.miniPlayer}
          onPress={() =>
            router.push({
              pathname: '/(tabs)/player',
              params: {
                track: JSON.stringify(currentTrackData),
              },
            })
          }
        >
          <View style={styles.miniPlayerAlbumArt}>
            <Text style={styles.miniPlayerAlbumArtText}>♪</Text>
          </View>
          <View style={styles.miniPlayerInfo}>
            <Text style={styles.miniPlayerTitle} numberOfLines={1}>
              {currentTrackData.filename.replace(/\.[^/.]+$/, '')}
            </Text>
            <Text style={styles.miniPlayerArtist} numberOfLines={1}>
              Unknown Artist
            </Text>
          </View>
          <TouchableOpacity onPress={togglePlayPause} style={styles.miniPlayerButton}>
            <Text style={styles.miniPlayerButtonText}>
              {isPlaying ? '⏸' : '▶'}
            </Text>
          </TouchableOpacity>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
    paddingTop: 50,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  searchInput: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 15,
    color: '#fff',
    fontSize: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  viewAllText: {
    color: '#E85D75',
    fontSize: 12,
    fontWeight: '600',
  },
  audioList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  audioItem: {
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: '#1a1a1a',
    overflow: 'hidden',
  },
  audioItemActive: {
    backgroundColor: '#E85D75',
  },
  audioItemContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
  },
  audioItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  albumArt: {
    width: 50,
    height: 50,
    borderRadius: 8,
    backgroundColor: '#2a2a2a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  albumArtActive: {
    backgroundColor: '#0f0f0f',
  },
  albumArtText: {
    fontSize: 24,
    color: '#E85D75',
  },
  audioItemInfo: {
    flex: 1,
  },
  audioTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  audioArtist: {
    fontSize: 12,
    color: '#888',
  },
  audioItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  audioDuration: {
    fontSize: 12,
    color: '#888',
  },
  playIconSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playIconSmallText: {
    fontSize: 14,
    color: '#0f0f0f',
  },
  loadingText: {
    fontSize: 18,
    color: '#888',
    textAlign: 'center',
    marginTop: 50,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 50,
  },
  emptyText: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
    marginBottom: 20,
  },
  reloadButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: '#E85D75',
    borderRadius: 8,
  },
  reloadButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  miniPlayer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderTopWidth: 1,
    borderTopColor: '#E85D75',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  miniPlayerAlbumArt: {
    width: 50,
    height: 50,
    borderRadius: 6,
    backgroundColor: '#E85D75',
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniPlayerAlbumArtText: {
    fontSize: 20,
    color: '#0f0f0f',
  },
  miniPlayerInfo: {
    flex: 1,
  },
  miniPlayerTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2,
  },
  miniPlayerArtist: {
    fontSize: 11,
    color: '#888',
  },
  miniPlayerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E85D75',
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniPlayerButtonText: {
    fontSize: 16,
    color: '#0f0f0f',
  },
});
