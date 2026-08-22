import React, { useState, useContext } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  SafeAreaView,
  Alert,
} from 'react-native';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export default function ProfileScreen() {
  const { user, updateUser, logout, apiUrl, updateApiUrl } = useContext(AuthContext);

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [currency, setCurrency] = useState(user?.currencyPreference || 'INR');
  const [loading, setLoading] = useState(false);
  const [serverUrl, setServerUrl] = useState(apiUrl);

  const handleUpdateProfile = async () => {
    setLoading(true);
    try {
      const res = await axios.put('/api/auth/me', {
        name,
        bio,
        currencyPreference: currency,
      });
      if (res.data) {
        updateUser(res.data);
        Alert.alert('Success', 'Profile updated successfully.');
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveServerUrl = () => {
    updateApiUrl(serverUrl.trim());
    Alert.alert('Server URL Updated', `API endpoint set to: ${serverUrl.trim()}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile & Preferences</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* User Card */}
        <View style={styles.profileHeaderCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{(user?.name || 'U').charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.userName}>{user?.name}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          {user?.isDemo && (
            <View style={styles.demoBadge}>
              <Text style={styles.demoBadgeText}>Demo Workspace Account</Text>
            </View>
          )}
        </View>

        {/* Edit Form */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Account Settings</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Your Name"
              placeholderTextColor={COLORS.inkSubtle}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Bio / Status</Text>
            <TextInput
              style={styles.input}
              value={bio}
              onChangeText={setBio}
              placeholder="e.g. Always splitting expenses fairly!"
              placeholderTextColor={COLORS.inkSubtle}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Preferred Currency</Text>
            <View style={styles.currencyRow}>
              {['INR', 'USD', 'EUR', 'GBP'].map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[styles.currencyPill, currency === c && styles.currencyPillActive]}
                  onPress={() => setCurrency(c)}
                >
                  <Text style={[styles.currencyPillText, currency === c && styles.currencyPillTextActive]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleUpdateProfile} disabled={loading}>
            {loading ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.primaryBtnText}>Save Profile</Text>}
          </TouchableOpacity>
        </View>

        {/* Server Endpoint Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>API Server Endpoint</Text>
          <Text style={styles.cardSub}>Set server IP for physical device or emulator testing.</Text>

          <View style={styles.inputGroup}>
            <TextInput
              style={styles.input}
              value={serverUrl}
              onChangeText={setServerUrl}
              placeholder="http://10.0.2.2:5000"
              placeholderTextColor={COLORS.inkSubtle}
              autoCapitalize="none"
            />
          </View>

          <TouchableOpacity style={styles.secondaryBtn} onPress={handleSaveServerUrl}>
            <Text style={styles.secondaryBtnText}>Update Server URL</Text>
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.ink,
  },
  scrollContent: {
    padding: 20,
  },
  profileHeaderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.moss,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 26,
  },
  userName: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.ink,
  },
  userEmail: {
    fontSize: 13,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  demoBadge: {
    marginTop: 10,
    backgroundColor: COLORS.marigoldDim,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  demoBadgeText: {
    color: COLORS.marigold,
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.ink,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.ink,
  },
  currencyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  currencyPill: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  currencyPillActive: {
    backgroundColor: COLORS.moss,
    borderColor: COLORS.moss,
  },
  currencyPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.ink,
  },
  currencyPillTextActive: {
    color: COLORS.white,
  },
  primaryBtn: {
    backgroundColor: COLORS.moss,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  logoutBtn: {
    backgroundColor: COLORS.clayDim,
    borderWidth: 1,
    borderColor: COLORS.clay,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  logoutBtnText: {
    color: COLORS.clay,
    fontSize: 15,
    fontWeight: '700',
  },
});
