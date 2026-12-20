import { describe, expect, it } from 'vitest';
import { VERSION } from '../src/index';

describe('shared smoke', () => {
  it('exports a VERSION string', () => {
    expect(typeof VERSION).toBe('string');
    expect(VERSION.length).toBeGreaterThan(0);
  });
});
