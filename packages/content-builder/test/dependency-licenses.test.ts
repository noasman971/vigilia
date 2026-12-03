// Lecture des expressions de licence SPDX déclarées sur npm.
import { describe, expect, test } from 'vitest';
import { isAcceptedLicenseExpression } from '../src/dependency-licenses.ts';

describe('isAcceptedLicenseExpression', () => {
  test.each(['MIT', 'Apache-2.0', 'MPL-2.0', '0BSD', '(MIT OR CC0-1.0)', 'BlueOak-1.0.0', 'Python-2.0'])(
    'licence permissive admise : %s',
    (expression) => {
      expect(isAcceptedLicenseExpression(expression)).toBe(true);
    },
  );

  test.each(['GPL-2.0', 'GPL-3.0-only', 'AGPL-3.0-or-later', 'LGPL-2.1', 'GPL-2.0+', 'gpl-3.0'])(
    'licence copyleft seule refusée : %s',
    (expression) => {
      expect(isAcceptedLicenseExpression(expression)).toBe(false);
    },
  );

  test('une option permissive suffit, AND passe avant OR', () => {
    expect(isAcceptedLicenseExpression('(BSD-3-Clause OR GPL-2.0)')).toBe(true);
    expect(isAcceptedLicenseExpression('MIT AND (GPL-2.0 OR BSD-2-Clause)')).toBe(true);
    expect(isAcceptedLicenseExpression('(MIT OR GPL-2.0) AND LGPL-3.0')).toBe(false);
    expect(isAcceptedLicenseExpression('MIT OR GPL-2.0 AND LGPL-3.0')).toBe(true);
    expect(isAcceptedLicenseExpression('GPL-2.0 WITH Classpath-exception-2.0')).toBe(false);
  });

  test.each(['', 'SEE LICENSE IN LICENSE.txt', '(MIT', 'MIT OR', 'MIT WITH'])(
    'expression illisible : « %s »',
    (expression) => {
      expect(isAcceptedLicenseExpression(expression)).toBeNull();
    },
  );
});
