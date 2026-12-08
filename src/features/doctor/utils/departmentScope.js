/** True when a row belongs to the selected Doctor department. */
export function matchesDoctorDepartment(row, departmentId) {
  if (departmentId == null || departmentId === '') return false;

  const rowDepartmentId =
    row?.deptId
    ?? row?.departmentId
    ?? row?.department_id
    ?? row?.dept_id
    ?? row?.department?.id
    ?? null;

  return rowDepartmentId != null && String(rowDepartmentId) === String(departmentId);
}
