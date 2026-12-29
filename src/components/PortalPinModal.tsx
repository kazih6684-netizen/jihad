import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { KeyRound, X, Check, ShieldAlert } from 'lucide-react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface PortalPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPin: string;
  onSuccess: (newPin: string) => void;
}

export const PortalPinModal: React.FC<PortalPinModalProps> = ({
  isOpen,
  onClose,
  currentPin,
  onSuccess
}) => {
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reset form fields whenever the modal opens
  useEffect(() => {
    if (isOpen) {
      setNewPin('');
      setConfirmPin('');
      setError(null);
      setSaving(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanNewPin = newPin.trim();
    const cleanConfirmPin = confirmPin.trim();

    if (!/^\d{4}$/.test(cleanNewPin)) {
      setError('PIN must be exactly 4 digits (e.g., 1234).');
      return;
    }

    if (cleanNewPin !== cleanConfirmPin) {
      setError('PIN confirmation does not match. Please try again.');
      return;
    }

    try {
      setSaving(true);
      await setDoc(doc(db, 'settings', 'portal_pin'), {
        pin: cleanNewPin,
        updatedAt: serverTimestamp()
      });

      onSuccess(cleanNewPin);
      onClose();
    } catch (err: any) {
      console.error('Failed to update portal pin', err);
      setError('Failed to save PIN: ' + (err.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081b33]/55 backdrop-blur-[2px]">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm bg-white rounded-2xl p-6 border border-[#d8e0eb] shadow-[0_24px_56px_-12px_rgba(8,27,51,0.22)] relative text-[#0d1f36]"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 min-w-[36px] min-h-[36px] rounded-lg border border-[#d8e0eb] bg-white hover:bg-[#f3f5f8] text-[#526277] hover:text-[#0f294a] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-3 mb-5 pr-8">
          <div className="w-10 h-10 rounded-xl bg-[#0f294a] text-white flex items-center justify-center shrink-0">
            <KeyRound size={18} />
          </div>
          <div>
            <h3 className="font-bold text-base text-[#0d1f36] leading-tight">
              Portal Access PIN
            </h3>
            <p className="text-xs text-[#526277] font-medium mt-0.5">
              Update the 4-digit PIN required for visitor access
            </p>
          </div>
        </div>

        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#f6f8fb] border border-[#d8e0eb] flex items-center justify-between">
          <span className="text-xs font-semibold text-[#526277]">Current Active PIN</span>
          <span className="font-mono tabular-nums text-sm font-bold px-2.5 py-1 rounded-md bg-[#0f294a] text-white tracking-widest">
            {currentPin}
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#33465e] mb-1.5">
              New 4-Digit PIN
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                setNewPin(val);
                setError(null);
              }}
              placeholder="e.g. 5678"
              className="w-full h-11 px-3 text-center tracking-widest font-mono tabular-nums text-base font-bold rounded-xl bg-[#f6f8fb] border border-[#d8e0eb] focus:bg-white focus:border-[#0f294a] focus:outline-none text-[#0d1f36] placeholder:text-slate-400 transition-colors"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#33465e] mb-1.5">
              Confirm New PIN
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={confirmPin}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                setConfirmPin(val);
                setError(null);
              }}
              placeholder="Re-enter 4 digits"
              className="w-full h-11 px-3 text-center tracking-widest font-mono tabular-nums text-base font-bold rounded-xl bg-[#f6f8fb] border border-[#d8e0eb] focus:bg-white focus:border-[#0f294a] focus:outline-none text-[#0d1f36] placeholder:text-slate-400 transition-colors"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <ShieldAlert size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center flex-wrap gap-1.5 pt-0.5">
            <span className="text-[11px] text-[#526277] font-medium mr-1">Quick Select:</span>
            {['1234', '2026', '9900', '7788'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setNewPin(preset);
                  setConfirmPin(preset);
                  setError(null);
                }}
                className="px-2.5 py-1 rounded-md border border-[#d8e0eb] bg-[#f6f8fb] hover:bg-[#edf2f8] hover:border-[#b7c6da] text-xs font-mono tabular-nums font-semibold text-[#0f294a] transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="pt-1 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-[#d8e0eb] bg-white hover:bg-[#f3f5f8] text-[#33465e] font-semibold text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[44px] rounded-xl bg-[#0f294a] hover:bg-[#1a3d6b] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <span>Saving...</span>
              ) : (
                <>
                  <Check size={15} strokeWidth={2.5} />
                  <span>Save PIN</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
