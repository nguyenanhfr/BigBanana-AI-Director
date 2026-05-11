export const USER_PREFERENCES_STORAGE_KEY = 'xima:user-preferences:v1';
export const USER_PREFERENCES_CHANGED_EVENT = 'xima:user-preferences-changed';

export interface UserPreferences {
  showGenerationAuditHints: boolean;
}

const DEFAULT_USER_PREFERENCES: UserPreferences = {
  showGenerationAuditHints: true,
};

const getBrowserStorage = (): Storage | undefined => {
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  if (typeof localStorage !== 'undefined') return localStorage;
  return undefined;
};

const readPreferences = (storage: Storage | undefined = getBrowserStorage()): UserPreferences => {
  if (!storage) return DEFAULT_USER_PREFERENCES;

  try {
    const raw = storage.getItem(USER_PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_USER_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_USER_PREFERENCES,
      ...(typeof parsed.showGenerationAuditHints === 'boolean'
        ? { showGenerationAuditHints: parsed.showGenerationAuditHints }
        : {}),
    };
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
};

const writePreferences = (
  preferences: UserPreferences,
  storage: Storage | undefined = getBrowserStorage()
): void => {
  if (!storage) return;
  storage.setItem(USER_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
};

export const getShowGenerationAuditHints = (
  storage: Storage | undefined = getBrowserStorage()
): boolean => readPreferences(storage).showGenerationAuditHints;

export const setShowGenerationAuditHints = (
  showGenerationAuditHints: boolean,
  storage: Storage | undefined = getBrowserStorage()
): void => {
  writePreferences(
    {
      ...readPreferences(storage),
      showGenerationAuditHints,
    },
    storage
  );

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(USER_PREFERENCES_CHANGED_EVENT, {
      detail: { showGenerationAuditHints },
    }));
  }
};

export const subscribeToUserPreferences = (
  listener: (preferences: UserPreferences) => void
): (() => void) => {
  if (typeof window === 'undefined') return () => {};

  const handleChange = () => listener(readPreferences());
  window.addEventListener(USER_PREFERENCES_CHANGED_EVENT, handleChange);
  window.addEventListener('storage', handleChange);
  return () => {
    window.removeEventListener(USER_PREFERENCES_CHANGED_EVENT, handleChange);
    window.removeEventListener('storage', handleChange);
  };
};
