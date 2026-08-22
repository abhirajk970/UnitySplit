import { useState, useEffect, useContext, useCallback } from 'react';
import { AuthContext } from '../context/AuthContext';
import { WorkspaceRail, MobileBottomNav } from './WorkspaceRail';
import SettingsModal from './SettingsModal';
import axios from 'axios';

/**
 * AppShell — wraps every authenticated page.
 * Renders WorkspaceRail on desktop, MobileBottomNav on mobile, and SettingsModal.
 */
const AppShell = ({ children, onCreateGroup }) => {
  const { user } = useContext(AuthContext);
  const [groups, setGroups] = useState([]);
  const [showSettings, setShowSettings] = useState(false);

  const fetchGroups = useCallback(async () => {
    try {
      const res = await axios.get('/api/groups');
      setGroups(res.data.groups || []);
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    if (user) {
      fetchGroups();
    }
  }, [user, fetchGroups]);

  return (
    <div className="app-shell">
      <WorkspaceRail
        groups={groups}
        onCreateGroup={onCreateGroup}
        onOpenSettings={() => setShowSettings(true)}
      />
      <div className="main-canvas">
        {children}
      </div>
      <MobileBottomNav
        onAdd={onCreateGroup}
      />

      {showSettings && (
        <SettingsModal onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
};

export default AppShell;
