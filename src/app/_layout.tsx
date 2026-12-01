import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ProveedorLimite } from '@/hooks/useLimite';

export default function Layout() {
  return (
    <ProveedorLimite>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTitle: 'Voltea',
          headerBackTitle: 'Volver',
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Voltea' }} />
        <Stack.Screen name="pro" options={{ title: 'Voltea Pro' }} />
      </Stack>
    </ProveedorLimite>
  );
}
