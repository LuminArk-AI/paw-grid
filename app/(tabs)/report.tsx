import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { supabase } from '../../lib/supabase';

export default function ReportScreen() {
  const [petName, setPetName] = useState('');
  const [petType, setPetType] = useState('dog');
  const [breed, setBreed] = useState('');
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [loading, setLoading] = useState(false);

  async function pickImage() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled) {
      setPhotoUri(result.assets[0].uri);
    }
  }

  async function notifyNearbyUsers(petName: string, petType: string, reportId: string, userLocation: any) {
    // Query users within 1 mile (1609 meters)
    const { data: nearbyUsers } = await supabase.rpc('get_nearby_users', {
      user_lat: userLocation.coords.latitude,
      user_lng: userLocation.coords.longitude,
      radius_meters: 1609,
    });

    if (nearbyUsers) {
      // Send push notification to each nearby user
      for (const user of nearbyUsers) {
        if (user.push_token) {
          await fetch('https://exp.host/--/api/v2/push/send', {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              to: user.push_token,
              sound: 'default',
              title: `Missing ${petType}: ${petName}`,
              body: 'A pet has gone missing near you. Tap to help!',
              data: { reportId },
            }),
          });
        }
      }
    }
  }

  async function submitReport() {
    if (!petName || !photoUri) {
      Alert.alert('Error', 'Please provide pet name and photo');
      return;
    }

    setLoading(true);

    try {
      console.log('1. Getting location...');
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Error', 'Location permission required');
        setLoading(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      console.log('2. Location retrieved:', location.coords);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      console.log('3. User authenticated:', user.id);

      const response = await fetch(photoUri);
      const arrayBuffer = await response.arrayBuffer();
      const fileName = `${user.id}/${Date.now()}.jpg`;
      console.log('4. Uploading photo...');

      const { error: uploadError } = await supabase.storage
        .from('pet-photos')
        .upload(fileName, arrayBuffer, {
          contentType: 'image/jpeg'
        });

      console.log('5. Upload error:', uploadError);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('pet-photos')
        .getPublicUrl(fileName);

      console.log('6. Public URL:', publicUrl);
      console.log('7. Inserting report...');

      const { data, error: insertError } = await supabase
        .from('missing_reports')
        .insert({
          user_id: user.id,
          pet_name: petName,
          pet_type: petType,
          breed,
          description,
          photo_url: publicUrl,
          last_seen_time: new Date().toISOString(),
        })
        .select();

      console.log('8. Insert error:', insertError);
      if (insertError) throw insertError;

      // Notify nearby users
      if (data && data[0]) {
        await notifyNearbyUsers(petName, petType, data[0].id, location);
      }

      console.log('9. Success!');
      Alert.alert('Success', 'Missing pet report created!');

      // Reset form
      setPetName('');
      setBreed('');
      setDescription('');
      setPhotoUri('');

      router.push('/(tabs)');
    } catch (error: any) {
      console.log('CAUGHT ERROR:', error);
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <Text style={styles.title}>Report Missing Pet</Text>

      <TouchableOpacity style={styles.imageButton} onPress={pickImage}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.image} />
        ) : (
          <Text style={styles.imageButtonText}>Tap to add photo</Text>
        )}
      </TouchableOpacity>

      <TextInput
        style={styles.input}
        placeholder="Pet Name"
        value={petName}
        onChangeText={setPetName}
      />

      <View style={styles.typeContainer}>
        {['dog', 'cat', 'other'].map((type) => (
          <TouchableOpacity
            key={type}
            style={[
              styles.typeButton,
              petType === type && styles.typeButtonActive
            ]}
            onPress={() => setPetType(type)}
          >
            <Text style={
              petType === type ? styles.typeButtonTextActive : styles.typeButtonText
            }>
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Breed (optional)"
        value={breed}
        onChangeText={setBreed}
      />

      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Description (color, size, distinguishing features)"
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={4}
      />

      <TouchableOpacity
        style={[styles.submitButton, loading && styles.submitButtonDisabled]}
        onPress={submitReport}
        disabled={loading}
      >
        <Text style={styles.submitButtonText}>
          {loading ? 'Submitting...' : 'Report Missing Pet'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 80,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    marginTop: 40,
  },
  imageButton: {
    height: 200,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  imageButtonText: {
    color: '#666',
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 15,
    marginBottom: 15,
    borderRadius: 8,
    fontSize: 16,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  typeContainer: {
    flexDirection: 'row',
    marginBottom: 15,
    gap: 10,
  },
  typeButton: {
    flex: 1,
    padding: 15,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    alignItems: 'center',
  },
  typeButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  typeButtonText: {
    fontSize: 16,
    color: '#333',
  },
  typeButtonTextActive: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
