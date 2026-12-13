import { describe, expect, it } from 'vitest';
import { parseDecimalInput } from './decimal';

describe('parseDecimalInput', () => {
  it.each([
    ['22,5', 22.5],
    [' 22.5 ', 22.5],
    ['40', 40],
    ['0', 0],
    ['7,25', 7.25],
  ])('reads %j as %f', (text, value) => {
    expect(parseDecimalInput(text)).toBe(value);
  });

  it.each(['', '   ', 'abc', '1.234,5', '2,5,1', '-5', ',5', '5,'])('rejects %j', (text) => {
    expect(parseDecimalInput(text)).toBeNull();
  });
});
