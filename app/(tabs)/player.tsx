import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Audio } from 'expo-av';
import Slider from '@react-native-community/slider';

interface AudioFile {
  id: string;
  filename: string;
  uri: string;
  duration?: number;
}

const { width } = Dimensions.get('window');

export default function PlayerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [sound, setSound] = useState<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackPosition, setPlaybackPosition] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [volume, setVolume] = useState(1);
  const [loopMode, setLoopMode] = useState<'off' | 'one' | 'all'>('off');
  const currentTrackIdRef = useRef<string | null>(null);

  const currentTrack = params.track ? JSON.parse(params.track as string) : null;
  const allTracks = params.allTracks ? JSON.parse(params.allTracks as string) : [];
  const currentIndex = params.currentIndex ? parseInt(params.currentIndex as string) : 0;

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

    // Only load if the track ID has changed
    if (currentTrack && currentTrackIdRef.current !== currentTrack.id) {
      currentTrackIdRef.current = currentTrack.id;
      loadAndPlayAudio();
    }
    
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [currentTrack?.id]);

  const loadAndPlayAudio = async () => {
    try {
      setIsLoading(true);
      if (sound) {
        await sound.unloadAsync();
      }

      if (!currentTrack) {
        setIsLoading(false);
        return;
      }

      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: currentTrack.uri },
        { shouldPlay: true }
      );

      setSound(newSound);
      setIsPlaying(true);
      setIsLoading(false);

      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded) {
          setPlaybackPosition(status.positionMillis);
          setPlaybackDuration(status.durationMillis || 0);

          if (status.didJustFinish) {
            setIsPlaying(false);
            // Handle loop modes
            if (loopMode === 'one') {
              // Replay the same track
              newSound.setPositionAsync(0);
              newSound.playAsync();
              setIsPlaying(true);
            } else if (loopMode === 'all') {
              // Play next track (loops to first at the end)
              playNextTrack();
            } else {
              // No loop - just play next track
              playNextTrack();
            }
          }
        }
      });
    } catch (error) {
      console.error('Error loading audio:', error);
      setIsLoading(false);
    }
  };

  const togglePlayPause = async () => {
    // Wait a moment for sound to load if it's still loading
    if (!sound) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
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

  const handleVolumeChange = async (newVolume: number) => {
    setVolume(newVolume);
    if (sound) {
      try {
        await sound.setVolumeAsync(newVolume);
      } catch (error) {
        console.error('Error setting volume:', error);
      }
    }
  };

  const toggleLoopMode = () => {
    const modes: Array<'off' | 'one' | 'all'> = ['off', 'one', 'all'];
    const currentIndex = modes.indexOf(loopMode);
    const nextIndex = (currentIndex + 1) % modes.length;
    setLoopMode(modes[nextIndex]);
  };

  const handleSeek = async (newPosition: number) => {
    if (!sound) return;

    try {
      // Convert percentage to milliseconds
      const seekPosition = (newPosition / 100) * playbackDuration;
      await sound.setPositionAsync(seekPosition);
      setPlaybackPosition(seekPosition);
    } catch (error) {
      console.error('Error seeking:', error);
    }
  };

  const stopSound = async () => {
    if (!sound) return;

    try {
      await sound.stopAsync();
      setIsPlaying(false);
      setPlaybackPosition(0);
    } catch (error) {
      console.error('Error stopping sound:', error);
    }
  };

  const playNextTrack = () => {
    if (allTracks.length === 0) return;
    const nextIndex = (currentIndex + 1) % allTracks.length;
    const nextTrack = allTracks[nextIndex];
    
    router.push({
      pathname: '/(tabs)/player',
      params: {
        track: JSON.stringify(nextTrack),
        allTracks: JSON.stringify(allTracks),
        currentIndex: nextIndex.toString(),
      },
    });
  };

  const playPreviousTrack = () => {
    if (allTracks.length === 0) return;
    const prevIndex = currentIndex === 0 ? allTracks.length - 1 : currentIndex - 1;
    const prevTrack = allTracks[prevIndex];
    
    router.push({
      pathname: '/(tabs)/player',
      params: {
        track: JSON.stringify(prevTrack),
        allTracks: JSON.stringify(allTracks),
        currentIndex: prevIndex.toString(),
      },
    });
  };

  const formatDuration = (duration?: number) => {
    if (!duration) return '0:00';
    const minutes = Math.floor(duration / 60);
    const seconds = Math.floor(duration % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (!currentTrack) {
    return (
      <View style={styles.container}>
        <TouchableOpacity style={styles.header} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>←</Text>
          <Text style={styles.headerTitle}>Now Playing</Text>
          <View style={styles.headerSpacer} />
        </TouchableOpacity>
        <Text style={styles.emptyText}>No track selected</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Now Playing</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Album Art */}
        <View style={styles.albumArtContainer}>
          <View style={styles.albumArt}>
            <Text style={styles.albumArtText}>♪</Text>
          </View>
        </View>

        {/* Song Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.songTitle} numberOfLines={2}>
            {currentTrack.filename.replace(/\.[^/.]+$/, '')}
          </Text>
          <Text style={styles.artistName}>Unknown Artist</Text>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressSection}>
          <Slider
            style={styles.progressSlider}
            minimumValue={0}
            maximumValue={100}
            value={(playbackPosition / playbackDuration) * 100 || 0}
            onValueChange={handleSeek}
            minimumTrackTintColor="#E85D75"
            maximumTrackTintColor="#2a2a2a"
            thumbTintColor="#E85D75"
          />
          <View style={styles.timeContainer}>
            <Text style={styles.timeText}>
              {formatDuration(playbackPosition / 1000)}
            </Text>
            <Text style={styles.timeText}>
              {formatDuration(playbackDuration / 1000)}
            </Text>
          </View>
        </View>

        {/* Controls */}
        <View style={styles.controlsContainer}>
          <TouchableOpacity style={styles.controlButton} disabled={isLoading} onPress={playPreviousTrack}>
            <Text style={styles.controlButtonText}>⏮</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.playButton, isLoading && styles.playButtonDisabled]} 
            onPress={togglePlayPause}
            disabled={isLoading}
          >
            <Text style={styles.playButtonText}>
              {isLoading ? '⏳' : (isPlaying ? '⏸' : '▶')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.controlButton} disabled={isLoading} onPress={playNextTrack}>
            <Text style={styles.controlButtonText}>⏭</Text>
          </TouchableOpacity>
        </View>

        {/* Volume Controller */}
        <View style={styles.volumeContainer}>
          <Text style={styles.volumeLabel}>🔊</Text>
          <Slider
            style={styles.volumeSlider}
            minimumValue={0}
            maximumValue={1}
            value={volume}
            onValueChange={handleVolumeChange}
            minimumTrackTintColor="#E85D75"
            maximumTrackTintColor="#2a2a2a"
            thumbTintColor="#E85D75"
          />
          <Text style={styles.volumeLabel}>🔇</Text>
        </View>

        {/* Loop Mode Button */}
        <View style={styles.loopContainer}>
          <TouchableOpacity style={styles.loopButton} onPress={toggleLoopMode}>
            <Text style={styles.loopButtonText}>
              {loopMode === 'off' ? '🔁' : loopMode === 'one' ? '🔂' : '🔁'}
            </Text>
            <Text style={styles.loopModeText}>
              {loopMode === 'off' ? 'No Loop' : loopMode === 'one' ? 'Loop One' : 'Loop All'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Lyrics Section */}
        <View style={styles.lyricsSection}>
          <Text style={styles.lyricsTitle}>Song Lyrics</Text>
          <Text style={styles.lyricsText}>
            Lyrics not available for this track
          </Text>
        </View>
      </ScrollView>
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
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  backButtonText: {
    fontSize: 24,
    color: '#E85D75',
    fontWeight: 'bold',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  headerSpacer: {
    width: 24,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  albumArtContainer: {
    alignItems: 'center',
    marginVertical: 40,
  },
  albumArt: {
    width: width - 80,
    height: width - 80,
    borderRadius: 20,
    backgroundColor: '#E85D75',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#E85D75',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  albumArtText: {
    fontSize: 80,
    color: '#0f0f0f',
  },
  infoContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  songTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 8,
  },
  artistName: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
  },
  progressSection: {
    marginBottom: 30,
  },
  progressSlider: {
    width: '100%',
    height: 40,
    marginBottom: 12,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#2a2a2a',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#E85D75',
  },
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: 12,
    color: '#888',
  },
  controlsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 30,
    marginBottom: 40,
  },
  controlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonText: {
    fontSize: 20,
    color: '#fff',
  },
  playButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#E85D75',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButtonDisabled: {
    backgroundColor: '#888',
    opacity: 0.6,
  },
  playButtonText: {
    fontSize: 28,
    color: '#0f0f0f',
  },
  volumeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
    gap: 12,
  },
  volumeLabel: {
    fontSize: 20,
    color: '#E85D75',
  },
  volumeSlider: {
    flex: 1,
    height: 40,
  },
  loopContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  loopButton: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#1a1a1a',
    minWidth: 120,
  },
  loopButtonText: {
    fontSize: 24,
    marginBottom: 4,
  },
  loopModeText: {
    fontSize: 12,
    color: '#E85D75',
    fontWeight: '600',
  },
  lyricsSection: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    marginBottom: 40,
  },
  lyricsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 12,
  },
  lyricsText: {
    fontSize: 14,
    color: '#888',
    lineHeight: 22,
  },
  emptyText: {
    color: '#888',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 20,
  },
});
