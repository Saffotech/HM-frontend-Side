import { useNavigate } from 'react-router-dom';
import { CalendarDays, CheckCircle2 } from 'lucide-react';
import { Button, Modal } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';

export default function RegisterPatientSuccessModal({ isOpen, successData, onClose }) {
  const navigate = useNavigate();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title=""
      panelClassName="register-success-modal"
      footer={(
        <div className="register-success__actions">
          <Button variant="outline" onClick={() => navigate(ROUTES.APPOINTMENTS)}>Appointments</Button>
          <Button variant="outline" onClick={() => navigate(ROUTES.DASHBOARD)}>Dashboard</Button>
          <Button variant="success" onClick={() => navigate(`/billing/${successData?.bill.id}`)}>View Bill</Button>
        </div>
      )}
    >
      <div className="success-dialog">
        <div className="success-dialog__icon" aria-hidden>
          <CheckCircle2 size={40} strokeWidth={2.25} />
        </div>
        <p className="success-dialog__eyebrow">Registration complete</p>
        <h3>Patient Registered</h3>
        {successData && (
          <>
            <div className="success-dialog__chips">
              <div className="success-dialog__chip success-dialog__chip--patient">
                <span>Patient ID</span>
                <strong>{successData.patient.id}</strong>
              </div>
              <div className="success-dialog__chip success-dialog__chip--bill">
                <span>Bill</span>
                <strong>{successData.bill.id}</strong>
              </div>
            </div>
            {successData.appointment?.time && (
              <p className="register-appointment__success-slot">
                <CalendarDays size={16} aria-hidden />
                <span>
                  {successData.appointment.displayDate} at {successData.appointment.time}
                </span>
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
