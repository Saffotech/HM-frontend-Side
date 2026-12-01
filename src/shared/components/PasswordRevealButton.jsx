import { Eye, EyeOff } from 'lucide-react';

export default function PasswordRevealButton({
  visible,
  onToggle,
  label = 'password',
  disabled = false,
}) {
  return (
    <button
      type="button"
      className="pw-reveal"
      onClick={onToggle}
      aria-label={visible ? `Hide ${label}` : `Show ${label}`}
      aria-pressed={visible}
      disabled={disabled}
    >
      {visible ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
    </button>
  );
}
