import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
    Alert,
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { supabase } from '../../lib/supabase';

export default function ReportSightingScreen() {
    const { id, petName } = useLocalSearchParams();
    const [notes, setNotes] = useState('');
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

    async function submitSighting() {
        setLoading(true);

        try {
            // Get current location
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Error', 'Location permission required');
                setLoading(false);
                return;
            }

            const location = await Location.getCurrentPositionAsync({});

            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('Not authenticated');

            let photoUrl = null;

            // Upload photo if provided
            if (photoUri) {
                const response = await fetch(photoUri);
                const arrayBuffer = await response.arrayBuffer();
                const fileName = `sightings/${user.id}/${Date.now()}.jpg`;

                const { error: uploadError } = await supabase.storage
                    .from('pet-photos')
                    .upload(fileName, arrayBuffer, {
                        contentType: 'image/jpeg',
                    });

                if (uploadError) throw uploadError;

                const { data: { publicUrl } } = supabase.storage
                    .from('pet-photos')
                    .getPublicUrl(fileName);

                photoUrl = publicUrl;
            }

            // Create sighting report
            const { error: insertError } = await supabase
                .from('sightings')
                .insert({
                    report_id: id,
                    user_id: user.id,
                    location: `SRID=4326;POINT(${location.coords.longitude} ${location.coords.latitude})`,
                    photo_url: photoUrl,
                    time_seen: new Date().toISOString(),
                    notes,
                });

            if (insertError) throw insertError;

            Alert.alert('Success', 'Sighting reported! Owner will be notified.');
            router.back();
        } catch (error: any) {
            Alert.alert('Error', error.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <ScrollView style={styles.container}>
            <Stack.Screen options={{ title: `Report Sighting: ${petName}` }} />

            <Text style={styles.title}>Where did you see {petName}?</Text>
            <Text style={styles.subtitle}>
                Your current location will be used automatically
            </Text>

            <TouchableOpacity style={styles.imageButton} onPress={pickImage}>
                {photoUri ? (
                    <Image source={{ uri: photoUri }} style={styles.image} />
                ) : (
                    <View style={styles.imagePlaceholder}>
                        <Text style={styles.imageButtonText}>Add Photo (Optional)</Text>
                        <Text style={styles.imageSubtext}>
                            A photo helps confirm the sighting
                        </Text>
                    </View>
                )}
            </TouchableOpacity>

            <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Notes (e.g., 'Heading north on Main St', 'In backyard on Oak Ave')"
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={4}
            />

            <TouchableOpacity
                style={[styles.submitButton, loading && styles.submitButtonDisabled]}
                onPress={submitSighting}
                disabled={loading}
            >
                <Text style={styles.submitButtonText}>
                    {loading ? 'Submitting...' : 'Report Sighting'}
                </Text>
            </TouchableOpacity>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        backgroundColor: '#fff',
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        marginTop: 20,
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 14,
        color: '#666',
        marginBottom: 20,
    },
    imageButton: {
        height: 200,
        backgroundColor: '#f0f0f0',
        borderRadius: 8,
        overflow: 'hidden',
        marginBottom: 20,
    },
    imagePlaceholder: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    imageButtonText: {
        fontSize: 16,
        color: '#666',
        marginBottom: 4,
    },
    imageSubtext: {
        fontSize: 12,
        color: '#999',
    },
    image: {
        width: '100%',
        height: '100%',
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
        height: 120,
        textAlignVertical: 'top',
    },
    submitButton: {
        backgroundColor: '#34C759',
        padding: 18,
        borderRadius: 8,
        marginTop: 10,
        marginBottom: 40,
    },
    submitButtonDisabled: {
        opacity: 0.5,
    },
    submitButtonText: {
        color: '#fff',
        textAlign: 'center',
        fontSize: 18,
        fontWeight: 'bold',
    },
});

