import { Session } from '@supabase/supabase-js';
import { Stack, router, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { registerForPushNotificationsAsync } from '../lib/notifications';
import * as Location from 'expo-location';

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const segments = useSegments();

  async function updateUserLocationAndToken(userId: string) {
    // Get push token
    const token = await registerForPushNotificationsAsync();
    
    // Get current location
    const { status } = await Location.requestForegroundPermissionsAsync();
    let location = null;
    
    if (status === 'granted') {
      const loc = await Location.getCurrentPositionAsync({});
      location = `SRID=4326;POINT(${loc.coords.longitude} ${loc.coords.latitude})`;
    }

    // Update user with push token and location
    await supabase
      .from('users')
      .update({ 
        push_token: token,
        location: location,
      })
      .eq('id', userId);
  }

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
      
      if (session?.user) {
        updateUserLocationAndToken(session.user.id);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      
      if (session?.user) {
        updateUserLocationAndToken(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inTabsGroup = segments[0] === '(tabs)';
    const inPetGroup = segments[0] === 'pet';

    if (!session && !inAuthGroup && !inPetGroup) {
      router.replace('/(auth)/sign-in');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [session, loading, segments]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
