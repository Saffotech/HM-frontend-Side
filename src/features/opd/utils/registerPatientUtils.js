export function todayIso() {
  return new Date().toISOString().split('T')[0];
}

export function formatAppointmentDisplay(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T12:00:00`);
  return d.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function isRegisterEmail(value) {
  const email = String(value || '').trim();
  return email.length <= 255 && /^\S+@\S+\.\S+$/.test(email);
}

export function validateRegisterPatient(values, options = {}) {
  const errors = {};
  if (!values.name?.trim()) errors.name = 'Name is required';

  const phone = (values.phone || '').replace(/\s/g, '');
  if (!/^\d{10}$/.test(phone)) errors.phone = 'Phone must be 10 digits';

  if (!options.isRevisit) {
    const email = String(values.email || '').trim();
    if (!email) errors.email = 'Email is required';
    else if (!isRegisterEmail(email)) errors.email = 'Enter a valid email address';
  }

  if (!values.dob) errors.dob = 'Date of birth is required';
  if (!values.gender) errors.gender = 'Gender is required';

  const aadhaarDigits = (values.aadhaar || '').replace(/\D/g, '');
  if (!aadhaarDigits) {
    errors.aadhaar = 'Aadhaar is required';
  } else if (aadhaarDigits.length !== 12) {
    errors.aadhaar = 'Aadhaar must be 12 digits (XXXX-XXXX-XXXX)';
  }

  return errors;
}

export const REGISTER_PATIENT_INITIAL_FORM = {
  name: '',
  gender: '',
  phoneCode: '+91',
  phone: '',
  email: '',
  dob: '',
  address: '',
  state: '',
  aadhaar: '',
  bloodGroup: '',
  deptId: '',
  doctorId: '',
};

