import React, { useState } from 'react';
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

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanNewPin = newPin.trim();
    const cleanConfirmPin = confirmPin.trim();

    if (!/^\d{4}$/.test(cleanNewPin)) {
      setError('পিন অবশ্যই ঠিক ৪টি সংখ্যা (Digits) হতে হবে (যেমন: 1234)');
      return;
    }

    if (cleanNewPin !== cleanConfirmPin) {
      setError('দুইবারের পিন মিলছে না! আবার চেক করুন');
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
      setError('পিন সেভ করতে সমস্যা হয়েছে: ' + (err.message || 'Error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[2px]">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm bg-white rounded-2xl p-6 border border-slate-200 shadow-xl relative text-slate-900"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
          aria-label="বন্ধ করুন"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-3 mb-5 pr-8">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
            <KeyRound size={18} />
          </div>
          <div>
            <h3 className="font-bold text-base text-slate-900 leading-tight">
              পোর্টাল এক্সেস পিন
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              ভিজিটরদের প্রবেশের ৪ ডিজিটের পিন পরিবর্তন
            </p>
          </div>
        </div>

        <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-600">বর্তমান সক্রিয় পিন</span>
          <span className="font-mono tabular-nums text-sm font-bold px-2.5 py-1 rounded-md bg-slate-900 text-white tracking-widest">
            {currentPin}
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              নতুন ৪ ডিজিট পিন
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
              placeholder="যেমন: 5678"
              className="w-full h-11 px-3 text-center tracking-widest font-mono tabular-nums text-base font-bold rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 focus:outline-none text-slate-900 transition-colors"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              নতুন পিনটি পুনরায় লিখুন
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
              placeholder="৪ ডিজিট পুনরায় লিখুন"
              className="w-full h-11 px-3 text-center tracking-widest font-mono tabular-nums text-base font-bold rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 focus:outline-none text-slate-900 transition-colors"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <ShieldAlert size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center flex-wrap gap-1.5 pt-0.5">
            <span className="text-[11px] text-slate-500 font-medium mr-1">দ্রুত নির্বাচন:</span>
            {['1234', '2026', '9900', '7788'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setNewPin(preset);
                  setConfirmPin(preset);
                  setError(null);
                }}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-mono tabular-nums font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="pt-1 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <span>সংরক্ষণ হচ্ছে...</span>
              ) : (
                <>
                  <Check size={15} strokeWidth={2.5} />
                  <span>সেভ করুন</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
