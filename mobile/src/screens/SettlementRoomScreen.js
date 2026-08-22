import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  Alert,
} from 'react-native';
import axios from 'axios';
import { COLORS } from '../theme/colors';

export default function SettlementRoomScreen({ route, navigation }) {
  const { groupId, groupName } = route.params;
  const [settlementPlan, setSettlementPlan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [settling, setSettling] = useState(false);

  const fetchSettlementPlan = useCallback(async () => {
    try {
      const res = await axios.get(`/api/groups/${groupId}/settle`);
      if (res.data?.settlement) {
        setSettlementPlan(res.data.settlement);
      }
    } catch (err) {
      console.error('Failed to load settlement plan:', err.message);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    fetchSettlementPlan();
  }, [fetchSettlementPlan]);

  const handleMarkSettled = async (item) => {
    setSettling(true);
    try {
      await axios.post('/api/settlements', {
        groupId,
        toUserId: item.to._id || item.to,
        amount: item.amount,
        note: 'Settled via mobile app',
      });
      Alert.alert('Settlement Recorded', `Transferred ₹${item.amount} to ${item.to.name || 'member'}.`);
      fetchSettlementPlan();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to record settlement.');
    } finally {
      setSettling(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>Settle Up - {groupName}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.infoBanner}>
          <Text style={styles.infoEmoji}>💡</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.infoTitle}>Minimal Cash-Flow Solver</Text>
            <Text style={styles.infoText}>
              UnitySplit calculates optimal debt transfers to get everyone back to zero with minimum transactions.
            </Text>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.moss} style={{ marginTop: 40 }} />
        ) : settlementPlan.length === 0 ? (
          <View style={styles.settledCard}>
            <Text style={styles.settledEmoji}>🎉</Text>
            <Text style={styles.settledTitle}>All Settled Up!</Text>
            <Text style={styles.settledText}>Nobody in this group owes anything.</Text>
          </View>
        ) : (
          settlementPlan.map((item, index) => (
            <View key={index} style={styles.transferCard}>
              <View style={styles.transferRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fromText}>{item.from?.name || 'Member'}</Text>
                  <Text style={styles.owesText}>owes</Text>
                  <Text style={styles.toText}>{item.to?.name || 'Member'}</Text>
                </View>
                <Text style={styles.amountText}>₹{item.amount}</Text>
              </View>

              <TouchableOpacity
                style={styles.settleActionBtn}
                onPress={() => handleMarkSettled(item)}
                disabled={settling}
              >
                <Text style={styles.settleActionBtnText}>Mark as Settled</Text>
              </TouchableOpacity>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    paddingVertical: 4,
    paddingRight: 8,
  },
  backBtnText: {
    fontSize: 16,
    color: COLORS.moss,
    fontWeight: '700',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
    flex: 1,
    textAlign: 'center',
  },
  scrollContent: {
    padding: 20,
  },
  infoBanner: {
    backgroundColor: COLORS.marigoldDim,
    borderColor: COLORS.marigoldBorder,
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    marginBottom: 20,
  },
  infoEmoji: {
    fontSize: 22,
    marginRight: 12,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.marigold,
    marginBottom: 2,
  },
  infoText: {
    fontSize: 12,
    color: COLORS.inkMuted,
    lineHeight: 16,
  },
  settledCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 20,
  },
  settledEmoji: {
    fontSize: 40,
    marginBottom: 12,
  },
  settledTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.moss,
    marginBottom: 4,
  },
  settledText: {
    fontSize: 14,
    color: COLORS.inkMuted,
  },
  transferCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  transferRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  fromText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
  },
  owesText: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginVertical: 2,
  },
  toText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.moss,
  },
  amountText: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.ink,
  },
  settleActionBtn: {
    backgroundColor: COLORS.moss,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  settleActionBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
});
