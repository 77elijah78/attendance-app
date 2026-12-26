import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { nextNumericCode } from '../src/features/employees/code';
import { employeeSchema, parseEmployeeInput } from '../src/features/employees/schema';

const employee = { employeeCode: '1', firstName: 'A', lastName: 'B', fatherName: '', nationalId: '001', companyCode: '', bankAccount: '', phoneNumber: '', department: '', jobTitle: '', hireDate: '', notes: '', isActive: true };

test('new employee codes are numeric and generated from one without reusing legacy identifiers', () => {
  assert.equal(nextNumericCode([]), '1');
  assert.equal(nextNumericCode(['EMP-0001']), '1');
  assert.equal(nextNumericCode(['0']), '1');
  assert.equal(nextNumericCode(['0', '2']), '3');
  assert.equal(nextNumericCode(['۰۰۰۹']), '10');
  assert.equal(nextNumericCode(['9999999999999999999999999999999999999999']), '10000000000000000000000000000000000000000');
  assert.equal(employeeSchema.safeParse({ ...employee, employeeCode: 'EMP-1' }).success, false);
  assert.equal(employeeSchema.safeParse({ ...employee, employeeCode: '12A' }).success, false);
  assert.equal(employeeSchema.parse({ ...employee, employeeCode: '۱۲' }).employeeCode, '12');
});

test('an unchanged legacy code remains editable but a new legacy code is rejected', () => {
  const legacy = { ...employee, employeeCode: 'EMP-1' };
  assert.equal(parseEmployeeInput(legacy, 'EMP-1').success, true);
  assert.equal(parseEmployeeInput({ ...legacy, employeeCode: 'EMP-2' }, 'EMP-1').success, false);
  assert.equal(parseEmployeeInput(legacy).success, false);
});
