import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export default function DashboardScreen({ navigation }) {
  const { user } = useContext(AuthContext);
  const [groups, setGroups] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    try {
      const [groupsRes, txRes] = await Promise.all([
        axios.get('/api/groups'),
        axios.get('/api/transactions?limit=5'),
      ]);

      if (groupsRes.data?.groups) {
        setGroups(groupsRes.data.groups);
      }
      if (txRes.data?.transactions) {
        setRecentTransactions(txRes.data.transactions);
      }
    } catch (err) {
      console.error('Failed to load dashboard:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.moss]} />}
      >
        {/* Welcome Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {user?.name || 'Friend'}</Text>            <Text style={styles.subgreeting}>Here is your shared expense summary</Text>
          </View>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{(user?.name || 'U').charAt(0).toUpperCase()}</Text>
          </View>
        </View>

        {/* Quick Stats Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Active Groups</Text>
            <Text style={styles.summaryValue}>{groups.length}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Currency</Text>
            <Text style={styles.summaryValue}>{user?.currencyPreference || 'INR'}</Text>
          </View>
        </View>

        {/* Groups Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your Groups</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Groups')}>
            <Text style={styles.seeAllText}>See all ({groups.length})</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.moss} style={{ marginVertical: 20 }} />
        ) : groups.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No active groups yet.</Text>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => navigation.navigate('Groups')}
            >
              <Text style={styles.actionBtnText}>+ Create a Group</Text>
            </TouchableOpacity>
          </View>
        ) : (
          groups.slice(0, 3).map((group) => (
            <TouchableOpacity
              key={group._id}
              style={styles.groupCard}
              onPress={() => navigation.navigate('GroupDetail', { groupId: group._id, name: group.name })}
            >
              <View style={styles.groupEmojiBox}>
                <Text style={styles.groupEmoji}>{group.emoji || '👥'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.groupName}>{group.name}</Text>
                <Text style={styles.groupSub}>
                  {group.members?.length || 0} members • {group.currency || 'INR'}
                </Text>
              </View>
              <Text style={styles.arrowText}>›</Text>
            </TouchableOpacity>
          ))
        )}

        {/* Recent Activity Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
        </View>

        {recentTransactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No recent transactions.</Text>
          </View>
        ) : (
          recentTransactions.map((tx) => (
            <View key={tx._id} style={styles.txCard}>
              <View style={styles.txIcon}>
                <Text style={{ fontSize: 16 }}>🧾</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.txTitle}>{tx.description}</Text>
                <Text style={styles.txDate}>{new Date(tx.createdAt).toLocaleDateString()}</Text>
              </View>
              <Text style={styles.txAmount}>₹{tx.amount}</Text>
            </View>
          ))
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
  scrollContent: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.ink,
  },
  subgreeting: {
    fontSize: 13,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.moss,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 18,
  },
  summaryCard: {
    backgroundColor: COLORS.moss,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 24,
  },
  summaryCol: {
    alignItems: 'center',
  },
  summaryLabel: {
    color: COLORS.mossBorder,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  summaryValue: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
  },
  summaryDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.ink,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.moss,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  emptyText: {
    color: COLORS.inkMuted,
    fontSize: 14,
  },
  actionBtn: {
    marginTop: 12,
    backgroundColor: COLORS.mossDim,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionBtnText: {
    color: COLORS.moss,
    fontSize: 13,
    fontWeight: '700',
  },
  groupCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  groupEmojiBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  groupEmoji: {
    fontSize: 20,
  },
  groupName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.ink,
  },
  groupSub: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  arrowText: {
    fontSize: 22,
    color: COLORS.inkSubtle,
    fontWeight: '300',
  },
  txCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.ink,
  },
  txDate: {
    fontSize: 11,
    color: COLORS.inkSubtle,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
  },
});
