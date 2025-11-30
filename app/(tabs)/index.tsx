import { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  FlatList, 
  Image, 
  StyleSheet, 
  TouchableOpacity,
  RefreshControl 
} from 'react-native';
import { supabase } from '../../lib/supabase';
import { router } from 'expo-router';

interface MissingReport {
  id: string;
  pet_name: string;
  pet_type: string;
  breed: string;
  description: string;
  photo_url: string;
  created_at: string;
}

export default function HomeScreen() {
  const [reports, setReports] = useState<MissingReport[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadReports() {
    setLoading(true);
    const { data, error } = await supabase
      .from('missing_reports')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setReports(data);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadReports();
  }, []);

  function renderReport({ item }: { item: MissingReport }) {
    return (
      <TouchableOpacity 
        style={styles.card}
        onPress={() => router.push(`/pet/${item.id}`)}
      >
        <Image source={{ uri: item.photo_url }} style={styles.image} />
        <View style={styles.info}>
          <Text style={styles.petName}>{item.pet_name}</Text>
          <Text style={styles.petType}>
            {item.pet_type.charAt(0).toUpperCase() + item.pet_type.slice(1)}
            {item.breed ? ` • ${item.breed}` : ''}
          </Text>
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
          <Text style={styles.time}>
            {new Date(item.created_at).toLocaleDateString()}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Active Missing Pets</Text>
      <FlatList
        data={reports}
        renderItem={renderReport}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadReports} />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>No missing pets reported nearby</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#fff',
  },
  card: {
    backgroundColor: '#fff',
    marginHorizontal: 15,
    marginVertical: 8,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  image: {
    width: '100%',
    height: 200,
  },
  info: {
    padding: 15,
  },
  petName: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  petType: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
  },
  time: {
    fontSize: 12,
    color: '#999',
  },
  empty: {
    textAlign: 'center',
    marginTop: 50,
    fontSize: 16,
    color: '#666',
  },
});
