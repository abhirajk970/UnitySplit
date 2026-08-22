import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  SafeAreaView,
  RefreshControl,
} from 'react-native';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export default function GroupDetailScreen({ route, navigation }) {
  const { groupId, name } = route.params;
  const { user } = useContext(AuthContext);

  const [group, setGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // New Expense Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food & Drink');
  const [addLoading, setAddLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchGroupDetails = useCallback(async () => {
    try {
      const [groupRes, expRes] = await Promise.all([
        axios.get(`/api/groups/${groupId}`),
        axios.get(`/api/groups/${groupId}/expenses`),
      ]);
      if (groupRes.data?.group) setGroup(groupRes.data.group);
      if (expRes.data?.transactions) setExpenses(expRes.data.transactions);
    } catch (err) {
      console.error('Failed to load group details:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [groupId]);

  useEffect(() => {
    fetchGroupDetails();
  }, [fetchGroupDetails]);

  const handleAddExpense = async () => {
    if (!description.trim() || !amount || isNaN(Number(amount))) {
      setError('Please enter a valid description and numerical amount.');
      return;
    }
    setError('');
    setAddLoading(true);
    try {
      const memberIds = group?.members?.map((m) => m._id || m) || [user._id];
      await axios.post(`/api/groups/${groupId}/expenses`, {
        description: description.trim(),
        amount: Number(amount),
        category,
        splitType: 'EQUAL',
        participants: memberIds,
      });

      setShowAddModal(false);
      setDescription('');
      setAmount('');
      fetchGroupDetails();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add expense');
    } finally {
      setAddLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Group Header Bar */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{group?.name || name}</Text>
        <TouchableOpacity
          style={styles.settleBtn}
          onPress={() => navigation.navigate('SettlementRoom', { groupId, groupName: group?.name || name })}
        >
          <Text style={styles.settleBtnText}>Settle</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchGroupDetails(); }} colors={[COLORS.moss]} />}
      >
        {loading ? (
          <ActivityIndicator color={COLORS.moss} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Group Banner */}
            <View style={styles.bannerCard}>
              <View style={styles.bannerEmojiBox}>
                <Text style={styles.bannerEmoji}>{group?.emoji || '🏖️'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerTitle}>{group?.name}</Text>
                <Text style={styles.bannerMembers}>
                  {group?.members?.length || 1} members • Currency: {group?.currency || 'INR'}
                </Text>
              </View>
            </View>

            {/* Quick Action Button */}
            <TouchableOpacity
              style={styles.addExpenseCard}
              onPress={() => setShowAddModal(true)}
            >
              <Text style={styles.addExpenseText}>+ Add Expense to Group</Text>
            </TouchableOpacity>

            {/* Expenses List */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Group Expenses</Text>
              <Text style={styles.sectionSub}>{expenses.length} expenses</Text>
            </View>

            {expenses.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>No expenses recorded in this group yet.</Text>
              </View>
            ) : (
              expenses.map((exp) => (
                <View key={exp._id} style={styles.expenseCard}>
                  <View style={styles.expenseIcon}>
                    <Text style={{ fontSize: 18 }}>🧾</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.expenseTitle}>{exp.description}</Text>
                    <Text style={styles.expensePayer}>
                      Paid by {exp.paidBy?.name || 'Member'} • {exp.category || 'General'}
                    </Text>
                  </View>
                  <Text style={styles.expenseAmount}>₹{exp.amount}</Text>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* Add Expense Modal */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add New Expense</Text>
            <Text style={styles.modalSub}>Split equally among all group members.</Text>

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={styles.input}
                value={description}
                onChangeText={setDescription}
                placeholder="e.g. Dinner at Beach Shack"
                placeholderTextColor={COLORS.inkSubtle}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Amount (₹)</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                placeholder="0.00"
                keyboardType="decimal-pad"
                placeholderTextColor={COLORS.inkSubtle}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Category</Text>
              <TextInput
                style={styles.input}
                value={category}
                onChangeText={setCategory}
                placeholder="Food & Drink, Travel, Rent..."
                placeholderTextColor={COLORS.inkSubtle}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => { setShowAddModal(false); setError(''); }}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={handleAddExpense}
                disabled={addLoading}
              >
                {addLoading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Add Expense</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.ink,
    flex: 1,
    textAlign: 'center',
  },
  settleBtn: {
    backgroundColor: COLORS.marigoldDim,
    borderColor: COLORS.marigoldBorder,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  settleBtnText: {
    color: COLORS.marigold,
    fontSize: 13,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
  },
  bannerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  bannerEmojiBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  bannerEmoji: {
    fontSize: 26,
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.ink,
  },
  bannerMembers: {
    fontSize: 13,
    color: COLORS.inkMuted,
    marginTop: 3,
  },
  addExpenseCard: {
    backgroundColor: COLORS.moss,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 24,
  },
  addExpenseText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.ink,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: {
    color: COLORS.inkMuted,
    fontSize: 14,
  },
  expenseCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  expenseIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  expenseTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.ink,
  },
  expensePayer: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.ink,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 13,
    color: COLORS.inkMuted,
    marginBottom: 18,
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
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  primaryBtn: {
    backgroundColor: COLORS.moss,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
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
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: COLORS.errorDim,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 13,
    fontWeight: '600',
  },
});
