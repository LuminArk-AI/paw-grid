import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { supabase } from '../../lib/supabase';

interface PetReport {
  id: string;
  pet_name: string;
  pet_type: string;
  breed: string;
  description: string;
  photo_url: string;
  last_seen_time: string;
  created_at: string;
  user_id: string;
}

interface User {
  name: string;
  phone: string;
}

export default function PetDetailScreen() {
  const { id } = useLocalSearchParams();
  const [report, setReport] = useState<PetReport | null>(null);
  const [owner, setOwner] = useState<User | null>(null);
  const [sightings, setSightings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadPetDetails() {
    const { data: reportData, error: reportError } = await supabase
      .from('missing_reports')
      .select('*')
      .eq('id', id)
      .single();

    if (!reportError && reportData) {
      setReport(reportData);

      // Load owner info
      const { data: userData } = await supabase
        .from('users')
        .select('name, phone')
        .eq('id', reportData.user_id)
        .single();

      if (userData) {
        setOwner(userData);
      }

      // Load sightings
      const { data: sightingsData } = await supabase
        .from('sightings')
        .select('*')
        .eq('report_id', id)
        .order('time_seen', { ascending: false });

      if (sightingsData) {
        setSightings(sightingsData);
      }
    }

    setLoading(false);
  }

  useEffect(() => {
    loadPetDetails();
  }, [id]);

  function handleContact() {
    if (!owner?.phone) {
      Alert.alert('No Contact', 'Owner has not provided phone number');
      return;
    }

    Alert.alert(
      'Contact Owner',
      `Call ${owner.phone}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Call', onPress: () => Linking.openURL(`tel:${owner.phone}`) },
        { text: 'Text', onPress: () => Linking.openURL(`sms:${owner.phone}`) },
      ]
    );
  }

  async function markAsFound() {
    const { data: { user } } = await supabase.auth.getUser();

    if (user?.id !== report?.user_id) {
      Alert.alert('Error', 'Only the owner can mark this pet as found');
      return;
    }

    Alert.alert(
      'Mark as Found?',
      'This will remove the alert and notify everyone who helped search.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Found!',
          onPress: async () => {
            const { error } = await supabase
              .from('missing_reports')
              .update({ status: 'found' })
              .eq('id', id);

            if (!error) {
              Alert.alert('Success', 'Great news! Glad your pet is home safe.');
              // Could navigate back or show success screen
            }
          }
        },
      ]
    );
  }

  if (loading || !report) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Loading...' }} />
        <Text style={styles.loading}>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Stack.Screen options={{ title: report.pet_name }} />

      <Image source={{ uri: report.photo_url }} style={styles.image} />

      <View style={styles.content}>
        <Text style={styles.name}>{report.pet_name}</Text>
        <Text style={styles.type}>
          {report.pet_type.charAt(0).toUpperCase() + report.pet_type.slice(1)}
          {report.breed ? ` • ${report.breed}` : ''}
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.description}>{report.description}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Last Seen</Text>
          <Text style={styles.time}>
            {new Date(report.last_seen_time).toLocaleString()}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Owner</Text>
          <Text style={styles.ownerName}>{owner?.name || 'Anonymous'}</Text>
        </View>

        {sightings.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Recent Sightings ({sightings.length})
            </Text>
            {sightings.map((sighting) => (
              <View key={sighting.id} style={styles.sighting}>
                {sighting.photo_url && (
                  <Image
                    source={{ uri: sighting.photo_url }}
                    style={styles.sightingImage}
                  />
                )}
                <Text style={styles.sightingTime}>
                  {new Date(sighting.time_seen).toLocaleString()}
                </Text>
                {sighting.notes && (
                  <Text style={styles.sightingNotes}>{sighting.notes}</Text>
                )}
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity
          style={styles.contactButton}
          onPress={handleContact}
        >
          <Text style={styles.contactButtonText}>Contact Owner</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.sightingButton}
          onPress={() => router.push(`/pet/report-sighting?id=${id}&petName=${report.pet_name}`)}
        >
          <Text style={styles.sightingButtonText}>I Saw This Pet</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.foundButton}
          onPress={markAsFound}
        >
          <Text style={styles.foundButtonText}>Mark as Found</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loading: {
    textAlign: 'center',
    marginTop: 100,
    fontSize: 16,
  },
  image: {
    width: '100%',
    height: 300,
  },
  content: {
    padding: 20,
  },
  name: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  type: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
  },
  time: {
    fontSize: 16,
  },
  ownerName: {
    fontSize: 16,
  },
  contactButton: {
    backgroundColor: '#007AFF',
    padding: 18,
    borderRadius: 8,
    marginTop: 10,
  },
  contactButtonText: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
  },
  sightingButton: {
    backgroundColor: '#34C759',
    padding: 18,
    borderRadius: 8,
    marginTop: 10,
  },
  sightingButtonText: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
  },
  foundButton: {
    backgroundColor: '#FF9500',
    padding: 18,
    borderRadius: 8,
    marginTop: 10,
    marginBottom: 40,
  },
  foundButtonText: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
  },
  sighting: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  sightingImage: {
    width: '100%',
    height: 150,
    borderRadius: 8,
    marginBottom: 8,
  },
  sightingTime: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  sightingNotes: {
    fontSize: 14,
    color: '#666',
  },
});