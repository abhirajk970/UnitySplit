import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  SafeAreaView,
  RefreshControl,
} from 'react-native';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export default function FriendsScreen() {
  const { user } = useContext(AuthContext);
  const [friends, setFriends] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('friends'); // 'friends' | 'find'

  const fetchFriends = useCallback(async () => {
    try {
      const res = await axios.get('/api/friends');
      if (res.data?.friends) {
        setFriends(res.data.friends);
      }
    } catch (err) {
      console.error('Failed to fetch friends:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchFriends();
  }, [fetchFriends]);

  const handleSearch = async (text) => {
    setSearchQuery(text);
    if (!text.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await axios.get(`/api/auth/users?scope=all&search=${encodeURIComponent(text.trim())}`);
      if (res.data?.users) {
        setSearchResults(res.data.users);
      }
    } catch (err) {
      console.error('Search failed:', err.message);
    } finally {
      setSearching(false);
    }
  };

  const handleAddFriend = async (friendId) => {
    try {
      await axios.post('/api/friends/request', { recipientId: friendId });
      handleSearch(searchQuery);
    } catch (err) {
      console.error('Failed to send friend request:', err.message);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Friends</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'friends' && styles.tabBtnActive]}
          onPress={() => setTab('friends')}
        >
          <Text style={[styles.tabBtnText, tab === 'friends' && styles.tabBtnTextActive]}>
            My Friends ({friends.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'find' && styles.tabBtnActive]}
          onPress={() => setTab('find')}
        >
          <Text style={[styles.tabBtnText, tab === 'find' && styles.tabBtnTextActive]}>
            Find People
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchFriends(); }} colors={[COLORS.moss]} />}
      >
        {tab === 'friends' ? (
          loading ? (
            <ActivityIndicator color={COLORS.moss} style={{ marginTop: 40 }} />
          ) : friends.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No friends added yet</Text>
              <Text style={styles.emptySub}>Search for people to split expenses directly or form groups.</Text>
              <TouchableOpacity style={styles.primaryBtn} onPress={() => setTab('find')}>
                <Text style={styles.primaryBtnText}>Find People</Text>
              </TouchableOpacity>
            </View>
          ) : (
            friends.map((friend) => (
              <View key={friend._id} style={styles.friendCard}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{(friend.name || 'F').charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.friendName}>{friend.name}</Text>
                  <Text style={styles.friendEmail}>{friend.email}</Text>
                </View>
              </View>
            ))
          )
        ) : (
          /* Find People Tab */
          <View>
            <View style={styles.searchBox}>
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={handleSearch}
                placeholder="Search by name or email..."
                placeholderTextColor={COLORS.inkSubtle}
              />
            </View>

            {searching ? (
              <ActivityIndicator color={COLORS.moss} style={{ marginTop: 20 }} />
            ) : searchResults.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptySub}>
                  {searchQuery.trim() ? 'No users found matching query.' : 'Type a name or email address above to search.'}
                </Text>
              </View>
            ) : (
              searchResults.map((userItem) => (
                <View key={userItem._id} style={styles.friendCard}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>{(userItem.name || 'U').charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.friendName}>{userItem.name}</Text>
                    <Text style={styles.friendEmail}>{userItem.email}</Text>
                  </View>
                  {userItem.friendshipStatus === 'ACCEPTED' ? (
                    <Text style={styles.statusBadge}>Friends</Text>
                  ) : userItem.friendshipStatus === 'PENDING' ? (
                    <Text style={styles.statusBadgePending}>Pending</Text>
                  ) : (
                    <TouchableOpacity
                      style={styles.addFriendBtn}
                      onPress={() => handleAddFriend(userItem._id)}
                    >
                      <Text style={styles.addFriendBtnText}>+ Add</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </View>
        )}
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
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: COLORS.moss,
  },
  tabBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  tabBtnTextActive: {
    color: COLORS.moss,
  },
  scrollContent: {
    padding: 20,
  },
  searchBox: {
    marginBottom: 16,
  },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.ink,
  },
  friendCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.moss,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 16,
  },
  friendName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.ink,
  },
  friendEmail: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  addFriendBtn: {
    backgroundColor: COLORS.mossDim,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addFriendBtnText: {
    color: COLORS.moss,
    fontSize: 13,
    fontWeight: '700',
  },
  statusBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.moss,
    backgroundColor: COLORS.mossDim,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgePending: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.marigold,
    backgroundColor: COLORS.marigoldDim,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.inkMuted,
    textAlign: 'center',
    marginBottom: 16,
  },
  primaryBtn: {
    backgroundColor: COLORS.moss,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
});
