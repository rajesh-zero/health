import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest } from '../api/client';
import type { Planner, PlannerTemplate } from '../types/healthy';
import { useAuth } from './AuthContext';

const ACTIVE_PLANNER_KEY = 'healthy_active_planner_id';

interface PlannerContextValue {
  planners: Planner[];
  templates: PlannerTemplate[];
  activePlanner: Planner | null;
  loadingPlanners: boolean;
  setActivePlannerId: (id: number) => void;
  refreshPlanners: (preferredId?: number) => Promise<Planner[]>;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

export function PlannerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [planners, setPlanners] = useState<Planner[]>([]);
  const [templates, setTemplates] = useState<PlannerTemplate[]>([]);
  const [activePlannerId, setActivePlannerIdState] = useState<number | null>(() => {
    const raw = localStorage.getItem(ACTIVE_PLANNER_KEY);
    return raw ? Number(raw) : null;
  });
  const [loadingPlanners, setLoadingPlanners] = useState(false);

  const setActivePlannerId = useCallback((id: number) => {
    setActivePlannerIdState(id);
    localStorage.setItem(ACTIVE_PLANNER_KEY, String(id));
  }, []);

  const refreshPlanners = useCallback(
    async (preferredId?: number) => {
      if (!user) {
        setPlanners([]);
        return [];
      }
      setLoadingPlanners(true);
      try {
        const data = await apiRequest<{ planners: Planner[] }>('/api/planners');
        setPlanners(data.planners);
        const targetId = preferredId ?? activePlannerId;
        const stillExists = data.planners.some((p) => p.id === targetId);
        if (stillExists && targetId) {
          setActivePlannerId(targetId);
        } else if (data.planners.length > 0) {
          const def = data.planners.find((p) => p.is_default) || data.planners[0];
          setActivePlannerId(def.id);
        } else {
          setActivePlannerIdState(null);
          localStorage.removeItem(ACTIVE_PLANNER_KEY);
        }
        return data.planners;
      } finally {
        setLoadingPlanners(false);
      }
    },
    [user, activePlannerId, setActivePlannerId]
  );

  useEffect(() => {
    if (!user) {
      setPlanners([]);
      setTemplates([]);
      return;
    }
    refreshPlanners().catch(() => {});
    apiRequest<{ templates: PlannerTemplate[] }>('/api/planners/templates')
      .then((res) => setTemplates(res.templates))
      .catch(() => {});
  }, [user?.id]);

  const activePlanner = planners.find((p) => p.id === activePlannerId) || planners[0] || null;

  return (
    <PlannerContext.Provider
      value={{ planners, templates, activePlanner, loadingPlanners, setActivePlannerId, refreshPlanners }}
    >
      {children}
    </PlannerContext.Provider>
  );
}

export function usePlanners() {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error('usePlanners must be used within PlannerProvider');
  return ctx;
}
