import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AgentFileActionsContext = createContext(null);

// Carries the selected agent from Home to the headers, which show its name.
export function AgentFileProvider({ children }) {
  const [fileSession, setFileSession] = useState(null);

  /** Called from Home with { activeTab, selectedAgentId, setSelectedAgentId }. Pass null on unmount. */
  const syncFileSession = useCallback((next) => {
    setFileSession(next);
  }, []);

  const value = useMemo(() => ({ syncFileSession, fileSession }), [syncFileSession, fileSession]);

  return (
    <AgentFileActionsContext.Provider value={value}>
      {children}
    </AgentFileActionsContext.Provider>
  );
}

export function useAgentFileActions() {
  const ctx = useContext(AgentFileActionsContext);
  if (!ctx) {
    throw new Error('useAgentFileActions must be used within AgentFileProvider');
  }
  return ctx;
}
