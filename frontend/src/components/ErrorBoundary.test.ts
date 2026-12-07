import { describe, expect, it } from 'vitest';
import { CLEARABLE_STUDENTOS_STORAGE_KEYS } from './ErrorBoundary';
import {
  PRE_RESET_BACKUP_KEY,
  RECOVERY_IMPORT_KEY,
  SUBJECTS_CORRUPT_BACKUP_KEY,
} from '../utils/studentState';

describe('ErrorBoundary clearable storage keys', () => {
  it('contains no undefined values and preserves all backup/recovery keys', () => {
    expect(CLEARABLE_STUDENTOS_STORAGE_KEYS.length).toBeGreaterThan(0);
    for (const key of CLEARABLE_STUDENTOS_STORAGE_KEYS) {
      expect(typeof key).toBe('string');
      expect(key.length).toBeGreaterThan(0);
    }

    expect(CLEARABLE_STUDENTOS_STORAGE_KEYS).not.toContain(SUBJECTS_CORRUPT_BACKUP_KEY);
    expect(CLEARABLE_STUDENTOS_STORAGE_KEYS).not.toContain(RECOVERY_IMPORT_KEY);
    expect(CLEARABLE_STUDENTOS_STORAGE_KEYS).not.toContain(PRE_RESET_BACKUP_KEY);
  });
});
